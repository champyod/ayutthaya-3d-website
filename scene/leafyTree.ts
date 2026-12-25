import * as THREE from "three"

// Ported from the user-supplied ayutthaya_tree_3d.html (Ayutthaya Tree, procedural Thai shade tree):
// seeded PRNG + 2D noise, procedural bark PBR textures, alpha-cutout foliage spray sprites, curved leaf cards,
// pipe-model branching, buttress roots, aerial roots. Static look only (no wind shader).
// Templates are cached per material set and built once for every species/variant.

export type ShadeSpecies = "chamchuri" | "tamarind" | "bodhi" | "banyan"

export type ShadeSpeciesMeta = {
  label: string
  trunkHeight: number
  trunkRadius: number
  spread: number
  boughCount: number
  maxDepth: number
  buttressCount: number
  aerialRoots: number
  cardCount: number
  cardSize: number
  barkBase: [number, number, number]
  barkRidge: [number, number, number]
  leafDeep: number
  leafMid: number
  leafTip: number
  leafDry: number
}

export const SHADE_SPECIES_LIST: ShadeSpecies[] = ["chamchuri", "tamarind", "bodhi", "banyan"]

export const SHADE_SPECIES_META: Record<ShadeSpecies, ShadeSpeciesMeta> = {
  chamchuri: {
    label: "Chamchuri (Samanea saman)",
    trunkHeight: 3.1, trunkRadius: 0.72, spread: 1.55, boughCount: 5, maxDepth: 3, buttressCount: 6, aerialRoots: 0,
    cardCount: 2200, cardSize: 1.85,
    barkBase: [78, 69, 60], barkRidge: [112, 100, 88],
    leafDeep: 0x1e3819, leafMid: 0x3f6e27, leafTip: 0x86a339, leafDry: 0xa68f3a,
  },
  tamarind: {
    label: "Makham (Tamarindus indica)",
    trunkHeight: 3.5, trunkRadius: 0.56, spread: 1.05, boughCount: 5, maxDepth: 3, buttressCount: 5, aerialRoots: 0,
    cardCount: 1950, cardSize: 1.55,
    barkBase: [86, 62, 49], barkRidge: [122, 92, 74],
    leafDeep: 0x20391b, leafMid: 0x456b2a, leafTip: 0x7c9c3d, leafDry: 0x9b823c,
  },
  bodhi: {
    label: "Pho (Ficus religiosa)",
    trunkHeight: 3.7, trunkRadius: 0.68, spread: 1.25, boughCount: 4, maxDepth: 3, buttressCount: 7, aerialRoots: 4,
    cardCount: 2050, cardSize: 1.65,
    barkBase: [116, 112, 104], barkRidge: [152, 147, 138],
    leafDeep: 0x1e3a1a, leafMid: 0x3d732c, leafTip: 0x7db342, leafDry: 0xc9a845,
  },
  banyan: {
    label: "Sai (Ficus benghalensis)",
    trunkHeight: 2.9, trunkRadius: 0.82, spread: 1.48, boughCount: 5, maxDepth: 3, buttressCount: 6, aerialRoots: 18,
    cardCount: 2350, cardSize: 1.72,
    barkBase: [108, 97, 84], barkRidge: [142, 129, 114],
    leafDeep: 0x153118, leafMid: 0x2d6229, leafTip: 0x629639, leafDry: 0x947d38,
  },
}

export type ShadeTemplate = {
  species: ShadeSpecies
  meta: ShadeSpeciesMeta
  wood: THREE.BufferGeometry
  cards: THREE.BufferGeometry
  cardMatrices: THREE.Matrix4[]
  cardColors: THREE.Color[]
  barkMat: THREE.MeshStandardMaterial
  leafMat: THREE.MeshStandardMaterial
  leafDepthMat: THREE.MeshDepthMaterial
}

function hashSeed(input: number | string): number {
  const str = String(input).trim()
  if (/^\d+$/.test(str)) return (parseInt(str, 10) >>> 0) || 1
  let h = 2166136261 >>> 0
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0 || 1
}

