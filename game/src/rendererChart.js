// Tactical Sector Minimap & Fullscreen Interactive Astrolabe Star Chart with multi-hop Fuel/Day route planner.
import { VIEW_HEIGHT, VIEW_WIDTH, ZONES } from './config.js';
import { estimateLegCost } from './galaxy.js';
import { effectiveFuelReachPx } from './ship.js';

export function renderSectorMinimap(mctx, state) {
  const w = mctx.canvas.width;
  const h = mctx.canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const scale = 0.0175;

  mctx.clearRect(0, 0, w, h);
  mctx.fillStyle = 'rgba(4, 9, 20, 0.94)';
  mctx.fillRect(0, 0, w, h);

  // Concentric zone rings
  for (const z of ZONES) {
    mctx.strokeStyle = `${z.color}36`;
    mctx.lineWidth = 1;
    mctx.beginPath();
    mctx.arc(cx, cy, z.maxR * scale, 0, Math.PI * 2);
    mctx.stroke();
  }

  // Ship fuel-reach horizon circle
  const reachR = effectiveFuelReachPx(state.ship) * scale;
  const sx = cx + state.ship.x * scale;
  const sy = cy + state.ship.y * scale;
  mctx.strokeStyle = 'rgba(69, 238, 221, 0.45)';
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

  // Celestial bodies
  for (const b of state.galaxy.bodies) {
    if (!b.discovered) continue;
    const bx = cx + b.x * scale;
    const by = cy + b.y * scale;
    mctx.fillStyle = b.kind === 'depot'
      ? '#f2bc5e'
      : b.relic && !b.harvested
        ? '#d18bff'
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
  mctx.moveTo(5, 0);
  mctx.lineTo(-3.5, -3);
  mctx.lineTo(-3.5, 3);
  mctx.closePath();
  mctx.fill();
  mctx.restore();
}

export function chartLayout() {
  return { cx: VIEW_WIDTH * 0.52, cy: VIEW_HEIGHT * 0.51, scale: 0.072 };
}

export function hitTestChartBody(mx, my, galaxy) {
  const { cx, cy, scale } = chartLayout();
  for (const b of galaxy.bodies) {
    if (!b.discovered) continue;
    const bx = cx + b.x * scale;
    const by = cy + b.y * scale;
    if (Math.hypot(mx - bx, my - by) <= 20) return b;
  }
  return null;
}

export function renderStarChartOverlay(ctx, state) {
  const { ship, galaxy, time } = state;
  const { cx, cy, scale } = chartLayout();

  // Rich Astrolabe Cartographic Backdrop
  ctx.save();
  ctx.fillStyle = 'rgba(5, 9, 20, 0.94)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  const radial = ctx.createRadialGradient(cx, cy, 20, cx, cy, 460);
  radial.addColorStop(0, 'rgba(242, 188, 94, 0.14)');
  radial.addColorStop(0.45, 'rgba(69, 238, 221, 0.07)');
  radial.addColorStop(0.85, 'rgba(130, 68, 205, 0.12)');
  radial.addColorStop(1, 'rgba(5, 9, 20, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Brass astrolabe degree ring & radial spokes
  ctx.strokeStyle = 'rgba(242, 188, 94, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 35, cy + Math.sin(a) * 35);
    ctx.lineTo(cx + Math.cos(a) * 340, cy + Math.sin(a) * 340);
    ctx.stroke();
  }

  // Three Concentric Frontier Zones with clear archival labels
  for (const z of ZONES) {
    const r = z.maxR * scale;
    ctx.strokeStyle = `${z.color}66`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '800 11px "Cascadia Code", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = z.color;
    ctx.fillText(`${z.name} (${z.rewardMult.toFixed(1)}× DATA)`, cx, cy - r + 15);
  }

  // Ship Current Fuel-Reach Horizon Circle
  const sx = cx + ship.x * scale;
  const sy = cy + ship.y * scale;
  const reachR = effectiveFuelReachPx(ship) * scale;
  ctx.fillStyle = 'rgba(69, 238, 221, 0.06)';
  ctx.strokeStyle = 'rgba(69, 238, 221, 0.78)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(sx, sy, Math.min(reachR, 420), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);

  // Multi-Hop Plotted Route lines (collect leg pill badges to draw cleanly ON TOP of planets!)
  let prevX = ship.x;
  let prevY = ship.y;
  let totalFuel = 0;
  let totalDays = 0;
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
    const x0 = cx + prevX * scale;
    const y0 = cy + prevY * scale;
    const x1 = cx + b.x * scale;
    const y1 = cy + b.y * scale;
    const canAfford = totalFuel <= ship.fuel;

    ctx.strokeStyle = canAfford ? '#f2bc5e' : '#ff6262';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Clean non-overlapping badge placement per leg
    const midX = (x0 + x1) / 2;
    const midY = (y0 + y1) / 2;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const segLen = Math.hypot(dx, dy) || 1;
    let nx = -dy / segLen;
    let ny = dx / segLen;
    if (idx === 0) {
      if (ny < 0) { nx = -nx; ny = -ny; }
    } else if (idx === 1) {
      if (nx > 0) { nx = -nx; ny = -ny; }
    } else {
      if (nx < 0) { nx = -nx; ny = -ny; }
    }
    const distOff = idx === 0 ? 32 : idx === 1 ? 46 : 58;
    legBadges.push({
      mx: midX + nx * distOff,
      my: midY + ny * distOff,
      txt: `LEG ${idx + 1}: -${leg.fuelCost}F · ${leg.dayCost}d`,
      canAfford,
    });

    prevX = b.x;
    prevY = b.y;
  });

  // Central Aurelia Binary Star
  const sg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
  sg.addColorStop(0, '#fff7d6');
  sg.addColorStop(0.5, '#f2bc5e');
  sg.addColorStop(1, 'rgba(242,188,94,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fill();

  // Draw all discovered worlds + mystery uncharted echoes
  const labelOffsets = {
    'haven-depot': [-18, -14],
    'thalassa-prime': [-14, -18],
    'relay-7': [0, 17],
    'vespera-iv': [-6, 23],
    'orrery-shard': [0, 20],
    'beacon-k9': [0, -16],
  };

  for (const b of galaxy.bodies) {
    const bx = cx + b.x * scale;
    const by = cy + b.y * scale;
    if (!b.discovered) {
      ctx.strokeStyle = 'rgba(147, 166, 200, 0.30)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '700 9px "Cascadia Code", monospace';
      ctx.fillStyle = 'rgba(147, 166, 200, 0.42)';
      ctx.textAlign = 'center';
      ctx.fillText('?', bx, by + 3);
      continue;
    }

    const col = b.kind === 'depot'
      ? '#f2bc5e'
      : b.relic && !b.harvested
        ? '#d18bff'
        : b.scanned ? '#5ee39a' : '#45eedd';
    const r = b.kind === 'gasGiant' || b.kind === 'spire' ? 9.5 : b.kind === 'planet' ? 7.5 : 5.5;

    if (b.relic && !b.harvested) {
      ctx.strokeStyle = `rgba(209, 139, 255, ${0.42 + 0.4 * Math.sin(time * 4)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, r + 5.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (b.id === 'relay-7') continue; // keep inner cluster crisp on macro Star Chart
    const [ox, oy] = labelOffsets[b.id] ?? [0, -r - 8];
    ctx.font = '700 10.5px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eef4ff';
    ctx.fillText(b.name.toUpperCase(), bx + ox, by + oy);
  }

  // Draw Route Leg Fuel & Day Badges cleanly ON TOP of nodes
  for (const lb of legBadges) {
    ctx.font = '700 10.5px "Cascadia Code", monospace';
    const tw = ctx.measureText(lb.txt).width + 14;
    ctx.fillStyle = 'rgba(7, 13, 28, 0.95)';
    ctx.strokeStyle = lb.canAfford ? '#f2bc5e' : '#ff6262';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(lb.mx - tw / 2, lb.my - 10, tw, 20, 4);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = lb.canAfford ? '#ffdf9e' : '#ff9191';
    ctx.fillText(lb.txt, lb.mx, lb.my + 4);
  }

  // Ship icon on Star Chart
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#45eedd';
  ctx.strokeStyle = '#060a14';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-7, -7);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-7, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Top Banner
  ctx.fillStyle = 'rgba(8, 14, 28, 0.92)';
  ctx.strokeStyle = 'rgba(242, 188, 94, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(350, 14, 580, 48, 6);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2bc5e';
  ctx.font = '800 16px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('ASTROLABE FRONTIER — CARTOGRAPHY & ROUTE PLANNER', 640, 34);
  ctx.fillStyle = '#9ec4eb';
  ctx.font = '600 11px "Cascadia Code", monospace';
  ctx.fillText(`PLOTTED ROUTE: ${totalFuel} FUEL · ${totalDays.toFixed(1)} DAYS   |   CLICK ANY SITE TO PLOT AUTOPILOT · [M] CLOSE`, 640, 52);

  // Legend card cleanly positioned top-right (replaces hidden minimap while in Star Chart!)
  ctx.fillStyle = 'rgba(8, 14, 28, 0.90)';
  ctx.strokeStyle = 'rgba(69, 238, 221, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(VIEW_WIDTH - 284, 14, 270, 126, 6);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '800 11px "Bahnschrift", "Segoe UI", sans-serif';
  const lx = VIEW_WIDTH - 268;
  ctx.fillStyle = '#f2bc5e'; ctx.fillText('ASTROLABE CHART LEGEND', lx, 34);
  ctx.font = '700 11px "Cascadia Code", monospace';
  ctx.fillStyle = '#d18bff'; ctx.fillText('● UNCLAIMED RELIC WORLD', lx, 56);
  ctx.fillStyle = '#f2bc5e'; ctx.fillText('● ORBITAL FUEL & REFIT DEPOT', lx, 76);
  ctx.fillStyle = '#45eedd'; ctx.fillText('◌ DASHED RING: FUEL REACH', lx, 96);
  ctx.fillStyle = '#5ee39a'; ctx.fillText('● SURVEYED / CHARTED SITE', lx, 116);
  ctx.fillStyle = '#ff7070'; ctx.fillText('━ RED LEG: EXCEEDS FUEL REACH', lx, 132);

  ctx.restore();
}
