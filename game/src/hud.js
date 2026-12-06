// Diegetic Cockpit HUD controller: live telemetry, dual-mode Sector Radar / Surface Lidar,
// archival discovery log, non-blocking Discovery Decision card, 6-module Refit Bay & Star Codex.
import { buildCodexSummary } from './codex.js';
import { AU_SCALE, MAX_CYCLES, REFIT_UPGRADES, TOTAL_RELICS } from './config.js';
import { zoneForRadius } from './galaxy.js';
import { effectiveFuelReachPx } from './ship.js';

export function createHudController(handlers) {
  const el = {
    modeBadge: document.getElementById('hud-mode-badge'),
    hudRadar: document.getElementById('hud-radar'),
    radarTitle: document.getElementById('radar-title'),
    lblPrimary: document.getElementById('lbl-primary'),
    barFuel: document.getElementById('bar-fuel'),
    valFuel: document.getElementById('val-fuel'),
    lblSecondary: document.getElementById('lbl-secondary'),
    barHull: document.getElementById('bar-hull'),
    valHull: document.getElementById('val-hull'),
    valDay: document.getElementById('val-day'),
    valData: document.getElementById('val-data'),
    valRelics: document.getElementById('val-relics'),
    valZone: document.getElementById('val-zone'),
    flightAlert: document.getElementById('flight-alert'),
    valCoords: document.getElementById('val-coords'),
    valRange: document.getElementById('val-range'),
    valNearest: document.getElementById('val-nearest'),
    valCharted: document.getElementById('val-charted'),
    logEntries: document.getElementById('log-entries'),
    contextCallout: document.getElementById('context-callout'),
    lblInteract: document.getElementById('lbl-interact'),
    discModal: document.getElementById('discovery-modal'),
    discKicker: document.getElementById('disc-kicker'),
    discTitle: document.getElementById('disc-title'),
    discBody: document.getElementById('disc-body'),
    discRewards: document.getElementById('disc-rewards'),
    discChoices: document.getElementById('disc-choices'),
    refitModal: document.getElementById('refit-modal'),
    refitCredits: document.getElementById('refit-credits'),
    refitGrid: document.getElementById('refit-grid'),
    codexModal: document.getElementById('codex-modal'),
    codexSummary: document.getElementById('codex-summary'),
    codexGrid: document.getElementById('codex-grid'),
    codexFootnote: document.getElementById('codex-footnote'),
    titleOverlay: document.getElementById('title-overlay'),
    endOverlay: document.getElementById('end-overlay'),
    endKicker: document.getElementById('end-kicker'),
    endTitle: document.getElementById('end-title'),
    endSummary: document.getElementById('end-summary'),
    endStats: document.getElementById('end-stats'),
    btnScan: document.getElementById('btn-scan'),
    btnInteract: document.getElementById('btn-interact'),
    btnChart: document.getElementById('btn-chart'),
    btnRefit: document.getElementById('btn-refit'),
    btnCodex: document.getElementById('btn-codex'),
    btnMute: document.getElementById('btn-mute'),
    btnCloseRefit: document.getElementById('btn-close-refit'),
    btnCloseCodex: document.getElementById('btn-close-codex'),
    btnLaunch: document.getElementById('btn-launch'),
    btnRestart: document.getElementById('btn-restart'),
  };

  el.btnScan.addEventListener('click', () => handlers.onScan());
  el.btnInteract.addEventListener('click', () => handlers.onInteract());
  el.btnChart.addEventListener('click', () => handlers.onToggleChart());
  el.btnRefit.addEventListener('click', () => handlers.onToggleRefit());
  el.btnCodex.addEventListener('click', () => handlers.onToggleCodex());
  el.btnMute.addEventListener('click', () => {
    const muted = handlers.onToggleMute();
    el.btnMute.textContent = muted ? 'MUTE' : 'SFX';
  });
  el.btnCloseRefit.addEventListener('click', () => handlers.onToggleRefit(false));
  el.btnCloseCodex.addEventListener('click', () => handlers.onToggleCodex(false));
  el.btnLaunch.addEventListener('click', () => handlers.onLaunch());
  el.btnRestart.addEventListener('click', () => handlers.onRestart());

  let lastLogSig = '';
  let lastDiscId = null;
  let lastRefitOpen = false;
  let lastRefitData = -1;
  let lastCodexSig = '';

  function renderDiscoveryModal(active) {
    if (!active) {
      el.discModal.classList.add('hidden');
      lastDiscId = null;
      return;
    }
    const key = active.body.id;
    if (lastDiscId === key) return;
    lastDiscId = key;
    el.discKicker.textContent = active.spec.kicker;
    el.discTitle.textContent = active.spec.title;
    el.discBody.textContent = active.spec.body;

    el.discRewards.innerHTML = '';
    const pill1 = document.createElement('span');
    pill1.className = 'reward-pill';
    pill1.textContent = `SITE: ${active.body.name.toUpperCase()}`;
    const pill2 = document.createElement('span');
    pill2.className = 'reward-pill amber';
    pill2.textContent = 'CHOICE RESHAPES NEXT ROUTE';
    el.discRewards.append(pill1, pill2);

    el.discChoices.innerHTML = '';
    active.spec.choices.forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-btn';
      btn.innerHTML = `<span class="choice-title">${ch.label}</span><span class="choice-desc">${ch.desc}</span>`;
      btn.addEventListener('click', () => handlers.onChooseDiscovery(idx));
      el.discChoices.appendChild(btn);
    });
    el.discModal.classList.remove('hidden');
  }

  function renderRefitModal(open, ship) {
    if (!open) {
      el.refitModal.classList.add('hidden');
      lastRefitOpen = false;
      return;
    }
    if (lastRefitOpen && lastRefitData === ship.data) return;
    lastRefitOpen = true;
    lastRefitData = ship.data;
    el.refitCredits.textContent = `${ship.data.toLocaleString('en-US')} CR`;
    el.refitGrid.innerHTML = '';
    for (const u of REFIT_UPGRADES) {
      const owned = ship.upgrades[u.id];
      const canBuy = !owned && ship.data >= u.cost;
      const card = document.createElement('div');
      card.className = `refit-item${owned ? ' owned' : ''}`;
      card.innerHTML = `
        <div class="refit-head"><span>${u.name}</span><span class="${owned ? 'emerald' : 'cyan'}">${owned ? 'INSTALLED' : `${u.cost} CR`}</span></div>
        <div class="refit-desc">${u.effect}</div>
      `;
      if (!owned) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `cmd-btn ${canBuy ? 'amber-btn' : ''}`;
        b.disabled = !canBuy;
        b.textContent = canBuy ? `INSTALL (${u.shortTag})` : `NEED ${u.cost} CR`;
        b.addEventListener('click', () => handlers.onBuyUpgrade(u.id));
        card.appendChild(b);
      }
      el.refitGrid.appendChild(card);
    }
    el.refitModal.classList.remove('hidden');
  }

  function renderCodexModal(open, galaxy, ship, codex) {
    if (!open) {
      el.codexModal.classList.add('hidden');
      lastCodexSig = '';
      return;
    }
    const summary = buildCodexSummary(galaxy, ship, codex);
    const sig = `${summary.discoveredCount}:${summary.scannedCount}:${summary.relicsFound}:${codex.slingshotCount}`;
    if (sig === lastCodexSig) return;
    lastCodexSig = sig;

    el.codexSummary.textContent = `${summary.discoveredCount}/${summary.totalCount} CHARTED · ${summary.relicsFound}/${TOTAL_RELICS} RELICS`;
    el.codexFootnote.textContent = `Gravity Slingshots: ${summary.slingshotCount} · Scanned Worlds: ${summary.scannedCount}/${summary.totalCount}`;
    el.codexGrid.innerHTML = '';
    for (const entry of summary.entries) {
      const card = document.createElement('div');
      card.className = `codex-card${entry.relic ? ' relic-card' : ''}`;
      const badge = entry.harvested
        ? '<span class="emerald">SECURED</span>'
        : entry.relic
          ? '<span class="violet">RELIC</span>'
          : entry.scanned
            ? '<span class="cyan">SCANNED</span>'
            : '<span class="amber">SIGNAL</span>';
      card.innerHTML = `
        <div class="codex-head"><span>${entry.name}</span>${badge}</div>
        <div class="codex-lore">${entry.lore}</div>
      `;
      el.codexGrid.appendChild(card);
    }
    el.codexModal.classList.remove('hidden');
  }

  function sync(state) {
    const { ship, galaxy, scanner, codex, mode, surface, nearestBody, surfaceNear, refitOpen, chartOpen, codexOpen } = state;

    el.titleOverlay.classList.toggle('hidden', mode !== 'title');
    el.endOverlay.classList.toggle('hidden', mode !== 'ended');
    el.hudRadar.classList.toggle('hidden', Boolean(chartOpen));

    const inRover = mode === 'surface' && surface;
    el.modeBadge.textContent = inRover ? 'SURFACE ROVER' : chartOpen ? 'STAR CHART' : 'ORBITAL FLIGHT';
    el.modeBadge.classList.toggle('rover-mode', Boolean(inRover));

    const fuelPct = inRover
      ? Math.round((surface.rover.battery / surface.rover.maxBattery) * 100)
      : Math.round((ship.fuel / ship.maxFuel) * 100);
    el.lblPrimary.textContent = inRover ? 'BATT' : 'FUEL';
    el.barFuel.style.width = `${Math.max(0, Math.min(100, fuelPct))}%`;
    el.barFuel.classList.toggle('danger', fuelPct < 24);
    el.valFuel.textContent = inRover ? `${fuelPct}%` : `${Math.round(ship.fuel)}/${ship.maxFuel}`;

    const hullPct = inRover
      ? Math.round((surface.rover.shield / surface.rover.maxShield) * 100)
      : Math.round((ship.hull / ship.maxHull) * 100);
    el.lblSecondary.textContent = inRover ? 'SHIELD' : 'HULL';
    el.barHull.style.width = `${Math.max(0, Math.min(100, hullPct))}%`;
    el.barHull.classList.toggle('danger', hullPct < 30);
    el.valHull.textContent = `${hullPct}%`;

    el.valDay.textContent = `DAY ${Math.floor(ship.day)} / ${MAX_CYCLES}`;
    el.valData.textContent = `${ship.data.toLocaleString('en-US')} CR`;
    el.valRelics.textContent = `${ship.relics} / ${TOTAL_RELICS}`;

    const zone = zoneForRadius(Math.hypot(ship.x, ship.y));
    el.valZone.textContent = zone.name;
    el.valZone.style.color = zone.color;

    // Live flight state alert pill (Slingshot / Solar Scoop / Ion Storm)
    if (!inRover && ship.solarScooping) {
      el.flightAlert.textContent = '☀ CORONA SCOOP ACTIVE · REFUELING';
      el.flightAlert.className = 'flight-alert amber-alert';
    } else if (!inRover && ship.inStorm) {
      el.flightAlert.textContent = '⚡ ION STORM EDDY · HULL SHEAR';
      el.flightAlert.className = 'flight-alert warn';
    } else if (!inRover && ship.slingshotTimer > 0) {
      el.flightAlert.textContent = `✦ GRAV SLINGSHOT · ${ship.slingshotBodyName.toUpperCase()}`;
      el.flightAlert.className = 'flight-alert';
    } else {
      el.flightAlert.className = 'flight-alert hidden';
    }

    // Dynamic Sector Radar vs Surface Lidar labels
    if (inRover) {
      const doneCount = surface.sites.filter((s) => s.extracted).length;
      el.radarTitle.textContent = 'SURFACE LIDAR';
      el.valCoords.textContent = `${Math.round(surface.rover.x)} · ${Math.round(surface.rover.y)} M`;
      el.valRange.textContent = `SITES ${doneCount}/${surface.sites.length}`;
      el.valNearest.textContent = surface.body.name.split(' ')[0].toUpperCase();
    } else {
      el.radarTitle.textContent = 'SECTOR RADAR';
      el.valCoords.textContent = `${(ship.x / AU_SCALE).toFixed(1)} · ${(ship.y / AU_SCALE).toFixed(1)} AU`;
      el.valRange.textContent = `REACH ${(effectiveFuelReachPx(ship) / AU_SCALE).toFixed(1)} AU`;
      el.valNearest.textContent = nearestBody ? `NEAR: ${nearestBody.name.split(' ')[0].toUpperCase()}` : 'DEEP SPACE';
    }

    const charted = galaxy.bodies.filter((b) => b.discovered).length;
    el.valCharted.textContent = `${charted} / ${galaxy.bodies.length} SITES`;

    // Contextual callout & button label
    if (inRover) {
      if (surfaceNear?.nearSite) {
        el.lblInteract.textContent = 'DRILL SITE';
        el.contextCallout.textContent = `HOLD [E] TO EXTRACT ${surfaceNear.nearSite.name.toUpperCase()}`;
        el.contextCallout.classList.remove('hidden');
      } else if (surfaceNear?.nearLander) {
        el.lblInteract.textContent = 'LIFT OFF';
        el.contextCallout.textContent = 'PRESS [E] AT LANDER TO RETURN TO ORBIT';
        el.contextCallout.classList.remove('hidden');
      } else {
        el.lblInteract.textContent = 'DRILL / LIFT';
        el.contextCallout.textContent = 'DRIVE TO SITES · [SPACE] SEISMIC PING';
        el.contextCallout.classList.remove('hidden');
      }
    } else if (nearestBody) {
      if (nearestBody.kind === 'depot') {
        el.lblInteract.textContent = 'DOCK & REFUEL';
        el.contextCallout.textContent = `ORBITING ${nearestBody.name.toUpperCase()} — PRESS [E] TO REFUEL & REFIT`;
      } else if (nearestBody.landable) {
        el.lblInteract.textContent = 'LAND ROVER';
        el.contextCallout.textContent = `IN ORBIT ABOVE ${nearestBody.name.toUpperCase()} — PRESS [E] TO DEPLOY ROVER`;
      } else if (nearestBody.kind === 'spire' && !nearestBody.harvested) {
        el.lblInteract.textContent = 'CLAIM CORE';
        el.contextCallout.textContent = `AT SINGULARITY SPIRE — PRESS [E] TO CLAIM PRIME ASTROLABE CORE`;
      } else if (!nearestBody.harvested && nearestBody.fuelYield > 0) {
        el.lblInteract.textContent = 'SCOOP FUEL';
        el.contextCallout.textContent = `AT ${nearestBody.name.toUpperCase()} — PRESS [E] TO HARVEST +${nearestBody.fuelYield} FUEL`;
      } else {
        el.lblInteract.textContent = 'INTERACT';
        el.contextCallout.textContent = `PASSING ${nearestBody.name.toUpperCase()} · [SPACE] PULSE SCAN`;
      }
      el.contextCallout.classList.remove('hidden');
    } else {
      el.lblInteract.textContent = 'LAND / DOCK';
      el.contextCallout.classList.add('hidden');
    }

    // Archival Discovery Log (3 crisp legible entries!)
    const visible = codex.log.slice(0, 3);
    const sig = visible.map((x) => `${x.day}:${x.text}:${x.effect}`).join('|');
    if (sig !== lastLogSig) {
      lastLogSig = sig;
      el.logEntries.innerHTML = '';
      for (const item of visible) {
        const li = document.createElement('li');
        li.className = `log-item ${item.tone}`;
        li.innerHTML = `<span class="log-day">[DAY ${item.day}]</span>${item.text}${item.effect ? `<span class="log-effect">${item.effect}</span>` : ''}`;
        el.logEntries.appendChild(li);
      }
    }

    renderDiscoveryModal(scanner.activeDiscovery);
    renderRefitModal(refitOpen && !scanner.activeDiscovery, ship);
    renderCodexModal(codexOpen && !scanner.activeDiscovery && !refitOpen, galaxy, ship, codex);
  }

  function showEndScreen(endingKind, ship, galaxy) {
    const charted = galaxy.bodies.filter((b) => b.discovered).length;
    const victory = endingKind === 'prime' || endingKind === 'cartographer';
    el.endKicker.textContent = victory ? 'DEEP FRONTIER CONQUERED' : 'EXPEDITION LOG CLOSED';
    el.endTitle.textContent = endingKind === 'prime'
      ? 'PRIME ASTROLABE RESTORED'
      : endingKind === 'cartographer'
        ? 'GRAND FRONTIER CARTOGRAPHER'
        : ship.fuel <= 0
          ? 'FUEL RESERVES DEPLETED'
          : ship.hull <= 0
            ? 'HULL BREACH IN DEEP SPACE'
            : 'SOLAR CYCLE 30 CLOSED';
    el.endSummary.textContent = victory
      ? `You recovered ${ship.relics} Astrolabe Relics and charted ${charted}/${galaxy.bodies.length} frontier worlds in ${Math.floor(ship.day)} Solar Cycles, illuminating the Abyssal Veil for humanity.`
      : `S.S.V. Astrolabe transmitted ${ship.data.toLocaleString('en-US')} CR of survey telemetry and ${ship.relics} recovered relics from ${charted} frontier sites before mission closure.`;
    el.endStats.innerHTML = `
      <div class="end-stat-box"><span class="k">RELICS</span><span class="v">${ship.relics}/${TOTAL_RELICS}</span></div>
      <div class="end-stat-box"><span class="k">DATA CREDITS</span><span class="v">${ship.data.toLocaleString('en-US')}</span></div>
      <div class="end-stat-box"><span class="k">SITES CHARTED</span><span class="v">${charted}/${galaxy.bodies.length}</span></div>
      <div class="end-stat-box"><span class="k">CYCLES USED</span><span class="v">${Math.floor(ship.day)}/${MAX_CYCLES}</span></div>
    `;
    el.endOverlay.classList.remove('hidden');
  }

  return { sync, showEndScreen };
}
