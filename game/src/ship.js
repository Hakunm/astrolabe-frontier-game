// Newtonian orbital ship physics, gravity well slingshots, trajectory predictor, fuel/cycle economy & refit upgrades.
import { MAX_CYCLES, REFIT_UPGRADES, SHIP_DEFAULTS } from './config.js';
import { clamp, dist } from './prng.js';

export function createShip() {
  return {
    x: 685,
    y: -110,
    vx: 26,
    vy: 14,
    angle: 0.25,
    fuel: SHIP_DEFAULTS.maxFuel,
    maxFuel: SHIP_DEFAULTS.maxFuel,
    hull: SHIP_DEFAULTS.maxHull,
    maxHull: SHIP_DEFAULTS.maxHull,
    data: 120,
    relics: 0,
    day: 1.0,
    maxSpeed: SHIP_DEFAULTS.maxSpeed,
    thrustAccel: SHIP_DEFAULTS.thrustAccel,
    fuelBurnPerSec: SHIP_DEFAULTS.fuelBurnPerSec,
    scanRange: SHIP_DEFAULTS.scanRange,
    scanCooldown: 0,
    dayRatePerSec: SHIP_DEFAULTS.dayRatePerSec,
    efficiencyBonus: 0,
    scanBonus: 0,
    speedBonus: 0,
    thrusting: false,
    braking: false,
    trail: [],
    exhaust: [],
    autopilot: null,
    upgrades: {
      condenser: false,
      deepArray: false,
      thrusters: false,
      roverRig: false,
    },
  };
}

export function applyShipUpgrade(ship, upgradeId) {
  const def = REFIT_UPGRADES.find((u) => u.id === upgradeId);
  if (!def || ship.upgrades[upgradeId] || ship.data < def.cost) return null;
  ship.data -= def.cost;
  ship.upgrades[upgradeId] = true;
  if (upgradeId === 'condenser') {
    ship.maxFuel += 25;
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + 25);
    ship.efficiencyBonus = Math.min(0.65, ship.efficiencyBonus + 0.32);
  } else if (upgradeId === 'deepArray') {
    ship.scanBonus += 0.55;
  } else if (upgradeId === 'thrusters') {
    ship.speedBonus += 0.3;
  }
  return def;
}

export function effectiveScanRange(ship) {
  return Math.round(ship.scanRange * (1 + ship.scanBonus));
}

export function effectiveFuelReachPx(ship) {
  const effScale = Math.max(0.45, 1 - ship.efficiencyBonus);
  return (ship.fuel / effScale) * 28.5;
}

