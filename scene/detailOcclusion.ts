import * as THREE from "three"
import { DETAILS } from "../data/details"
import { STOPS } from "../data/stops"
import { partsFor, type StopCameraTables } from "./cameraRig"
import type { LandmarkBuildResult } from "./landmarks"

// View-space overlap + front-depth detail occlusion engine.
// Precomputed once per scene/detail set: focus bbox -> NDC rect + depth range, conservative screen/depth culling of
// every scene piece, then a small ray lattice over the focus rect and bbox base/left/right/top samples against only
// the culled candidate subset. Runtime only swaps/fades precomputed non-focus blockers; focus parts never fade.

const FOCUS_FOV_DEG = 48
const FOCUS_ASPECT = 16 / 9
const FOCUS_MARGIN_FRAC = 0.1
const RAY_EPSILON = 0.08
const FADE_OPACITY_DEFAULT = 0.08
const LEAF_BVH_MAX_TRIS = 8
const GEOMETRY_BVH_THRESHOLD = 192
const INSTANCE_BVH_THRESHOLD = 8
const INSTANCE_LEAF_MAX = 16

export type DetailOccluder = {
  mesh: THREE.Mesh
  hits: number
  ratio: number
  maxGap: number
}

export type DetailOcclusionStats = {
  key: string
  landmarkIndex: number
  detailIndex: number
  targetMeshes: number
  scenePieces: number
  overlapCandidates: number
  rays: number
  focusRaysHit: number
  occluders: number
  occluderHits: number
  occluderCategories: Record<string, number>
  ms: number
}

export type DetailOcclusionBuild = {
  occluders: Record<string, DetailOccluder[]>
  stats: Record<string, DetailOcclusionStats>
  scenePieces: number
  precomputeMs: number
}

export type DetailOcclusionOptions = {
  scene: THREE.Object3D
  built: LandmarkBuildResult
  camTable: StopCameraTables
  excludeObjects?: Set<THREE.Object3D>
  excludeMaterials?: Set<THREE.Material>
  ignoreNames?: Set<string>
}

type GeoNode = {
  minX: number; minY: number; minZ: number
  maxX: number; maxY: number; maxZ: number
  left: number; right: number
  start: number; count: number
}

type GeoData = {
  triVerts: Float32Array
  triCount: number
  bvh: GeoNode[] | null
  order: Uint32Array | null
}

type Piece = {
  mesh: THREE.Mesh
  isInstanced: boolean
  minX: number; minY: number; minZ: number
  maxX: number; maxY: number; maxZ: number
  cx: number; cy: number; cz: number
  radius: number
  baseVisible: boolean
  hideKeys: Set<string> | null
  transparentOnly: boolean
  category: string
  instanceBoxes: Float32Array | null
  instanceBvh: GeoNode[] | null
  instanceOrder: Uint32Array | null
  invWorld: THREE.Matrix4 | null
  invLinear: THREE.Matrix3 | null
}

type FocusRay = { ox: number; oy: number; oz: number; dx: number; dy: number; dz: number; focusDist: number }

const geoDataCache = new WeakMap<THREE.BufferGeometry, GeoData>()

function parseHideKeys(value: unknown): string[] {
  if (typeof value === "string") {
    const out: string[] = []
    for (const token of value.split(/[\s,]+/)) {
      const match = /^(\d+)-(\d+)$/.exec(token.trim())
      if (match) out.push(match[1] + "-" + match[2])
    }
    return out
  }
  if (value && typeof value === "object") {
    const rec = value as { landmarkIndex?: unknown; detailIndex?: unknown }
    if (
      typeof rec.landmarkIndex === "number" && Number.isFinite(rec.landmarkIndex) &&
      typeof rec.detailIndex === "number" && Number.isFinite(rec.detailIndex)
    ) {
      return [rec.landmarkIndex + "-" + rec.detailIndex]
    }
  }
  return []
}

function isDecorativeTransparent(material: THREE.Material | undefined): boolean {
  if (!material) return true
  const mat = material as THREE.Material & { transparent?: boolean; opacity?: number; depthWrite?: boolean }
  if (mat.transparent !== true) return false
  if (mat.depthWrite === false) return true
  if (typeof mat.opacity === "number" && mat.opacity <= 0.5) return true
  return false
}

function allMaterialsTransparent(mesh: THREE.Mesh): boolean {
  const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
  return list.length > 0 && list.every((m) => isDecorativeTransparent(m))
}

function matListOf(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material]
}

function categoryOf(mesh: THREE.Mesh, scene: THREE.Object3D): string {
  let cur: THREE.Object3D | null = mesh
  while (cur && cur !== scene) {
    const name = cur.name || ""
    if (cur.userData && (cur.userData as { shadeSpecies?: unknown }).shadeSpecies) return "tree"
    if (name === "terrain" || name === "sky" || name === "water") return name
    if (name === "groundDetail" || name === "dirtGround") return "ground"
    if (name === "movingFleet") return "fleet"
    if (name === "r3Atmosphere") return "atmosphere"
    if (name === "landmarks" || name === "japaneseVillage" || name === "baanHollanda" || name === "watPhananChoeng" || name === "pomPhet" || name === "portugueseStJoseph" || name === "watChaiwatthanaram") return "landmark"
    cur = cur.parent
  }
  return "other"
}

function transformBoxToWorld(
  geoMinX: number, geoMinY: number, geoMinZ: number,
  geoMaxX: number, geoMaxY: number, geoMaxZ: number,
  matrix: THREE.Matrix4,
  out: { minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number },
): void {
  const e = matrix.elements
  let minX = Infinity, minY = Infinity, minZ = Infinity
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
  for (let i = 0; i < 8; i++) {
    const x = (i & 1) === 0 ? geoMinX : geoMaxX
    const y = (i & 2) === 0 ? geoMinY : geoMaxY
    const z = (i & 4) === 0 ? geoMinZ : geoMaxZ
    const wx = e[0] * x + e[4] * y + e[8] * z + e[12]
    const wy = e[1] * x + e[5] * y + e[9] * z + e[13]
    const wz = e[2] * x + e[6] * y + e[10] * z + e[14]
    if (wx < minX) minX = wx
    if (wy < minY) minY = wy
    if (wz < minZ) minZ = wz
    if (wx > maxX) maxX = wx
    if (wy > maxY) maxY = wy
    if (wz > maxZ) maxZ = wz
  }
  out.minX = minX; out.minY = minY; out.minZ = minZ
  out.maxX = maxX; out.maxY = maxY; out.maxZ = maxZ
}

