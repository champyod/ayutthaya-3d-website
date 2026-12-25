// Deliberate ground layer: tileable terrain detail maps, natural shoreline clutter,
// pad apron rings and dirt approach paths. All geometry is instanced or merged; no lights, no animation.
import * as THREE from 'three'
import { fbm, hash2 } from './noise'
import {
  DIRT_PATHS,
  LANDMARK_PADS,
  dirtPathPoint,
  getRiverSDF,
  getTerrainHeight,
} from './riverSDF'
import type { DirtLogic } from './dirtLogic'
import { dirtGroundTint, dirtSeasonPalette } from './dirtLogic'

export type GroundMaps = {
  map: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
  pavingMap: THREE.CanvasTexture
  pavingRoughnessMap: THREE.CanvasTexture
  pavingBumpMap: THREE.CanvasTexture
  soilMap: THREE.CanvasTexture
  soilNormalMap: THREE.CanvasTexture
  soilRoughnessMap: THREE.CanvasTexture
}

type Blob = { x: number; y: number; rx: number; ry: number; tone: number; rot: number }

function makeCanvas(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas context unavailable')
  return { canvas, ctx }
}

function wrapIndex(n: number, period: number): number {
  return ((n % period) + period) % period
}

function latticeHash(x: number, y: number): number {
  let n = Math.imul(x + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(y + 0x7f4a7c15, 0xc2b2ae35)
  n ^= n >>> 15
  n = Math.imul(n, 0x2c1b3c6d)
  n ^= n >>> 12
  n = Math.imul(n, 0x297a2d39)
  n ^= n >>> 15
  return (n >>> 0) / 4294967295
}

function periodicNoise(x: number, y: number, px: number, py: number): number {
  const xi = Math.floor(x), yi = Math.floor(y)
  const xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const x0 = wrapIndex(xi, px), x1 = wrapIndex(xi + 1, px)
  const y0 = wrapIndex(yi, py), y1 = wrapIndex(yi + 1, py)
  const a = latticeHash(x0, y0)
  const b = latticeHash(x1, y0)
  const c = latticeHash(x0, y1)
  const d = latticeHash(x1, y1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

function tileFbm(u: number, v: number, period: number, octaves: number): number {
  let val = 0, amp = 0.5, p = period
  for (let i = 0; i < octaves; i++) {
    val += amp * periodicNoise(u * p, v * p, p, p)
    p *= 2
    amp *= 0.5
  }
  return val
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n)
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function wrapDraw(ctx: CanvasRenderingContext2D, size: number, draw: () => void): void {
  for (const ox of [0, -size, size]) {
    for (const oy of [0, -size, size]) {
      ctx.save()
      ctx.translate(ox, oy)
      draw()
      ctx.restore()
    }
  }
}

function drawBlob(ctx: CanvasRenderingContext2D, size: number, blob: Blob, fill: (tone: number) => string, shadow: string | null): void {
  wrapDraw(ctx, size, () => {
    ctx.save()
    ctx.translate(blob.x, blob.y)
    ctx.rotate(blob.rot)
    if (shadow) {
      ctx.fillStyle = shadow
      ctx.beginPath()
      ctx.ellipse(0.9, 1.1, blob.rx, blob.ry, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = fill(blob.tone)
    ctx.beginPath()
    ctx.ellipse(0, 0, blob.rx, blob.ry, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  })
}

function createBlobs(count: number, salt: number, minR: number, maxR: number, flat: number): Blob[] {
  const list: Blob[] = []
  for (let i = 0; i < count; i++) {
    const rx = minR + hash2(i * 1.7 + salt, salt * 0.37) * (maxR - minR)
    list.push({
      x: hash2(i * 2.3 + salt, 1.1 + salt) * 256,
      y: hash2(i * 0.91 + salt * 3.1, 4.7 - salt) * 256,
      rx,
      ry: rx * (flat + hash2(i * 3.7 + salt, 8.3) * 0.4),
      tone: hash2(i * 5.1 + salt, 2.9 + salt),
      rot: hash2(i * 4.3 + salt, 6.1) * Math.PI,
    })
  }
  return list
}

export function createGroundMaps(soil: { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture }): GroundMaps {
  const SIZE = 256
  const pebbles = createBlobs(120, 1.3, 1.6, 4.6, 0.55)
  const damp = createBlobs(14, 4.7, 20, 52, 0.55)

  const color = makeCanvas(SIZE)
  const bump = makeCanvas(SIZE)
  const rough = makeCanvas(SIZE)
  const colorImg = color.ctx.createImageData(SIZE, SIZE)
  const bumpImg = bump.ctx.createImageData(SIZE, SIZE)
  const roughImg = rough.ctx.createImageData(SIZE, SIZE)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE, v = y / SIZE
      const n1 = tileFbm(u, v, 4, 3)
      const n2 = tileFbm(u + 0.37, v + 0.61, 9, 2)
      const n3 = tileFbm(u + 0.11, v + 0.83, 22, 2)
      const r = clamp01(0.90 + (n1 - 0.5) * 0.25 + (n2 - 0.5) * 0.13 + (n3 - 0.5) * 0.06)
      const g = clamp01(0.91 + (n1 - 0.5) * 0.27 + (n2 - 0.5) * 0.12 + (n3 - 0.5) * 0.07)
      const bl = clamp01(0.85 + (n1 - 0.5) * 0.19 + (n2 - 0.5) * 0.08 + (n3 - 0.5) * 0.05)
      const bv = clampByte(128 + (n1 - 0.5) * 150 + (n2 - 0.5) * 90 + (n3 - 0.5) * 60)
      const rv = clampByte(234 + (n2 - 0.5) * 22)
      const o = (y * SIZE + x) * 4
      colorImg.data[o] = clampByte(r * 255)
      colorImg.data[o + 1] = clampByte(g * 255)
      colorImg.data[o + 2] = clampByte(bl * 255)
      colorImg.data[o + 3] = 255
      bumpImg.data[o] = bv
      bumpImg.data[o + 1] = bv
      bumpImg.data[o + 2] = bv
      bumpImg.data[o + 3] = 255
      roughImg.data[o] = rv
      roughImg.data[o + 1] = rv
      roughImg.data[o + 2] = rv
      roughImg.data[o + 3] = 255
    }
  }
  color.ctx.putImageData(colorImg, 0, 0)
  bump.ctx.putImageData(bumpImg, 0, 0)
  rough.ctx.putImageData(roughImg, 0, 0)

  for (const blob of damp) {
    wrapDraw(color.ctx, SIZE, () => {
      const grad = color.ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.rx)
      grad.addColorStop(0, 'rgba(58,47,34,0.24)')
      grad.addColorStop(0.65, 'rgba(64,52,37,0.14)')
      grad.addColorStop(1, 'rgba(64,52,37,0)')
      color.ctx.fillStyle = grad
      color.ctx.beginPath()
      color.ctx.ellipse(blob.x, blob.y, blob.rx, blob.ry, blob.rot, 0, Math.PI * 2)
      color.ctx.fill()
    })
    wrapDraw(bump.ctx, SIZE, () => {
      const grad = bump.ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.rx)
      grad.addColorStop(0, 'rgba(72,72,72,0.32)')
      grad.addColorStop(1, 'rgba(90,90,90,0)')
      bump.ctx.fillStyle = grad
      bump.ctx.beginPath()
      bump.ctx.ellipse(blob.x, blob.y, blob.rx, blob.ry, blob.rot, 0, Math.PI * 2)
      bump.ctx.fill()
    })
    wrapDraw(rough.ctx, SIZE, () => {
      const grad = rough.ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.rx)
      grad.addColorStop(0, 'rgba(148,148,148,0.72)')
      grad.addColorStop(1, 'rgba(170,170,170,0)')
      rough.ctx.fillStyle = grad
      rough.ctx.beginPath()
      rough.ctx.ellipse(blob.x, blob.y, blob.rx, blob.ry, blob.rot, 0, Math.PI * 2)
      rough.ctx.fill()
    })
  }
  for (const blob of pebbles) {
    drawBlob(color.ctx, SIZE, blob, (t) => `rgba(${Math.round(190 + t * 45)},${Math.round(182 + t * 42)},${Math.round(164 + t * 36)},0.62)`, 'rgba(54,45,35,0.34)')
    drawBlob(bump.ctx, SIZE, blob, (t) => `rgba(${Math.round(205 + t * 45)},${Math.round(205 + t * 45)},${Math.round(205 + t * 45)},0.86)`, 'rgba(40,40,40,0.6)')
    drawBlob(rough.ctx, SIZE, blob, (t) => `rgba(${Math.round(176 + t * 30)},${Math.round(176 + t * 30)},${Math.round(176 + t * 30)},0.8)`, null)
  }
  for (let i = 0; i < 220; i++) {
    const gx = hash2(i * 1.3, 5.1) * SIZE
    const gy = hash2(i * 2.7, 9.3) * SIZE
    const ang = hash2(i * 0.7, 3.3) * Math.PI
    const len = 2.2 + hash2(i * 4.1, 1.9) * 4.5
    wrapDraw(color.ctx, SIZE, () => {
      color.ctx.strokeStyle = i % 3 === 0 ? 'rgba(88,104,64,0.34)' : 'rgba(108,112,66,0.26)'
      color.ctx.lineWidth = 0.8
      color.ctx.beginPath()
      color.ctx.moveTo(gx, gy)
      color.ctx.lineTo(gx + Math.cos(ang) * len, gy + Math.sin(ang) * len)
      color.ctx.stroke()
    })
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean, repeatX = 48, repeatY = 44): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    tex.repeat.set(repeatX, repeatY)
    return tex
  }

  const paving = makeCanvas(256)
  const pavingRough = makeCanvas(256)
  const pavingBump = makeCanvas(256)
  {
    const ctx = paving.ctx
    const rctx = pavingRough.ctx
    const bctx = pavingBump.ctx
    ctx.fillStyle = "rgba(46,34,24,1)"
    ctx.fillRect(0, 0, 256, 256)
    rctx.fillStyle = "rgba(150,150,150,1)"
    rctx.fillRect(0, 0, 256, 256)
    bctx.fillStyle = "rgba(70,70,70,1)"
    bctx.fillRect(0, 0, 256, 256)
    const rows = 8
    const cols = 4
    const bw = 256 / cols
    const bh = 256 / rows
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * bw * 0.5
      for (let c = -1; c <= cols; c++) {
        const bx = c * bw + off + 2
        const by = r * bh + 2
        const hk = hash2(r * 3.7 + 1.3, c * 5.1 + 2.9)
        ctx.fillStyle = "rgb(" + Math.round(128 + hk * 34) + "," + Math.round(58 + hk * 26) + "," + Math.round(40 + hk * 18) + ")"
        ctx.fillRect(bx, by, bw - 4, bh - 4)
        rctx.fillStyle = "rgba(" + Math.round(196 + hk * 28) + "," + Math.round(196 + hk * 28) + "," + Math.round(196 + hk * 28) + ",1)"
        rctx.fillRect(bx, by, bw - 4, bh - 4)
        bctx.fillStyle = "rgb(" + Math.round(176 + hk * 50) + "," + Math.round(176 + hk * 50) + "," + Math.round(176 + hk * 50) + ")"
        bctx.fillRect(bx, by, bw - 4, bh - 4)
        if (hk > 0.72) {
          ctx.fillStyle = "rgba(86,104,58,0.5)"
          ctx.fillRect(bx + bw * 0.15, by + bh * 0.15, bw * 0.18, bh * 0.18)
        }
      }
    }
  }

  return {
    map: setup(color.canvas, true),
    bumpMap: setup(bump.canvas, false),
    roughnessMap: setup(rough.canvas, false),
    pavingMap: setup(paving.canvas, true, 40, 40),
    pavingRoughnessMap: setup(pavingRough.canvas, false, 40, 40),
    pavingBumpMap: setup(pavingBump.canvas, false, 40, 40),
    soilMap: soil.map,
    soilNormalMap: soil.normalMap,
    soilRoughnessMap: soil.roughnessMap,
  }
}

