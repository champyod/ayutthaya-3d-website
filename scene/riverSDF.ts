// Ported verbatim from the reference build section 3 (SDF river channel heightfield).
// Terrain mesh tessellation uses the teammate terrainGrid (shoreline refinement, T-junction-free fans,
// temple wall cuts); river SDF, boatSpline channel shape and LANDMARK_PADS remain authoritative.
import * as THREE from 'three'
import { fbm } from './noise'
import { terrainGrid } from './terrainGrid'
import { gradeSite } from './siteFootprints'

export type PolyPoint = { x: number; z: number; w: number }
export type LandmarkPad = { x: number; z: number; r: number; h: number }

export const boatChannelPoints: THREE.Vector3[] = [
  new THREE.Vector3(144, 0, 226),
  new THREE.Vector3(132, 0, 174),
  new THREE.Vector3(124, 0, 136),
  new THREE.Vector3(114, 0, 96),
  new THREE.Vector3(98, 0, 56),
  new THREE.Vector3(82, 0, 24),
  new THREE.Vector3(62, 0, 6),
  new THREE.Vector3(24, 0, 12),
  new THREE.Vector3(-24, 0, 18),
  new THREE.Vector3(-72, 0, 22),
  new THREE.Vector3(-124, 0, 14),
  new THREE.Vector3(-156, 0, -14),
  new THREE.Vector3(-164, 0, -54),
  new THREE.Vector3(-164, 0, -88),
  new THREE.Vector3(-162, 0, -132),
]
export const boatSpline = new THREE.CatmullRomCurve3(boatChannelPoints, false, 'catmullrom', 0.45)

export const paSakPoints: THREE.Vector3[] = [
  new THREE.Vector3(88, 0, -185),
  new THREE.Vector3(84, 0, -120),
  new THREE.Vector3(80, 0, -62),
  new THREE.Vector3(79, 0, -18),
  new THREE.Vector3(82, 0, 24),
]
export const paSakSpline = new THREE.CatmullRomCurve3(paSakPoints, false, 'catmullrom', 0.45)

export function samplePolyline2D(
  curve: THREE.Curve<THREE.Vector3>,
  segments: number,
  halfWidthFn: (u: number) => number,
): PolyPoint[] {
  const pts: PolyPoint[] = []
  for (let i = 0; i <= segments; i++) {
    const u = i / segments
    const p = curve.getPointAt(u)
    pts.push({ x: p.x, z: p.z, w: halfWidthFn(u) })
  }
  return pts
}

export const mainChannelPoly = samplePolyline2D(boatSpline, 150, (u) => {
  const bangKajaBell = Math.exp(-Math.pow((u - 0.43) / 0.11, 2)) * 9.5
  return 21.5 + bangKajaBell
})

export const paSakPoly = samplePolyline2D(paSakSpline, 70, (u) => 17.5 + u * 4.5)

export function signedDistToPoly(x: number, z: number, poly: PolyPoint[]): number {
  let minSigned = Infinity
  for (let i = 0; i < poly.length - 1; i++) {
    const a = poly[i], b = poly[i + 1]
    const abx = b.x - a.x, abz = b.z - a.z
    const len2 = abx * abx + abz * abz || 1e-6
    let t = ((x - a.x) * abx + (z - a.z) * abz) / len2
    t = Math.max(0, Math.min(1, t))
    const cx = a.x + abx * t
    const cz = a.z + abz * t
    const w = a.w + (b.w - a.w) * t
    const dist = Math.hypot(x - cx, z - cz) - w
    if (dist < minSigned) minSigned = dist
  }
  return minSigned
}

export function getRiverSDF(x: number, z: number): number {
  const dMain = signedDistToPoly(x, z, mainChannelPoly)
  const dPaSak = signedDistToPoly(x, z, paSakPoly)
  const k = 6.5
  const h = Math.max(k - Math.abs(dMain - dPaSak), 0) / k
  return Math.min(dMain, dPaSak) - h * h * k * 0.25
}

export const LANDMARK_PADS: LandmarkPad[] = [
  { x: 152, z: 152, r: 22, h: 2.3 },
  { x: 136, z: 86, r: 23, h: 2.35 },
  { x: 110, z: 24, r: 25, h: 2.5 },
  { x: 44, z: -15, r: 22, h: 2.4 },
  { x: -80, z: 46, r: 28, h: 2.35 },
  { x: -195, z: -74, r: 34, h: 2.6 },
]

export function getTerrainHeight(x: number, z: number): number {
  const sdf = getRiverSDF(x, z)
  if (sdf < 0) {
    const depthT = Math.min(1, -sdf / 10.0)
    return -0.35 - depthT * 2.8
  }
  const bankT = Math.min(1, sdf / 9.5)
  const smoothBank = bankT * bankT * (3 - 2 * bankT)
  const naturalUndulation = (fbm(x * 0.025, z * 0.025, 4) - 0.45) * 2.1 * Math.min(1, sdf / 22.0)
  let h = -0.25 + smoothBank * 2.65 + naturalUndulation

  if (sdf > 1.2) {
    for (const pad of LANDMARK_PADS) {
      const pd = Math.hypot(x - pad.x, z - pad.z)
      if (pd < pad.r + 12) {
        const blend = 1 - Math.min(1, Math.max(0, (pd - pad.r * 0.65) / (pad.r * 0.35 + 12)))
        const sBlend = blend * blend * (3 - 2 * blend)
        h = h * (1 - sBlend) + pad.h * sBlend
      }
    }
  }
  return gradeSite(x, z, h)
}

