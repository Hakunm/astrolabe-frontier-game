// Astrolabe Frontier — Fixed-timestep main game loop, mode transitions (Space <-> Rover Surface), & orchestration.
import { MAX_CYCLES, TOTAL_RELICS, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { dist } from './prng.js';
import { generateFrontier } from './galaxy.js';
import { applyShipUpgrade, createShip, updateShip } from './ship.js';
import { createCodexState, recordLogEntry, recordRelicFound } from './codex.js';
import { createScannerState, firePulseScan, resolveDiscoveryChoice, spawnFloatingText, updateScanner } from './scanner.js';
import { createSurfaceExpedition, triggerSeismicPing, updateSurface } from './surface.js';
import { createAsteroidSprites, createNebulaBackdrop, createPlanetSprite, createSurfaceTerrainCanvas } from './textures.js';
import { createAudioEngine } from './audio.js';
import { createInputController } from './input.js';
import { createHudController } from './hud.js';
import { hitTestChartBody, renderSectorMinimap, renderStarChartOverlay } from './rendererChart.js';
import { renderSurfaceScene } from './rendererSurface.js';
import { renderSpaceScene } from './rendererSpace.js';
import { applyShotIfRequested } from './shots.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const minimapCanvas = document.getElementById('minimap-canvas');
const mctx = minimapCanvas.getContext('2d');

const audio = createAudioEngine();

const params = new URLSearchParams(window.location.search);
const initialSeed = Number(params.get('seed')) || 42;

let state = null;
let assets = null;

function buildAssets(galaxy) {
  const planetSprites = new Map();
  for (const b of galaxy.bodies) {
    if (b.kind === 'planet' || b.kind === 'gasGiant') {
      planetSprites.set(b.id, createPlanetSprite(b));
    }
  }
  return {
    nebulaInner: createNebulaBackdrop(galaxy.seed, 'inner'),
    nebulaAbyss: createNebulaBackdrop(galaxy.seed, 'abyss'),
    asteroidSprites: createAsteroidSprites(galaxy.seed),
    planetSprites,
    surfaceCanvas: null,
  };
}

function initGame(seed = initialSeed, skipTitle = false) {
  const galaxy = generateFrontier(seed);
  const ship = createShip();
  const scanner = createScannerState();
  const codex = createCodexState();
  assets = buildAssets(galaxy);
  state = {
    mode: skipTitle ? 'space' : 'title',
    time: 0,
    ship,
    galaxy,
    scanner,
    codex,
    surface: null,
    surfaceNear: null,
    nearestBody: null,
    camera: { x: 545, y: 55 },
    chartOpen: false,
    refitOpen: false,
    codexOpen: false,
  };
  applyShotIfRequested(state, assets);
}

function findNearestInteractable(ship, galaxy) {
  let best = null;
  let bestDist = Infinity;
  for (const b of galaxy.bodies) {
    const d = dist(ship.x, ship.y, b.x, b.y);
    const range = b.radius + (b.ringRadius ? 128 : 112);
    if (d <= range && d < bestDist) {
      best = b;
      bestDist = d;
    }
  }
  return best;
}

function handleInteract() {
  if (!state || state.mode === 'title' || state.mode === 'ended') return;
  audio.unlock();

  if (state.mode === 'surface' && state.surface) {
    if (state.surfaceNear?.nearLander) {
      const b = state.surface.body;
      recordLogEntry(
        state.codex,
        state.ship.day,
        `Lifted off from ${b.name} (+${state.surface.recoveredFuel} Fuel, +${state.surface.recoveredData} CR).`,
        state.surface.recoveredRelic ? 'RELIC SECURED' : 'ORBIT',
        state.surface.recoveredRelic ? 'relic' : 'info',
      );
      state.surface = null;
      state.surfaceNear = null;
      state.mode = 'space';
      audio.setDrillLevel(0);
      audio.playDiscoveryChime(false);
    } else if (state.surfaceNear?.nearSite) {
      state.surface.rover.drillingSiteId = state.surfaceNear.nearSite.id;
      audio.playUiClick();
    }
    return;
  }

  if (state.chartOpen || state.refitOpen || state.codexOpen || state.scanner.activeDiscovery) return;
  const target = state.nearestBody;
  if (!target) return;

  if (target.kind === 'depot') {
    state.ship.fuel = state.ship.maxFuel;
    state.ship.hull = state.ship.maxHull;
    state.refitOpen = true;
    recordLogEntry(state.codex, state.ship.day, `Docked at ${target.name} — Tanks full & hull restored.`, '100% FUEL', 'fuel');
    spawnFloatingText(state.scanner, target.x, target.y - 48, 'REFUELED & REPAIRED', '#f2bc5e');
    audio.playDiscoveryChime(false);
  } else if (target.landable) {
    const surf = createSurfaceExpedition(target, state.ship);
    assets.surfaceCanvas = createSurfaceTerrainCanvas(target, surf.craters);
    state.surface = surf;
    state.mode = 'surface';
    state.ship.vx *= 0.2;
    state.ship.vy *= 0.2;
    audio.setThrusterLevel(0);
    audio.playDiscoveryChime(false);
  } else if (target.kind === 'spire' && !target.harvested) {
    target.harvested = true;
    target.scanned = true;
    state.ship.relics += 1;
    state.ship.data += target.dataYield;
    state.ship.fuel = Math.min(state.ship.maxFuel, state.ship.fuel + target.fuelYield);
    recordRelicFound(state.codex, target, target.relicName, state.ship.day);
    recordLogEntry(state.codex, state.ship.day, `Singularity Spire — ${target.relicName} stabilized!`, `+${target.dataYield} CR · +1 RELIC`, 'relic');
    spawnFloatingText(state.scanner, target.x, target.y - 84, 'PRIME ASTROLABE CORE CLAIMED!', '#d89cff');
    audio.playDiscoveryChime(true);
  } else if (!target.harvested && target.fuelYield > 0) {
    target.harvested = true;
    state.ship.fuel = Math.min(state.ship.maxFuel, state.ship.fuel + target.fuelYield);
    state.ship.data += Math.round(target.dataYield * 0.45);
    recordLogEntry(state.codex, state.ship.day, `${target.name} — Ring / vault fuel reserves skimmed.`, `+${target.fuelYield} FUEL`, 'fuel');
    spawnFloatingText(state.scanner, target.x, target.y - target.radius - 18, `+${target.fuelYield} FUEL`, '#f2bc5e');
    audio.playDiscoveryChime(false);
  }
}

function handleScan() {
  if (!state || state.mode === 'title' || state.mode === 'ended') return;
  audio.unlock();
  if (state.mode === 'surface' && state.surface) {
    triggerSeismicPing(state.surface, audio);
    return;
  }
  if (!state.chartOpen && !state.refitOpen && !state.codexOpen && !state.scanner.activeDiscovery) {
    firePulseScan(state.ship, state.scanner, audio);
  }
}

const hud = createHudController({
  onScan: handleScan,
  onInteract: handleInteract,
  onToggleChart: (force) => {
    if (!state || state.mode !== 'space') return;
    state.chartOpen = typeof force === 'boolean' ? force : !state.chartOpen;
    if (state.chartOpen) { state.refitOpen = false; state.codexOpen = false; }
    audio.playUiClick();
  },
  onToggleRefit: (force) => {
    if (!state || state.mode === 'title' || state.mode === 'ended') return;
    state.refitOpen = typeof force === 'boolean' ? force : !state.refitOpen;
    if (state.refitOpen) { state.chartOpen = false; state.codexOpen = false; }
    audio.playUiClick();
  },
  onToggleCodex: (force) => {
    if (!state || state.mode === 'title' || state.mode === 'ended') return;
    state.codexOpen = typeof force === 'boolean' ? force : !state.codexOpen;
    if (state.codexOpen) { state.chartOpen = false; state.refitOpen = false; }
    audio.playUiClick();
  },
  onToggleMute: () => audio.toggleMute(),
  onLaunch: () => {
    audio.unlock();
    audio.playDiscoveryChime(false);
    state.mode = 'space';
    render();
  },
  onRestart: () => {
    initGame(initialSeed + Math.floor(Math.random() * 900), true);
    audio.playDiscoveryChime(false);
  },
  onChooseDiscovery: (idx) => {
    resolveDiscoveryChoice(idx, state.scanner, state.galaxy, state.ship, state.codex, audio);
  },
  onBuyUpgrade: (upgradeId) => {
    const u = applyShipUpgrade(state.ship, upgradeId);
    if (u) {
      recordLogEntry(state.codex, state.ship.day, `Refit installed: ${u.name}.`, u.shortTag, 'fuel');
      audio.playDiscoveryChime(true);
    }
  },
});

const input = createInputController(canvas, {
  onScan: handleScan,
  onInteract: handleInteract,
  onToggleChart: () => {
    if (state.mode === 'space') {
      state.chartOpen = !state.chartOpen;
      if (state.chartOpen) { state.refitOpen = false; state.codexOpen = false; }
      audio.playUiClick();
    }
  },
  onToggleRefit: () => {
    if (state.mode === 'space' || state.mode === 'surface') {
      state.refitOpen = !state.refitOpen;
      if (state.refitOpen) { state.chartOpen = false; state.codexOpen = false; }
      audio.playUiClick();
    }
  },
  onToggleCodex: () => {
    if (state.mode === 'space' || state.mode === 'surface') {
      state.codexOpen = !state.codexOpen;
      if (state.codexOpen) { state.chartOpen = false; state.refitOpen = false; }
      audio.playUiClick();
    }
  },
  onDigit: (idx) => {
    if (state.scanner.activeDiscovery) {
      resolveDiscoveryChoice(idx, state.scanner, state.galaxy, state.ship, state.codex, audio);
    }
  },
  onConfirm: () => {
    if (state.mode === 'title') {
      audio.unlock();
      state.mode = 'space';
      audio.playDiscoveryChime(false);
      render();
    }
  },
  onEscape: () => {
    state.chartOpen = false;
    state.refitOpen = false;
    state.codexOpen = false;
  },
  onRestartKey: () => {
    if (state.mode === 'ended') initGame(initialSeed + Math.floor(Math.random() * 900), true);
  },
  onRightClick: () => {
    if (state.chartOpen) {
      state.galaxy.selectedRoute = [];
      audio.playUiClick();
    }
  },
  onWheel: (deltaY) => {
    if (state.mode !== 'space' || state.refitOpen || state.codexOpen || state.scanner.activeDiscovery) return;
    if (deltaY > 25 && !state.chartOpen) {
      state.chartOpen = true;
      audio.playUiClick();
    } else if (deltaY < -25 && state.chartOpen) {
      state.chartOpen = false;
      audio.playUiClick();
    }
  },
  onCanvasClick: (mx, my) => {
    audio.unlock();
    if (state.mode === 'title') {
      state.mode = 'space';
      return;
    }
    if (state.scanner.activeDiscovery || state.refitOpen || state.codexOpen) return;

    if (state.chartOpen) {
      const hit = hitTestChartBody(mx, my, state.galaxy);
      if (hit) {
        const idx = state.galaxy.selectedRoute.indexOf(hit.id);
        if (idx >= 0) state.galaxy.selectedRoute.splice(idx, 1);
        else state.galaxy.selectedRoute.push(hit.id);
        state.ship.autopilot = { x: hit.x, y: hit.y };
        audio.playUiClick();
      }
      return;
    }

    if (state.mode === 'surface') {
      input.surfaceTarget = { x: mx, y: my };
      return;
    }

    if (state.mode === 'space') {
      const wx = mx - VIEW_WIDTH / 2 + state.camera.x;
      const wy = my - VIEW_HEIGHT / 2 + state.camera.y;
      state.ship.autopilot = { x: wx, y: wy };
    }
  },
});

function checkEndConditions() {
  if (state.mode === 'ended' || state.mode === 'title') return;
  const spireDone = state.galaxy.bodies.find((b) => b.id === 'singularity-spire')?.harvested;
  const allCharted = state.galaxy.bodies.every((b) => b.discovered);
  if (state.ship.relics >= TOTAL_RELICS || (spireDone && state.ship.relics >= 4)) {
    state.mode = 'ended';
    audio.setThrusterLevel(0);
    hud.showEndScreen('prime', state.ship, state.galaxy);
  } else if (allCharted && state.ship.relics >= 5) {
    state.mode = 'ended';
    audio.setThrusterLevel(0);
    hud.showEndScreen('cartographer', state.ship, state.galaxy);
  } else if (state.ship.day >= MAX_CYCLES || (state.ship.fuel <= 0 && Math.hypot(state.ship.vx, state.ship.vy) < 4) || state.ship.hull <= 0) {
    state.mode = 'ended';
    audio.setThrusterLevel(0);
    hud.showEndScreen('closed', state.ship, state.galaxy);
  }
}

function step(dt) {
  state.time += dt;

  if (state.mode === 'space' && !state.chartOpen && !state.refitOpen && !state.codexOpen && !state.scanner.activeDiscovery) {
    updateShip(state.ship, state.galaxy, input, dt, audio, {
      onSlingshot: (body) => {
        state.codex.slingshotCount += 1;
        spawnFloatingText(state.scanner, state.ship.x, state.ship.y - 36, `SLINGSHOT +ΔV (${body.name.split(' ')[0].toUpperCase()})`, '#7dffcb');
      },
      onSolarScoop: (amt) => {
        state.codex.solarScoopTotal += amt;
      },
    });
    updateScanner(state.scanner, state.galaxy, state.ship, state.codex, dt, audio);
    state.nearestBody = findNearestInteractable(state.ship, state.galaxy);
    const targetCamX = state.ship.x + state.ship.vx * 0.28;
    const targetCamY = state.ship.y + state.ship.vy * 0.28;
    state.camera.x += (targetCamX - state.camera.x) * Math.min(1, dt * 4.5);
    state.camera.y += (targetCamY - state.camera.y) * Math.min(1, dt * 4.5);
    checkEndConditions();
  } else if (state.mode === 'surface' && state.surface && !state.refitOpen && !state.codexOpen) {
    state.surfaceNear = updateSurface(state.surface, input, state.ship, dt, {
      onLog: (txt, tone) => recordLogEntry(state.codex, state.ship.day, txt, '', tone),
      onExtracted: (site, body) => {
        recordLogEntry(state.codex, state.ship.day, `${body.name} — Drilled ${site.name}.`, `+${site.fuel}F +${site.data}CR`, site.kind === 'fuel' ? 'fuel' : 'info');
        audio.playDiscoveryChime(false);
      },
      onRelic: (name, body) => {
        recordRelicFound(state.codex, body, name, state.ship.day);
        recordLogEntry(state.codex, state.ship.day, `${body.name} — Relic ${name} extracted!`, '+1 RELIC', 'relic');
        audio.playDiscoveryChime(true);
      },
      onEmergencyRecall: () => {
        recordLogEntry(state.codex, state.ship.day, `Rover emergency recall from ${state.surface.body.name}!`, '-12% HULL', 'warn');
        state.surface = null;
        state.mode = 'space';
      },
    }, audio);
    checkEndConditions();
  } else if (state.mode === 'title') {
    state.camera.x = 555 + Math.cos(state.time * 0.14) * 65;
    state.camera.y = 55 + Math.sin(state.time * 0.14) * 40;
  }
}

function render() {
  if (state.mode === 'surface' && state.surface) {
    renderSurfaceScene(ctx, state.surface, assets.surfaceCanvas, Boolean(state.surfaceNear?.nearLander));
  } else if (state.chartOpen) {
    const hovered = hitTestChartBody(input.mouseX, input.mouseY, state.galaxy);
    renderStarChartOverlay(ctx, state, hovered);
  } else {
    renderSpaceScene(ctx, state, assets);
  }
  renderSectorMinimap(mctx, state);
  hud.sync(state);
}

initGame(initialSeed, false);

const isStaticShot = new URLSearchParams(window.location.search).has('shot');
if (isStaticShot) {
  render();
} else {
  let prev = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    step(dt);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
