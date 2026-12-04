// The game's rules and state, with no drawing and no browser in it: the survey skiff, the nine
// sites of the Ember Reach, the asteroid belt, the flare zones, fuel, hull, the mission clock,
// scanning and the discovery log. step() advances one fixed step and returns what happened as
// bit flags, so the caller can react without the world knowing about screens or sound. The
// simulation is deterministic: given a seed, the same controls give the same world.
import { ASTEROIDS, FLARES, MISSION, SCAN, SHIP, SITES, STATION, SUN, WORLD } from './config.js';
import { range } from './random.js';

export const EVENT_DISCOVERED = 1;
export const EVENT_HIT = 2;
export const EVENT_FUEL_LOW = 4;
export const EVENT_DOCKED = 8;
export const EVENT_OVER = 16;
export const EVENT_COMPLETE = 32;

/** How far the ship must slow before docking counts. */
const DOCK_SPEED = 140;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `T+${minutes}:${rest < 10 ? '0' : ''}${rest}`;
}

export function createWorld(random) {
  const ship = { x: STATION.x + 120, y: STATION.y, vx: 0, vy: 0, angle: 0, fuel: MISSION.fuelMax, hull: MISSION.hullMax, invulnerable: 0 };
  const sites = SITES.map((site) => ({ ...site, surveyed: false, visible: !site.hidden }));
  const asteroids = [];
  for (let index = 0; index < ASTEROIDS.count; index += 1) {
    const angle = random() * Math.PI * 2;
    const radius = ASTEROIDS.ring * (0.55 + random() * 0.75);
    const speed = range(random, ASTEROIDS.minSpeed, ASTEROIDS.maxSpeed);
    const heading = random() * Math.PI * 2;
    asteroids.push({
      x: ASTEROIDS.centreX + Math.cos(angle) * radius,
      y: ASTEROIDS.centreY + Math.sin(angle) * radius * 0.7,
      vx: Math.cos(heading) * speed,
      vy: Math.sin(heading) * speed,
      radius: range(random, ASTEROIDS.minRadius, ASTEROIDS.maxRadius),
      spin: range(random, -0.6, 0.6),
      rotation: random() * Math.PI * 2,
      seed: random(),
    });
  }
  const particles = [];
  const state = {
    ship,
    sites,
    asteroids,
    particles,
    log: [],
    elapsed: 0,
    timeLeft: MISSION.timeLimit,
    data: 0,
    score: 0,
    surveyedCount: 0,
    scanTarget: null,
    scanProgress: 0,
    docked: false,
    inFlare: false,
    fuelLowWarned: false,
    outOfFuelTime: 0,
    over: false,
    overReason: '',
    complete: false,
    timeBonus: 0,
    hullBonus: 0,
  };

  function addLog(text) {
    state.log.push({ time: formatClock(state.elapsed), text });
    if (state.log.length > 40) state.log.shift();
  }

  function addParticles(x, y, count, colour, speed) {
    for (let index = 0; index < count; index += 1) {
      if (particles.length >= 240) return;
      const angle = random() * Math.PI * 2;
      const velocity = range(random, speed * 0.3, speed);
      particles.push({ x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, life: range(random, 0.4, 0.9), maxLife: 0.9, colour, size: range(random, 1.5, 3.5) });
    }
  }

  function reset() {
    ship.x = STATION.x + 120;
    ship.y = STATION.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = 0;
    ship.fuel = MISSION.fuelMax;
    ship.hull = MISSION.hullMax;
    ship.invulnerable = 0;
    for (const site of sites) {
      site.surveyed = false;
      site.visible = !site.hidden;
    }
    for (const asteroid of asteroids) {
      // Asteroids keep their seeded drift; only the ship and the survey reset.
      asteroid.rotation = asteroid.seed * Math.PI * 2;
    }
    particles.length = 0;
    state.log.length = 0;
    state.elapsed = 0;
    state.timeLeft = MISSION.timeLimit;
    state.data = 0;
    state.score = 0;
    state.surveyedCount = 0;
    state.scanTarget = null;
    state.scanProgress = 0;
    state.docked = false;
    state.inFlare = false;
    state.fuelLowWarned = false;
    state.outOfFuelTime = 0;
    state.over = false;
    state.overReason = '';
    state.complete = false;
    state.timeBonus = 0;
    state.hullBonus = 0;
    addLog('Kestrel away from Lantern Anchorage. Chart the Ember Reach.');
    addLog('Nine sites to survey. Scan with E when close. Mind the fuel.');
  }

  /** The nearest site that can be surveyed, or null. Hidden sites do not exist yet. */
  function nearestUnsurveyed() {
    let best = null;
    let bestDistance = Infinity;
    for (const site of sites) {
      if (!site.visible || site.surveyed) continue;
      const d = distance(ship.x, ship.y, site.x, site.y) - site.radius;
      if (d < bestDistance) {
        bestDistance = d;
        best = site;
      }
    }
    return best;
  }

  function discover(site) {
    site.surveyed = true;
    state.surveyedCount += 1;
    state.data += site.data;
    state.score += site.data * 10;
    state.fuel = Math.max(0, state.fuel - SCAN.fuelCost);
    addLog(`Surveyed ${site.name}: ${site.detail}. +${site.data} data.`);
    addParticles(site.x, site.y, 26, site.colour, 90);
    if (site.fuelBonus) {
      state.fuel = Math.min(MISSION.fuelMax, state.fuel + site.fuelBonus);
      addLog(`Cracked Thessa ice: +${site.fuelBonus} fuel.`);
    }
    if (site.id === 'halcyon') {
      const shroud = sites.find((s) => s.id === 'shroud');
      if (shroud && !shroud.visible) {
        shroud.visible = true;
        addLog('Halcyon log decoded: a fold in the dark, north of here. The Shroud.');
      }
    }
    if (site.timeBonus) {
      state.timeLeft += site.timeBonus;
      addLog(`The Shroud hums back: +${site.timeBonus}s on the mission clock.`);
    }
    if (state.surveyedCount === sites.length) {
      state.complete = true;
      state.timeBonus = Math.floor(state.timeLeft) * MISSION.timeBonusPerSecond;
      state.hullBonus = Math.floor(ship.hull) * MISSION.hullBonusPerPoint;
      state.score += state.timeBonus + state.hullBonus;
      addLog(`Survey complete. All nine sites charted. Score ${state.score}.`);
    }
  }

  /**
   * One fixed step. `control` is { x, y, scan }: a thrust vector with each component in
   * [-1, 1] and whether the scan key is held. With `harmless` set (the title screen's
   * backdrop) the ship drifts, nothing is scanned and nothing can end the mission.
   */
  function step(dt, control, harmless) {
    if (state.over || state.complete) return 0;
    let events = 0;
    state.elapsed += dt;
    if (!harmless) state.timeLeft -= dt;

    const thrustMagnitude = Math.min(1, Math.hypot(control.x, control.y));
    const hasFuel = ship.fuel > 0;
    if (!harmless && thrustMagnitude > 0 && hasFuel) {
      ship.vx += (control.x / (thrustMagnitude || 1)) * SHIP.accel * thrustMagnitude * dt;
      ship.vy += (control.y / (thrustMagnitude || 1)) * SHIP.accel * thrustMagnitude * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * thrustMagnitude * dt);
      if (Math.hypot(ship.vx, ship.vy) > 4) ship.angle = Math.atan2(ship.vy, ship.vx);
      addParticles(
        ship.x - Math.cos(ship.angle) * SHIP.radius,
        ship.y - Math.sin(ship.angle) * SHIP.radius,
        2, '#7ef0d4', 40,
      );
      if (!state.fuelLowWarned && ship.fuel < 20) {
        state.fuelLowWarned = true;
        events |= EVENT_FUEL_LOW;
        addLog('Fuel low. Return to Lantern Anchorage or crack Thessa ice.');
      }
    }
    if (!hasFuel && !harmless) {
      state.outOfFuelTime += dt;
      if (state.outOfFuelTime > 20) {
        state.over = true;
        state.overReason = 'Out of fuel, adrift in the dark.';
        addLog('Fuel gone. The Kestrel drifts, cold and quiet.');
        return events | EVENT_OVER;
      }
    } else {
      state.outOfFuelTime = 0;
    }

    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > WORLD.width - SHIP.radius) { ship.x = WORLD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > WORLD.height - SHIP.radius) { ship.y = WORLD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.4; }
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    // Docking at Lantern Anchorage refuels and repairs, but only when flying slow.
    const stationDistance = distance(ship.x, ship.y, STATION.x, STATION.y);
    const wasDocked = state.docked;
    state.docked = stationDistance < MISSION.dockRange && speed < DOCK_SPEED;
    if (state.docked && !harmless) {
      if (!wasDocked) {
        events |= EVENT_DOCKED;
        addLog('Docked at Lantern Anchorage. Refuelling.');
      }
      ship.fuel = Math.min(MISSION.fuelMax, ship.fuel + MISSION.dockRefuel * dt);
      ship.hull = Math.min(MISSION.hullMax, ship.hull + MISSION.dockRepair * dt);
      if (ship.fuel >= MISSION.fuelMax) state.fuelLowWarned = false;
    }

    // Flare zones drain the hull.
    state.inFlare = false;
    if (!harmless) {
      for (const flare of FLARES) {
        if (distance(ship.x, ship.y, flare.x, flare.y) < flare.radius) {
          state.inFlare = true;
          ship.hull -= flare.hullPerSecond * dt;
          break;
        }
      }
    }

    // Asteroids drift, spin, and hurt when they clip the ship.
    for (const asteroid of asteroids) {
      asteroid.x += asteroid.vx * dt;
      asteroid.y += asteroid.vy * dt;
      asteroid.rotation += asteroid.spin * dt;
      if (asteroid.x < 0) { asteroid.x = 0; asteroid.vx = Math.abs(asteroid.vx); }
      if (asteroid.x > WORLD.width) { asteroid.x = WORLD.width; asteroid.vx = -Math.abs(asteroid.vx); }
      if (asteroid.y < 0) { asteroid.y = 0; asteroid.vy = Math.abs(asteroid.vy); }
      if (asteroid.y > WORLD.height) { asteroid.y = WORLD.height; asteroid.vy = -Math.abs(asteroid.vy); }
      if (harmless || ship.invulnerable > 0) continue;
      if (distance(ship.x, ship.y, asteroid.x, asteroid.y) < asteroid.radius + SHIP.radius) {
        ship.hull -= SHIP.hitDamage;
        ship.invulnerable = SHIP.invulnerable;
        const push = Math.atan2(ship.y - asteroid.y, ship.x - asteroid.x);
        ship.vx += Math.cos(push) * 180;
        ship.vy += Math.sin(push) * 180;
        addParticles(ship.x, ship.y, 14, '#e07a4f', 120);
        events |= EVENT_HIT;
        addLog(`Asteroid strike. Hull ${Math.max(0, Math.floor(ship.hull))}.`);
      }
    }

    // The sun itself is a wall of fire.
    if (!harmless && distance(ship.x, ship.y, SUN.x, SUN.y) < SUN.radius + SHIP.radius) {
      ship.hull -= 30 * dt;
      state.inFlare = true;
    }

    // Scanning: hold the key near an unsurveyed site and the ring fills.
    state.scanTarget = null;
    if (!harmless && control.scan) {
      let target = null;
      let targetDistance = Infinity;
      for (const site of sites) {
        if (!site.visible || site.surveyed) continue;
        const d = distance(ship.x, ship.y, site.x, site.y) - site.radius;
        if (d < SCAN.range && d < targetDistance) {
          targetDistance = d;
          target = site;
        }
      }
      if (target !== null) {
        state.scanTarget = target;
        state.scanProgress += dt / SCAN.seconds;
        if (state.scanProgress >= 1) {
          state.scanProgress = 0;
          discover(target);
          events |= EVENT_DISCOVERED;
          if (state.complete) return events | EVENT_COMPLETE;
        }
      } else {
        state.scanProgress = Math.max(0, state.scanProgress - dt / (SCAN.seconds * 0.5));
      }
    } else {
      state.scanProgress = Math.max(0, state.scanProgress - dt / (SCAN.seconds * 0.5));
    }

    // Particles fade.
    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.life -= dt;
      if (particle.life <= 0) particles.splice(index, 1);
    }

    if (!harmless && ship.hull <= 0) {
      ship.hull = 0;
      state.over = true;
      state.overReason = 'Hull breached. The Kestrel is lost.';
      addLog('Hull breached. The Kestrel is lost.');
      return events | EVENT_OVER;
    }
    if (!harmless && state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.over = true;
      state.overReason = 'The mission clock ran out.';
      addLog(`Time up. ${state.surveyedCount} of ${sites.length} sites charted.`);
      return events | EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, nearestUnsurveyed };
}