// Subtle dirt approach spurs from each landmark's land-side edge (world start point, unit direction).
// Pads 2 (Wat Phanan Choeng terrace) and 3 (Pom Phet apron) already carry local brick paths, so they are omitted.
export type DirtPathSpec = { padIndex: number; x: number; z: number; dx: number; dz: number; length: number; width: number }

export const DIRT_PATHS: DirtPathSpec[] = [
  { padIndex: 0, x: 186.09, z: 155.47, dx: 0.988, dz: 0.152, length: 20, width: 2 },
  { padIndex: 1, x: 151.21, z: 107.73, dx: 0.448, dz: 0.894, length: 20, width: 1.9 },
  { padIndex: 4, x: -104.47, z: 61.57, dx: -0.953, dz: 0.303, length: 20, width: 1.9 },
  { padIndex: 5, x: -206.0, z: -99.4, dx: 0, dz: -1, length: 20, width: 1.9 },
]

export function dirtPathPoint(p: DirtPathSpec, s: number): { x: number; z: number } {
  const u = Math.max(0, Math.min(1, s / p.length))
  const env = Math.min(1, u / 0.18) * Math.min(1, (1 - u) / 0.18)
  const wander = Math.sin(u * Math.PI * 2.3 + p.padIndex * 1.7) * p.width * 0.42 * env
  return {
    x: p.x + p.dx * s - p.dz * wander,
    z: p.z + p.dz * s + p.dx * wander,
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function smoothRange(a: number, b: number, v: number): number {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

function padClearingStrength(x: number, z: number, y: number): number {
  if (y < 0.55) return 0
  let best = 0
  for (const pad of LANDMARK_PADS) {
    const pd = Math.hypot(x - pad.x, z - pad.z)
    if (pd > pad.r * 1.54) continue
    const inner = smoothRange(pad.r * 0.62, pad.r * 0.95, pd)
    const outer = 1 - smoothRange(pad.r * 1.1, pad.r * 1.52, pd)
    const c = inner * outer
    if (c > best) best = c
  }
  if (best <= 0) return 0
  const wobble = fbm(x * 0.12 + 3.7, z * 0.12 - 1.9, 2)
  return clamp01(best * (0.5 + wobble * 0.85))
}

const PATH_WEIGHT_OFFSETS = [-2.6, -1.3, 0, 1.3, 2.6]

function dirtPathWeight(x: number, z: number): number {
  let weight = 0
  for (const path of DIRT_PATHS) {
    const sx = x - path.x, sz = z - path.z
    const along = sx * path.dx + sz * path.dz
    if (along < -path.width - 3 || along > path.length + path.width + 3) continue
    const perp = Math.abs(sx * -path.dz + sz * path.dx)
    if (perp > path.width * 2.2) continue
    let minD = Infinity
    for (const off of PATH_WEIGHT_OFFSETS) {
      const p = dirtPathPoint(path, Math.max(0, Math.min(path.length, along + off)))
      const d = Math.hypot(x - p.x, z - p.z)
      if (d < minD) minD = d
    }
    const w = 1 - smoothRange(path.width * 0.42, path.width * 1.15, minD)
    if (w > weight) weight = w
  }
  return weight
}

export function buildSDFTerrainGeometry(): THREE.BufferGeometry {
  const geo = terrainGrid()
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const cRiverbed = new THREE.Color(0x3a2f23)
  const cSiltBank = new THREE.Color(0x7c5d41)
  const cLateriteBank = new THREE.Color(0x8e5238)
  const cAlluvialGrass = new THREE.Color(0x4b6334)
  const cLushCanopySoil = new THREE.Color(0x394f28)
  const tmpC = new THREE.Color()
  const straw = new THREE.Color(0x9c904d)
  const wetSilt = new THREE.Color(0x483426)
  const dryClay = new THREE.Color(0x996945)
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, getTerrainHeight(pos.getX(i), pos.getZ(i)))
  }
  geo.computeVertexNormals()
  const normal = geo.attributes.normal

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i)
    const y = pos.getY(i)
    const n = fbm(x * 0.06, z * 0.06, 3)
    if (y < 0.05) {
      tmpC.copy(cRiverbed)
    } else if (y < 1.15) {
      tmpC.copy(cSiltBank).lerp(cLateriteBank, n * 0.75)
    } else {
      const grassMix = Math.min(1, (y - 1.15) / 1.35)
      tmpC.copy(cSiltBank).lerp(cAlluvialGrass, grassMix)
      const moisture = fbm(x * 0.028, z * 0.028, 3)
      tmpC.lerp(cLushCanopySoil, n * 0.6)
      tmpC.lerp(straw, grassMix * THREE.MathUtils.smoothstep(moisture, 0.46, 0.83) * 0.62)
    }
    // Expose clay on cut slopes and a band of damp silt at the waterline.
    const cut = 1 - THREE.MathUtils.smoothstep(normal.getY(i), 0.52, 0.96)
    const wash = 1 - THREE.MathUtils.smoothstep(y + 0.35 * (n - 0.5), 0.1, 1.05)
    tmpC.lerp(dryClay, cut * (0.52 + 0.36 * n))
    tmpC.lerp(wetSilt, 0.86 * wash)
    tmpC.multiplyScalar(0.91 + 0.18 * fbm(x * 0.42, z * 0.42, 2))
    colors[i * 3] = tmpC.r
    colors[i * 3 + 1] = tmpC.g
    colors[i * 3 + 2] = tmpC.b
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}
