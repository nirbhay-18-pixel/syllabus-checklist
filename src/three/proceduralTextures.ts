/**
 * Procedural 3D spherical planet, cloud, night-lights, and moon texture generators.
 * Samples 3D unit-sphere coordinates so equirectangular maps have zero longitudinal
 * seams and zero polar pinching.
 */

// Fast deterministic hash for 3D value noise
function hash3(x: number, y: number, z: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);

  const xf = fade(x - xi);
  const yf = fade(y - yi);
  const zf = fade(z - zi);

  const n000 = hash3(xi, yi, zi);
  const n100 = hash3(xi + 1, yi, zi);
  const n010 = hash3(xi, yi + 1, zi);
  const n110 = hash3(xi + 1, yi + 1, zi);
  const n001 = hash3(xi, yi, zi + 1);
  const n101 = hash3(xi + 1, yi, zi + 1);
  const n011 = hash3(xi, yi + 1, zi + 1);
  const n111 = hash3(xi + 1, yi + 1, zi + 1);

  const x00 = lerp(n000, n100, xf);
  const x10 = lerp(n010, n110, xf);
  const x01 = lerp(n001, n101, xf);
  const x11 = lerp(n011, n111, xf);

  const y0 = lerp(x00, x10, yf);
  const y1 = lerp(x01, x11, yf);

  return lerp(y0, y1, zf);
}

function fbm3(x: number, y: number, z: number, octaves: number): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise3(x * freq, y * freq, z * freq);
    norm += amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return value / norm;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export interface PlanetTextureBundle {
  albedoCanvas: HTMLCanvasElement;
  roughnessCanvas: HTMLCanvasElement;
  bumpCanvas: HTMLCanvasElement;
  nightCanvas: HTMLCanvasElement;
  cloudsCanvas: HTMLCanvasElement;
}

