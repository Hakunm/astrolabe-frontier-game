// Planetary Surface Expedition simulator: carved crater basins, boulders, 6-wheel Survey Rover physics,
// dust plumes, persistent tracks, seismic pulse reveals, plasma core drilling, hazards & lander liftoff.
import { BIOMES, ROVER_DEFAULTS, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { clamp, createRng, dist } from './prng.js';

export function createSurfaceExpedition(body, ship) {
  const rng = createRng(body.seed * 31 + 17);
  const biome = BIOMES[body.biome] ?? BIOMES.volcanic;
  const roverMult = ship.upgrades.roverRig ? 1.45 : 1.0;

  const lander = { x: 245, y: 420, radius: 58 };

  // Procedural topographic craters carved directly into terrain heightmap
  const craters = [];
  for (let i = 0; i < 16; i++) {
    const cx = 135 + rng() * (VIEW_WIDTH - 270);
    const cy = 120 + rng() * (VIEW_HEIGHT - 240);
    if (dist(cx, cy, lander.x, lander.y) < 125) continue;
    craters.push({
      x: cx,
      y: cy,
      r: 32 + rng() * 68,
      depth: 0.45 + rng() * 0.55,
    });
  }

  // Resource sites: 2 Fuel Veins, 1 Data Outcrop, 1 Ancient Monolith Relic
  const sites = [
    {
      id: 'fuel-1',
      kind: 'fuel',
      name: 'Geothermal Cell Vein',
      x: 505 + Math.round((rng() - 0.5) * 70),
      y: 268 + Math.round((rng() - 0.5) * 55),
      revealed: true,
      extracted: false,
      progress: 0,
      fuel: Math.round(body.fuelYield * 0.65),
      data: 50,
    },
    {
      id: 'data-1',
      kind: 'data',
      name: 'Crystalline Core Outcrop',
      x: 680 + Math.round((rng() - 0.5) * 75),
      y: 545 + Math.round((rng() - 0.5) * 55),
      revealed: true,
      extracted: false,
      progress: 0,
      fuel: 10,
      data: Math.round(body.dataYield * 0.45),
    },
    {
      id: 'fuel-2',
      kind: 'fuel',
      name: 'Subsurface Isotope Pocket',
      x: 785 + Math.round((rng() - 0.5) * 55),
      y: 230 + Math.round((rng() - 0.5) * 35),
      revealed: false,
      extracted: false,
      progress: 0,
      fuel: Math.round(body.fuelYield * 0.6),
      data: 75,
    },
    {
      id: 'relic-1',
      kind: body.relic && !body.harvested ? 'relic' : 'data',
      name: body.relic && !body.harvested ? body.relicName : 'Deep Survey Strata',
      x: 980 + Math.round((rng() - 0.5) * 55),
      y: 440 + Math.round((rng() - 0.5) * 65),
      revealed: false,
      extracted: false,
      progress: 0,
      fuel: 16,
      data: Math.round(body.dataYield * 0.72),
      isRelic: Boolean(body.relic && !body.harvested),
    },
  ];

  // Geothermal / cryo / plasma hazards (kept cleanly clear of lander and site nameplates!)
  const hazards = [];
  for (let i = 0; i < 6; i++) {
    const hx = 340 + rng() * (VIEW_WIDTH - 480);
    const hy = 155 + rng() * (VIEW_HEIGHT - 310);
    if (dist(hx, hy, lander.x, lander.y) < 165) continue;
    if (sites.some((s) => dist(hx, hy, s.x, s.y + 16) < 115)) continue;
    hazards.push({
      x: hx,
      y: hy,
      r: 32 + rng() * 18,
      phase: rng() * Math.PI * 2,
    });
  }

  // Scattered 3D-shaded boulders casting directional sun shadows (avoiding lander & sites)
  const boulders = [];
  for (let i = 0; i < 28; i++) {
    const bx = 95 + rng() * (VIEW_WIDTH - 190);
    const by = 95 + rng() * (VIEW_HEIGHT - 190);
    if (dist(bx, by, lander.x, lander.y) < 110) continue;
    if (sites.some((s) => dist(bx, by, s.x, s.y) < 85)) continue;
    const rad = 7 + rng() * 14;
    const verts = [];
    const n = 6 + Math.floor(rng() * 3);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      verts.push({ a, r: rad * (0.72 + rng() * 0.4) });
    }
    boulders.push({ x: bx, y: by, r: rad, rot: rng() * Math.PI * 2, verts });
  }

  // Ambient biome weather particles (volcanic embers, cryo snow, luminous spores)
  const ambience = [];
  for (let i = 0; i < 42; i++) {
    ambience.push({
      x: rng() * VIEW_WIDTH,
      y: rng() * VIEW_HEIGHT,
      vx: 14 + rng() * 24,
      vy: -8 - rng() * 18,
      r: 1.2 + rng() * 2.1,
      phase: rng() * Math.PI * 2,
    });
  }

  const rover = {
    x: lander.x + 88,
    y: lander.y + 18,
    vx: 0,
    vy: 0,
    angle: -0.18,
    battery: ROVER_DEFAULTS.maxBattery * roverMult,
    maxBattery: ROVER_DEFAULTS.maxBattery * roverMult,
    shield: ROVER_DEFAULTS.maxShield * roverMult,
    maxShield: ROVER_DEFAULTS.maxShield * roverMult,
    drillingSiteId: null,
    tracks: [],
    dust: [],
    lastTrackX: lander.x + 88,
    lastTrackY: lander.y + 18,
    wheelPhase: 0,
  };

  return {
    body,
    biome,
    lander,
    craters,
    boulders,
    hazards,
    sites,
    ambience,
    rover,
    seismicWaves: [],
    sparks: [],
    recoveredFuel: 0,
    recoveredData: 0,
    recoveredRelic: false,
    time: 0,
    statusBanner: `Touchdown on ${body.name} — Drive to veins, press SPACE for Seismic Ping, E to Drill or Lift Off at Lander.`,
  };
}

