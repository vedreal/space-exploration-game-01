// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, paused, mission lost and survey complete. A mouse
// click sets a waypoint the ship steers toward until it arrives or the player thrusts by hand.
//
// ?seed=N fixes the star map and the asteroid drift. ?shot=start|play|scan|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_COMPLETE, EVENT_DISCOVERED, EVENT_DOCKED, EVENT_FUEL_LOW, EVENT_HIT, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
// Surface load errors for screenshot tooling: a failed module leaves __shotError set.
window.addEventListener('error', (event) => {
  window.__shotError = String(event.message ?? event.error ?? 'unknown error');
});
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { thrusting: false, muted: false, waypoint: null });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let waypoint = null;
  let muted = false;
  let lastScanTick = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each discovery.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    waypoint = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey nine sites before the clock runs out.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Mission lost. ${world.state.overReason} Score ${world.state.score}. Best ${best}.`);
  }

  function completeGame() {
    screen = SCREEN_COMPLETE;
    audio.complete();
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Survey complete. Final score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_COMPLETE) startGame();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  /** Steer toward the click waypoint with the same damped control the shots use. */
  function waypointControl() {
    if (waypoint === null) return null;
    const ship = world.state.ship;
    const dx = waypoint.x - ship.x;
    const dy = waypoint.y - ship.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 24) {
      waypoint = null;
      return null;
    }
    const desired = Math.min(300, 60 + distance * 0.5);
    const errorX = (dx / distance) * desired - ship.vx;
    const errorY = (dy / distance) * desired - ship.vy;
    const errorLength = Math.hypot(errorX, errorY);
    if (errorLength < 10) return { x: 0, y: 0 };
    return { x: errorX / errorLength, y: errorY / errorLength };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0, scan: false }, true);
      return;
    }
    const keys = input.thrust();
    const clicked = input.takeWaypoint();
    if (clicked !== null) {
      // The click is in canvas CSS pixels; scale it to the 1280 by 720 logical view, then add
      // the camera offset to get the waypoint in world coordinates.
      const rect = canvas.getBoundingClientRect();
      const viewX = clicked.x * (1280 / rect.width);
      const viewY = clicked.y * (720 / rect.height);
      const cameraX = Math.max(0, Math.min(3600 - 1280, world.state.ship.x - 640));
      const cameraY = Math.max(0, Math.min(2400 - 720, world.state.ship.y - 360));
      waypoint = { x: cameraX + viewX, y: cameraY + viewY };
    }
    let control = { x: keys.x, y: keys.y, scan: input.scanning() };
    if (keys.x === 0 && keys.y === 0) {
      const auto = waypointControl();
      if (auto !== null) control = { x: auto.x, y: auto.y, scan: input.scanning() };
    } else {
      waypoint = null;
    }
    const events = world.step(STEP, control, false);
    if (events & EVENT_DISCOVERED) {
      audio.discovered();
      announce(world.state.log[world.state.log.length - 1].text);
    }
    if (events & EVENT_HIT) {
      audio.hit();
      announce(`Asteroid strike. Hull ${Math.floor(world.state.ship.hull)}.`);
    }
    if (events & EVENT_FUEL_LOW) {
      audio.lowFuel();
      announce('Fuel low. Return to Lantern Anchorage.');
    }
    if (events & EVENT_DOCKED) audio.docked();
    if (world.state.scanTarget !== null && world.state.elapsed - lastScanTick > 0.25) {
      lastScanTick = world.state.elapsed;
      audio.scanTick(world.state.scanProgress);
    }
    if (events & EVENT_COMPLETE) completeGame();
    else if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const keys = input.thrust();
    renderer.draw(world.state, screen, best, {
      thrusting: screen === SCREEN_PLAY && (keys.x !== 0 || keys.y !== 0 || waypoint !== null),
      muted,
      waypoint,
    });
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Reach. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
