// Race state: title → countdown → racing → finished, with lap timing,
// wrong-way detection and resetting a car back onto the track.
import { LAP_COUNT_DEFAULT, LAP_COUNT_OPTIONS } from './config.js';
import { createCar } from './car.js';
import { createRivals, raceOrder } from './opponents.js';
import { sampleAtDistance, trackNormal } from './track.js';

export const RACE_PHASES = ['title', 'countdown', 'racing', 'finished'];

// Place every car on the grid: player at the front, rivals behind in rows.
export function gridCars(track, playerDef, rivalDefs) {
  const start = track.samples[0];
  const cars = [];
  const player = createCar({
    x: start.x,
    y: start.y,
    angle: start.angle,
    color: playerDef.color,
    name: playerDef.name,
    isPlayer: true,
  });
  player.progress = 0;
  player.sampleIndex = 0;
  cars.push(player);
  const rivals = createRivals(track, rivalDefs);
  cars.push(...rivals);
  return { player, rivals, cars };
}

export function createRace(track, playerDef, rivalDefs) {
  const grid = gridCars(track, playerDef, rivalDefs);
  return {
    phase: 'title',
    track,
    player: grid.player,
    rivals: grid.rivals,
    cars: grid.cars,
    totalLaps: LAP_COUNT_DEFAULT,
    lapsIndex: LAP_COUNT_OPTIONS.indexOf(LAP_COUNT_DEFAULT),
    countdownMs: 0,
    countdownStep: -1,
    raceMs: 0,
    raceStartMs: 0,
    bestLapMs: null,
    wrongWay: false,
    wrongWayMs: 0,
    finishMs: 0,
    finishOrder: [],
    muted: false,
    resultsShownMs: 0,
  };
}

// Start the lights: 3-2-1-GO over three seconds, cars held on the grid.
export function startCountdown(race) {
  race.phase = 'countdown';
  race.countdownMs = 0;
  race.countdownStep = -1;
  race.raceMs = 0;
  race.bestLapMs = null;
  race.wrongWay = false;
  race.wrongWayMs = 0;
  race.finishOrder = [];
  for (const car of race.cars) {
    car.speed = 0;
    car.finished = false;
    car.finishTime = null;
    car.lapTimes = [];
    car.lap = 1;
    car.lapStartTime = 0;
    car.lastLapMs = null;
  }
}

// Countdown label for the current moment: '3', '2', '1' or 'GO!'.
export function countdownLabel(race) {
  const step = Math.floor(race.countdownMs / 750);
  if (step < 3) return String(3 - step);
  return 'GO!';
}

// Advance the race clock. Returns events the main loop should react to:
// 'go' when the lights drop, 'lap' when the player completes a lap,
// 'finish' when the player crosses the line for the last time.
export function updateRace(race, dt, nowMs) {
  const events = [];
  if (race.phase === 'countdown') {
    const before = Math.floor(race.countdownMs / 750);
    race.countdownMs += dt * 1000;
    const after = Math.floor(race.countdownMs / 750);
    if (after !== before) events.push(after < 3 ? 'beep' : 'go');
    if (race.countdownMs >= 3000) {
      race.phase = 'racing';
      race.raceStartMs = nowMs;
      race.raceMs = 0;
      for (const car of race.cars) car.lapStartTime = 0;
    }
    return events;
  }
  if (race.phase !== 'racing' && race.phase !== 'finished') return events;

  // The clock runs while racing and freezes the moment the player finishes,
  // so the results screen shows the player's real race time.
  const clockMs = nowMs - race.raceStartMs;
  if (race.phase === 'racing') race.raceMs = clockMs;
  const raceMs = clockMs;
  const player = race.player;
  const lapLength = race.track.totalLength;

  // Lap bookkeeping for every car, from its unwrapped progress.
  for (const car of race.cars) {
    const lap = Math.floor(car.progress / lapLength) + 1;
    if (lap > car.lap && !car.finished) {
      const lapMs = raceMs - car.lapStartTime;
      car.lapTimes.push(lapMs);
      car.lastLapMs = lapMs;
      car.lapStartTime = raceMs;
      car.lap = lap;
      if (car.isPlayer) {
        if (race.bestLapMs == null || lapMs < race.bestLapMs) race.bestLapMs = lapMs;
        events.push(lap >= race.totalLaps + 1 ? 'finish' : 'lap');
      }
      if (lap >= race.totalLaps + 1) {
        car.finished = true;
        car.finishTime = raceMs;
      }
    }
  }

  // Wrong way: the player's progress has been shrinking for a while.
  if (player.progress < (race.lastProgress ?? 0) - 1) {
    race.wrongWayMs += dt * 1000;
  } else {
    race.wrongWayMs = Math.max(0, race.wrongWayMs - dt * 2000);
  }
  race.lastProgress = player.progress;
  race.wrongWay = race.wrongWayMs > 1200;

  // The race ends when the player finishes, or when every rival is home.
  if (player.finished && race.phase === 'racing') {
    race.phase = 'finished';
    race.finishMs = race.raceMs;
    race.finishOrder = finishOrder(race);
    race.resultsShownMs = 0;
    events.push('fanfare');
  }
  if (race.phase === 'finished') {
    race.resultsShownMs += dt * 1000;
    // Stragglers still get a time if they cross within 30 seconds.
    for (const car of race.cars) {
      if (!car.finished && car.progress >= race.totalLaps * lapLength) {
        car.finished = true;
        car.finishTime = raceMs;
        race.finishOrder = finishOrder(race);
      }
    }
    if (race.resultsShownMs > 30000) {
      race.finishOrder = finishOrder(race);
    }
  }
  return events;
}

// Finishing order: finished cars by time, then the rest by distance covered.
export function finishOrder(race) {
  const done = race.cars.filter((c) => c.finished).sort((a, b) => a.finishTime - b.finishTime);
  const rest = race.cars.filter((c) => !c.finished).sort((a, b) => b.progress - a.progress);
  return [...done, ...rest];
}

// Current position of the player in the field, 1-based.
export function playerPosition(race) {
  return raceOrder(race.cars).indexOf(race.player) + 1;
}

// Lift a car back onto the centreline, facing the right way.
export function resetCarToTrack(car, track) {
  const spot = sampleAtDistance(track, car.progress);
  const normal = trackNormal(spot);
  car.x = spot.x;
  car.y = spot.y;
  car.angle = spot.angle;
  car.speed = 0;
  void normal;
}
