// Everything the eye sees: the star map, the sun and its flare zones, the nine sites, the
// asteroid belt, the survey skiff with its thrust flame and drift trail, the HUD with fuel,
// hull, data, the mission clock and the discovery log, the minimap, and the title, pause and
// end screens. The camera follows the ship across the 3600 by 2400 world.
import { ASTEROIDS, FLARES, FONT, MISSION, PALETTE, SCAN, SITES, STATION, SUN, VIEW, WORLD } from './config.js';
import { createRandom, range } from './random.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_COMPLETE = 4;

const STAR_SEED = 1337;

function makeStars(random, count, layer) {
  const stars = [];
  for (let index = 0; index < count; index += 1) {
    stars.push({ x: random() * WORLD.width, y: random() * WORLD.height, size: range(random, 0.6, 1.8 + layer), twinkle: random() * Math.PI * 2, layer });
  }
  return stars;
}

function makeAsteroidShape(seed) {
  const random = createRandom(Math.floor(seed * 100000) + 7);
  const points = [];
  const vertices = 8;
  for (let index = 0; index < vertices; index += 1) {
    const angle = (index / vertices) * Math.PI * 2;
    const radius = 0.72 + random() * 0.5;
    points.push({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
  }
  return points;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const starRandom = createRandom(STAR_SEED);
  const stars = [
    ...makeStars(starRandom, 150, 0.25),
    ...makeStars(starRandom, 120, 0.55),
    ...makeStars(starRandom, 90, 1),
  ];
  const nebulae = [
    { x: 700, y: 1750, radius: 420, colour: 'rgba(150, 90, 220, 0.10)' },
    { x: 2600, y: 400, radius: 380, colour: 'rgba(60, 120, 200, 0.08)' },
    { x: 3200, y: 2000, radius: 340, colour: 'rgba(220, 90, 80, 0.07)' },
  ];

  function resize() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = Math.floor(VIEW.width * scale);
    canvas.height = Math.floor(VIEW.height * scale);
    canvas.style.width = `${canvas.width}px`;
    canvas.style.height = `${canvas.height}px`;
  }
  window.addEventListener('resize', resize);
  resize();

  function cameraFor(state) {
    const ship = state.ship;
    return {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2)),
    };
  }

  function wrap(value, size) {
    return ((value % size) + size) % size;
  }

  function drawBackground(camera, elapsed) {
    const gradient = context.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, PALETTE.spaceEdge);
    gradient.addColorStop(1, PALETTE.space);
    context.fillStyle = gradient;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const star of stars) {
      const x = wrap(star.x - camera.x * star.layer, WORLD.width) - (WORLD.width - VIEW.width) * 0;
      const y = wrap(star.y - camera.y * star.layer, WORLD.height);
      const sx = x > VIEW.width ? x - WORLD.width : x;
      const sy = y > VIEW.height ? y - WORLD.height : y;
      if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
      const alpha = 0.45 + 0.4 * Math.sin(elapsed * 1.7 + star.twinkle);
      context.globalAlpha = Math.max(0.15, alpha);
      context.fillStyle = PALETTE.star;
      context.fillRect(sx, sy, star.size, star.size);
    }
    context.globalAlpha = 1;
    for (const nebula of nebulae) {
      const x = nebula.x - camera.x;
      const y = nebula.y - camera.y;
      if (x < -nebula.radius || x > VIEW.width + nebula.radius || y < -nebula.radius || y > VIEW.height + nebula.radius) continue;
      const glow = context.createRadialGradient(x, y, 0, x, y, nebula.radius);
      glow.addColorStop(0, nebula.colour);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      context.fillStyle = glow;
      context.fillRect(x - nebula.radius, y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }
  }

  function drawSun(camera, elapsed) {
    const x = SUN.x - camera.x;
    const y = SUN.y - camera.y;
    if (x < -SUN.radius * 3.2 || x > VIEW.width + SUN.radius * 3.2 || y < -SUN.radius * 3.2 || y > VIEW.height + SUN.radius * 3.2) return;
    const pulse = 1 + 0.04 * Math.sin(elapsed * 2);
    const glow = context.createRadialGradient(x, y, SUN.radius * 0.4, x, y, SUN.radius * 3.2);
    glow.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 140, 60, 0.18)');
    glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
    context.fillStyle = glow;
    context.fillRect(x - SUN.radius * 3.2, y - SUN.radius * 3.2, SUN.radius * 6.4, SUN.radius * 6.4);
    context.fillStyle = '#ffb84d';
    context.beginPath();
    context.arc(x, y, SUN.radius * pulse, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffe1a1';
    context.beginPath();
    context.arc(x, y, SUN.radius * 0.62 * pulse, 0, Math.PI * 2);
    context.fill();
    for (const flare of FLARES) {
      const fx = flare.x - camera.x;
      const fy = flare.y - camera.y;
      const alpha = 0.10 + 0.06 * Math.sin(elapsed * 3 + flare.x);
      context.strokeStyle = `rgba(229, 83, 75, ${alpha + 0.12})`;
      context.lineWidth = 2;
      context.setLineDash([10, 8]);
      context.beginPath();
      context.arc(fx, fy, flare.radius, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      context.fillStyle = `rgba(229, 83, 75, ${alpha * 0.5})`;
      context.beginPath();
      context.arc(fx, fy, flare.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.danger;
    context.font = `600 12px ${FONT}`;
    context.textAlign = 'center';
    context.fillText('EMBER', x, y - SUN.radius - 12);
    context.fillText('FLARE ZONES', (FLARES[0].x - camera.x), (FLARES[0].y - camera.y) - FLARES[0].radius - 8);
  }

  function drawStation(camera, elapsed) {
    const x = STATION.x - camera.x;
    const y = STATION.y - camera.y;
    if (x < -STATION.radius - 90 || x > VIEW.width + STATION.radius + 90 || y < -STATION.radius - 90 || y > VIEW.height + STATION.radius + 90) return;
    context.strokeStyle = '#c9d4e2';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(x, y, STATION.radius, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = '#5a6b84';
    context.lineWidth = 2;
    for (let index = 0; index < 4; index += 1) {
      const angle = (index / 4) * Math.PI * 2 + elapsed * 0.08;
      context.beginPath();
      context.moveTo(x + Math.cos(angle) * 12, y + Math.sin(angle) * 12);
      context.lineTo(x + Math.cos(angle) * STATION.radius, y + Math.sin(angle) * STATION.radius);
      context.stroke();
    }
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(x, y, 10, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.text;
    context.font = `600 12px ${FONT}`;
    context.textAlign = 'center';
    context.fillText('LANTERN ANCHORAGE', x, y - STATION.radius - 10);
    context.fillStyle = PALETTE.muted;
    context.font = `11px ${FONT}`;
    context.fillText('dock to refuel + repair', x, y + STATION.radius + 16);
  }

  function drawSite(site, camera, elapsed, isScanTarget, scanProgress) {
    const x = site.x - camera.x;
    const y = site.y - camera.y;
    if (x < -site.radius - 80 || x > VIEW.width + site.radius + 80 || y < -site.radius - 80 || y > VIEW.height + site.radius + 80) return;
    const r = site.radius;
    if (site.kind === 'nebula') {
      const glow = context.createRadialGradient(x, y, 0, x, y, r * 2.2);
      glow.addColorStop(0, 'rgba(183, 138, 224, 0.35)');
      glow.addColorStop(1, 'rgba(183, 138, 224, 0)');
      context.fillStyle = glow;
      context.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
    }
    if (site.kind === 'anomaly') {
      const swirl = 1 + 0.08 * Math.sin(elapsed * 2.4);
      for (let ring = 3; ring >= 1; ring -= 1) {
        context.strokeStyle = `rgba(126, 240, 212, ${0.55 - ring * 0.12})`;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(x, y, (r * ring) / 3 * swirl, elapsed * (ring % 2 === 0 ? 1 : -1), elapsed * (ring % 2 === 0 ? 1 : -1) + Math.PI * 1.5);
        context.stroke();
      }
      context.fillStyle = '#0d2b26';
      context.beginPath();
      context.arc(x, y, r * 0.45, 0, Math.PI * 2);
      context.fill();
    } else if (site.kind === 'wreck') {
      context.save();
      context.translate(x, y);
      context.rotate(-0.5 + 0.05 * Math.sin(elapsed * 0.5));
      context.fillStyle = '#6b7280';
      context.fillRect(-r * 0.9, -8, r * 1.8, 16);
      context.fillStyle = '#4b5563';
      context.fillRect(-r * 0.4, -16, r * 0.5, 32);
      context.fillStyle = Math.sin(elapsed * 4) > 0 ? '#ff5a4d' : '#7a2020';
      context.beginPath();
      context.arc(r * 0.7, -4, 3, 0, Math.PI * 2);
      context.fill();
      context.restore();
    } else if (site.kind === 'asteroid') {
      context.fillStyle = '#8a6f4d';
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#6b5638';
      for (let index = 0; index < 5; index += 1) {
        const angle = index * 1.35;
        context.beginPath();
        context.arc(x + Math.cos(angle) * r * 0.5, y + Math.sin(angle) * r * 0.5, r * 0.18, 0, Math.PI * 2);
        context.fill();
      }
    } else {
      const gradient = context.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      gradient.addColorStop(0, site.colour);
      gradient.addColorStop(1, '#0a0e1a');
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.fill();
      if (site.kind === 'gas giant') {
        context.strokeStyle = 'rgba(238, 241, 245, 0.55)';
        context.lineWidth = 3;
        context.beginPath();
        context.ellipse(x, y, r * 1.7, r * 0.32, -0.35, 0, Math.PI * 2);
        context.stroke();
        context.strokeStyle = 'rgba(232, 201, 106, 0.5)';
        context.lineWidth = 5;
        context.beginPath();
        context.arc(x, y - r * 0.18, r * 0.86, Math.PI * 1.15, Math.PI * 1.85);
        context.stroke();
        context.beginPath();
        context.arc(x, y + r * 0.22, r * 0.86, Math.PI * 0.15, Math.PI * 0.85);
        context.stroke();
      }
      if (site.kind === 'volcanic' || site.kind === 'scorched') {
        context.fillStyle = 'rgba(255, 120, 60, 0.85)';
        context.beginPath();
        context.arc(x - r * 0.3, y + r * 0.2, r * 0.16, 0, Math.PI * 2);
        context.arc(x + r * 0.35, y - r * 0.25, r * 0.12, 0, Math.PI * 2);
        context.fill();
      }
      if (site.kind === 'ice') {
        context.strokeStyle = 'rgba(238, 241, 245, 0.7)';
        context.lineWidth = 2;
        context.beginPath();
        context.arc(x, y - r * 0.3, r * 0.7, Math.PI * 1.1, Math.PI * 1.7);
        context.arc(x, y + r * 0.35, r * 0.6, Math.PI * 0.1, Math.PI * 0.7);
        context.stroke();
      }
      if (site.kind === 'verdant') {
        context.fillStyle = 'rgba(238, 241, 245, 0.35)';
        context.beginPath();
        context.ellipse(x - r * 0.2, y - r * 0.35, r * 0.5, r * 0.16, 0.3, 0, Math.PI * 2);
        context.ellipse(x + r * 0.25, y + r * 0.3, r * 0.45, r * 0.14, -0.2, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Surveyed sites wear a gold ring; the scan target wears a progress ring.
    if (site.surveyed) {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(x, y, r + 7, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = PALETTE.gold;
      context.font = `700 11px ${FONT}`;
      context.textAlign = 'center';
      context.fillText('SURVEYED', x, y - r - 14);
    } else if (!isScanTarget) {
      context.fillStyle = PALETTE.text;
      context.font = `600 13px ${FONT}`;
      context.textAlign = 'center';
      context.fillText(site.name.toUpperCase(), x, y - r - 12);
      context.fillStyle = PALETTE.muted;
      context.font = `11px ${FONT}`;
      context.fillText('unsurveyed', x, y + r + 16);
    }
    if (isScanTarget && scanProgress > 0) {
      context.strokeStyle = PALETTE.accent;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(x, y, r + 16, -Math.PI / 2, -Math.PI / 2 + scanProgress * Math.PI * 2);
      context.stroke();
      context.fillStyle = PALETTE.accent;
      context.font = `700 12px ${FONT}`;
      context.textAlign = 'center';
      context.fillText(`SCANNING ${Math.floor(scanProgress * 100)}%`, x, y + r + 32);
    }
  }

  function drawAsteroids(state, camera) {
    context.fillStyle = '#7d7468';
    context.strokeStyle = '#57503f';
    context.lineWidth = 1.5;
    for (const asteroid of state.asteroids) {
      const x = asteroid.x - camera.x;
      const y = asteroid.y - camera.y;
      if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
      const shape = makeAsteroidShape(asteroid.seed);
      context.beginPath();
      for (let index = 0; index < shape.length; index += 1) {
        const point = shape[index];
        const px = x + (point.x * Math.cos(asteroid.rotation) - point.y * Math.sin(asteroid.rotation)) * asteroid.radius;
        const py = y + (point.x * Math.sin(asteroid.rotation) + point.y * Math.cos(asteroid.rotation)) * asteroid.radius;
        if (index === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      context.stroke();
    }
  }

  function drawShip(state, camera, thrusting) {
    const ship = state.ship;
    const x = ship.x - camera.x;
    const y = ship.y - camera.y;
    if (ship.invulnerable > 0 && Math.floor(state.elapsed * 12) % 2 === 0) return;
    context.save();
    context.translate(x, y);
    context.rotate(ship.angle);
    if (thrusting) {
      const flicker = 14 + 8 * Math.sin(state.elapsed * 47);
      const flame = context.createLinearGradient(-14, 0, -14 - flicker - 12, 0);
      flame.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
      flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
      context.fillStyle = flame;
      context.beginPath();
      context.moveTo(-12, -5);
      context.lineTo(-14 - flicker - 10, 0);
      context.lineTo(-12, 5);
      context.closePath();
      context.fill();
    }
    // The Kestrel: a swept survey skiff, nose forward, twin wings, red trim.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(20, 0);
    context.lineTo(-6, -7);
    context.lineTo(-14, -16);
    context.lineTo(-10, -5);
    context.lineTo(-14, 0);
    context.lineTo(-10, 5);
    context.lineTo(-14, 16);
    context.lineTo(-6, 7);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shipTrim;
    context.fillRect(-4, -2, 8, 4);
    context.fillStyle = '#1b2b44';
    context.beginPath();
    context.arc(8, 0, 3.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Drift trail.
    context.strokeStyle = 'rgba(126, 240, 212, 0.35)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x - Math.cos(ship.angle) * 16, y - Math.sin(ship.angle) * 16);
    context.lineTo(x - Math.cos(ship.angle) * 16 - ship.vx * 0.12, y - Math.sin(ship.angle) * 16 - ship.vy * 0.12);
    context.stroke();
  }

  function drawParticles(state, camera) {
    for (const particle of state.particles) {
      const alpha = Math.max(0, particle.life / particle.maxLife);
      context.globalAlpha = alpha;
      context.fillStyle = particle.colour;
      context.beginPath();
      context.arc(particle.x - camera.x, particle.y - camera.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawScanRange(state, camera) {
    const ship = state.ship;
    let nearest = null;
    let nearestDistance = Infinity;
    for (const site of state.sites) {
      if (!site.visible || site.surveyed) continue;
      const d = Math.hypot(ship.x - site.x, ship.y - site.y) - site.radius;
      if (d < nearestDistance) {
        nearestDistance = d;
        nearest = site;
      }
    }
    if (nearest !== null && nearestDistance < SCAN.range + 120) {
      context.strokeStyle = 'rgba(126, 240, 212, 0.35)';
      context.lineWidth = 1.5;
      context.setLineDash([6, 6]);
      context.beginPath();
      context.arc(nearest.x - camera.x, nearest.y - camera.y, nearest.radius + SCAN.range * 0.45, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      if (state.scanTarget === null) {
        context.fillStyle = PALETTE.accent;
        context.font = `700 12px ${FONT}`;
        context.textAlign = 'center';
        context.fillText('HOLD E TO SCAN', nearest.x - camera.x, nearest.y - camera.y + nearest.radius + 32);
      }
    }
  }

  function bar(x, y, width, height, fraction, colour, label, valueText) {
    context.fillStyle = 'rgba(0, 0, 0, 0.45)';
    context.fillRect(x, y, width, height);
    context.fillStyle = colour;
    context.fillRect(x + 1, y + 1, Math.max(0, (width - 2) * Math.max(0, Math.min(1, fraction))), height - 2);
    context.fillStyle = PALETTE.text;
    context.font = `700 12px ${FONT}`;
    context.textAlign = 'left';
    context.fillText(label, x, y - 6);
    context.textAlign = 'right';
    context.fillText(valueText, x + width, y - 6);
  }

  function drawHud(state, screen, best) {
    context.fillStyle = 'rgba(7, 10, 22, 0.82)';
    context.fillRect(0, 0, VIEW.width, 58);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 58, VIEW.width, 1);
    context.fillStyle = PALETTE.accent;
    context.font = `800 17px ${FONT}`;
    context.textAlign = 'left';
    context.fillText('EMBER REACH', 16, 24);
    context.fillStyle = PALETTE.muted;
    context.font = `11px ${FONT}`;
    context.fillText('survey skiff Kestrel', 16, 42);
    bar(190, 34, 150, 10, state.ship.fuel / MISSION.fuelMax, state.ship.fuel < 20 ? PALETTE.danger : PALETTE.fuel, 'FUEL', `${Math.floor(state.ship.fuel)}`);
    bar(360, 34, 150, 10, state.ship.hull / MISSION.hullMax, PALETTE.hull, 'HULL', `${Math.floor(state.ship.hull)}`);
    context.fillStyle = PALETTE.text;
    context.font = `700 12px ${FONT}`;
    context.textAlign = 'left';
    context.fillText('DATA', 530, 28);
    context.fillStyle = PALETTE.gold;
    context.font = `800 20px ${FONT}`;
    context.fillText(`${state.data}`, 530, 48);
    const timeLeft = Math.max(0, state.timeLeft);
    const minutes = Math.floor(timeLeft / 60);
    const seconds = Math.floor(timeLeft % 60);
    context.fillStyle = timeLeft < 60 ? PALETTE.danger : PALETTE.text;
    context.font = `700 12px ${FONT}`;
    context.fillText('TIME', 610, 28);
    context.font = `800 20px ${FONT}`;
    context.fillText(`${minutes}:${seconds < 10 ? '0' : ''}${seconds}`, 610, 48);
    context.fillStyle = PALETTE.text;
    context.font = `700 12px ${FONT}`;
    context.fillText('SITES', 700, 28);
    context.font = `800 20px ${FONT}`;
    context.fillText(`${state.surveyedCount} / ${SITES.length}`, 700, 48);
    context.fillStyle = PALETTE.muted;
    context.font = `700 12px ${FONT}`;
    context.textAlign = 'right';
    context.fillText(`SCORE ${state.score}`, VIEW.width - 16, 28);
    context.fillText(`BEST ${best}`, VIEW.width - 16, 46);
    if (state.ship.fuel < 20 && screen === SCREEN_PLAY) {
      context.fillStyle = Math.sin(state.elapsed * 6) > 0 ? PALETTE.danger : PALETTE.text;
      context.font = `800 15px ${FONT}`;
      context.textAlign = 'center';
      context.fillText('FUEL LOW — DOCK AT LANTERN ANCHORAGE', VIEW.width / 2, 84);
    }
    if (state.inFlare && screen === SCREEN_PLAY) {
      context.fillStyle = PALETTE.danger;
      context.font = `800 15px ${FONT}`;
      context.textAlign = 'center';
      context.fillText('SOLAR FLARE — HULL BURNING', VIEW.width / 2, 106);
    }
  }

  function wrapText(text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line === '' ? word : `${line} ${word}`;
      if (context.measureText(test).width > maxWidth && line !== '') {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line !== '') lines.push(line);
    return lines;
  }

  function drawLog(state) {
    const panelWidth = 308;
    const panelX = VIEW.width - panelWidth - 14;
    const panelY = 72;
    const panelHeight = 218;
    context.fillStyle = 'rgba(7, 10, 22, 0.78)';
    context.fillRect(panelX, panelY, panelWidth, panelHeight);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(panelX, panelY, panelWidth, panelHeight);
    context.fillStyle = PALETTE.accent;
    context.font = `800 12px ${FONT}`;
    context.textAlign = 'left';
    context.fillText('SURVEY LOG', panelX + 12, panelY + 20);
    context.fillStyle = PALETTE.muted;
    context.font = `11px ${FONT}`;
    const entries = state.log.slice(-6);
    let y = panelY + 42;
    for (const entry of entries) {
      context.fillStyle = PALETTE.muted;
      context.fillText(entry.time, panelX + 12, y);
      context.fillStyle = PALETTE.text;
      const lines = wrapText(entry.text, panelWidth - 66);
      for (const line of lines) {
        context.fillText(line, panelX + 58, y);
        y += 14;
      }
      y += 5;
      if (y > panelY + panelHeight - 8) break;
    }
  }

  function drawMinimap(state) {
    const mapWidth = 190;
    const mapHeight = 127;
    const mapX = 16;
    const mapY = VIEW.height - mapHeight - 16;
    const scaleX = mapWidth / WORLD.width;
    const scaleY = mapHeight / WORLD.height;
    context.fillStyle = 'rgba(7, 10, 22, 0.78)';
    context.fillRect(mapX, mapY, mapWidth, mapHeight);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(mapX, mapY, mapWidth, mapHeight);
    context.fillStyle = '#ffb84d';
    context.beginPath();
    context.arc(mapX + SUN.x * scaleX, mapY + SUN.y * scaleY, 4, 0, Math.PI * 2);
    context.fill();
    for (const site of state.sites) {
      if (!site.visible) continue;
      context.fillStyle = site.surveyed ? PALETTE.gold : site.colour;
      context.beginPath();
      context.arc(mapX + site.x * scaleX, mapY + site.y * scaleY, site.surveyed ? 4 : 3, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.gold;
    context.fillRect(mapX + STATION.x * scaleX - 3, mapY + STATION.y * scaleY - 3, 6, 6);
    const ship = state.ship;
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(mapX + ship.x * scaleX, mapY + ship.y * scaleY, 3.5, 0, Math.PI * 2);
    context.fill();
    const camera = cameraFor(state);
    context.strokeStyle = 'rgba(238, 241, 245, 0.6)';
    context.strokeRect(mapX + camera.x * scaleX, mapY + camera.y * scaleY, VIEW.width * scaleX, VIEW.height * scaleY);
    context.fillStyle = PALETTE.muted;
    context.font = `700 10px ${FONT}`;
    context.textAlign = 'left';
    context.fillText('CHART', mapX, mapY - 6);
  }

  function drawHint(screen) {
    if (screen !== SCREEN_PLAY) return;
    context.fillStyle = PALETTE.muted;
    context.font = `12px ${FONT}`;
    context.textAlign = 'center';
    context.fillText('WASD / arrows thrust · hold E to scan · click to set a waypoint · P pause · M mute', VIEW.width / 2, VIEW.height - 8);
  }

  function overlay(title, lines, accent) {
    context.fillStyle = 'rgba(4, 6, 14, 0.72)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    context.fillStyle = accent;
    context.font = `800 44px ${FONT}`;
    context.textAlign = 'center';
    context.fillText(title, VIEW.width / 2, 250);
    context.fillStyle = PALETTE.text;
    context.font = `16px ${FONT}`;
    let y = 292;
    for (const line of lines) {
      context.fillText(line, VIEW.width / 2, y);
      y += 26;
    }
  }

  function drawTitle(state, best) {
    overlay('EMBER REACH', [
      'Survey skiff Kestrel, alone in a system that has never been charted.',
      'Fly to nine sites, hold E to scan them, and bring the data home before the clock runs out.',
      'Fuel is a decision: every burn spends it. Dock at Lantern Anchorage to refuel.',
      'Thessa ice can be cracked for fuel. The wreck of the Halcyon hides one last secret.',
      '',
      'WASD / arrows to thrust · hold E to scan · click to set a waypoint · P pause · M mute',
      'Press Space or click to launch',
    ], PALETTE.accent);
    context.fillStyle = PALETTE.gold;
    context.font = `700 15px ${FONT}`;
    context.fillText(best > 0 ? `Best score: ${best}` : 'First flight: no score yet', VIEW.width / 2, 250 + 26 * 7 + 30);
  }

  function draw(state, screen, best, ui) {
    const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    const camera = cameraFor(state);
    drawBackground(camera, state.elapsed);
    drawSun(camera, state.elapsed);
    drawStation(camera, state.elapsed);
    for (const site of state.sites) {
      if (!site.visible) continue;
      drawSite(site, camera, state.elapsed, state.scanTarget === site, state.scanProgress);
    }
    drawAsteroids(state, camera);
    drawParticles(state, camera);
    drawScanRange(state, camera);
    drawShip(state, camera, ui.thrusting);
    if (ui.waypoint) {
      context.strokeStyle = PALETTE.accent;
      context.lineWidth = 2;
      const wx = ui.waypoint.x - camera.x;
      const wy = ui.waypoint.y - camera.y;
      context.beginPath();
      context.moveTo(wx - 8, wy);
      context.lineTo(wx + 8, wy);
      context.moveTo(wx, wy - 8);
      context.lineTo(wx, wy + 8);
      context.stroke();
    }
    drawHud(state, screen, best);
    drawLog(state);
    drawMinimap(state);
    drawHint(screen);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) overlay('PAUSED', ['Press P or Space to keep flying.'], PALETTE.text);
    else if (screen === SCREEN_OVER) {
      overlay('MISSION LOST', [
        state.overReason,
        `Sites charted: ${state.surveyedCount} of ${SITES.length} · Data: ${state.data} · Score: ${state.score}`,
        'Press Space or click to fly again.',
      ], PALETTE.danger);
    } else if (screen === SCREEN_COMPLETE) {
      overlay('SURVEY COMPLETE', [
        'All nine sites of the Ember Reach, charted.',
        `Data: ${state.data} · Time bonus: +${state.timeBonus} · Hull bonus: +${state.hullBonus}`,
        `Final score: ${state.score}`,
        'Press Space or click to fly again.',
      ], PALETTE.gold);
    }
    if (ui.muted) {
      context.fillStyle = PALETTE.muted;
      context.font = `700 12px ${FONT}`;
      context.textAlign = 'right';
      context.fillText('MUTED (M)', VIEW.width - 16, VIEW.height - 28);
    }
  }

  return { draw, resize };
}
