// Procedural offscreen-canvas texture synthesizer: dual-zone volumetric nebulae, 3D-lit planets
// with ocean specular & nightside glow, 3D-shaded asteroid sprites & bump-mapped crater terrain.
import { BIOMES, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { clamp, createRng, fbm2D, ridged2D, smoothstep } from './prng.js';

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

export function createNebulaBackdrop(seed = 42, theme = 'inner') {
  const c = document.createElement('canvas');
  c.width = VIEW_WIDTH;
  c.height = VIEW_HEIGHT;
  const ctx = c.getContext('2d');

  const isAbyss = theme === 'abyss';
  const baseGrad = ctx.createLinearGradient(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  if (isAbyss) {
    baseGrad.addColorStop(0, '#090418');
    baseGrad.addColorStop(0.45, '#130b2c');
    baseGrad.addColorStop(0.82, '#1d0d30');
    baseGrad.addColorStop(1, '#070513');
  } else {
    baseGrad.addColorStop(0, '#040816');
    baseGrad.addColorStop(0.45, '#09142b');
    baseGrad.addColorStop(0.8, '#13132d');
    baseGrad.addColorStop(1, '#060916');
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  const clouds = isAbyss
    ? [
        { x: 240, y: 220, r: 470, c0: 'rgba(138, 62, 224, 0.28)', c1: 'rgba(28, 10, 62, 0)' },
        { x: 980, y: 260, r: 510, c0: 'rgba(226, 126, 62, 0.22)', c1: 'rgba(66, 24, 18, 0)' },
        { x: 740, y: 610, r: 480, c0: 'rgba(54, 178, 206, 0.20)', c1: 'rgba(10, 32, 54, 0)' },
        { x: 540, y: 340, r: 540, c0: 'rgba(176, 84, 214, 0.16)', c1: 'rgba(24, 8, 52, 0)' },
      ]
    : [
        { x: 220, y: 180, r: 480, c0: 'rgba(245, 168, 72, 0.20)', c1: 'rgba(64, 34, 12, 0)' },
        { x: 960, y: 250, r: 500, c0: 'rgba(38, 165, 186, 0.24)', c1: 'rgba(10, 42, 74, 0)' },
        { x: 760, y: 630, r: 440, c0: 'rgba(148, 78, 212, 0.22)', c1: 'rgba(42, 18, 80, 0)' },
        { x: 180, y: 650, r: 380, c0: 'rgba(42, 185, 168, 0.15)', c1: 'rgba(8, 30, 42, 0)' },
        { x: 640, y: 360, r: 520, c0: 'rgba(64, 96, 188, 0.15)', c1: 'rgba(12, 18, 42, 0)' },
      ];

  for (const cl of clouds) {
    const g = ctx.createRadialGradient(cl.x, cl.y, 12, cl.x, cl.y, cl.r);
    g.addColorStop(0, cl.c0);
    g.addColorStop(1, cl.c1);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }

  // Domain-warped painterly cosmic dust filaments across diagonal sky plane
  const smallW = 320;
  const smallH = 200;
  const dust = document.createElement('canvas');
  dust.width = smallW;
  dust.height = smallH;
  const dctx = dust.getContext('2d');
  const img = dctx.createImageData(smallW, smallH);
  const px = img.data;
  const sOff = isAbyss ? 177 : 0;

  for (let y = 0; y < smallH; y++) {
    for (let x = 0; x < smallW; x++) {
      const nx = x / 56;
      const ny = y / 56;
      const warp = fbm2D(nx + 3.7, ny - 2.1, seed + 13 + sOff, 3);
      const v = fbm2D(nx + warp * 1.55, ny + warp * 1.2, seed + 59 + sOff, 4);
      const ridge = Math.pow(clamp((v - 0.39) * 2.25, 0, 1), 1.65);
      const band = Math.exp(-Math.pow((y / smallH - 0.54 + (x / smallW - 0.5) * 0.36) * 2.6, 2));
      const a = clamp(ridge * band * 128, 0, 118);
      const idx = (y * smallW + x) * 4;
      const t = clamp(x / smallW, 0, 1);
      if (isAbyss) {
        px[idx] = Math.round(158 + t * 88);
        px[idx + 1] = Math.round(74 + (1 - t) * 78);
        px[idx + 2] = Math.round(235 - t * 65);
      } else {
        px[idx] = Math.round(64 + (1 - t) * 165);
        px[idx + 1] = Math.round(138 + t * 72);
        px[idx + 2] = Math.round(178 + t * 62);
      }
      px[idx + 3] = Math.round(a);
    }
  }
  dctx.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(dust, 0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.restore();

  return c;
}

export function createPlanetSprite(body) {
  const biome = BIOMES[body.biome] ?? BIOMES.oceanic;
  const pad = 34;
  const r = body.radius;
  const size = Math.ceil((r + pad) * 2);
  const cx = size / 2;
  const cy = size / 2;

  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  // Light direction pointing from central Aurelia Binary Star toward this planet
  const starAng = Math.atan2(-body.y, -body.x);
  const lx = Math.cos(starAng) * 0.84;
  const ly = Math.sin(starAng) * 0.84;
  const lz = 0.54;

  // Directional atmospheric outer glow (brighter on sunlit hemisphere!)
  const halo = ctx.createRadialGradient(
    cx + lx * r * 0.22,
    cy + ly * r * 0.22,
    r * 0.78,
    cx,
    cy,
    r + pad,
  );
  halo.addColorStop(0, `${biome.atmo}88`);
  halo.addColorStop(0.52, `${biome.atmo}2a`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r + pad, 0, Math.PI * 2);
  ctx.fill();

  const dSize = Math.ceil(r * 2);
  const sphere = document.createElement('canvas');
  sphere.width = dSize;
  sphere.height = dSize;
  const sctx = sphere.getContext('2d');
  const img = sctx.createImageData(dSize, dSize);
  const data = img.data;

  const cBase = hexToRgb(biome.base);
  const cMid = hexToRgb(biome.mid);
  const cHigh = hexToRgb(biome.high);
  const cAcc = hexToRgb(biome.accent);
  const cAtmo = hexToRgb(biome.atmo);

  const isGas = body.kind === 'gasGiant';
  const seed = body.seed;

  // Half-vector for crisp ocean/ice specular glint
  const hx = lx;
  const hy = ly;
  const hz = lz + 1;
  const hLen = Math.hypot(hx, hy, hz) || 1;
  const hnx = hx / hLen;
  const hny = hy / hLen;
  const hnz = hz / hLen;

  for (let py = 0; py < dSize; py++) {
    const dy = (py + 0.5 - r) / r;
    for (let px = 0; px < dSize; px++) {
      const dx = (px + 0.5 - r) / r;
      const rr = dx * dx + dy * dy;
      if (rr > 1) continue;
      const dz = Math.sqrt(1 - rr);

      const u = Math.atan2(dx, dz) * 1.4;
      const v = Math.asin(clamp(dy, -1, 1)) * 1.4;

      let rgb;
      let specAmt = 0;
      if (isGas) {
        const turb = fbm2D(u * 2.1, v * 3.9, seed, 4) * 0.45;
        const band = 0.5 + 0.5 * Math.sin((v * 5.6 + turb * 4.8) * Math.PI);
        const storm = fbm2D(u * 4.6 + 3.1, v * 4.8, seed + 29, 3);
        const vortex = Math.exp(-Math.pow((u - 0.35) * 2.8, 2) - Math.pow((v + 0.25) * 4.2, 2));
        rgb = band < 0.5 ? mixRgb(cBase, cMid, band * 2) : mixRgb(cMid, cHigh, (band - 0.5) * 2);
        if (storm > 0.64) rgb = mixRgb(rgb, cAcc, (storm - 0.64) * 2.2);
        if (vortex > 0.2) rgb = mixRgb(rgb, cAcc, vortex * 0.62);
      } else {
        const elev = fbm2D(u * 2.3 + 2.1, v * 2.3 - 1.4, seed, 4);
        const detail = fbm2D(u * 6.8, v * 6.8, seed + 71, 3);
        const h = elev * 0.76 + detail * 0.24;
        if (h < 0.47) {
          rgb = mixRgb(cBase, cMid, h / 0.47);
          if (body.biome === 'oceanic' || body.biome === 'glacier') specAmt = 0.58;
        } else if (h < 0.69) {
          rgb = mixRgb(cMid, cHigh, (h - 0.47) / 0.22);
        } else {
          rgb = mixRgb(cHigh, cAcc, clamp((h - 0.69) / 0.31, 0, 1));
        }

        // Swirling cloud wisps + faint drop shadow on habitable/oceanic worlds
        if (body.biome === 'oceanic' || body.biome === 'spore' || body.biome === 'glacier') {
          const cloudSh = fbm2D(u * 3.0 + 7.12, v * 4.5 + 0.08, seed + 131, 3);
          if (cloudSh > 0.61) rgb = mixRgb(rgb, [8, 16, 28], clamp((cloudSh - 0.61) * 1.1, 0, 0.32));
          const cloud = fbm2D(u * 3.0 + 7.2, v * 4.5, seed + 131, 3);
          if (cloud > 0.58) {
            rgb = mixRgb(rgb, [242, 250, 255], clamp((cloud - 0.58) * 2.35, 0, 0.80));
            specAmt *= 0.2;
          }
        }
      }

      const ndl = dx * lx + dy * ly + dz * lz;
      const terminator = smoothstep(-0.26, 0.65, ndl);
      const lit = 0.11 + terminator * 1.08;
      const fresnel = Math.pow(1 - dz, 2.5);
      const rimSun = 0.22 + 0.78 * clamp(ndl + 0.35, 0, 1);

      let rOut = rgb[0] * lit + cAtmo[0] * fresnel * 0.78 * rimSun;
      let gOut = rgb[1] * lit + cAtmo[1] * fresnel * 0.78 * rimSun;
      let bOut = rgb[2] * lit + cAtmo[2] * fresnel * 0.78 * rimSun;

      if (specAmt > 0 && ndl > 0) {
        const ndh = clamp(dx * hnx + dy * hny + dz * hnz, 0, 1);
        const sp = Math.pow(ndh, 22) * specAmt;
        rOut += 255 * sp;
        gOut += 248 * sp;
        bOut += 225 * sp;
      }

      // Luminous bioluminescent coral / molten lava fissures on dark night hemisphere
      if (!isGas && ndl < 0.12) {
        const vein = ridged2D(u * 5.2, v * 5.2, seed + 199, 2);
        if (vein > 0.76) {
          const glow = (vein - 0.76) * 4.2 * clamp(0.24 - ndl, 0, 1);
          rOut += cAcc[0] * glow * 0.85;
          gOut += cAcc[1] * glow * 0.85;
          bOut += cAcc[2] * glow * 0.85;
        }
      }

      const idx = (py * dSize + px) * 4;
      const edgeAlpha = rr > 0.96 ? clamp((1 - rr) / 0.04, 0, 1) : 1;
      data[idx] = clamp(Math.round(rOut), 0, 255);
      data[idx + 1] = clamp(Math.round(gOut), 0, 255);
      data[idx + 2] = clamp(Math.round(bOut), 0, 255);
      data[idx + 3] = Math.round(edgeAlpha * 255);
    }
  }
  sctx.putImageData(img, 0, 0);
  ctx.drawImage(sphere, cx - r, cy - r);

  return c;
}

export function createAsteroidSprites(seed = 42) {
  const sprites = [];
  for (let v = 0; v < 6; v++) {
    const rng = createRng(seed * 41 + v * 173 + 9);
    const size = 48;
    const half = size / 2;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const hasMineral = v % 2 === 1;

    // Shape harmonic coefficients for craggy asymmetric silhouette
    const h1 = 0.14 + rng() * 0.10;
    const h2 = 0.09 + rng() * 0.08;
    const p1 = rng() * Math.PI * 2;
    const p2 = rng() * Math.PI * 2;

    for (let y = 0; y < size; y++) {
      const dy = (y + 0.5 - half) / (half - 4);
      for (let x = 0; x < size; x++) {
        const dx = (x + 0.5 - half) / (half - 4);
        const ang = Math.atan2(dy, dx);
        const radLim = 0.84 + h1 * Math.cos(ang * 3 + p1) + h2 * Math.sin(ang * 5 + p2);
        const rr = Math.hypot(dx, dy) / radLim;
        if (rr > 1) continue;

        const dz = Math.sqrt(Math.max(0.02, 1 - rr * rr));
        const n = fbm2D(dx * 2.8 + v * 5, dy * 2.8 - v * 3, seed + 500 + v, 3);
        const ndl = clamp(dx * -0.68 + dy * -0.52 + dz * 0.52, -0.4, 1);
        const lit = clamp(0.18 + (ndl + 0.25) * 0.82 * (0.72 + n * 0.55), 0.14, 1.25);

        let rCol = 108 * lit;
        let gCol = 114 * lit;
        let bCol = 132 * lit;
        if (hasMineral && n > 0.67) {
          const m = (n - 0.67) * 3.0;
          rCol = clamp(rCol + 50 * m, 0, 255);
          gCol = clamp(gCol + 215 * m, 0, 255);
          bCol = clamp(bCol + 220 * m, 0, 255);
        }

        const idx = (y * size + x) * 4;
        const a = rr > 0.90 ? clamp((1 - rr) / 0.10, 0, 1) : 1;
        data[idx] = clamp(Math.round(rCol), 0, 255);
        data[idx + 1] = clamp(Math.round(gCol), 0, 255);
        data[idx + 2] = clamp(Math.round(bCol), 0, 255);
        data[idx + 3] = Math.round(a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    sprites.push(c);
  }
  return sprites;
}

export function createSurfaceTerrainCanvas(body, craters) {
  const biome = BIOMES[body.biome] ?? BIOMES.volcanic;
  const c = document.createElement('canvas');
  c.width = VIEW_WIDTH;
  c.height = VIEW_HEIGHT;
  const ctx = c.getContext('2d');

  // True 3D bump-mapped terrain (640x400): craters & geological fissures carved directly into elevation!
  const w = 640;
  const h = 400;
  const scaleX = VIEW_WIDTH / w;
  const scaleY = VIEW_HEIGHT / h;
  const elev = new Float32Array(w * h);
  const fissure = new Float32Array(w * h);
  const seedBase = body.seed * 7 + 19;

  for (let y = 0; y < h; y++) {
    const wy = y * scaleY;
    for (let x = 0; x < w; x++) {
      const wx = x * scaleX;
      const nx = x / 94;
      const ny = y / 94;
      let e = fbm2D(nx, ny, seedBase, 4) * 0.72 + ridged2D(nx * 1.45, ny * 1.45, seedBase + 41, 3) * 0.28;

      // Carve impact craters cleanly into heightmap: bowl depression + raised sunlit ejecta rim!
      for (let i = 0; i < craters.length; i++) {
        const cr = craters[i];
        const dx = wx - cr.x;
        const dy = wy - cr.y;
        const rLim = cr.r * 1.32;
        if (Math.abs(dx) > rLim || Math.abs(dy) > rLim) continue;
        const d = Math.hypot(dx, dy) / cr.r;
        if (d < 1.32) {
          if (d < 0.84) {
            const bowl = Math.cos((d / 0.84) * Math.PI * 0.5);
            e -= bowl * bowl * 0.26 * cr.depth;
          }
          const rim = Math.exp(-Math.pow((d - 0.96) / 0.16, 2));
          e += rim * 0.13 * cr.depth;
        }
      }

      const idx = y * w + x;
      elev[idx] = e;
      // Geological fissure veins (molten lava rivers on volcanic, coral channels on oceanic, etc.)
      const warp = fbm2D(nx * 1.6, ny * 1.6, seedBase + 89, 2) * 0.45;
      const crack = ridged2D(nx * 2.1 + warp, ny * 2.1 - warp, seedBase + 151, 3);
      fissure[idx] = crack;
    }
  }

  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const tctx = tmp.getContext('2d');
  const img = tctx.createImageData(w, h);
  const px = img.data;

  const cBase = hexToRgb(biome.surfaceBase ?? biome.base);
  const cLand = hexToRgb(biome.surfaceLand ?? biome.mid);
  const cRidge = hexToRgb(biome.surfaceRidge ?? biome.high);
  const cAcc = hexToRgb(biome.accent);
  const cFis = hexToRgb(biome.fissureColor ?? biome.accent);

  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - 1);
    const y1 = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - 1);
      const x1 = Math.min(w - 1, x + 1);
      const i = y * w + x;
      const e = elev[i];
      const dx = elev[y * w + x1] - elev[y * w + x0];
      const dy = elev[y1 * w + x] - elev[y0 * w + x];

      // Low-angle dramatic sun lighting from upper-left (-0.72, -0.58)
      const slopeShade = clamp(0.86 - dx * 6.8 - dy * 5.6, 0.36, 1.54);
      const eClamped = clamp(e, 0, 1);
      let rgb = eClamped < 0.48
        ? mixRgb(cBase, cLand, eClamped / 0.48)
        : mixRgb(cLand, cRidge, (eClamped - 0.48) / 0.52);

      // Subtle cartographic topographic contour hairline
      const bandFrac = ((eClamped * 12.0) % 1 + 1) % 1;
      if (bandFrac < 0.036) {
        rgb = mixRgb(rgb, cAcc, 0.19);
      }

      let rOut = rgb[0] * slopeShade;
      let gOut = rgb[1] * slopeShade;
      let bOut = rgb[2] * slopeShade;

      // Glowing subterranean fissures along deep valleys (lava rivers / glowing trenches)
      const f = fissure[i];
      if (f > 0.78 && e < 0.58) {
        const glow = smoothstep(0.78, 0.94, f) * smoothstep(0.58, 0.30, e);
        rOut += cFis[0] * glow * 1.45;
        gOut += cFis[1] * glow * 1.05;
        bOut += cFis[2] * glow * 0.78;
      }

      const o = i * 4;
      px[o] = clamp(Math.round(rOut), 0, 255);
      px[o + 1] = clamp(Math.round(gOut), 0, 255);
      px[o + 2] = clamp(Math.round(bOut), 0, 255);
      px[o + 3] = 255;
    }
  }
  tctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(tmp, 0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Subtle warm atmospheric corner sheen & deep edge vignette
  const sheen = ctx.createLinearGradient(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  sheen.addColorStop(0, `${biome.atmo}18`);
  sheen.addColorStop(0.5, 'rgba(0,0,0,0)');
  sheen.addColorStop(1, 'rgba(3, 5, 14, 0.42)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  const vig = ctx.createRadialGradient(VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.38, VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_WIDTH * 0.66);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(3, 6, 14, 0.58)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  return c;
}