// Soil terrain material: the ported Ayutthaya soil albedo/normal/roughness maps with the demo's
// world-space anti-tiling blend; per-vertex demo shading attributes (moist, path, ao) drive the
// dry/mid/wet season tint, path compaction colour and wet-band roughness modulation.
export function createTerrainMaterial(maps: GroundMaps, dirt: DirtLogic): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: maps.soilMap,
    normalMap: maps.soilNormalMap,
    normalScale: new THREE.Vector2(dirt.normalScale, dirt.normalScale),
    roughnessMap: maps.soilRoughnessMap,
    roughness: dirt.baseRoughness,
    metalness: 0.02,
  })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", [
        "#include <common>",
        "attribute vec3 aDirtShade;",
        "varying vec3 vAyWorldPos;",
        "varying vec3 vDirtShade;",
      ].join("\n"))
      .replace(
        "#include <begin_vertex>",
        [
          "#include <begin_vertex>",
          "vec4 ayWp = modelMatrix * vec4(transformed, 1.0);",
          "vAyWorldPos = ayWp.xyz;",
          "vDirtShade = aDirtShade;",
        ].join("\n"),
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        [
          "#include <common>",
          "varying vec3 vAyWorldPos;",
          "varying vec3 vDirtShade;",
          "float ayHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }",
          "float ayNoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(ayHash(i + vec2(0.0, 0.0)), ayHash(i + vec2(1.0, 0.0)), u.x), mix(ayHash(i + vec2(0.0, 1.0)), ayHash(i + vec2(1.0, 1.0)), u.x), u.y); }",
        ].join("\n"),
      )
      .replace(
        "#include <map_fragment>",
        [
          "#include <map_fragment>",
          "#ifdef USE_MAP",
          "vec2 wpXZ = vAyWorldPos.xz;",
          "vec2 uvA = wpXZ * 0.42;",
          "float ca = 0.7986355; float sa = 0.6018150;",
          "vec2 uvB = mat2(ca, -sa, sa, ca) * (wpXZ * 0.165);",
          "float cb = -0.3907311; float sb = 0.9205049;",
          "vec2 uvC = mat2(cb, -sb, sb, cb) * (wpXZ * 0.068);",
          "vec4 colA = texture2D(map, uvA);",
          "vec4 colB = texture2D(map, uvB);",
          "vec4 colC = texture2D(map, uvC);",
          "float blendN = ayNoise(wpXZ * 0.22 + vec2(4.2, 1.9));",
          "float blendM = ayNoise(wpXZ * 0.09 - vec2(2.7, 5.1));",
          "vec4 mixedTex = mix(colA, colB, smoothstep(0.25, 0.75, blendN) * 0.68);",
          "mixedTex = mix(mixedTex, colC, smoothstep(0.2, 0.8, blendM) * 0.42);",
          "diffuseColor *= mixedTex;",
          "#endif",
          "diffuseColor.rgb *= 1.0 + (ayNoise(wpXZ * 0.085 - vec2(2.7, 5.1)) - 0.5) * 0.14;",
        ].join("\n"),
      )
      .replace(
        "#include <roughnessmap_fragment>",
        [
          "#include <roughnessmap_fragment>",
          "float rMoist = smoothstep(0.55, 0.95, vDirtShade.x);",
          "roughnessFactor = mix(roughnessFactor, 0.55, rMoist * 0.7);",
          "roughnessFactor = mix(roughnessFactor, 0.96, clamp(vDirtShade.y, 0.0, 1.0) * 0.25);",
        ].join("\n"),
      )
  }
  mat.customProgramCacheKey = () => "ayutthayaDirtTerrainLogic"
  return mat
}

// Terrain-shaped site ground caps for L0 (Japanese Village) and L1 (Baan Hollanda). Instead of pad boxes,
// each site is a high-resolution terrain-conforming surface: flat courtyard/lawn at the model ground datum,
// a smooth apron blending down to live terrain on the land sides, and a clipped west edge that meets the
// rotated bank-edge revetment from behind. L1 keeps its sunken excavation basin inside the cap.
type SiteGroundSpec = {
  id: string
  kind: "l0" | "l1"
  rootX: number
  rootZ: number
  rot: number
  rootY: number
  scale: number
  offsetX: number
  offsetZ: number
  groundTop: number
  zCore: number
  xEastCore: number
  margin: number
  slopeTan: number
  pivotLocal: number
  wallBackRelLocal: number
  pit?: { floorLocal: number }
}

const SITE_GROUND_SCALE = 0.55
const SITE_GROUND_OFFSET_X = 2.7 - 0.55 * 0.35
const SITE_GROUND_SPECS: SiteGroundSpec[] = [
  {
    id: "L0",
    kind: "l0",
    rootX: 148,
    rootZ: 152,
    rot: 0.12,
    rootY: getTerrainHeight(152, 152),
    scale: SITE_GROUND_SCALE,
    offsetX: SITE_GROUND_OFFSET_X,
    offsetZ: 0,
    groundTop: 0,
    zCore: 13.4,
    xEastCore: 21.4,
    margin: 2.2,
    slopeTan: 0.081,
    pivotLocal: SITE_GROUND_OFFSET_X + SITE_GROUND_SCALE * 0.35,
    wallBackRelLocal: SITE_GROUND_SCALE * 0.76,
  },
  {
    id: "L1",
    kind: "l1",
    rootX: 132,
    rootZ: 86,
    rot: 0.22,
    rootY: getTerrainHeight(136, 86),
    scale: SITE_GROUND_SCALE,
    offsetX: SITE_GROUND_OFFSET_X,
    offsetZ: 0,
    groundTop: 0.49,
    zCore: 11.0,
    xEastCore: 14.4,
    margin: 4.2,
    slopeTan: 0.087,
    pivotLocal: SITE_GROUND_OFFSET_X + SITE_GROUND_SCALE * 0.35,
    wallBackRelLocal: SITE_GROUND_SCALE * 0.82,
    pit: { floorLocal: 0.49 - SITE_GROUND_SCALE * 0.82 },
  },
]