export function generateEarthTextures(width = 768, height = 384): PlanetTextureBundle {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const albedoData = albedoCtx.createImageData(width, height);

  const roughnessCanvas = document.createElement('canvas');
  roughnessCanvas.width = width;
  roughnessCanvas.height = height;
  const roughCtx = roughnessCanvas.getContext('2d')!;
  const roughData = roughCtx.createImageData(width, height);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const bumpData = bumpCtx.createImageData(width, height);

  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = width;
  nightCanvas.height = height;
  const nightCtx = nightCanvas.getContext('2d')!;
  const nightData = nightCtx.createImageData(width, height);

  const cloudsCanvas = document.createElement('canvas');
  cloudsCanvas.width = width;
  cloudsCanvas.height = height;
  const cloudsCtx = cloudsCanvas.getContext('2d')!;
  const cloudsData = cloudsCtx.createImageData(width, height);

  const seaLevel = 0.505;

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const phi = v * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const absLat = Math.abs(cosPhi);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const theta = u * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      // Subtle domain warp for realistic organic tectonic coastlines
      const warpX = fbm3(nx * 2.1 + 3.1, ny * 2.1 - 1.7, nz * 2.1 + 0.8, 3) * 0.55;
      const warpY = fbm3(nx * 2.1 - 2.3, ny * 2.1 + 4.2, nz * 2.1 - 1.1, 3) * 0.55;
      const warpZ = fbm3(nx * 2.1 + 1.4, ny * 2.1 - 3.5, nz * 2.1 + 2.9, 3) * 0.55;

      const cont = fbm3(
        (nx + warpX * 0.42) * 2.15 + 1.2,
        (ny + warpY * 0.42) * 2.15 - 0.6,
        (nz + warpZ * 0.42) * 2.15 + 2.1,
        5
      );
      const detail = fbm3(nx * 9.5 + 7.1, ny * 9.5 - 3.2, nz * 9.5 + 5.4, 3);
      const moisture = fbm3(nx * 3.4 - 4.5, ny * 3.4 + 2.2, nz * 3.4 + 6.7, 4);
      const ridge = 1 - Math.abs(noise3(nx * 11.2, ny * 11.2, nz * 11.2) * 2 - 1);

      const elevation = cont * 0.84 + detail * 0.16;
      const polarFactor = smoothstep(0.75, 0.90, absLat + (detail - 0.5) * 0.12);

      const idx = (y * width + x) * 4;
      let r = 0;
      let g = 0;
      let b = 0;
      let rough = 215;
      let bump = 128;
      let nr = 0;
      let ng = 0;
      let nb = 0;

      if (elevation < seaLevel) {
        const depth = clamp01((seaLevel - elevation) / 0.24);
        const shelf = smoothstep(0.0, 0.28, 1 - depth);

        // Realistic deep navy ocean with subtle coastal cyan-teal shelves
        r = lerp(4, 15, shelf);
        g = lerp(14, 44, shelf);
        b = lerp(34, 74, shelf);

        if (polarFactor > 0.35) {
          const ice = smoothstep(0.35, 0.85, polarFactor);
          r = lerp(r, 152, ice);
          g = lerp(g, 174, ice);
          b = lerp(b, 198, ice);
          rough = Math.round(lerp(66, 195, ice));
          bump = Math.round(lerp(116, 138, ice));
        } else {
          rough = Math.round(lerp(52, 78, shelf));
          bump = Math.round(115 + (detail - 0.5) * 8);
        }
      } else {
        const landH = clamp01((elevation - seaLevel) / 0.32);
        const desertBand = smoothstep(0.18, 0.32, absLat) * (1 - smoothstep(0.46, 0.62, absLat));
        const aridity = clamp01(desertBand * 1.05 + (0.55 - moisture) * 0.9);
        const mountain = smoothstep(0.42, 0.80, landH + ridge * 0.18);

        // Deep natural satellite forest/plains
        const vegR = lerp(16, 36, detail);
        const vegG = lerp(32, 54, detail);
        const vegB = lerp(28, 38, detail);

        // Restrained muted desert / ochre-stone
        const desR = lerp(74, 102, detail);
        const desG = lerp(64, 86, detail);
        const desB = lerp(52, 70, detail);

        r = lerp(vegR, desR, aridity * 0.68);
        g = lerp(vegG, desG, aridity * 0.68);
        b = lerp(vegB, desB, aridity * 0.68);

        // Rocky mountain peaks
        r = lerp(r, 68 + detail * 24, mountain * 0.72);
        g = lerp(g, 72 + detail * 24, mountain * 0.72);
        b = lerp(b, 80 + detail * 28, mountain * 0.72);

        // High altitude & polar snow caps
        const snow = Math.max(polarFactor, smoothstep(0.76, 0.92, landH + ridge * 0.12));
        r = lerp(r, 178, snow * 0.9);
        g = lerp(g, 194, snow * 0.9);
        b = lerp(b, 212, snow * 0.9);

        rough = Math.round(lerp(208, 240, landH));
        bump = Math.round(lerp(132, 248, clamp01(landH * 0.8 + ridge * 0.25)));

        // Night-side city lights clustered near coasts & temperate zones
        const coastal = 1 - smoothstep(0.0, 0.24, landH);
        const habitable = 1 - smoothstep(0.56, 0.74, absLat);
        const cluster = fbm3(nx * 18.0 - 1.2, ny * 18.0 + 3.4, nz * 18.0 - 2.1, 3);
        const sparkle = hash3(x * 7 + 13, y * 7 + 29, 91);
        const citySignal = coastal * habitable * smoothstep(0.56, 0.76, cluster) * (sparkle > 0.52 ? sparkle : 0.0);
        if (citySignal > 0.08) {
          const glow = clamp01(citySignal * 2.2);
          nr = Math.round(lerp(140, 255, glow));
          ng = Math.round(lerp(168, 214, glow * 0.7));
          nb = Math.round(lerp(220, 150, glow * 0.5));
        }
      }

      albedoData.data[idx] = Math.round(r);
      albedoData.data[idx + 1] = Math.round(g);
      albedoData.data[idx + 2] = Math.round(b);
      albedoData.data[idx + 3] = 255;

      roughData.data[idx] = rough;
      roughData.data[idx + 1] = rough;
      roughData.data[idx + 2] = rough;
      roughData.data[idx + 3] = 255;

      bumpData.data[idx] = bump;
      bumpData.data[idx + 1] = bump;
      bumpData.data[idx + 2] = bump;
      bumpData.data[idx + 3] = 255;

      nightData.data[idx] = nr;
      nightData.data[idx + 1] = ng;
      nightData.data[idx + 2] = nb;
      nightData.data[idx + 3] = 255;

      // Swirling planetary cloud bands
      const cWarp = fbm3(nx * 2.8 + 4.1, ny * 3.6 - 1.2, nz * 2.8 + 2.4, 3);
      const cloudN = fbm3(
        (nx + cWarp * 0.65) * 3.6,
        (ny + cWarp * 0.25) * 5.2,
        (nz - cWarp * 0.55) * 3.6,
        4
      );
      const cloudAlpha = Math.round(smoothstep(0.51, 0.76, cloudN) * 212);
      cloudsData.data[idx] = 224;
      cloudsData.data[idx + 1] = 234;
      cloudsData.data[idx + 2] = 248;
      cloudsData.data[idx + 3] = cloudAlpha;
    }
  }

  albedoCtx.putImageData(albedoData, 0, 0);
  roughCtx.putImageData(roughData, 0, 0);
  bumpCtx.putImageData(bumpData, 0, 0);
  nightCtx.putImageData(nightData, 0, 0);
  cloudsCtx.putImageData(cloudsData, 0, 0);

  return {
    albedoCanvas,
    roughnessCanvas,
    bumpCanvas,
    nightCanvas,
    cloudsCanvas,
  };
}