function createRng(seed: number | string): () => number {
  let a = (typeof seed === "number" ? seed : hashSeed(seed)) >>> 0 || 1
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function createNoise2D(seed: number | string): { value: (x: number, y: number) => number; fbm: (x: number, y: number, o?: number) => number } {
  const rng = createRng((hashSeed(seed) ^ 0x9e3779b9) >>> 0)
  const perm = new Uint8Array(512)
  const p = new Uint8Array(256)
  for (let i = 0; i < 256; i++) p[i] = i
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = p[i]
    p[i] = p[j]
    p[j] = tmp
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  const hash = (x: number, y: number) => perm[(perm[x & 255] + (y & 255)) & 255] / 255
  const value = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y)
    const xf = x - xi, yf = y - yi
    const u = fade(xf), v = fade(yf)
    const aa = hash(xi, yi), ba = hash(xi + 1, yi)
    const ab = hash(xi, yi + 1), bb = hash(xi + 1, yi + 1)
    return aa + u * (ba - aa) + v * (ab + u * (bb - ab) - (aa + u * (ba - aa)))
  }
  const fbm = (x: number, y: number, octaves = 4) => {
    let sum = 0, amp = 0.5, freq = 1, norm = 0
    for (let i = 0; i < octaves; i++) {
      sum += value(x * freq, y * freq) * amp
      norm += amp
      amp *= 0.5
      freq *= 2.03
    }
    return sum / norm
  }
  return { value, fbm }
}

// CPU-baked PBR maps (no DOM canvas needed): returns DataTextures packed into a single linear-RGBA Uint8Array each.
function createDataTexture(data: Uint8Array, size: number, colorSpace?: THREE.ColorSpace): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  if (colorSpace) tex.colorSpace = colorSpace
  tex.needsUpdate = true
  return tex
}

function generateBarkMaps(speciesKey: ShadeSpecies, seed: number): { map: THREE.DataTexture; normalMap: THREE.DataTexture; roughnessMap: THREE.DataTexture } {
  const meta = SHADE_SPECIES_META[speciesKey]
  const size = 128
  const rng = createRng(seed + 17)
  const heights = new Float32Array(size * size)
  const colorData = new Uint8Array(size * size * 4)
  const roughData = new Uint8Array(size * size * 4)
  const normalData = new Uint8Array(size * size * 4)
  const [br, bg, bb] = meta.barkBase
  const [rr, rg, rb] = meta.barkRidge
  const freqX = speciesKey === "chamchuri" ? 28 : speciesKey === "tamarind" ? 22 : speciesKey === "bodhi" ? 14 : 18
  for (let y = 0; y < size; y++) {
    const v = y / size
    const baseMoss = Math.max(0, 1 - v * 3.8)
    for (let x = 0; x < size; x++) {
      const u = x / size
      const idx = y * size + x
      const p4 = idx * 4
      const wave = Math.sin(u * Math.PI * 2 * freqX + Math.sin(v * Math.PI * 8 + u * 6.28) * 1.4)
      const fine = Math.sin(u * Math.PI * 2 * (freqX * 2.5) + v * Math.PI * 20) * 0.35
      const micro = (rng() - 0.5) * 0.22
      let h = 0.5 + wave * 0.26 + fine * 0.14 + micro
      h = Math.max(0, Math.min(1, h))
      heights[idx] = h
      let r = br + (rr - br) * h
      let g = bg + (rg - bg) * h
      let b = bb + (rb - bb) * h
      if (baseMoss > 0.05) {
        const m = baseMoss * (0.42 + 0.35 * (1 - h))
        r = r * (1 - m) + 52 * m
        g = g * (1 - m) + 68 * m
        b = b * (1 - m) + 34 * m
      }
      colorData[p4] = Math.max(0, Math.min(255, r))
      colorData[p4 + 1] = Math.max(0, Math.min(255, g))
      colorData[p4 + 2] = Math.max(0, Math.min(255, b))
      colorData[p4 + 3] = 255
      const rv = Math.round(212 - h * 34 + baseMoss * 22)
      roughData[p4] = roughData[p4 + 1] = roughData[p4 + 2] = rv
      roughData[p4 + 3] = 255
    }
  }
  const at = (x: number, y: number) => heights[(((y % size) + size) % size) * size + (((x % size) + size) % size)]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1))
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1))
      const nx = -dx * 3.2, ny = -dy * 3.2, nz = 1
      const inv = 1 / (Math.hypot(nx, ny, nz) || 1)
      const p4 = (y * size + x) * 4
      normalData[p4] = Math.round((nx * inv * 0.5 + 0.5) * 255)
      normalData[p4 + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255)
      normalData[p4 + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255)
      normalData[p4 + 3] = 255
    }
  }
  return {
    map: createDataTexture(colorData, size, THREE.SRGBColorSpace),
    normalMap: createDataTexture(normalData, size),
    roughnessMap: createDataTexture(roughData, size),
  }
}

