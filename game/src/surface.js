// Planetary Surface Expedition simulator: deterministic alien terrain, 6-wheel Survey Rover physics,
// persistent tire tracks, seismic pulse reveals, plasma core drilling, hazards & lander liftoff.
import { BIOMES, ROVER_DEFAULTS, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { clamp, createRng, dist } from './prng.js';

export function createSurfaceExpedition(body, ship) {
  const rng = createRng(body.seed * 31 + 17);
  const biome = BIOMES[body.biome] ?? BIOMES.volcanic;
  const roverMult = ship.upgrades.roverRig ? 1.45 : 1.0;

  const lander = { x: 250, y: 415, radius: 56 };

  // Procedural topographic craters & ridges
  const craters = [];
  for (let i = 0; i < 18; i++) {
    const cx = 140 + rng() * (VIEW_WIDTH - 280);
    const cy = 120 + rng() * (VIEW_HEIGHT - 240);
    if (dist(cx, cy, lander.x, lander.y) < 110) continue;
    craters.push({
      x: cx,
      y: cy,
      r: 26 + rng() * 68,
      depth: 0.4 + rng() * 0.6,
    });
  }

  // Geothermal / cryo / plasma hazards (pulsing vents or fissures)
  const hazards = [];
  for (let i = 0; i < 7; i++) {
    const hx = 340 + rng() * (VIEW_WIDTH - 460);
    const hy = 150 + rng() * (VIEW_HEIGHT - 300);
    if (dist(hx, hy, lander.x, lander.y) < 150) continue;
    hazards.push({
      x: hx,
      y: hy,
      r: 34 + rng() * 20,
      phase: rng() * Math.PI * 2,
    });
  }

  // Resource sites on the surface: 2 Fuel Veins, 2 Data Crystals, and 1 Ancient Monolith Relic (if planet holds one)
  const sites = [
    {
      id: 'fuel-1',
      kind: 'fuel',
      name: 'Geothermal Cell Vein',
      x: 520 + Math.round((rng() - 0.5) * 90),
      y: 255 + Math.round((rng() - 0.5) * 70),
      revealed: true,
      extracted: false,
      progress: 0,
      fuel: Math.round(body.fuelYield * 0.65),
      data: 45,
    },
    {
      id: 'data-1',
      kind: 'data',
      name: 'Crystalline Core Outcrop',
      x: 690 + Math.round((rng() - 0.5) * 90),
      y: 540 + Math.round((rng() - 0.5) * 70),
      revealed: true,
      extracted: false,
      progress: 0,
      fuel: 8,
      data: Math.round(body.dataYield * 0.45),
    },
    {
      id: 'fuel-2',
      kind: 'fuel',
      name: 'Subsurface Isotope Pocket',
      x: 785 + Math.round((rng() - 0.5) * 60),
      y: 235 + Math.round((rng() - 0.5) * 40),
      revealed: false,
      extracted: false,
      progress: 0,
      fuel: Math.round(body.fuelYield * 0.6),
      data: 65,
    },
    {
      id: 'relic-1',
      kind: body.relic && !body.harvested ? 'relic' : 'data',
      name: body.relic && !body.harvested ? body.relicName : 'Deep Survey Strata',
      x: 1005 + Math.round((rng() - 0.5) * 70),
      y: 445 + Math.round((rng() - 0.5) * 90),
      revealed: false,
      extracted: false,
      progress: 0,
      fuel: 14,
      data: Math.round(body.dataYield * 0.7),
      isRelic: Boolean(body.relic && !body.harvested),
    },
  ];

  const rover = {
    x: lander.x + 86,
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
    lastTrackX: lander.x + 86,
    lastTrackY: lander.y + 18,
    wheelPhase: 0,
  };

  return {
    body,
    biome,
    lander,
    craters,
    hazards,
    sites,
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
    r: 12,
    maxR: ROVER_DEFAULTS.seismicRange,
    alpha: 1,
  });
  audio?.playScanPing(true);
  return true;
}

export function updateSurface(surface, input, ship, dt, callbacks) {
  const { rover, sites, hazards, lander } = surface;
  surface.time += dt;
  ship.day = Math.min(30, ship.day + dt * 0.09);

  // Determine steering from keyboard or mouse click waypoint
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
    rover.angle += diff * Math.min(1, dt * 8.5);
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
  rover.wheelPhase += spd * dt * 0.12;

  // Record persistent dual-wheel tracks in alien dust
  if (dist(rover.x, rover.y, rover.lastTrackX, rover.lastTrackY) > 10) {
    rover.tracks.push({ x: rover.x, y: rover.y, angle: rover.angle });
    if (rover.tracks.length > 260) rover.tracks.shift();
    rover.lastTrackX = rover.x;
    rover.lastTrackY = rover.y;
  }

  // Seismic wave propagation reveals hidden sites
  for (let i = surface.seismicWaves.length - 1; i >= 0; i--) {
    const w = surface.seismicWaves[i];
    w.r += 360 * dt;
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
  const shieldMult = ship.upgrades.roverRig ? 0.5 : 1.0;
  for (const h of hazards) {
    const pulse = 0.72 + 0.28 * Math.sin(surface.time * 2.4 + h.phase);
    if (dist(rover.x, rover.y, h.x, h.y) < h.r * pulse) {
      rover.shield = Math.max(0, rover.shield - 14 * shieldMult * dt);
    }
  }

  // Check proximity to drillable site or lander
  let nearSite = null;
  for (const s of sites) {
    if (!s.extracted && dist(rover.x, rover.y, s.x, s.y) <= ROVER_DEFAULTS.drillRange) {
      s.revealed = true;
      nearSite = s;
      break;
    }
  }
  const nearLander = dist(rover.x, rover.y, lander.x, lander.y) <= lander.radius + 36;

  // Drilling progression when pressing E or auto-drilling while parked over site
  if (nearSite && (input.keys.has('KeyE') || rover.drillingSiteId === nearSite.id)) {
    rover.drillingSiteId = nearSite.id;
    const drillSpeed = ship.upgrades.roverRig ? 0.85 : 0.56;
    nearSite.progress = Math.min(1, nearSite.progress + drillSpeed * dt);
    if (Math.random() < 0.65) {
      surface.sparks.push({
        x: nearSite.x + (Math.random() - 0.5) * 14,
        y: nearSite.y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 90,
        vy: -30 - Math.random() * 80,
        life: 0.45,
        color: nearSite.kind === 'relic' ? '#d18bff' : nearSite.kind === 'fuel' ? '#f2bc5e' : '#45eedd',
      });
    }
    if (nearSite.progress >= 1) {
      nearSite.extracted = true;
      rover.drillingSiteId = null;
      surface.recoveredFuel += nearSite.fuel;
      surface.recoveredData += nearSite.data;
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + nearSite.fuel);
      ship.data += nearSite.data;
      rover.battery = Math.min(rover.maxBattery, rover.battery + 18);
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
  }

  // Update drill sparks
  for (let i = surface.sparks.length - 1; i >= 0; i--) {
    const sp = surface.sparks[i];
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.life -= dt;
    if (sp.life <= 0) surface.sparks.splice(i, 1);
  }

  // Emergency auto-recall if battery or shield runs empty
  if (rover.battery <= 0 || rover.shield <= 0) {
    ship.hull = Math.max(15, ship.hull - 12);
    callbacks.onEmergencyRecall?.();
  }

  return { nearSite, nearLander };
}