export function triggerSeismicPing(surface, audio) {
  const { rover } = surface;
  if (rover.battery < 4) return false;
  rover.battery = Math.max(0, rover.battery - 4);
  surface.seismicWaves.push({
    x: rover.x,
    y: rover.y,
    r: 14,
    maxR: ROVER_DEFAULTS.seismicRange,
    alpha: 1,
  });
  audio?.playScanPing(true);
  return true;
}

export function updateSurface(surface, input, ship, dt, callbacks, audio) {
  const { rover, sites, hazards, lander, boulders, ambience } = surface;
  surface.time += dt;
  ship.day = Math.min(30, ship.day + dt * 0.085);

  let ax = 0;
  let ay = 0;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) ay -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) ay += 1;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) ax -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) ax += 1;

  if (ax === 0 && ay === 0 && input.surfaceTarget) {
    const dx = input.surfaceTarget.x - rover.x;
    const dy = input.surfaceTarget.y - rover.y;
    const d = Math.hypot(dx, dy);
    if (d > 14) {
      ax = dx / d;
      ay = dy / d;
    } else {
      input.surfaceTarget = null;
    }
  } else if (ax !== 0 || ay !== 0) {
    input.surfaceTarget = null;
  }

  const mag = Math.hypot(ax, ay);
  if (mag > 0 && rover.battery > 0) {
    ax /= mag;
    ay /= mag;
    rover.vx += ax * ROVER_DEFAULTS.accel * dt;
    rover.vy += ay * ROVER_DEFAULTS.accel * dt;
    rover.battery = Math.max(0, rover.battery - ROVER_DEFAULTS.batteryBurnPerSec * dt);
    const targetAng = Math.atan2(ay, ax);
    let diff = targetAng - rover.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rover.angle += diff * Math.min(1, dt * 8.8);
  }

  const drag = Math.exp(-ROVER_DEFAULTS.drag * dt);
  rover.vx *= drag;
  rover.vy *= drag;
  const spd = Math.hypot(rover.vx, rover.vy);
  if (spd > ROVER_DEFAULTS.maxSpeed) {
    rover.vx = (rover.vx / spd) * ROVER_DEFAULTS.maxSpeed;
    rover.vy = (rover.vy / spd) * ROVER_DEFAULTS.maxSpeed;
  }

  rover.x = clamp(rover.x + rover.vx * dt, 58, VIEW_WIDTH - 58);
  rover.y = clamp(rover.y + rover.vy * dt, 78, VIEW_HEIGHT - 78);
  rover.wheelPhase += spd * dt * 0.14;

  // Smooth collision deflection against surface boulders
  for (const b of boulders) {
    const d = dist(rover.x, rover.y, b.x, b.y);
    const minD = b.r + 18;
    if (d < minD && d > 0.1) {
      const nx = (rover.x - b.x) / d;
      const ny = (rover.y - b.y) / d;
      rover.x = b.x + nx * minD;
      rover.y = b.y + ny * minD;
    }
  }

  // Persistent dual-wheel tracks + kicked-up regolith dust puffs
  if (dist(rover.x, rover.y, rover.lastTrackX, rover.lastTrackY) > 9) {
    rover.tracks.push({ x: rover.x, y: rover.y, angle: rover.angle });
    if (rover.tracks.length > 290) rover.tracks.shift();
    rover.lastTrackX = rover.x;
    rover.lastTrackY = rover.y;

    if (spd > 28) {
      const cos = Math.cos(rover.angle);
      const sin = Math.sin(rover.angle);
      for (const side of [-13, 13]) {
        rover.dust.push({
          x: rover.x - cos * 16 - sin * side,
          y: rover.y - sin * 16 + cos * side,
          vx: -cos * 24 + (Math.random() - 0.5) * 16,
          vy: -sin * 24 + (Math.random() - 0.5) * 16,
          r: 4 + Math.random() * 4,
          life: 0.55,
          maxLife: 0.55,
        });
      }
    }
  }

  for (let i = rover.dust.length - 1; i >= 0; i--) {
    const p = rover.dust[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += 8 * dt;
    p.life -= dt;
    if (p.life <= 0) rover.dust.splice(i, 1);
  }

  // Ambient weather drift
  for (const a of ambience) {
    a.x = (a.x + a.vx * dt + VIEW_WIDTH) % VIEW_WIDTH;
    a.y = (a.y + a.vy * dt + VIEW_HEIGHT) % VIEW_HEIGHT;
  }

  // Seismic wave reveals buried isotope & monolith relic sites
  for (let i = surface.seismicWaves.length - 1; i >= 0; i--) {
    const w = surface.seismicWaves[i];
    w.r += 375 * dt;
    w.alpha = Math.max(0, 1 - w.r / w.maxR);
    for (const s of sites) {
      if (!s.revealed && dist(w.x, w.y, s.x, s.y) <= w.r) {
        s.revealed = true;
        surface.statusBanner = `Seismic echo locked: ${s.name} located!`;
        callbacks.onLog?.(`Surface Seismic Ping — ${s.name} pinpointed on ${surface.body.name}`, s.isRelic ? 'relic' : 'info');
      }
    }
    if (w.r >= w.maxR) surface.seismicWaves.splice(i, 1);
  }

  // Hazard thermal/cryo damage
  const shieldMult = ship.upgrades.roverRig ? 0.45 : 1.0;
  for (const h of hazards) {
    const pulse = 0.72 + 0.28 * Math.sin(surface.time * 2.4 + h.phase);
    if (dist(rover.x, rover.y, h.x, h.y) < h.r * pulse) {
      rover.shield = Math.max(0, rover.shield - 13 * shieldMult * dt);
    }
  }

  let nearSite = null;
  for (const s of sites) {
    if (!s.extracted && dist(rover.x, rover.y, s.x, s.y) <= ROVER_DEFAULTS.drillRange) {
      s.revealed = true;
      nearSite = s;
      break;
    }
  }
  const nearLander = dist(rover.x, rover.y, lander.x, lander.y) <= lander.radius + 38;

  if (nearSite && (input.keys.has('KeyE') || rover.drillingSiteId === nearSite.id)) {
    rover.drillingSiteId = nearSite.id;
    const drillSpeed = ship.upgrades.roverRig ? 0.92 : 0.60;
    nearSite.progress = Math.min(1, nearSite.progress + drillSpeed * dt);
    audio?.setDrillLevel?.(0.6);
    if (Math.random() < 0.75) {
      surface.sparks.push({
        x: nearSite.x + (Math.random() - 0.5) * 16,
        y: nearSite.y + (Math.random() - 0.5) * 16,
        vx: (Math.random() - 0.5) * 105,
        vy: -35 - Math.random() * 88,
        life: 0.48,
        color: nearSite.kind === 'relic' ? '#d18bff' : nearSite.kind === 'fuel' ? '#f2bc5e' : '#45eedd',
      });
    }
    if (nearSite.progress >= 1) {
      nearSite.extracted = true;
      rover.drillingSiteId = null;
      audio?.setDrillLevel?.(0);
      surface.recoveredFuel += nearSite.fuel;
      surface.recoveredData += nearSite.data;
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + nearSite.fuel);
      ship.data += nearSite.data;
      rover.battery = Math.min(rover.maxBattery, rover.battery + 20);
      if (nearSite.isRelic) {
        surface.recoveredRelic = true;
        surface.body.harvested = true;
        ship.relics += 1;
        callbacks.onRelic?.(nearSite.name, surface.body);
      } else {
        callbacks.onExtracted?.(nearSite, surface.body);
      }
      surface.statusBanner = `Extracted ${nearSite.name} (+${nearSite.fuel} Fuel, +${nearSite.data} CR)!`;
    }
  } else {
    rover.drillingSiteId = null;
    audio?.setDrillLevel?.(0);
  }

  for (let i = surface.sparks.length - 1; i >= 0; i--) {
    const sp = surface.sparks[i];
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.life -= dt;
    if (sp.life <= 0) surface.sparks.splice(i, 1);
  }

  if (rover.battery <= 0 || rover.shield <= 0) {
    ship.hull = Math.max(15, ship.hull - 12);
    audio?.setDrillLevel?.(0);
    callbacks.onEmergencyRecall?.();
  }

  return { nearSite, nearLander };
}
