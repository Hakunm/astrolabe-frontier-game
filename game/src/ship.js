// Newtonian orbital ship physics, RCS thruster puffs, gravity slingshots, solar corona scooping & refit upgrades.
import { MAX_CYCLES, REFIT_UPGRADES, SHIP_DEFAULTS } from './config.js';
import { clamp, dist } from './prng.js';

export function createShip() {
  return {
    x: 425,
    y: -155,
    vx: 38,
    vy: 16,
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
    slingshotTimer: 0,
    slingshotBodyName: '',
    solarScooping: false,
    inStorm: false,
    trail: [],
    exhaust: [],
    rcsPuffs: [],
    autopilot: null,
    upgrades: {
      condenser: false,
      deepArray: false,
      thrusters: false,
      roverRig: false,
      solarScoop: false,
      gravFin: false,
    },
  };
}

export function applyShipUpgrade(ship, upgradeId) {
  const def = REFIT_UPGRADES.find((u) => u.id === upgradeId);
  if (!def || ship.upgrades[upgradeId] || ship.data < def.cost) return null;
  ship.data -= def.cost;
  ship.upgrades[upgradeId] = true;
  if (upgradeId === 'condenser') {
    ship.maxFuel += 30;
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + 30);
    ship.efficiencyBonus = Math.min(0.68, ship.efficiencyBonus + 0.32);
  } else if (upgradeId === 'deepArray') {
    ship.scanBonus += 0.55;
  } else if (upgradeId === 'thrusters') {
    ship.speedBonus += 0.30;
  } else if (upgradeId === 'gravFin') {
    ship.speedBonus += 0.15;
  }
  return def;
}

export function effectiveScanRange(ship) {
  return Math.round(ship.scanRange * (1 + ship.scanBonus));
}

export function effectiveFuelReachPx(ship) {
  const effScale = Math.max(0.42, 1 - ship.efficiencyBonus);
  return (ship.fuel / effScale) * 28.5;
}

