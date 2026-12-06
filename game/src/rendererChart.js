// Dual-Mode Tactical Minimap (Sector Radar in space / Surface Lidar on planets)
// & Ornate Brass Astrolabe Star Chart with multi-hop Fuel/Day route planner & stranding telemetry.
import { MAX_CYCLES, REFIT_UPGRADES, TOTAL_RELICS, VIEW_HEIGHT, VIEW_WIDTH, ZONES } from './config.js';
import { estimateLegCost } from './galaxy.js';
import { effectiveFuelReachPx } from './ship.js';

export function renderSectorMinimap(mctx, state) {
  const w = mctx.canvas.width;
  const h = mctx.canvas.height;

  // When deployed on a planetary surface, render a genuine SURFACE LIDAR tactical map!
  if (state.mode === 'surface' && state.surface) {
    const { rover, lander, craters, hazards, sites, biome } = state.surface;
    const sx = w / VIEW_WIDTH;
    const sy = h / VIEW_HEIGHT;

    mctx.clearRect(0, 0, w, h);
    mctx.fillStyle = 'rgba(6, 12, 22, 0.95)';
    mctx.fillRect(0, 0, w, h);

    // Subtle topo gridlines
    mctx.strokeStyle = 'rgba(69, 238, 221, 0.10)';
    mctx.lineWidth = 1;
    for (let x = 26; x < w; x += 26) {
      mctx.beginPath(); mctx.moveTo(x, 0); mctx.lineTo(x, h); mctx.stroke();
    }
    for (let y = 26; y < h; y += 26) {
      mctx.beginPath(); mctx.moveTo(0, y); mctx.lineTo(w, y); mctx.stroke();
    }

    // Crater lidar rings
    mctx.strokeStyle = `${biome.accent}28`;
    for (const cr of craters) {
      mctx.beginPath();
      mctx.arc(cr.x * sx, cr.y * sy, cr.r * sx, 0, Math.PI * 2);
      mctx.stroke();
    }

    // Hazard heat blips
    for (const hz of hazards) {
      mctx.fillStyle = `${biome.hazardColor}55`;
      mctx.beginPath();
      mctx.arc(hz.x * sx, hz.y * sy, Math.max(3, hz.r * sx), 0, Math.PI * 2);
      mctx.fill();
    }

    // Rover track trace
    if (rover.tracks.length > 1) {
      mctx.strokeStyle = 'rgba(242, 188, 94, 0.45)';
      mctx.lineWidth = 1.2;
      mctx.beginPath();
      rover.tracks.forEach((tr, i) => {
        if (i === 0) mctx.moveTo(tr.x * sx, tr.y * sy);
        else mctx.lineTo(tr.x * sx, tr.y * sy);
      });
      mctx.stroke();
    }

    // Lander beacon
    mctx.fillStyle = '#45eedd';
    mctx.strokeStyle = '#f2bc5e';
    mctx.lineWidth = 1.4;
    mctx.beginPath();
    mctx.arc(lander.x * sx, lander.y * sy, 4.2, 0, Math.PI * 2);
    mctx.fill();
    mctx.stroke();

    // Sites (relics, fuel veins, outcrops)
    for (const s of sites) {
      if (!s.revealed && !s.extracted) continue;
      mctx.fillStyle = s.extracted ? '#586c88' : s.kind === 'relic' ? '#d89cff' : s.kind === 'fuel' ? '#f2bc5e' : '#45eedd';
      mctx.beginPath();
      mctx.arc(s.x * sx, s.y * sy, s.kind === 'relic' ? 4 : 3, 0, Math.PI * 2);
      mctx.fill();
    }

    // Rover position + headlamp lidar cone
    const rx = rover.x * sx;
    const ry = rover.y * sy;
    mctx.save();
    mctx.translate(rx, ry);
    mctx.rotate(rover.angle);
    mctx.fillStyle = 'rgba(69, 238, 221, 0.24)';
    mctx.beginPath();
    mctx.moveTo(0, 0);
    mctx.arc(0, 0, 24, -0.45, 0.45);
    mctx.closePath();
    mctx.fill();
    mctx.fillStyle = '#ffffff';
    mctx.beginPath();
    mctx.moveTo(5, 0);
    mctx.lineTo(-3.5, -3);
    mctx.lineTo(-3.5, 3);
    mctx.closePath();
    mctx.fill();
    mctx.restore();
    return;
  }

  // Orbital Sector Radar
  const cx = w / 2;
  const cy = h / 2;
  const scale = 0.0172;

  mctx.clearRect(0, 0, w, h);
  mctx.fillStyle = 'rgba(4, 9, 20, 0.95)';
  mctx.fillRect(0, 0, w, h);

  // Concentric zone rings
  for (const z of ZONES) {
    mctx.strokeStyle = `${z.color}38`;
    mctx.lineWidth = 1;
    mctx.beginPath();
    mctx.arc(cx, cy, z.maxR * scale, 0, Math.PI * 2);
    mctx.stroke();
  }

  // Ion storms
  for (const st of state.galaxy.storms ?? []) {
    mctx.fillStyle = `${st.color}28`;
    mctx.beginPath();
    mctx.arc(cx + st.x * scale, cy + st.y * scale, st.radius * scale, 0, Math.PI * 2);
    mctx.fill();
  }

  // Fuel-reach horizon
  const reachR = effectiveFuelReachPx(state.ship) * scale;
  const sx = cx + state.ship.x * scale;
  const sy = cy + state.ship.y * scale;
  mctx.strokeStyle = 'rgba(69, 238, 221, 0.48)';
  mctx.lineWidth = 1;
  mctx.setLineDash([3, 3]);
  mctx.beginPath();
  mctx.arc(sx, sy, Math.min(reachR, 140), 0, Math.PI * 2);
  mctx.stroke();
  mctx.setLineDash([]);

  // Plotted route line
  if (state.galaxy.selectedRoute.length > 0) {
    mctx.strokeStyle = '#f2bc5e';
    mctx.lineWidth = 1.4;
    mctx.beginPath();
    mctx.moveTo(sx, sy);
    for (const id of state.galaxy.selectedRoute) {
      const b = state.galaxy.bodies.find((x) => x.id === id);
      if (b) mctx.lineTo(cx + b.x * scale, cy + b.y * scale);
    }
    mctx.stroke();
  }

  // Binary star
  mctx.fillStyle = '#ffe08a';
  mctx.beginPath();
  mctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
  mctx.fill();

  for (const b of state.galaxy.bodies) {
    if (!b.discovered) continue;
    const bx = cx + b.x * scale;
    const by = cy + b.y * scale;
    mctx.fillStyle = b.kind === 'depot'
      ? '#f2bc5e'
      : b.relic && !b.harvested
        ? '#d89cff'
        : b.scanned ? '#5ee39a' : '#45eedd';
    mctx.beginPath();
    mctx.arc(bx, by, b.kind === 'gasGiant' || b.kind === 'spire' ? 3.2 : 2.4, 0, Math.PI * 2);
    mctx.fill();
  }

  // Ship directional marker
  mctx.save();
  mctx.translate(sx, sy);
  mctx.rotate(state.ship.angle);
  mctx.fillStyle = '#ffffff';
  mctx.beginPath();
  mctx.moveTo(5.2, 0);
  mctx.lineTo(-3.5, -3);
  mctx.lineTo(-3.5, 3);
  mctx.closePath();
  mctx.fill();
  mctx.restore();
}

