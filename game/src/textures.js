// Procedural offscreen-canvas texture synthesizer: volumetric nebula skybox, 3D-lit planets & alien surface maps.
import { BIOMES, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { clamp, fbm2D } from './prng.js';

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

export function createNebulaBackdrop(seed = 42) {
  const c = document.createElement('canvas');
  c.width = VIEW_WIDTH;
  c.height = VIEW_HEIGHT;
  const ctx = c.getContext('2d');

  // Deep celestial gradient
  const baseGrad = ctx.createLinearGradient(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  baseGrad.addColorStop(0, '#050918');
  baseGrad.addColorStop(0.45, '#0b1429');
  baseGrad.addColorStop(0.8, '#13122a');
  baseGrad.addColorStop(1, '#070a16');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Soft volumetric nebula clouds (layered radial blooms + FBM wisps)
  const clouds = [
    { x: 260, y: 210, r: 440, c0: 'rgba(34, 140, 165, 0.20)', c1: 'rgba(10, 42, 74, 0)' },
    { x: 960, y: 270, r: 460, c0: 'rgba(218, 128, 56, 0.17)', c1: 'rgba(92, 42, 18, 0)' },
    { x: 760, y: 620, r: 420, c0: 'rgba(136, 72, 198, 0.18)', c1: 'rgba(42, 18, 80, 0)' },
    { x: 180, y: 640, r: 360, c0: 'rgba(48, 180, 160, 0.12)', c1: 'rgba(8, 30, 42, 0)' },
    { x: 640, y: 360, r: 520, c0: 'rgba(65, 92, 175, 0.12)', c1: 'rgba(12, 18, 42, 0)' },
  ];
  for (const cl of clouds) {
    const g = ctx.createRadialGradient(cl.x, cl.y, 10, cl.x, cl.y, cl.r);
    g.addColorStop(0, cl.c0);
    g.addColorStop(1, cl.c1);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }

  // Painterly dust filament band diagonal across frame
  const smallW = 320;
  const smallH = 200;
  const dust = document.createElement('canvas');
  dust.width = smallW;
  dust.height = smallH;
  const dctx = dust.getContext('2d');
  const img = dctx.createImageData(smallW, smallH);
  const px = img.data;
  for (let y = 0; y < smallH; y++) {
    for (let x = 0; x < smallW; x++) {
      const nx = x / 62;
      const ny = y / 62;
      const warp = fbm2D(nx + 4.1, ny - 2.3, seed + 13, 3);
      const v = fbm2D(nx + warp * 1.4, ny + warp * 1.1, seed + 59, 4);
      const ridge = Math.pow(clamp((v - 0.42) * 2.1, 0, 1), 1.8);
      const band = Math.exp(-Math.pow((y / smallH - 0.56 + (x / smallW - 0.5) * 0.35) * 2.9, 2));
      const a = clamp(ridge * band * 105, 0, 96);
      const idx = (y * smallW + x) * 4;
      const warm = clamp(x / smallW, 0, 1);
      px[idx] = Math.round(52 + warm * 175);
      px[idx + 1] = Math.round(135 + (1 - warm) * 65);
      px[idx + 2] = Math.round(190 + (1 - warm) * 45);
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
  const pad = 26;
  const r = body.radius;
  const size = Math.ceil((r + pad) * 2);
  const cx = size / 2;
  const cy = size / 2;

  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  // Atmospheric outer bloom
  const halo = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r + pad);
  halo.addColorStop(0, `${biome.atmo}66`);
  halo.addColorStop(0.55, `${biome.atmo}22`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r + pad, 0, Math.PI * 2);
  ctx.fill();

  // Pixel-level spherical shader for unmistakable handcrafted planetary surface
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

  // Light direction pointing from central star toward this planet
  const starAng = Math.atan2(-body.y, -body.x);
  const lx = Math.cos(starAng) * 0.82;
  const ly = Math.sin(starAng) * 0.82;
  const lz = 0.57;

  const isGas = body.kind === 'gasGiant';
  const seed = body.seed;

  for (let py = 0; py < dSize; py++) {
    const dy = (py + 0.5 - r) / r;
    for (let px = 0; px < dSize; px++) {
      const dx = (px + 0.5 - r) / r;
      const rr = dx * dx + dy * dy;
      if (rr > 1) continue;
      const dz = Math.sqrt(1 - rr);

      // Spherical UV mapping for realistic curvature
      const u = Math.atan2(dx, dz) * 1.35;
      const v = Math.asin(clamp(dy, -1, 1)) * 1.35;

      let rgb;
      if (isGas) {
        const turb = fbm2D(u * 2.2, v * 3.8, seed, 4) * 0.42;
        const band = 0.5 + 0.5 * Math.sin((v * 5.2 + turb * 4.5) * Math.PI);
        const storm = fbm2D(u * 4.5 + 3.1, v * 4.5, seed + 29, 3);
        rgb = band < 0.5 ? mixRgb(cBase, cMid, band * 2) : mixRgb(cMid, cHigh, (band - 0.5) * 2);
        if (storm > 0.68) rgb = mixRgb(rgb, cAcc, (storm - 0.68) * 2.1);
      } else {
        const elev = fbm2D(u * 2.4 + 2.1, v * 2.4 - 1.4, seed, 4);
        const detail = fbm2D(u * 6.5, v * 6.5, seed + 71, 3);
        const h = elev * 0.78 + detail * 0.22;
        if (h < 0.46) rgb = mixRgb(cBase, cMid, h / 0.46);
        else if (h < 0.68) rgb = mixRgb(cMid, cHigh, (h - 0.46) / 0.22);
        else rgb = mixRgb(cHigh, cAcc, clamp((h - 0.68) / 0.32, 0, 1));

        // Wispy cloud layer on oceanic/spore/glacier worlds
        if (body.biome === 'oceanic' || body.biome === 'spore' || body.biome === 'glacier') {
          const cloud = fbm2D(u * 3.1 + 7.2, v * 4.6, seed + 131, 3);
          if (cloud > 0.6) {
            rgb = mixRgb(rgb, [235, 248, 255], clamp((cloud - 0.6) * 2.2, 0, 0.72));
          }
        }
      }

      // Lambertian terminator lighting + ambient cosmic bounce + Fresnel atmospheric rim
      const ndl = dx * lx + dy * ly + dz * lz;
      const lit = clamp(ndl * 1.15 + 0.16, 0.12, 1.15);
      const fresnel = Math.pow(1 - dz, 2.7);
      let rOut = rgb[0] * lit + cAtmo[0] * fresnel * 0.62;
      let gOut = rgb[1] * lit + cAtmo[1] * fresnel * 0.62;
      let bOut = rgb[2] * lit + cAtmo[2] * fresnel * 0.62;

      // Subtle bioluminescent / lava glow on the dark terminator side!
      if (!isGas && ndl < 0.08) {
        const vein = fbm2D(u * 8.2, v * 8.2, seed + 199, 2);
        if (vein > 0.74) {
          const glow = (vein - 0.74) * 3.2 * clamp(0.2 - ndl, 0, 1);
          rOut += cAcc[0] * glow * 0.75;
          gOut += cAcc[1] * glow * 0.75;
          bOut += cAcc[2] * glow * 0.75;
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

export function createSurfaceTerrainCanvas(body, craters) {
  const biome = BIOMES[body.biome] ?? BIOMES.volcanic;
  const c = document.createElement('canvas');
  c.width = VIEW_WIDTH;
  c.height = VIEW_HEIGHT;
  const ctx = c.getContext('2d');

  // Render high-detail topographic heightmap (640x400) for razor-sharp contour ridges & crater relief
  const w = 640;
  const h = 400;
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

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = x / 108;
      const ny = y / 108;
      const e = fbm2D(nx, ny, body.seed * 7 + 19, 4);
      const eDx = fbm2D(nx + 0.025, ny, body.seed * 7 + 19, 4) - e;
      const eDy = fbm2D(nx, ny + 0.025, body.seed * 7 + 19, 4) - e;
      const shade = clamp(0.88 - eDx * 12.5 - eDy * 11.0, 0.52, 1.36);

      let rgb = e < 0.48 ? mixRgb(cBase, cLand, e / 0.48) : mixRgb(cLand, cRidge, (e - 0.48) / 0.52);

      // Fine hairline topographic contour rings
      const bandFrac = (e * 13.0) % 1;
      if (bandFrac < 0.042) {
        rgb = mixRgb(rgb, cAcc, 0.24);
      }

      const idx = (y * w + x) * 4;
      px[idx] = clamp(Math.round(rgb[0] * shade), 0, 255);
      px[idx + 1] = clamp(Math.round(rgb[1] * shade), 0, 255);
      px[idx + 2] = clamp(Math.round(rgb[2] * shade), 0, 255);
      px[idx + 3] = 255;
    }
  }
  tctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(tmp, 0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Crisp sunlit crater rims & interior shadows
  for (const cr of craters) {
    ctx.save();
    const g = ctx.createRadialGradient(cr.x + cr.r * 0.18, cr.y + cr.r * 0.18, cr.r * 0.15, cr.x, cr.y, cr.r);
    g.addColorStop(0, 'rgba(4, 8, 18, 0.48)');
    g.addColorStop(0.78, 'rgba(6, 12, 24, 0.25)');
    g.addColorStop(0.94, `${biome.accent}35`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cr.x, cr.y, cr.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `${biome.accent}2c`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cr.x, cr.y, cr.r * 0.88, -Math.PI * 0.85, Math.PI * 0.18);
    ctx.stroke();
    ctx.restore();
  }

  // Soft perimeter atmospheric vignette
  const vig = ctx.createRadialGradient(VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.36, VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_WIDTH * 0.65);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(3, 6, 14, 0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  return c;
}