function rayAabb(
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  minX: number, minY: number, minZ: number,
  maxX: number, maxY: number, maxZ: number,
  maxT: number,
): number {
  let tmin = 0
  let tmax = maxT
  if (Math.abs(dx) < 1e-12) {
    if (ox < minX || ox > maxX) return -1
  } else {
    const inv = 1 / dx
    let t1 = (minX - ox) * inv
    let t2 = (maxX - ox) * inv
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp }
    if (t1 > tmin) tmin = t1
    if (t2 < tmax) tmax = t2
    if (tmin > tmax) return -1
  }
  if (Math.abs(dy) < 1e-12) {
    if (oy < minY || oy > maxY) return -1
  } else {
    const inv = 1 / dy
    let t1 = (minY - oy) * inv
    let t2 = (maxY - oy) * inv
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp }
    if (t1 > tmin) tmin = t1
    if (t2 < tmax) tmax = t2
    if (tmin > tmax) return -1
  }
  if (Math.abs(dz) < 1e-12) {
    if (oz < minZ || oz > maxZ) return -1
  } else {
    const inv = 1 / dz
    let t1 = (minZ - oz) * inv
    let t2 = (maxZ - oz) * inv
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp }
    if (t1 > tmin) tmin = t1
    if (t2 < tmax) tmax = t2
    if (tmin > tmax) return -1
  }
  return tmin
}

function triIntersect(
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number,
  maxT: number,
): number {
  const e1x = bx - ax, e1y = by - ay, e1z = bz - az
  const e2x = cx - ax, e2y = cy - ay, e2z = cz - az
  const px = dy * e2z - dz * e2y
  const py = dz * e2x - dx * e2z
  const pz = dx * e2y - dy * e2x
  const det = e1x * px + e1y * py + e1z * pz
  if (Math.abs(det) < 1e-12) return -1
  const inv = 1 / det
  const tx = ox - ax, ty = oy - ay, tz = oz - az
  const u = (tx * px + ty * py + tz * pz) * inv
  if (u < -1e-6 || u > 1 + 1e-6) return -1
  const qx = ty * e1z - tz * e1y
  const qy = tz * e1x - tx * e1z
  const qz = tx * e1y - ty * e1x
  const v = (dx * qx + dy * qy + dz * qz) * inv
  if (v < -1e-6 || u + v > 1 + 1e-6) return -1
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv
  if (t > 1e-4 && t < maxT) return t
  return -1
}

function getGeoData(geometry: THREE.BufferGeometry): GeoData {
  const cached = geoDataCache.get(geometry)
  if (cached) return cached
  const pos = geometry.attributes.position as THREE.BufferAttribute | undefined
  if (!pos) {
    const empty: GeoData = { triVerts: new Float32Array(0), triCount: 0, bvh: null, order: null }
    geoDataCache.set(geometry, empty)
    return empty
  }
  const index = geometry.index
  const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3)
  const triVerts = new Float32Array(triCount * 9)
  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2
    const o = t * 9
    triVerts[o] = pos.getX(i0); triVerts[o + 1] = pos.getY(i0); triVerts[o + 2] = pos.getZ(i0)
    triVerts[o + 3] = pos.getX(i1); triVerts[o + 4] = pos.getY(i1); triVerts[o + 5] = pos.getZ(i1)
    triVerts[o + 6] = pos.getX(i2); triVerts[o + 7] = pos.getY(i2); triVerts[o + 8] = pos.getZ(i2)
  }
  const data: GeoData = { triVerts, triCount, bvh: null, order: null }
  geoDataCache.set(geometry, data)
  return data
}

function buildGeoBvh(data: GeoData): void {
  const { triVerts, triCount } = data
  if (triCount <= 0) { data.bvh = []; data.order = new Uint32Array(0); return }
  const centroids = new Float32Array(triCount * 3)
  for (let t = 0; t < triCount; t++) {
    const o = t * 9
    centroids[t * 3] = (triVerts[o] + triVerts[o + 3] + triVerts[o + 6]) / 3
    centroids[t * 3 + 1] = (triVerts[o + 1] + triVerts[o + 4] + triVerts[o + 7]) / 3
    centroids[t * 3 + 2] = (triVerts[o + 2] + triVerts[o + 5] + triVerts[o + 8]) / 3
  }
  const order = new Uint32Array(triCount)
  for (let i = 0; i < triCount; i++) order[i] = i
  const nodes: GeoNode[] = []
  const build = (start: number, end: number): number => {
    let minX = Infinity, minY = Infinity, minZ = Infinity
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
    let cMinX = Infinity, cMinY = Infinity, cMinZ = Infinity
    let cMaxX = -Infinity, cMaxY = -Infinity, cMaxZ = -Infinity
    for (let k = start; k < end; k++) {
      const t = order[k]
      const o = t * 9
      for (let j = 0; j < 3; j++) {
        const x = triVerts[o + j * 3]
        const y = triVerts[o + j * 3 + 1]
        const z = triVerts[o + j * 3 + 2]
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (z < minZ) minZ = z
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
        if (z > maxZ) maxZ = z
      }
      const cx = centroids[t * 3], cy = centroids[t * 3 + 1], cz = centroids[t * 3 + 2]
      if (cx < cMinX) cMinX = cx
      if (cy < cMinY) cMinY = cy
      if (cz < cMinZ) cMinZ = cz
      if (cx > cMaxX) cMaxX = cx
      if (cy > cMaxY) cMaxY = cy
      if (cz > cMaxZ) cMaxZ = cz
    }
    const nodeIndex = nodes.length
    nodes.push({ minX, minY, minZ, maxX, maxY, maxZ, left: -1, right: -1, start, count: end - start })
    if (end - start <= LEAF_BVH_MAX_TRIS) return nodeIndex
    const spanX = cMaxX - cMinX
    const spanY = cMaxY - cMinY
    const spanZ = cMaxZ - cMinZ
    const axis = spanX >= spanY && spanX >= spanZ ? 0 : spanY >= spanZ ? 1 : 2
    const sub = order.subarray(start, end)
    if (axis === 0) sub.sort((a, b) => centroids[a * 3] - centroids[b * 3])
    else if (axis === 1) sub.sort((a, b) => centroids[a * 3 + 1] - centroids[b * 3 + 1])
    else sub.sort((a, b) => centroids[a * 3 + 2] - centroids[b * 3 + 2])
    const mid = (start + end) >> 1
    const left = build(start, mid)
    const right = build(mid, end)
    nodes[nodeIndex].left = left
    nodes[nodeIndex].right = right
    nodes[nodeIndex].start = 0
    nodes[nodeIndex].count = 0
    return nodeIndex
  }
  build(0, triCount)
  data.bvh = nodes
  data.order = order
}