export function updateShip(ship, galaxy, input, dt, audio) {
  if (ship.scanCooldown > 0) ship.scanCooldown = Math.max(0, ship.scanCooldown - dt);

  // Manual directional / rotational controls (WASD or Arrows)
  let mx = 0;
  let my = 0;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) my -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) my += 1;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) mx -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) mx += 1;

  const braking = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
  ship.braking = braking;

  if (mx !== 0 || my !== 0) {
    ship.autopilot = null;
  } else if (ship.autopilot) {
    const dx = ship.autopilot.x - ship.x;
    const dy = ship.autopilot.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 46) {
      ship.autopilot = null;
    } else {
      mx = dx / d;
      my = dy / d;
    }
  }

  const mag = Math.hypot(mx, my);
  const speedBoost = 1 + ship.speedBonus;
  const accel = ship.thrustAccel * speedBoost;
  const maxSpd = ship.maxSpeed * speedBoost;
  const burnRate = ship.fuelBurnPerSec * Math.max(0.32, 1 - ship.efficiencyBonus);

  ship.thrusting = false;
  if (mag > 0 && ship.fuel > 0) {
    mx /= mag;
    my /= mag;
    ship.vx += mx * accel * dt;
    ship.vy += my * accel * dt;
    ship.fuel = Math.max(0, ship.fuel - burnRate * dt);
    ship.thrusting = true;

    const targetAngle = Math.atan2(my, mx);
    let delta = targetAngle - ship.angle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    ship.angle += delta * Math.min(1, dt * 8.0);

    // Emit twin nacelle plasma exhaust particles
    const cos = Math.cos(ship.angle);
    const sin = Math.sin(ship.angle);
    for (const side of [-10, 10]) {
      const ex = ship.x - cos * 22 - sin * side;
      const ey = ship.y - sin * 22 + cos * side;
      ship.exhaust.push({
        x: ex,
        y: ey,
        vx: ship.vx - cos * (110 + Math.random() * 65) + (Math.random() - 0.5) * 26,
        vy: ship.vy - sin * (110 + Math.random() * 65) + (Math.random() - 0.5) * 26,
        life: 0.38 + Math.random() * 0.22,
        maxLife: 0.6,
        r: 2.6 + Math.random() * 2.2,
      });
    }
  }

  // Subtle gravity well pulls (enables fuel-saving orbital slingshots around gas giants!)
  for (const b of galaxy.bodies) {
    if (!b.gravity) continue;
    const dx = b.x - ship.x;
    const dy = b.y - ship.y;
    const d2 = dx * dx + dy * dy;
    const d = Math.sqrt(d2);
    if (d > b.radius + 14 && d < b.radius * 4.4) {
      const pull = b.gravity / Math.max(d2, 2600);
      ship.vx += (dx / d) * pull * dt;
      ship.vy += (dy / d) * pull * dt;
    }
  }

  // Newtonian drift with gentle space dampener or active retro-brake
  const dragCoeff = braking ? SHIP_DEFAULTS.brakeDrag : SHIP_DEFAULTS.passiveDrag;
  const damp = Math.exp(-dragCoeff * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  if (braking && Math.hypot(ship.vx, ship.vy) > 12 && ship.fuel > 0) {
    ship.fuel = Math.max(0, ship.fuel - burnRate * 0.35 * dt);
  }

  const spd = Math.hypot(ship.vx, ship.vy);
  if (spd > maxSpd) {
    ship.vx = (ship.vx / spd) * maxSpd;
    ship.vy = (ship.vy / spd) * maxSpd;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Keep within outer frontier boundary
  const rOrigin = Math.hypot(ship.x, ship.y);
  if (rOrigin > 4650) {
    const scale = 4650 / rOrigin;
    ship.x *= scale;
    ship.y *= scale;
    ship.vx *= -0.35;
    ship.vy *= -0.35;
  }

  // Soft orbital repulsion against solid planet cores & binary star corona
  const starDist = Math.hypot(ship.x, ship.y);
  if (starDist < 175 && starDist > 1) {
    const push = (175 - starDist) * 14;
    ship.vx += (ship.x / starDist) * push * dt;
    ship.vy += (ship.y / starDist) * push * dt;
    ship.hull = Math.max(0, ship.hull - 9 * dt);
  }
  for (const b of galaxy.bodies) {
    const d = dist(ship.x, ship.y, b.x, b.y);
    const minD = b.radius + 22;
    if (d < minD && d > 0.1) {
      const nx = (ship.x - b.x) / d;
      const ny = (ship.y - b.y) / d;
      ship.x = b.x + nx * minD;
      ship.y = b.y + ny * minD;
      const vn = ship.vx * nx + ship.vy * ny;
      if (vn < 0) {
        ship.vx -= 1.35 * vn * nx;
        ship.vy -= 1.35 * vn * ny;
      }
    }
  }

  // Solar cycle advances smoothly with active flight
  const timeMult = ship.thrusting ? 1.0 : 0.45;
  ship.day = clamp(ship.day + ship.dayRatePerSec * timeMult * dt, 1, MAX_CYCLES);

  // Record orbital ribbon trail
  if (spd > 10) {
    const last = ship.trail[ship.trail.length - 1];
    if (!last || dist(last.x, last.y, ship.x, ship.y) > 9) {
      ship.trail.push({ x: ship.x, y: ship.y, speed: spd });
      if (ship.trail.length > 48) ship.trail.shift();
    }
  }

  // Update exhaust particles
  for (let i = ship.exhaust.length - 1; i >= 0; i--) {
    const p = ship.exhaust[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) ship.exhaust.splice(i, 1);
  }

  if (ship.thrusting) audio?.setThrusterLevel(0.75);
  else audio?.setThrusterLevel(0);
}

export function predictTrajectory(ship, galaxy, steps = 22, stepDt = 0.14) {
  const pts = [];
  let px = ship.x;
  let py = ship.y;
  let vx = ship.vx;
  let vy = ship.vy;
  for (let i = 0; i < steps; i++) {
    for (const b of galaxy.bodies) {
      if (!b.gravity) continue;
      const dx = b.x - px;
      const dy = b.y - py;
      const d2 = dx * dx + dy * dy;
      const d = Math.sqrt(d2);
      if (d > b.radius + 14 && d < b.radius * 4.4) {
        const pull = b.gravity / Math.max(d2, 2600);
        vx += (dx / d) * pull * stepDt;
        vy += (dy / d) * pull * stepDt;
      }
    }
    const damp = Math.exp(-SHIP_DEFAULTS.passiveDrag * stepDt);
    vx *= damp;
    vy *= damp;
    px += vx * stepDt;
    py += vy * stepDt;
    pts.push({ x: px, y: py });
  }
  return pts;
}
