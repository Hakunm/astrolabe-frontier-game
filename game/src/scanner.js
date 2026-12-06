// Orbital pulse-scan wave propagation, anomaly echo pings, branching discovery choices & expedition logbook.
import { SHIP_DEFAULTS } from './config.js';
import { dist } from './prng.js';
import { effectiveScanRange } from './ship.js';

export function createScannerState() {
  return {
    waves: [],
    echoes: [],
    floatingTexts: [],
    log: [
      {
        day: 1,
        text: 'Haven Dockyard — S.S.V. Astrolabe cleared for deep-frontier cartography.',
        effect: '30 CYCLES',
        tone: 'info',
      },
    ],
    activeDiscovery: null,
  };
}

export function addLogEntry(scanner, day, text, effect = '', tone = 'info') {
  scanner.log.unshift({ day: Math.floor(day), text, effect, tone });
  if (scanner.log.length > 18) scanner.log.pop();
}

export function spawnFloatingText(scanner, x, y, text, color = '#45eedd') {
  scanner.floatingTexts.push({ x, y, text, color, life: 2.2, maxLife: 2.2 });
}

export function firePulseScan(ship, scanner, audio) {
  if (ship.scanCooldown > 0 || ship.fuel < SHIP_DEFAULTS.scanFuelCost) return false;
  ship.fuel = Math.max(0, ship.fuel - SHIP_DEFAULTS.scanFuelCost);
  ship.scanCooldown = SHIP_DEFAULTS.scanCooldown;
  const maxR = effectiveScanRange(ship);
  scanner.waves.push({
    x: ship.x,
    y: ship.y,
    r: 18,
    maxR,
    alpha: 1,
    hitIds: new Set(),
  });
  audio?.playScanPing(false);
  return true;
}

export function updateScanner(scanner, galaxy, ship, dt, audio) {
  for (let i = scanner.waves.length - 1; i >= 0; i--) {
    const w = scanner.waves[i];
    w.r += 540 * dt;
    w.alpha = Math.max(0, 1 - w.r / w.maxR);

    for (const b of galaxy.bodies) {
      if (w.hitIds.has(b.id)) continue;
      const d = dist(w.x, w.y, b.x, b.y);
      if (d <= w.r + b.radius) {
        w.hitIds.add(b.id);
        const newlyDiscovered = !b.discovered;
        b.discovered = true;
        scanner.echoes.push({
          x: b.x,
          y: b.y,
          r: b.radius + 10,
          maxR: b.radius + 115,
          alpha: 1,
          color: b.relic ? '#d18bff' : b.kind === 'depot' ? '#f2bc5e' : '#45eedd',
        });

        if (!b.scanned && b.kind !== 'depot') {
          b.scanned = true;
          const scanBonusCr = Math.round(b.dataYield * 0.5);
          ship.data += scanBonusCr;
          audio?.playDiscoveryChime(Boolean(b.relic));
          spawnFloatingText(scanner, b.x, b.y - b.radius - 16, `SCANNED +${scanBonusCr} CR`, '#45eedd');

          if (b.discoveryChoice && !scanner.activeDiscovery) {
            scanner.activeDiscovery = { body: b, spec: b.discoveryChoice };
          } else {
            addLogEntry(
              scanner,
              ship.day,
              `${b.name} — Orbital spectrum logged (${b.tagline}).`,
              `+${scanBonusCr} CR`,
              b.relic ? 'relic' : 'info',
            );
          }
        } else if (newlyDiscovered) {
          addLogEntry(scanner, ship.day, `Signal echo detected: ${b.name} added to Star Chart.`, 'CHARTED', 'info');
          audio?.playDiscoveryChime(false);
        }
      }
    }

    if (w.r >= w.maxR) scanner.waves.splice(i, 1);
  }

  for (let i = scanner.echoes.length - 1; i >= 0; i--) {
    const e = scanner.echoes[i];
    e.r += 140 * dt;
    e.alpha = Math.max(0, 1 - e.r / e.maxR);
    if (e.r >= e.maxR) scanner.echoes.splice(i, 1);
  }

  for (let i = scanner.floatingTexts.length - 1; i >= 0; i--) {
    const ft = scanner.floatingTexts[i];
    ft.y -= 26 * dt;
    ft.life -= dt;
    if (ft.life <= 0) scanner.floatingTexts.splice(i, 1);
  }
}

export function resolveDiscoveryChoice(choiceIndex, scanner, galaxy, ship, audio) {
  const active = scanner.activeDiscovery;
  if (!active) return null;
  const choice = active.spec.choices[choiceIndex];
  if (!choice) return null;
  const ef = choice.effect;

  if (ef.fuel) ship.fuel = Math.min(ship.maxFuel, ship.fuel + ef.fuel);
  if (ef.hull) ship.hull = Math.min(ship.maxHull, ship.hull + ef.hull);
  if (ef.data) ship.data += ef.data;
  if (ef.scanBonus) ship.scanBonus += ef.scanBonus;
  if (ef.effBonus) ship.efficiencyBonus = Math.min(0.65, ship.efficiencyBonus + ef.effBonus);
  if (ef.speedBonus) ship.speedBonus += ef.speedBonus;

  for (const rid of [ef.revealId, ef.revealId2]) {
    if (!rid) continue;
    const target = galaxy.bodies.find((b) => b.id === rid);
    if (target) target.discovered = true;
  }

  addLogEntry(
    scanner,
    ship.day,
    `${active.body.name} — ${active.spec.title}`,
    choice.logTag,
    ef.fuel ? 'fuel' : 'relic',
  );
  spawnFloatingText(scanner, ship.x, ship.y - 34, choice.logTag, '#f2bc5e');
  audio?.playDiscoveryChime(true);
  scanner.activeDiscovery = null;
  return choice;
}