// Alpha-cutout foliage spray sprite: rasterised in code (leaflets as rotated ellipses along twigs) into RGBA data.
function generateFoliageSpray(speciesKey: ShadeSpecies, seed: number): THREE.DataTexture {
  const size = 128
  const rng = createRng(seed + 41)
  const data = new Uint8Array(size * size * 4)
  const put = (x: number, y: number, r: number, g: number, b: number, a: number) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    const p4 = (y * size + x) * 4
    data[p4] = r
    data[p4 + 1] = g
    data[p4 + 2] = b
    data[p4 + 3] = Math.min(255, data[p4 + 3] + a)
  }
  const drawEllipse = (cx: number, cy: number, len: number, wid: number, angle: number, hr: number, hg: number, hb: number) => {
    const ca = Math.cos(angle), sa = Math.sin(angle)
    const rx = Math.ceil(Math.max(len, wid) + 2)
    for (let dy = -rx; dy <= rx; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        const px = cx + dx, py = cy + dy
        const lx = (dx * ca + dy * sa) / wid
        const ly = (-dx * sa + dy * ca) / len
        if (lx * lx + ly * ly <= 1) put(Math.round(px), Math.round(py), hr, hg, hb, 255)
      }
    }
  }
  const stemCount = speciesKey === "chamchuri" || speciesKey === "tamarind" ? 6 : 5
  for (let s = 0; s < stemCount; s++) {
    const startX = size * 0.5 + (rng() - 0.5) * 10
    const startY = size * 0.9
    const ang = -Math.PI / 2 + (s - (stemCount - 1) / 2) * 0.42 + (rng() - 0.5) * 0.16
    const branchLen = size * (0.46 + rng() * 0.22)
    const endX = startX + Math.cos(ang) * branchLen
    const endY = startY + Math.sin(ang) * branchLen
    for (let p = 1; p <= 12; p++) {
      const t = p / 12.5
      const px = startX + (endX - startX) * t
      const py = startY + (endY - startY) * t
      put(Math.round(px), Math.round(py), 92, 72, 53, 255)
    }
    const pairs = speciesKey === "chamchuri" ? 8 : speciesKey === "tamarind" ? 9 : 7
    for (let p = 1; p <= pairs; p++) {
      const t = p / (pairs + 0.5)
      const px = startX + (endX - startX) * t
      const py = startY + (endY - startY) * t
      const env = Math.sin(t * Math.PI * 0.9 + 0.15)
      const lLen = (speciesKey === "chamchuri" ? 30 : speciesKey === "tamarind" ? 24 : 26) * (0.65 + env * 0.45)
      const lWid = (speciesKey === "chamchuri" ? 10 : speciesKey === "tamarind" ? 7 : 9) * (0.75 + env * 0.35)
      const hs = (rng() - 0.45) * 0.8
      const gr = Math.max(0, Math.min(255, Math.round(128 + hs * 36)))
      const gg = Math.max(0, Math.min(255, Math.round(166 + hs * 28)))
      const gb = Math.max(0, Math.min(255, Math.round(76 + hs * 18)))
      drawEllipse(px - Math.sin(ang) * lLen * 0.4, py + Math.cos(ang) * lLen * 0.4, lLen * 0.5, lWid * 0.5, ang + 0.55, gr, gg, gb)
      drawEllipse(px + Math.sin(ang) * lLen * 0.4, py - Math.cos(ang) * lLen * 0.4, lLen * 0.5, lWid * 0.5, ang - 0.55, Math.round(gr * 0.88), Math.round(gg * 0.9), Math.round(gb * 0.86))
    }
  }
  const tex = createDataTexture(data, size, THREE.SRGBColorSpace)
  tex.minFilter = THREE.LinearFilter
  tex.generateMipmaps = false
  return tex
}

function createCurvedLeafCardGeometry(size: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(size, size, 1, 1)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = -((x * x + y * y) / (size * size)) * size * 0.28
    pos.setZ(i, z)
  }
  geo.computeVertexNormals()
  return geo
}