function siteWallBackLocal(spec: SiteGroundSpec, lz: number): number {
  return spec.pivotLocal + spec.wallBackRelLocal * Math.sqrt(1 + spec.slopeTan * spec.slopeTan) + lz * spec.slopeTan - 0.04
}

function siteWorldToLocal(spec: SiteGroundSpec, x: number, z: number): { lx: number; lz: number } {
  const c = Math.cos(spec.rot), s = Math.sin(spec.rot)
  const dx = x - spec.rootX, dz = z - spec.rootZ
  return { lx: dx * c - dz * s, lz: dx * s + dz * c }
}

function siteLocalToWorld(spec: SiteGroundSpec, lx: number, lz: number): { x: number; z: number } {
  const c = Math.cos(spec.rot), s = Math.sin(spec.rot)
  return { x: spec.rootX + lx * c + lz * s, z: spec.rootZ - lx * s + lz * c }
}

function inSiteCapFootprint(x: number, z: number): boolean {
  for (const spec of SITE_GROUND_SPECS) {
    const { lx, lz } = siteWorldToLocal(spec, x, z)
    const zLimit = spec.zCore + spec.margin + 1.5
    if (Math.abs(lz) > zLimit) continue
    const west = siteWallBackLocal(spec, lz) - 1.5
    const east = spec.xEastCore + spec.margin + 1.5
    if (lx >= west && lx <= east) return true
  }
  return false
}

// Demo height detail + shading sampled per terrain vertex. Land vertices get the demo's dry/mid/wet/path
// palette (x contact AO x hollow darkening) replacing the old terrain colours; water and steep banks keep
// their previous colours so the river shape stays untouched.
export function applyDirtTerrainDetail(geo: THREE.BufferGeometry, logic: DirtLogic): void {
  const pos = geo.attributes.position as THREE.BufferAttribute
  const colors = geo.attributes.color as THREE.BufferAttribute | undefined
  if (!colors) return
  const shade = new Float32Array(pos.count * 3)
  const palette = dirtSeasonPalette(logic.season)
  const tmp = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const y = pos.getY(i)
    const sdf = getRiverSDF(x, z)
    const isLand = y > 0.25 && sdf > 0.5
    const capSite = isLand && inSiteCapFootprint(x, z)
    let w = 0
    if (isLand && !capSite) {
      const e = 0.75
      const hL = getTerrainHeight(x - e, z)
      const hR = getTerrainHeight(x + e, z)
      const hD = getTerrainHeight(x, z - e)
      const hU = getTerrainHeight(x, z + e)
      const slope = Math.hypot(hR - hL, hU - hD) / (2 * e)
      w = 1 - Math.min(1, Math.max(0, (slope - 0.12) / 0.35))
    }
    const moist = logic.moistureAt(x, z) * w
    const path = logic.pathMask(x, z) * w
    const detail = capSite ? 0 : logic.detailHeightAt(x, z) * w
    const ao = capSite ? 1 : logic.contactAoAt(x, z, detail)
    pos.setY(i, y + detail)
    if (isLand) {
      dirtGroundTint(tmp, palette, moist, path)
      tmp.multiplyScalar(ao)
      colors.setXYZ(i, tmp.r, tmp.g, tmp.b)
    }
    shade[i * 3] = moist
    shade[i * 3 + 1] = path
    shade[i * 3 + 2] = ao
  }
  geo.setAttribute("aDirtShade", new THREE.BufferAttribute(shade, 3))
  pos.needsUpdate = true
  colors.needsUpdate = true
  geo.computeVertexNormals()
}

export function groundBlockedAt(x: number, z: number): boolean {
  return inSiteExclusion(x, z) || inPavingPatch(x, z) || nearDirtPath(x, z, 0.7)
}

type SiteExclusion = {
  rootX: number
  rootZ: number
  cos: number
  sin: number
  x0: number
  x1: number
  z0: number
  z1: number
  radius?: number
}

// Local ground footprints of the landmark detail layers (expanded ~1 m) so global clutter never covers
// embankments, terraces, landings, aprons or platform pads.
const SITE_EXCLUSIONS: SiteExclusion[] = [
  { rootX: 148, rootZ: 152, cos: Math.cos(0.12), sin: Math.sin(0.12), x0: -16, x1: 42, z0: -24, z1: 32 },
  { rootX: 132, rootZ: 86, cos: Math.cos(0.22), sin: Math.sin(0.22), x0: -18, x1: 32, z0: -24, z1: 24 },
  { rootX: 106, rootZ: 24, cos: Math.cos(0.46), sin: Math.sin(0.46), x0: -18, x1: 31, z0: -18, z1: 23 },
  { rootX: 44, rootZ: -15, cos: 1, sin: 0, x0: 0, x1: 0, z0: 0, z1: 0, radius: 30 },
  { rootX: -80, rootZ: 46, cos: Math.cos(Math.PI * 0.52), sin: Math.sin(Math.PI * 0.52), x0: -26, x1: 24, z0: -24, z1: 24 },
  { rootX: -195, rootZ: -74, cos: 1, sin: 0, x0: -28, x1: 38, z0: -24, z1: 24 },
]

function inSiteExclusion(x: number, z: number): boolean {
  for (const ex of SITE_EXCLUSIONS) {
    const dx = x - ex.rootX, dz = z - ex.rootZ
    if (ex.radius !== undefined) {
      if (dx * dx + dz * dz < ex.radius * ex.radius) return true
      continue
    }
    const lx = dx * ex.cos - dz * ex.sin
    const lz = dx * ex.sin + dz * ex.cos
    if (lx >= ex.x0 && lx <= ex.x1 && lz >= ex.z0 && lz <= ex.z1) return true
  }
  return false
}

function nearDirtPath(x: number, z: number, margin: number): boolean {
  for (const path of DIRT_PATHS) {
    for (let i = 0; i <= 6; i++) {
      const p = dirtPathPoint(path, (i / 6) * path.length)
      if (Math.hypot(x - p.x, z - p.z) < path.width * 0.55 + margin) return true
    }
  }
  return false
}

type PavingPatch = {
  x: number
  z: number
  rot: number
  hx: number
  hz: number
  kind: "laterite" | "brick"
  avenue?: boolean
}

// Paving near the existing detail sites: a laterite slab courtyard at Wat Phanan Choeng, a laterite
// avenue along the village road approach, and fired brick aprons/paths at Pom Phet, Wat
// Chaiwatthanaram and the Portuguese settlement. L0/L1 sites are shaped by the terrain caps below.
const PAVING_PATCHES: PavingPatch[] = [
  { x: 114, z: 20, rot: 0.46, hx: 5.0, hz: 4.8, kind: "laterite" },
  { x: 44, z: -15, rot: Math.PI * 0.24, hx: 4.6, hz: 4.6, kind: "brick" },
  { x: -84, z: 42, rot: Math.PI * 0.52, hx: 5.2, hz: 4.6, kind: "brick" },
  { x: -190, z: -80, rot: 0, hx: 4.8, hz: 4.8, kind: "brick" },
  { x: 196.4, z: 156.0, rot: 0.152, hx: 0.62, hz: 5.6, kind: "laterite", avenue: true },
  { x: 160.2, z: 125.5, rot: 1.116, hx: 0.56, hz: 6.0, kind: "brick" },
  { x: -121.5, z: 66.0, rot: -0.308, hx: 0.52, hz: 6.0, kind: "brick" },
  { x: -206.0, z: -108.4, rot: 0, hx: 0.56, hz: 5.6, kind: "brick" },
]

