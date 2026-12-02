// Heads-up display: lap counter, speed, race timer, best lap, position and
// a minimap — drawn big and high-contrast so the race reads at a glance,
// even when the screenshot is shrunk to a contact sheet.
import { CANVAS_HEIGHT, CANVAS_WIDTH, KMH_PER_PX_PER_S, TRACK_NAME } from './config.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function formatTime(ms) {
  if (ms == null || !Number.isFinite(ms)) return '--:--.---';
  const total = Math.max(0, ms);
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = Math.floor(total % 1000);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

export { formatTime };

// Top bar: lap, timer, position, speed. `view` carries the race state.
export function drawHUD(ctx, view) {
  const { player, position, totalRacers, raceMs, bestLapMs, totalLaps } = view;
  const speedKmh = Math.round(Math.abs(player.speed) * KMH_PER_PX_PER_S);

  // Lap counter, top left.
  panel(ctx, 16, 14, 210, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`LAP ${Math.min(player.lap, totalLaps)}/${totalLaps}`, 30, 40);
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillStyle = '#ffd54a';
  ctx.fillText(TRACK_NAME.toUpperCase(), 30, 64);

  // Race timer and best lap, top centre.
  panel(ctx, CANVAS_WIDTH / 2 - 130, 14, 260, 64);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Verdana, sans-serif';
  ctx.fillText(formatTime(raceMs), CANVAS_WIDTH / 2, 38);
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillStyle = '#9be7ff';
  ctx.fillText(`BEST LAP ${formatTime(bestLapMs)}`, CANVAS_WIDTH / 2, 62);

  // Position, under the lap counter.
  panel(ctx, 16, 88, 150, 52);
  ctx.fillStyle = '#ffd54a';
  ctx.font = 'bold 28px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`P${position}/${totalRacers}`, 30, 114);

  // Speed, bottom right — the biggest number on screen.
  panel(ctx, CANVAS_WIDTH - 216, CANVAS_HEIGHT - 96, 200, 80);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px Verdana, sans-serif';
  ctx.fillText(String(speedKmh), CANVAS_WIDTH - 66, CANVAS_HEIGHT - 52);
  ctx.font = 'bold 16px Verdana, sans-serif';
  ctx.fillStyle = '#9be7ff';
  ctx.fillText('km/h', CANVAS_WIDTH - 28, CANVAS_HEIGHT - 52);
  if (player.offTrack) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a5c';
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.fillText('OFF TRACK', CANVAS_WIDTH - 116, CANVAS_HEIGHT - 24);
  }
  if (view.wrongWay) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5252';
    ctx.font = 'bold 26px Verdana, sans-serif';
    ctx.fillText('⚠ WRONG WAY ⚠', CANVAS_WIDTH / 2, 130);
  }
  if (view.finalLap) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd54a';
    ctx.font = 'bold 26px Verdana, sans-serif';
    ctx.fillText('FINAL LAP', CANVAS_WIDTH / 2, 130);
  }

  drawMinimap(ctx, view);
}