function queryGeoBvh(data: GeoData, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT: number): number {
  const nodes = data.bvh
  const order = data.order
  if (!nodes || !order || nodes.length === 0) return -1
  const tv = data.triVerts
  const stack: number[] = [0]
  let best = maxT
  let found = -1
  while (stack.length > 0) {
    const node = nodes[stack.pop() as number]
    if (rayAabb(ox, oy, oz, dx, dy, dz, node.minX, node.minY, node.minZ, node.maxX, node.maxY, node.maxZ, best) < 0) continue
    if (node.count > 0) {
      for (let k = node.start; k < node.start + node.count; k++) {
        const o = order[k] * 9
        const t = triIntersect(
          ox, oy, oz, dx, dy, dz,
          tv[o], tv[o + 1], tv[o + 2],
          tv[o + 3], tv[o + 4], tv[o + 5],
          tv[o + 6], tv[o + 7], tv[o + 8],
          best,
        )
        if (t > 0 && t < best) { best = t; found = t }
      }
    } else {
      stack.push(node.left, node.right)
    }
  }
  return found
}

function intersectGeometry(data: GeoData, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT: number): number {
  if (data.triCount <= 0) return -1
  if (data.triCount > GEOMETRY_BVH_THRESHOLD && !data.bvh) buildGeoBvh(data)
  if (data.bvh) return queryGeoBvh(data, ox, oy, oz, dx, dy, dz, maxT)
  const tv = data.triVerts
  let best = maxT
  let found = -1
  for (let t = 0; t < data.triCount; t++) {
    const o = t * 9
    const hit = triIntersect(
      ox, oy, oz, dx, dy, dz,
      tv[o], tv[o + 1], tv[o + 2],
      tv[o + 3], tv[o + 4], tv[o + 5],
      tv[o + 6], tv[o + 7], tv[o + 8],
      best,
    )
    if (hit > 0 && hit < best) { best = hit; found = hit }
  }
  return found
}

function ensureInv(piece: Piece): void {
  if (piece.invWorld) return
  piece.invWorld = new THREE.Matrix4().copy(piece.mesh.matrixWorld).invert()
  piece.invLinear = new THREE.Matrix3().setFromMatrix4(piece.invWorld)
}

function intersectPiece(piece: Piece, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT: number): number {
  if (rayAabb(ox, oy, oz, dx, dy, dz, piece.minX, piece.minY, piece.minZ, piece.maxX, piece.maxY, piece.maxZ, maxT) < 0) return -1
  if (piece.isInstanced) return intersectInstancedPiece(piece, ox, oy, oz, dx, dy, dz, maxT)
  ensureInv(piece)
  const inv = piece.invWorld as THREE.Matrix4
  const lin = piece.invLinear as THREE.Matrix3
  const lox = inv.elements[0] * ox + inv.elements[4] * oy + inv.elements[8] * oz + inv.elements[12]
  const loy = inv.elements[1] * ox + inv.elements[5] * oy + inv.elements[9] * oz + inv.elements[13]
  const loz = inv.elements[2] * ox + inv.elements[6] * oy + inv.elements[10] * oz + inv.elements[14]
  const ldx = lin.elements[0] * dx + lin.elements[3] * dy + lin.elements[6] * dz
  const ldy = lin.elements[1] * dx + lin.elements[4] * dy + lin.elements[7] * dz
  const ldz = lin.elements[2] * dx + lin.elements[5] * dy + lin.elements[8] * dz
  const data = getGeoData(piece.mesh.geometry)
  return intersectGeometry(data, lox, loy, loz, ldx, ldy, ldz, maxT)
}

const tmpInstanceMatrix = new THREE.Matrix4()
const tmpInstanceWorld = new THREE.Matrix4()
const tmpInstanceInv = new THREE.Matrix4()
const tmpInstanceLinear = new THREE.Matrix3()

function intersectInstancedPiece(piece: Piece, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT: number): number {
  const mesh = piece.mesh as THREE.InstancedMesh
  const count = mesh.count
  if (!piece.instanceBoxes || count <= 0) return -1
  if (count <= INSTANCE_BVH_THRESHOLD) {
    let best = maxT
    let found = -1
    for (let i = 0; i < count; i++) {
      const hit = intersectOneInstance(piece, mesh, i, ox, oy, oz, dx, dy, dz, best)
      if (hit > 0 && hit < best) { best = hit; found = hit }
    }
    return found
  }
  ensureInstanceBvh(piece, mesh)
  const nodes = piece.instanceBvh
  const order = piece.instanceOrder
  const boxes = piece.instanceBoxes
  if (!nodes || !order || nodes.length === 0) return -1
  const stack: number[] = [0]
  let best = maxT
  let found = -1
  while (stack.length > 0) {
    const node = nodes[stack.pop() as number]
    if (rayAabb(ox, oy, oz, dx, dy, dz, node.minX, node.minY, node.minZ, node.maxX, node.maxY, node.maxZ, best) < 0) continue
    if (node.count > 0) {
      for (let k = node.start; k < node.start + node.count; k++) {
        const inst = order[k]
        const b = inst * 6
        if (rayAabb(ox, oy, oz, dx, dy, dz, boxes[b], boxes[b + 1], boxes[b + 2], boxes[b + 3], boxes[b + 4], boxes[b + 5], best) < 0) continue
        const hit = intersectOneInstance(piece, mesh, inst, ox, oy, oz, dx, dy, dz, best)
        if (hit > 0 && hit < best) { best = hit; found = hit }
      }
    } else {
      stack.push(node.left, node.right)
    }
  }
  return found
}