function forPavingLattice(
  x: number,
  z: number,
  step: number,
  fn: (gx: number, gz: number, x: number, z: number) => void,
): void {
  for (const patch of PAVING_PATCHES) {
    const c = Math.cos(patch.rot), sn = Math.sin(patch.rot)
    const r = Math.hypot(patch.hx, patch.hz) + 2.2
    const gx0 = Math.floor((patch.x - r) / step)
    const gx1 = Math.ceil((patch.x + r) / step)
    const gz0 = Math.floor((patch.z - r) / step)
    const gz1 = Math.ceil((patch.z + r) / step)
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const px = gx * step + 0.5 * step + (hash2(gx * 1.7 + 3.1, gz * 0.9 + 1.3) - 0.5) * step * 0.5
        const pz = gz * step + 0.5 * step + (hash2(gx * 0.8 + 5.7, gz * 1.4 + 2.9) - 0.5) * step * 0.5
        const dx = px - patch.x, dz = pz - patch.z
        if (dx * dx + dz * dz > r * r) continue
        const lx = dx * c - dz * sn
        const lz = dx * sn + dz * c
        const edgeWave = (fbm(px * 0.11 + 4.3, pz * 0.11 - 1.7, 2) - 0.5) * 1.3
        const ax = Math.abs(lx), az = Math.abs(lz)
        const inMain = ax < patch.hx && az < patch.hz
        const inRubble = ax >= patch.hx - 0.2 && ax < patch.hx + 1.4 && az < patch.hz + 1.4 && (ax - patch.hx) + (az - patch.hz) * 0.35 + edgeWave < 1.0
        const inMainEroded = inMain && !((ax > patch.hx - 0.45 && edgeWave < -0.2) || (az > patch.hz - 0.45 && edgeWave < -0.2))
        if (!inMainEroded && !inRubble) continue
        fn(gx, gz, px, pz)
      }
    }
  }
}

function inPavingPatch(x: number, z: number): boolean {
  for (const patch of PAVING_PATCHES) {
    const c = Math.cos(patch.rot), sn = Math.sin(patch.rot)
    const dx = x - patch.x, dz = z - patch.z
    if (dx * dx + dz * dz > (Math.hypot(patch.hx, patch.hz) + 1.6) * (Math.hypot(patch.hx, patch.hz) + 1.6)) continue
    const lx = dx * c - dz * sn
    const lz = dx * sn + dz * c
    if (Math.abs(lx) < patch.hx + 0.9 && Math.abs(lz) < patch.hz + 0.9) return true
  }
  return false
}

type InstanceItem = { m: THREE.Matrix4; c: THREE.Color }

const UP = new THREE.Vector3(0, 1, 0)

function terrainNormal(x: number, z: number): THREE.Vector3 {
  const e = 0.7
  const hL = getTerrainHeight(x - e, z)
  const hR = getTerrainHeight(x + e, z)
  const hD = getTerrainHeight(x, z - e)
  const hU = getTerrainHeight(x, z + e)
  return new THREE.Vector3(hL - hR, 2 * e, hD - hU).normalize()
}

function compose(pos: THREE.Vector3, quat: THREE.Quaternion, scale: THREE.Vector3): THREE.Matrix4 {
  return new THREE.Matrix4().compose(pos, quat, scale)
}

function makeInstanced(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  items: InstanceItem[],
  receiveShadow: boolean,
): THREE.InstancedMesh {
  const inst = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length))
  for (let i = 0; i < items.length; i++) {
    inst.setMatrixAt(i, items[i].m)
    inst.setColorAt(i, items[i].c)
  }
  inst.count = items.length
  inst.castShadow = false
  inst.receiveShadow = receiveShadow
  inst.instanceMatrix.needsUpdate = true
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true
  inst.computeBoundingBox()
  inst.computeBoundingSphere()
  return inst
}

export type GroundDetailBuild = {
  group: THREE.Group
  dispose: () => void
}