function mergeGeometries(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let vCount = 0
  let iCount = 0
  for (const g of list) {
    vCount += g.attributes.position.count
    iCount += g.index ? g.index.count : 0
  }
  const pos = new Float32Array(vCount * 3)
  const nrm = new Float32Array(vCount * 3)
  const uv = new Float32Array(vCount * 2)
  const idx = vCount > 65535 ? new Uint32Array(iCount) : new Uint16Array(iCount)
  let vo = 0
  let io = 0
  for (const g of list) {
    const p = g.attributes.position
    const n = g.attributes.normal
    const u = g.attributes.uv
    pos.set(p.array as ArrayLike<number>, vo * 3)
    nrm.set(n.array as ArrayLike<number>, vo * 3)
    if (u) uv.set(u.array as ArrayLike<number>, vo * 2)
    const gi = g.index
    if (gi) {
      for (let j = 0; j < gi.count; j++) idx[io + j] = (gi.getX(j) as number) + vo
      io += gi.count
    }
    vo += p.count
  }
  const merged = new THREE.BufferGeometry()
  merged.setAttribute("position", new THREE.BufferAttribute(pos, 3))
  merged.setAttribute("normal", new THREE.BufferAttribute(nrm, 3))
  merged.setAttribute("uv", new THREE.BufferAttribute(uv, 2))
  merged.setIndex(new THREE.BufferAttribute(idx, 1))
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

type ShadeEntry = {
  barkMats: Map<ShadeSpecies, THREE.MeshStandardMaterial>
  leafMats: Map<ShadeSpecies, THREE.MeshStandardMaterial>
  leafDepthMats: Map<ShadeSpecies, THREE.MeshDepthMaterial>
  barkMaps: Map<ShadeSpecies, { map: THREE.DataTexture; normalMap: THREE.DataTexture; roughnessMap: THREE.DataTexture }>
  leafTexs: Map<ShadeSpecies, THREE.DataTexture>
  built: Map<string, ShadeTemplate>
}

const SHADE_CACHE = new WeakMap<THREE.Material, ShadeEntry>()

function shadeEntry(owner: THREE.Material): ShadeEntry {
  const cached = SHADE_CACHE.get(owner)
  if (cached) return cached
  const entry: ShadeEntry = {
    barkMats: new Map(),
    leafMats: new Map(),
    leafDepthMats: new Map(),
    barkMaps: new Map(),
    leafTexs: new Map(),
    built: new Map(),
  }
  SHADE_CACHE.set(owner, entry)
  return entry
}

function shadeBarkMaps(owner: THREE.Material, species: ShadeSpecies) {
  const entry = shadeEntry(owner)
  let maps = entry.barkMaps.get(species)
  if (maps) return maps
  maps = generateBarkMaps(species, 25694)
  entry.barkMaps.set(species, maps)
  return maps
}

function shadeLeafTex(owner: THREE.Material, species: ShadeSpecies): THREE.DataTexture {
  const entry = shadeEntry(owner)
  let tex = entry.leafTexs.get(species)
  if (tex) return tex
  tex = generateFoliageSpray(species, 25694)
  tex.userData.shadeOwner = owner
  entry.leafTexs.set(species, tex)
  return tex
}

function shadeBarkMat(owner: THREE.Material, species: ShadeSpecies): THREE.MeshStandardMaterial {
  const entry = shadeEntry(owner)
  let mat = entry.barkMats.get(species)
  if (mat) return mat
  const maps = shadeBarkMaps(owner, species)
  mat = new THREE.MeshStandardMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: maps.roughnessMap,
    roughness: 0.92,
    metalness: 0.02,
    userData: { shadeOwner: owner },
  })
  entry.barkMats.set(species, mat)
  return mat
}

function shadeLeafMat(owner: THREE.Material, species: ShadeSpecies): THREE.MeshStandardMaterial {
  const entry = shadeEntry(owner)
  let mat = entry.leafMats.get(species)
  if (mat) return mat
  mat = new THREE.MeshStandardMaterial({
    map: shadeLeafTex(owner, species),
    alphaTest: 0.44,
    side: THREE.DoubleSide,
    roughness: 0.62,
    metalness: 0.02,
    userData: { shadeOwner: owner },
  })
  entry.leafMats.set(species, mat)
  return mat
}