function intersectOneInstance(
  piece: Piece, mesh: THREE.InstancedMesh, index: number,
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  maxT: number,
): number {
  mesh.getMatrixAt(index, tmpInstanceMatrix)
  tmpInstanceWorld.multiplyMatrices(mesh.matrixWorld, tmpInstanceMatrix)
  tmpInstanceInv.copy(tmpInstanceWorld).invert()
  tmpInstanceLinear.setFromMatrix4(tmpInstanceInv)
  const e = tmpInstanceInv.elements
  const lox = e[0] * ox + e[4] * oy + e[8] * oz + e[12]
  const loy = e[1] * ox + e[5] * oy + e[9] * oz + e[13]
  const loz = e[2] * ox + e[6] * oy + e[10] * oz + e[14]
  const l = tmpInstanceLinear.elements
  const ldx = l[0] * dx + l[3] * dy + l[6] * dz
  const ldy = l[1] * dx + l[4] * dy + l[7] * dz
  const ldz = l[2] * dx + l[5] * dy + l[8] * dz
  const data = getGeoData(mesh.geometry)
  return intersectGeometry(data, lox, loy, loz, ldx, ldy, ldz, maxT)
}

function ensureInstanceBvh(piece: Piece, mesh: THREE.InstancedMesh): void {
  if (piece.instanceBvh) return
  const boxes = piece.instanceBoxes
  const count = mesh.count
  if (!boxes || count <= 0) { piece.instanceBvh = []; piece.instanceOrder = new Uint32Array(0); return }
  const centroids = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const b = i * 6
    centroids[i * 3] = (boxes[b] + boxes[b + 3]) * 0.5
    centroids[i * 3 + 1] = (boxes[b + 1] + boxes[b + 4]) * 0.5
    centroids[i * 3 + 2] = (boxes[b + 2] + boxes[b + 5]) * 0.5
  }
  const order = new Uint32Array(count)
  for (let i = 0; i < count; i++) order[i] = i
  const nodes: GeoNode[] = []
  const build = (start: number, end: number): number => {
    let minX = Infinity, minY = Infinity, minZ = Infinity
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
    let cMinX = Infinity, cMinY = Infinity, cMinZ = Infinity
    let cMaxX = -Infinity, cMaxY = -Infinity, cMaxZ = -Infinity
    for (let k = start; k < end; k++) {
      const i = order[k]
      const b = i * 6
      if (boxes[b] < minX) minX = boxes[b]
      if (boxes[b + 1] < minY) minY = boxes[b + 1]
      if (boxes[b + 2] < minZ) minZ = boxes[b + 2]
      if (boxes[b + 3] > maxX) maxX = boxes[b + 3]
      if (boxes[b + 4] > maxY) maxY = boxes[b + 4]
      if (boxes[b + 5] > maxZ) maxZ = boxes[b + 5]
      const cx = centroids[i * 3], cy = centroids[i * 3 + 1], cz = centroids[i * 3 + 2]
      if (cx < cMinX) cMinX = cx
      if (cy < cMinY) cMinY = cy
      if (cz < cMinZ) cMinZ = cz
      if (cx > cMaxX) cMaxX = cx
      if (cy > cMaxY) cMaxY = cy
      if (cz > cMaxZ) cMaxZ = cz
    }
    const nodeIndex = nodes.length
    nodes.push({ minX, minY, minZ, maxX, maxY, maxZ, left: -1, right: -1, start, count: end - start })
    if (end - start <= INSTANCE_LEAF_MAX) return nodeIndex
    const spanX = cMaxX - cMinX
    const spanY = cMaxY - cMinY
    const spanZ = cMaxZ - cMinZ
    const axis = spanX >= spanY && spanX >= spanZ ? 0 : spanY >= spanZ ? 1 : 2
    const sub = order.subarray(start, end)
    if (axis === 0) sub.sort((a, b) => centroids[a * 3] - centroids[b * 3])
    else if (axis === 1) sub.sort((a, b) => centroids[a * 3 + 1] - centroids[b * 3 + 1])
    else sub.sort((a, b) => centroids[a * 3 + 2] - centroids[b * 3 + 2])
    const mid = (start + end) >> 1
    const left = build(start, mid)
    const right = build(mid, end)
    nodes[nodeIndex].left = left
    nodes[nodeIndex].right = right
    nodes[nodeIndex].start = 0
    nodes[nodeIndex].count = 0
    return nodeIndex
  }
  build(0, count)
  piece.instanceBvh = nodes
  piece.instanceOrder = order
}

function intersectPieceList(pieces: Piece[], ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT: number): number {
  let best = maxT
  let found = -1
  for (const piece of pieces) {
    const t = intersectPiece(piece, ox, oy, oz, dx, dy, dz, best)
    if (t > 0 && t < best) { best = t; found = t }
  }
  return found
}

const tmpCornerBox = { minX: 0, minY: 0, minZ: 0, maxX: 0, maxY: 0, maxZ: 0 }
const tmpInstWorld = new THREE.Matrix4()
const tmpInstRead = new THREE.Matrix4()
const tmpCameraSpace = new THREE.Vector3()
const tmpProject = new THREE.Vector3()
const tmpRayDir = new THREE.Vector3()
const tmpRaycaster = new THREE.Raycaster()