export function chartLayout() {
  // Centered cleanly with breathing room below top banner & beside right-side Strategy card!
  return { cx: VIEW_WIDTH * 0.455, cy: VIEW_HEIGHT * 0.535, scale: 0.0625 };
}

export function hitTestChartBody(mx, my, galaxy) {
  const { cx, cy, scale } = chartLayout();
  for (const b of galaxy.bodies) {
    if (!b.discovered) continue;
    const bx = cx + b.x * scale;
    const by = cy + b.y * scale;
    if (Math.hypot(mx - bx, my - by) <= 22) return b;
  }
  return null;
}

export function renderStarChartOverlay(ctx, state, hoveredBody = null) {
  const { ship, galaxy, time } = state;
  const { cx, cy, scale } = chartLayout();

  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 20, 0.96)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Layered celestial astrolabe glow backdrop
  const radial = ctx.createRadialGradient(cx, cy, 18, cx, cy, 450);
  radial.addColorStop(0, 'rgba(245, 188, 92, 0.18)');
  radial.addColorStop(0.38, 'rgba(69, 238, 221, 0.08)');
  radial.addColorStop(0.75, 'rgba(148, 74, 225, 0.15)');
  radial.addColorStop(1, 'rgba(4, 8, 20, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Ornate outer engraved brass astrolabe compass bezel with 10-degree ticks!
  const outerR = 4700 * scale + 18;
  ctx.strokeStyle = 'rgba(242, 188, 94, 0.34)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.stroke();

  for (let deg = 0; deg < 360; deg += 10) {
    const a = (deg * Math.PI) / 180;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? 'rgba(242, 188, 94, 0.42)' : 'rgba(242, 188, 94, 0.16)';
    ctx.lineWidth = major ? 1.4 : 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (outerR - (major ? 10 : 5)), cy + Math.sin(a) * (outerR - (major ? 10 : 5)));
    ctx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
    ctx.stroke();

    if (deg % 90 === 0) {
      ctx.font = '700 9.5px "Cascadia Code", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(242, 188, 94, 0.56)';
      ctx.fillText(`${deg}°`, cx + Math.cos(a) * (outerR + 14), cy + Math.sin(a) * (outerR + 14) + 3);
    }
  }

  // Radial astrolabe meridian spokes
  ctx.strokeStyle = 'rgba(242, 188, 94, 0.11)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32);
    ctx.lineTo(cx + Math.cos(a) * (outerR - 6), cy + Math.sin(a) * (outerR - 6));
    ctx.stroke();
  }

  // Ion Storm Hazard Zones on Star Chart
  for (const st of galaxy.storms ?? []) {
    const stx = cx + st.x * scale;
    const sty = cy + st.y * scale;
    const str = st.radius * scale;
    const g = ctx.createRadialGradient(stx, sty, 2, stx, sty, str);
    g.addColorStop(0, `${st.color}48`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(stx, sty, str, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `${st.color}66`;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(stx, sty, str, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '700 8.5px "Cascadia Code", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = `${st.color}cc`;
    ctx.fillText('ION STORM', stx, sty + 3);
  }

  // Concentric Frontier Zone Rings with clean labels
  for (const z of ZONES) {
    const r = z.maxR * scale;
    ctx.strokeStyle = `${z.color}6c`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '800 10.5px "Cascadia Code", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = z.color;
    ctx.fillText(`${z.name} (${z.rewardMult.toFixed(1)}× DATA)`, cx, cy - r + 14);
  }

  // Ship Current Fuel-Reach Horizon Circle
  const sx = cx + ship.x * scale;
  const sy = cy + ship.y * scale;
  const reachR = effectiveFuelReachPx(ship) * scale;
  ctx.fillStyle = 'rgba(69, 238, 221, 0.06)';
  ctx.strokeStyle = 'rgba(69, 238, 221, 0.82)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(sx, sy, Math.min(reachR, 390), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);

  // Multi-Hop Plotted Route Lines + non-overlapping leg pills
  let prevX = ship.x;
  let prevY = ship.y;
  let totalFuel = 0;
  let totalDays = 0;
  let projectedData = 0;
  let strandLeg = 0;
  const legBadges = [];
  const routeIds = galaxy.selectedRoute.length > 0
    ? galaxy.selectedRoute
    : galaxy.bodies.filter((b) => b.discovered && b.relic && !b.harvested).slice(0, 3).map((b) => b.id);

  routeIds.forEach((id, idx) => {
    const b = galaxy.bodies.find((x) => x.id === id);
    if (!b) return;
    const leg = estimateLegCost(prevX, prevY, b.x, b.y, ship);
    totalFuel += leg.fuelCost;
    totalDays += leg.dayCost;
    if (!b.harvested) projectedData += b.dataYield;
    const canAfford = totalFuel <= ship.fuel;
    if (!canAfford && strandLeg === 0) strandLeg = idx + 1;

    const x0 = cx + prevX * scale;
    const y0 = cy + prevY * scale;
    const x1 = cx + b.x * scale;
    const y1 = cy + b.y * scale;

    ctx.strokeStyle = canAfford ? '#f2bc5e' : '#ff6464';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Smart non-overlapping badge offset perpendicular to each leg
    const midX = (x0 + x1) / 2;
    const midY = (y0 + y1) / 2;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const segLen = Math.hypot(dx, dy) || 1;
    let nx = -dy / segLen;
    let ny = dx / segLen;
    if (idx === 0 && ny > 0) { nx = -nx; ny = -ny; }
    else if (idx === 1 && nx > 0) { nx = -nx; ny = -ny; }
    else if (idx >= 2 && nx < 0) { nx = -nx; ny = -ny; }
    const distOff = idx === 0 ? 22 : idx === 1 ? 38 : 56;
    legBadges.push({
      mx: midX + nx * distOff + (idx === 0 ? 12 : idx === 1 ? 10 : 0),
      my: midY + ny * distOff + (idx === 1 ? 14 : 0),
      txt: `LEG ${idx + 1}: -${leg.fuelCost}F · ${leg.dayCost}d`,
      canAfford,
    });

    prevX = b.x;
    prevY = b.y;
  });

  // Central Aurelia Binary Star
  const sg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 24);
  sg.addColorStop(0, '#fff9de');
  sg.addColorStop(0.45, '#f2bc5e');
  sg.addColorStop(1, 'rgba(242,188,94,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fill();

  // Hand-tuned label offsets so ZERO node labels ever collide with neighbors or leg badges!
  const labelOffsets = {
    'haven-depot': [-14, -18],
    'thalassa-prime': [-58, -3],
    'vespera-iv': [14, 24],
    'orrery-shard': [0, 21],
    'beacon-k9': [12, 22],
    'aetheris-ring': [-38, 26],
    'singularity-spire': [28, -18],
    'nyx-monolith': [0, -18],
    'solvay-glacier': [0, -18],
    'helios-anvil': [0, 22],
    'fuel-hulk': [0, 20],
  };

  for (const b of galaxy.bodies) {
    const bx = cx + b.x * scale;
    const by = cy + b.y * scale;
    if (!b.discovered) {
      ctx.strokeStyle = 'rgba(147, 166, 200, 0.34)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '700 9px "Cascadia Code", monospace';
      ctx.fillStyle = 'rgba(147, 166, 200, 0.48)';
      ctx.textAlign = 'center';
      ctx.fillText('?', bx, by + 3);
      continue;
    }

    const col = b.kind === 'depot'
      ? '#f2bc5e'
      : b.relic && !b.harvested
        ? '#d89cff'
        : b.scanned ? '#5ee39a' : '#45eedd';
    const r = b.kind === 'gasGiant' || b.kind === 'spire' ? 10 : b.kind === 'planet' ? 7.8 : 5.8;

    // Stylized mini-glyphs (rings on gas giants, octagon on depots, pulsing relic halo!)
    if (b.kind === 'gasGiant') {
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(b.ringTilt ?? -0.3);
      ctx.scale(1, 0.35);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (b.relic && !b.harvested) {
      ctx.strokeStyle = `rgba(216, 156, 255, ${0.46 + 0.4 * Math.sin(time * 4)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(bx, by, r + 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = col;
    ctx.beginPath();
    if (b.kind === 'depot') {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        if (i === 0) ctx.moveTo(bx + Math.cos(a) * (r + 2), by + Math.sin(a) * (r + 2));
        else ctx.lineTo(bx + Math.cos(a) * (r + 2), by + Math.sin(a) * (r + 2));
      }
      ctx.closePath();
    } else {
      ctx.arc(bx, by, r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.strokeStyle = hoveredBody && hoveredBody.id === b.id ? '#f2bc5e' : '#ffffff';
    ctx.lineWidth = hoveredBody && hoveredBody.id === b.id ? 2.4 : 1.3;
    ctx.stroke();

    if (b.id === 'archive-hulk' || b.id === 'echo-vault') continue; // keep dense cluster super crisp on macro chart
    const [ox, oy] = labelOffsets[b.id] ?? [0, -r - 9];
    ctx.font = '700 10.5px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eef4ff';
    ctx.fillText(b.name.toUpperCase(), bx + ox, by + oy);
  }

  // Draw Route Leg Pills cleanly ON TOP of map
  for (const lb of legBadges) {
    ctx.font = '700 10.5px "Cascadia Code", monospace';
    const tw = ctx.measureText(lb.txt).width + 14;
    ctx.fillStyle = 'rgba(6, 12, 26, 0.96)';
    ctx.strokeStyle = lb.canAfford ? '#f2bc5e' : '#ff6464';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(lb.mx - tw / 2, lb.my - 10, tw, 20, 4);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = lb.canAfford ? '#ffdf9e' : '#ff9898';
    ctx.fillText(lb.txt, lb.mx, lb.my + 4);
  }

  // Ship icon on Star Chart
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#45eedd';
  ctx.strokeStyle = '#050914';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-7, -7);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-7, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Top-Center Astrolabe Banner
  ctx.fillStyle = 'rgba(8, 14, 28, 0.92)';
  ctx.strokeStyle = 'rgba(242, 188, 94, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(342, 14, 594, 48, 6);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2bc5e';
  ctx.font = '800 15.5px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('ASTROLABE FRONTIER — CELESTIAL CHART & ROUTE PLANNER', 639, 34);
  ctx.fillStyle = '#9ec4eb';
  ctx.font = '600 11px "Cascadia Code", monospace';
  ctx.fillText(`CLICK ANY SITE TO PLOT ROUTE · RIGHT-CLICK CLEAR · [M] RETURN TO FLIGHT`, 639, 52);

  // Right-Side Dedicated Route Strategy & Refit/Codex Telemetry Card (ZERO overlap with chart!)
  const rx = VIEW_WIDTH - 310;
  const rw = 296;
  ctx.fillStyle = 'rgba(8, 14, 28, 0.93)';
  ctx.strokeStyle = strandLeg ? 'rgba(255, 102, 102, 0.68)' : 'rgba(69, 238, 221, 0.48)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(rx, 14, rw, 294, 6);
  ctx.fill();
  ctx.stroke();

  const lx = rx + 16;
  ctx.textAlign = 'left';
  ctx.font = '800 12px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillStyle = '#f2bc5e';
  ctx.fillText('ROUTE TELEMETRY & RISK BRIEF', lx, 36);

  ctx.strokeStyle = 'rgba(147, 166, 200, 0.22)';
  ctx.beginPath(); ctx.moveTo(lx, 44); ctx.lineTo(rx + rw - 16, 44); ctx.stroke();

  ctx.font = '700 11px "Cascadia Code", monospace';
  ctx.fillStyle = '#a8c6e8'; ctx.fillText(`PLOTTED LEGS:  ${routeIds.length} HOPS`, lx, 64);
  ctx.fillStyle = strandLeg ? '#ff7d7d' : '#ffdf9e';
  ctx.fillText(`FUEL NEEDED:   ${totalFuel} / ${Math.round(ship.fuel)} AVAIL`, lx, 84);
  ctx.fillStyle = (ship.day + totalDays) > MAX_CYCLES ? '#ff7d7d' : '#45eedd';
  ctx.fillText(`ETA CYCLE:     DAY ${(ship.day + totalDays).toFixed(1)} / ${MAX_CYCLES}`, lx, 104);
  ctx.fillStyle = '#d89cff';
  ctx.fillText(`EST. PAYOUT:   +${projectedData} CR`, lx, 124);

  // Stranding warning or Go-Ahead pill
  ctx.fillStyle = strandLeg ? 'rgba(120, 22, 32, 0.72)' : 'rgba(16, 62, 54, 0.72)';
  ctx.strokeStyle = strandLeg ? '#ff6464' : '#5ee39a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(lx, 138, rw - 32, 42, 4);
  ctx.fill();
  ctx.stroke();
  ctx.font = '800 10.5px "Cascadia Code", monospace';
  ctx.fillStyle = strandLeg ? '#ff9c9c' : '#7dffc0';
  if (strandLeg) {
    ctx.fillText(`⚠ STRANDING RISK AT LEG ${strandLeg}`, lx + 10, 155);
    ctx.font = '600 10px "Cascadia Code", monospace';
    ctx.fillStyle = '#ffd0d0';
    ctx.fillText('SKIM AETHERIS RING OR TANKER!', lx + 10, 171);
  } else {
    ctx.fillText('✓ ROUTE WITHIN FUEL HORIZON', lx + 10, 155);
    ctx.font = '600 10px "Cascadia Code", monospace';
    ctx.fillStyle = '#b4ffe0';
    ctx.fillText('SAFE MARGIN FOR DEEP SURVEY', lx + 10, 171);
  }

  // Compact Legend inside right card
  ctx.font = '800 11px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillStyle = '#f2bc5e';
  ctx.fillText('CHART LEGEND & SYSTEMS', lx, 202);
  ctx.font = '700 10.5px "Cascadia Code", monospace';
  ctx.fillStyle = '#d89cff'; ctx.fillText('● UNCLAIMED RELIC WORLD', lx, 221);
  ctx.fillStyle = '#f2bc5e'; ctx.fillText('⬢ ORBITAL FUEL & REFIT DEPOT', lx, 239);
  ctx.fillStyle = '#45eedd'; ctx.fillText('◌ DASHED RING: FUEL REACH', lx, 257);
  ctx.fillStyle = '#5ee39a'; ctx.fillText('● SURVEYED / CHARTED SITE', lx, 275);
  const installedCount = REFIT_UPGRADES.filter((u) => ship.upgrades[u.id]).length;
  ctx.fillStyle = '#a8c6e8'; ctx.fillText(`REFITS: ${installedCount}/${REFIT_UPGRADES.length} · RELICS: ${ship.relics}/${TOTAL_RELICS}`, lx, 295);

  // Optional live hover tooltip for mouse exploration
  if (hoveredBody) {
    const hx = cx + hoveredBody.x * scale;
    const hy = cy + hoveredBody.y * scale;
    const leg = estimateLegCost(ship.x, ship.y, hoveredBody.x, hoveredBody.y, ship);
    const tipW = 228;
    const tx = Math.min(rx - tipW - 12, Math.max(16, hx + 18));
    const ty = Math.min(VIEW_HEIGHT - 120, Math.max(72, hy - 34));
    ctx.fillStyle = 'rgba(6, 12, 26, 0.96)';
    ctx.strokeStyle = '#f2bc5e';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(tx, ty, tipW, 56, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff5df';
    ctx.font = '800 11.5px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(hoveredBody.name.toUpperCase(), tx + 10, ty + 18);
    ctx.fillStyle = '#9ec4eb';
    ctx.font = '600 10px "Cascadia Code", monospace';
    ctx.fillText(hoveredBody.tagline.slice(0, 32), tx + 10, ty + 34);
    ctx.fillStyle = '#f2bc5e';
    ctx.fillText(`DIRECT: -${leg.fuelCost}F · ${leg.dayCost}d · ${leg.distanceAu}AU`, tx + 10, ty + 49);
  }

  ctx.restore();
}
