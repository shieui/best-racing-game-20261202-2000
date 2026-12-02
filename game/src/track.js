// Track geometry: a closed Catmull-Rom loop sampled into a dense centreline,
// plus the queries the cars and the renderer need (nearest point, progress,
// curvature ahead, off-track distance).
import { TRACK_CONTROL_POINTS, TRACK_WIDTH } from './config.js';

const SAMPLES_PER_SEGMENT = 26;

// Catmull-Rom interpolation between p1 and p2, with p0 and p3 as neighbours.
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

// Sample the closed loop into evenly spaced centreline points. Each sample
// carries its heading, distance along the loop, and local curvature.
export function buildTrack(controlPoints = TRACK_CONTROL_POINTS) {
  const n = controlPoints.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = controlPoints[(i - 1 + n) % n];
    const p1 = controlPoints[i];
    const p2 = controlPoints[(i + 1) % n];
    const p3 = controlPoints[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      raw.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const samples = [];
  let dist = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    if (i > 0) {
      const prev = raw[i - 1];
      dist += Math.hypot(a.x - prev.x, a.y - prev.y);
    }
    samples.push({ x: a.x, y: a.y, angle, dist, curvature: 0 });
  }
  const totalLength = dist + Math.hypot(raw[0].x - raw[raw.length - 1].x, raw[0].y - raw[raw.length - 1].y);
  const step = totalLength / samples.length;
  for (let i = 0; i < samples.length; i++) {
    samples[i].dist = i * step;
    const ahead = samples[(i + 8) % samples.length];
    const behind = samples[(i - 8 + samples.length) % samples.length];
    let turn = ahead.angle - behind.angle;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    samples[i].curvature = turn;
  }
  return { samples, totalLength, step, width: TRACK_WIDTH };
}

// Index of the sample nearest (x, y), searching a window around a hint so a
// car never snaps to the far side of the loop.
export function nearestSampleIndex(track, x, y, hintIndex) {
  const { samples } = track;
  const count = samples.length;
  const window = 48;
  let best = hintIndex;
  let bestD = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = (((hintIndex + k) % count) + count) % count;
    const s = samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

// Sample at a distance along the loop (wraps around the start/finish line).
export function sampleAtDistance(track, distance) {
  const { samples, totalLength, step } = track;
  const d = ((distance % totalLength) + totalLength) % totalLength;
  return samples[Math.floor(d / step) % samples.length];
}

// How sharply the road turns in the stretch ahead of `distance` (0 = straight).
export function curvatureAhead(track, distance, lookAhead) {
  const { samples, totalLength, step } = track;
  let worst = 0;
  const steps = Math.max(1, Math.floor(lookAhead / step));
  const start = Math.floor((((distance % totalLength) + totalLength) % totalLength) / step);
  for (let k = 0; k < steps; k += 4) {
    const c = Math.abs(samples[(start + k) % samples.length].curvature);
    if (c > worst) worst = c;
  }
  return worst;
}

// True when a point is on the asphalt (inside the track edge).
export function isOnTrack(track, x, y, hintIndex) {
  const near = nearestSampleIndex(track, x, y, hintIndex);
  return { onTrack: near.distance <= track.width / 2, near };
}

// Unit normal (pointing left of the driving direction) at a sample.
export function trackNormal(sample) {
  return { x: -Math.sin(sample.angle), y: Math.cos(sample.angle) };
}