function collectScenePieces(options: DetailOcclusionOptions): { pieces: Piece[]; piecesByMesh: Map<THREE.Mesh, Piece> } {
  const { scene, excludeObjects, excludeMaterials, ignoreNames } = options
  scene.updateMatrixWorld(true)
  const pieces: Piece[] = []
  const piecesByMesh = new Map<THREE.Mesh, Piece>()
  const ignoreNameSet = ignoreNames ?? new Set<string>()
  const visit = (obj: THREE.Object3D, inheritedVisible: boolean, inheritedKeys: Set<string> | null, ignored: boolean): void => {
    const anyObj = obj as THREE.Object3D & { isTitleGroup?: boolean }
    let hereIgnored = ignored || anyObj.isTitleGroup === true || excludeObjects?.has(obj) === true
    if (obj.name === "highlightPulse" || ignoreNameSet.has(obj.name)) hereIgnored = true
    if (obj.userData && (obj.userData as { occlusionIgnore?: unknown }).occlusionIgnore === true) hereIgnored = true
    const visibleHere = inheritedVisible && obj.visible !== false
    let hideKeys = inheritedKeys
    const keys = parseHideKeys(obj.userData?.detailHideOn)
    if (keys.length > 0) {
      hideKeys = new Set(inheritedKeys ?? [])
      for (const k of keys) hideKeys.add(k)
    }
    const mesh = obj as THREE.Mesh
    if (mesh.isMesh && !hereIgnored) {
      const mats = matListOf(mesh)
      const excludedMat = mats.some((m) => excludeMaterials?.has(m) === true)
      if (!excludedMat) {
        const piece = buildPiece(mesh, scene, visibleHere, hideKeys)
        if (piece) {
          pieces.push(piece)
          piecesByMesh.set(mesh, piece)
        }
      }
    }
    for (const child of obj.children) visit(child, visibleHere, hideKeys, hereIgnored)
  }
  visit(scene, true, null, false)
  return { pieces, piecesByMesh }
}

function buildPiece(mesh: THREE.Mesh, scene: THREE.Object3D, baseVisible: boolean, hideKeys: Set<string> | null): Piece | null {
  const geo = mesh.geometry as THREE.BufferGeometry | undefined
  if (!geo || !geo.attributes || !geo.attributes.position) return null
  if (!geo.boundingBox) geo.computeBoundingBox()
  const gb = geo.boundingBox
  if (!gb || gb.isEmpty()) return null
  if (!mesh.matrixWorld || !mesh.matrixWorld.elements.every((v) => Number.isFinite(v))) return null
  const isInstanced = (mesh as THREE.InstancedMesh).isInstancedMesh === true
  let minX = Infinity, minY = Infinity, minZ = Infinity
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
  let instanceBoxes: Float32Array | null = null
  if (isInstanced) {
    const inst = mesh as THREE.InstancedMesh
    const count = inst.count
    if (count <= 0) return null
    instanceBoxes = new Float32Array(count * 6)
    for (let i = 0; i < count; i++) {
      inst.getMatrixAt(i, tmpInstRead)
      tmpInstWorld.multiplyMatrices(mesh.matrixWorld, tmpInstRead)
      transformBoxToWorld(gb.min.x, gb.min.y, gb.min.z, gb.max.x, gb.max.y, gb.max.z, tmpInstWorld, tmpCornerBox)
      const b = i * 6
      instanceBoxes[b] = tmpCornerBox.minX
      instanceBoxes[b + 1] = tmpCornerBox.minY
      instanceBoxes[b + 2] = tmpCornerBox.minZ
      instanceBoxes[b + 3] = tmpCornerBox.maxX
      instanceBoxes[b + 4] = tmpCornerBox.maxY
      instanceBoxes[b + 5] = tmpCornerBox.maxZ
      if (tmpCornerBox.minX < minX) minX = tmpCornerBox.minX
      if (tmpCornerBox.minY < minY) minY = tmpCornerBox.minY
      if (tmpCornerBox.minZ < minZ) minZ = tmpCornerBox.minZ
      if (tmpCornerBox.maxX > maxX) maxX = tmpCornerBox.maxX
      if (tmpCornerBox.maxY > maxY) maxY = tmpCornerBox.maxY
      if (tmpCornerBox.maxZ > maxZ) maxZ = tmpCornerBox.maxZ
    }
  } else {
    transformBoxToWorld(gb.min.x, gb.min.y, gb.min.z, gb.max.x, gb.max.y, gb.max.z, mesh.matrixWorld, tmpCornerBox)
    minX = tmpCornerBox.minX; minY = tmpCornerBox.minY; minZ = tmpCornerBox.minZ
    maxX = tmpCornerBox.maxX; maxY = tmpCornerBox.maxY; maxZ = tmpCornerBox.maxZ
  }
  if (!Number.isFinite(minX + minY + minZ + maxX + maxY + maxZ)) return null
  const cx = (minX + maxX) * 0.5
  const cy = (minY + maxY) * 0.5
  const cz = (minZ + maxZ) * 0.5
  const dx = maxX - minX
  const dy = maxY - minY
  const dz = maxZ - minZ
  const radius = Math.sqrt(dx * dx + dy * dy + dz * dz) * 0.5
  return {
    mesh,
    isInstanced,
    minX, minY, minZ, maxX, maxY, maxZ,
    cx, cy, cz,
    radius,
    baseVisible,
    hideKeys,
    transparentOnly: allMaterialsTransparent(mesh),
    category: categoryOf(mesh, scene),
    instanceBoxes,
    instanceBvh: null,
    instanceOrder: null,
    invWorld: null,
    invLinear: null,
  }
}