export function generateMoonTextures(width = 256, height = 128): {
  albedoCanvas: HTMLCanvasElement;
  bumpCanvas: HTMLCanvasElement;
} {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const albedoData = albedoCtx.createImageData(width, height);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const bumpData = bumpCtx.createImageData(width, height);

  // Pre-generate deterministic craters on the unit sphere
  const craters: Array<{ x: number; y: number; z: number; r: number; d: number }> = [];
  for (let i = 0; i < 42; i++) {
    const a = hash3(i, 1, 7) * Math.PI * 2;
    const u = hash3(i, 3, 13) * 2 - 1;
    const s = Math.sqrt(1 - u * u);
    craters.push({
      x: s * Math.cos(a),
      y: u,
      z: s * Math.sin(a),
      r: 0.08 + hash3(i, 5, 19) * 0.22,
      d: 0.25 + hash3(i, 9, 23) * 0.45,
    });
  }

  for (let y = 0; y < height; y++) {
    const phi = ((y + 0.5) / height) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    for (let x = 0; x < width; x++) {
      const theta = ((x + 0.5) / width) * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const maria = fbm3(nx * 2.4 + 2.0, ny * 2.4 - 1.0, nz * 2.4 + 3.0, 4);
      const dust = fbm3(nx * 10.0, ny * 10.0, nz * 10.0, 3);

      let craterOffset = 0;
      for (let i = 0; i < craters.length; i++) {
        const c = craters[i];
        const dx = nx - c.x;
        const dy = ny - c.y;
        const dz = nz - c.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) / c.r;
        if (dist < 1.25) {
          if (dist < 0.85) {
            craterOffset -= (1 - (dist / 0.85) ** 2) * c.d * 0.5;
          } else {
            const rim = 1 - Math.abs(dist - 1.0) / 0.25;
            craterOffset += rim * c.d * 0.22;
          }
        }
      }

      const h = clamp01(0.45 + (maria - 0.5) * 0.45 + (dust - 0.5) * 0.18 + craterOffset);
      const shade = Math.round(lerp(72, 186, h));
      const idx = (y * width + x) * 4;
      albedoData.data[idx] = Math.round(shade * 0.96);
      albedoData.data[idx + 1] = Math.round(shade * 0.98);
      albedoData.data[idx + 2] = Math.round(Math.min(255, shade * 1.03));
      albedoData.data[idx + 3] = 255;

      const bVal = Math.round(clamp01(0.5 + craterOffset + (dust - 0.5) * 0.22) * 255);
      bumpData.data[idx] = bVal;
      bumpData.data[idx + 1] = bVal;
      bumpData.data[idx + 2] = bVal;
      bumpData.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoData, 0, 0);
  bumpCtx.putImageData(bumpData, 0, 0);
  return { albedoCanvas, bumpCanvas };
}