function shadeLeafDepthMat(owner: THREE.Material, species: ShadeSpecies): THREE.MeshDepthMaterial {
  const entry = shadeEntry(owner)
  let mat = entry.leafDepthMats.get(species)
  if (mat) return mat
  mat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: shadeLeafTex(owner, species),
    alphaTest: 0.44,
  })
  entry.leafDepthMats.set(species, mat)
  return mat
}

function buildShadeWood(speciesKey: ShadeSpecies, seed: number, variant: number): THREE.BufferGeometry {
  const meta = SHADE_SPECIES_META[speciesKey]
  const rng = createRng(seed + variant * 7919)
  const ageScale = 1
  const pieces: THREE.BufferGeometry[] = []
  const addTaperedBranch = (points: THREE.Vector3[], rStart: number, rEnd: number, radialSegs = 8, tubularSegs = 10) => {
    const curve = new THREE.CatmullRomCurve3(points)
    const geo = new THREE.TubeGeometry(curve, tubularSegs, 1, radialSegs, false)
    const pos = geo.attributes.position
    const frames = curve.computeFrenetFrames(tubularSegs, false)
    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs
      const center = curve.getPointAt(t)
      const radius = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.85))
      const N = frames.normals[i]
      const B = frames.binormals[i]
      for (let j = 0; j <= radialSegs; j++) {
        const theta = (j / radialSegs) * Math.PI * 2
        const cosT = Math.cos(theta), sinT = Math.sin(theta)
        const idx = i * (radialSegs + 1) + j
        pos.setXYZ(
          idx,
          center.x + (N.x * cosT + B.x * sinT) * radius,
          center.y + (N.y * cosT + B.y * sinT) * radius,
          center.z + (N.z * cosT + B.z * sinT) * radius
        )
      }
    }
    geo.computeVertexNormals()
    pieces.push(geo)
    return curve
  }

  const trunkH = meta.trunkHeight * ageScale
  const trunkR = meta.trunkRadius * ageScale
  const leanX = (rng() - 0.5) * 0.65 * ageScale
  const leanZ = (rng() - 0.5) * 0.65 * ageScale
  const trunkTop = new THREE.Vector3(leanX, trunkH, leanZ)
  addTaperedBranch(
    [new THREE.Vector3(0, -0.25, 0), new THREE.Vector3(leanX * 0.25, trunkH * 0.35, leanZ * 0.25), new THREE.Vector3(leanX * 0.68, trunkH * 0.72, leanZ * 0.68), trunkTop],
    trunkR * 1.18,
    trunkR * 0.72,
    7,
    6
  )

  for (let i = 0; i < meta.buttressCount; i++) {
    const ang = (i / meta.buttressCount) * Math.PI * 2 + (rng() - 0.5) * 0.42
    const rootLen = trunkR * (2.6 + rng() * 1.9)
    const rx = Math.cos(ang) * rootLen
    const rz = Math.sin(ang) * rootLen
    const midX = Math.cos(ang + (rng() - 0.5) * 0.25) * rootLen * 0.52
    const midZ = Math.sin(ang + (rng() - 0.5) * 0.25) * rootLen * 0.52
    addTaperedBranch(
      [new THREE.Vector3(Math.cos(ang) * trunkR * 0.35, trunkH * 0.34, Math.sin(ang) * trunkR * 0.35), new THREE.Vector3(midX, 0.22 * ageScale, midZ), new THREE.Vector3(rx, -0.14, rz)],
      trunkR * 0.36,
      0.08 * ageScale,
      4,
      4
    )
  }

  const foliageAnchors: Array<{ pos: THREE.Vector3; radius: number; depth: number }> = []
  const boughStarts: THREE.Vector3[] = []
  const growBranch = (start: THREE.Vector3, dir: THREE.Vector3, length: number, radius: number, depth: number) => {
    const droop = depth === 1 ? -0.14 : depth === 2 ? -0.06 : 0.04
    const wobble = () => (rng() - 0.5) * length * 0.28
    const p1 = start.clone().addScaledVector(dir, length * 0.36).add(new THREE.Vector3(wobble() * 0.5, length * 0.08, wobble() * 0.5))
    const p2 = start.clone().addScaledVector(dir, length * 0.72).add(new THREE.Vector3(wobble() * 0.7, droop * length * 0.5, wobble() * 0.7))
    const end = start.clone().addScaledVector(dir, length).add(new THREE.Vector3(wobble(), droop * length, wobble()))
    const rEnd = radius * (depth === meta.maxDepth ? 0.38 : 0.62)
    addTaperedBranch([start, p1, p2, end], radius, rEnd, depth === 1 ? 5 : 4, depth === 1 ? 6 : 4)
    if (depth === 1 && rng() > 0.2) boughStarts.push(p2.clone())
    if (depth >= meta.maxDepth - 1) {
      foliageAnchors.push({ pos: p2.clone(), radius: length * 0.72, depth })
      foliageAnchors.push({ pos: end.clone(), radius: length * 0.92, depth })
    }
    if (depth >= meta.maxDepth) return
    const childCount = depth === 1 ? (3 + (rng() > 0.45 ? 1 : 0)) : (2 + (rng() > 0.5 ? 1 : 0))
    for (let c = 0; c < childCount; c++) {
      const yaw = (c / childCount) * Math.PI * 2 + (rng() - 0.5) * 0.85
      const upBias = speciesKey === "chamchuri" ? (depth === 1 ? 0.32 : 0.24) : 0.42
      const cDir = dir.clone().add(new THREE.Vector3(Math.cos(yaw) * 0.62, upBias + (rng() - 0.4) * 0.25, Math.sin(yaw) * 0.62)).normalize()
      growBranch(end, cDir, length * (0.68 + rng() * 0.16), rEnd * 0.92, depth + 1)
    }
  }
  for (let i = 0; i < meta.boughCount; i++) {
    const ang = (i / meta.boughCount) * Math.PI * 2 + (rng() - 0.5) * 0.45
    const elev = speciesKey === "chamchuri" ? (0.36 + rng() * 0.22) : speciesKey === "banyan" ? (0.32 + rng() * 0.24) : (0.55 + rng() * 0.26)
    const dir = new THREE.Vector3(Math.cos(ang), elev, Math.sin(ang)).normalize()
    const bLen = (3.4 + rng() * 1.1) * meta.spread * 0.72 * ageScale
    growBranch(trunkTop.clone().add(new THREE.Vector3(0, -0.18 * ageScale, 0)), dir, bLen, trunkR * 0.48, 1)
  }
  for (let a = 0; a < meta.aerialRoots && boughStarts.length > 0; a++) {
    const src = boughStarts[Math.floor(rng() * boughStarts.length)].clone()
    src.x += (rng() - 0.5) * 0.85
    src.z += (rng() - 0.5) * 0.85
    const reachGround = speciesKey === "banyan" || rng() > 0.65
    const endY = reachGround ? -0.12 : src.y - 1.2 - rng() * 1.4
    addTaperedBranch(
      [src, new THREE.Vector3(src.x + (rng() - 0.5) * 0.22, (src.y + endY) * 0.5, src.z + (rng() - 0.5) * 0.22), new THREE.Vector3(src.x + (rng() - 0.5) * 0.18, endY, src.z + (rng() - 0.5) * 0.18)],
      0.045 * ageScale,
      reachGround ? 0.068 * ageScale : 0.015,
      3,
      3
    )
  }
  const merged = mergeGeometries(pieces)
  merged.userData.foliageAnchors = foliageAnchors
  return merged
}

