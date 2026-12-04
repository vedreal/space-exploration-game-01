// The screenshot scenes behind ?shot=start|play|scan|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (thrust toward
// the nearest unsurveyed site, brake as it arrives, hold the scan key in range, swing home to
// refuel when fuel runs low), so the frame is what a real game looks like and the same seed
// always gives the same frame.
import { EVENT_COMPLETE, EVENT_OVER } from './world.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { MISSION, SCAN, SHIP, STATION } from './config.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 45;
const SCAN_SECONDS = 60;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Steer the ship toward a point with damped velocity: full thrust far away, braking near. */
function steerTo(state, targetX, targetY) {
  const ship = state.ship;
  const dx = targetX - ship.x;
  const dy = targetY - ship.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 4) return { x: 0, y: 0, scan: false };
  // Desired speed grows with distance, capped at the ship's top speed.
  const desired = Math.min(SHIP.maxSpeed * 0.85, 60 + distance * 0.55);
  const wantX = (dx / distance) * desired;
  const wantY = (dy / distance) * desired;
  const errorX = wantX - ship.vx;
  const errorY = wantY - ship.vy;
  const errorLength = Math.hypot(errorX, errorY);
  if (errorLength < 12) return { x: 0, y: 0, scan: false };
  return { x: errorX / errorLength, y: errorY / errorLength, scan: false };
}

/** The autopilot's one decision per step: where to fly, and whether to scan. */
function autopilot(world) {
  const state = world.state;
  const ship = state.ship;
  // Fuel low and not docked: head home.
  if (ship.fuel < 28 && !state.docked) return steerTo(state, STATION.x, STATION.y);
  const target = world.nearestUnsurveyed();
  if (target === null) return { x: 0, y: 0, scan: false };
  const distance = Math.hypot(target.x - ship.x, target.y - ship.y) - target.radius;
  // In scan range and slow enough: hold still and scan.
  if (distance < SCAN.range * 0.8 && Math.hypot(ship.vx, ship.vy) < 70) {
    return { x: -ship.vx / 70, y: -ship.vy / 70, scan: true };
  }
  // Shy away from the nearest asteroid when it is close and closing.
  let control = steerTo(state, target.x, target.y);
  for (const asteroid of state.asteroids) {
    const ax = asteroid.x - ship.x;
    const ay = asteroid.y - ship.y;
    const d = Math.hypot(ax, ay);
    if (d < asteroid.radius + 90) {
      const closing = (ax * ship.vx + ay * ship.vy) / Math.max(1, d);
      if (closing > 20) {
        const side = ax * control.y - ay * control.x >= 0 ? 1 : -1;
        const nx = -ay / d;
        const ny = ax / d;
        control = { x: control.x + nx * side * 0.9, y: control.y + ny * side * 0.9, scan: false };
      }
    }
  }
  // Never fly into a flare zone on purpose: push away from the sun near one.
  const sunDistance = Math.hypot(ship.x - 300, ship.y - 300);
  if (sunDistance < 620 && target.id !== 'pyre') {
    control = { x: control.x + ((ship.x - 300) / sunDistance) * 0.6, y: control.y + ((ship.y - 300) / sunDistance) * 0.6, scan: false };
  }
  const length = Math.hypot(control.x, control.y);
  if (length > 1) {
    control.x /= length;
    control.y /= length;
  }
  return control;
}

/**
 * Set `world` to the named scene (start, play, scan, dock or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'dock') {
    // Fly home to Lantern Anchorage and sit docked while fuel and hull climb back.
    let dockedSeconds = 0;
    for (let index = 0; index < 120 / SAMPLE; index += 1) {
      const control = steerTo(world.state, STATION.x, STATION.y);
      world.step(SAMPLE, control, false);
      if (world.state.docked) {
        dockedSeconds += SAMPLE;
        if (dockedSeconds > 3) break;
      }
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / SAMPLE; index += 1) world.step(SAMPLE, { x: 0, y: 0, scan: false }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'scan' ? SCAN_SECONDS : PLAY_SECONDS;
  let events = 0;
  for (let index = 0; index < limit / SAMPLE; index += 1) {
    events = world.step(SAMPLE, autopilot(world), false);
    if (events & EVENT_COMPLETE) break;
    if (events & EVENT_OVER) break;
    // The scan scene stops mid-scan, the ring half full, the log already talking.
    if (name === 'scan' && world.state.scanTarget !== null && world.state.scanProgress > 0.45) break;
  }
  const over = world.state.over;
  const complete = world.state.complete;
  return {
    screen: complete ? SCREEN_COMPLETE : over ? SCREEN_OVER : SCREEN_PLAY,
    best: complete ? world.state.score : 0,
  };
}
