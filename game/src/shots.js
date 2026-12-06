// Deterministic mid-expedition states triggered only via ?shot=<cover|scan|rover|chart> for real in-browser capture.
import { createSurfaceExpedition } from './surface.js';
import { addLogEntry } from './scanner.js';
import { createSurfaceTerrainCanvas } from './textures.js';

export function applyShotIfRequested(state, assets) {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return false;

  const { ship, galaxy, scanner } = state;
  state.mode = 'space';
  state.time = 14.4;

  // Common realistic mid-expedition telemetry
  ship.day = 14.3;
  ship.fuel = 86;
  ship.maxFuel = 125;
  ship.hull = 92;
  ship.data = 1420;
  ship.relics = 3;
  ship.efficiencyBonus = 0.32;
  ship.scanBonus = 0.28;
  ship.upgrades.condenser = true;

  // Reveal realistic frontier progression
  const revealIds = [
    'haven-depot', 'thalassa-prime', 'vespera-iv', 'orrery-shard', 'relay-7',
    'solvay-glacier', 'helios-anvil', 'beacon-k9', 'fuel-hulk', 'nyx-monolith', 'singularity-spire',
  ];
  for (const b of galaxy.bodies) {
    b.discovered = revealIds.includes(b.id);
    if (['haven-depot', 'vespera-iv', 'orrery-shard', 'relay-7', 'solvay-glacier'].includes(b.id)) {
      b.scanned = true;
    }
    if (['orrery-shard', 'solvay-glacier'].includes(b.id)) {
      b.harvested = true;
    }
  }

  scanner.log = [];
  addLogEntry(scanner, 7, 'Orrery Shard — Obsidian Meridian Dial recovered via Rover drill.', '+1 RELIC', 'relic');
  addLogEntry(scanner, 11, 'Solvay Glacier — Cryo-Prism Sextant extracted from ice canyon.', '+1 RELIC', 'relic');
  addLogEntry(scanner, 13, 'Vespera IV — Cryo-Ice Ring Vein skimmed during slingshot.', '+44 FUEL', 'fuel');
  addLogEntry(scanner, 14, 'Derelict Relay-7 — Deep Abyssal Beacon coordinates decrypted.', 'VEIL CHARTED', 'info');

  if (shot === 'cover') {
    // Iconic framing: Astrolabe sweeping between Thalassa Prime, Vespera IV (ringed giant) & Derelict Relay-7!
    ship.x = 1090;
    ship.y = 18;
    ship.vx = 185;
    ship.vy = -52;
    ship.angle = -0.26;
    ship.thrusting = true;
    ship.trail = [];
    for (let i = 0; i < 34; i++) {
      const t = i / 33;
      const px = 815 + t * 275;
      const py = 116 - Math.sin(t * 1.45) * 98;
      ship.trail.push({ x: px, y: py, speed: 185 });
    }
    ship.exhaust = [
      { x: ship.x - 24, y: ship.y + 4, vx: -90, vy: 22, life: 0.48, maxLife: 0.6, r: 4.2 },
      { x: ship.x - 32, y: ship.y + 12, vx: -100, vy: 18, life: 0.35, maxLife: 0.6, r: 3.4 },
      { x: ship.x - 28, y: ship.y - 4, vx: -95, vy: 16, life: 0.42, maxLife: 0.6, r: 3.8 },
    ];
    galaxy.selectedRoute = ['thalassa-prime', 'beacon-k9', 'singularity-spire'];
    scanner.waves = [{ x: 1090, y: 18, r: 225, maxR: 860, alpha: 0.76, hitIds: new Set() }];
    scanner.echoes = [
      { x: 1020, y: -175, r: 108, maxR: 185, alpha: 0.78, color: '#d18bff' },
      { x: 1215, y: -75, r: 46, maxR: 130, alpha: 0.84, color: '#45eedd' },
    ];
    scanner.floatingTexts = [
      { x: 1255, y: -128, text: 'SIGNAL LOCKED +165 CR', color: '#45eedd', life: 1.9, maxLife: 2.2 },
    ];
    state.camera.x = 1145;
    state.camera.y = 36;
    state.nearestBody = galaxy.bodies.find((b) => b.id === 'thalassa-prime');
    return true;
  }

  if (shot === 'scan') {
    // Active orbital pulse wave + Branching Discovery Field Report Modal (proving discoveries reshape next move!)
    const thalassa = galaxy.bodies.find((b) => b.id === 'thalassa-prime');
    ship.x = 965;
    ship.y = -45;
    ship.vx = 135;
    ship.vy = -80;
    ship.angle = -0.52;
    ship.thrusting = true;
    ship.trail = [];
    for (let i = 0; i < 24; i++) {
      const t = i / 23;
      ship.trail.push({ x: 820 + t * 145, y: 65 - t * 110, speed: 155 });
    }
    scanner.waves = [{ x: ship.x, y: ship.y, r: 310, maxR: 880, alpha: 0.68, hitIds: new Set() }];
    scanner.echoes = [
      { x: thalassa.x, y: thalassa.y, r: 115, maxR: 195, alpha: 0.85, color: '#d18bff' },
      { x: 1215, y: -75, r: 58, maxR: 135, alpha: 0.78, color: '#45eedd' },
    ];
    scanner.activeDiscovery = { body: thalassa, spec: thalassa.discoveryChoice };
    state.camera.x = 1090;
    state.camera.y = -55;
    state.nearestBody = thalassa;
    return true;
  }

  if (shot === 'rover') {
    // Surface Rover Expedition on volcanic caldera world Helios Anvil: active plasma drill on Relic Monolith!
    const helios = galaxy.bodies.find((b) => b.id === 'helios-anvil');
    const surf = createSurfaceExpedition(helios, ship);
    surf.time = 11.2;
    surf.sites.forEach((s) => { s.revealed = true; });
    surf.sites[0].extracted = true;
    surf.recoveredFuel = 20;
    surf.recoveredData = 45;

    const relicSite = surf.sites[3];
    relicSite.x = 955;
    relicSite.y = 435;
    relicSite.progress = 0.68;

    // Paint authentic sweeping rover tire tracks from Lander Pad -> Fuel Vein -> Monolith Relic!
    surf.rover.tracks = [];
    const waypoints = [
      { x: 330, y: 425 },
      { x: 485, y: 310 },
      { x: 645, y: 315 },
      { x: 790, y: 420 },
      { x: 888, y: 444 },
    ];
    for (let seg = 0; seg < waypoints.length - 1; seg++) {
      const a = waypoints[seg];
      const b = waypoints[seg + 1];
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const steps = 16;
      for (let k = 0; k < steps; k++) {
        const f = k / steps;
        surf.rover.tracks.push({
          x: a.x + (b.x - a.x) * f,
          y: a.y + (b.y - a.y) * f + Math.sin(f * Math.PI) * 10,
          angle: ang,
        });
      }
    }
    surf.rover.x = 890;
    surf.rover.y = 445;
    surf.rover.angle = -0.16;
    surf.rover.battery = 76;
    surf.rover.shield = 88;
    surf.rover.drillingSiteId = relicSite.id;
    surf.seismicWaves = [{ x: 890, y: 445, r: 215, maxR: 440, alpha: 0.56 }];
    surf.sparks = [
      { x: 948, y: 425, vx: 12, vy: -30, life: 0.4, color: '#d18bff' },
      { x: 962, y: 432, vx: -15, vy: -24, life: 0.35, color: '#45eedd' },
      { x: 952, y: 442, vx: 20, vy: -18, life: 0.38, color: '#f2bc5e' },
      { x: 944, y: 436, vx: -18, vy: -32, life: 0.42, color: '#ffffff' },
    ];

    state.surface = surf;
    assets.surfaceCanvas = createSurfaceTerrainCanvas(helios, surf.craters);
    state.mode = 'surface';
    state.surfaceNear = { nearSite: relicSite, nearLander: false };
    return true;
  }

  if (shot === 'chart') {
    // Fullscreen Interactive Astrolabe Star Chart: Fuel=64 shows amber legs inside reach and red final leg requiring a fuel stop!
    ship.x = 1120;
    ship.y = -110;
    ship.angle = -0.35;
    ship.fuel = 64;
    ship.efficiencyBonus = 0.25;
    galaxy.selectedRoute = ['beacon-k9', 'nyx-monolith', 'singularity-spire'];
    state.chartOpen = true;
    state.camera.x = ship.x;
    state.camera.y = ship.y;
    return true;
  }

  return false;
}