function buildShadeCards(speciesKey: ShadeSpecies, seed: number, variant: number, anchors: Array<{ pos: THREE.Vector3; radius: number; depth: number }>, totalCards: number): { matrices: THREE.Matrix4[]; colors: THREE.Color[] } {
  const meta = SHADE_SPECIES_META[speciesKey]
  const rng = createRng(seed + 41 + variant * 7919)
  const matrices: THREE.Matrix4[] = []
  const colors: THREE.Color[] = []
  const dummy = new THREE.Object3D()
  const cDeep = new THREE.Color(meta.leafDeep)
  const cMid = new THREE.Color(meta.leafMid)
  const cTip = new THREE.Color(meta.leafTip)
  const cDry = new THREE.Color(meta.leafDry)
  const tint = new THREE.Color()
  let maxY = 1
  for (const a of anchors) if (a.pos.y > maxY) maxY = a.pos.y
  const trunkH = meta.trunkHeight
  const ageScale = 1
  for (let i = 0; i < totalCards; i++) {
    const anchor = anchors[Math.floor(rng() * anchors.length)]
    const theta = rng() * Math.PI * 2
    const phi = Math.acos(2 * rng() - 1)
    const r = Math.pow(rng(), 0.55) * anchor.radius
    const lx = anchor.pos.x + Math.sin(phi) * Math.cos(theta) * r * 1.18
    const ly = anchor.pos.y + Math.cos(phi) * r * 0.62
    const lz = anchor.pos.z + Math.sin(phi) * Math.sin(theta) * r * 1.18
    dummy.position.set(lx, ly, lz)
    dummy.rotation.set((rng() - 0.5) * 1.45, rng() * Math.PI * 2, (rng() - 0.5) * 1.45)
    const s = 0.72 + rng() * 0.68
    dummy.scale.set(s, s, s)
    dummy.updateMatrix()
    matrices.push(dummy.matrix.clone())
    const hFrac = THREE.MathUtils.clamp((ly - trunkH * 0.6) / Math.max(1.5, maxY - trunkH * 0.5), 0, 1)
    const radFrac = THREE.MathUtils.clamp(Math.hypot(lx, lz) / (meta.spread * 5.2 * ageScale), 0, 1)
    const lit = THREE.MathUtils.clamp(hFrac * 0.62 + radFrac * 0.42, 0, 1)
    if (lit < 0.45) tint.copy(cDeep).lerp(cMid, lit / 0.45)
    else tint.copy(cMid).lerp(cTip, (lit - 0.45) / 0.55)
    if (rng() < 0.04) tint.lerp(cDry, 0.72)
    colors.push(tint.clone())
  }
  return { matrices, colors }
}

