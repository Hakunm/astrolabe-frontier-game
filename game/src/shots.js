// Deterministic mid-expedition states triggered only via ?shot=<cover|abyss|rover|chart> for real browser capture.
import { recordLogEntry, recordRelicFound } from './codex.js';
import { createSurfaceExpedition } from './surface.js';
import { createSurfaceTerrainCanvas } from './textures.js';

export function applyShotIfRequested(state, assets) {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return false;

  const { ship, galaxy, scanner, codex } = state;
  state.mode = 'space';
  state.time = 14.4;

  // Authentic mid-expedition progression
  ship.day = 14.3;
  ship.fuel = 88;
  ship.maxFuel = 130;
  ship.hull = 94;
  ship.data = 1540;
  ship.relics = 3;
  ship.efficiencyBonus = 0.32;
  ship.scanBonus = 0.28;
  ship.upgrades.condenser = true;
  ship.upgrades.gravFin = true;
  codex.slingshotCount = 4;

  const revealIds = [
    'haven-depot', 'thalassa-prime', 'vespera-iv', 'orrery-shard', 'archive-hulk',
    'solvay-glacier', 'helios-anvil', 'beacon-k9', 'fuel-hulk', 'nyx-monolith',
    'aetheris-ring', 'echo-vault', 'singularity-spire',
  ];
  for (const b of galaxy.bodies) {
    b.discovered = revealIds.includes(b.id);
    if (['haven-depot', 'vespera-iv', 'orrery-shard', 'archive-hulk', 'solvay-glacier'].includes(b.id)) {
      b.scanned = true;
    }
    if (['orrery-shard', 'solvay-glacier'].includes(b.id)) {
      b.harvested = true;
    }
  }

  codex.log = [];
  recordLogEntry(codex, 7, 'Orrery Shard — Obsidian Meridian Dial drilled from caldera.', '+1 RELIC', 'relic');
  recordLogEntry(codex, 11, 'Solvay Glacier — Cryo-Prism Sextant extracted from ice canyon.', '+1 RELIC', 'relic');
  recordLogEntry(codex, 13, 'Vespera IV — Gravity slingshot + cryo-ice ring vein skimmed.', '+46 FUEL', 'fuel');
  recordLogEntry(codex, 14, 'Archive Hulk-7 — Abyssal Veil coordinates decrypted from core.', 'VEIL CHARTED', 'info');
  recordRelicFound(codex, galaxy.bodies.find((b) => b.id === 'orrery-shard'), 'Obsidian Meridian Dial', 7);
  recordRelicFound(codex, galaxy.bodies.find((b) => b.id === 'solvay-glacier'), 'Cryo-Prism Sextant', 11);

  if (shot === 'cover') {
    // Iconic Cover: Aurelia Binary Star (left-mid), Thalassa Prime w/ moon (top-center),
    // Archive Hulk-7 derelict (upper-right), shadowed ringed Vespera IV (lower-right),
    // Heroic S.S.V. Astrolabe roaring dead-center with slingshot boost arc & pulse scan!
    ship.x = 645;
    ship.y = 105;
    ship.vx = 215;
    ship.vy = -58;
    ship.angle = -0.26;
    ship.thrusting = true;
    ship.slingshotTimer = 1.4;
    ship.slingshotBodyName = 'Vespera IV';
    ship.trail = [];
    for (let i = 0; i < 40; i++) {
      const t = i / 39;
      const px = 340 + t * 305;
      const py = 205 - Math.sin(t * 1.42) * 100;
      ship.trail.push({ x: px, y: py, speed: 215, sling: t > 0.58 });
    }
    ship.exhaust = [
      { x: ship.x - 28, y: ship.y + 6, vx: -105, vy: 24, life: 0.50, maxLife: 0.64, r: 4.5 },
      { x: ship.x - 38, y: ship.y + 15, vx: -115, vy: 19, life: 0.36, maxLife: 0.64, r: 3.6 },
      { x: ship.x - 32, y: ship.y - 5, vx: -100, vy: 18, life: 0.44, maxLife: 0.64, r: 4.0 },
    ];
    galaxy.selectedRoute = ['thalassa-prime', 'beacon-k9', 'singularity-spire'];
    scanner.waves = [{ x: ship.x, y: ship.y, r: 245, maxR: 880, alpha: 0.78, hitIds: new Set() }];
    scanner.echoes = [
      { x: 560, y: -120, r: 108, maxR: 190, alpha: 0.80, color: '#d89cff' },
      { x: 845, y: -155, r: 54, maxR: 138, alpha: 0.86, color: '#45eedd' },
    ];
    scanner.lockBeams = [
      { x1: ship.x, y1: ship.y, x2: 845, y2: -155, color: '#45eedd', life: 1.2, maxLife: 1.4 },
      { x1: ship.x, y1: ship.y, x2: 560, y2: -120, color: '#d89cff', life: 1.1, maxLife: 1.4 },
    ];
    scanner.floatingTexts = [
      { x: 845, y: -214, text: 'SIGNAL LOCKED +185 CR', color: '#45eedd', life: 2.0, maxLife: 2.3 },
    ];
    state.camera.x = 555;
    state.camera.y = 65;
    state.nearestBody = galaxy.bodies.find((b) => b.id === 'thalassa-prime');
    return true;
  }

  if (shot === 'abyss') {
    // Deep Amethyst Abyssal Veil: Aetheris Ring + Singularity Spire + Abyssal Vault-9
    // with non-blocking docked branching Discovery Decision card on left flank!
    const vault = galaxy.bodies.find((b) => b.id === 'echo-vault');
    const spire = galaxy.bodies.find((b) => b.id === 'singularity-spire');
    vault.scanned = true;
    ship.x = 3600;
    ship.y = 480;
    ship.vx = 165;
    ship.vy = -52;
    ship.angle = -0.30;
    ship.fuel = 62;
    ship.day = 21.4;
    ship.relics = 5;
    ship.data = 2840;
    ship.thrusting = true;
    ship.trail = [];
    for (let i = 0; i < 30; i++) {
      const t = i / 29;
      ship.trail.push({ x: 3395 + t * 205, y: 560 - Math.sin(t * 1.3) * 80, speed: 170, sling: false });
    }
    scanner.waves = [{ x: ship.x, y: ship.y, r: 205, maxR: 880, alpha: 0.78, hitIds: new Set() }];
    scanner.echoes = [
      { x: vault.x, y: vault.y, r: 58, maxR: 135, alpha: 0.88, color: '#45eedd' },
      { x: spire.x, y: spire.y, r: 105, maxR: 195, alpha: 0.82, color: '#d89cff' },
    ];
    scanner.lockBeams = [
      { x1: ship.x, y1: ship.y, x2: vault.x, y2: vault.y, color: '#45eedd', life: 1.3, maxLife: 1.4 },
      { x1: ship.x, y1: ship.y, x2: spire.x, y2: spire.y, color: '#d89cff', life: 1.1, maxLife: 1.4 },
    ];
    scanner.floatingTexts = [
      { x: vault.x - 16, y: vault.y - 62, text: 'ABYSSAL GATE DECODED +420 CR', color: '#45eedd', life: 2.0, maxLife: 2.3 },
    ];
    scanner.activeDiscovery = { body: vault, spec: vault.discoveryChoice };
    recordLogEntry(codex, 21, 'Abyssal Vault-9 — Singularity Harmonic Gate signal unlocked.', '2.5× VEIL', 'relic');
    state.camera.x = 3420;
    state.camera.y = 575;
    state.nearestBody = spire;
    return true;
  }

  if (shot === 'rover') {
    // 3D Bump-Mapped Volcanic Caldera on Helios Anvil: glowing lava cracks, boulders, detailed lander,
    // heroic 6-wheel Rover firing plasma core drill into Solar Forge Gyroscope + Surface Lidar!
    const helios = galaxy.bodies.find((b) => b.id === 'helios-anvil');
    ship.x = helios.x;
    ship.y = helios.y;
    const surf = createSurfaceExpedition(helios, ship);
    surf.time = 11.4;
    surf.sites.forEach((s) => { s.revealed = true; });
    surf.sites[0].extracted = true;
    surf.recoveredFuel = 21;
    surf.recoveredData = 50;

    const relicSite = surf.sites[3];
    relicSite.x = 965;
    relicSite.y = 435;
    relicSite.progress = 0.72;

    surf.rover.tracks = [];
    const waypoints = [
      { x: 325, y: 425 },
      { x: 480, y: 312 },
      { x: 650, y: 325 },
      { x: 795, y: 425 },
      { x: 888, y: 446 },
    ];
    for (let seg = 0; seg < waypoints.length - 1; seg++) {
      const a = waypoints[seg];
      const b = waypoints[seg + 1];
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const steps = 18;
      for (let k = 0; k < steps; k++) {
        const f = k / steps;
        surf.rover.tracks.push({
          x: a.x + (b.x - a.x) * f,
          y: a.y + (b.y - a.y) * f + Math.sin(f * Math.PI) * 9,
          angle: ang,
        });
      }
    }
    surf.rover.x = 890;
    surf.rover.y = 446;
    surf.rover.angle = -0.15;
    surf.rover.battery = 78;
    surf.rover.shield = 90;
    surf.rover.drillingSiteId = relicSite.id;
    surf.rover.dust = [
      { x: 862, y: 454, vx: -12, vy: 2, r: 9, life: 0.4, maxLife: 0.55 },
      { x: 848, y: 458, vx: -10, vy: 4, r: 12, life: 0.28, maxLife: 0.55 },
    ];
    surf.seismicWaves = [{ x: 890, y: 446, r: 210, maxR: 470, alpha: 0.58 }];
    surf.sparks = [
      { x: 956, y: 425, vx: 12, vy: -30, life: 0.42, color: '#d89cff' },
      { x: 974, y: 432, vx: -15, vy: -24, life: 0.36, color: '#45eedd' },
      { x: 960, y: 444, vx: 20, vy: -18, life: 0.38, color: '#f2bc5e' },
      { x: 950, y: 436, vx: -18, vy: -32, life: 0.44, color: '#ffffff' },
    ];

    state.surface = surf;
    assets.surfaceCanvas = createSurfaceTerrainCanvas(helios, surf.craters);
    state.mode = 'surface';
    state.surfaceNear = { nearSite: relicSite, nearLander: false };
    return true;
  }

  if (shot === 'chart') {
    // Ornate Brass Astrolabe Star Chart & Route Risk Brief: Legs 1 & 2 amber, Leg 3 vivid coral stranding warning!
    ship.x = 645;
    ship.y = 105;
    ship.angle = -0.30;
    ship.fuel = 104;
    ship.efficiencyBonus = 0.25;
    galaxy.selectedRoute = ['beacon-k9', 'nyx-monolith', 'singularity-spire'];
    state.chartOpen = true;
    state.camera.x = ship.x;
    state.camera.y = ship.y;
    return true;
  }

  return false;
}
