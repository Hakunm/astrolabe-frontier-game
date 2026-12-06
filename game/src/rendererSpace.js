// Orbital spaceflight 60fps Canvas 2D renderer: parallax nebula & stars, lit procedural worlds, rings,
// binary star, iconic S.S.V. Astrolabe ship silhouette, twin ion plumes, trajectory arc & active pulse-scan ripples.
import { BIOMES, VIEW_HEIGHT, VIEW_WIDTH, ZONES } from './config.js';
import { dist } from './prng.js';
import { predictTrajectory } from './ship.js';

function drawRingHalf(ctx, body, biome, isFront) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.ringTilt ?? -0.32);
  ctx.scale(1, 0.34);

  ctx.beginPath();
  if (isFront) ctx.rect(-body.ringRadius - 20, 0, (body.ringRadius + 20) * 2, body.ringRadius + 20);
  else ctx.rect(-body.ringRadius - 20, -body.ringRadius - 20, (body.ringRadius + 20) * 2, body.ringRadius + 20);
  ctx.clip();

  const bands = [
    { r: body.ringRadius * 0.96, w: 14, col: biome.ringOuter ?? 'rgba(140, 198, 232, 0.32)' },
    { r: body.ringRadius * 0.83, w: 19, col: biome.ringInner ?? 'rgba(244, 196, 122, 0.54)' },
    { r: body.ringRadius * 0.69, w: 9, col: 'rgba(255, 232, 186, 0.35)' },
  ];
  for (const b of bands) {
    ctx.strokeStyle = b.col;
    ctx.lineWidth = b.w;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBinaryStar(ctx, star, time) {
  const pulse = 1 + 0.03 * Math.sin(time * 2.2);
  // Golden primary
  const g1 = ctx.createRadialGradient(star.x, star.y, 12, star.x, star.y, star.primaryR * 2.9 * pulse);
  g1.addColorStop(0, '#fff9e6');
  g1.addColorStop(0.26, '#ffd278');
  g1.addColorStop(0.58, 'rgba(236, 134, 42, 0.34)');
  g1.addColorStop(1, 'rgba(236, 134, 42, 0)');
  ctx.fillStyle = g1;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.primaryR * 2.9 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff5d6';
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.primaryR * 0.72, 0, Math.PI * 2);
  ctx.fill();

  // Blue-white binary companion
  const ang = time * 0.16 + 0.8;
  const cx = star.x + Math.cos(ang) * star.companionOffset;
  const cy = star.y + Math.sin(ang) * star.companionOffset;
  const g2 = ctx.createRadialGradient(cx, cy, 4, cx, cy, star.companionR * 2.6);
  g2.addColorStop(0, '#f0fbff');
  g2.addColorStop(0.35, '#7de7ff');
  g2.addColorStop(1, 'rgba(65, 195, 255, 0)');
  ctx.fillStyle = g2;
  ctx.beginPath();
  ctx.arc(cx, cy, star.companionR * 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawDockyard(ctx, body, time) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(time * 0.18);

  // Rotating brass-and-cyan docking ring
  ctx.strokeStyle = 'rgba(242, 188, 94, 0.78)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(69, 238, 221, 0.65)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, body.radius + 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.strokeStyle = '#c8d8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * body.radius, Math.sin(a) * body.radius);
    ctx.stroke();

    ctx.fillStyle = '#45eedd';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (body.radius + 1), Math.sin(a) * (body.radius + 1), 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#182744';
  ctx.strokeStyle = '#f2bc5e';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawDerelict(ctx, body, time) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(Math.sin(time * 0.5 + body.seed) * 0.35 + 0.5);

  // Drifting survey satellite silhouette
  ctx.strokeStyle = '#8fa9d0';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.lineTo(24, 0);
  ctx.stroke();

  // Solar panels
  ctx.fillStyle = '#1c3b63';
  ctx.strokeStyle = '#54d7dc';
  ctx.lineWidth = 1.4;
  ctx.fillRect(-26, -12, 14, 24);
  ctx.strokeRect(-26, -12, 14, 24);
  ctx.fillRect(12, -12, 14, 24);
  ctx.strokeRect(12, -12, 14, 24);

  // Core beacon pod
  ctx.fillStyle = '#d9cbb0';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();

  const blink = 0.5 + 0.5 * Math.sin(time * 5.2 + body.seed);
  ctx.fillStyle = `rgba(242, 188, 94, ${0.4 + 0.6 * blink})`;
  ctx.beginPath();
  ctx.arc(0, -13, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSingularitySpire(ctx, body, time) {
  ctx.save();
  ctx.translate(body.x, body.y);
  const g = ctx.createRadialGradient(0, 0, 18, 0, 0, body.ringRadius * 1.2);
  g.addColorStop(0, 'rgba(8, 2, 18, 1)');
  g.addColorStop(0.32, 'rgba(209, 139, 255, 0.85)');
  g.addColorStop(0.55, 'rgba(242, 188, 94, 0.45)');
  g.addColorStop(1, 'rgba(92, 34, 158, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, body.ringRadius * 1.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(time * 0.4);
  ctx.strokeStyle = 'rgba(255, 224, 145, 0.82)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, body.radius * 1.25, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#04020a';
  ctx.strokeStyle = '#e7b5ff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, body.radius * 0.66, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawAstrolabeShip(ctx, ship, time) {
  // Curved drifting plasma ribbon behind ship
  if (ship.trail.length > 2) {
    ctx.save();
    for (let i = 1; i < ship.trail.length; i++) {
      const p0 = ship.trail[i - 1];
      const p1 = ship.trail[i];
      const frac = i / ship.trail.length;
      ctx.strokeStyle = `rgba(69, 238, 221, ${frac * 0.55})`;
      ctx.lineWidth = 1.5 + frac * 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Exhaust ion sparks
  for (const p of ship.exhaust) {
    const a = p.life / p.maxLife;
    ctx.fillStyle = a > 0.55 ? `rgba(180, 255, 248, ${a})` : `rgba(242, 188, 94, ${a * 0.9})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * a, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distinctive S.S.V. Astrolabe twin-nacelle survey ship silhouette
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  // Active twin ion thrust plumes
  if (ship.thrusting) {
    const flicker = 0.85 + 0.3 * Math.sin(time * 42);
    for (const ny of [-11, 11]) {
      const plumeLen = (26 + Math.min(22, Math.hypot(ship.vx, ship.vy) * 0.06)) * flicker;
      const pg = ctx.createLinearGradient(-16, ny, -16 - plumeLen, ny);
      pg.addColorStop(0, '#ffffff');
      pg.addColorStop(0.32, '#45eedd');
      pg.addColorStop(0.75, 'rgba(69, 175, 255, 0.45)');
      pg.addColorStop(1, 'rgba(69, 175, 255, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(-15, ny - 4.5);
      ctx.lineTo(-16 - plumeLen, ny);
      ctx.lineTo(-15, ny + 4.5);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Swept wing spars + brass Astrolabe telemetry ring around dorsal spine
  ctx.strokeStyle = '#f2bc5e';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(-2, 0, 14, -Math.PI * 0.72, Math.PI * 0.72);
  ctx.stroke();

  // Twin engine nacelles
  ctx.fillStyle = '#253657';
  ctx.strokeStyle = '#9bb8e0';
  ctx.lineWidth = 1.4;
  for (const ny of [-11, 11]) {
    ctx.beginPath();
    ctx.roundRect(-18, ny - 4, 18, 8, 3);
    ctx.fill();
    ctx.stroke();
  }

  // Forward swept delta survey wings
  ctx.fillStyle = '#d9ccb2';
  ctx.strokeStyle = '#334666';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(6, -10);
  ctx.lineTo(-10, -20);
  ctx.lineTo(-16, -14);
  ctx.lineTo(-10, -5);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-10, 5);
  ctx.lineTo(-16, 14);
  ctx.lineTo(-10, 20);
  ctx.lineTo(6, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brass nose trim stripe
  ctx.fillStyle = '#f2bc5e';
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(9, -3.5);
  ctx.lineTo(9, 3.5);
  ctx.closePath();
  ctx.fill();

  // Illuminated cyan bridge canopy
  ctx.fillStyle = '#45eedd';
  ctx.shadowColor = '#45eedd';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.ellipse(6, 0, 6.5, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Wingtip navigation strobes
  const strobe = 0.55 + 0.45 * Math.sin(time * 6.5);
  ctx.fillStyle = `rgba(255, 110, 95, ${strobe})`;
  ctx.beginPath();
  ctx.arc(-11, -19, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(94, 238, 175, ${strobe})`;
  ctx.beginPath();
  ctx.arc(-11, 19, 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderSpaceScene(ctx, state, assets) {
  const { ship, galaxy, scanner, camera, time, nearestBody } = state;

  // 1. Volumetric nebula skybox (subtle parallax shift)
  ctx.drawImage(assets.nebula, 0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // 2. Parallax 3-tier starfield
  for (const st of galaxy.stars) {
    const sx = ((st.x - camera.x * st.parallax) % VIEW_WIDTH + VIEW_WIDTH) % VIEW_WIDTH;
    const sy = ((st.y - camera.y * st.parallax) % VIEW_HEIGHT + VIEW_HEIGHT) % VIEW_HEIGHT;
    const tw = 0.68 + 0.32 * Math.sin(time * 1.9 + st.twinkle);
    ctx.globalAlpha = st.alpha * tw;
    ctx.fillStyle = st.color;
    ctx.beginPath();
    ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // World-space transform
  ctx.save();
  ctx.translate(VIEW_WIDTH / 2 - camera.x, VIEW_HEIGHT / 2 - camera.y);

  // 3. Celestial Astrolabe Zone Arcs
  for (const z of ZONES) {
    if (z.maxR > 4550) continue;
    ctx.strokeStyle = `${z.color}22`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([12, 16]);
    ctx.beginPath();
    ctx.arc(0, 0, z.maxR, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Plotted multi-hop route lines in world space
  if (galaxy.selectedRoute.length > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(242, 188, 94, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    for (const id of galaxy.selectedRoute) {
      const b = galaxy.bodies.find((x) => x.id === id);
      if (b) ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 4. Binary Star
  drawBinaryStar(ctx, galaxy.star, time);

  // 5. Drifting asteroid clusters
  for (const ast of galaxy.asteroids) {
    if (Math.abs(ast.x - camera.x) > VIEW_WIDTH * 0.7 || Math.abs(ast.y - camera.y) > VIEW_HEIGHT * 0.7) continue;
    ctx.save();
    ctx.translate(ast.x, ast.y);
    ctx.rotate(ast.rot + time * ast.spin);
    ctx.fillStyle = ast.mineral ? '#3b4a5e' : '#2b3242';
    ctx.strokeStyle = ast.mineral ? '#64b9c8' : '#586680';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ast.verts.forEach((v, idx) => {
      const px = Math.cos(v.a) * v.r;
      const py = Math.sin(v.a) * v.r;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 6. Planets, Gas Giants, Depots, Derelicts & Singularity Spire
  for (const b of galaxy.bodies) {
    if (Math.abs(b.x - camera.x) > VIEW_WIDTH * 0.85 || Math.abs(b.y - camera.y) > VIEW_HEIGHT * 0.85) continue;
    const biome = BIOMES[b.biome] ?? BIOMES.oceanic;

    // Subtle gravity well ring on massive bodies
    if (b.gravity > 12000) {
      ctx.strokeStyle = `${biome.atmo}1e`;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 2.1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (b.kind === 'gasGiant') {
      drawRingHalf(ctx, b, biome, false);
      const sp = assets.planetSprites.get(b.id);
      if (sp) ctx.drawImage(sp, b.x - sp.width / 2, b.y - sp.height / 2);
      drawRingHalf(ctx, b, biome, true);
    } else if (b.kind === 'planet') {
      const sp = assets.planetSprites.get(b.id);
      if (sp) ctx.drawImage(sp, b.x - sp.width / 2, b.y - sp.height / 2);
      // Orbiting survey beacon satellite if scanned
      const bx = b.x + Math.cos(time * 0.7 + b.seed) * (b.radius + 18);
      const by = b.y + Math.sin(time * 0.7 + b.seed) * (b.radius + 18);
      ctx.fillStyle = b.relic && !b.harvested ? '#d18bff' : '#45eedd';
      ctx.beginPath();
      ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.kind === 'depot') {
      drawDockyard(ctx, b, time);
    } else if (b.kind === 'derelict') {
      drawDerelict(ctx, b, time);
    } else if (b.kind === 'spire') {
      drawSingularitySpire(ctx, b, time);
    }

    // Crisp diegetic nameplate & orbital interaction bracket
    const isNear = nearestBody && nearestBody.id === b.id;
    const tagY = b.y + b.radius + (b.ringRadius ? 26 : 20);

    if (isNear) {
      ctx.strokeStyle = 'rgba(242, 188, 94, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius + 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // World label pill
    const title = b.discovered || b.scanned ? b.name.toUpperCase() : 'UNIDENTIFIED SIGNAL';
    const sub = b.kind === 'depot'
      ? 'REFUEL · REFIT [E]'
      : b.landable
        ? b.harvested
          ? 'SURVEYED'
          : b.relic ? 'LANDABLE · RELIC SIGNAL [E]' : 'LANDABLE WORLD [E]'
        : b.scanned ? 'SCANNED' : 'PULSE SCAN [SPACE]';

    ctx.font = '700 12px "Bahnschrift", "Segoe UI", sans-serif';
    const wTitle = ctx.measureText(title).width;
    ctx.font = '700 10px "Cascadia Code", monospace';
    const wSub = ctx.measureText(sub).width;
    const boxW = Math.max(wTitle, wSub) + 18;

    ctx.fillStyle = 'rgba(6, 12, 26, 0.80)';
    ctx.strokeStyle = isNear ? '#f2bc5e' : b.relic && !b.harvested ? 'rgba(209, 139, 255, 0.55)' : 'rgba(69, 238, 221, 0.36)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(b.x - boxW / 2, tagY, boxW, 33, 4);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff5df';
    ctx.font = '700 12px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(title, b.x, tagY + 14);
    ctx.fillStyle = b.relic && !b.harvested ? '#d18bff' : b.kind === 'depot' ? '#f2bc5e' : '#45eedd';
    ctx.font = '700 10px "Cascadia Code", monospace';
    ctx.fillText(sub, b.x, tagY + 27);
  }

  // 7. Newtonian Orbital Trajectory Prediction Arc
  if (Math.hypot(ship.vx, ship.vy) > 14) {
    const pts = predictTrajectory(ship, galaxy, 24, 0.14);
    ctx.save();
    for (let i = 0; i < pts.length; i++) {
      const frac = 1 - i / pts.length;
      ctx.fillStyle = `rgba(242, 188, 94, ${frac * 0.72})`;
      ctx.beginPath();
      ctx.arc(pts[i].x, pts[i].y, 1.8 + frac * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Autopilot target marker
  if (ship.autopilot) {
    ctx.strokeStyle = 'rgba(69, 238, 221, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ship.autopilot.x, ship.autopilot.y, 14 + Math.sin(time * 5) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 8. Expanding Pulse Scan Waves & Anomaly Echo Ripples
  for (const w of scanner.waves) {
    const wg = ctx.createRadialGradient(w.x, w.y, Math.max(2, w.r - 48), w.x, w.y, w.r);
    wg.addColorStop(0, 'rgba(69, 238, 221, 0)');
    wg.addColorStop(0.75, `rgba(69, 238, 221, ${w.alpha * 0.22})`);
    wg.addColorStop(1, `rgba(145, 255, 244, ${w.alpha * 0.92})`);
    ctx.strokeStyle = `rgba(110, 255, 240, ${w.alpha * 0.95})`;
    ctx.lineWidth = 3;
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Brass harmonic ticks around scan wavefront
    ctx.strokeStyle = `rgba(242, 188, 94, ${w.alpha * 0.65})`;
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + time * 0.4;
      ctx.beginPath();
      ctx.moveTo(w.x + Math.cos(a) * (w.r - 8), w.y + Math.sin(a) * (w.r - 8));
      ctx.lineTo(w.x + Math.cos(a) * (w.r + 6), w.y + Math.sin(a) * (w.r + 6));
      ctx.stroke();
    }
  }

  for (const e of scanner.echoes) {
    ctx.strokeStyle = e.color;
    ctx.globalAlpha = e.alpha;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // 9. S.S.V. Astrolabe Ship
  drawAstrolabeShip(ctx, ship, time);

  // 10. Floating World Telemetry Callouts
  for (const ft of scanner.floatingTexts) {
    ctx.globalAlpha = Math.min(1, ft.life / (ft.maxLife * 0.6));
    ctx.font = '800 14px "Cascadia Code", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  // 11. Screen-edge brass directional markers for charted off-screen landmarks
  for (const b of galaxy.bodies) {
    if (!b.discovered) continue;
    const sx = b.x - camera.x + VIEW_WIDTH / 2;
    const sy = b.y - camera.y + VIEW_HEIGHT / 2;
    if (sx > 40 && sx < VIEW_WIDTH - 40 && sy > 40 && sy < VIEW_HEIGHT - 40) continue;
    const ang = Math.atan2(sy - VIEW_HEIGHT / 2, sx - VIEW_WIDTH / 2);
    const padX = VIEW_WIDTH / 2 - 46;
    const padY = VIEW_HEIGHT / 2 - 46;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const t = Math.min(Math.abs(padX / (cos || 1e-6)), Math.abs(padY / (sin || 1e-6)));
    const ix = VIEW_WIDTH / 2 + cos * t;
    const iy = VIEW_HEIGHT / 2 + sin * t;
    if (ix < 340 && iy < 200) continue; // avoid overlapping top-left telemetry
    if (ix > VIEW_WIDTH - 270 && iy < 240) continue; // avoid overlapping radar

    ctx.save();
    ctx.translate(ix, iy);
    ctx.rotate(ang);
    ctx.fillStyle = b.relic && !b.harvested ? '#d18bff' : b.kind === 'depot' ? '#f2bc5e' : '#45eedd';
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const dAu = (dist(ship.x, ship.y, b.x, b.y) / 680).toFixed(1);
    const labelX = Math.max(54, Math.min(VIEW_WIDTH - 58, ix));
    ctx.font = '700 10px "Cascadia Code", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(232, 242, 255, 0.88)';
    ctx.fillText(`${b.name.split(' ')[0]} ${dAu}AU`, labelX, iy + 15);
  }
}
