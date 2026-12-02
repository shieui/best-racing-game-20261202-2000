// Rival drivers: each follows the racing line a little ahead of its nose,
// brakes early for corners, and runs a touch faster or slower when the
// player pulls away or catches up, so the field stays close all race.
import { PLAYER_TOP_SPEED } from './config.js';
import { createCar, updateCarPhysics } from './car.js';
import { curvatureAhead, sampleAtDistance, trackNormal } from './track.js';

// Rivals start on the grid behind the player, each on its own line.
export function createRivals(track, defs) {
  const start = track.samples[0];
  return defs.map((def, i) => {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const back = 55 + row * 55;
    const lateral = side * 26;
    const spot = sampleAtDistance(track, -back);
    const normal = trackNormal(spot);
    const car = createCar({
      x: spot.x + normal.x * lateral,
      y: spot.y + normal.y * lateral,
      angle: spot.angle,
      color: def.color,
      name: def.name,
      pace: def.pace,
    });
    car.progress = -back;
    car.sampleIndex = Math.floor((track.totalLength - back) / track.step) % track.samples.length;
    void start;
    return car;
  });
}

// Steer one rival toward a point ahead on its own racing line.
export function updateRival(car, track, dt, playerProgress) {
  const lookAhead = 130 + Math.abs(car.speed) * 0.45;
  const target = sampleAtDistance(track, car.progress + lookAhead);
  const normal = trackNormal(target);
  // Each rival holds its own line through the corner: inside on entry,
  // drifting wide on exit, so they don't all queue on the same groove.
  const lineOffset = Math.sin(car.progress / 420 + car.name.length) * 22;
  const tx = target.x + normal.x * lineOffset;
  const ty = target.y + normal.y * lineOffset;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  let steerAngle = desired - car.angle;
  while (steerAngle > Math.PI) steerAngle -= 2 * Math.PI;
  while (steerAngle < -Math.PI) steerAngle += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, steerAngle * 2.2));

  // Brake early for corners: the sharper the road ahead, the slower the target.
  const bend = curvatureAhead(track, car.progress + 90, 260);
  let targetSpeed = PLAYER_TOP_SPEED * car.pace;
  if (bend > 0.35) targetSpeed = Math.min(targetSpeed, 235);
  else if (bend > 0.2) targetSpeed = Math.min(targetSpeed, 300);
  else if (bend > 0.1) targetSpeed = Math.min(targetSpeed, 360);

  // Rubber band: a rival left behind pushes on, one too far ahead eases off.
  const gap = playerProgress - car.progress;
  if (gap > 350) targetSpeed *= 1.07;
  else if (gap < -350) targetSpeed *= 0.94;

  const drive = { throttle: 0, brake: 0, steer };
  if (car.speed < targetSpeed) drive.throttle = 1;
  else drive.brake = 0.6;
  updateCarPhysics(car, drive, track, dt, {
    topSpeed: PLAYER_TOP_SPEED * car.pace,
    accel: 285 * car.pace,
  });
}

// Race order, best first, by distance covered.
export function raceOrder(cars) {
  return [...cars].sort((a, b) => b.progress - a.progress);
}