function projectFocusBox(
  boxMin: THREE.Vector3, boxMax: THREE.Vector3,
  camera: THREE.PerspectiveCamera,
): { minX: number; maxX: number; minY: number; maxY: number; nearDepth: number; farDepth: number; valid: boolean } {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  let nearDepth = Infinity, farDepth = -Infinity
  for (let i = 0; i < 8; i++) {
    tmpCornerPoint.set(
      (i & 1) === 0 ? boxMin.x : boxMax.x,
      (i & 2) === 0 ? boxMin.y : boxMax.y,
      (i & 4) === 0 ? boxMin.z : boxMax.z,
    )
    tmpCameraSpace.copy(tmpCornerPoint).applyMatrix4(camera.matrixWorldInverse)
    const depth = -tmpCameraSpace.z
    if (depth > 0) {
      if (depth < nearDepth) nearDepth = depth
      if (depth > farDepth) farDepth = depth
    }
    tmpProject.copy(tmpCornerPoint).project(camera)
    if (Number.isFinite(tmpProject.x) && Number.isFinite(tmpProject.y)) {
      if (tmpProject.x < minX) minX = tmpProject.x
      if (tmpProject.x > maxX) maxX = tmpProject.x
      if (tmpProject.y < minY) minY = tmpProject.y
      if (tmpProject.y > maxY) maxY = tmpProject.y
    }
  }
  const valid = Number.isFinite(minX + maxX + minY + maxY + nearDepth + farDepth) && maxX > minX - 1e-4 && maxY > minY - 1e-4
  return { minX, maxX, minY, maxY, nearDepth, farDepth, valid }
}

const tmpCornerPoint = new THREE.Vector3()

