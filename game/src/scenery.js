// Scenery: grass, the asphalt ribbon with curbs and edge lines, the
// checkered start/finish line, trees, grandstands and the lake — everything
// the camera sees besides the cars.
import { COLORS } from './config.js';
import { trackNormal } from './track.js';

// Deterministic scenery placed once, so the circuit looks the same every run.
function scatterDecorations(track) {
  const trees = [];
  const stands = [];
  let seed = 20261202;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < track.samples.length; i += 7) {
    const s = track.samples[i];
    const normal = trackNormal(s);
    for (const side of [-1, 1]) {
      if (rand() < 0.42) {
        const gap = 95 + rand() * 150;
        trees.push({
          x: s.x + normal.x * side * gap + (rand() - 0.5) * 60,
          y: s.y + normal.y * side * gap + (rand() - 0.5) * 60,
          r: 12 + rand() * 14,
        });
      }
    }
  }
  // Two grandstands overlooking the start/finish straight.
  const start = track.samples[0];
  const normal = trackNormal(start);
  for (const side of [-1, 1]) {
    stands.push({
      x: start.x + 260 + normal.x * side * 130,
      y: start.y + normal.y * side * 130,
      angle: start.angle,
    });
  }
  return { trees, stands };
}

let decorCache = null;
export function decorationsFor(track) {
  if (!decorCache) decorCache = scatterDecorations(track);
  return decorCache;
}

// The track ribbon: wide grass-dark underlay, asphalt, edge lines, centre
// dashes, red/white curbs on the bends, and the checkered start line.
export function drawTrack(ctx, track, decorations) {
  const { samples } = track;
  const path = () => {
    ctx.beginPath();
    for (let i = 0; i <= samples.length; i++) {
      const s = samples[i % samples.length];
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    }
    ctx.closePath();
  };

  // Grass base.
  ctx.fillStyle = COLORS.grassLight;
  ctx.fillRect(-400, -400, 2600, 1800);

  // Asphalt ribbon.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = track.width;
  path();
  ctx.stroke();
  ctx.strokeStyle = COLORS.asphaltInner;
  ctx.lineWidth = track.width - 16;
  path();
  ctx.stroke();

  // Centre dashes.
  ctx.strokeStyle = 'rgba(245,245,240,0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  path();
  ctx.stroke();
  ctx.setLineDash([]);

  // Edge lines.
  ctx.strokeStyle = COLORS.edgeLine;
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= samples.length; i++) {
      const s = samples[i % samples.length];
      const n = trackNormal(s);
      const x = s.x + n.x * side * (track.width / 2 - 7);
      const y = s.y + n.y * side * (track.width / 2 - 7);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }

  // Red/white curbs where the road bends.
  drawCurbs(ctx, track);

  // Checkered start/finish line across the ribbon at sample 0.
  drawStartLine(ctx, track);

  // Lake in the infield, top-left of the loop.
  ctx.fillStyle = COLORS.water;
  ctx.beginPath();
  ctx.ellipse(700, 420, 150, 80, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.ellipse(660, 400, 90, 40, -0.3, 0, Math.PI * 2);
  ctx.fill();

  drawTrees(ctx, decorations.trees);
  drawStands(ctx, decorations.stands);
}

function drawCurbs(ctx, track) {
  const { samples } = track;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (Math.abs(s.curvature) < 0.08) continue;
    const n = trackNormal(s);
    // Curb on the outside of the bend.
    const side = s.curvature > 0 ? -1 : 1;
    const red = Math.floor(i / 6) % 2 === 0;
    ctx.fillStyle = red ? COLORS.curbRed : COLORS.curbWhite;
    ctx.save();
    ctx.translate(s.x + n.x * side * (track.width / 2 - 2), s.y + n.y * side * (track.width / 2 - 2));
    ctx.rotate(s.angle);
    ctx.fillRect(-9, -6, 18, 12);
    ctx.restore();
  }
}

function drawStartLine(ctx, track) {
  const s = track.samples[0];
  const squares = 8;
  const square = track.width / squares;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < squares; col++) {
      const black = (row + col) % 2 === 0;
      ctx.fillStyle = black ? '#111111' : '#ffffff';
      ctx.fillRect(-9 + row * 9, -track.width / 2 + col * square, 9, square);
    }
  }
  ctx.restore();
}

function drawTrees(ctx, trees) {
  for (const t of trees) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(t.x + 4, t.y + 5, t.r, t.r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.tree;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.treeDark;
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStands(ctx, stands) {
  for (const st of stands) {
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(st.angle);
    ctx.fillStyle = COLORS.grandstand;
    ctx.fillRect(-90, -30, 180, 60);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 12; col++) {
        ctx.fillRect(-82 + col * 14, -22 + row * 18, 9, 10);
      }
    }
    ctx.fillStyle = '#2c3e50';
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EMBER BAY', 0, 48);
    ctx.restore();
  }
}

// Skid marks left by drifting cars, fading over a few seconds.
export function createSkidMarks() {
  const marks = [];
  return {
    add(x, y, angle) {
      marks.push({ x, y, angle, life: 1 });
      if (marks.length > 400) marks.shift();
    },
    update(dt) {
      for (let i = marks.length - 1; i >= 0; i--) {
        marks[i].life -= dt * 0.25;
        if (marks[i].life <= 0) marks.splice(i, 1);
      }
    },
    draw(ctx) {
      ctx.save();
      for (const m of marks) {
        ctx.globalAlpha = m.life * 0.45;
        ctx.fillStyle = '#1a1a1a';
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.angle);
        ctx.fillRect(-14, -8, 28, 3);
        ctx.fillRect(-14, 5, 28, 3);
        ctx.restore();
      }
      ctx.restore();
    },
  };
}

