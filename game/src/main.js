// Sunset Circuit — entry point. Owns the canvas, the frame loop, the camera
// that follows the player, and the wiring between input, race, cars and HUD.
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  LAP_COUNT_OPTIONS,
  PLAYER_COLOR,
  PLAYER_NAME,
  PLAYER_TOP_SPEED,
  RIVAL_DEFS,
  TRACK_NAME,
} from './config.js';
import { buildTrack } from './track.js';
import { drawCar, separateCars, updateCarPhysics } from './car.js';
import { createRivals, raceOrder, updateRival } from './opponents.js';
import { createAudio } from './audio.js';
import { attachClicks, createInput } from './input.js';
import { createRace, countdownLabel, playerPosition, resetCarToTrack, startCountdown, updateRace } from './race.js';
import { createSkidMarks, decorationsFor, drawTrack } from './scenery.js';
import { drawCountdown, drawHUD, drawResults, drawTitle } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const track = buildTrack();
const decorations = decorationsFor(track);
const input = createInput();
attachClicks(canvas, input);
const audio = createAudio();
const skidMarks = createSkidMarks();

const race = createRace(track, { color: PLAYER_COLOR, name: PLAYER_NAME }, RIVAL_DEFS);

// Camera: follows the player, zoomed out just enough to read the corners.
const camera = { x: track.samples[0].x, y: track.samples[0].y, zoom: 0.85 };
let lastNow = performance.now();

function placeOnGrid() {
  const start = track.samples[0];
  race.player.x = start.x;
  race.player.y = start.y;
  race.player.angle = start.angle;
  race.player.speed = 0;
  race.player.progress = 0;
  race.player.sampleIndex = 0;
  race.player.lap = 1;
  race.player.lapTimes = [];
  race.player.finished = false;
  race.player.finishTime = null;
  const rivals = createRivals(track, RIVAL_DEFS);
  race.rivals = rivals;
  race.cars = [race.player, ...rivals];
  camera.x = start.x;
  camera.y = start.y;
}

function handleTitleKeys() {
  if (input.wasPressed('Enter') || input.wasPressed(' ') || input.clicks.length > 0) {
    audio.unlock();
    placeOnGrid();
    startCountdown(race);
    return;
  }
  if (input.wasPressed('ArrowLeft') || input.wasPressed('a')) {
    race.lapsIndex = (race.lapsIndex - 1 + LAP_COUNT_OPTIONS.length) % LAP_COUNT_OPTIONS.length;
    race.totalLaps = LAP_COUNT_OPTIONS[race.lapsIndex];
  }
  if (input.wasPressed('ArrowRight') || input.wasPressed('d')) {
    race.lapsIndex = (race.lapsIndex + 1) % LAP_COUNT_OPTIONS.length;
    race.totalLaps = LAP_COUNT_OPTIONS[race.lapsIndex];
  }
}

function step(dt, nowMs) {
  if (race.phase === 'title') {
    handleTitleKeys();
    // Idle camera drift over the start straight behind the title.
    camera.x += (track.samples[0].x - camera.x) * dt * 0.5;
    camera.y += (track.samples[0].y - camera.y) * dt * 0.5;
    audio.idle();
    input.endFrame();
    return;
  }

  if (input.wasPressed('m')) race.muted = !race.muted;
  if (input.wasPressed('r') && race.phase === 'finished') {
    audio.unlock();
    placeOnGrid();
    race.phase = 'title';
    input.endFrame();
    return;
  }

  const events = updateRace(race, dt, nowMs);
  for (const e of events) {
    if (e === 'beep') audio.countBeep(false);
    if (e === 'go') audio.countBeep(true);
    if (e === 'lap') audio.lapBeep();
    if (e === 'fanfare') audio.fanfare();
  }

  if (race.phase === 'countdown') {
    audio.idle();
    input.endFrame();
    return;
  }

  // Drive the player.
  const drive = input.drive();
  if (race.phase === 'racing') {
    updateCarPhysics(race.player, drive, track, dt, { topSpeed: PLAYER_TOP_SPEED });
    if (input.wasPressed('r')) resetCarToTrack(race.player, track);
    if (race.player.drifting) {
      skidMarks.add(race.player.x, race.player.y, race.player.angle);
    }
  }

  // Rivals race on, even after the player finishes, until the results settle.
  for (const rival of race.rivals) {
    if (!rival.finished) updateRival(rival, track, dt, race.player.progress);
    if (rival.drifting) skidMarks.add(rival.x, rival.y, rival.angle);
  }
  skidMarks.update(dt);

  // Gentle car-to-car contact.
  for (let i = 0; i < race.cars.length; i++) {
    for (let j = i + 1; j < race.cars.length; j++) {
      separateCars(race.cars[i], race.cars[j]);
    }
  }

  // Camera chases the player, a little ahead of the nose at speed.
  const lookX = race.player.x + Math.cos(race.player.angle) * race.player.speed * 0.22;
  const lookY = race.player.y + Math.sin(race.player.angle) * race.player.speed * 0.22;
  camera.x += (lookX - camera.x) * Math.min(1, dt * 4);
  camera.y += (lookY - camera.y) * Math.min(1, dt * 4);

  if (!race.muted) audio.update(race.player.speed, PLAYER_TOP_SPEED, race.player.skid);
  else audio.idle();
  input.endFrame();
}

function render() {
  ctx.fillStyle = '#7ec850';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.save();
  ctx.translate(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  drawTrack(ctx, track, decorations);
  skidMarks.draw(ctx);
  // Draw the field in grid order, rivals first so the player sits on top.
  for (const car of [...race.rivals, race.player]) drawCar(ctx, car);
  ctx.restore();

  if (race.phase === 'title') {
    drawTitle(ctx, {
      totalLaps: race.totalLaps,
      lapsOptions: LAP_COUNT_OPTIONS,
      lapsIndex: race.lapsIndex,
    });
  } else if (race.phase === 'countdown') {
    drawHUD(ctx, hudView());
    drawCountdown(ctx, countdownLabel(race), TRACK_NAME);
  } else if (race.phase === 'racing') {
    drawHUD(ctx, hudView());
  } else if (race.phase === 'finished') {
    drawHUD(ctx, hudView());
    drawResults(ctx, {
      order: race.finishOrder.length ? race.finishOrder : raceOrder(race.cars),
      player: race.player,
      raceMs: race.raceMs,
      totalLaps: race.totalLaps,
    });
  }
}

function hudView() {
  // On the results screen the live order is meaningless (the player has
  // stopped while rivals still cross), so use the finishing order.
  const position =
    race.phase === 'finished'
      ? (race.finishOrder.length ? race.finishOrder : raceOrder(race.cars)).indexOf(race.player) + 1
      : playerPosition(race);
  return {
    player: race.player,
    position,
    totalRacers: race.cars.length,
    raceMs: race.raceMs,
    bestLapMs: race.bestLapMs,
    totalLaps: race.totalLaps,
    wrongWay: race.wrongWay,
    finalLap: race.phase === 'racing' && race.player.lap === race.totalLaps && race.player.progress > 0,
    track,
    cars: race.cars,
  };
}

function frame(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastNow) / 1000));
  lastNow = nowMs;
  step(dt, nowMs);
  render();
  requestAnimationFrame(frame);
}

// Test hook for the screenshot driver: read-only race state, no gameplay
// effect. The game itself never reads window.__game.
window.__game = {
  get phase() {
    return race.phase;
  },
  get player() {
    return race.player;
  },
  get track() {
    return track;
  },
  get race() {
    return race;
  },
};

placeOnGrid();
requestAnimationFrame(frame);