export function updateShip(ship, galaxy, input, dt, audio, callbacks = {}) {
  if (ship.scanCooldown > 0) ship.scanCooldown = Math.max(0, ship.scanCooldown - dt);
  if (ship.slingshotTimer > 0) ship.slingshotTimer = Math.max(0, ship.slingshotTimer - dt);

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
    if (d < 44) {
      ship.autopilot = null;
    } else {
      mx = dx / d;
      my = dy / d;
    }
  }

  const mag = Math.hypot(mx, my);
  const speedBoost = 1 + ship.speedBonus;
  const accel = ship.thrustAccel * speedBoost;
  const maxSpd = ship.maxSpeed * speedBoost * (ship.slingshotTimer > 0 ? 1.24 : 1.0);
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
    ship.angle += delta * Math.min(1, dt * 8.4);

    // Emit visible lateral RCS attitude-control puff when turning sharply
    if (Math.abs(delta) > 0.24 && Math.random() < 0.7) {
      const cos = Math.cos(ship.angle);
      const sin = Math.sin(ship.angle);
      const side = delta > 0 ? -1 : 1;
      ship.rcsPuffs.push({
        x: ship.x + cos * 15 - sin * (side * 12),
        y: ship.y + sin * 15 + cos * (side * 12),
        vx: ship.vx - sin * side * 75,
        vy: ship.vy + cos * side * 75,
        life: 0.24,
        maxLife: 0.24,
        r: 2.2,
      });
    }

    // Twin nacelle ion plasma exhaust particles
    const cos = Math.cos(ship.angle);
    const sin = Math.sin(ship.angle);
    for (const side of [-12, 12]) {
      const ex = ship.x - cos * 25 - sin * side;
      const ey = ship.y - sin * 25 + cos * side;
      ship.exhaust.push({
        x: ex,
        y: ey,
        vx: ship.vx - cos * (125 + Math.random() * 75) + (Math.random() - 0.5) * 28,
        vy: ship.vy - sin * (125 + Math.random() * 75) + (Math.random() - 0.5) * 28,
        life: 0.42 + Math.random() * 0.22,
        maxLife: 0.64,
        r: 2.8 + Math.random() * 2.4,
      });
    }
  }

  // Gravity wells & active fuel-saving gravitational slingshot boost!
  const spdBefore = Math.hypot(ship.vx, ship.vy);
  const gravBonus = ship.upgrades.gravFin ? 1.45 : 1.0;
  for (const b of galaxy.bodies) {
    if (!b.gravity) continue;
    const dx = b.x - ship.x;
    const dy = b.y - ship.y;
    const d2 = dx * dx + dy * dy;
    const d = Math.sqrt(d2);
    if (d > b.radius + 16 && d < b.radius * 4.2) {
      const pull = (b.gravity / Math.max(d2, 2600)) * gravBonus;
      const nx = dx / d;
      const ny = dy / d;
      ship.vx += nx * pull * dt;
      ship.vy += ny * pull * dt;

      // Tangential slingshot impulse when skimming a massive body's gravity well at cruise speed!
      if (d < b.radius * 2.55 && spdBefore > 95) {
        const tx = -ny;
        const ty = nx;
        const align = (ship.vx * tx + ship.vy * ty) / (spdBefore || 1);
        if (Math.abs(align) > 0.55) {
          const dir = align >= 0 ? 1 : -1;
          const slingAccel = 95 * gravBonus;
          ship.vx += tx * dir * slingAccel * dt;
          ship.vy += ty * dir * slingAccel * dt;
          if (ship.slingshotTimer <= 0.1) {
            callbacks.onSlingshot?.(b);
            audio?.playSlingshotWhoosh?.();
          }
          ship.slingshotTimer = 1.6;
          ship.slingshotBodyName = b.name;
        }
      }
    }
  }

  // Retro-brake puffs & Newtonian drift dampener
  const dragCoeff = braking ? SHIP_DEFAULTS.brakeDrag : SHIP_DEFAULTS.passiveDrag;
  const damp = Math.exp(-dragCoeff * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  if (braking && Math.hypot(ship.vx, ship.vy) > 16 && ship.fuel > 0) {
    ship.fuel = Math.max(0, ship.fuel - burnRate * 0.35 * dt);
    if (Math.random() < 0.6) {
      const cos = Math.cos(ship.angle);
      const sin = Math.sin(ship.angle);
      ship.rcsPuffs.push({
        x: ship.x + cos * 22,
        y: ship.y + sin * 22,
        vx: ship.vx + cos * 95,
        vy: ship.vy + sin * 95,
        life: 0.22,
        maxLife: 0.22,
        r: 2.5,
      });
    }
  }

  const spd = Math.hypot(ship.vx, ship.vy);
  if (spd > maxSpd) {
    ship.vx = (ship.vx / spd) * maxSpd;
    ship.vy = (ship.vy / spd) * maxSpd;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Keep inside outer frontier rim
  const rOrigin = Math.hypot(ship.x, ship.y);
  if (rOrigin > 4750) {
    const scale = 4750 / rOrigin;
    ship.x *= scale;
    ship.y *= scale;
    ship.vx *= -0.35;
    ship.vy *= -0.35;
  }

  // Aurelia Binary Star: Solar Corona Fuel Scooping (r=175..345) & Core Heat Repulsion (r<175)
  const starDist = Math.hypot(ship.x, ship.y);
  ship.solarScooping = false;
  if (starDist < SHIP_DEFAULTS.solarScoopInner && starDist > 1) {
    const push = (SHIP_DEFAULTS.solarScoopInner - starDist) * 15;
    ship.vx += (ship.x / starDist) * push * dt;
    ship.vy += (ship.y / starDist) * push * dt;
    ship.hull = Math.max(0, ship.hull - (ship.upgrades.solarScoop ? 4 : 11) * dt);
  } else if (starDist <= SHIP_DEFAULTS.solarScoopOuter && ship.fuel < ship.maxFuel) {
    ship.solarScooping = true;
    const scoopRate = ship.upgrades.solarScoop ? 24 : 12;
    const heatTax = ship.upgrades.solarScoop ? 0.65 : 2.6;
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + scoopRate * dt);
    ship.hull = Math.max(10, ship.hull - heatTax * dt);
    callbacks.onSolarScoop?.(scoopRate * dt);
  }

  // Swirling Ion Storm Eddies (outer route hazards!)
  ship.inStorm = false;
  for (const st of galaxy.storms ?? []) {
    if (dist(ship.x, ship.y, st.x, st.y) < st.radius) {
      ship.inStorm = true;
      ship.hull = Math.max(0, ship.hull - 4.8 * dt);
      ship.vx += (Math.random() - 0.5) * 45 * dt;
      ship.vy += (Math.random() - 0.5) * 45 * dt;
    }
  }

  // Soft orbital collision bumper against solid body cores
  for (const b of galaxy.bodies) {
    const d = dist(ship.x, ship.y, b.x, b.y);
    const minD = b.radius + 24;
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

  // Solar cycle advances continuously with active navigation
  const timeMult = ship.thrusting ? 1.0 : 0.42;
  ship.day = clamp(ship.day + ship.dayRatePerSec * timeMult * dt, 1, MAX_CYCLES);

  // Record curved plasma drift ribbon
  if (spd > 10) {
    const last = ship.trail[ship.trail.length - 1];
    if (!last || dist(last.x, last.y, ship.x, ship.y) > 8) {
      ship.trail.push({ x: ship.x, y: ship.y, speed: spd, sling: ship.slingshotTimer > 0 });
      if (ship.trail.length > 54) ship.trail.shift();
    }
  }

  // Update exhaust & RCS particles
  for (let i = ship.exhaust.length - 1; i >= 0; i--) {
    const p = ship.exhaust[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) ship.exhaust.splice(i, 1);
  }
  for (let i = ship.rcsPuffs.length - 1; i >= 0; i--) {
    const p = ship.rcsPuffs[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) ship.rcsPuffs.splice(i, 1);
  }

  if (ship.thrusting) audio?.setThrusterLevel(0.75);
  else audio?.setThrusterLevel(0);
}

export function predictTrajectory(ship, galaxy, steps = 28, stepDt = 0.13) {
  const pts = [];
  let px = ship.x;
  let py = ship.y;
  let vx = ship.vx;
  let vy = ship.vy;
  let slingshotHit = false;
  const gravBonus = ship.upgrades.gravFin ? 1.45 : 1.0;

  for (let i = 0; i < steps; i++) {
    const spd0 = Math.hypot(vx, vy);
    for (const b of galaxy.bodies) {
      if (!b.gravity) continue;
      const dx = b.x - px;
      const dy = b.y - py;
      const d2 = dx * dx + dy * dy;
      const d = Math.sqrt(d2);
      if (d > b.radius + 16 && d < b.radius * 4.2) {
        const pull = (b.gravity / Math.max(d2, 2600)) * gravBonus;
        const nx = dx / d;
        const ny = dy / d;
        vx += nx * pull * stepDt;
        vy += ny * pull * stepDt;
        if (d < b.radius * 2.55 && spd0 > 95) {
          const tx = -ny;
          const ty = nx;
          const align = (vx * tx + vy * ty) / (spd0 || 1);
          if (Math.abs(align) > 0.55) {
            const dir = align >= 0 ? 1 : -1;
            vx += tx * dir * 95 * gravBonus * stepDt;
            vy += ty * dir * 95 * gravBonus * stepDt;
            slingshotHit = true;
          }
        }
      }
    }
    const damp = Math.exp(-SHIP_DEFAULTS.passiveDrag * stepDt);
    vx *= damp;
    vy *= damp;
    px += vx * stepDt;
    py += vy * stepDt;
    pts.push({ x: px, y: py, sling: slingshotHit });
  }
  return pts;
}