export function computeDetailOcclusion(options: DetailOcclusionOptions): DetailOcclusionBuild {
  const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now()
  const { built, camTable } = options
  const { pieces, piecesByMesh } = collectScenePieces(options)
  const occluders: Record<string, DetailOccluder[]> = {}
  const stats: Record<string, DetailOcclusionStats> = {}
  const camera = new THREE.PerspectiveCamera(FOCUS_FOV_DEG, FOCUS_ASPECT, 0.1, 900)
  const tanY = Math.tan(THREE.MathUtils.degToRad(FOCUS_FOV_DEG) * 0.5)
  const tanX = tanY * FOCUS_ASPECT
  const ndc = new THREE.Vector2()
  for (let li = 0; li < DETAILS.length; li++) {
    const details = DETAILS[li] ?? []
    for (let di = 0; di < details.length; di++) {
      const detailStart = typeof performance !== "undefined" ? performance.now() : Date.now()
      const key = li + "-" + di
      const focusIdx = STOPS.findIndex((s) => s.type === "focus" && s.landmarkIndex === li && s.detailIndex === di)
      if (focusIdx < 0) continue
      const camPos = camTable.camPos[focusIdx]
      const lookAt = camTable.lookAt[focusIdx]
      if (!camPos || !lookAt) continue
      camera.position.copy(camPos)
      camera.lookAt(lookAt)
      camera.updateMatrixWorld(true)
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
      camera.updateProjectionMatrix()

      const partObjs = partsFor(built, li, details[di].parts)
      const targetSet = new Set<THREE.Mesh>()
      const targetPieces: Piece[] = []
      for (const part of partObjs) {
        part.traverse((obj) => {
          const mesh = obj as THREE.Mesh
          if (!mesh.isMesh || targetSet.has(mesh)) return
          const piece = piecesByMesh.get(mesh)
          if (!piece) return
          if (!piece.baseVisible) return
          if (piece.hideKeys && piece.hideKeys.has(key)) return
          targetSet.add(mesh)
          targetPieces.push(piece)
        })
      }
      const targetBox = new THREE.Box3()
      for (const piece of targetPieces) {
        targetBox.expandByPoint(tmpCornerPoint.set(piece.minX, piece.minY, piece.minZ))
        targetBox.expandByPoint(tmpCornerPoint.set(piece.maxX, piece.maxY, piece.maxZ))
      }
      if (targetBox.isEmpty()) {
        const partBoxMap = built.partBoxes?.[li]
        if (partBoxMap) {
          for (const part of partObjs) {
            const b = partBoxMap.get(part)
            if (b) targetBox.union(b)
          }
        }
      }
      if (targetBox.isEmpty() || targetPieces.length === 0) {
        stats[key] = {
          key, landmarkIndex: li, detailIndex: di,
          targetMeshes: targetSet.size, scenePieces: pieces.length,
          overlapCandidates: 0, rays: 0, focusRaysHit: 0,
          occluders: 0, occluderHits: 0, occluderCategories: {},
          ms: (typeof performance !== "undefined" ? performance.now() : Date.now()) - detailStart,
        }
        continue
      }
      const proj = projectFocusBox(targetBox.min, targetBox.max, camera)
      if (!proj.valid) {
        stats[key] = {
          key, landmarkIndex: li, detailIndex: di,
          targetMeshes: targetSet.size, scenePieces: pieces.length,
          overlapCandidates: 0, rays: 0, focusRaysHit: 0,
          occluders: 0, occluderHits: 0, occluderCategories: {},
          ms: (typeof performance !== "undefined" ? performance.now() : Date.now()) - detailStart,
        }
        continue
      }
      const rectW = Math.max(1e-4, proj.maxX - proj.minX)
      const rectH = Math.max(1e-4, proj.maxY - proj.minY)
      const marginX = Math.max(0.02, rectW * FOCUS_MARGIN_FRAC)
      const marginY = Math.max(0.02, rectH * FOCUS_MARGIN_FRAC)
      const rect = {
        minX: Math.max(-1, proj.minX - marginX),
        maxX: Math.min(1, proj.maxX + marginX),
        minY: Math.max(-1, proj.minY - marginY),
        maxY: Math.min(1, proj.maxY + marginY),
      }
      if (rect.maxX <= rect.minX) { rect.minX = -1; rect.maxX = 1 }
      if (rect.maxY <= rect.minY) { rect.minY = -1; rect.maxY = 1 }
      const focusFarDepth = proj.farDepth
      const focusNearDepth = proj.nearDepth

      // Focus rays: 5x5 lattice over expanded focus NDC rect + diverse actual target surface samples
      // (base/bottom, top, camera-left/right, screen extremes, nearest, spread), capped at 36 rays.
      const rays: FocusRay[] = []
      const addRay = (dx: number, dy: number, dz: number, focusDist: number): void => {
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz)
        if (!Number.isFinite(len) || len < 1e-5 || focusDist <= 0.1) return
        rays.push({ ox: camPos.x, oy: camPos.y, oz: camPos.z, dx: dx / len, dy: dy / len, dz: dz / len, focusDist })
      }
      const targetMaxT = 500
      for (let gy = 0; gy < 5 && rays.length < 36; gy++) {
        for (let gx = 0; gx < 5 && rays.length < 36; gx++) {
          const u = gx / 4
          const v = gy / 4
          ndc.set(rect.minX + (rect.maxX - rect.minX) * u, rect.minY + (rect.maxY - rect.minY) * v)
          tmpRaycaster.setFromCamera(ndc, camera)
          tmpRayDir.copy(tmpRaycaster.ray.direction)
          const hitT = intersectPieceList(targetPieces, camPos.x, camPos.y, camPos.z, tmpRayDir.x, tmpRayDir.y, tmpRayDir.z, targetMaxT)
          if (hitT > 0) addRay(tmpRayDir.x, tmpRayDir.y, tmpRayDir.z, hitT)
        }
      }
      // Sample actual target surface vertices so sparse/tall/wide pieces still get base/left/right/top rays.
      const targetSurfacePts: number[] = []
      const perPieceBudget = Math.max(2, Math.min(24, Math.floor(1400 / Math.max(1, targetPieces.length))))
      const tmpPt = new THREE.Vector3()
      for (const piece of targetPieces) {
        const pos = piece.mesh.geometry.attributes.position as THREE.BufferAttribute | undefined
        if (!pos || pos.count === 0) continue
        if (piece.isInstanced) {
          const inst = piece.mesh as THREE.InstancedMesh
          const takeInstances = Math.min(inst.count, Math.max(1, Math.ceil(perPieceBudget / 4)))
          const instStep = Math.max(1, Math.floor(inst.count / takeInstances))
          const vertTake = Math.max(1, Math.ceil(perPieceBudget / takeInstances))
          const vertStep = Math.max(1, Math.floor(pos.count / vertTake))
          for (let i = 0; i < inst.count; i += instStep) {
            inst.getMatrixAt(i, tmpInstRead)
            tmpInstWorld.multiplyMatrices(piece.mesh.matrixWorld, tmpInstRead)
            for (let k = 0; k < pos.count; k += vertStep) {
              tmpPt.fromBufferAttribute(pos, k).applyMatrix4(tmpInstWorld)
              targetSurfacePts.push(tmpPt.x, tmpPt.y, tmpPt.z)
            }
          }
        } else {
          const vertStep = Math.max(1, Math.floor(pos.count / perPieceBudget))
          const mw = piece.mesh.matrixWorld
          for (let k = 0; k < pos.count; k += vertStep) {
            tmpPt.fromBufferAttribute(pos, k).applyMatrix4(mw)
            targetSurfacePts.push(tmpPt.x, tmpPt.y, tmpPt.z)
          }
        }
        if (targetSurfacePts.length > 6000) break
      }
      const sampleCount = Math.floor(targetSurfacePts.length / 3)
      if (sampleCount > 0) {
        const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
        const camRightX = right.x, camRightY = right.y, camRightZ = right.z
        let lowY = Infinity, highY = -Infinity, leftDot = Infinity, rightDot = -Infinity
        let ndcMinX = Infinity, ndcMaxX = -Infinity, ndcMinY = Infinity, ndcMaxY = -Infinity, nearDepth = Infinity
        let iLowY = 0, iHighY = 0, iLeft = 0, iRight = 0, iNMinX = 0, iNMaxX = 0, iNMinY = 0, iNMaxY = 0, iNear = 0
        for (let i = 0; i < sampleCount; i++) {
          const x = targetSurfacePts[i * 3], y = targetSurfacePts[i * 3 + 1], z = targetSurfacePts[i * 3 + 2]
          if (y < lowY) { lowY = y; iLowY = i }
          if (y > highY) { highY = y; iHighY = i }
          const dot = x * camRightX + y * camRightY + z * camRightZ
          if (dot < leftDot) { leftDot = dot; iLeft = i }
          if (dot > rightDot) { rightDot = dot; iRight = i }
          tmpProject.set(x, y, z).project(camera)
          if (tmpProject.x < ndcMinX) { ndcMinX = tmpProject.x; iNMinX = i }
          if (tmpProject.x > ndcMaxX) { ndcMaxX = tmpProject.x; iNMaxX = i }
          if (tmpProject.y < ndcMinY) { ndcMinY = tmpProject.y; iNMinY = i }
          if (tmpProject.y > ndcMaxY) { ndcMaxY = tmpProject.y; iNMaxY = i }
          const depth = (x - camPos.x) * (lookAt.x - camPos.x) + (y - camPos.y) * (lookAt.y - camPos.y) + (z - camPos.z) * (lookAt.z - camPos.z)
          if (depth < nearDepth) { nearDepth = depth; iNear = i }
        }
        const order: number[] = []
        const addIdx = (i: number): void => { if (!order.includes(i)) order.push(i) }
        for (const i of [iLowY, iHighY, iLeft, iRight, iNMinX, iNMaxX, iNMinY, iNMaxY, iNear]) addIdx(i)
        const spread = Math.max(1, Math.floor(sampleCount / 16))
        for (let i = 0; i < sampleCount && order.length < 28; i += spread) addIdx(i % sampleCount)
        for (let oi = 0; oi < order.length && rays.length < 36; oi++) {
          const i = order[oi]
          const px = targetSurfacePts[i * 3], py = targetSurfacePts[i * 3 + 1], pz = targetSurfacePts[i * 3 + 2]
          const dx = px - camPos.x, dy = py - camPos.y, dz = pz - camPos.z
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)
          if (dist < 0.2) continue
          const nx = dx / dist, ny = dy / dist, nz = dz / dist
          const hitT = intersectPieceList(targetPieces, camPos.x, camPos.y, camPos.z, nx, ny, nz, targetMaxT)
          const focusDist = hitT > 0 ? hitT : dist
          addRay(nx, ny, nz, focusDist)
        }
      }

      // Candidate screening: all scene pieces, excluding target/hidden/transparent/behind-focus/out-of-screen.
      const screened: Piece[] = []
      const matrixWorldInverse = camera.matrixWorldInverse
      for (const piece of pieces) {
        if (!piece.baseVisible) continue
        if (piece.transparentOnly) continue
        if (targetSet.has(piece.mesh)) continue
        if (piece.hideKeys && piece.hideKeys.has(key)) continue
        tmpCameraSpace.set(piece.cx, piece.cy, piece.cz).applyMatrix4(matrixWorldInverse)
        const viewDepth = -tmpCameraSpace.z
        if (viewDepth + piece.radius < 0.05) continue
        if (viewDepth - piece.radius > focusFarDepth + 0.5) continue
        const denomX = Math.max(0.05, viewDepth) * tanX
        const denomY = Math.max(0.05, viewDepth) * tanY
        const ndcX = tmpCameraSpace.x / denomX
        const ndcY = tmpCameraSpace.y / denomY
        let rx: number
        let ry: number
        if (viewDepth > piece.radius * 1.05) {
          const nearest = Math.max(0.05, viewDepth - piece.radius)
          rx = (piece.radius / (nearest * tanX)) * 1.05
          ry = (piece.radius / (nearest * tanY)) * 1.05
        } else {
          rx = 10
          ry = 10
        }
        if (ndcX + rx < rect.minX || ndcX - rx > rect.maxX || ndcY + ry < rect.minY || ndcY - ry > rect.maxY) continue
        screened.push(piece)
      }

      const found: Array<{ piece: Piece; hits: number; maxGap: number }> = []
      let confirmedHits = 0
      const categories: Record<string, number> = {}
      for (const piece of screened) {
        let hits = 0
        let maxGap = 0
        for (const ray of rays) {
          const maxT = ray.focusDist - RAY_EPSILON
          if (maxT <= 0.02) continue
          const t = intersectPiece(piece, ray.ox, ray.oy, ray.oz, ray.dx, ray.dy, ray.dz, maxT)
          if (t > 0 && t < maxT) {
            hits++
            const gap = ray.focusDist - t
            if (gap > maxGap) maxGap = gap
          }
        }
        if (hits > 0) {
          found.push({ piece, hits, maxGap })
          confirmedHits += hits
          categories[piece.category] = (categories[piece.category] ?? 0) + 1
        }
      }
      found.sort((a, b) => b.hits - a.hits)
      if (found.length > 0) {
        occluders[key] = found.map((item) => ({
          mesh: item.piece.mesh,
          hits: item.hits,
          ratio: item.hits / Math.max(1, rays.length),
          maxGap: item.maxGap,
        }))
      }
      stats[key] = {
        key, landmarkIndex: li, detailIndex: di,
        targetMeshes: targetSet.size,
        scenePieces: pieces.length,
        overlapCandidates: screened.length,
        rays: rays.length,
        focusRaysHit: rays.filter((r) => r.focusDist > 0).length,
        occluders: found.length,
        occluderHits: confirmedHits,
        occluderCategories: categories,
        ms: (typeof performance !== "undefined" ? performance.now() : Date.now()) - detailStart,
      }
      void focusNearDepth
    }
  }
  const precomputeMs = (typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt
  return { occluders, stats, scenePieces: pieces.length, precomputeMs }
}