export function buildGroundDetail(maps: GroundMaps): GroundDetailBuild {
  const group = new THREE.Group()
  group.name = 'groundDetail'

  const overlayMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: maps.map,
    bumpMap: maps.bumpMap,
    bumpScale: 0.16,
    roughnessMap: maps.roughnessMap,
    roughness: 1,
    metalness: 0.01,
  })
  overlayMat.map = maps.soilMap
  overlayMat.normalMap = maps.soilNormalMap
  overlayMat.normalScale = new THREE.Vector2(1.2, 1.2)
  overlayMat.roughnessMap = maps.soilRoughnessMap
  const reedMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0 })
  const tuftMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 })
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0.03, flatShading: true })
  const mudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.76, metalness: 0 })
  const pavingMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: maps.pavingMap,
    bumpMap: maps.pavingBumpMap,
    bumpScale: 0.12,
    roughnessMap: maps.pavingRoughnessMap,
    roughness: 1,
    metalness: 0.01,
  })
  const ownedMaterials: THREE.Material[] = [overlayMat, reedMat, tuftMat, rockMat, mudMat, pavingMat]

  const cReed: THREE.Color[] = [new THREE.Color(0x6f7d3c), new THREE.Color(0x857f46), new THREE.Color(0x5a6a34), new THREE.Color(0x93884c)]
  const cTuft: THREE.Color[] = [new THREE.Color(0x5d743a), new THREE.Color(0x6e7f42), new THREE.Color(0x7b7a45)]
  const cRock: THREE.Color[] = [new THREE.Color(0x8a8274), new THREE.Color(0x7c6a55), new THREE.Color(0x8a5a42), new THREE.Color(0x6f6a5c)]
  const cMud: THREE.Color[] = [new THREE.Color(0x5a4732), new THREE.Color(0x4f3d2c), new THREE.Color(0x67513a), new THREE.Color(0x6d5a3f)]

  const cDirt = new THREE.Color(0x8a7251)
  const cDamp = new THREE.Color(0x6f5a3f)
  const cLaterite = new THREE.Color(0x915f42)
  const cGrass = new THREE.Color(0x5f7741)

  const reeds: InstanceItem[] = []
  const tufts: InstanceItem[] = []
  const rocks: InstanceItem[] = []
  const mud: InstanceItem[] = []
  const slabs: InstanceItem[] = []
  const bricks: InstanceItem[] = []
  const pPos: number[] = []
  const pCol: number[] = []
  const pUv: number[] = []
  const pIdx: number[] = []
  const MAX_REEDS = 720
  const MAX_TUFTS = 1200
  const MAX_ROCKS = 380
  const MAX_MUD = 180
  const MAX_SLABS = 2600
  const MAX_BRICKS = 2200
  const cSlabLaterite = new THREE.Color(0x8b4a33)
  const cSlabBrick = new THREE.Color(0x7e3c2a)
  const cJoint = new THREE.Color(0x3e2c1e)
  const cMoss = new THREE.Color(0x5b5a34)

  const pads = LANDMARK_PADS
  const nearestPadIndex = (x: number, z: number): number => {
    let idx = 0
    let best = Infinity
    for (let i = 0; i < pads.length; i++) {
      const d = Math.hypot(x - pads[i].x, z - pads[i].z)
      if (d < best) { best = d; idx = i }
    }
    return idx
  }

  const addReed = (x: number, z: number, ground: number, hk: number) => {
    if (reeds.length >= MAX_REEDS) return
    const h = 0.85 + hk * 1.2
    const w = 0.8 + hash2(hk * 13.1, 2.3) * 0.6
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(
      (hash2(hk * 7.7, 1.1) - 0.5) * 0.34,
      hash2(hk * 3.3, 5.9) * Math.PI * 2,
      (hash2(hk * 5.1, 8.3) - 0.5) * 0.34,
    ))
    reeds.push({
      m: compose(new THREE.Vector3(x, ground + h * 0.5 - 0.07, z), q, new THREE.Vector3(w, h, w)),
      c: cReed[Math.floor(hash2(hk * 9.1, 4.7) * cReed.length) % cReed.length].clone().multiplyScalar(0.88 + hk * 0.24),
    })
  }

  const addTuft = (x: number, z: number, ground: number, hk: number, scale: number, clipped = false) => {
    if (tufts.length >= MAX_TUFTS) return
    const h = clipped ? (0.05 + hk * 0.07) * scale : (0.3 + hk * 0.3) * scale
    const w = clipped ? (0.16 + hash2(hk * 11.3, 3.1) * 0.1) * scale : (0.75 + hash2(hk * 11.3, 3.1) * 0.7) * scale
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(
      (hash2(hk * 6.1, 2.7) - 0.5) * 0.42,
      hash2(hk * 4.7, 7.3) * Math.PI * 2,
      (hash2(hk * 8.9, 1.7) - 0.5) * 0.42,
    ))
    tufts.push({
      m: compose(new THREE.Vector3(x, ground + h * 0.5 - 0.03, z), q, new THREE.Vector3(w, h, w)),
      c: cTuft[Math.floor(hash2(hk * 5.3, 6.5) * cTuft.length) % cTuft.length].clone().multiplyScalar(0.86 + hk * 0.26),
    })
  }

  const addRock = (x: number, z: number, ground: number, hk: number, size: number, align: boolean) => {
    if (rocks.length >= MAX_ROCKS) return
    const sy = size * (0.7 + hash2(hk * 7.1, 2.9) * 0.6)
    const sx = sy * (1 + hash2(hk * 5.3, 4.1) * 0.7)
    const sz = sy * (0.8 + hash2(hk * 9.7, 6.3) * 0.5)
    let q: THREE.Quaternion
    if (align) {
      const n = terrainNormal(x, z)
      q = new THREE.Quaternion().setFromUnitVectors(UP, n)
      q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, hash2(hk * 3.1, 8.1) * Math.PI * 2))
    } else {
      q = new THREE.Quaternion().setFromEuler(new THREE.Euler(
        hash2(hk * 4.1, 3.7) * Math.PI,
        hash2(hk * 6.7, 5.1) * Math.PI * 2,
        hash2(hk * 2.9, 9.3) * Math.PI,
      ))
    }
    rocks.push({
      m: compose(new THREE.Vector3(x, ground + sy * 0.32, z), q, new THREE.Vector3(sx, sy, sz)),
      c: cRock[Math.floor(hash2(hk * 8.3, 1.9) * cRock.length) % cRock.length].clone().multiplyScalar(0.9 + hk * 0.2),
    })
  }

  const addMud = (x: number, z: number, ground: number, hk: number) => {
    if (mud.length >= MAX_MUD) return
    const rx = 0.75 + hash2(hk * 5.9, 1.3) * 1.5
    const rz = rx * (0.45 + hash2(hk * 7.3, 4.7) * 0.45)
    const n = terrainNormal(x, z)
    const q = new THREE.Quaternion().setFromUnitVectors(UP, n)
    q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, hash2(hk * 3.7, 6.1) * Math.PI * 2))
    mud.push({
      m: compose(new THREE.Vector3(x, ground + 0.012, z), q, new THREE.Vector3(rx, 0.06, rz)),
      c: cMud[Math.floor(hash2(hk * 9.1, 5.5) * cMud.length) % cMud.length].clone().multiplyScalar(0.9 + hk * 0.2),
    })
  }

  const padIdx = (gx: number, cols: number, gz: number): number => gz * cols + gx

  // 3b. Paving patches: laterite slab courtyards + avenue, fired brick paths (thin base layer) with
  // dark joints, eroded borders and loose bricks/laterite rubble within ~1.5 m of the patch edge.
  for (let pi = 0; pi < PAVING_PATCHES.length; pi++) {
    const patch = PAVING_PATCHES[pi]
    const kindLaterite = patch.kind === "laterite"
    const step = kindLaterite ? 0.575 : 0.285
    const c = Math.cos(patch.rot), sn = Math.sin(patch.rot)
    const rMax = Math.hypot(patch.hx, patch.hz) + 2.4
    const gx0 = Math.floor((patch.x - rMax) / step) - 1
    const gx1 = Math.ceil((patch.x + rMax) / step) + 1
    const gz0 = Math.floor((patch.z - rMax) / step) - 1
    const gz1 = Math.ceil((patch.z + rMax) / step) + 1
    const cols = gx1 - gx0 + 1
    const rows = gz1 - gz0 + 1
    const keys: number[] = new Array(cols * rows).fill(0)
    const baseTone: number[] = new Array(cols * rows).fill(0)
    const tileU: number[] = new Array(cols * rows).fill(0)
    const tileV: number[] = new Array(cols * rows).fill(0)
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const wx = gx * step + 0.5 * step + (hash2(gx * 1.37 + pi * 7.3, gz * 0.91 + 2.1) - 0.5) * step * 0.55
        const wz = gz * step + 0.5 * step + (hash2(gx * 0.77 - 4.2 + pi * 1.7, gz * 1.63 + 1.3) - 0.5) * step * 0.55
        const dx = wx - patch.x, dz = wz - patch.z
        const lx = dx * c - dz * sn
        const lz = dx * sn + dz * c
        const wv = (fbm(wx * 0.13 + pi * 3.3, wz * 0.13 - 2.1, 2) - 0.5) * 1.5
        const ax = Math.abs(lx), az = Math.abs(lz)
        const inMain = ax <= patch.hx && az <= patch.hz
        const eroded = inMain && ((ax > patch.hx - 0.42 && wv < -0.18) || (az > patch.hz - 0.42 && wv < -0.18))
        const rub = !inMain && (ax - patch.hx) < 1.45 && (az - patch.hz) < 1.45 && Math.max(0, ax - patch.hx) + Math.max(0, az - patch.hz) * 0.4 + wv < 1.05
        const key = inMain && !eroded ? 1 : rub ? 2 : 0
        const idx = padIdx(gx - gx0, cols, gz - gz0)
        keys[idx] = key
        if (key === 0) continue
        if (getTerrainHeight(wx, wz) < 0.25) { keys[idx] = 0; continue }
        const hk = hash2(gx * 1.9 + pi * 5.7, gz * 0.41 + 3.7)
        baseTone[idx] = hk
        tileU[idx] = hash2(gx * 2.3 + pi * 9.1, gz * 1.1 - 2.9)
        tileV[idx] = hash2(gx * 0.53 + 4.9, gz * 2.7 + pi * 6.3)
        if (key === 1) {
          if (kindLaterite) {
            const th = 0.44 + hk * 0.18
            const tiltX = (hash2(gx * 3.1, gz * 0.7 + 5.3) - 0.5) * 0.035
            const tiltZ = (hash2(gx * 0.9 + 1.1, gz * 1.9 + 3.7) - 0.5) * 0.035
            const cc = cSlabLaterite.clone().multiplyScalar(0.82 + hk * 0.34)
            if (hash2(gx * 1.3 + 7.7, gz * 1.7 + 2.1) > 0.84) cc.lerp(cMoss, 0.45)
            if (slabs.length < MAX_SLABS) slabs.push({ m: compose(new THREE.Vector3(wx, getTerrainHeight(wx, wz) + 0.035, wz), new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, patch.rot, tiltZ)), new THREE.Vector3(step * 0.86, th, step * 0.82)), c: cc })
          } else {
            const th = 0.14 + hk * 0.06
            const cc = cSlabBrick.clone().multiplyScalar(0.8 + hk * 0.36)
            if (bricks.length < MAX_BRICKS) bricks.push({ m: compose(new THREE.Vector3(wx, getTerrainHeight(wx, wz) + 0.022, wz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, patch.rot, 0)), new THREE.Vector3(step * 0.86, th, step * 0.78)), c: cc })
          }
        } else if (key === 2) {
          const edgeD = Math.max(0, ax - patch.hx) + Math.max(0, az - patch.hz)
          const scatter = hash2(gx * 0.71 + pi * 2.3, gz * 1.37 - 4.1)
          if (scatter > 0.34 + edgeD * 0.22) continue
          if (kindLaterite) {
            const s0 = 0.11 + hash2(gx * 1.17 + 4.3, gz * 0.83 + 1.9) * 0.16
            const cc = (scatter > 0.55 ? cLaterite : cRock[Math.floor(scatter * cRock.length) % cRock.length]).clone().multiplyScalar(0.78 + hash2(gx * 2.11, gz * 0.29 + 6.1) * 0.32)
            if (slabs.length < MAX_SLABS) slabs.push({ m: compose(new THREE.Vector3(wx, getTerrainHeight(wx, wz) + s0 * 0.28, wz), new THREE.Quaternion().setFromEuler(new THREE.Euler(hash2(gx * 1.3, gz * 2.9) * 1.2, hash2(gx * 0.7, gz * 0.9) * 6.28, hash2(gx * 2.7, gz * 1.1) * 1.2)), new THREE.Vector3(s0, s0 * 0.72, s0 * 0.85)), c: cc })
          } else if (scatter > 0.5) {
            const s0 = 0.12 + hash2(gx * 1.17 + 4.3, gz * 0.83 + 1.9) * 0.14
            const cc = (scatter > 0.7 ? cLaterite : cSlabBrick).clone().multiplyScalar(0.8 + hash2(gx * 2.11, gz * 0.29 + 6.1) * 0.3)
            if (slabs.length < MAX_SLABS) slabs.push({ m: compose(new THREE.Vector3(wx, getTerrainHeight(wx, wz) + s0 * 0.26, wz), new THREE.Quaternion().setFromEuler(new THREE.Euler(hash2(gx * 1.3, gz * 2.9) * 1.2, hash2(gx * 0.7, gz * 0.9) * 6.28, hash2(gx * 2.7, gz * 1.1) * 1.2)), new THREE.Vector3(s0, s0 * 0.7, s0 * 0.82)), c: cc })
          } else {
            const s0 = 0.1 + hash2(gx * 1.17 + 4.3, gz * 0.83 + 1.9) * 0.13
            const cc = cSlabBrick.clone().multiplyScalar(0.78 + hash2(gx * 2.11, gz * 0.29 + 6.1) * 0.34)
            if (bricks.length < MAX_BRICKS) bricks.push({ m: compose(new THREE.Vector3(wx, getTerrainHeight(wx, wz) + s0 * 0.3, wz), new THREE.Quaternion().setFromEuler(new THREE.Euler((hash2(gx * 1.3, gz * 2.9) - 0.5) * 0.7, hash2(gx * 0.7, gz * 0.9) * 6.28, (hash2(gx * 2.7, gz * 1.1) - 0.5) * 0.7)), new THREE.Vector3(s0 * 1.5, s0 * 0.55, s0 * 0.85)), c: cc })
          }
        }
      }
    }
    for (let gzx = 0; gzx < cols - 1; gzx++) {
      for (let gzz = 0; gzz < rows - 1; gzz++) {
        const q = [padIdx(gzx, cols, gzz), padIdx(gzx + 1, cols, gzz), padIdx(gzx, cols, gzz + 1), padIdx(gzx + 1, cols, gzz + 1)]
        const any = q.some((id) => keys[id] !== 0)
        if (!any) continue
        const corners: { x: number; y: number; z: number; u: number; v: number; c: THREE.Color }[] = []
        let valid = true
        const useKind = patch.kind
        let mainInQuad = 0
        for (let k = 0; k < 4; k++) {
          const id = q[k]
          const gx = gx0 + (id % cols)
          const gz = gz0 + Math.floor(id / cols)
          const kx = k === 1 || k === 3 ? 1 : 0
          const kz = k === 2 || k === 3 ? 1 : 0
          const wx = gx * step + kx * step
          const wz = gz * step + kz * step
          const hk = hash2(wx * 0.37 + 1.3, wz * 0.41 + 2.9)
          const wy = getTerrainHeight(wx, wz)
          if (!Number.isFinite(wy)) { valid = false; break }
          const edgeJitter = (hash2(gx * 0.93 + kx * 7.1, gz * 0.47 + kz * 3.3) - 0.5) * 0.1
          let c2: THREE.Color
          if (keys[id] === 1) {
            mainInQuad++
            const cc = (useKind === "laterite" ? cSlabLaterite : cSlabBrick).clone().multiplyScalar(0.84 + baseTone[id] * 0.26)
            c2 = cc
            if (hash2(gx * 1.1 + 3.1, gz * 0.9 + 7.7) > 0.88) cc.lerp(cMoss, 0.35)
          } else {
            c2 = cJoint.clone().lerp(cMoss, hk > 0.55 ? 0.55 : 0.05).multiplyScalar(0.85 + hk * 0.3)
          }
          c2.multiplyScalar(1 + edgeJitter * 0.4)
          corners.push({ x: wx, y: wy + 0.03 + (keys[id] === 1 ? 0.012 : 0.004) + edgeJitter * 0.02, z: wz, u: (wx + 288) / 540 * 40, v: (268 - wz) / 500 * 40, c: c2 })
        }
        if (!valid) continue
        const isMain = mainInQuad >= 2
        if (!isMain) continue
        const baseV = pPos.length / 3
        for (let k = 0; k < 4; k++) {
          const cn = corners[k]
          pPos.push(cn.x, cn.y, cn.z)
          pCol.push(cn.c.r, cn.c.g, cn.c.b)
          pUv.push(cn.u, cn.v)
        }
        pIdx.push(baseV, baseV + 2, baseV + 1, baseV + 1, baseV + 2, baseV + 3)
      }
    }
  }
  const pavingGeo = new THREE.BufferGeometry()
  pavingGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3))
  pavingGeo.setAttribute('color', new THREE.Float32BufferAttribute(pCol, 3))
  pavingGeo.setAttribute('uv', new THREE.Float32BufferAttribute(pUv, 2))
  pavingGeo.setIndex(pIdx)
  pavingGeo.computeVertexNormals()
  const pavingMesh = new THREE.Mesh(pavingGeo, pavingMat)
  pavingMesh.name = 'groundPaving'
  pavingMesh.receiveShadow = true
  pavingMesh.castShadow = false
  group.add(pavingMesh)
  const slabGeo = new THREE.BoxGeometry(1, 1, 1)
  const slabMesh = makeInstanced(slabGeo, rockMat, slabs, true)
  slabMesh.name = 'lateriteRubble'
  group.add(slabMesh)
  const brickGeo = new THREE.BoxGeometry(1, 1, 1)
  const brickMesh = makeInstanced(brickGeo, rockMat, bricks, true)
  brickMesh.name = 'looseBricks'
  group.add(brickMesh)

  // 1. Shoreline band scatter around each landmark (reeds, mud shelves, wet stones, grass tufts).
  for (let pi = 0; pi < pads.length; pi++) {
    const pad = pads[pi]
    const R = 42
    const step = 0.88
    const gx0 = Math.floor((pad.x - R) / step)
    const gx1 = Math.ceil((pad.x + R) / step)
    const gz0 = Math.floor((pad.z - R) / step)
    const gz1 = Math.ceil((pad.z + R) / step)
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const x = gx * step + hash2(gx * 1.37 + pi * 11.3, gz * 0.91 + 2.1) * step
        const z = gz * step + hash2(gx * 0.77 - 4.2, gz * 1.63 + pi * 5.9) * step
        if (Math.hypot(x - pad.x, z - pad.z) > R) continue
        if (inSiteExclusion(x, z)) continue
        if (inPavingPatch(x, z)) continue
        const sdf = getRiverSDF(x, z)
        if (sdf < -2.4 || sdf > 5.2) continue
        const y = getTerrainHeight(x, z)
        if (y < -0.42 || y > 1.5) continue
        if (nearestPadIndex(x, z) !== pi) continue
        const h = hash2(gx * 0.31 + pi * 7.1, gz * 0.53 - pi * 2.7)
        const hk = hash2(gx * 0.93 + 13.1, gz * 0.47 + pi * 3.3)
        const clump = fbm(x * 0.1 + 7.3, z * 0.1 - 2.9, 2)
        const courtyard = Math.hypot(x - pad.x, z - pad.z) < pad.r * 0.95
        if (y < 0.3) {
          if (h < 0.24 && sdf < 2.3) addMud(x, z, y, hk)
          else if (h < 0.36) addRock(x, z, y, hk, 0.28, true)
          else if (h < 0.72 && sdf > 0.55 && sdf < 3.6 && clump > 0.3) addReed(x, z, y, hk)
          else if (h < 0.78 && sdf > 1.0 && sdf < 3.0) addReed(x, z, y, hk)
          else if (h < 0.9 && clump > 0.34) addTuft(x, z, y, hk, 0.9)
          else if (h < 0.94) addMud(x, z, y, hk)
        } else if (y < 1.05) {
          if (h < 0.54 && clump > 0.32) addReed(x, z, y, hk)
          else if (h < 0.68 && clump > 0.24) addTuft(x, z, y, hk, 1)
          else if (h < 0.78) addRock(x, z, y, hk, 0.24, true)
          else if (h < 0.86 && sdf < 3.2) addMud(x, z, y, hk)
          else if (h < 0.96) addTuft(x, z, y, hk, 0.85, courtyard)
        } else {
          if (h < 0.62 && clump > 0.22) addTuft(x, z, y, hk, 0.9)
          else if (h > 0.94) addRock(x, z, y, hk, 0.2, true)
        }
      }
    }
  }

  // 2. Sparse inland grass tufts and pebbly rocks around each pad's clearing ring.
  for (let pi = 0; pi < pads.length; pi++) {
    const pad = pads[pi]
    const R = pad.r + 22
    const step = 2.05
    const gx0 = Math.floor((pad.x - R) / step)
    const gx1 = Math.ceil((pad.x + R) / step)
    const gz0 = Math.floor((pad.z - R) / step)
    const gz1 = Math.ceil((pad.z + R) / step)
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const x = gx * step + hash2(gx * 1.71 + pi * 4.3, gz * 0.87 + 7.1) * step
        const z = gz * step + hash2(gx * 0.61 + 5.7, gz * 1.43 + pi * 8.9) * step
        const d = Math.hypot(x - pad.x, z - pad.z)
        if (d > R) continue
        if (inSiteExclusion(x, z)) continue
        if (inPavingPatch(x, z)) continue
        const h = hash2(gx * 0.71 + pi * 9.1, gz * 0.43 - pi * 3.9)
        if (h > 0.38) continue
        if (nearestPadIndex(x, z) !== pi) continue
        if (getRiverSDF(x, z) < 4.5) continue
        const y = getTerrainHeight(x, z)
        if (y < 1.15) continue
        if (nearDirtPath(x, z, 0.7)) continue
        const hk = hash2(gx * 0.37 + 17.3, gz * 0.91 + pi * 2.3)
        const nearPad = d < pad.r + 6
        if (hk < 0.04) addRock(x, z, y, hk, 0.2, true)
        else if (nearPad) addTuft(x, z, y, hk, 1, true)
        else if (fbm(x * 0.14 + 1.7, z * 0.14 - 3.9, 2) > 0.34) addTuft(x, z, y, hk, 0.85)
      }
    }
  }

  // 2b. Reeds at the water edge (1-3 m from the bank) along each pad's river frontage.
  for (let pi = 0; pi < pads.length; pi++) {
    const pad = pads[pi]
    const R = 42
    const step = 0.82
    const gx0 = Math.floor((pad.x - R) / step)
    const gx1 = Math.ceil((pad.x + R) / step)
    const gz0 = Math.floor((pad.z - R) / step)
    const gz1 = Math.ceil((pad.z + R) / step)
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const x = gx * step + hash2(gx * 1.51 + pi * 8.3, gz * 0.77 + 1.9) * step
        const z = gz * step + hash2(gx * 0.67 - 3.6, gz * 1.41 + pi * 4.7) * step
        if (Math.hypot(x - pad.x, z - pad.z) > R) continue
        if (inSiteExclusion(x, z) || inPavingPatch(x, z)) continue
        const sdf = getRiverSDF(x, z)
        if (sdf < 0.5 || sdf > 3.3) continue
        const y = getTerrainHeight(x, z)
        if (y < 0.05 || y > 0.42) continue
        if (nearestPadIndex(x, z) !== pi) continue
        const clump = fbm(x * 0.13 + 2.9, z * 0.13 - 5.1, 2)
        if (clump < 0.3) continue
        const h = hash2(gx * 0.47 + pi * 3.1, gz * 0.83 - pi * 1.7)
        if (h > 0.62) continue
        const hk = hash2(gx * 0.29 + 5.3, gz * 0.57 + pi * 2.9)
        addReed(x, z, y, hk)
      }
    }
  }

  // 3. Sparse edging stones along the pad apron ring so the rim reads deliberately.
  for (let pi = 0; pi < pads.length; pi++) {
    if (pi === 3) continue
    const pad = pads[pi]
    for (let ai = 0; ai < 72; ai++) {
      const ang = (ai / 72) * Math.PI * 2
      const hk = hash2(ai * 1.7 + pi * 13.1, pi * 4.3 + 2.9)
      if (hk > 0.42) continue
      const rr = pad.r * (1 + hash2(ai * 2.3 + pi * 7.7, 5.1) * 0.07)
      const x = pad.x + Math.sin(ang) * rr
      const z = pad.z + Math.cos(ang) * rr
      if (inSiteExclusion(x, z) || getRiverSDF(x, z) < 1.3) continue
      const y = getTerrainHeight(x, z)
      if (y < 1.05) continue
      addRock(x, z, y, hk * 3.7, 0.18, true)
    }
  }

  // Overlay mesh: pad apron rings + dirt approach paths (single merged BufferGeometry, terrain-conforming).
  const oPos: number[] = []
  const oCol: number[] = []
  const oUv: number[] = []
  const oIdx: number[] = []
  const OVERLAY_U = 48 / 540
  const OVERLAY_V = 44 / 500
  const pushOverlayVertex = (x: number, y: number, z: number, c: THREE.Color): number => {
    const idx = oPos.length / 3
    oPos.push(x, y, z)
    oCol.push(c.r, c.g, c.b)
    oUv.push((x + 288) * OVERLAY_U, (268 - z) * OVERLAY_V)
    return idx
  }

  const ringFrac = [0.93, 0.975, 1.03, 1.13]
  const ringLift = [0.026, 0.085, 0.1, 0.03]
  for (let pi = 0; pi < pads.length; pi++) {
    if (pi === 3) continue
    const pad = pads[pi]
    const N = 120
    const cols: number[] = []
    for (let j = 0; j < N; j++) {
      const ang = (j / N) * Math.PI * 2
      const sx = Math.sin(ang), cz = Math.cos(ang)
      const xm = pad.x + sx * pad.r * 1.03
      const zm = pad.z + cz * pad.r * 1.03
      const valid = !inSiteExclusion(xm, zm) && getRiverSDF(xm, zm) > 1.35 && getTerrainHeight(xm, zm) > 1.05
      if (!valid) { cols.push(-1); continue }
      const base = oPos.length / 3
      for (let k = 0; k < ringFrac.length; k++) {
        const rr = pad.r * ringFrac[k]
        const x = pad.x + sx * rr
        const z = pad.z + cz * rr
        const y = getTerrainHeight(x, z) + ringLift[k]
        const n = fbm(x * 0.19 + pi * 2.1, z * 0.19 - 3.3, 2)
        const baseCol = k === 0 ? cDirt : k === 1 ? cDirt.clone().lerp(cLaterite, 0.38) : k === 2 ? cDirt.clone().lerp(cGrass, 0.52) : cDirt.clone().lerp(cGrass, 0.86)
        baseCol.lerp(cDamp, clamp01((0.5 - n) * 0.8) * (k < 2 ? 0.4 : 0.12))
        baseCol.multiplyScalar(0.9 + n * 0.2)
        const mv = fbm(x * 0.31 + 9.1, z * 0.31 - 4.3, 2)
        if (k === 3) baseCol.lerp(cGrass, clamp01((mv - 0.35) * 1.4))
        pushOverlayVertex(x, y, z, baseCol)
      }
      cols.push(base)
    }
    for (let j = 0; j < N; j++) {
      const a = cols[j], b = cols[(j + 1) % N]
      if (a < 0 || b < 0) continue
      for (let k = 0; k < ringFrac.length - 1; k++) {
        oIdx.push(a + k, a + k + 1, b + k)
        oIdx.push(b + k, a + k + 1, b + k + 1)
      }
    }
  }

  // Dirt approach path ribbons (terrain-conforming strips).
  for (const path of DIRT_PATHS) {
    const segs = Math.ceil(path.length / 0.85)
    const across = [-0.5, -0.16, 0.16, 0.5]
    const rows: number[][] = []
    for (let sIdx = 0; sIdx <= segs; sIdx++) {
      const s = (sIdx / segs) * path.length
      const p = dirtPathPoint(path, s)
      const pPrev = dirtPathPoint(path, Math.max(0, s - 0.45))
      const pNext = dirtPathPoint(path, Math.min(path.length, s + 0.45))
      let tx = pNext.x - pPrev.x, tz = pNext.z - pPrev.z
      const tl = Math.hypot(tx, tz) || 1
      tx /= tl; tz /= tl
      const px = -tz, pz = tx
      const u = s / path.length
      const w = path.width * (0.74 + 0.26 * Math.sin(Math.PI * u))
      const row: number[] = []
      for (let aIdx = 0; aIdx < across.length; aIdx++) {
        const off = across[aIdx] * w
        const x = p.x + px * off
        const z = p.z + pz * off
        if (inPavingPatch(x, z)) { row.push(-1); continue }
        const edge = aIdx === 0 || aIdx === across.length - 1
        const y = getTerrainHeight(x, z) + (edge ? 0.024 : 0.034)
        const n = fbm(x * 0.2 + 4.1, z * 0.2 - 2.7, 2)
        const c = edge ? cDirt.clone().lerp(cGrass, 0.55 + n * 0.2) : cDirt.clone().lerp(cDamp, 0.18 + n * 0.42)
        c.multiplyScalar(0.9 + n * 0.2)
        const mv = fbm(x * 0.37 + 3.1, z * 0.37 - 6.7, 2)
        if (edge) c.lerp(cGrass, clamp01((mv - 0.32) * 1.6))
        row.push(pushOverlayVertex(x, y, z, c))
      }
      rows.push(row)
    }
    for (let r = 0; r < segs; r++) {
      for (let a = 0; a < across.length - 1; a++) {
        const l0 = rows[r][a], r0 = rows[r][a + 1], l1 = rows[r + 1][a], r1 = rows[r + 1][a + 1]
        if (l0 < 0 || r0 < 0 || l1 < 0 || r1 < 0) continue
        oIdx.push(l0, r0, l1)
        oIdx.push(r0, r1, l1)
      }
    }
  }

  const overlayGeo = new THREE.BufferGeometry()
  overlayGeo.setAttribute('position', new THREE.Float32BufferAttribute(oPos, 3))
  overlayGeo.setAttribute('color', new THREE.Float32BufferAttribute(oCol, 3))
  overlayGeo.setAttribute('uv', new THREE.Float32BufferAttribute(oUv, 2))
  overlayGeo.setIndex(oIdx)
  overlayGeo.computeVertexNormals()
  const overlayMesh = new THREE.Mesh(overlayGeo, overlayMat)
  overlayMesh.name = 'groundApronAndPaths'
  overlayMesh.receiveShadow = true
  overlayMesh.castShadow = false
  group.add(overlayMesh)

  // 4. Terrain-shaped L0/L1 site ground caps: smooth courtyard/lawn surfaces at the model ground datum
  // with sloped aprons blending into live terrain and a clipped west edge behind the bank-edge revetment.
  {
    const capPos: number[] = []
    const capCol: number[] = []
    const capUv: number[] = []
    const capIdx: number[] = []
    const cCapGravel = new THREE.Color(0x9a876b)
    const cCapLawn = new THREE.Color(0x566b3d)
    const cCapPit = new THREE.Color(0x6a5039)
    const smooth01 = (v: number): number => {
      const t = clamp01(v)
      return t * t * (3 - 2 * t)
    }
    for (const spec of SITE_GROUND_SPECS) {
      const cols = 64
      const rows = 112
      const zOuter = spec.zCore + spec.margin
      const base = capPos.length / 3
      const c = Math.cos(spec.rot)
      const s = Math.sin(spec.rot)
      for (let j = 0; j <= rows; j++) {
        const lz = -zOuter + (2 * zOuter * j) / rows
        const west = siteWallBackLocal(spec, lz)
        const east = spec.xEastCore + spec.margin
        for (let i = 0; i <= cols; i++) {
          const lx = west + (east - west) * (i / cols)
          const wx = spec.rootX + lx * c + lz * s
          const wz = spec.rootZ - lx * s + lz * c
          const ex = smooth01((lx - spec.xEastCore) / spec.margin)
          const ez = smooth01((Math.abs(lz) - spec.zCore) / spec.margin)
          const sOut = clamp01(ex + ez - ex * ez)
          const fadeWest = smooth01((lx - west) / 0.55)
          let coreLocal = spec.groundTop + (spec.kind === "l0" ? 0.024 : 0.022) +
            (fbm(wx * 0.21 + 4.1, wz * 0.21 - 2.3, 2) - 0.5) * 0.03 * fadeWest
          let pitMix = 0
          let streamMix = 0
          let walkMix = 0
          if (spec.kind === "l0") {
            const mx = (lx - spec.offsetX) / spec.scale
            const mz = (lz - spec.offsetZ) / spec.scale
            if (mz > -15.0 && mz < 4.0) {
              const sx = 4.6 + Math.sin(mz * 0.16) * 0.55
              const streamHalfW = 1.05 + Math.cos((mz + 5.5) * 0.18) * 0.22
              const dStream = Math.abs(mx - sx)
              const zFade = Math.min(1, Math.min((mz + 15.0) / 2.2, (4.0 - mz) / 2.2))
              if (dStream < streamHalfW + 0.35) {
                const p = Math.max(0, 1 - Math.max(0, dStream - streamHalfW * 0.55) / (streamHalfW * 0.45 + 0.35))
                streamMix = p * p * (3 - 2 * p) * zFade
                coreLocal -= streamMix * 0.68 * spec.scale
              }
            }
            const onWalk =
              (mx > 0.85 && mx < 2.25 && Math.abs(mz) < 21.5) ||
              (mx > 2.1 && mx < 31.8 && Math.abs(mz - 0.8) < 1.0) ||
              (Math.abs(mx - 15.0) < 1.0 && mz > -9.0 && mz < 8.4) ||
              (Math.abs(mz + 8.4) < 0.85 && mx > 8.0 && mx < 24.5) ||
              (Math.abs(mz - 13.8) < 1.1 && mx > 2.1 && mx < 4.0)
            if (onWalk && streamMix < 0.2) {
              walkMix = 1
              coreLocal += 0.012
            }
          }
          if (spec.pit) {
            const mx = (lx - spec.offsetX) / spec.scale
            const mz = (lz - spec.offsetZ) / spec.scale
            const dxPit = Math.max(0, Math.abs(mx - 8.7) - 5.1)
            const dzPit = Math.max(0, Math.abs(mz + 8.3) - 5.9)
            const distPit = Math.hypot(dxPit, dzPit)
            if (distPit < 1.15) {
              const pb = 1 - distPit / 1.15
              let sp: number
              if (pb < 0.48) {
                const t1 = pb / 0.48
                sp = 0.45 * (t1 * t1 * (3 - 2 * t1))
              } else {
                const t2 = (pb - 0.48) / 0.52
                sp = 0.45 + 0.55 * (t2 * t2 * (3 - 2 * t2))
              }
              pitMix = sp
              const microSoil = (fbm(mx * 1.4, mz * 1.4, 2) - 0.5) * 0.035 * sp
              const floorLocal = spec.groundTop - spec.scale * 0.82 + 0.01
              coreLocal = coreLocal * (1 - sp) + (floorLocal + spec.scale * microSoil) * sp
            }
          }
          const terrainLocal = getTerrainHeight(wx, wz) - spec.rootY
          const yLocal = coreLocal * (1 - sOut) + (terrainLocal - 0.02) * sOut
          capPos.push(wx, spec.rootY + yLocal, wz)
          capUv.push((wx + 288) * OVERLAY_U, (268 - wz) * OVERLAY_V)
          const n1 = fbm(wx * 0.23 + 1.7, wz * 0.23 - 4.9, 3)
          const n2 = fbm(wx * 0.55 - 2.1, wz * 0.55 + 3.3, 2)
          let col: THREE.Color
          if (spec.kind === "l0") {
            const lawnBright = new THREE.Color(0x4c7435)
            const lawnDeep = new THREE.Color(0x3b5d29)
            const stonePath = new THREE.Color(0xb8b2a4)
            const pondBed = new THREE.Color(0x2d3b2c)
            const bankSoil = new THREE.Color(0x6b5638)
            col = lawnBright.clone().lerp(lawnDeep, n1 * 0.62)
            if (walkMix > 0) col.lerp(stonePath, 0.86 * walkMix)
            if (streamMix > 0) {
              const bankBand = Math.sin(clamp01(streamMix) * Math.PI)
              col.lerp(bankSoil, clamp01(bankBand * 0.75))
              col.lerp(pondBed, clamp01(streamMix * 1.3 - 0.25))
            }
            col.lerp(cCapGravel, clamp01((n2 - 0.62) * 1.4) * 0.18)
          } else {
            const isWalkway = lx < spec.offsetX + spec.scale * 5.0
            col = isWalkway
              ? cCapGravel.clone().lerp(cDirt, 0.3 + n1 * 0.3).lerp(cCapLawn, n2 * 0.22)
              : cCapLawn.clone().lerp(cDirt, 0.35 + n1 * 0.3).lerp(cCapGravel, n2 * 0.2)
            if (pitMix > 0) col.lerp(cCapPit, clamp01(pitMix * 1.25))
          }
          const edge = cDirt.clone().lerp(cGrass, 0.28 + n2 * 0.34).lerp(cLaterite, n1 * 0.18)
          col.lerp(edge, sOut * 0.85)
          col.multiplyScalar(0.92 + n2 * 0.14)
          capCol.push(col.r, col.g, col.b)
        }
      }
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const a = base + j * (cols + 1) + i
          const b = a + 1
          const c2 = a + cols + 1
          const d = c2 + 1
          capIdx.push(a, c2, b, b, c2, d)
        }
      }
    }
    const capGeo = new THREE.BufferGeometry()
    capGeo.setAttribute('position', new THREE.Float32BufferAttribute(capPos, 3))
    capGeo.setAttribute('color', new THREE.Float32BufferAttribute(capCol, 3))
    capGeo.setAttribute('uv', new THREE.Float32BufferAttribute(capUv, 2))
    capGeo.setIndex(capIdx)
    capGeo.computeVertexNormals()
    const capMesh = new THREE.Mesh(capGeo, overlayMat)
    capMesh.name = 'siteGroundCaps'
    capMesh.receiveShadow = true
    capMesh.castShadow = false
    group.add(capMesh)
  }

  const reedGeo = new THREE.CylinderGeometry(0.022, 0.06, 1, 4, 1)
  const reedMesh = makeInstanced(reedGeo, reedMat, reeds, false)
  reedMesh.name = 'shoreReeds'
  group.add(reedMesh)

  const tuftGeo = new THREE.CylinderGeometry(0.016, 0.135, 1, 4, 1)
  const tuftMesh = makeInstanced(tuftGeo, tuftMat, tufts, false)
  tuftMesh.name = 'grassTufts'
  group.add(tuftMesh)

  const rockGeo = new THREE.IcosahedronGeometry(1, 0)
  const rockMesh = makeInstanced(rockGeo, rockMat, rocks, true)
  rockMesh.name = 'shoreRocks'
  group.add(rockMesh)

  const mudGeo = new THREE.SphereGeometry(1, 8, 4)
  const mudMesh = makeInstanced(mudGeo, mudMat, mud, true)
  mudMesh.name = 'mudShelves'
  group.add(mudMesh)

  const dispose = (): void => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).geometry.dispose()
    })
    for (const mat of ownedMaterials) mat.dispose()
  }

  return { group, dispose }
}