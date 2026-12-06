// Planetary Surface Expedition renderer: bump-mapped topographic terrain, 3D boulders with cast shadows,
// glowing biome hazards, detailed Astrolabe Lander pad, heroic 6-wheel Survey Rover with dust plumes,
// volumetric headlamp cones, plasma core drill beam & drifting biome weather ambience.
import { ROVER_DEFAULTS, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { clamp, dist } from './prng.js';

function drawBoulder(ctx, b, biome) {
  ctx.save();
  // Cast low-angle directional shadow toward lower-right
  ctx.translate(b.x + b.r * 0.42, b.y + b.r * 0.34);
  ctx.rotate(b.rot);
  ctx.fillStyle = 'rgba(2, 5, 12, 0.56)';
  ctx.beginPath();
  b.verts.forEach((v, i) => {
    const px = Math.cos(v.a) * v.r * 1.12;
    const py = Math.sin(v.a) * v.r * 0.92;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.rot);
  const g = ctx.createLinearGradient(-b.r, -b.r, b.r, b.r);
  g.addColorStop(0, biome.surfaceRidge ?? '#6c4944');
  g.addColorStop(0.55, biome.surfaceLand ?? '#382428');
  g.addColorStop(1, '#120c14');
  ctx.fillStyle = g;
  ctx.strokeStyle = `${biome.accent}33`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  b.verts.forEach((v, i) => {
    const px = Math.cos(v.a) * v.r;
    const py = Math.sin(v.a) * v.r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawLanderPad(ctx, lander, time, nearLander) {
  ctx.save();
  ctx.translate(lander.x, lander.y);

  // Touchdown thruster scorch apron & charging perimeter halo
  const apron = ctx.createRadialGradient(0, 0, 14, 0, 0, lander.radius * 1.65);
  apron.addColorStop(0, 'rgba(6, 8, 16, 0.72)');
  apron.addColorStop(0.48, 'rgba(242, 188, 94, 0.24)');
  apron.addColorStop(0.75, 'rgba(69, 238, 221, 0.14)');
  apron.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = apron;
  ctx.beginPath();
  ctx.arc(0, 0, lander.radius * 1.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = nearLander ? '#f2bc5e' : 'rgba(69, 238, 221, 0.62)';
  ctx.lineWidth = nearLander ? 2.6 : 1.7;
  ctx.setLineDash([11, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, lander.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Cast shadow beneath lander hull
  ctx.fillStyle = 'rgba(2, 4, 12, 0.56)';
  ctx.beginPath();
  ctx.ellipse(8, 9, 34, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Four hydraulic telescoping landing struts with footpads
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    ctx.strokeStyle = '#9bb5dc';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
    ctx.lineTo(Math.cos(a) * 39, Math.sin(a) * 39);
    ctx.stroke();

    ctx.fillStyle = '#253552';
    ctx.strokeStyle = '#f2bc5e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 40, Math.sin(a) * 40, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Hexagonal ceramic descent stage & brass Astrolabe docking ring
  ctx.fillStyle = '#e0d3ba';
  ctx.strokeStyle = '#293a58';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const px = Math.cos(a) * 26;
    const py = Math.sin(a) * 26;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#f2bc5e';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.stroke();

  const pulse = 0.62 + 0.38 * Math.sin(time * 4.5);
  ctx.fillStyle = `rgba(69, 238, 221, ${pulse})`;
  ctx.shadowColor = '#45eedd';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.restore();

  // Diegetic Lander nameplate
  ctx.font = '700 11px "Cascadia Code", monospace';
  ctx.textAlign = 'center';
  const txt = nearLander ? 'ASTROLABE LANDER [E] LIFT OFF' : 'ASTROLABE LANDER PAD';
  const tw = ctx.measureText(txt).width + 20;
  ctx.fillStyle = 'rgba(7, 13, 28, 0.88)';
  ctx.strokeStyle = nearLander ? '#f2bc5e' : 'rgba(69, 238, 221, 0.5)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(lander.x - tw / 2, lander.y + lander.radius + 9, tw, 24, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = nearLander ? '#ffdf9e' : '#45eedd';
  ctx.fillText(txt, lander.x, lander.y + lander.radius + 25);
}

function drawSurfaceSite(ctx, site, time) {
  if (!site.revealed && !site.extracted) {
    const shimmer = 0.18 + 0.16 * Math.sin(time * 3.1 + site.x);
    ctx.strokeStyle = `rgba(209, 139, 255, ${shimmer})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(site.x, site.y, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }

  const col = site.extracted
    ? '#637896'
    : site.kind === 'relic'
      ? '#d89cff'
      : site.kind === 'fuel'
        ? '#f5c266'
        : '#45eedd';

  ctx.save();
  ctx.translate(site.x, site.y);

  if (!site.extracted) {
    const glow = ctx.createRadialGradient(0, 0, 5, 0, 0, site.kind === 'relic' ? 56 : 44);
    glow.addColorStop(0, `${col}88`);
    glow.addColorStop(0.55, `${col}26`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, site.kind === 'relic' ? 56 : 44, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ground shadow under spire/monolith
  ctx.fillStyle = 'rgba(2, 4, 12, 0.5)';
  ctx.beginPath();
  ctx.ellipse(6, 7, 22, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  if (site.kind === 'relic') {
    // Ancient brass-and-obsidian Astrolabe Relic Monolith
    ctx.rotate(time * 0.32);
    ctx.strokeStyle = '#f2bc5e';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * 21;
      const py = Math.sin(a) * 21;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = site.extracted ? 'rgba(28, 36, 52, 0.78)' : 'rgba(66, 26, 114, 0.90)';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = site.extracted ? '#687996' : '#ffffff';
    ctx.shadowColor = col;
    ctx.shadowBlur = site.extracted ? 0 : 12;
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else {
    // Faceted crystalline mineral/fuel spires
    for (let i = 0; i < 4; i++) {
      const a = -0.95 + i * 0.62;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = col;
      ctx.strokeStyle = '#ffffff55';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -21 + (i === 1 || i === 2 ? -3 : 3));
      ctx.lineTo(6.5, 5);
      ctx.lineTo(-6.5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Active extraction progress ring
  if (site.progress > 0 && !site.extracted) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(0, 0, 32, -Math.PI / 2, -Math.PI / 2 + site.progress * Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp diegetic site tag
  const label = site.extracted
    ? `${site.name.toUpperCase()} · DONE`
    : site.kind === 'relic'
      ? `★ ${site.name.toUpperCase()}`
      : `${site.name.toUpperCase()} (+${site.fuel}F / +${site.data}CR)`;
  ctx.font = '700 10.5px "Cascadia Code", monospace';
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(7, 13, 28, 0.88)';
  ctx.strokeStyle = `${col}b0`;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.roundRect(site.x - w / 2, site.y + 27, w, 22, 4);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = site.extracted ? '#8fa1be' : col;
  ctx.fillText(label, site.x, site.y + 42);
}

function drawSurveyRover(ctx, rover, time, drillingSite) {
  ctx.save();
  ctx.translate(rover.x, rover.y);
  ctx.rotate(rover.angle);
  ctx.scale(1.22, 1.22);

  // Volumetric twin amber-cyan headlamp beams sweeping across alien rock
  for (const hy of [-8.5, 8.5]) {
    const beam = ctx.createLinearGradient(17, hy, 190, hy);
    beam.addColorStop(0, 'rgba(255, 242, 198, 0.48)');
    beam.addColorStop(0.5, 'rgba(132, 242, 234, 0.18)');
    beam.addColorStop(1, 'rgba(132, 242, 234, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(16, hy - 2.2);
    ctx.lineTo(190, hy - 38);
    ctx.lineTo(190, hy + 38);
    ctx.lineTo(16, hy + 2.2);
    ctx.closePath();
    ctx.fill();
  }

  // Directional drop shadow beneath rover
  ctx.fillStyle = 'rgba(2, 5, 12, 0.62)';
  ctx.beginPath();
  ctx.ellipse(3, 6, 26, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // 6 articulated rocker-bogie wheels with suspension struts
  ctx.strokeStyle = '#8fa8cc';
  ctx.lineWidth = 2;
  for (const wx of [-14, 0, 14]) {
    ctx.beginPath();
    ctx.moveTo(wx, -14);
    ctx.lineTo(wx, 14);
    ctx.stroke();
  }
  ctx.fillStyle = '#151f30';
  ctx.strokeStyle = '#7e97ba';
  ctx.lineWidth = 1.2;
  for (const wx of [-14, 0, 14]) {
    for (const wy of [-14.5, 14.5]) {
      ctx.beginPath();
      ctx.roundRect(wx - 4.8, wy - 3.3, 9.6, 6.6, 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Heroic ceramic-ivory & brass Survey Rover chassis
  ctx.fillStyle = '#e5dac2';
  ctx.strokeStyle = '#263654';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-19, -11.5, 38, 23, 5);
  ctx.fill();
  ctx.stroke();

  // Solar-thermal power deck array
  ctx.fillStyle = '#193d64';
  ctx.fillRect(-15, -7.5, 14, 15);
  ctx.strokeStyle = '#45eedd';
  ctx.lineWidth = 1;
  ctx.strokeRect(-15, -7.5, 14, 15);

  // Illuminated panoramic forward canopy visor
  ctx.fillStyle = '#52fff0';
  ctx.shadowColor = '#45eedd';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.roundRect(4.5, -7.2, 10.5, 14.4, 3.2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Brass astrolabe turret ring + rotating radar dish
  ctx.strokeStyle = '#f2bc5e';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.arc(-1.5, 0, 5.8, 0, Math.PI * 2);
  ctx.stroke();

  const dishAng = time * 2.4;
  ctx.strokeStyle = '#fff2c6';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-1.5 - Math.cos(dishAng) * 5.2, -Math.sin(dishAng) * 5.2);
  ctx.lineTo(-1.5 + Math.cos(dishAng) * 5.2, Math.sin(dishAng) * 5.2);
  ctx.stroke();

  // Warm twin front headlamp lenses
  ctx.fillStyle = '#fff7d6';
  ctx.fillRect(17, -9.5, 2.5, 3);
  ctx.fillRect(17, 6.5, 2.5, 3);

  ctx.restore();

  // Active high-energy plasma core extraction beam when drilling
  if (drillingSite) {
    ctx.save();
    ctx.strokeStyle = '#45eedd';
    ctx.lineWidth = 5.5;
    ctx.shadowColor = '#45eedd';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(rover.x, rover.y);
    ctx.lineTo(drillingSite.x, drillingSite.y);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(rover.x, rover.y);
    ctx.lineTo(drillingSite.x, drillingSite.y);
    ctx.stroke();

    // Glowing impact flare at drill contact point
    const fg = ctx.createRadialGradient(drillingSite.x, drillingSite.y, 2, drillingSite.x, drillingSite.y, 24);
    fg.addColorStop(0, '#ffffff');
    fg.addColorStop(0.4, 'rgba(69, 238, 221, 0.8)');
    fg.addColorStop(1, 'rgba(69, 238, 221, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(drillingSite.x, drillingSite.y, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function renderSurfaceScene(ctx, surface, terrainCanvas, nearLander) {
  const { rover, lander, boulders, hazards, sites, biome, seismicWaves, sparks, ambience, time } = surface;

  // 1. Pre-rendered 3D bump-mapped terrain with carved craters & glowing fissures
  ctx.drawImage(terrainCanvas, 0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // 2. Persistent dual-wheel tracks pressed into alien regolith
  ctx.save();
  for (const tr of rover.tracks) {
    const sin = Math.sin(tr.angle);
    const cos = Math.cos(tr.angle);
    for (const side of [-14, 14]) {
      const tx = tr.x - sin * side;
      const ty = tr.y + cos * side;
      ctx.fillStyle = 'rgba(4, 7, 15, 0.48)';
      ctx.beginPath();
      ctx.arc(tx, ty, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `${biome.accent}1a`;
      ctx.beginPath();
      ctx.arc(tx - 1, ty - 1, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 3. Kicked-up regolith dust plumes behind rover wheels
  for (const p of rover.dust ?? []) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = `${biome.surfaceRidge ?? '#6c4944'}`;
    ctx.globalAlpha = a * 0.34;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 4. Pulsing volcanic vents / cryo fissures / gravity rifts
  for (const h of hazards) {
    const pulse = 0.72 + 0.28 * Math.sin(time * 2.4 + h.phase);
    const r = h.r * pulse;
    const g = ctx.createRadialGradient(h.x, h.y, 3, h.x, h.y, r);
    g.addColorStop(0, '#fff2c2');
    g.addColorStop(0.28, `${biome.hazardColor}dd`);
    g.addColorStop(0.65, `${biome.hazardColor}44`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(h.x, h.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `${biome.hazardColor}70`;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(h.x, h.y, r * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 5. 3D-shaded surface boulders with directional shadows
  for (const b of boulders ?? []) {
    drawBoulder(ctx, b, biome);
  }

  // 6. Parked Astrolabe Descent Lander Pad
  drawLanderPad(ctx, lander, time, nearLander);

  // 7. Resource Veins & Ancient Monolith Relics
  for (const s of sites) {
    drawSurfaceSite(ctx, s, time);
  }

  // 8. Expanding Seismic Pulse Scan Ripples
  for (const w of seismicWaves) {
    ctx.strokeStyle = `rgba(69, 238, 221, ${w.alpha * 0.92})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(242, 188, 94, ${w.alpha * 0.55})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(w.x, w.y, Math.max(4, w.r - 12), 0, Math.PI * 2);
    ctx.stroke();
  }

  // 9. Heroic 6-Wheel Articulated Survey Rover
  const drillingSite = sites.find((s) => s.id === rover.drillingSiteId) ?? null;
  drawSurveyRover(ctx, rover, time, drillingSite);

  // 10. Drill Extraction Sparks & Ambient Biome Embers/Spores
  for (const sp of sparks) {
    ctx.fillStyle = sp.color;
    ctx.globalAlpha = Math.min(1, sp.life * 2.5);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const a of ambience ?? []) {
    ctx.fillStyle = biome.particleColor ?? 'rgba(255, 220, 160, 0.5)';
    ctx.globalAlpha = 0.35 + 0.4 * Math.sin(time * 3 + a.phase);
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 11. Top-center Biome Expedition Banner
  const title = `${surface.body.name.toUpperCase()} · ${biome.name.toUpperCase()}`;
  ctx.font = '800 13px "Bahnschrift", "Segoe UI", sans-serif';
  const bw = Math.max(380, ctx.measureText(title).width + 48);
  ctx.fillStyle = 'rgba(7, 13, 28, 0.88)';
  ctx.strokeStyle = 'rgba(242, 188, 94, 0.62)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect((VIEW_WIDTH - bw) / 2, 14, bw, 46, 6);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2bc5e';
  ctx.fillText(title, VIEW_WIDTH / 2, 32);
  ctx.font = '600 11px "Cascadia Code", monospace';
  ctx.fillStyle = '#a8c6e8';
  ctx.fillText(
    `RECOVERED: +${surface.recoveredFuel} FUEL · +${surface.recoveredData} CR · ${surface.recoveredRelic ? 'RELIC SECURED' : 'SCAN & DRILL SITES'}`,
    VIEW_WIDTH / 2,
    50,
  );

  // Subtle range guide around active drillable site
  for (const s of sites) {
    if (!s.extracted && dist(rover.x, rover.y, s.x, s.y) <= ROVER_DEFAULTS.drillRange + 36) {
      ctx.strokeStyle = 'rgba(69, 238, 221, 0.50)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(s.x, s.y, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}