/** Procedural granulated solar photosphere texture with bright convective cells and sunspots */
export function generateSunTexture(width = 512, height = 256): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const phi = ((y + 0.5) / height) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let x = 0; x < width; x++) {
      const theta = ((x + 0.5) / width) * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const warp = fbm3(nx * 4.2 + 1.7, ny * 4.2 - 2.3, nz * 4.2 + 0.9, 3) * 0.55;
      const gran = fbm3(nx * 9.5 + warp, ny * 9.5 - warp, nz * 9.5 + warp, 4);
      const flare = fbm3(nx * 3.1 - 3.2, ny * 3.1 + 1.1, nz * 3.1 + 4.4, 3);
      const spotNoise = fbm3(nx * 5.4 + 6.1, ny * 5.4 - 4.2, nz * 5.4 + 2.8, 3);
      const sunspot = smoothstep(0.72, 0.84, spotNoise) * (1 - smoothstep(0.45, 0.78, Math.abs(cosPhi)));

      const heat = clamp01(gran * 0.58 + flare * 0.52 - sunspot * 0.68);
      const r = Math.round(lerp(185, 255, smoothstep(0.08, 0.58, heat)));
      const g = Math.round(lerp(56, 236, smoothstep(0.18, 0.82, heat)));
      const b = Math.round(lerp(8, 170, smoothstep(0.56, 0.98, heat)));

      const idx = (y * width + x) * 4;
      img.data[idx] = r;
      img.data[idx + 1] = g;
      img.data[idx + 2] = b;
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function generateMercuryTextures(width = 256, height = 128): {
  albedoCanvas: HTMLCanvasElement;
  bumpCanvas: HTMLCanvasElement;
} {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const albedoData = albedoCtx.createImageData(width, height);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const bumpData = bumpCtx.createImageData(width, height);

  const craters: Array<{ x: number; y: number; z: number; r: number; d: number }> = [];
  for (let i = 0; i < 48; i++) {
    const a = hash3(i, 11, 3) * Math.PI * 2;
    const u = hash3(i, 17, 5) * 2 - 1;
    const s = Math.sqrt(1 - u * u);
    craters.push({
      x: s * Math.cos(a),
      y: u,
      z: s * Math.sin(a),
      r: 0.06 + hash3(i, 23, 7) * 0.2,
      d: 0.3 + hash3(i, 29, 13) * 0.48,
    });
  }

  for (let y = 0; y < height; y++) {
    const phi = ((y + 0.5) / height) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    for (let x = 0; x < width; x++) {
      const theta = ((x + 0.5) / width) * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const plains = fbm3(nx * 3.1 + 4.0, ny * 3.1 - 2.0, nz * 3.1 + 1.5, 4);
      const grit = fbm3(nx * 12.0, ny * 12.0, nz * 12.0, 2);

      let craterOffset = 0;
      for (let i = 0; i < craters.length; i++) {
        const c = craters[i];
        const dx = nx - c.x;
        const dy = ny - c.y;
        const dz = nz - c.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) / c.r;
        if (dist < 1.25) {
          if (dist < 0.82) craterOffset -= (1 - (dist / 0.82) ** 2) * c.d * 0.52;
          else craterOffset += (1 - Math.abs(dist - 1.0) / 0.25) * c.d * 0.25;
        }
      }

      const h = clamp01(0.46 + (plains - 0.5) * 0.44 + (grit - 0.5) * 0.2 + craterOffset);
      const base = lerp(84, 184, h);
      const idx = (y * width + x) * 4;
      albedoData.data[idx] = Math.round(base * 1.02);
      albedoData.data[idx + 1] = Math.round(base * 0.97);
      albedoData.data[idx + 2] = Math.round(base * 0.91);
      albedoData.data[idx + 3] = 255;

      const bVal = Math.round(clamp01(0.5 + craterOffset + (grit - 0.5) * 0.28) * 255);
      bumpData.data[idx] = bVal;
      bumpData.data[idx + 1] = bVal;
      bumpData.data[idx + 2] = bVal;
      bumpData.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoData, 0, 0);
  bumpCtx.putImageData(bumpData, 0, 0);
  return { albedoCanvas, bumpCanvas };
}

export function generateVenusTexture(width = 256, height = 128): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const phi = ((y + 0.5) / height) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    for (let x = 0; x < width; x++) {
      const theta = ((x + 0.5) / width) * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const swirl = fbm3(nx * 2.4 + 1.1, ny * 6.2 - 0.8, nz * 2.4 + 3.2, 4);
      const band = Math.sin((cosPhi * 5.2 + swirl * 2.6) * Math.PI * 0.5) * 0.5 + 0.5;
      const detail = fbm3(nx * 6.0 + swirl * 1.4, ny * 10.5, nz * 6.0 - swirl * 1.2, 3);
      const t = clamp01(band * 0.52 + detail * 0.48);

      const idx = (y * width + x) * 4;
      img.data[idx] = Math.round(lerp(174, 238, t));
      img.data[idx + 1] = Math.round(lerp(136, 206, t));
      img.data[idx + 2] = Math.round(lerp(82, 146, t));
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function generateMarsTextures(width = 256, height = 128): {
  albedoCanvas: HTMLCanvasElement;
  bumpCanvas: HTMLCanvasElement;
} {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const albedoData = albedoCtx.createImageData(width, height);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const bumpData = bumpCtx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const phi = ((y + 0.5) / height) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const absLat = Math.abs(cosPhi);
    for (let x = 0; x < width; x++) {
      const theta = ((x + 0.5) / width) * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const terrain = fbm3(nx * 2.8 - 1.5, ny * 2.8 + 2.1, nz * 2.8 - 0.7, 5);
      const dust = fbm3(nx * 9.0 + 3.1, ny * 9.0, nz * 9.0 - 2.4, 3);
      const maria = smoothstep(0.36, 0.62, terrain);
      const polar = smoothstep(0.84, 0.94, absLat + (dust - 0.5) * 0.08);

      let r = lerp(112, 206, maria * 0.75 + dust * 0.25);
      let g = lerp(52, 108, maria * 0.7 + dust * 0.25);
      let b = lerp(34, 68, maria * 0.65 + dust * 0.22);

      r = lerp(r, 224, polar * 0.92);
      g = lerp(g, 220, polar * 0.92);
      b = lerp(b, 218, polar * 0.92);

      const idx = (y * width + x) * 4;
      albedoData.data[idx] = Math.round(r);
      albedoData.data[idx + 1] = Math.round(g);
      albedoData.data[idx + 2] = Math.round(b);
      albedoData.data[idx + 3] = 255;

      const bVal = Math.round(clamp01(terrain * 0.7 + dust * 0.3) * 255);
      bumpData.data[idx] = bVal;
      bumpData.data[idx + 1] = bVal;
      bumpData.data[idx + 2] = bVal;
      bumpData.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoData, 0, 0);
  bumpCtx.putImageData(bumpData, 0, 0);
  return { albedoCanvas, bumpCanvas };
}

export function generateJupiterTexture(width = 512, height = 256): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);

  const bandPalette: Array<[number, number, number]> = [
    [136, 118, 98],  // polar taupe
    [186, 152, 116], // temperate tan
    [226, 206, 174], // bright cream zone
    [168, 108, 72],  // north equatorial belt (rust)
    [232, 216, 188], // equatorial zone
    [182, 116, 76],  // south equatorial belt
    [214, 184, 146], // tropical zone
    [152, 126, 98],  // south temperate belt
    [122, 112, 100], // south polar hood
  ];

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const phi = v * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const theta = u * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const shear = fbm3(nx * 3.8 + 1.2, ny * 14.0, nz * 3.8 - 2.1, 4);
      const eddy = fbm3(nx * 8.5 + shear * 1.4, ny * 22.0, nz * 8.5 - shear * 1.1, 3);
      const bandPos = clamp01(v + (shear - 0.5) * 0.055 + (eddy - 0.5) * 0.025);
      const scaled = bandPos * (bandPalette.length - 1);
      const i0 = Math.floor(scaled);
      const i1 = Math.min(bandPalette.length - 1, i0 + 1);
      const frac = scaled - i0;

      let r = lerp(bandPalette[i0][0], bandPalette[i1][0], frac);
      let g = lerp(bandPalette[i0][1], bandPalette[i1][1], frac);
      let b = lerp(bandPalette[i0][2], bandPalette[i1][2], frac);

      // Subtle brightness striping from fine cloud bands
      const stripe = (Math.sin(bandPos * Math.PI * 28 + shear * 3.2) * 0.5 + 0.5 - 0.5) * 18;
      r += stripe;
      g += stripe * 0.9;
      b += stripe * 0.78;

      // Iconic Great Red Spot around southern tropical latitude
      const spotDu = ((u - 0.34 + 1.5) % 1) - 0.5;
      const spotDv = v - 0.62;
      const spotDist = Math.sqrt((spotDu / 0.072) ** 2 + (spotDv / 0.044) ** 2);
      if (spotDist < 1.25) {
        const mask = 1 - smoothstep(0.55, 1.18, spotDist);
        const swirlSpot = Math.sin(spotDist * 9.0 + eddy * 4.0) * 0.5 + 0.5;
        r = lerp(r, lerp(176, 214, swirlSpot), mask * 0.88);
        g = lerp(g, lerp(80, 114, swirlSpot), mask * 0.88);
        b = lerp(b, lerp(56, 78, swirlSpot), mask * 0.88);
      }

      const idx = (y * width + x) * 4;
      img.data[idx] = Math.round(clamp01(r / 255) * 255);
      img.data[idx + 1] = Math.round(clamp01(g / 255) * 255);
      img.data[idx + 2] = Math.round(clamp01(b / 255) * 255);
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function generateSaturnTexture(width = 384, height = 192): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const phi = v * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let x = 0; x < width; x++) {
      const theta = ((x + 0.5) / width) * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const haze = fbm3(nx * 2.5, ny * 12.0, nz * 2.5, 3);
      const latBand = Math.sin((v * 14.0 + (haze - 0.5) * 0.45) * Math.PI) * 0.5 + 0.5;
      const fine = Math.sin((v * 34.0 + haze * 0.6) * Math.PI) * 0.5 + 0.5;
      const polar = smoothstep(0.76, 0.96, Math.abs(cosPhi));

      let r = lerp(196, 232, latBand * 0.65 + fine * 0.35);
      let g = lerp(176, 212, latBand * 0.65 + fine * 0.35);
      let b = lerp(136, 174, latBand * 0.65 + fine * 0.35);

      // Subtle cool olive-amber polar cap tint
      r = lerp(r, 154, polar * 0.55);
      g = lerp(g, 148, polar * 0.52);
      b = lerp(b, 132, polar * 0.48);

      const idx = (y * width + x) * 4;
      img.data[idx] = Math.round(r);
      img.data[idx + 1] = Math.round(g);
      img.data[idx + 2] = Math.round(b);
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function generateUranusTexture(width = 256, height = 128): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const absLat = Math.abs(Math.cos(v * Math.PI));
    for (let x = 0; x < width; x++) {
      const band = Math.sin(v * Math.PI * 10) * 0.5 + 0.5;
      const polar = smoothstep(0.55, 0.95, absLat);
      const t = clamp01(band * 0.25 + polar * 0.55);
      const idx = (y * width + x) * 4;
      img.data[idx] = Math.round(lerp(132, 186, t));
      img.data[idx + 1] = Math.round(lerp(206, 228, t));
      img.data[idx + 2] = Math.round(lerp(218, 236, t));
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function generateNeptuneTexture(width = 256, height = 128): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const phi = v * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const theta = u * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const swirl = fbm3(nx * 3.2 + 2.4, ny * 11.0, nz * 3.2 - 1.6, 4);
      const cirrus = smoothstep(0.68, 0.84, fbm3(nx * 5.0 + swirl, ny * 18.0, nz * 5.0, 3));
      const band = Math.sin((v * 9.0 + swirl * 0.4) * Math.PI) * 0.5 + 0.5;

      let r = lerp(42, 74, band * 0.7 + swirl * 0.3);
      let g = lerp(76, 128, band * 0.7 + swirl * 0.3);
      let b = lerp(168, 238, band * 0.7 + swirl * 0.3);

      // Subtle Great Dark Spot
      const spotDu = ((u - 0.62 + 1.5) % 1) - 0.5;
      const spotDv = v - 0.58;
      const spotDist = Math.sqrt((spotDu / 0.068) ** 2 + (spotDv / 0.04) ** 2);
      if (spotDist < 1.1) {
        const dark = (1 - smoothstep(0.4, 1.05, spotDist)) * 0.5;
        r *= 1 - dark * 0.55;
        g *= 1 - dark * 0.55;
        b *= 1 - dark * 0.35;
      }

      // Bright high-altitude methane clouds
      r = lerp(r, 198, cirrus * 0.48);
      g = lerp(g, 224, cirrus * 0.48);
      b = lerp(b, 250, cirrus * 0.48);

      const idx = (y * width + x) * 4;
      img.data[idx] = Math.round(r);
      img.data[idx + 1] = Math.round(g);
      img.data[idx + 2] = Math.round(b);
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Radial planetary ring strip texture mapped along u = 0 (inner edge) to u = 1 (outer edge).
 * Features authentic Cassini & Encke divisions for Saturn, icy hairlines for Uranus, and dust halo for Jupiter.
 */
export function generateRingTexture(variant: 'saturn' | 'uranus' | 'jupiter'): HTMLCanvasElement {
  const width = 512;
  const height = 8;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);

  for (let x = 0; x < width; x++) {
    const u = x / (width - 1);
    let r = 220;
    let g = 204;
    let b = 172;
    let alpha = 0;

    if (variant === 'saturn') {
      const ripple =
        Math.sin(u * 190) * 0.14 +
        Math.sin(u * 83 + 1.2) * 0.18 +
        Math.cos(u * 340) * 0.08;
      // C ring (faint inner), B ring (dense bright), Cassini Division gap (0.62–0.69), A ring (mid), Encke gap (0.87)
      if (u < 0.04 || u > 0.99) {
        alpha = 0;
      } else if (u < 0.2) {
        // C Ring
        alpha = lerp(0.06, 0.26, (u - 0.04) / 0.16) + ripple * 0.05;
        r = 152;
        g = 142;
        b = 128;
      } else if (u < 0.61) {
        // B Ring
        alpha = 0.72 + ripple * 0.22;
        r = 228 + ripple * 28;
        g = 208 + ripple * 24;
        b = 166 + ripple * 20;
      } else if (u < 0.685) {
        // Cassini Division
        alpha = 0.05;
        r = 100;
        g = 94;
        b = 88;
      } else if (u < 0.94) {
        // A Ring with narrow Encke gap
        const enckeGap = u > 0.865 && u < 0.882;
        alpha = enckeGap ? 0.06 : 0.48 + ripple * 0.18;
        r = 204 + ripple * 24;
        g = 190 + ripple * 20;
        b = 158 + ripple * 18;
      } else {
        // F Ring faint outer edge
        alpha = (1 - (u - 0.94) / 0.05) * 0.18;
        r = 196;
        g = 186;
        b = 164;
      }
    } else if (variant === 'uranus') {
      const band1 = Math.exp(-(((u - 0.26) / 0.05) ** 2)) * 0.34;
      const band2 = Math.exp(-(((u - 0.56) / 0.03) ** 2)) * 0.28;
      const band3 = Math.exp(-(((u - 0.86) / 0.035) ** 2)) * 0.46;
      alpha = clamp01(band1 + band2 + band3);
      r = 178;
      g = 216;
      b = 228;
    } else {
      // Faint Jovian gossamer/halo dust ring
      alpha = Math.sin(u * Math.PI) * 0.14;
      r = 196;
      g = 176;
      b = 150;
    }

    const aByte = Math.round(clamp01(alpha) * 255);
    for (let y = 0; y < height; y++) {
      const idx = (y * width + x) * 4;
      img.data[idx] = Math.round(clamp01(r / 255) * 255);
      img.data[idx + 1] = Math.round(clamp01(g / 255) * 255);
      img.data[idx + 2] = Math.round(clamp01(b / 255) * 255);
      img.data[idx + 3] = aByte;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

