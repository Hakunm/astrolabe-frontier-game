// Concentric 3-zone frontier generator: binary star, planets, ringed gas giants, derelicts, depots & route planner.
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

  // Hand-crafted + seeded orbital architecture so inner views look richly framed while outer frontier rewards deep jumps.
  const bodies = [
    {
      id: 'haven-depot',
      name: 'Haven Dockyard',
      kind: 'depot',
      zone: 'inner',
      x: 420,
      y: -360,
      radius: 34,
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
      x: 1020,
      y: -175,
      radius: 78,
      gravity: 16000,
      landable: true,
      discovered: true,
      scanned: false,
      harvested: false,
      fuelYield: 26,
      dataYield: 210,
      relic: true,
      relicName: 'Tidal Astrolabe Lens',
      tagline: 'Bioluminescent Archipelago · Landable',
      seed: 202,
      discoveryChoice: {
        kicker: 'OCEANIC VAULT DECODED · THALASSA PRIME',
        title: 'Tidal Spire Resonance Core',
        body: 'Your pulse wave resonates with submerged coral pylons broadcasting star-lane harmonics toward the Amber Belt.',
        choices: [
          {
            label: '1. Calibrate Deep-Band Harmonics',
            desc: 'Permanently boosts orbital pulse-scan radius by +28% and reveals Drift Beacon K-9.',
            effect: { scanBonus: 0.28, revealId: 'beacon-k9', data: 180 },
            logTag: '+28% SCAN RANGE · K-9 REVEALED',
          },
          {
            label: '2. Siphon Deuterium Brine',
            desc: 'Refills +38 Ship Fuel immediately and recovers +140 Survey Credits.',
            effect: { fuel: 38, data: 140 },
            logTag: '+38 FUEL · +140 CR',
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
      x: 1365,
      y: 120,
      radius: 104,
      ringRadius: 192,
      ringTilt: -0.34,
      gravity: 34000,
      landable: false,
      discovered: true,
      scanned: false,
      harvested: false,
      fuelYield: 42,
      dataYield: 180,
      relic: false,
      tagline: 'Ringed Gas Giant · Cryo-Ice Ring Fuel',
      seed: 303,
      discoveryChoice: {
        kicker: 'RING SURVEY COMPLETE · VESPERA IV',
        title: 'Cryo-Ice Ring Vein & Gravity Slingshot',
        body: 'Dense methane-ice shepherds orbit Vespera’s shadow line—ideal for fuel scooping or slingshot calibration.',
        choices: [
          {
            label: '1. Skim Cryo-Fuel Shepherds',
            desc: 'Harvest +44 Ship Fuel directly from the inner ring and +120 Survey Credits.',
            effect: { fuel: 44, data: 120 },
            logTag: '+44 FUEL HARVESTED',
          },
          {
            label: '2. Chart Slingshot Ephemeris',
            desc: 'Reduces fuel burn by -15% permanently and reveals Solvay Glacier in the Amber Belt.',
            effect: { effBonus: 0.15, revealId: 'solvay-glacier', data: 190 },
            logTag: '-15% FUEL BURN · SOLVAY REVEALED',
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
      x: -760,
      y: 590,
      radius: 52,
      gravity: 9500,
      landable: true,
      discovered: true,
      scanned: false,
      harvested: false,
      fuelYield: 22,
      dataYield: 175,
      relic: true,
      relicName: 'Obsidian Meridian Dial',
      tagline: 'Fractured Basalt Moon · Landable',
      seed: 404,
    },
    {
      id: 'relay-7',
      name: 'Derelict Relay-7',
      kind: 'derelict',
      zone: 'inner',
      x: 1215,
      y: -75,
      radius: 24,
      gravity: 0,
      landable: false,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 20,
      dataYield: 165,
      relic: false,
      tagline: 'Drifting Cartography Buoy',
      seed: 455,
      discoveryChoice: {
        kicker: 'DERELICT TELEMETRY · RELAY-7',
        title: 'Pre-Collapse Frontier Black Box',
        body: 'An intact memory crystal from Survey Fleet Zero contains uncharted deep-belt coordinates and emergency cells.',
        choices: [
          {
            label: '1. Decrypt Abyssal Star-Lanes',
            desc: 'Unlocks outer frontier beacons (Helios Anvil & Fuel Hulk Meridian) +220 CR.',
            effect: { revealId: 'helios-anvil', revealId2: 'fuel-hulk', data: 220 },
            logTag: 'OUTER BELT CHARTED · +220 CR',
          },
          {
            label: '2. Salvage Reserve Fuel Cells',
            desc: 'Transfers +32 Fuel and patches +20% Hull plating.',
            effect: { fuel: 32, hull: 20, data: 90 },
            logTag: '+32 FUEL · +20% HULL',
          },
        ],
      },
    },
    {
      id: 'solvay-glacier',
      name: 'Solvay Glacier',
      kind: 'planet',
      biome: 'glacier',
      zone: 'belt',
      x: 1580,
      y: -1680,
      radius: 74,
      gravity: 17000,
      landable: true,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 36,
      dataYield: 310,
      relic: true,
      relicName: 'Cryo-Prism Sextant',
      tagline: 'Crystalline Ice Canyon · Landable',
      seed: 505,
    },
    {
      id: 'helios-anvil',
      name: 'Helios Anvil',
      kind: 'planet',
      biome: 'volcanic',
      zone: 'belt',
      x: 2060,
      y: 1260,
      radius: 82,
      gravity: 23000,
      landable: true,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 30,
      dataYield: 380,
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
      x: -2040,
      y: -1240,
      radius: 68,
      gravity: 15000,
      landable: true,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 34,
      dataYield: 340,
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
      y: -260,
      radius: 26,
      gravity: 0,
      landable: false,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 28,
      dataYield: 260,
      relic: false,
      tagline: 'Long-Range Signal Amplifier',
      seed: 750,
      discoveryChoice: {
        kicker: 'RELAY AMPLIFIED · DRIFT BEACON K-9',
        title: 'Abyssal Veil Telemetry Lock',
        body: 'Linking K-9 to your Astrolabe dish cuts through the violet dust wall surrounding the outer frontier.',
        choices: [
          {
            label: '1. Lock Outer Rim Relics',
            desc: 'Reveals Nyx Monolith & The Singularity Spire on your Star Chart (+260 CR).',
            effect: { revealId: 'nyx-monolith', revealId2: 'singularity-spire', data: 260 },
            logTag: 'ABYSSAL VEIL REVEALED',
          },
          {
            label: '2. Drain Capacitor & Thruster Boost',
            desc: 'Grants +22% Cruise Thrust permanently and +30 Fuel.',
            effect: { speedBonus: 0.22, fuel: 30, data: 110 },
            logTag: '+22% THRUST · +30 FUEL',
          },
        ],
      },
    },
    {
      id: 'fuel-hulk',
      name: 'Tanker Meridian',
      kind: 'depot',
      zone: 'belt',
      x: 340,
      y: 2280,
      radius: 32,
      gravity: 0,
      landable: false,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 85,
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
      x: 3260,
      y: -1760,
      radius: 78,
      gravity: 22000,
      landable: true,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 28,
      dataYield: 520,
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
      x: -2920,
      y: 2040,
      radius: 108,
      ringRadius: 204,
      ringTilt: 0.28,
      gravity: 39000,
      landable: false,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 60,
      dataYield: 440,
      relic: false,
      tagline: 'Abyssal Ice Giant · Rich Cryo Rings',
      seed: 858,
    },
    {
      id: 'singularity-spire',
      name: 'Singularity Spire',
      kind: 'spire',
      biome: 'abyssal',
      zone: 'abyss',
      x: 3960,
      y: 420,
      radius: 64,
      ringRadius: 155,
      ringTilt: -0.22,
      gravity: 48000,
      landable: false,
      discovered: false,
      scanned: false,
      harvested: false,
      fuelYield: 40,
      dataYield: 850,
      relic: true,
      relicName: 'Prime Astrolabe Core',
      tagline: 'Outer Rim Landmark · Prime Relic',
      seed: 909,
    },
  ];

  // Add subtle deterministic jitter to mid/outer bodies so each seed plays freshly while preserving iconic framing.
  for (const b of bodies) {
    if (b.zone !== 'inner') {
      b.x += Math.round((rng() - 0.5) * 140);
      b.y += Math.round((rng() - 0.5) * 140);
    }
    b.orbitAngle = rng() * Math.PI * 2;
  }

  // Generate parallax background starfield & drifting asteroid clusters
  const stars = [];
  for (let i = 0; i < 420; i++) {
    const tier = i < 240 ? 0 : i < 360 ? 1 : 2;
    const palette = ['#dbe9ff', '#ffdfba', '#b9f3ff', '#ffd0e8', '#fff4d2'];
    stars.push({
      x: (rng() - 0.5) * 4200,
      y: (rng() - 0.5) * 3000,
      r: tier === 0 ? 0.7 + rng() * 0.7 : tier === 1 ? 1.1 + rng() * 1.1 : 1.7 + rng() * 1.3,
      parallax: tier === 0 ? 0.08 : tier === 1 ? 0.18 : 0.34,
      alpha: 0.35 + rng() * 0.65,
      twinkle: rng() * Math.PI * 2,
      color: palette[Math.floor(rng() * palette.length)],
    });
  }

  // Asteroid belt rocks around mid zone and Vespera's neighborhood
  const asteroids = [];
  for (let i = 0; i < 95; i++) {
    const beltRing = i < 30 ? 1280 + (rng() - 0.5) * 360 : 1850 + rng() * 1250;
    const ang = i < 30 ? -0.55 + rng() * 1.1 : rng() * Math.PI * 2;
    const verts = [];
    const nV = 7 + Math.floor(rng() * 4);
    const rad = 7 + rng() * 16;
    for (let k = 0; k < nV; k++) {
      const a = (k / nV) * Math.PI * 2;
      verts.push({ a, r: rad * (0.68 + rng() * 0.48) });
    }
    asteroids.push({
      x: Math.cos(ang) * beltRing,
      y: Math.sin(ang) * beltRing,
      r: rad,
      rot: rng() * Math.PI * 2,
      spin: (rng() - 0.5) * 0.4,
      verts,
      mineral: rng() > 0.65,
    });
  }

  return {
    seed,
    star: { x: 0, y: 0, primaryR: 92, companionOffset: 118, companionR: 42 },
    bodies,
    stars,
    asteroids,
    selectedRoute: [],
  };
}

export function estimateLegCost(fromX, fromY, toX, toY, ship) {
  const d = dist(fromX, fromY, toX, toY);
  const effScale = Math.max(0.45, 1 - ship.efficiencyBonus);
  // Calibrated so 100 fuel spans ~2,900 px (~4.3 AU), making Amber Belt / Abyssal jumps genuine fuel decisions!
  const fuelCost = Math.max(2, Math.round((d / 28.5) * effScale));
  const dayCost = Math.max(0.3, +((d / (ship.maxSpeed * (1 + ship.speedBonus) * 0.72)) * ship.dayRatePerSec * 1.4).toFixed(1));
  return {
    distanceAu: +(d / AU_SCALE).toFixed(2),
    fuelCost,
    dayCost,
  };
}