// Track outline in the bottom-left corner, with a dot per car.
export function drawMinimap(ctx, view) {
  const { track, cars } = view;
  const size = 168;
  const x0 = 16;
  const y0 = CANVAS_HEIGHT - size - 16;
  panel(ctx, x0, y0, size, size);
  // Fit the whole loop into the box.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of track.samples) {
    minX = Math.min(minX, s.x);
    minY = Math.min(minY, s.y);
    maxX = Math.max(maxX, s.x);
    maxY = Math.max(maxY, s.y);
  }
  const scale = (size - 28) / Math.max(maxX - minX, maxY - minY);
  const px = (x) => x0 + 14 + (x - minX) * scale;
  const py = (y) => y0 + 14 + (y - minY) * scale;
  ctx.strokeStyle = '#f5f5f0';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    if (i === 0) ctx.moveTo(px(s.x), py(s.y));
    else ctx.lineTo(px(s.x), py(s.y));
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car.isPlayer ? '#ffffff' : car.color;
    ctx.beginPath();
    ctx.arc(px(car.x), py(car.y), car.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

// Big centre countdown: 3, 2, 1, GO!
export function drawCountdown(ctx, label, sub) {
  ctx.fillStyle = 'rgba(10,14,20,0.45)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = label === 'GO!' ? '#2ecc71' : '#ffd54a';
  ctx.font = 'bold 130px Verdana, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 18;
  ctx.fillText(label, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Verdana, sans-serif';
  ctx.fillText(sub, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 90);
}

// Title screen: name, track, controls, laps picker, start prompt.
export function drawTitle(ctx, view) {
  const { totalLaps, lapsOptions, lapsIndex } = view;
  ctx.fillStyle = 'rgba(8,12,20,0.55)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd54a';
  ctx.font = 'bold 84px Verdana, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 22;
  ctx.fillText('SUNSET CIRCUIT', CANVAS_WIDTH / 2, 170);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.fillText(TRACK_NAME + '  ·  3 rivals  ·  beat the field', CANVAS_WIDTH / 2, 250);
  ctx.font = '20px Verdana, sans-serif';
  ctx.fillStyle = '#dfe9ff';
  ctx.fillText('↑ / W  accelerate      ↓ / S  brake & reverse', CANVAS_WIDTH / 2, 330);
  ctx.fillText('← → / A D  steer      R  reset to the track      M  mute', CANVAS_WIDTH / 2, 362);
  ctx.fillText('Brake early, cut the corners, stay on the asphalt.', CANVAS_WIDTH / 2, 400);

  // Laps picker.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Verdana, sans-serif';
  const lapsText = `RACE LENGTH:  ◀  ${totalLaps} LAP${totalLaps > 1 ? 'S' : ''}  ▶`;
  ctx.fillText(lapsText, CANVAS_WIDTH / 2, 470);
  ctx.font = '16px Verdana, sans-serif';
  ctx.fillStyle = '#9be7ff';
  ctx.fillText('use ← → to change laps', CANVAS_WIDTH / 2, 500);
  void lapsOptions;
  void lapsIndex;

  // Start prompt, pulsing.
  const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 280);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#2ecc71';
  ctx.beginPath();
  ctx.roundRect(CANVAS_WIDTH / 2 - 190, 540, 380, 64, 12);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0b1c10';
  ctx.font = 'bold 28px Verdana, sans-serif';
  ctx.fillText('PRESS ENTER TO RACE', CANVAS_WIDTH / 2, 573);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px Verdana, sans-serif';
  ctx.fillText('or click anywhere', CANVAS_WIDTH / 2, 632);
}

// Results screen: finishing order, lap times, best lap, restart prompt.
export function drawResults(ctx, view) {
  const { order, player, raceMs, totalLaps } = view;
  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const playerPlace = order.indexOf(player) + 1;
  ctx.fillStyle = playerPlace === 1 ? '#ffd54a' : '#ffffff';
  ctx.font = 'bold 56px Verdana, sans-serif';
  ctx.fillText(playerPlace === 1 ? '🏆 YOU WIN!' : `FINISHED P${playerPlace}`, CANVAS_WIDTH / 2, 110);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '22px Verdana, sans-serif';
  ctx.fillText(`${TRACK_NAME} · ${totalLaps} lap${totalLaps > 1 ? 's' : ''} · ${formatTime(raceMs)}`, CANVAS_WIDTH / 2, 168);

  const tableX = CANVAS_WIDTH / 2 - 320;
  const tableY = 220;
  const rowH = 52;
  ctx.font = 'bold 22px Verdana, sans-serif';
  order.forEach((car, i) => {
    const y = tableY + i * rowH;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(tableX, y - 24, 640, 46);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(tableX + 34, y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${car.name}${car.isPlayer ? ' (you)' : ''}`, tableX + 60, y);
    ctx.textAlign = 'right';
    const time = car.finishTime != null ? formatTime(car.finishTime) : 'DNF';
    ctx.fillText(time, tableX + 620, y);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#9be7ff';
  ctx.font = '20px Verdana, sans-serif';
  const bestLap = player.lapTimes.length ? Math.min(...player.lapTimes) : null;
  ctx.fillText(
    `Your laps: ${player.lapTimes.map((t) => formatTime(t)).join('   ·   ')}${bestLap ? `    —    best ${formatTime(bestLap)}` : ''}`,
    CANVAS_WIDTH / 2,
    tableY + order.length * rowH + 34,
  );
  const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 280);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Verdana, sans-serif';
  ctx.fillText('PRESS R TO RACE AGAIN', CANVAS_WIDTH / 2, tableY + order.length * rowH + 84);
  ctx.globalAlpha = 1;
}
