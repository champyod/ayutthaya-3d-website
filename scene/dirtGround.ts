// Procedural Ayutthaya dirt-ground generators ported from
// design/ayutthaya_natural_dirt_ground_3d.html (three 0.160 module script).
// All generators are seeded and deterministic; canvases are created once and cached by the caller.
import * as THREE from "three"

/** Deterministic Mulberry32 PRNG */
export function createRng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seeded 2D Smooth Value Noise + fBM + Domain Warping */
export type SeededNoise2D = {
  value: (x: number, y: number) => number
  fbm: (x: number, y: number, octaves?: number) => number
  warped: (x: number, y: number) => number
}

export function createNoise2D(seed: number): SeededNoise2D {
  const rng = createRng(seed ^ 0x9e3779b9);
  const perm = new Uint8Array(512);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = p[i]; p[i] = p[j]; p[j] = tmp;
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

  function fade(t: number) { return t * t * t * (t * (t * 6 - 15) + 10); }
  function hash(x: number, y: number) {
    return perm[(perm[x & 255] + (y & 255)) & 255] / 255.0;
  }

  function value(x: number, y: number) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = fade(xf);
    const v = fade(yf);
    const aa = hash(xi, yi);
    const ba = hash(xi + 1, yi);
    const ab = hash(xi, yi + 1);
    const bb = hash(xi + 1, yi + 1);
    const x1 = aa + u * (ba - aa);
    const x2 = ab + u * (bb - ab);
    return x1 + v * (x2 - x1);
  }

  function fbm(x: number, y: number, octaves = 4) {
    let sum = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += value(x * freq, y * freq) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return sum / norm;
  }

  function warped(x: number, y: number) {
    const qx = fbm(x + 1.7, y + 9.2, 3);
    const qy = fbm(x + 8.3, y + 2.8, 3);
    return fbm(x + qx * 2.2, y + qy * 2.2, 4);
  }

  return { value, fbm, warped };
}

