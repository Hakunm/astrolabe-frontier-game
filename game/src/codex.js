// Archival Star Codex & Expedition Logbook: world dossiers, relic resonance records & lore synthesis.

export const WORLD_LORE = {
  'haven-depot': 'Brass-ringed survey drydock anchoring the Inner Haven. Supplies hydrogen-ion fuel and modular hull refits.',
  'thalassa-prime': 'Tidal ocean world lit by sapphire coral arrays that resonate with ancient Astrolabe navigation harmonics.',
  'vespera-iv': 'Super-giant sheathed in methane-ice rings. Ideal for zero-fuel gravity slingshots and cryo-skimming.',
  'orrery-shard': 'Shattered volcanic moon retaining an intact obsidian meridian dial inside its sunlit caldera.',
  'archive-hulk': 'Broken cartography dreadnought from Fleet Zero, broadcasting fragmented Abyssal Veil star-lane vectors.',
  'solvay-glacier': 'Nitrogen-ice canyon world carved by tectonic geysers concealing a crystalline prism sextant.',
  'helios-anvil': 'Tidally stressed super-Earth laced with incandescent basalt magma fissures and high-yield isotope veins.',
  'boreal-reef': 'Bioluminescent canopy world whose subterranean mycelium amplifies long-range harmonic pulses.',
  'beacon-k9': 'Deep-belt telemetry amplifier capable of piercing the violet dust shroud of the Abyssal Veil.',
  'fuel-hulk': 'Decommissioned bulk tanker drifting along the Amber Belt outer arc—vital refuel stop before Veil jumps.',
  'nyx-monolith': 'Hexagonal obsidian world pierced by violet gravity rifts; houses the resonant Astral Choir Tablet.',
  'aetheris-ring': 'Frozen violet giant encircled by cryogenic shepherd moons rich in emergency fuel reserves.',
  'singularity-spire': 'Accretion-ringed event horizon framed by golden Astrolabe pylons guarding the Prime Astrolabe Core.',
  'echo-vault': 'Suspended megastructure observatory orbiting the Veil rim, locking onto primordial star-chart harmonics.',
};

export function createCodexState() {
  return {
    log: [
      {
        day: 1,
        text: 'Haven Dockyard — S.S.V. Astrolabe cleared for 3-zone frontier survey.',
        effect: '30 CYCLES',
        tone: 'info',
      },
    ],
    relicCatalog: [],
    slingshotCount: 0,
    solarScoopTotal: 0,
  };
}

export function recordLogEntry(codex, day, text, effect = '', tone = 'info') {
  codex.log.unshift({ day: Math.max(1, Math.floor(day)), text, effect, tone });
  if (codex.log.length > 24) codex.log.pop();
}

export function recordRelicFound(codex, body, relicName, day) {
  if (codex.relicCatalog.some((r) => r.bodyId === body.id)) return;
  codex.relicCatalog.push({
    bodyId: body.id,
    worldName: body.name,
    relicName,
    zone: body.zone,
    day: Math.max(1, Math.floor(day)),
  });
}

export function buildCodexSummary(galaxy, ship, codex) {
  const discovered = galaxy.bodies.filter((b) => b.discovered);
  const scanned = galaxy.bodies.filter((b) => b.scanned);
  return {
    discoveredCount: discovered.length,
    totalCount: galaxy.bodies.length,
    scannedCount: scanned.length,
    relicsFound: ship.relics,
    slingshotCount: codex.slingshotCount,
    entries: discovered.map((b) => ({
      id: b.id,
      name: b.name,
      kind: b.kind,
      zone: b.zone,
      tagline: b.tagline,
      scanned: b.scanned,
      harvested: b.harvested,
      relic: b.relic,
      relicName: b.relicName ?? null,
      lore: WORLD_LORE[b.id] ?? b.tagline,
    })),
  };
}
