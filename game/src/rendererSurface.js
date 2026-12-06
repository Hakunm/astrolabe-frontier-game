// Planetary Surface Expedition renderer: topographic alien biome, glowing vents, persistent rover tracks,
// parked Astrolabe Lander pad, 6-wheel articulated Survey Rover with volumetric headlamp cones & drill beam.
import { ROVER_DEFAULTS, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { dist } from './prng.js';

function drawLanderPad(ctx, lander, time, nearLander) {
  ctx.save();
  ctx.translate(lander.x, lander.y);

  // Illuminated touchdown scorch & beacon perimeter
  const g = ctx.createRadialGradient(0, 0, 12, 0, 0, lander.radius * 1.45);
  g.addColorStop(0, 'rgba(242, 188, 94, 0.25)');
  g.addColorStop(0.65, 'rgba(69, 238, 221, 0.12)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, lander.radius * 1.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = nearLander ? '#f2bc5e' : 'rgba(69, 238, 221, 0.55)';
  ctx.lineWidth = nearLander ? 2.5 : 1.6;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, lander.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Four deployed landing struts
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    ctx.strokeStyle = '#9db5d8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
    ctx.lineTo(Math.cos(a) * 34, Math.sin(a) * 34);
    ctx.stroke();

    ctx.fillStyle = '#f2bc5e';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 35, Math.sin(a) * 35, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lander hull & glowing brass Astrolabe ring
  ctx.fillStyle = '#d9ccb2';
  ctx.strokeStyle = '#2d3f5e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#f2bc5e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.stroke();

  const pulse = 0.6 + 0.4 * Math.sin(time * 4.5);
  ctx.fillStyle = `rgba(69, 238, 221, ${pulse})`;
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Lander nameplate
  ctx.font = '700 11px "Cascadia Code", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(7, 13, 28, 0.85)';
  ctx.strokeStyle = nearLander ? '#f2bc5e' : 'rgba(69, 238, 221, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(lander.x - 84, lander.y + lander.radius + 8, 168, 24, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = nearLander ? '#ffdf9e' : '#45eedd';
  ctx.fillText(nearLander ? 'ASTROLABE LANDER [E] LIFT OFF' : 'ASTROLABE LANDER PAD', lander.x, lander.y + lander.radius + 24);
}

function drawSurfaceSite(ctx, site, time) {
  if (!site.revealed && !site.extracted) {
    // Faint buried anomaly shimmer before seismic ping
    const shimmer = 0.16 + 0.14 * Math.sin(time * 3 + site.x);
    ctx.strokeStyle = `rgba(209, 139, 255, ${shimmer})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(site.x, site.y, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }

  const col = site.extracted
    ? '#5a6e8a'
    : site.kind === 'relic'
      ? '#d18bff'
      : site.kind === 'fuel'
        ? '#f2bc5e'
        : '#45eedd';

  ctx.save();
  ctx.translate(site.x, site.y);

  if (!site.extracted) {
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 42);
    glow.addColorStop(0, `${col}70`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();
  }

  if (site.kind === 'relic') {
    // Ancient geometric Astrolabe Monolith obelisk
    ctx.rotate(time * 0.35);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * 19;
      const py = Math.sin(a) * 19;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = site.extracted ? 'rgba(30, 38, 54, 0.7)' : 'rgba(66, 28, 108, 0.85)';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = site.extracted ? '#687996' : '#f7dcff';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Crystalline fuel or mineral spires
    for (let i = 0; i < 3; i++) {
      const a = -0.8 + i * 0.8;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, -18 + (i === 1 ? -4 : 2));
      ctx.lineTo(6, 4);
      ctx.lineTo(-6, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Extraction progress arc
  if (site.progress > 0 && !site.extracted) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 29, -Math.PI / 2, -Math.PI / 2 + site.progress * Math.PI * 2);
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
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = 'rgba(7, 13, 28, 0.84)';
  ctx.strokeStyle = `${col}99`;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(site.x - w / 2, site.y + 24, w, 21, 4);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = site.extracted ? '#8a9cb8' : col;
  ctx.fillText(label, site.x, site.y + 38);
}

function drawSurveyRover(ctx, rover, time, drillingSite) {
  // Dual volumetric headlamp cones illuminating alien terrain ahead
  ctx.save();
  ctx.translate(rover.x, rover.y);
  ctx.rotate(rover.angle);

  for (const hy of [-8, 8]) {
    const beam = ctx.createLinearGradient(16, hy, 165, hy);
    beam.addColorStop(0, 'rgba(255, 240, 194, 0.42)');
    beam.addColorStop(0.55, 'rgba(130, 240, 232, 0.16)');
    beam.addColorStop(1, 'rgba(130, 240, 232, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(16, hy - 2);
    ctx.lineTo(165, hy - 34);
    ctx.lineTo(165, hy + 34);
    ctx.lineTo(16, hy + 2);
    ctx.closePath();
    ctx.fill();
  }

  // Drop shadow
  ctx.fillStyle = 'rgba(2, 5, 12, 0.52)';
  ctx.beginPath();
  ctx.ellipse(-2, 4, 24, 17, 0, 0, Math.PI * 2);
  ctx.fill();

  // 6 articulated bogie wheels
  ctx.fillStyle = '#182233';
  ctx.strokeStyle = '#6f85a6';
  ctx.lineWidth = 1.2;
  for (const wx of [-14, 0, 14]) {
    for (const wy of [-14, 14]) {
      ctx.beginPath();
      ctx.roundRect(wx - 4.5, wy - 3.2, 9, 6.4, 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Main ceramic-ivory & brass Survey Rover chassis
  ctx.fillStyle = '#ded2b8';
  ctx.strokeStyle = '#2d3f5e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-18, -11, 36, 22, 5);
  ctx.fill();
  ctx.stroke();

  // Solar/thermal deck fins
  ctx.fillStyle = '#1f446b';
  ctx.fillRect(-14, -7, 13, 14);
  ctx.strokeStyle = '#45eedd';
  ctx.lineWidth = 1;
  ctx.strokeRect(-14, -7, 13, 14);

  // Brass cockpit visor + sensor turret
  ctx.fillStyle = '#45eedd';
  ctx.beginPath();
  ctx.roundRect(4, -7, 10, 14, 3);
  ctx.fill();

  ctx.strokeStyle = '#f2bc5e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-2, 0, 5.5, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating radar dish bar
  const dishAng = time * 2.2;
  ctx.strokeStyle = '#fff0c2';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-2 - Math.cos(dishAng) * 5, -Math.sin(dishAng) * 5);
  ctx.lineTo(-2 + Math.cos(dishAng) * 5, Math.sin(dishAng) * 5);
  ctx.stroke();

  ctx.restore();

  // Active plasma core extraction tether laser when drilling
  if (drillingSite) {
    ctx.save();
    ctx.strokeStyle = '#45eedd';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#45eedd';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(rover.x, rover.y);
    ctx.lineTo(drillingSite.x, drillingSite.y);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rover.x, rover.y);
    ctx.lineTo(drillingSite.x, drillingSite.y);
    ctx.stroke();
    ctx.restore();
  }
}

export function renderSurfaceScene(ctx, surface, terrainCanvas, nearLander) {
  const { rover, lander, hazards, sites, biome, seismicWaves, sparks, time } = surface;

  // 1. Pre-rendered topographic biome terrain
  ctx.drawImage(terrainCanvas, 0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // 2. Persistent dual-wheel tracks pressed into alien regolith
  ctx.save();
  ctx.fillStyle = 'rgba(5, 10, 20, 0.36)';
  for (const tr of rover.tracks) {
    const sin = Math.sin(tr.angle);
    const cos = Math.cos(tr.angle);
    for (const side of [-12, 12]) {
      ctx.beginPath();
      ctx.arc(tr.x - sin * side, tr.y + cos * side, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 3. Pulsing biome hazards (Magma Vents, Cryo Fissures, Gravity Rifts)
  for (const h of hazards) {
    const pulse = 0.72 + 0.28 * Math.sin(time * 2.4 + h.phase);
    const r = h.r * pulse;
    const g = ctx.createRadialGradient(h.x, h.y, 4, h.x, h.y, r);
    g.addColorStop(0, `${biome.hazardColor}cc`);
    g.addColorStop(0.55, `${biome.hazardColor}44`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(h.x, h.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `${biome.hazardColor}66`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(h.x, h.y, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 4. Parked Astrolabe Lander Pad
  drawLanderPad(ctx, lander, time, nearLander);

  // 5. Resource Veins & Ancient Monolith Relics
  for (const s of sites) {
    drawSurfaceSite(ctx, s, time);
  }

  // 6. Seismic Pulse Scan Ripples
  for (const w of seismicWaves) {
    ctx.strokeStyle = `rgba(69, 238, 221, ${w.alpha * 0.9})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(242, 188, 94, ${w.alpha * 0.5})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(w.x, w.y, Math.max(4, w.r - 12), 0, Math.PI * 2);
    ctx.stroke();
  }

  // 7. 6-Wheel Articulated Survey Rover
  const drillingSite = sites.find((s) => s.id === rover.drillingSiteId) ?? null;
  drawSurveyRover(ctx, rover, time, drillingSite);

  // 8. Drill Extraction Sparks
  for (const sp of sparks) {
    ctx.fillStyle = sp.color;
    ctx.globalAlpha = Math.min(1, sp.life * 2.5);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 9. Top-center Biome Expedition Banner
  const title = `${surface.body.name.toUpperCase()} · ${biome.name.toUpperCase()}`;
  ctx.font = '800 13px "Bahnschrift", "Segoe UI", sans-serif';
  const bw = Math.max(360, ctx.measureText(title).width + 44);
  ctx.fillStyle = 'rgba(7, 13, 28, 0.86)';
  ctx.strokeStyle = 'rgba(242, 188, 94, 0.58)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect((VIEW_WIDTH - bw) / 2, 14, bw, 44, 6);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2bc5e';
  ctx.fillText(title, VIEW_WIDTH / 2, 32);
  ctx.font = '600 11px "Cascadia Code", monospace';
  ctx.fillStyle = '#a8c6e8';
  ctx.fillText(`RECOVERED: +${surface.recoveredFuel} FUEL · +${surface.recoveredData} CR · ${surface.recoveredRelic ? 'RELIC SECURED' : 'SCAN & DRILL SITES'}`, VIEW_WIDTH / 2, 49);

  // Subtle range guide ring around rover when near an active site
  for (const s of sites) {
    if (!s.extracted && dist(rover.x, rover.y, s.x, s.y) <= ROVER_DEFAULTS.drillRange + 35) {
      ctx.strokeStyle = 'rgba(69, 238, 221, 0.45)';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(s.x, s.y, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}