/** Convert a Float32 height array into a seamless Normal Map CanvasTexture via Sobel filter */
function heightArrayToNormalTexture(heights: Float32Array, size: number, strength: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const at = (x: number, y: number): number => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heights[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = at(x - 1, y - 1);
      const t  = at(x,     y - 1);
      const tr = at(x + 1, y - 1);
      const l  = at(x - 1, y);
      const r  = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const b  = at(x,     y + 1);
      const br = at(x + 1, y + 1);

      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen; ny *= invLen; nz *= invLen;

      const idx = (y * size + x) * 4;
      data[idx]     = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Generate seamless 1024x1024 Ayutthaya Alluvial Soil PBR texture set */
export type GroundTextureSet = {
  map: THREE.CanvasTexture
  normalMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
}

export type RockTextureSet = {
  map: THREE.CanvasTexture
  normalMap: THREE.CanvasTexture
}

export function generateSoilTextures(seed = 101): GroundTextureSet {
  const size = 1024;
  const noise = createNoise2D(seed);
  const rng = createRng(seed + 77);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size; albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');
  if (!aCtx) throw new Error('2D canvas context unavailable');
  const aImg = aCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size; roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  if (!rCtx) throw new Error('2D canvas context unavailable');
  const rImg = rCtx.createImageData(size, size);

  const heights = new Float32Array(size * size);

  // Periodic wrapped value noise for guaranteed seamless tiling
  const gridN = 32;
  const grid = new Float32Array(gridN * gridN);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  const periodicVal = (u: number, v: number, freq: number): number => {
    const x = u * freq;
    const y = v * freq;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const ux = xf * xf * (3 - 2 * xf);
    const vy = yf * yf * (3 - 2 * yf);
    const s = (gx: number, gy: number): number => grid[(((gy % freq) + freq) % freq) * gridN + (((gx % freq) + freq) % freq) % gridN];
    const a = s(xi, yi);
    const b = s(xi + 1, yi);
    const c = s(xi, yi + 1);
    const d = s(xi + 1, yi + 1);
    return (a + ux * (b - a)) + vy * ((c + ux * (d - c)) - (a + ux * (b - a)));
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const p4 = idx * 4;

      const nCoarse = periodicVal(u, v, 8);
      const nMed = periodicVal(u, v, 16);
      const nFine = periodicVal(u, v, 32);
      const micro = (rng() - 0.5) * 0.14;

      // Subtle dry-clay crack ridge pattern using folded noise
      const cVal = Math.abs(periodicVal(u + 0.17, v + 0.31, 8) * 2 - 1);
      const cVal2 = Math.abs(periodicVal(u + 0.53, v + 0.11, 16) * 2 - 1);
      const crack = (cVal < 0.045 ? (1 - cVal / 0.045) * 0.65 : 0) +
                    (cVal2 < 0.032 ? (1 - cVal2 / 0.032) * 0.45 : 0);

      let h = 0.5 * nCoarse + 0.3 * nMed + 0.2 * nFine + micro - crack * 0.42;
      h = Math.max(0, Math.min(1, h));
      heights[idx] = h;

      // Base neutral-warm laterite-infused alluvial soil (tinted further by shader)
      const grain = (h - 0.5) * 58;
      let cr = 186 + grain;
      let cg = 160 + grain * 0.88;
      let cb = 136 + grain * 0.72;

      // Sparse fine crushed laterite & sand speckles
      const sp = rng();
      if (sp > 0.991) {
        // Laterite terracotta speck
        cr = 172; cg = 96; cb = 64;
        heights[idx] = Math.min(1, h + 0.28);
      } else if (sp > 0.982) {
        // Dusty sand quartz grain
        cr = 226; cg = 204; cb = 174;
        heights[idx] = Math.min(1, h + 0.2);
      } else if (sp < 0.008) {
        // Tiny dark pebble pit / humus crumb
        cr = 92; cg = 74; cb = 60;
        heights[idx] = Math.max(0, h - 0.25);
      }

      if (crack > 0.05) {
        const k = Math.min(1, crack * 0.85);
        cr *= (1 - k * 0.48);
        cg *= (1 - k * 0.52);
        cb *= (1 - k * 0.55);
      }

      aImg.data[p4]     = Math.max(0, Math.min(255, cr));
      aImg.data[p4 + 1] = Math.max(0, Math.min(255, cg));
      aImg.data[p4 + 2] = Math.max(0, Math.min(255, cb));
      aImg.data[p4 + 3] = 255;

      const rough = Math.max(150, Math.min(252, Math.round(226 - (h - 0.5) * 44 + crack * 24)));
      rImg.data[p4] = rImg.data[p4 + 1] = rImg.data[p4 + 2] = rough;
      rImg.data[p4 + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Subtle scattered hairline micro-scratches on albedo
  aCtx.lineCap = 'round';
  for (let i = 0; i < 65; i++) {
    let sx = rng() * size;
    let sy = rng() * size;
    aCtx.strokeStyle = `rgba(68, 46, 32, ${0.12 + rng() * 0.14})`;
    aCtx.lineWidth = 0.7 + rng() * 0.9;
    aCtx.beginPath();
    aCtx.moveTo(sx, sy);
    const segs = 3 + Math.floor(rng() * 4);
    for (let k = 0; k < segs; k++) {
      sx += (rng() - 0.5) * 38;
      sy += (rng() - 0.5) * 38;
      aCtx.lineTo(sx, sy);
    }
    aCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  const normalMap = heightArrayToNormalTexture(heights, size, 3.6);
  normalMap.anisotropy = 8;

  return { map, normalMap, roughnessMap };
}

/** Generate porous pitted laterite stone texture set */
export function generateLateriteTextures(seed = 202): RockTextureSet {
  const size = 512;
  const rng = createRng(seed);
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size; cCanvas.height = size;
  const ctx = cCanvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let i = 0; i < size * size; i++) {
    const p = i * 4;
    const n = rng() * 0.35 + 0.45;
    heights[i] = n;
    img.data[p]     = Math.round(138 + (rng() - 0.5) * 34);
    img.data[p + 1] = Math.round(74 + (rng() - 0.5) * 24);
    img.data[p + 2] = Math.round(48 + (rng() - 0.5) * 18);
    img.data[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // Authentic Ayutthaya honeycomb laterite pores
  for (let i = 0; i < 420; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 2.5 + rng() * 10.5;
    const grad = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    grad.addColorStop(0, 'rgba(38, 19, 13, 0.92)');
    grad.addColorStop(0.65, 'rgba(68, 32, 20, 0.72)');
    grad.addColorStop(1, 'rgba(130, 68, 42, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rad, rad * (0.65 + rng() * 0.5), rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    // Carve pore into height array for Sobel normal map
    const x0 = Math.floor(cx - rad), x1 = Math.ceil(cx + rad);
    const y0 = Math.floor(cy - rad), y1 = Math.ceil(cy + rad);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = (px - cx) / rad;
        const dy = (py - cy) / rad;
        const d2 = dx * dx + dy * dy;
        if (d2 < 1.0) {
          const wx = ((px % size) + size) % size;
          const wy = ((py % size) + size) % size;
          heights[wy * size + wx] -= (1 - d2) * 0.65;
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = heightArrayToNormalTexture(heights, size, 4.4);
  return { map, normalMap };
}

/** Generate weathered sandstone/field rock texture set */
export function generateFieldRockTextures(seed = 303): RockTextureSet {
  const size = 512;
  const rng = createRng(seed);
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size; cCanvas.height = size;
  const ctx = cCanvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  const heights = new Float32Array(size * size);

  ctx.fillStyle = '#786e60';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 2 + rng() * 14;
    const shade = (rng() - 0.5) * 44;
    ctx.fillStyle = `rgba(${118 + shade}, ${106 + shade * 0.9}, ${92 + shade * 0.8}, 0.24)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < size * size; i++) {
    heights[i] = 0.5 + (rng() - 0.5) * 0.3;
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = heightArrayToNormalTexture(heights, size, 2.2);
  return { map, normalMap };
}

/** Generate layered soil strata texture for Diorama Slab cutaway sides */
export function generateStrataTexture(seed = 404): THREE.CanvasTexture {
  const w = 512, h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  const rng = createRng(seed);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.00, '#4f3523'); // dark humus topsoil
  grad.addColorStop(0.16, '#6e452b');
  grad.addColorStop(0.32, '#8b5134'); // warm reddish laterite clay
  grad.addColorStop(0.62, '#6f422b');
  grad.addColorStop(0.84, '#594233'); // gravelly subsoil
  grad.addColorStop(1.00, '#3e3026');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle wavy sedimentary streaks
  for (let y = 10; y < h; y += 6) {
    ctx.strokeStyle = `rgba(${80 + rng() * 50}, ${48 + rng() * 32}, ${30 + rng() * 24}, 0.22)`;
    ctx.lineWidth = 1.5 + rng() * 3.5;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const wy = y + Math.sin(x * 0.02 + y) * 3.5 + (rng() - 0.5) * 2;
      if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  // Embedded cross-section pebbles
  for (let i = 0; i < 140; i++) {
    const px = rng() * w;
    const py = 24 + rng() * (h - 32);
    const rx = 2 + rng() * 6;
    const ry = 1.5 + rng() * 3.5;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(130, 82, 54, 0.7)' : 'rgba(98, 90, 80, 0.68)';
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, (rng() - 0.5) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Create a sculpted rock geometry archetype */
export type RockKind = 'laterite' | 'field' | 'brick'

export function createRockGeometry(type: RockKind, seed: number): THREE.BufferGeometry {
  const rng = createRng(seed);
  let geo: THREE.BufferGeometry;
  if (type === 'laterite') {
    geo = new THREE.IcosahedronGeometry(0.5, 3);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const n = Math.sin(x * 6.2 + seed) * Math.cos(y * 5.7 - z * 4.3) * 0.14;
      const n2 = Math.sin((x + z) * 11.4 + y * 9.1) * 0.05;
      const scale = 1.0 + n + n2;
      x *= scale * 1.15;
      y *= scale * (y < -0.1 ? 0.55 : 0.78);
      z *= scale * 0.96;
      pos.setXYZ(i, x, y, z);
    }
  } else if (type === 'field') {
    geo = new THREE.IcosahedronGeometry(0.48, 3);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const facet = Math.sin(x * 4.8 - y * 3.9 + seed) * Math.cos(z * 5.2 + x * 2.1) * 0.12;
      const s = 1.0 + facet;
      x *= s * 1.22;
      y *= s * (y < -0.12 ? 0.5 : 0.72);
      z *= s * 1.02;
      pos.setXYZ(i, x, y, z);
    }
  } else {
    // Ancient weathered terracotta brick shard (partial chamfered block)
    geo = new THREE.BoxGeometry(0.32, 0.095, 0.21, 3, 2, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      x += (Math.sin(y * 28 + z * 19 + seed) * 0.018);
      y += (Math.cos(x * 24 + z * 14 + seed) * 0.012);
      z += (Math.sin(x * 22 - y * 20 + seed) * 0.018);
      pos.setXYZ(i, x, y, z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Build merged custom curved grass tuft BufferGeometry (zero cross-planes!) */
export function createGrassTuftGeometry(bladeCount: number, heightMin: number, heightMax: number, widthBase: number, seed: number, isTall = false): THREE.BufferGeometry {
  const rng = createRng(seed);
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vOffset = 0;

  const cBase = new THREE.Color(0x3a321a);
  const cMid  = new THREE.Color(0x647832);
  const cTip  = new THREE.Color(0xa69d52);
  const tmp   = new THREE.Color();

  for (let b = 0; b < bladeCount; b++) {
    const ang = (b / bladeCount) * Math.PI * 2 + (rng() - 0.5) * 0.9;
    const dist = rng() * (isTall ? 0.08 : 0.14);
    const bx = Math.cos(ang) * dist;
    const bz = Math.sin(ang) * dist;
    const yaw = ang + (rng() - 0.5) * 1.1;
    const h = heightMin + rng() * (heightMax - heightMin);
    const droop = (isTall ? 0.28 : 0.18) + rng() * 0.34;
    const w0 = widthBase * (0.85 + rng() * 0.35);

    const dx = Math.cos(yaw);
    const dz = Math.sin(yaw);
    const px = -dz;
    const pz = dx;

    const segs = 4;
    const rowOffset: number[] = [];
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const arch = t * t * droop * h;
      const y = h * (t - 0.12 * t * t * t);
      const cx = bx + dx * arch;
      const cz = bz + dz * arch;
      const w = w0 * (1 - t * 0.96);

      if (t < 0.45) tmp.copy(cBase).lerp(cMid, t / 0.45);
      else tmp.copy(cMid).lerp(cTip, (t - 0.45) / 0.55);

      if (s === segs) {
        positions.push(cx, y, cz);
        colors.push(tmp.r, tmp.g, tmp.b);
        rowOffset.push(vOffset);
        vOffset += 1;
      } else {
        positions.push(cx + px * w, y, cz + pz * w);
        colors.push(tmp.r, tmp.g, tmp.b);
        positions.push(cx - px * w, y, cz - pz * w);
        colors.push(tmp.r, tmp.g, tmp.b);
        rowOffset.push(vOffset);
        vOffset += 2;
      }
    }

    for (let s = 0; s < segs - 1; s++) {
      const r0 = rowOffset[s];
      const r1 = rowOffset[s + 1];
      indices.push(r0, r0 + 1, r1);
      indices.push(r0 + 1, r1 + 1, r1);
    }
    const rl = rowOffset[segs - 1];
    const rt = rowOffset[segs];
    indices.push(rl, rl + 1, rt);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Create low creeping broadleaf ground weed cluster */
export function createBroadleafWeedGeometry(seed: number): THREE.BufferGeometry {
  const rng = createRng(seed);
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vOffset = 0;

  const leafCount = 5 + Math.floor(rng() * 2);
  const cCenter = new THREE.Color(0x304218);
  const cOuter  = new THREE.Color(0x526b29);

  for (let i = 0; i < leafCount; i++) {
    const ang = (i / leafCount) * Math.PI * 2 + (rng() - 0.5) * 0.45;
    const len = 0.14 + rng() * 0.1;
    const wid = 0.055 + rng() * 0.025;
    const dx = Math.cos(ang), dz = Math.sin(ang);
    const px = -dz, pz = dx;

    const pts: [number, number, number, THREE.Color][] = [
      [0, 0.015, 0, cCenter],
      [dx * len * 0.45 + px * wid, 0.05, dz * len * 0.45 + pz * wid, cOuter],
      [dx * len * 0.45 - px * wid, 0.05, dz * len * 0.45 - pz * wid, cOuter],
      [dx * len, 0.025, dz * len, cOuter]
    ];
    for (const p of pts) {
      positions.push(p[0], p[1], p[2]);
      colors.push(p[3].r, p[3].g, p[3].b);
    }
    indices.push(vOffset, vOffset + 1, vOffset + 2);
    indices.push(vOffset + 1, vOffset + 3, vOffset + 2);
    vOffset += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Create fallen curved dry twig geometry */
export function createTwigGeometry(seed: number): THREE.BufferGeometry {
  const rng = createRng(seed);
  const pts = [
    new THREE.Vector3(-0.22, 0.012, 0),
    new THREE.Vector3(-0.06, 0.022, (rng() - 0.5) * 0.06),
    new THREE.Vector3(0.08, 0.016, (rng() - 0.5) * 0.06),
    new THREE.Vector3(0.24, 0.01, (rng() - 0.5) * 0.04)
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 6, 0.011, 4, false);
}

/** Create curled dry fallen leaf geometry */
export function createDryLeafGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.14, 0.075, 3, 2);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, 0.012 + Math.abs(x) * 0.14 + Math.abs(z) * 0.18);
  }
  geo.computeVertexNormals();
  return geo;
}