function buildTemplate(owner: THREE.Material, speciesKey: ShadeSpecies, variant: number): ShadeTemplate {
  const entry = shadeEntry(owner)
  const key = speciesKey + ":" + variant
  const cached = entry.built.get(key)
  if (cached) return cached
  const meta = SHADE_SPECIES_META[speciesKey]
  const seed = 25694 + variant * 31
  const wood = buildShadeWood(speciesKey, seed, variant)
  const anchors = wood.userData.foliageAnchors as Array<{ pos: THREE.Vector3; radius: number; depth: number }>
  const cardTotal = Math.max(220, Math.round(meta.cardCount * 0.085))
  const { matrices, colors } = buildShadeCards(speciesKey, seed, variant, anchors, cardTotal)
  const cards = createCurvedLeafCardGeometry(meta.cardSize)
  const tpl: ShadeTemplate = {
    species: speciesKey,
    meta,
    wood,
    cards,
    cardMatrices: matrices,
    cardColors: colors,
    barkMat: shadeBarkMat(owner, speciesKey),
    leafMat: shadeLeafMat(owner, speciesKey),
    leafDepthMat: shadeLeafDepthMat(owner, speciesKey),
  }
  entry.built.set(key, tpl)
  return tpl
}

export function shadeTreeTemplateFor(owner: THREE.Material, species: ShadeSpecies, variant: 0 | 1 | 2): ShadeTemplate {
  return buildTemplate(owner, species, variant)
}

export function shadeTreeDeepMaterial(owner: THREE.Material, species: ShadeSpecies): THREE.MeshDepthMaterial {
  return shadeLeafDepthMat(owner, species)
}

export function shadeTreeGroup(owner: THREE.Material, species: ShadeSpecies, variant: 0 | 1 | 2): THREE.Group {
  const tpl = buildTemplate(owner, species, variant)
  const g = new THREE.Group()
  const wood = new THREE.Mesh(tpl.wood, tpl.barkMat)
  wood.castShadow = true
  wood.receiveShadow = true
  g.add(wood)
  const leaf = new THREE.InstancedMesh(tpl.cards, tpl.leafMat, tpl.cardMatrices.length)
  for (let i = 0; i < tpl.cardMatrices.length; i++) {
    leaf.setMatrixAt(i, tpl.cardMatrices[i])
    leaf.setColorAt(i, tpl.cardColors[i])
  }
  leaf.instanceMatrix.needsUpdate = true
  leaf.instanceColor!.needsUpdate = true
  leaf.customDepthMaterial = tpl.leafDepthMat
  leaf.castShadow = true
  leaf.receiveShadow = true
  leaf.frustumCulled = true
  g.add(leaf)
  g.userData.shadeSpecies = species
  return g
}

// Kept for parity with the HTML: seeded noise remains available for future foliage colour variation.
export function createShadeNoise(seed: number | string) {
  return createNoise2D(seed)
}
