// Astrolabe Frontier — Central simulation constants, biome palettes, ship refit catalog & economy tuning.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;
export const MAX_CYCLES = 30;
export const TOTAL_RELICS = 7;
export const AU_SCALE = 680; // pixels per Astronomical Unit on HUD

export const ZONES = [
  { id: 'inner', name: 'INNER HAVEN', minR: 0, maxR: 1550, color: '#45eedd', rewardMult: 1.0 },
  { id: 'belt', name: 'AMBER BELT', minR: 1550, maxR: 3050, color: '#f2bc5e', rewardMult: 1.5 },
  { id: 'abyss', name: 'ABYSSAL VEIL', minR: 3050, maxR: 4600, color: '#d18bff', rewardMult: 2.3 },
];

export const SHIP_DEFAULTS = {
  maxFuel: 100,
  maxHull: 100,
  thrustAccel: 265,
  brakeDrag: 2.9,
  passiveDrag: 0.24,
  maxSpeed: 390,
  turnRate: 4.1,
  fuelBurnPerSec: 3.1,
  scanRange: 760,
  scanFuelCost: 2.2,
  scanCooldown: 1.4,
  dayRatePerSec: 0.145,
};

export const ROVER_DEFAULTS = {
  maxBattery: 100,
  maxShield: 100,
  accel: 340,
  maxSpeed: 210,
  drag: 3.4,
  batteryBurnPerSec: 2.4,
  drillRange: 74,
  seismicRange: 440,
};

export const BIOMES = {
  oceanic: {
    name: 'Bioluminescent Archipelago',
    base: '#0f4c64',
    mid: '#1b7a8c',
    high: '#41c4ba',
    accent: '#7efce8',
    atmo: '#3ce7d8',
    surfaceBase: '#0b2f3f',
    surfaceLand: '#195a63',
    surfaceRidge: '#369a94',
    hazardColor: '#48f5e6',
    hazardLabel: 'Tidal Surge',
  },
  gasAmber: {
    name: 'Amber Ringed Giant',
    base: '#6b3617',
    mid: '#b86a2a',
    high: '#f0b868',
    accent: '#ffe3a8',
    atmo: '#f2ae55',
    ringInner: 'rgba(244, 198, 126, 0.52)',
    ringOuter: 'rgba(130, 192, 224, 0.34)',
  },
  volcanic: {
    name: 'Fractured Basalt Caldera',
    base: '#2b191d',
    mid: '#522926',
    high: '#8a3d2b',
    accent: '#ff7b3b',
    atmo: '#ff6e42',
    surfaceBase: '#1d1318',
    surfaceLand: '#352226',
    surfaceRidge: '#5c3834',
    hazardColor: '#ff6333',
    hazardLabel: 'Magma Vent',
  },
  glacier: {
    name: 'Crystalline Ice Canyon',
    base: '#1f3f63',
    mid: '#4d82b0',
    high: '#a8dcfa',
    accent: '#e0f7ff',
    atmo: '#7ecbff',
    surfaceBase: '#12263d',
    surfaceLand: '#274c70',
    surfaceRidge: '#6aa4d1',
    hazardColor: '#7be8ff',
    hazardLabel: 'Cryo Fissure',
  },
  spore: {
    name: 'Emerald Spore Reef',
    base: '#133a2e',
    mid: '#246b50',
    high: '#57b87e',
    accent: '#b4ff9f',
    atmo: '#5fe69c',
    surfaceBase: '#0e2820',
    surfaceLand: '#1d4d3a',
    surfaceRidge: '#3f8a66',
    hazardColor: '#98ff66',
    hazardLabel: 'Spore Geyser',
  },
  abyssal: {
    name: 'Obsidian Relic Monolith',
    base: '#1e1438',
    mid: '#452873',
    high: '#874cc7',
    accent: '#e3a8ff',
    atmo: '#c47aff',
    surfaceBase: '#140d26',
    surfaceLand: '#2a1b4a',
    surfaceRidge: '#59378f',
    hazardColor: '#d97aff',
    hazardLabel: 'Gravity Rift',
  },
  gasViolet: {
    name: 'Abyssal Ice Giant',
    base: '#231d52',
    mid: '#4c3e99',
    high: '#8e84e6',
    accent: '#d8d4ff',
    atmo: '#9b8dff',
    ringInner: 'rgba(195, 146, 255, 0.5)',
    ringOuter: 'rgba(92, 224, 218, 0.32)',
  },
};

export const REFIT_UPGRADES = [
  {
    id: 'condenser',
    name: 'Ion Fuel Condenser',
    cost: 280,
    effect: '-32% thruster fuel burn & +25 max fuel capacity',
    shortTag: '+RANGE',
  },
  {
    id: 'deepArray',
    name: 'Deep-Band Pulse Array',
    cost: 240,
    effect: '+55% orbital pulse-scan radius & reveals deep relics',
    shortTag: '+SCAN',
  },
  {
    id: 'thrusters',
    name: 'Vector Plasma Nacelles',
    cost: 320,
    effect: '+30% thrust acceleration & faster cycle transit speed',
    shortTag: '+SPEED',
  },
  {
    id: 'roverRig',
    name: 'Thermal Rover Chassis',
    cost: 260,
    effect: '+45% rover battery, faster extraction & hazard shielding',
    shortTag: '+ROVER',
  },
];
