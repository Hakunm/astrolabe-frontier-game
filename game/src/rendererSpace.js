// Orbital spaceflight 60fps Canvas 2D renderer: dual-zone volumetric nebula, parallax stars w/ spikes,
// brass astrolabe grid, radiant binary star + solar-scoop corona, ringed giants w/ cast ring shadow,
// shattered derelict megastructures, heroic S.S.V. Astrolabe, slingshot arcs & HUD-safe edge markers.
import { BIOMES, SHIP_DEFAULTS, VIEW_HEIGHT, VIEW_WIDTH, ZONES } from './config.js';
import { clamp, dist } from './prng.js';
import { predictTrajectory } from './ship.js';

function drawRingHalf(ctx, body, biome, isFront) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.ringTilt ?? -0.32);
  ctx.scale(1, 0.33);

  ctx.beginPath();
  if (isFront) ctx.rect(-body.ringRadius - 24, 0, (body.ringRadius + 24) * 2, body.ringRadius + 24);
  else ctx.rect(-body.ringRadius - 24, -body.ringRadius - 24, (body.ringRadius + 24) * 2, body.ringRadius + 24);
  ctx.clip();

  const bands = [
    { r: body.ringRadius * 0.97, w: 12, col: biome.ringOuter ?? 'rgba(132, 196, 232, 0.36)' },
    { r: body.ringRadius * 0.87, w: 6, col: 'rgba(12, 18, 34, 0.45)' }, // Cassini gap
    { r: body.ringRadius * 0.80, w: 18, col: biome.ringInner ?? 'rgba(248, 206, 134, 0.62)' },
    { r: body.ringRadius * 0.68, w: 10, col: biome.ringMid ?? 'rgba(255, 234, 192, 0.40)' },
    { r: body.ringRadius * 0.60, w: 4, col: 'rgba(255, 246, 224, 0.32)' },
  ];
  for (const b of bands) {
    ctx.strokeStyle = b.col;
    ctx.lineWidth = b.w;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Realistic planet shadow cast onto the far side of the ring away from Aurelia Binary Star!
  if (!isFront) {
    const awayAng = Math.atan2(body.y, body.x) - (body.ringTilt ?? -0.32);
    ctx.save();
    ctx.rotate(awayAng);
    const sh = ctx.createLinearGradient(0, -body.radius, body.ringRadius, body.radius);
    sh.addColorStop(0, 'rgba(3, 6, 16, 0.86)');
    sh.addColorStop(1, 'rgba(3, 6, 16, 0.65)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, -body.radius * 0.92, body.ringRadius + 16, body.radius * 1.84);
    ctx.restore();
  }
  ctx.restore();
}

function drawBinaryStar(ctx, star, time) {
  const pulse = 1 + 0.035 * Math.sin(time * 2.1);

  // Outer golden volumetric corona bloom
  const g0 = ctx.createRadialGradient(star.x, star.y, 18, star.x, star.y, star.primaryR * 4.4 * pulse);
  g0.addColorStop(0, '#fffdf0');
  g0.addColorStop(0.18, '#ffdc82');
  g0.addColorStop(0.40, 'rgba(246, 146, 48, 0.42)');
  g0.addColorStop(0.72, 'rgba(210, 96, 36, 0.14)');
  g0.addColorStop(1, 'rgba(210, 96, 36, 0)');
  ctx.fillStyle = g0;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.primaryR * 4.4 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Animated solar prominence rays
  ctx.save();
  ctx.translate(star.x, star.y);
  ctx.rotate(time * 0.06);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const len = star.primaryR * (2.5 + 0.35 * Math.sin(time * 1.8 + i * 1.7));
    const rg = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
    rg.addColorStop(0, 'rgba(255, 232, 162, 0.38)');
    rg.addColorStop(1, 'rgba(255, 162, 68, 0)');
    ctx.strokeStyle = rg;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 40, Math.sin(a) * 40);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();

  // Blazing photosphere core
  const core = ctx.createRadialGradient(star.x - 10, star.y - 10, 6, star.x, star.y, star.primaryR * 0.85);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.62, '#fff0b8');
  core.addColorStop(1, '#f7a93c');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.primaryR * 0.85, 0, Math.PI * 2);
  ctx.fill();

  // Dashed Solar Corona Scoop perimeter ring
  ctx.strokeStyle = 'rgba(255, 206, 108, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.arc(star.x, star.y, SHIP_DEFAULTS.solarScoopOuter, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Orbiting Blue-White Companion Dwarf Star (Solis-B)
  const ang = time * 0.14 + 0.55;
  const cx = star.x + Math.cos(ang) * star.companionOffset;
  const cy = star.y + Math.sin(ang) * star.companionOffset;
  const g2 = ctx.createRadialGradient(cx, cy, 4, cx, cy, star.companionR * 2.9);
  g2.addColorStop(0, '#ffffff');
  g2.addColorStop(0.28, '#98eeff');
  g2.addColorStop(0.6, 'rgba(65, 195, 255, 0.34)');
  g2.addColorStop(1, 'rgba(65, 195, 255, 0)');
  ctx.fillStyle = g2;
  ctx.beginPath();
  ctx.arc(cx, cy, star.companionR * 2.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f2fcff';
  ctx.beginPath();
  ctx.arc(cx, cy, star.companionR * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

function drawIonStorm(ctx, storm, time) {
  ctx.save();
  ctx.translate(storm.x, storm.y);
  const g = ctx.createRadialGradient(0, 0, 12, 0, 0, storm.radius);
  g.addColorStop(0, `${storm.color}42`);
  g.addColorStop(0.62, `${storm.color}1e`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, storm.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(time * 0.16 + storm.phase);
  ctx.strokeStyle = `${storm.color}55`;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([12, 14]);
  ctx.beginPath();
  ctx.arc(0, 0, storm.radius * 0.84, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawDockyard(ctx, body, time) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(time * 0.16);

  ctx.strokeStyle = 'rgba(242, 188, 94, 0.85)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(69, 238, 221, 0.68)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, body.radius + 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.strokeStyle = '#c8daf4';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * body.radius, Math.sin(a) * body.radius);
    ctx.stroke();

    ctx.fillStyle = i % 2 === 0 ? '#45eedd' : '#f2bc5e';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (body.radius + 1), Math.sin(a) * (body.radius + 1), 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#142342';
  ctx.strokeStyle = '#f2bc5e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawDerelictMegastructure(ctx, body, time) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(Math.sin(time * 0.25 + body.seed) * 0.18 + 0.35);

  // Subtle emerald-amber distress halo
  const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, body.radius * 2.1);
  halo.addColorStop(0, 'rgba(69, 238, 221, 0.24)');
  halo.addColorStop(0.6, 'rgba(242, 188, 94, 0.10)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, body.radius * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Fractured circular observatory ring arcs (shattered ancient megastructure)
  ctx.strokeStyle = '#d6c6a6';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, body.radius * 0.92, -0.9, 1.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, body.radius * 0.92, 2.2, 4.3);
  ctx.stroke();

  // Internal brass truss ribs
  ctx.strokeStyle = 'rgba(242, 188, 94, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-body.radius * 0.9, -4);
  ctx.lineTo(body.radius * 0.9, 4);
  ctx.moveTo(-6, -body.radius * 0.85);
  ctx.lineTo(6, body.radius * 0.85);
  ctx.stroke();

  // Broken solar wing vanes
  ctx.fillStyle = '#18375c';
  ctx.strokeStyle = '#5ee8ec';
  ctx.lineWidth = 1.3;
  ctx.fillRect(-body.radius - 11, -13, 14, 26);
  ctx.strokeRect(-body.radius - 11, -13, 14, 26);
  ctx.fillRect(body.radius - 3, -9, 13, 18);
  ctx.strokeRect(body.radius - 3, -9, 13, 18);

  // Central illuminated archive vault core
  ctx.fillStyle = '#122038';
  ctx.strokeStyle = '#f2bc5e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const blink = 0.45 + 0.55 * Math.sin(time * 5.2 + body.seed);
  ctx.fillStyle = `rgba(69, 238, 221, ${blink})`;
  ctx.beginPath();
  ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
  ctx.fill();

  // Drifting hull plate fragments
  ctx.fillStyle = '#8b9db8';
  ctx.fillRect(body.radius * 0.65, -body.radius * 0.78, 8, 4);
  ctx.fillRect(-body.radius * 0.82, body.radius * 0.62, 6, 4);

  ctx.restore();
}

function drawSingularitySpire(ctx, body, time) {
  ctx.save();
  ctx.translate(body.x, body.y);

  // Volumetric violet-gold accretion halo
  const g = ctx.createRadialGradient(0, 0, 22, 0, 0, body.ringRadius * 1.32);
  g.addColorStop(0, 'rgba(6, 2, 16, 1)');
  g.addColorStop(0.28, 'rgba(218, 138, 255, 0.92)');
  g.addColorStop(0.48, 'rgba(246, 194, 96, 0.58)');
  g.addColorStop(0.74, 'rgba(116, 54, 214, 0.24)');
  g.addColorStop(1, 'rgba(92, 34, 158, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, body.ringRadius * 1.32, 0, Math.PI * 2);
  ctx.fill();

  // Tilted luminous relativistic accretion disk
  ctx.save();
  ctx.rotate(-0.24);
  ctx.scale(1, 0.32);
  ctx.strokeStyle = 'rgba(255, 222, 146, 0.84)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 0, body.ringRadius * 0.82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(209, 139, 255, 0.72)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, body.ringRadius * 0.96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Orbiting ancient brass Astrolabe monolith pylons
  ctx.save();
  ctx.rotate(time * 0.34);
  ctx.strokeStyle = 'rgba(242, 188, 94, 0.78)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, body.radius * 1.38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = '#f2bc5e';
    ctx.beginPath();
    ctx.moveTo(body.radius * 1.56, 0);
    ctx.lineTo(body.radius * 1.30, -6);
    ctx.lineTo(body.radius * 1.24, 0);
    ctx.lineTo(body.radius * 1.30, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Event horizon sphere & razor-sharp photon ring
  ctx.fillStyle = '#030109';
  ctx.strokeStyle = '#ffe5a8';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, body.radius * 0.66, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawAstrolabeShip(ctx, ship, time) {
  // Curved glowing drift wake ribbon (emerald-gold when gravity slingshotting!)
  if (ship.trail.length > 2) {
    ctx.save();
    for (let i = 1; i < ship.trail.length; i++) {
      const p0 = ship.trail[i - 1];
      const p1 = ship.trail[i];
      const frac = i / ship.trail.length;
      ctx.strokeStyle = p1.sling
        ? `rgba(242, 206, 102, ${frac * 0.72})`
        : `rgba(69, 238, 221, ${frac * 0.66})`;
      ctx.lineWidth = 1.8 + frac * 5.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // RCS lateral/retro attitude puffs
  for (const p of ship.rcsPuffs ?? []) {
    const a = p.life / p.maxLife;
    ctx.fillStyle = `rgba(255, 224, 152, ${a * 0.8})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1.2 - a * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }

  // Twin ion plasma exhaust sparks
  for (const p of ship.exhaust) {
    const a = p.life / p.maxLife;
    ctx.fillStyle = a > 0.55 ? `rgba(188, 255, 250, ${a})` : `rgba(245, 192, 98, ${a * 0.92})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * a, 0, Math.PI * 2);
    ctx.fill();
  }

  // Heroic S.S.V. Astrolabe twin-nacelle survey vessel (crisp ~56px iconic silhouette!)
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.18, 1.18);

  // Subtle vessel ambient rim glow so ship reads effortlessly even at thumbnail scale
  const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 34);
  glow.addColorStop(0, ship.slingshotTimer > 0 ? 'rgba(242, 188, 94, 0.30)' : 'rgba(69, 238, 221, 0.22)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();

  // Roaring twin ion thrust plumes
  if (ship.thrusting) {
    const flicker = 0.88 + 0.24 * Math.sin(time * 44);
    for (const ny of [-11.5, 11.5]) {
      const plumeLen = (32 + Math.min(26, Math.hypot(ship.vx, ship.vy) * 0.07)) * flicker;
      const pg = ctx.createLinearGradient(-16, ny, -16 - plumeLen, ny);
      pg.addColorStop(0, '#ffffff');
      pg.addColorStop(0.28, '#58fff0');
      pg.addColorStop(0.72, 'rgba(65, 178, 255, 0.52)');
      pg.addColorStop(1, 'rgba(65, 178, 255, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(-15, ny - 5);
      ctx.lineTo(-16 - plumeLen, ny);
      ctx.lineTo(-15, ny + 5);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Spinning golden brass Astrolabe dorsal telemetry ring
  ctx.strokeStyle = '#f5c266';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(-2, 0, 15.5, -Math.PI * 0.76, Math.PI * 0.76);
  ctx.stroke();

  // Twin cobalt-steel plasma nacelles
  ctx.fillStyle = '#203254';
  ctx.strokeStyle = '#a8c6eb';
  ctx.lineWidth = 1.4;
  for (const ny of [-11.5, 11.5]) {
    ctx.beginPath();
    ctx.roundRect(-19, ny - 4.4, 20, 8.8, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#45eedd';
    ctx.fillRect(-15, ny - 1.3, 10, 2.6);
    ctx.fillStyle = '#203254';
  }

  // Forward-swept ivory-ceramic survey hull
  ctx.fillStyle = '#e5dac2';
  ctx.strokeStyle = '#2b3c5c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(28, 0);
  ctx.lineTo(7, -10.5);
  ctx.lineTo(-10, -21);
  ctx.lineTo(-16.5, -14.5);
  ctx.lineTo(-10, -5);
  ctx.lineTo(-14.5, 0);
  ctx.lineTo(-10, 5);
  ctx.lineTo(-16.5, 14.5);
  ctx.lineTo(-10, 21);
  ctx.lineTo(7, 10.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lower hull shadow facet for crisp 3D depth
  ctx.fillStyle = 'rgba(26, 38, 66, 0.28)';
  ctx.beginPath();
  ctx.moveTo(28, 0);
  ctx.lineTo(7, 10.5);
  ctx.lineTo(-10, 21);
  ctx.lineTo(-16.5, 14.5);
  ctx.lineTo(-14.5, 0);
  ctx.closePath();
  ctx.fill();

  // Brass bow spear accent
  ctx.fillStyle = '#f2bc5e';
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(10, -3.8);
  ctx.lineTo(10, 3.8);
  ctx.closePath();
  ctx.fill();

  // Illuminated cyan bridge canopy
  ctx.fillStyle = '#58fff0';
  ctx.shadowColor = '#45eedd';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.ellipse(6.5, 0, 7, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Wingtip navigation strobes
  const strobe = 0.55 + 0.45 * Math.sin(time * 6.5);
  ctx.fillStyle = `rgba(255, 104, 92, ${strobe})`;
  ctx.beginPath();
  ctx.arc(-11, -20, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(94, 242, 180, ${strobe})`;
  ctx.beginPath();
  ctx.arc(-11, 20, 2.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// HUD exclusion zones so off-screen screen-edge chevrons NEVER clip or collide with cockpit panels!
function overlapsHudPanel(ix, iy) {
  if (ix < 390 && iy < 260) return true; // Top-Left Telemetry + Alert
  if (ix > VIEW_WIDTH - 325 && iy < 290) return true; // Top-Right Radar
  if (ix < 550 && iy > VIEW_HEIGHT - 225) return true; // Bottom-Left Log
  if (ix > VIEW_WIDTH - 615 && iy > VIEW_HEIGHT - 155) return true; // Bottom-Right Actions
  return false;
}

export function renderSpaceScene(ctx, state, assets) {
  const { ship, galaxy, scanner, camera, time, nearestBody } = state;

  // 1. Dynamic zone-blended volumetric nebula skybox (Inner Haven <-> Abyssal Veil)
  const camR = Math.hypot(camera.x, camera.y);
  const abyssMix = clamp((camR - 2050) / 1350, 0, 1);
  ctx.drawImage(assets.nebulaInner, 0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  if (abyssMix > 0.01) {
    ctx.save();
    ctx.globalAlpha = abyssMix;
    ctx.drawImage(assets.nebulaAbyss, 0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.restore();
  }

  // 2. Parallax 3-tier starfield with crisp diffraction spikes on bright stars
  for (const st of galaxy.stars) {
    const sx = ((st.x - camera.x * st.parallax) % VIEW_WIDTH + VIEW_WIDTH) % VIEW_WIDTH;
    const sy = ((st.y - camera.y * st.parallax) % VIEW_HEIGHT + VIEW_HEIGHT) % VIEW_HEIGHT;
    const tw = 0.66 + 0.34 * Math.sin(time * 2.0 + st.twinkle);
    ctx.globalAlpha = st.alpha * tw;
    ctx.fillStyle = st.color;
    ctx.beginPath();
    ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
    ctx.fill();

    if (st.spike) {
      const sp = st.r * 3.8 * tw;
      ctx.strokeStyle = st.color;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(sx - sp, sy);
      ctx.lineTo(sx + sp, sy);
      ctx.moveTo(sx, sy - sp);
      ctx.lineTo(sx, sy + sp);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Subtle motion-parallax space dust streaks proving real Newtonian velocity & drift!
  const spd = Math.hypot(ship.vx, ship.vy);
  if (spd > 55) {
    ctx.save();
    const len = clamp(spd * 0.12, 8, 34);
    const nx = ship.vx / spd;
    const ny = ship.vy / spd;
    ctx.strokeStyle = 'rgba(188, 232, 255, 0.22)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 22; i++) {
      const px = (((i * 211.7 - camera.x * 0.55) % VIEW_WIDTH) + VIEW_WIDTH) % VIEW_WIDTH;
      const py = (((i * 157.3 - camera.y * 0.55) % VIEW_HEIGHT) + VIEW_HEIGHT) % VIEW_HEIGHT;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - nx * len, py - ny * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  // World-space transform
  ctx.save();
  ctx.translate(VIEW_WIDTH / 2 - camera.x, VIEW_HEIGHT / 2 - camera.y);

  // 3. Engraved Brass Celestial Astrolabe Meridian Spokes & Zone Arcs
  ctx.strokeStyle = 'rgba(242, 188, 94, 0.075)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 280, Math.sin(a) * 280);
    ctx.lineTo(Math.cos(a) * 4700, Math.sin(a) * 4700);
    ctx.stroke();
  }
  for (const z of ZONES) {
    if (z.maxR > 4650) continue;
    ctx.strokeStyle = `${z.color}2a`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([14, 16]);
    ctx.beginPath();
    ctx.arc(0, 0, z.maxR, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Plotted multi-hop route vectors in world space
  if (galaxy.selectedRoute.length > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(242, 188, 94, 0.52)';
    ctx.lineWidth = 2;
    ctx.setLineDash([9, 9]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    for (const id of galaxy.selectedRoute) {
      const b = galaxy.bodies.find((x) => x.id === id);
      if (b) ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 4. Radiant Aurelia Binary Star & Ion Storm Eddies
  drawBinaryStar(ctx, galaxy.star, time);
  for (const st of galaxy.storms ?? []) {
    if (Math.abs(st.x - camera.x) > VIEW_WIDTH * 0.9 || Math.abs(st.y - camera.y) > VIEW_HEIGHT * 0.9) continue;
    drawIonStorm(ctx, st, time);
  }

  // 5. 3D-Shaded Tumbling Asteroids
  for (const ast of galaxy.asteroids) {
    if (Math.abs(ast.x - camera.x) > VIEW_WIDTH * 0.7 || Math.abs(ast.y - camera.y) > VIEW_HEIGHT * 0.7) continue;
    const sp = assets.asteroidSprites[ast.variant % assets.asteroidSprites.length];
    if (!sp) continue;
    ctx.save();
    ctx.translate(ast.x, ast.y);
    ctx.rotate(ast.rot + time * ast.spin);
    const sz = ast.r * 2.15;
    ctx.drawImage(sp, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
  }

  // 6. Planets (with moons), Shadow-Ringed Gas Giants, Dockyards, Shattered Derelicts & Singularity Spire
  for (const b of galaxy.bodies) {
    if (Math.abs(b.x - camera.x) > VIEW_WIDTH * 0.88 || Math.abs(b.y - camera.y) > VIEW_HEIGHT * 0.88) continue;
    const biome = BIOMES[b.biome] ?? BIOMES.oceanic;

    // Brass-and-atmosphere gravity well slingshot contour
    if (b.gravity > 14000) {
      ctx.strokeStyle = `${biome.atmo}28`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 9]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 2.25, 0, Math.PI * 2);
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
    } else if (b.kind === 'depot') {
      drawDockyard(ctx, b, time);
    } else if (b.kind === 'derelict') {
      drawDerelictMegastructure(ctx, b, time);
    } else if (b.kind === 'spire') {
      drawSingularitySpire(ctx, b, time);
    }

    // Orbiting moonlet (adds rich planetary scale & sense of place!)
    if (b.moon) {
      const mAng = time * b.moon.speed + b.moon.phase;
      const mx = b.x + Math.cos(mAng) * b.moon.orbitR;
      const my = b.y + Math.sin(mAng) * b.moon.orbitR;
      ctx.strokeStyle = 'rgba(200, 224, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.moon.orbitR, 0, Math.PI * 2);
      ctx.stroke();

      const mg = ctx.createRadialGradient(mx - b.moon.r * 0.35, my - b.moon.r * 0.35, 1, mx, my, b.moon.r);
      mg.addColorStop(0, '#ffffff');
      mg.addColorStop(0.5, b.moon.color);
      mg.addColorStop(1, '#1a2438');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mx, my, b.moon.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Diegetic orbital lock ring & nameplate
    const isNear = nearestBody && nearestBody.id === b.id;
    const tagY = b.y + b.radius + (b.ringRadius ? 26 : 18);

    if (isNear) {
      ctx.strokeStyle = 'rgba(242, 188, 94, 0.88)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius + 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const title = b.discovered || b.scanned ? b.name.toUpperCase() : 'UNIDENTIFIED SIGNAL';
    const sub = b.kind === 'depot'
      ? 'REFUEL · REFIT [E]'
      : b.landable
        ? b.harvested
          ? 'SURVEYED'
          : b.relic ? 'LANDABLE · RELIC SIGNAL [E]' : 'LANDABLE WORLD [E]'
        : b.kind === 'spire'
          ? b.harvested ? 'PRIME CORE CLAIMED' : 'PRIME RELIC CORE [E]'
          : b.scanned ? 'SCANNED' : 'PULSE SCAN [SPACE]';

    ctx.font = '700 12px "Bahnschrift", "Segoe UI", sans-serif';
    const wTitle = ctx.measureText(title).width;
    ctx.font = '700 10px "Cascadia Code", monospace';
    const wSub = ctx.measureText(sub).width;
    const boxW = Math.max(wTitle, wSub) + 20;

    ctx.fillStyle = 'rgba(6, 12, 26, 0.84)';
    ctx.strokeStyle = isNear ? '#f2bc5e' : b.relic && !b.harvested ? 'rgba(209, 139, 255, 0.65)' : 'rgba(69, 238, 221, 0.42)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(b.x - boxW / 2, tagY, boxW, 33, 4);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6e2';
    ctx.font = '700 12px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(title, b.x, tagY + 14);
    ctx.fillStyle = b.relic && !b.harvested ? '#d89cff' : b.kind === 'depot' ? '#f2bc5e' : '#45eedd';
    ctx.font = '700 10px "Cascadia Code", monospace';
    ctx.fillText(sub, b.x, tagY + 27);
  }

  // 7. Curved Newtonian Orbital / Slingshot Trajectory Arc (emerald-gold when gaining slingshot boost!)
  if (spd > 14) {
    const pts = predictTrajectory(ship, galaxy, 28, 0.13);
    ctx.save();
    if (pts.length > 2) {
      const hasSling = pts.some((p) => p.sling);
      ctx.strokeStyle = hasSling ? 'rgba(94, 242, 178, 0.52)' : 'rgba(242, 188, 94, 0.40)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      for (const p of pts) ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let i = 0; i < pts.length; i += 2) {
        const frac = 1 - i / pts.length;
        ctx.fillStyle = pts[i].sling
          ? `rgba(110, 255, 198, ${frac * 0.92})`
          : `rgba(242, 188, 94, ${frac * 0.82})`;
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, 2.0 + frac * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hasSling) {
        const mid = pts[Math.min(pts.length - 1, 7)];
        const screenX = mid.x - camera.x + VIEW_WIDTH / 2;
        const screenY = mid.y - camera.y + VIEW_HEIGHT / 2;
        if (screenX > 360 && screenX < 940 && screenY > 120 && screenY < 640) {
          ctx.font = '800 10.5px "Cascadia Code", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#7dffcb';
          ctx.fillText('GRAV SLINGSHOT +ΔV', mid.x, mid.y - 12);
        }
      }
    }
    ctx.restore();
  }

  // Autopilot target reticle
  if (ship.autopilot) {
    ctx.strokeStyle = 'rgba(69, 238, 221, 0.84)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ship.autopilot.x, ship.autopilot.y, 14 + Math.sin(time * 5) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 8. Crisp Luminous Harmonic Pulse Scan Wavefront (sharp rim, never washes out scene!)
  for (const w of scanner.waves) {
    const bandIn = Math.max(2, w.r - 24);
    const wg = ctx.createRadialGradient(w.x, w.y, bandIn, w.x, w.y, w.r);
    wg.addColorStop(0, 'rgba(69, 238, 221, 0)');
    wg.addColorStop(0.72, `rgba(69, 238, 221, ${w.alpha * 0.14})`);
    wg.addColorStop(1, `rgba(150, 255, 246, ${w.alpha * 0.85})`);
    ctx.strokeStyle = `rgba(112, 255, 242, ${w.alpha * 0.95})`;
    ctx.lineWidth = 2.8;
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Brass Astrolabe compass ticks riding the pulse ring
    ctx.strokeStyle = `rgba(242, 188, 94, ${w.alpha * 0.78})`;
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + time * 0.35;
      ctx.beginPath();
      ctx.moveTo(w.x + Math.cos(a) * (w.r - 7), w.y + Math.sin(a) * (w.r - 7));
      ctx.lineTo(w.x + Math.cos(a) * (w.r + 7), w.y + Math.sin(a) * (w.r + 7));
      ctx.stroke();
    }
  }

  // Answering telemetry lock beams & return echo ripples!
  for (const lb of scanner.lockBeams ?? []) {
    const a = clamp(lb.life / lb.maxLife, 0, 1);
    ctx.save();
    ctx.strokeStyle = lb.color;
    ctx.globalAlpha = a * 0.72;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(lb.x1, lb.y1);
    ctx.lineTo(lb.x2, lb.y2);
    ctx.stroke();
    ctx.restore();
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

  // 9. S.S.V. Astrolabe Vessel
  drawAstrolabeShip(ctx, ship, time);

  // Solar Corona Scoop energy tether when skimming Aurelia
  if (ship.solarScooping) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 214, 112, 0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ship.x, ship.y);
    ctx.stroke();
    ctx.restore();
  }

  // 10. Floating World Telemetry Callouts (with dark contrast pill)
  for (const ft of scanner.floatingTexts) {
    const alpha = Math.min(1, ft.life / (ft.maxLife * 0.55));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 13px "Cascadia Code", monospace';
    const tw = ctx.measureText(ft.text).width + 16;
    ctx.fillStyle = 'rgba(5, 10, 24, 0.82)';
    ctx.strokeStyle = ft.color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(ft.x - tw / 2, ft.y - 14, tw, 22, 4);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y + 1);
    ctx.restore();
  }

  ctx.restore();

  // 11. Strict HUD-Safe & Planet-Safe Off-Screen Directional Waypoint Chevrons (ZERO overlaps!)
  const placedEdgeLabels = [];
  for (const b of galaxy.bodies) {
    if (!b.discovered) continue;
    const sx = b.x - camera.x + VIEW_WIDTH / 2;
    const sy = b.y - camera.y + VIEW_HEIGHT / 2;
    if (sx > 48 && sx < VIEW_WIDTH - 48 && sy > 48 && sy < VIEW_HEIGHT - 48) continue;

    const ang = Math.atan2(sy - VIEW_HEIGHT / 2, sx - VIEW_WIDTH / 2);
    const padX = VIEW_WIDTH / 2 - 58;
    const padY = VIEW_HEIGHT / 2 - 44;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const t = Math.min(Math.abs(padX / (cos || 1e-6)), Math.abs(padY / (sin || 1e-6)));
    const ix = VIEW_WIDTH / 2 + cos * t;
    const iy = VIEW_HEIGHT / 2 + sin * t;
    if (overlapsHudPanel(ix, iy)) continue;
    // Also skip if landing on top of an on-screen planet/ring or stacking onto an already placed edge marker!
    const hitsOnScreenBody = galaxy.bodies.some((ob) => {
      const ox = ob.x - camera.x + VIEW_WIDTH / 2;
      const oy = ob.y - camera.y + VIEW_HEIGHT / 2;
      const rr = (ob.ringRadius ?? ob.radius) + 38;
      return Math.hypot(ix - ox, iy - oy) < rr;
    });
    if (hitsOnScreenBody) continue;
    if (placedEdgeLabels.some((p) => Math.hypot(p.x - ix, p.y - iy) < 58)) continue;
    placedEdgeLabels.push({ x: ix, y: iy });

    const col = b.relic && !b.harvested ? '#d89cff' : b.kind === 'depot' ? '#f2bc5e' : '#45eedd';
    ctx.save();
    ctx.translate(ix, iy);
    ctx.rotate(ang);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const dAu = (dist(ship.x, ship.y, b.x, b.y) / 680).toFixed(1);
    const labelX = clamp(ix, 62, VIEW_WIDTH - 64);
    const labelY = iy > VIEW_HEIGHT - 60 ? iy - 12 : iy + 16;
    ctx.font = '700 10px "Cascadia Code", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(232, 242, 255, 0.90)';
    ctx.fillText(`${b.name.split(' ')[0]} ${dAu}AU`, labelX, labelY);
  }
}
