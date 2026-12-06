// Concentric 3-zone frontier generator: Aurelia Binary Star, worlds with moons, ringed giants,
// derelict megastructures, ion storm eddies, 3D-shaded asteroid belts & route cost estimator.
import { AU_SCALE, ZONES } from './config.js';
import { createRng, dist } from './prng.js';

export function zoneForRadius(r) {
  for (const z of ZONES) {
    if (r <= z.maxR) return z;
  }
  return ZONES[ZONES.length - 1];
}

export function generateFrontier(seed = 42) {
  const rng = createRng(seed);

  const bodies = [
    {
      id: 'haven-depot',
      name: 'Haven Dockyard',
      kind: 'depot',
      zone: 'inner',
      x: 340,
      y: -470,
      radius: 36,
      gravity: 0,
      landable: false,
      discovered: true,
      scanned: true,
      harvested: false,
      fuelYield: 100,
      dataYield: 0,
      relic: false,
      tagline: 'Orbital Refuel & Refit Station',
      seed: 101,
    },
    {
      id: 'thalassa-prime',
      name: 'Thalassa Prime',
      kind: 'planet',
      biome: 'oceanic',
      zone: 'inner',
      x: 560,
      y: -120,
      radius: 82,
      gravity: 19000,
      landable: true,
      discovered: true,
      scanned: false,
      harvested: false,
      fuelYield: 28,
      dataYield: 220,
      relic: true,
      relicName: 'Tidal Astrolabe Lens',
      moon: { orbitR: 112, r: 12, speed: 0.42, phase: 2.4, color: '#bfe6ff' },
      tagline: 'Bioluminescent Archipelago · Landable',
      seed: 202,
      discoveryChoice: {
        kicker: 'OCEANIC VAULT DECODED · THALASSA PRIME',
        title: 'Tidal Spire Resonance Core',
        body: 'Submerged coral pylons answer your harmonic pulse with star-lane vectors reaching deep into the Amber Belt.',
        choices: [
          {
            label: '1. Calibrate Deep-Band Harmonics',
            desc: 'Permanently boosts scan range +28% and reveals Drift Beacon K-9 (+180 CR).',
            effect: { scanBonus: 0.28, revealId: 'beacon-k9', data: 180 },
            logTag: '+28% SCAN · K-9 CHARTED',
          },
          {
            label: '2. Siphon Deuterium Brine',
            desc: 'Transfers +40 Ship Fuel immediately and recovers +140 Survey Credits.',
            effect: { fuel: 40, data: 140 },
            logTag: '+40 FUEL · +140 CR',
          },
        ],
      },
    },
    {
      id: 'vespera-iv',
      name: 'Vespera IV',
      kind: 'gasGiant',
      biome: 'gasAmber',
      zone: 'inner',
      x: 995,
      y: 165,
      radius: 108,
      ringRadius: 208,
      ringTilt: -0.32,
      gravity: 42000,
      landable: false,
      discovered: true,
      scanned: false,
      harvested: false,
      fuelYield: 44,
      dataYield: 190,
      relic: false,
      moon: { orbitR: 158, r: 10, speed: 0.34, phase: -0.5, color: '#f3d4a0' },
      tagline: 'Ringed Gas Giant · Slingshot & Cryo Fuel',
      seed: 303,
      discoveryChoice: {
        kicker: 'RING SURVEY COMPLETE · VESPERA IV',
        title: 'Cryo-Ice Ring Vein & Gravity Slingshot',
        body: 'Methane-ice shepherds orbit Vespera’s shadow edge—ideal for emergency fuel scooping or ephemeris tuning.',
        choices: [
          {
            label: '1. Skim Cryo-Fuel Shepherds',
            desc: 'Harvest +46 Ship Fuel directly from the inner ring and +120 Survey Credits.',
            effect: { fuel: 46, data: 120 },
            logTag: '+46 FUEL HARVESTED',
          },
          {
            label: '2. Chart Slingshot Ephemeris',
            desc: 'Cuts thruster fuel burn -15% permanently and reveals Solvay Glacier (+190 CR).',
            effect: { effBonus: 0.15, revealId: 'solvay-glacier', data: 190 },
            logTag: '-15% BURN · SOLVAY CHARTED',
          },
        ],
      },
    },
    {
      id: 'archive-hulk',
      name: 'Archive Hulk-7',
      kind: 'derelict',
      zone: 'inner',
      x: 845,
      y: -155,
      radius: 34,
      gravity: 0,
      landable: false,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 24,
      dataYield: 185,
      relic: false,
      tagline: 'Shattered Survey Megastructure',
      seed: 455,
      discoveryChoice: {
        kicker: 'DERELICT BOARDING · ARCHIVE HULK-7',
        title: 'Pre-Collapse Frontier Astrolabe Vault',
        body: 'Fleet Zero’s fractured observatory core holds encrypted Amber Belt routes and sealed hydrazine reserves.',
        choices: [
          {
            label: '1. Decrypt Outer Star-Lanes',
            desc: 'Unlocks Helios Anvil & Tanker Meridian on your Star Chart (+230 CR).',
            effect: { revealId: 'helios-anvil', revealId2: 'fuel-hulk', data: 230 },
            logTag: 'AMBER BELT CHARTED · +230 CR',
          },
          {
            label: '2. Salvage Reserve Fuel & Plating',
            desc: 'Transfers +36 Fuel and patches +22% Hull integrity immediately.',
            effect: { fuel: 36, hull: 22, data: 95 },
            logTag: '+36 FUEL · +22% HULL',
          },
        ],
      },
    },
    {
      id: 'orrery-shard',
      name: 'Orrery Shard',
      kind: 'planet',
      biome: 'volcanic',
      zone: 'inner',
      x: -820,
      y: 620,
      radius: 56,
      gravity: 11500,
      landable: true,
      discovered: true,
      scanned: false,
      harvested: false,
      fuelYield: 24,
      dataYield: 185,
      relic: true,
      relicName: 'Obsidian Meridian Dial',
      tagline: 'Fractured Basalt Moon · Landable',
      seed: 404,
    },
    {
      id: 'solvay-glacier',
      name: 'Solvay Glacier',
      kind: 'planet',
      biome: 'glacier',
      zone: 'belt',
      x: 1520,
      y: -1720,
      radius: 76,
      gravity: 19000,
      landable: true,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 36,
      dataYield: 330,
      relic: true,
      relicName: 'Cryo-Prism Sextant',
      moon: { orbitR: 108, r: 9, speed: 0.48, phase: 1.1, color: '#d8f4ff' },
      tagline: 'Crystalline Ice Canyon · Landable',
      seed: 505,
    },
    {
      id: 'helios-anvil',
      name: 'Helios Anvil',
      kind: 'planet',
      biome: 'volcanic',
      zone: 'belt',
      x: 2040,
      y: 1280,
      radius: 84,
      gravity: 25000,
      landable: true,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 32,
      dataYield: 400,
      relic: true,
      relicName: 'Solar Forge Gyroscope',
      tagline: 'Molten Caldera Super-Earth · Landable',
      seed: 606,
    },
    {
      id: 'boreal-reef',
      name: 'Boreal Reef',
      kind: 'planet',
      biome: 'spore',
      zone: 'belt',
      x: -2060,
      y: -1240,
      radius: 70,
      gravity: 16500,
      landable: true,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 34,
      dataYield: 360,
      relic: true,
      relicName: 'Verdant Spore Compass',
      tagline: 'Emerald Spore World · Landable',
      seed: 707,
    },
    {
      id: 'beacon-k9',
      name: 'Drift Beacon K-9',
      kind: 'derelict',
      zone: 'belt',
      x: 2290,
      y: -310,
      radius: 30,
      gravity: 0,
      landable: false,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 30,
      dataYield: 280,
      relic: false,
      tagline: 'Long-Range Veil Signal Amplifier',
      seed: 750,
      discoveryChoice: {
        kicker: 'RELAY AMPLIFIED · DRIFT BEACON K-9',
        title: 'Abyssal Veil Telemetry Lock',
        body: 'Coupling K-9 to your Astrolabe dish cuts through the violet dust curtain shrouding the Abyssal Veil.',
        choices: [
          {
            label: '1. Unlock Abyssal Veil Rim',
            desc: 'Reveals Nyx Monolith, Aetheris Ring & Singularity Spire (+280 CR).',
            effect: { revealId: 'nyx-monolith', revealId2: 'singularity-spire', revealId3: 'aetheris-ring', data: 280 },
            logTag: 'ABYSSAL VEIL UNLOCKED',
          },
          {
            label: '2. Overclock Plasma Nacelles',
            desc: 'Grants +22% Cruise Thrust permanently and siphons +34 Fuel.',
            effect: { speedBonus: 0.22, fuel: 34, data: 120 },
            logTag: '+22% THRUST · +34 FUEL',
          },
        ],
      },
    },
    {
      id: 'fuel-hulk',
      name: 'Tanker Meridian',
      kind: 'depot',
      zone: 'belt',
      x: 260,
      y: 2340,
      radius: 34,
      gravity: 0,
      landable: false,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 95,
      dataYield: 140,
      relic: false,
      tagline: 'Abandoned Belt Fuel Depot',
      seed: 790,
    },
    {
      id: 'nyx-monolith',
      name: 'Nyx Monolith',
      kind: 'planet',
      biome: 'abyssal',
      zone: 'abyss',
      x: 3220,
      y: -1780,
      radius: 80,
      gravity: 24000,
      landable: true,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 30,
      dataYield: 560,
      relic: true,
      relicName: 'Astral Choir Tablet',
      tagline: 'Obsidian Relic World · Landable',
      seed: 808,
    },
    {
      id: 'aetheris-ring',
      name: 'Aetheris Ring',
      kind: 'gasGiant',
      biome: 'gasViolet',
      zone: 'abyss',
      x: 3420,
      y: 720,
      radius: 108,
      ringRadius: 214,
      ringTilt: 0.28,
      gravity: 44000,
      landable: false,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 64,
      dataYield: 480,
      relic: false,
      moon: { orbitR: 162, r: 11, speed: -0.36, phase: 2.1, color: '#d8ccff' },
      tagline: 'Abyssal Ice Giant · Cryo Ring Fuel',
      seed: 858,
    },
    {
      id: 'echo-vault',
      name: 'Abyssal Vault-9',
      kind: 'derelict',
      zone: 'abyss',
      x: 3680,
      y: 365,
      radius: 36,
      gravity: 0,
      landable: false,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 42,
      dataYield: 420,
      relic: false,
      tagline: 'Ancient Astrolabe Observatory Vault',
      seed: 882,
      discoveryChoice: {
        kicker: 'ABYSSAL CONDUIT DECODED · VAULT-9',
        title: 'Singularity Harmonic Gate',
        body: 'Ancient brass resonators align with the Singularity Spire ahead. Divert power to unlock a zero-burn hyper-corridor or siphon emergency cryo-fuel.',
        choices: [
          {
            label: '1. Lock Veil Hyper-Corridor',
            desc: 'Cuts fuel burn -22%, reveals Prime Spire weakpoint & yields +320 CR.',
            effect: { effBonus: 0.22, revealId: 'singularity-spire', data: 320 },
            logTag: 'HYPER-LANE LOCKED · +320 CR',
          },
          {
            label: '2. Siphon Abyssal Cryo-Reserve',
            desc: 'Refills +48 Fuel, repairs +25% Hull & logs +160 Survey Credits.',
            effect: { fuel: 48, hull: 25, data: 160 },
            logTag: '+48 FUEL · +25% HULL',
          },
        ],
      },
    },
    {
      id: 'singularity-spire',
      name: 'Singularity Spire',
      kind: 'spire',
      biome: 'abyssal',
      zone: 'abyss',
      x: 3865,
      y: 525,
      radius: 72,
      ringRadius: 175,
      ringTilt: -0.22,
      gravity: 54000,
      landable: false,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 45,
      dataYield: 920,
      relic: true,
      relicName: 'Prime Astrolabe Core',
      tagline: 'Outer Rim Landmark · Prime Relic',
      seed: 909,
    },
  ];

  // Deterministic jitter on mid-belt worlds only; keep iconic inner & abyssal compositions tightly framed.
  for (const b of bodies) {
    if (b.zone === 'belt' && b.id !== 'beacon-k9') {
      b.x += Math.round((rng() - 0.5) * 110);
      b.y += Math.round((rng() - 0.5) * 110);
    }
    b.orbitAngle = rng() * Math.PI * 2;
  }

  // Swirling Ion Storm Eddies (outer route hazards players can steer around!)
  const storms = [
    { id: 'storm-amber', name: 'Amber Shear Eddy', x: 1480, y: 840, radius: 225, color: '#f2a44b', phase: 0.4 },
    { id: 'storm-veil', name: 'Violet Ion Squall', x: -1820, y: 1480, radius: 260, color: '#c46eff', phase: 2.1 },
    { id: 'storm-north', name: 'Corona Flux Front', x: 2480, y: -1160, radius: 215, color: '#55e8dc', phase: 3.7 },
  ];

  // 3-tier parallax starfield with bright diffraction-spike hero stars
  const stars = [];
  for (let i = 0; i < 480; i++) {
    const tier = i < 270 ? 0 : i < 420 ? 1 : 2;
    const palette = ['#dceaff', '#ffe1ba', '#b8f4ff', '#ffd2ea', '#fff6d8', '#c8d6ff'];
    stars.push({
      x: (rng() - 0.5) * 4400,
      y: (rng() - 0.5) * 3200,
      r: tier === 0 ? 0.65 + rng() * 0.65 : tier === 1 ? 1.05 + rng() * 1.15 : 1.7 + rng() * 1.4,
      parallax: tier === 0 ? 0.06 : tier === 1 ? 0.16 : 0.30,
      alpha: 0.32 + rng() * 0.68,
      twinkle: rng() * Math.PI * 2,
      spike: tier === 2 && rng() > 0.62,
      color: palette[Math.floor(rng() * palette.length)],
    });
  }

  // 3D-shaded tumbling asteroid belt rocks (pre-assigned sprite variant 0..5!)
  const asteroids = [];
  for (let i = 0; i < 98; i++) {
    const inInner = i < 24;
    const beltRing = inInner ? 780 + (rng() - 0.5) * 340 : 1780 + rng() * 1650;
    const ang = inInner ? -0.7 + rng() * 1.45 : rng() * Math.PI * 2;
    const x = Math.cos(ang) * beltRing;
    const y = Math.sin(ang) * beltRing;
    if (bodies.some((b) => dist(x, y, b.x, b.y) < (b.ringRadius ?? b.radius) + 65)) continue;
    asteroids.push({
      x,
      y,
      r: 9 + rng() * 15,
      rot: rng() * Math.PI * 2,
      spin: (rng() - 0.5) * 0.42,
      variant: i % 6,
      mineral: rng() > 0.58,
    });
  }

  return {
    seed,
    star: { x: 0, y: 0, primaryR: 98, companionOffset: 132, companionR: 40 },
    bodies,
    storms,
    stars,
    asteroids,
    selectedRoute: [],
  };
}

export function estimateLegCost(fromX, fromY, toX, toY, ship) {
  const d = dist(fromX, fromY, toX, toY);
  const effScale = Math.max(0.42, 1 - ship.efficiencyBonus);
  const fuelCost = Math.max(3, Math.round((d / 28.5) * effScale));
  const dayCost = Math.max(0.3, +((d / (ship.maxSpeed * (1 + ship.speedBonus) * 0.72)) * ship.dayRatePerSec * 1.4).toFixed(1));
  return {
    distanceAu: +(d / AU_SCALE).toFixed(2),
    fuelCost,
    dayCost,
  };
}