export type DetailOcclusionFader = {
  apply: (key: string | null, blockers: DetailOccluder[] | undefined) => void
  clear: () => void
  dispose: () => void
}

type FadeEntry = {
  mesh: THREE.Mesh
  originals: THREE.Material[]
  clones: THREE.Material[]
  castShadow: boolean
  originalVisible: boolean
}

// Runtime material swap only: fades precomputed blockers for the active detail key, restores exact materials on clear.
// Meshes stay visible so hover/click raycasts keep working; ShaderMaterials get a faint basic clone instead of hiding.
export function createDetailOcclusionFader(fadeOpacity = FADE_OPACITY_DEFAULT): DetailOcclusionFader {
  const entries = new Map<THREE.Mesh, FadeEntry>()
  let activeKey: string | null = null
  let activeBlockers: DetailOccluder[] | undefined
  const clear = (): void => {
    for (const entry of entries.values()) {
      entry.mesh.material = entry.originals.length === 1 ? entry.originals[0] : entry.originals
      entry.mesh.castShadow = entry.castShadow
      entry.mesh.visible = entry.originalVisible
      for (const clone of entry.clones) clone.dispose()
    }
    entries.clear()
    activeKey = null
    activeBlockers = undefined
  }
  const apply = (key: string | null, blockers: DetailOccluder[] | undefined): void => {
    if (key === activeKey && blockers === activeBlockers) return
    clear()
    activeKey = key
    activeBlockers = blockers
    if (!key || !blockers || blockers.length === 0) return
    for (const blocker of blockers) {
      const mesh = blocker.mesh
      if (!mesh || entries.has(mesh)) continue
      const source = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      if (source.length === 0 || source.some((m) => !m)) continue
      const clones: THREE.Material[] = []
      let ok = true
      for (const material of source) {
        if ((material as THREE.ShaderMaterial).isShaderMaterial === true) {
          const basic = new THREE.MeshBasicMaterial({
            color: 0x8fa29b,
            transparent: true,
            opacity: fadeOpacity,
            depthWrite: false,
            side: material.side,
          })
          clones.push(basic)
          continue
        }
        const clone = material.clone() as THREE.Material & { transparent?: boolean; opacity?: number; depthWrite?: boolean; side?: THREE.Side }
        if (clone.transparent === undefined || clone.opacity === undefined) {
          clone.dispose()
          ok = false
          break
        }
        clone.transparent = true
        clone.opacity = Math.min(clone.opacity, fadeOpacity)
        clone.depthWrite = false
        clone.needsUpdate = true
        clones.push(clone)
      }
      if (!ok) {
        for (const clone of clones) clone.dispose()
        continue
      }
      entries.set(mesh, {
        mesh,
        originals: source.slice(),
        clones,
        castShadow: mesh.castShadow,
        originalVisible: mesh.visible,
      })
      mesh.material = clones.length === 1 ? clones[0] : clones
      mesh.castShadow = false
    }
  }
  return { apply, clear, dispose: clear }
}
