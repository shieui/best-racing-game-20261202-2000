// Car physics and drawing. One model serves the player and the rivals: a
// top-down car with forward speed, steering that bites harder at low speed,
// drift when the wheel is turned hard, and a soft wall at the track edge.
import {
  OFF_TRACK_ACCEL,
  OFF_TRACK_TOP_SPEED,
  PLAYER_ACCEL,
  PLAYER_BRAKE,
  PLAYER_GRIP,
  PLAYER_REVERSE_SPEED,
  PLAYER_TOP_SPEED,
} from './config.js';
import { nearestSampleIndex } from './track.js';

export const CAR_LENGTH = 34;
export const CAR_WIDTH = 18;

// A fresh car sitting on the grid, facing along the track.
export function createCar({ x, y, angle, color, name, isPlayer = false, pace = 1 }) {
  return {
    x,
    y,
    angle,
    speed: 0,
    color,
    name,
    isPlayer,
    pace,
    // Progress along the centreline, unwrapped so laps are just distance.
    progress: 0,
    sampleIndex: 0,
    offTrack: false,
    drifting: false,
    skid: 0,
    lap: 1,
    finished: false,
    finishTime: null,
    lapTimes: [],
    lapStartTime: 0,
    lastLapMs: null,
  };
}

// Advance one car a step. `drive` is { throttle, brake, steer } with steer in
// [-1, 1]; `topSpeed` and `accel` let rivals run at their own pace.
export function updateCarPhysics(car, drive, track, dt, { topSpeed = PLAYER_TOP_SPEED, accel = PLAYER_ACCEL } = {}) {
  const near = nearestSampleIndex(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  const edge = track.width / 2 - CAR_WIDTH / 2;
  car.offTrack = near.distance > track.width / 2 - 4;

  const limit = car.offTrack ? OFF_TRACK_TOP_SPEED : topSpeed;
  const push = car.offTrack ? OFF_TRACK_ACCEL : accel;

  if (drive.throttle > 0) {
    car.speed += push * drive.throttle * dt;
  } else if (drive.brake > 0) {
    // Brake, or reverse once the car has nearly stopped.
    if (car.speed > 8) car.speed -= PLAYER_BRAKE * drive.brake * dt;
    else car.speed -= push * 0.6 * drive.brake * dt;
  } else {
    // Coast: rolling drag plus a little engine braking.
    car.speed -= car.speed * 0.35 * dt;
    if (Math.abs(car.speed) < 2) car.speed = 0;
  }
  car.speed = Math.max(-PLAYER_REVERSE_SPEED, Math.min(limit, car.speed));

  // Steering: full lock at a standstill does nothing, and the wheel gets
  // heavier as speed rises. Hard steering at speed breaks the rear loose.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 140);
  const steerRate = 2.6 * (1 - 0.55 * speedFactor);
  const steer = drive.steer * steerRate * dt * Math.sign(car.speed || 1);
  car.angle += steer * (car.speed >= 0 ? 1 : -1);
  car.drifting = Math.abs(drive.steer) > 0.75 && Math.abs(car.speed) > 200;
  if (car.drifting) {
    // Drift scrubs speed and leaves the tail out a touch wider.
    car.speed -= car.speed * 0.12 * dt;
    car.skid = Math.min(1, car.skid + dt * 3);
  } else {
    car.skid = Math.max(0, car.skid - dt * 2);
  }

  // Grip pulls the car along its nose; a little sideways slip stays in a drift.
  const vx = Math.cos(car.angle) * car.speed;
  const vy = Math.sin(car.angle) * car.speed;
  car.x += vx * dt;
  car.y += vy * dt;

  // Track edge: a soft wall that scrubs speed instead of stopping the car dead.
  const after = nearestSampleIndex(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = after.index;
  if (after.distance > edge) {
    const s = track.samples[after.index];
    const dx = car.x - s.x;
    const dy = car.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    const pushBack = after.distance - edge;
    car.x -= (dx / d) * pushBack;
    car.y -= (dy / d) * pushBack;
    car.speed *= 0.55;
    car.skid = Math.min(1, car.skid + 0.4);
  }

  // Unwrap progress across the start/finish line so laps never jump.
  const step = track.step;
  const count = track.samples.length;
  let delta = after.index - near.index;
  if (delta > count / 2) delta -= count;
  if (delta < -count / 2) delta += count;
  car.progress += delta * step;
}

// Keep two cars from overlapping: shove them apart and trade a little speed.
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 30;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const tmp = a.speed;
  a.speed = a.speed * 0.85 + b.speed * 0.15;
  b.speed = b.speed * 0.85 + tmp * 0.15;
}

// Draw one car from above: body, nose stripe, windshield, spoiler, number.
export function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  // Body.
  ctx.fillStyle = car.color;
  roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 6);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  // Nose stripe and hood.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(CAR_LENGTH / 2 - 8, -3, 6, 6);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-CAR_LENGTH / 2 + 4, -CAR_WIDTH / 2 + 3, 8, CAR_WIDTH - 6);
  // Windshield.
  ctx.fillStyle = '#1b2a3a';
  roundRect(ctx, -2, -CAR_WIDTH / 2 + 2, 10, CAR_WIDTH - 4, 3);
  ctx.fill();
  // Rear spoiler.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 - 1, 4, CAR_WIDTH + 2);
  // Wheels.
  ctx.fillStyle = '#161616';
  const wheelW = 9;
  const wheelH = 4;
  for (const [wx, wy] of [
    [CAR_LENGTH / 2 - 9, -CAR_WIDTH / 2 - 1],
    [CAR_LENGTH / 2 - 9, CAR_WIDTH / 2 - 3],
    [-CAR_LENGTH / 2 + 5, -CAR_WIDTH / 2 - 1],
    [-CAR_LENGTH / 2 + 5, CAR_WIDTH / 2 - 3],
  ]) {
    ctx.fillRect(wx, wy, wheelW, wheelH);
  }
  ctx.restore();
  // Name tag above the car, so rivals are told apart at a glance.
  if (!car.isPlayer) {
    ctx.save();
    ctx.font = 'bold 11px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(car.name, car.x + 1, car.y - CAR_WIDTH / 2 - 6 + 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(car.name, car.x, car.y - CAR_WIDTH / 2 - 6);
    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
