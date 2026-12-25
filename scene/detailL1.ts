// Hero Slice 5 (L1 Baan Hollanda): atomic detail additions.
// Integration (scene/landmarks.ts, one line per site):
//   import { buildBaanHollandaDetail } from "./detailL1"
//   in buildBaanHollanda, after `addPart(parts, "vocship", vocShip)` and before `return root`:
//     buildBaanHollandaDetail(root, parts, mats)
// Coordinates are the existing buildBaanHollanda root-local frame (root 132, y, 86, rotY 0.22).
// No root move, no camera change, no rescale of the 14.5 m ship.
import * as THREE from "three"
import type { ArchitectureMaterials } from "./architecture"
import { mergeSubtreeByMaterial } from "./merge"
import { hash2 } from "./noise"
import { getTerrainHeight } from "./riverSDF"
import { addBanyanCanopy, addPalmTree, type LandmarkMaterials } from "./landmarks"

type PartsMap = Record<string, THREE.Object3D[]>

type L1Context = {
  waterY: number
  groundY: (lx: number, lz: number) => number
}

type L1Palette = {
  salmon: THREE.MeshStandardMaterial
  shutterRed: THREE.MeshStandardMaterial
  doorDark: THREE.MeshStandardMaterial
  glassDark: THREE.MeshStandardMaterial
  stoneGrey: THREE.MeshStandardMaterial
  treadGrey: THREE.MeshStandardMaterial
  railBlack: THREE.MeshStandardMaterial
  ironDark: THREE.MeshStandardMaterial
  soilDark: THREE.MeshStandardMaterial
  soilMid: THREE.MeshStandardMaterial
  soilPale: THREE.MeshStandardMaterial
  siltWet: THREE.MeshStandardMaterial
  stringLine: THREE.MeshStandardMaterial
  lawn: THREE.MeshStandardMaterial
  hedge: THREE.MeshStandardMaterial
  frangiFlower: THREE.MeshStandardMaterial
  frangiPink: THREE.MeshStandardMaterial
  bamboo: THREE.MeshStandardMaterial
  pipeTerracotta: THREE.MeshStandardMaterial
  mortarPale: THREE.MeshStandardMaterial
  delftWhite: THREE.MeshStandardMaterial
  delftBlue: THREE.MeshStandardMaterial
  sherdClay: THREE.MeshStandardMaterial
  pipeStem: THREE.MeshStandardMaterial
  coinBronze: THREE.MeshStandardMaterial
  findGlass: THREE.MeshStandardMaterial
  hideTan: THREE.MeshStandardMaterial
  hideDark: THREE.MeshStandardMaterial
  textileRed: THREE.MeshStandardMaterial
  textileBlue: THREE.MeshStandardMaterial
  textileGold: THREE.MeshStandardMaterial
  plaqueBronze: THREE.MeshStandardMaterial
  plaqueFrame: THREE.MeshStandardMaterial
  ochre: THREE.MeshStandardMaterial
  monogramBlack: THREE.MeshStandardMaterial
  sailCloth: THREE.MeshStandardMaterial
  silhouetteDark: THREE.MeshStandardMaterial
  silhouetteSail: THREE.MeshStandardMaterial
  lanternGlow: THREE.MeshStandardMaterial
  ghostBasic: THREE.MeshBasicMaterial
  flagRed: THREE.MeshStandardMaterial
  flagWhite: THREE.MeshStandardMaterial
  flagBlue: THREE.MeshStandardMaterial
}

export const L1_COORDS = {
  house: { cx: 5.6, cz: 4.6, w: 8.6, h: 6.8, d: 11.4, ridgeY: 10.2, roofBaseY: 6.8 },
  stair: { x: 3.4, landingY: 3.45, landingZ: -2.3, bottomZ: -5.3, topZ: -2.3, stepRise: 0.35, stepRun: 0.34, treads: 9 },
  ruins: { cx: 4.2, cz: -7.2, w: 9.2, d: 11.8, h: 0.82 },
  ship: { x: -29.5, y: -2.38, z: 2.5, rotY: -1.70, length: 14.5 },
} as const

function addPart(parts: PartsMap, id: string, ...objects: THREE.Object3D[]): void {
  const list = parts[id] ?? []
  for (const obj of objects) list.push(obj)
  parts[id] = list
}

function makeInstanced(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  matrices: THREE.Matrix4[],
  castShadow = false,
  receiveShadow = false,
): THREE.InstancedMesh {
  const inst = new THREE.InstancedMesh(geo, mat, Math.max(1, matrices.length))
  for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i])
  inst.count = matrices.length
  inst.castShadow = castShadow
  inst.receiveShadow = receiveShadow
  inst.instanceMatrix.needsUpdate = true
  inst.computeBoundingBox()
  inst.computeBoundingSphere()
  return inst
}

type Xform = {
  p: [number, number, number]
  s?: [number, number, number]
  r?: [number, number, number]
}

function xf(spec: Xform): THREE.Matrix4 {
  const o = new THREE.Object3D()
  o.position.set(spec.p[0], spec.p[1], spec.p[2])
  if (spec.r) o.rotation.set(spec.r[0], spec.r[1], spec.r[2])
  if (spec.s) o.scale.set(spec.s[0], spec.s[1], spec.s[2])
  o.updateMatrix()
  return o.matrix.clone()
}

function box(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  m.castShadow = castShadow
  m.receiveShadow = receiveShadow
  return m
}

function cylinderBetween(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  r0: number,
  r1: number,
  mat: THREE.Material,
  radial = 6,
  castShadow = false,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p1, p0)
  const len = dir.length()
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, radial), mat)
  mesh.position.copy(p0).addScaledVector(dir, 0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  mesh.castShadow = castShadow
  return mesh
}

function createContext(root: THREE.Group): L1Context {
  const rx = root.position.x
  const ry = root.position.y
  const rz = root.position.z
  const rot = root.rotation.y
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  return {
    waterY: -ry,
    groundY: (lx: number, lz: number): number => {
      const wx = rx + lx * c + lz * s
      const wz = rz - lx * s + lz * c
      return getTerrainHeight(wx, wz) - ry
    },
  }
}

function createPalette(mats: ArchitectureMaterials): L1Palette {
  const std = (color: number, roughness: number, metalness = 0, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })
  return {
    salmon: std(0xde8163, 0.62),
    shutterRed: std(0x7c2822, 0.6),
    doorDark: std(0x2f3d36, 0.52),
    glassDark: std(0x1c2a33, 0.18, 0.3),
    stoneGrey: std(0x97938c, 0.86),
    treadGrey: std(0x8a8780, 0.88),
    railBlack: std(0x1c1c1e, 0.5, 0.45),
    ironDark: std(0x2b2927, 0.58, 0.5),
    soilDark: std(0x33271c, 0.96),
    soilMid: std(0x57432f, 0.95),
    soilPale: std(0x7d6a4f, 0.94),
    siltWet: std(0x282d24, 0.3, 0.12),
    stringLine: std(0xe8dfc8, 0.85),
    lawn: std(0x54783a, 0.93),
    hedge: std(0x34532b, 0.92),
    frangiFlower: std(0xf4ecd9, 0.75),
    frangiPink: std(0xe7b3a3, 0.78),
    bamboo: std(0xa48f5f, 0.84),
    pipeTerracotta: std(0xb9603a, 0.82),
    mortarPale: std(0xd9cdb8, 0.9),
    delftWhite: std(0xebe6d8, 0.62),
    delftBlue: std(0x2d4f8a, 0.6),
    sherdClay: std(0xb86d47, 0.82),
    pipeStem: std(0xece2cb, 0.72),
    coinBronze: std(0xb08a3a, 0.36, 0.72),
    findGlass: std(0x86b7a0, 0.22, 0.15, { transparent: true, opacity: 0.68 }),
    hideTan: std(0xc9a97c, 0.9),
    hideDark: std(0x9c7c54, 0.9),
    textileRed: std(0x9c3d2a, 0.88),
    textileBlue: std(0x334d6b, 0.88),
    textileGold: std(0xc7a45a, 0.86),
    plaqueBronze: std(0x3b382f, 0.42, 0.7),
    plaqueFrame: std(0x5a5442, 0.45, 0.65),
    ochre: std(0xa9502c, 0.7),
    monogramBlack: std(0x120f0c, 0.9),
    sailCloth: std(0xd6c5a4, 0.9, 0, { side: THREE.DoubleSide }),
    silhouetteDark: std(0x1b1f25, 0.95),
    silhouetteSail: std(0x6a6357, 0.95),
    lanternGlow: std(0xffd28a, 0.4, 0, { emissive: 0xffb45a, emissiveIntensity: 0.45 }),
    ghostBasic: new THREE.MeshBasicMaterial({ color: 0xf4ead0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
    flagRed: std(0xb33a2b, 0.84, 0, { side: THREE.DoubleSide }),
    flagWhite: std(0xf0e7d5, 0.84, 0, { side: THREE.DoubleSide }),
    flagBlue: std(0x27456e, 0.84, 0, { side: THREE.DoubleSide }),
  }
}

function buildMuseum(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials, pal: L1Palette): void {
  const H = L1_COORDS.house
  const x0 = H.cx - H.w * 0.5
  const x1 = H.cx + H.w * 0.5
  const z0 = H.cz - H.d * 0.5
  const z1 = H.cz + H.d * 0.5
  const white = mats.stuccoWarmWhite
  const g = new THREE.Group()
  g.name = "l1MuseumDetail"
  const unit = new THREE.BoxGeometry(1, 1, 1)

  // 1. Horizontal lap siding (salmon/terracotta boards) on all four walls.
  const sidingM: THREE.Matrix4[] = []
  for (let i = 0; i < 18; i++) {
    const yc = 0.59 + i * 0.34
    sidingM.push(xf({ p: [x0 - 0.024, yc, H.cz], s: [0.05, 0.30, H.d] }))
    sidingM.push(xf({ p: [x1 + 0.024, yc, H.cz], s: [0.05, 0.30, H.d] }))
    sidingM.push(xf({ p: [H.cx, yc, z0 - 0.024], s: [H.w, 0.30, 0.05] }))
    sidingM.push(xf({ p: [H.cx, yc, z1 + 0.024], s: [H.w, 0.30, 0.05] }))
  }
  g.add(makeInstanced(unit, pal.salmon, sidingM, false, true))

  // 2. White quoins wrapping all four corners, alternating long/short blocks.
  const quoinM: THREE.Matrix4[] = []
  for (const [cx, sx] of [[x0, -1], [x1, 1]] as Array<[number, number]>) {
    for (const [cz, sz] of [[z0, -1], [z1, 1]] as Array<[number, number]>) {
      for (let c = 0; c < 12; c++) {
        const y = 0.62 + c * 0.5
        if (c % 2 === 0) {
          quoinM.push(xf({ p: [cx - sx * 0.43, y, cz - sz * 0.115], s: [0.86, 0.36, 0.37] }))
        } else {
          quoinM.push(xf({ p: [cx - sx * 0.115, y, cz - sz * 0.43], s: [0.37, 0.36, 0.86] }))
        }
      }
    }
  }
  g.add(makeInstanced(unit, white, quoinM, false, true))

  // 3. Plinth, belt, cornice and dentil blocks.
  g.add(box(H.w + 0.28, 0.42, H.d + 0.28, white, H.cx, 0.22, H.cz))
  g.add(box(H.w + 0.40, 0.34, H.d + 0.40, white, H.cx, 3.45, H.cz))
  g.add(box(H.w + 0.46, 0.28, H.d + 0.46, white, H.cx, 6.62, H.cz))
  const dentilM: THREE.Matrix4[] = []
  for (let i = 0; i < 24; i++) {
    const z = z0 + 0.2 + (i / 23) * (H.d - 0.4)
    dentilM.push(xf({ p: [x0 - 0.26, 6.42, z], s: [0.12, 0.18, 0.18] }))
    dentilM.push(xf({ p: [x1 + 0.26, 6.42, z], s: [0.12, 0.18, 0.18] }))
  }
  for (let i = 0; i < 18; i++) {
    const x = x0 + 0.2 + (i / 17) * (H.w - 0.4)
    dentilM.push(xf({ p: [x, 6.42, z0 - 0.26], s: [0.18, 0.18, 0.12] }))
    dentilM.push(xf({ p: [x, 6.42, z1 + 0.26], s: [0.18, 0.18, 0.12] }))
  }
  g.add(makeInstanced(unit, white, dentilM, false, true))

  // 4. Front window trim: sills, jambs, heads, scrolled pediments, dark red shutters with slats.
  const slatM: THREE.Matrix4[] = []
  const scrollGeo = new THREE.TorusGeometry(0.13, 0.05, 6, 10, Math.PI * 1.35)
  const addFrontWindow = (u: number, y: number): void => {
    g.add(box(0.24, 0.12, 1.44, white, x0 - 0.12, y - 0.80, u))
    g.add(box(0.18, 0.14, 1.38, white, x0 - 0.09, y + 0.80, u))
    for (const sgn of [-1, 1]) {
      g.add(box(0.16, 1.5, 0.12, white, x0 - 0.08, y, u + sgn * 0.62))
      const scroll = new THREE.Mesh(scrollGeo, white)
      scroll.position.set(x0 - 0.10, y + 1.06, u + sgn * 0.52)
      scroll.rotation.y = Math.PI / 2
      g.add(scroll)
      g.add(box(0.07, 1.36, 0.46, pal.shutterRed, x0 - 0.155, y, u + sgn * 0.86))
      for (let k = 0; k < 5; k++) {
        slatM.push(xf({ p: [x0 - 0.195, y - 0.48 + k * 0.24, u + sgn * 0.86], s: [0.03, 0.05, 0.40] }))
      }
    }
    g.add(box(0.16, 0.14, 1.5, white, x0 - 0.08, y + 0.97, u))
    g.add(box(0.18, 0.18, 0.56, white, x0 - 0.09, y + 1.09, u))
  }
  for (const yWin of [1.85, 5.05]) {
    for (const zWin of [0.8, 4.6, 8.4]) {
      if (yWin < 3 && zWin === 4.6) continue
      addFrontWindow(zWin, yWin)
    }
  }

  // 5. Side windows (new openings on both gable walls) with white trim, glass, shutters.
  const addSideWindow = (u: number, y: number, zf: number, sign: number): void => {
    g.add(box(1.14, 1.5, 0.24, white, u, y, zf + sign * 0.02))
    g.add(box(0.88, 1.22, 0.035, pal.glassDark, u, y, zf + sign * 0.145))
    g.add(box(0.05, 1.22, 0.04, white, u, y, zf + sign * 0.165))
    g.add(box(0.88, 0.05, 0.04, white, u, y, zf + sign * 0.165))
    g.add(box(1.44, 0.12, 0.22, white, u, y - 0.80, zf + sign * 0.10))
    g.add(box(1.38, 0.14, 0.18, white, u, y + 0.80, zf + sign * 0.08))
    for (const sgn of [-1, 1]) {
      const scroll = new THREE.Mesh(scrollGeo, white)
      scroll.position.set(u + sgn * 0.52, y + 1.06, zf + sign * 0.10)
      g.add(scroll)
      g.add(box(0.46, 1.36, 0.07, pal.shutterRed, u + sgn * 0.86, y, zf + sign * 0.105))
      for (let k = 0; k < 5; k++) {
        slatM.push(xf({ p: [u + sgn * 0.86, y - 0.48 + k * 0.24, zf + sign * 0.15], s: [0.40, 0.05, 0.03] }))
      }
    }
    g.add(box(1.5, 0.14, 0.16, white, u, y + 0.97, zf + sign * 0.08))
    g.add(box(0.56, 0.18, 0.18, white, u, y + 1.09, zf + sign * 0.09))
  }
  for (const yWin of [1.85, 5.05]) {
    addSideWindow(7.2, yWin, z0, -1)
    addSideWindow(3.4, yWin, z1, 1)
    addSideWindow(7.2, yWin, z1, 1)
  }
  g.add(makeInstanced(unit, pal.doorDark, slatM, false, false))

  // 6. Arched front doorway on the river facade (centre bay, ground floor).
  const zD = 4.6
  for (const sgn of [-1, 1]) {
    g.add(box(0.18, 2.27, 0.28, white, x0 - 0.10, 1.215, zD + sgn * 0.70))
  }
  g.add(box(0.07, 2.27, 1.12, pal.doorDark, x0 - 0.155, 1.215, zD))
  const doorArch = new THREE.Mesh(new THREE.CircleGeometry(0.56, 18, 0, Math.PI), pal.doorDark)
  doorArch.position.set(x0 - 0.195, 2.35, zD)
  doorArch.rotation.y = -Math.PI / 2
  g.add(doorArch)
  const archRing = new THREE.Mesh(new THREE.TorusGeometry(0.63, 0.13, 8, 20, Math.PI), white)
  archRing.position.set(x0 - 0.10, 2.35, zD)
  archRing.rotation.y = Math.PI / 2
  archRing.castShadow = true
  g.add(archRing)
  const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 6, 16, Math.PI), white)
  fanRing.position.set(x0 - 0.225, 2.35, zD)
  fanRing.rotation.y = Math.PI / 2
  g.add(fanRing)
  for (const ang of [-0.65, 0, 0.65]) {
    const spoke = box(0.03, 0.34, 0.045, white, x0 - 0.225, 2.35 + 0.17 * Math.cos(ang), zD + 0.17 * Math.sin(ang))
    spoke.rotation.x = ang
    g.add(spoke)
  }
  g.add(box(0.20, 0.30, 0.24, white, x0 - 0.10, 3.12, zD))
  g.add(box(0.62, 0.12, 1.86, pal.stoneGrey, x0 - 0.32, 0.06, zD))

  // 7. Roof tile rows, courses, ridge cap and chimney (existing roof planes: ridge 5.6,10.2, half-span 4.7, rise 3.4).
  const slopeLen = Math.hypot(4.7, 3.4)
  const nxUnit = 3.4 / slopeLen
  const nyUnit = 4.7 / slopeLen
  const tileGeo = new THREE.CylinderGeometry(0.075, 0.075, 12.2, 6)
  tileGeo.rotateX(Math.PI / 2)
  const tileM: THREE.Matrix4[] = []
  for (const side of [-1, 1]) {
    for (let r = 0; r < 9; r++) {
      const f = (r + 0.5) / 9
      tileM.push(xf({
        p: [H.cx + side * (4.7 * f + nxUnit * 0.055), H.ridgeY - 3.4 * f + nyUnit * 0.055, H.cz],
      }))
    }
    for (const f of [0.18, 0.36, 0.54, 0.72, 0.9]) {
      const course = box(0.1, 0.055, 12.2, mats.roofTileRedMat, H.cx + side * (4.7 * f + nxUnit * 0.075), H.ridgeY - 3.4 * f + nyUnit * 0.075, H.cz, false, true)
      course.rotation.z = -side * Math.atan2(3.4, 4.7)
      g.add(course)
    }
  }
  g.add(makeInstanced(tileGeo, mats.roofTileRedMat, tileM, false, true))
  const ridgeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 12.34, 8), mats.roofTileRedMat)
  ridgeCap.rotation.x = Math.PI / 2
  ridgeCap.position.set(H.cx, H.ridgeY + 0.05, H.cz)
  ridgeCap.castShadow = true
  g.add(ridgeCap)
  for (const rz of [z0 - 0.42, z1 + 0.42]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), mats.roofTileRedMat)
    knob.position.set(H.cx, H.ridgeY + 0.06, rz)
    g.add(knob)
  }

  // Chimney (brick stack with white band, cap and two terracotta pots).
  g.add(box(0.82, 3.0, 0.72, mats.sharedBrickMat, 7.9, 9.7, 2.6))
  g.add(box(0.90, 0.16, 0.80, white, 7.9, 10.5, 2.6))
  g.add(box(0.98, 0.14, 0.88, white, 7.9, 11.27, 2.6))
  for (const px of [7.68, 8.12]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.4, 8), pal.pipeTerracotta)
    pot.position.set(px, 11.54, 2.6)
    pot.castShadow = true
    g.add(pot)
  }

  // 8. Gable ends: salmon gable panel, white bargeboards, oculus and gable hook [INF].
  const gableShape = new THREE.Shape()
  gableShape.moveTo(-4.45, 0.02)
  gableShape.lineTo(0, 3.28)
  gableShape.lineTo(4.45, 0.02)
  gableShape.closePath()
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.07, bevelEnabled: false })
  gableGeo.translate(0, 0, -0.035)
  for (const gz of [-1, 1]) {
    const zG = gz < 0 ? z0 - 0.36 : z1 + 0.36
    const panel = new THREE.Mesh(gableGeo, pal.salmon)
    panel.position.set(H.cx, 6.8, zG)
    panel.castShadow = true
    g.add(panel)
    for (const side of [-1, 1]) {
      const barge = box(5.86, 0.2, 0.09, white, H.cx + side * (2.35 + nxUnit * 0.11), 8.5 + nyUnit * 0.11, zG + gz * 0.06)
      barge.rotation.z = -side * Math.atan2(3.4, 4.7)
      barge.castShadow = true
      g.add(barge)
    }
    const oculus = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), pal.glassDark)
    oculus.position.set(H.cx, 8.95, zG + gz * 0.045)
    oculus.rotation.y = gz < 0 ? Math.PI : 0
    g.add(oculus)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.075, 6, 16), white)
    ring.position.set(H.cx, 8.95, zG + gz * 0.05)
    g.add(ring)
    // gable hook: carved white volute + projecting hoist beam + gold finial [INF]
    g.add(box(0.16, 0.74, 0.11, white, H.cx, 10.56, zG + gz * 0.02))
    const volute = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.07, 6, 14, Math.PI * 1.25), white)
    volute.position.set(H.cx, 11.05, zG + gz * 0.02)
    volute.rotation.z = -0.4
    g.add(volute)
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mats.goldLeafMat)
    finial.position.set(H.cx, 11.42, zG + gz * 0.02)
    g.add(finial)
    g.add(box(0.15, 0.15, 0.92, white, H.cx, 10.42, zG + gz * 0.44))
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mats.goldLeafMat)
    tip.position.set(H.cx, 10.42, zG + gz * 0.92)
    g.add(tip)
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.028, 5, 10), mats.ropeMat)
    loop.position.set(H.cx, 10.24, zG + gz * 0.74)
    loop.rotation.y = Math.PI / 2
    g.add(loop)
  }

  // 9. Side stair: grey tread caps, white stringers, salmon parapet + arch niche, black rail, white French doors.
  const S = L1_COORDS.stair
  for (let s = 0; s < S.treads; s++) {
    g.add(box(1.48, 0.06, 0.5, pal.treadGrey, S.x, 0.46 + s * S.stepRise, S.bottomZ + s * S.stepRun))
  }
  const stairPitch = Math.atan2(3.27, 3.25)
  const risePerZ = 3.27 / 3.25
  const zMidStair = -3.925
  for (const sx of [2.68, 4.12]) {
    const stringer = box(0.16, 0.42, 4.66, white, sx, 1.665, zMidStair)
    stringer.rotation.x = -stairPitch
    stringer.castShadow = true
    g.add(stringer)
  }
  g.add(box(0.24, 0.5, 3.3, white, 4.12, 0.18, -3.85))
  const para = box(0.22, 0.70, 4.62, pal.salmon, 2.52, 2.035, zMidStair)
  para.rotation.x = -stairPitch
  para.castShadow = true
  g.add(para)
  const paraCap = box(0.30, 0.08, 4.66, white, 2.52, 2.425, zMidStair)
  paraCap.rotation.x = -stairPitch
  g.add(paraCap)
  for (const t of [0.04, 0.27, 0.5, 0.73, 0.97]) {
    const z = -5.55 + 3.25 * t
    const yBase = 2.425 + (z - zMidStair) * risePerZ
    g.add(box(0.055, 0.86, 0.055, pal.railBlack, 2.52, yBase + 0.43, z))
  }
  const stairRail = box(0.06, 0.07, 4.62, pal.railBlack, 2.52, 3.245, zMidStair)
  stairRail.rotation.x = -stairPitch
  g.add(stairRail)

  // Landing parapet (salmon) with white coping, arch niche and black rail.
  g.add(box(2.42, 0.04, 2.62, pal.treadGrey, S.x, 3.58, S.landingZ))
  g.add(box(0.22, 0.88, 2.78, pal.salmon, 2.24, 4.0, S.landingZ))
  g.add(box(0.30, 0.08, 2.84, white, 2.24, 4.48, S.landingZ))
  for (const fx of [2.46, 4.34]) {
    g.add(box(0.5, 0.88, 0.22, pal.salmon, fx, 4.0, -3.71))
    g.add(box(0.56, 0.08, 0.30, white, fx, 4.48, -3.71))
  }
  g.add(box(0.03, 0.44, 0.56, pal.doorDark, 2.125, 3.845, S.landingZ))
  const nicheArch = new THREE.Mesh(new THREE.CircleGeometry(0.30, 14, 0, Math.PI), pal.doorDark)
  nicheArch.position.set(2.125, 4.06, S.landingZ)
  nicheArch.rotation.y = -Math.PI / 2
  g.add(nicheArch)
  const nicheRing = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.055, 6, 14, Math.PI), white)
  nicheRing.position.set(2.12, 4.06, S.landingZ)
  nicheRing.rotation.y = Math.PI / 2
  g.add(nicheRing)
  for (const pz of [-3.5, S.landingZ, -1.15]) {
    g.add(box(0.055, 0.84, 0.055, pal.railBlack, 2.24, 4.94, pz))
  }
  g.add(box(0.06, 0.07, 2.44, pal.railBlack, 2.24, 5.34, S.landingZ))

  // White French doors on the landing (over the existing red door placeholder).
  g.add(box(1.42, 0.16, 0.24, white, S.x, 5.78, z0 - 0.12))
  for (const sgn of [-1, 1]) {
    g.add(box(0.14, 2.24, 0.24, white, S.x + sgn * 0.64, 4.64, z0 - 0.12))
    g.add(box(0.58, 2.14, 0.07, white, S.x + sgn * 0.30, 4.64, z0 - 0.155))
    g.add(box(0.38, 0.80, 0.03, pal.glassDark, S.x + sgn * 0.30, 4.16, z0 - 0.20))
    g.add(box(0.38, 0.80, 0.03, pal.glassDark, S.x + sgn * 0.30, 5.06, z0 - 0.20))
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mats.goldLeafMat)
    knob.position.set(S.x + sgn * 0.06, 4.55, z0 - 0.215)
    g.add(knob)
  }

  // 10. Foundation cutaway pit at the south gable side: strata, brick footing, white kerb.
  const pitX = 6.2
  const pitZ = 12.55
  g.add(box(2.0, 0.09, 1.5, pal.soilDark, pitX, 0.045, pitZ))
  g.add(box(1.55, 0.06, 1.05, pal.soilMid, pitX, 0.075, pitZ))
  g.add(box(1.05, 0.05, 0.62, pal.soilPale, pitX, 0.095, pitZ))
  g.add(box(0.62, 0.04, 0.3, pal.siltWet, pitX + 0.1, 0.115, pitZ - 0.1))
  g.add(box(1.5, 0.16, 0.3, mats.sharedBrickMat, pitX, 0.13, pitZ + 0.42))
  g.add(box(0.3, 0.16, 0.78, mats.sharedBrickMat, pitX - 0.6, 0.13, pitZ + 0.06))
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 5; j++) {
      g.add(box(0.38, 0.085, 0.18, mats.sharedBrickMat, pitX - 0.46 + j * 0.42 + i * 0.19, 0.255, pitZ + 0.42 + (i === 1 ? 0.06 : 0)))
    }
  }
  for (const sgn of [-1, 1]) {
    g.add(box(2.34, 0.1, 0.16, white, pitX, 0.05, pitZ + sgn * 0.87))
    g.add(box(0.16, 0.1, 1.72, white, pitX + sgn * 1.12, 0.05, pitZ))
  }

  // Collapse our own static meshes per material before the global protected-part pass (highlight identity is per mesh).
  mergeSubtreeByMaterial(g, null)
  root.add(g)
  addPart(parts, "museum", g)
}

function buildLodgeFoundations(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials, pal: L1Palette): void {
  const R = L1_COORDS.ruins
  const g = new THREE.Group()
  g.name = "l1LodgeFoundations"
  g.position.set(R.cx, 0, R.cz)
  const white = mats.stuccoWarmWhite
  const unit = new THREE.BoxGeometry(1, 1, 1)

  // 1. Trench floor: dark silt with wet seep pools between the footings.
  g.add(box(10.0, 0.06, 12.8, pal.soilDark, 0, 0.035, 0, false, true))
  const poolGeo = new THREE.CircleGeometry(1, 14)
  poolGeo.rotateX(-Math.PI / 2)
  for (const [px, pz, sx, sz] of [
    [-2.9, 2.3, 0.85, 0.55],
    [-0.1, -3.4, 0.72, 0.48],
    [3.1, 2.8, 0.8, 0.58],
    [0.35, 1.9, 0.8, 0.44],
  ] as Array<[number, number, number, number]>) {
    const pool = new THREE.Mesh(poolGeo, pal.siltWet)
    pool.position.set(px, 0.078, pz)
    pool.scale.set(sx, 1, sz)
    pool.receiveShadow = true
    g.add(pool)
  }

  // 2. Earth berm framing the excavation and trench-edge clods.
  g.add(box(11.0, 0.16, 0.5, pal.soilMid, 0, 0.08, -6.6))
  g.add(box(11.0, 0.16, 0.5, pal.soilMid, 0, 0.08, 6.6))
  g.add(box(0.5, 0.16, 13.7, pal.soilMid, -5.35, 0.08, 0))
  g.add(box(0.5, 0.16, 13.7, pal.soilMid, 5.35, 0.08, 0))
  for (let i = 0; i < 10; i++) {
    const clod = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11 + hash2(i, 2.2) * 0.07, 0), i % 2 ? pal.soilMid : pal.soilDark)
    const t = (i / 9 - 0.5) * 12.2
    if (i < 5) clod.position.set((i % 2 ? 1 : -1) * (4.6 + hash2(i, 4.1) * 0.5), 0.18, t)
    else clod.position.set(t, 0.18, (i % 2 ? 1 : -1) * (5.9 + hash2(i, 5.3) * 0.4))
    clod.rotation.set(hash2(i, 1.1), hash2(i, 3.3), hash2(i, 6.2))
    g.add(clod)
  }

  // 3. Excavation string grid above the wall stubs with edge pegs.
  const stringM: THREE.Matrix4[] = []
  const pegM: THREE.Matrix4[] = []
  for (let i = 0; i < 8; i++) {
    const x = -4.2 + i * 1.2
    stringM.push(xf({ p: [x, 0.9, 0], s: [0.022, 0.022, 12.6] }))
    pegM.push(xf({ p: [x, 0.52, -6.32], s: [1, 1, 1] }))
    pegM.push(xf({ p: [x, 0.52, 6.32], s: [1, 1, 1] }))
  }
  for (let i = 0; i < 10; i++) {
    const z = -5.63 + i * 1.25
    stringM.push(xf({ p: [0, 0.9, z], s: [9.9, 0.022, 0.022] }))
    if (i > 0 && i < 9) {
      pegM.push(xf({ p: [-4.92, 0.52, z], s: [1, 1, 1] }))
      pegM.push(xf({ p: [4.92, 0.52, z], s: [1, 1, 1] }))
    }
  }
  g.add(makeInstanced(unit, pal.stringLine, stringM, false, false))
  g.add(makeInstanced(new THREE.CylinderGeometry(0.022, 0.026, 1.04, 5), mats.darkTimberMat, pegM, false, false))

  // 4. Dutch-bond face bricks, mortar beds and ragged cut-down stub courses on the existing walls.
  const walls: Array<{ x: number; z: number; sx: number; sz: number }> = [
    { x: 0, z: -5.9, sx: 9.2, sz: 0.62 },
    { x: 0, z: 5.9, sx: 9.2, sz: 0.62 },
    { x: -4.6, z: 0, sx: 0.62, sz: 11.8 },
    { x: 4.6, z: 0, sx: 0.62, sz: 11.8 },
    { x: -1.472, z: 0, sx: 0.48, sz: 11.8 },
    { x: 1.656, z: 0, sx: 0.48, sz: 11.8 },
    { x: 0, z: 0, sx: 9.2, sz: 0.48 },
  ]
  const bondM: THREE.Matrix4[] = []
  const stubM: THREE.Matrix4[] = []
  walls.forEach((w, wi) => {
    g.add(box(w.sx + 0.02, 0.035, w.sz + 0.02, pal.mortarPale, w.x, R.h + 0.018, w.z, false, true))
    const alongX = w.sx >= w.sz
    const len = alongX ? w.sx : w.sz
    const pos: Array<[number, number]> = []
    for (let i = 0; i < 3; i++) {
      const t = (i - 1) * 0.2
      pos.push(alongX ? [w.x + t * w.sx, w.z] : [w.x, w.z + t * w.sz])
    }
    for (const [bx, bz] of pos) {
      const h1 = hash2(wi + 1.3, bx * 3.1 + bz * 1.7)
      if (h1 < 0.74) stubM.push(xf({ p: [bx, R.h + 0.065, bz], s: [0.30, 0.085, 0.17], r: [0, alongX ? 0 : Math.PI / 2, 0] }))
      const h2 = hash2(wi + 4.1, bx * 2.3 + bz * 3.1)
      if (h2 < 0.42) stubM.push(xf({ p: [bx + (hash2(wi, 1) - 0.5) * 0.16, R.h + 0.15, bz], s: [0.30, 0.085, 0.17], r: [0, alongX ? 0 : Math.PI / 2, (hash2(wi, 7) - 0.5) * 0.06] }))
      const h3 = hash2(wi + 7.7, bx * 1.3 - bz * 2.2)
      if (h3 < 0.16) stubM.push(xf({ p: [bx + (hash2(wi, 2) - 0.5) * 0.2, R.h + 0.235, bz], s: [0.29, 0.085, 0.17], r: [0.05, alongX ? 0 : Math.PI / 2, (hash2(wi, 8) - 0.5) * 0.12] }))
    }
  })
  const faces: Array<{ axis: "x" | "z"; fixed: number; from: number; to: number }> = [
    { axis: "x", fixed: -6.21, from: -4.6, to: 4.6 },
    { axis: "x", fixed: 6.21, from: -4.6, to: 4.6 },
    { axis: "z", fixed: -4.91, from: -5.9, to: 5.9 },
    { axis: "z", fixed: 4.91, from: -5.9, to: 5.9 },
    { axis: "z", fixed: -1.712, from: -5.9, to: 5.9 },
    { axis: "z", fixed: -1.232, from: -5.9, to: 5.9 },
    { axis: "z", fixed: 1.416, from: -5.9, to: 5.9 },
    { axis: "z", fixed: 1.896, from: -5.9, to: 5.9 },
  ]
  faces.forEach((f, fi) => {
    for (let c = 0; c < 3; c++) {
      const y = 0.22 + c * 0.2
      const step = 0.35
      const count = Math.floor((f.to - f.from) / step)
      for (let i = 0; i < count; i++) {
        const u = f.from + (i + (c % 2 ? 0.5 : 0) + 0.25) * step
        const jut = 0.028 + hash2(fi * 3.1 + c, i * 1.7) * 0.012
        if (f.axis === "x") {
          bondM.push(xf({ p: [u, y, f.fixed + Math.sign(f.fixed) * jut], s: [0.30, 0.086, 0.05] }))
        } else {
          bondM.push(xf({ p: [f.fixed + Math.sign(f.fixed) * jut, y, u], s: [0.05, 0.086, 0.30] }))
        }
      }
    }
  })
  // One surviving corner raised to full-height hint plus a lower north-west remnant.
  g.add(box(0.66, 1.45, 0.66, mats.sharedBrickMat, 4.6, 1.52, 5.78))
  g.add(box(0.70, 0.04, 0.70, pal.mortarPale, 4.6, 2.265, 5.78))
  for (let i = 0; i < 5; i++) {
    stubM.push(xf({
      p: [4.33 + (i % 3) * 0.29 + (i > 2 ? 0.14 : 0), 2.36, 5.50 + (i % 2) * 0.31],
      s: [0.30, 0.085, 0.17],
      r: [0, hash2(i, 1.3) * 0.2, (hash2(i, 5.5) - 0.5) * 0.16],
    }))
  }
  g.add(box(0.70, 0.72, 0.70, mats.sharedBrickMat, -4.6, 1.18, -5.9))
  g.add(box(0.74, 0.04, 0.74, pal.mortarPale, -4.6, 1.56, -5.9))
  for (let i = 0; i < 4; i++) {
    stubM.push(xf({ p: [-4.82 + (i % 2) * 0.32, 1.65, -6.1 + (i > 1 ? 0.28 : 0)], s: [0.30, 0.085, 0.17], r: [0, 0.1, (hash2(i, 8.1) - 0.5) * 0.14] }))
  }
  g.add(makeInstanced(unit, mats.sharedBrickMat, bondM, false, true))
  g.add(makeInstanced(unit, mats.sharedBrickMat, stubM, true, true))

  // 5. Terracotta drain-pipe run inside the footings (two runs with missing segments).
  const pipeGeoZ = new THREE.CylinderGeometry(0.105, 0.115, 0.48, 10)
  pipeGeoZ.rotateX(Math.PI / 2)
  const pipeMZ: THREE.Matrix4[] = []
  for (let i = 0; i < 22; i++) {
    if (i === 7 || i === 15) continue
    pipeMZ.push(xf({ p: [0.08, 0.145 + (hash2(i, 1.9) - 0.5) * 0.03, -5.4 + i * 0.5], r: [0, (hash2(i, 3.1) - 0.5) * 0.05, 0] }))
  }
  g.add(makeInstanced(pipeGeoZ, pal.pipeTerracotta, pipeMZ, false, true))
  const pipeGeoX = new THREE.CylinderGeometry(0.105, 0.115, 0.48, 10)
  pipeGeoX.rotateZ(Math.PI / 2)
  const pipeMX: THREE.Matrix4[] = []
  for (let i = 0; i < 5; i++) {
    pipeMX.push(xf({ p: [2.05 + i * 0.48, 0.14, -2.8 + (hash2(i, 6.1) - 0.5) * 0.04] }))
  }
  g.add(makeInstanced(pipeGeoX, pal.pipeTerracotta, pipeMX, false, true))
  for (const [px, pz, ry] of [[-3.1, -1.2, 0.5], [2.6, 4.4, -0.8], [-2.4, 3.8, 1.1], [0.9, 3.2, 0.2]] as Array<[number, number, number]>) {
    const broken = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.44, 10), pal.pipeTerracotta)
    broken.rotation.set(Math.PI / 2 - 0.12, ry, 0.2)
    broken.position.set(px, 0.13, pz)
    g.add(broken)
  }

  // 6. Small finds: Delftware shards, clay pipe stems, VOC coins, glass and ceramic sherds.
  const clusters: Array<[number, number, number]> = [[-3.0, 2.6, 0.85], [3.1, -3.3, 0.8], [0.4, -4.5, 0.65], [-3.2, -4.1, 0.55], [2.9, 4.2, 0.55]]
  const findSpot = (i: number, salt: number): [number, number] => {
    const c = clusters[i % clusters.length]
    const a = hash2(i * 1.7 + salt, 2.3) * Math.PI * 2
    const r = Math.sqrt(hash2(i * 2.9 + salt, 5.1)) * c[2]
    return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]
  }
  const delftWhiteM: THREE.Matrix4[] = []
  const delftBlueM: THREE.Matrix4[] = []
  for (let i = 0; i < 14; i++) {
    const [x, z] = findSpot(i, 1.1)
    const s = 0.7 + hash2(i, 7.1) * 0.8
    delftWhiteM.push(xf({ p: [x, 0.095 + hash2(i, 4.4) * 0.02, z], s: [s, 1, s * (0.7 + hash2(i, 8.8) * 0.4)], r: [0.05, hash2(i, 6.6) * 3.1, 0.04] }))
    if (i % 2 === 0) delftBlueM.push(xf({ p: [x + 0.05, 0.115, z - 0.03], s: [s * 0.55, 1, s * 0.4], r: [0.04, hash2(i, 3.7) * 3.1, 0] }))
  }
  g.add(makeInstanced(new THREE.CylinderGeometry(0.1, 0.085, 0.022, 6), pal.delftWhite, delftWhiteM, false, true))
  g.add(makeInstanced(new THREE.CylinderGeometry(0.1, 0.085, 0.02, 6), pal.delftBlue, delftBlueM, false, true))
  const sherdM: THREE.Matrix4[] = []
  for (let i = 0; i < 10; i++) {
    const [x, z] = findSpot(i + 3, 5.7)
    const s = 0.7 + hash2(i, 2.8) * 0.7
    sherdM.push(xf({ p: [x, 0.09 + hash2(i, 6.1) * 0.02, z], s: [s, 1, s * 0.8], r: [0.06, hash2(i, 4.2) * 3.1, 0] }))
  }
  g.add(makeInstanced(new THREE.CylinderGeometry(0.085, 0.07, 0.024, 5), pal.sherdClay, sherdM, false, true))
  const stemGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.16, 5)
  stemGeo.rotateX(Math.PI / 2)
  const stemM: THREE.Matrix4[] = []
  for (let i = 0; i < 16; i++) {
    const [x, z] = findSpot(i + 7, 9.3)
    stemM.push(xf({ p: [x, 0.092, z], r: [0.02, hash2(i, 3.9) * 3.1, 0] }))
  }
  g.add(makeInstanced(stemGeo, pal.pipeStem, stemM, false, true))
  const glassM: THREE.Matrix4[] = []
  for (let i = 0; i < 9; i++) {
    const [x, z] = findSpot(i + 11, 12.1)
    glassM.push(xf({ p: [x, 0.09, z], s: [0.8 + hash2(i, 1.4) * 0.7, 1, 0.8 + hash2(i, 4.7) * 0.5], r: [0, hash2(i, 8.3) * 3.1, 0] }))
  }
  g.add(makeInstanced(new THREE.BoxGeometry(0.075, 0.012, 0.055), pal.findGlass, glassM, false, true))
  const coinM: THREE.Matrix4[] = [
    xf({ p: [0.48, 0.096, 2.02], r: [0.06, 0.4, 0.05] }),
    xf({ p: [-2.72, 0.096, 2.94], r: [0.04, 1.7, 0.03] }),
  ]
  g.add(makeInstanced(new THREE.CylinderGeometry(0.038, 0.038, 0.008, 10), pal.coinBronze, coinM, false, true))

  // 7. Survey pole (striped leveling staff) and a dumpy level on tripod beside the trench.
  const staff = new THREE.Group()
  staff.position.set(6.3, 0, -6.9)
  for (let i = 0; i < 8; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.04, 0.3, 6), i % 2 === 0 ? white : pal.shutterRed)
    seg.position.y = 0.15 + i * 0.3
    seg.castShadow = true
    staff.add(seg)
  }
  staff.add(box(0.16, 0.05, 0.16, pal.ironDark, 0, 0.025, 0))
  g.add(staff)
  const level = new THREE.Group()
  level.position.set(6.5, 0, 3.5)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4
    level.add(cylinderBetween(new THREE.Vector3(Math.cos(a) * 0.55, 0.02, Math.sin(a) * 0.55), new THREE.Vector3(0, 1.34, 0), 0.028, 0.028, mats.darkTimberMat, 5))
  }
  const body = box(0.34, 0.15, 0.12, white, 0, 1.42, 0)
  level.add(body)
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.3, 8), pal.ironDark)
  scope.rotation.z = Math.PI / 2
  scope.position.set(0, 1.45, 0.08)
  level.add(scope)
  g.add(level)

  // 8. Modern brick monument with bronze plaque (1956 memorial, modern layer) on the yard edge.
  const mon = new THREE.Group()
  mon.name = "l1BrickMonument"
  mon.position.set(6.9, 0, -4.3)
  mon.rotation.y = 0.35
  mon.add(box(1.55, 0.18, 1.05, pal.stoneGrey, 0, 0.09, 0))
  mon.add(box(1.2, 0.2, 0.82, pal.stoneGrey, 0, 0.28, 0))
  mon.add(box(0.86, 1.35, 0.5, mats.sharedBrickMat, 0, 1.055, 0))
  mon.add(box(0.92, 0.1, 0.56, pal.mortarPale, 0, 1.78, 0))
  mon.add(box(0.04, 0.86, 0.62, pal.plaqueFrame, -0.255, 1.28, 0))
  mon.add(box(0.03, 0.70, 0.48, pal.plaqueBronze, -0.285, 1.28, 0))
  for (const [by, bz] of [[1.58, 0.2], [1.58, -0.2], [0.98, 0.2], [0.98, -0.2]] as Array<[number, number]>) {
    const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), mats.goldLeafMat)
    bolt.position.set(-0.305, by, bz)
    mon.add(bolt)
  }
  g.add(mon)

  mergeSubtreeByMaterial(g, null)
  root.add(g)
  addPart(parts, "warehouse", g)
}

function buildGarden(g: THREE.Group, mats: ArchitectureMaterials, pal: L1Palette): void {
  const garden = new THREE.Group()
  garden.name = "l1Garden"
  const white = mats.stuccoWarmWhite
  const unit = new THREE.BoxGeometry(1, 1, 1)

  // Lawn panels (east and south of the museum) and stepping-stone path.
  garden.add(box(4.8, 0.06, 9.6, pal.lawn, 12.4, 0.03, 4.2, false, true))
  garden.add(box(7.0, 0.06, 3.2, pal.lawn, 7.8, 0.03, 13.0, false, true))
  for (let i = 0; i < 8; i++) {
    garden.add(box(0.84, 0.045, 0.54, pal.stoneGrey, 4.15 + i * 0.95, 0.068, 11.1, false, true))
  }

  // Low clipped hedge around the east lawn.
  const hedgeM: THREE.Matrix4[] = []
  const addHedgeRun = (x0: number, z0: number, x1: number, z1: number, count: number): void => {
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0.5
      const h = 0.46 + hash2(i + x0, z0 * 1.3) * 0.12
      hedgeM.push(xf({
        p: [x0 + (x1 - x0) * t, h * 0.5 + 0.06, z0 + (z1 - z0) * t],
        s: [Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0.66 : 0.46, h, Math.abs(z1 - z0) >= Math.abs(x1 - x0) ? 0.66 : 0.46],
        r: [0, (hash2(i, 3.3) - 0.5) * 0.12, 0],
      }))
    }
  }
  addHedgeRun(14.95, -0.55, 14.95, 8.95, 15)
  addHedgeRun(10.25, -0.7, 14.95, -0.7, 8)
  addHedgeRun(10.25, 9.1, 14.95, 9.1, 8)
  garden.add(makeInstanced(unit, pal.hedge, hedgeM, true, true))

  // Flagpole with Dutch tricolor (dynamic cloth group).
  const flagpole = new THREE.Group()
  flagpole.position.set(11.0, 0, 13.0)
  flagpole.add(box(0.44, 0.28, 0.44, white, 0, 0.14, 0))
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 7.4, 8), white)
  pole.position.y = 3.98
  pole.castShadow = true
  flagpole.add(pole)
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mats.goldLeafMat)
  ball.position.y = 7.76
  flagpole.add(ball)
  const flag = new THREE.Group()
  flag.userData.dynamic = true
  const flagW = 1.5
  const stripeGeo = new THREE.PlaneGeometry(flagW, 0.30, 5, 1)
  const sp = stripeGeo.attributes.position
  for (let i = 0; i < sp.count; i++) {
    const w = (sp.getX(i) + flagW * 0.5) / flagW
    sp.setZ(i, Math.sin(w * Math.PI * 1.6) * 0.09 * w)
  }
  stripeGeo.computeVertexNormals()
  for (let s = 0; s < 3; s++) {
    const stripeMat = s === 0 ? pal.flagRed : s === 1 ? pal.flagWhite : pal.flagBlue
    const stripe = new THREE.Mesh(stripeGeo, stripeMat)
    stripe.position.set(-0.04 - flagW * 0.5, 7.40 - s * 0.30, 0)
    stripe.userData.dynamic = true
    stripe.castShadow = false
    flag.add(stripe)
  }
  flagpole.add(flag)
  garden.add(flagpole)

  // Shade tree on the east lawn; frangipani flower sprites stay on its canopy.
  const frangi = new THREE.Group()
  frangi.position.set(14.2, 0, 5.6)
  addBanyanCanopy(garden, 14.2, 0, 5.6, mats as LandmarkMaterials, 0.62, "chamchuri")
  const leafSpots: Array<[number, number, number, number]> = [
    [0, 3.55, 0, 1.0], [0.85, 3.3, 0.25, 0.8], [-0.8, 3.25, -0.35, 0.82],
    [0.2, 3.35, -0.75, 0.72], [-0.3, 3.3, 0.8, 0.74], [0.55, 3.85, -0.35, 0.62], [-0.5, 3.8, 0.35, 0.62],
  ]
  for (const [cx, cy, cz, cr] of leafSpots) {
  }
  const whiteM: THREE.Matrix4[] = []
  const pinkM: THREE.Matrix4[] = []
  for (let i = 0; i < 42; i++) {
    const spot = leafSpots[i % leafSpots.length]
    const a = hash2(i, 2.1) * Math.PI * 2
    const r = 0.55 + hash2(i, 4.3) * 0.35
    const py = spot[1] + 0.35 + hash2(i, 6.2) * 0.35
    const p: [number, number, number] = [spot[0] + Math.cos(a) * r * 0.8, py, spot[2] + Math.sin(a) * r * 0.8]
    if (i % 5 === 0) pinkM.push(xf({ p, s: [1, 1, 1] }))
    else whiteM.push(xf({ p, s: [1, 1, 1] }))
  }
  const flowerGeo = new THREE.SphereGeometry(0.08, 6, 5)
  frangi.add(makeInstanced(flowerGeo, pal.frangiFlower, whiteM, false, false))
  frangi.add(makeInstanced(flowerGeo, pal.frangiPink, pinkM, false, false))
  garden.add(frangi)

  addPalmTree(garden, 8.9, 0, 14.0, mats as LandmarkMaterials, 6.2, "coconut")
  garden.add(box(0.3, 0.3, 0.3, pal.stoneGrey, 14.2, 0.15, 5.6, false, true))
  g.add(garden)
}

function buildGhostEnclosure(g: THREE.Group, pal: L1Palette, ctx: L1Context): void {
  const ghost = new THREE.Group()
  ghost.name = "l1Ghost1634Enclosure"
  ghost.userData.dynamic = true
  const mat = pal.ghostBasic
  const postGeo = new THREE.CylinderGeometry(0.05, 0.065, 1, 5)
  const posts: THREE.Matrix4[] = []
  const runs: Array<{ x0: number; z0: number; x1: number; z1: number }> = [
    { x0: 2.0, z0: -19, x1: 21.2, z1: -19 },
    { x0: 21.2, z0: -19, x1: 21.2, z1: 16 },
    { x0: 2.0, z0: 16, x1: 21.2, z1: 16 },
    { x0: 2.0, z0: -19, x1: 2.0, z1: -13.7 },
    { x0: 2.0, z0: 10.9, x1: 2.0, z1: 16 },
  ]
  const addPost = (lx: number, lz: number): void => {
    const base = Math.min(ctx.groundY(lx, lz), -0.1) - 0.1
    const top = 2.25
    const h = top - base
    posts.push(xf({ p: [lx, base + h * 0.5, lz], s: [1, h, 1] }))
  }
  for (const run of runs) {
    const alongZ = Math.abs(run.z1 - run.z0) > Math.abs(run.x1 - run.x0)
    const len = alongZ ? Math.abs(run.z1 - run.z0) : Math.abs(run.x1 - run.x0)
    const n = Math.max(1, Math.round(len / 1.15))
    for (let i = 0; i <= n; i++) {
      const t = i / n
      addPost(run.x0 + (run.x1 - run.x0) * t, run.z0 + (run.z1 - run.z0) * t)
    }
    const cx = (run.x0 + run.x1) * 0.5
    const cz = (run.z0 + run.z1) * 0.5
    for (const y of [0.8, 1.55]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(alongZ ? 0.055 : len, 0.055, alongZ ? len : 0.055), mat)
      rail.position.set(cx, y, cz)
      rail.renderOrder = 1
      ghost.add(rail)
    }
  }
  const postInst = new THREE.InstancedMesh(postGeo, mat, posts.length)
  for (let i = 0; i < posts.length; i++) postInst.setMatrixAt(i, posts[i])
  postInst.instanceMatrix.needsUpdate = true
  postInst.renderOrder = 1
  ghost.add(postInst)

  // 1634 gate outline on the north side (tall posts, lintel, twin open leaves).
  for (const gx of [8.2, 11.0]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.4, 0.14), mat)
    p.position.set(gx, 1.7, -19)
    p.renderOrder = 1
    ghost.add(p)
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.14, 0.14), mat)
  lintel.position.set(9.6, 3.2, -19)
  lintel.renderOrder = 1
  ghost.add(lintel)
  for (const sgn of [-1, 1]) {
    const hinge = sgn < 0 ? 8.29 : 10.91
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.95, 0.04), mat)
    const ang = sgn * 1.05
    const dirX = -sgn * Math.cos(ang)
    const dirZ = Math.sin(ang) * 1
    leaf.position.set(hinge + dirX * 0.65, 1.15, -19 + Math.abs(dirZ) * 0.65)
    leaf.rotation.y = ang
    leaf.renderOrder = 1
    ghost.add(leaf)
  }
  ghost.traverse((o) => { o.castShadow = false; o.receiveShadow = false })
  g.add(ghost)
}

function buildStockade(g: THREE.Group, mats: ArchitectureMaterials, pal: L1Palette, ctx: L1Context): void {
  const stock = new THREE.Group()
  stock.name = "l1Stockade"
  const gateX0 = 8.4
  const gateX1 = 11.4
  const northZ = -16.8
  const eastX = 19.7
  const poleGeo = new THREE.CylinderGeometry(0.065, 0.085, 1.9, 6)
  const tipGeo = new THREE.ConeGeometry(0.085, 0.34, 6)

  const poleM: THREE.Matrix4[] = []
  const tipM: THREE.Matrix4[] = []
  const addRun = (x0: number, z0: number, x1: number, z1: number, spacing: number): void => {
    const alongZ = Math.abs(z1 - z0) > Math.abs(x1 - x0)
    const len = alongZ ? Math.abs(z1 - z0) : Math.abs(x1 - x0)
    const n = Math.max(1, Math.round(len / spacing))
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const lx = x0 + (x1 - x0) * t
      const lz = z0 + (z1 - z0) * t
      const base = ctx.groundY(lx, lz)
      const h = 1.85 + hash2(Math.round(lx * 10), Math.round(lz * 10)) * 0.5
      poleM.push(xf({ p: [lx, base + h * 0.5, lz], s: [1, h / 1.9, 1], r: [(hash2(lx, lz) - 0.5) * 0.05, 0, (hash2(lz, lx) - 0.5) * 0.05] }))
      tipM.push(xf({ p: [lx, base + h + 0.16, lz] }))
    }
  }
  addRun(4.4, northZ, gateX0 - 0.05, northZ, 0.185)
  addRun(gateX1 + 0.05, northZ, eastX, northZ, 0.185)
  addRun(eastX, northZ, eastX, 9.4, 0.185)
  stock.add(makeInstanced(poleGeo, pal.bamboo, poleM, false, false))
  stock.add(makeInstanced(tipGeo, pal.bamboo, tipM, false, false))

  // Horizontal binding rails along the palisade runs.
  const railSegs: Array<{ x0: number; z0: number; x1: number; z1: number }> = [
    { x0: 4.4, z0: northZ, x1: gateX0 - 0.05, z1: northZ },
    { x0: gateX1 + 0.05, z0: northZ, x1: eastX, z1: northZ },
    { x0: eastX, z0: northZ, x1: eastX, z1: 9.4 },
  ]
  for (const seg of railSegs) {
    const alongZ = Math.abs(seg.z1 - seg.z0) > Math.abs(seg.x1 - seg.x0)
    const len = alongZ ? Math.abs(seg.z1 - seg.z0) : Math.abs(seg.x1 - seg.x0)
    for (const y of [0.95, 1.7]) {
      stock.add(box(alongZ ? 0.07 : len, 0.1, alongZ ? len : 0.07, pal.bamboo, (seg.x0 + seg.x1) * 0.5, y, (seg.z0 + seg.z1) * 0.5, false, false))
    }
  }

  // Gateway: two tall posts, lintel, braces, tile cap and twin leaves standing open inward.
  const gateCx = (gateX0 + gateX1) * 0.5
  for (const gx of [gateX0, gateX1]) {
    stock.add(box(0.24, 3.3, 0.24, mats.darkTimberMat, gx, 1.65, northZ))
  }
  stock.add(box(3.7, 0.24, 0.28, mats.darkTimberMat, gateCx, 3.25, northZ))
  for (const sgn of [-1, 1]) {
    const brace = box(0.12, 1.05, 0.12, mats.darkTimberMat, gateCx + sgn * 1.32, 2.72, northZ + 0.12)
    brace.rotation.z = sgn * 0.72
    stock.add(brace)
    const capSide = box(4.0, 0.07, 0.66, mats.roofTileRedMat, gateCx, 3.66, northZ + sgn * 0.28)
    capSide.rotation.x = sgn * 0.55
    stock.add(capSide)
  }
  const capRidge = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.05, 6), mats.roofTileRedMat)
  capRidge.rotation.z = Math.PI / 2
  capRidge.position.set(gateCx, 3.84, northZ)
  stock.add(capRidge)

  const addLeaf = (hx: number, dir: number, angle: number): void => {
    const leaf = new THREE.Group()
    leaf.position.set(hx, 0, northZ + 0.06)
    leaf.rotation.y = angle
    for (let k = 0; k < 5; k++) {
      const px = dir * (0.18 + k * 0.275)
      const plank = box(0.26, 2.55, 0.07, mats.darkTimberMat, px, 1.3, 0)
      leaf.add(plank)
    }
    for (const by of [0.62, 1.95]) {
      leaf.add(box(1.36, 0.13, 0.1, mats.teakMat, dir * 0.7, by, 0.06))
    }
    leaf.add(box(1.32, 0.07, 0.03, pal.ironDark, dir * 0.7, 1.3, 0.1))
    leaf.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true })
    stock.add(leaf)
  }
  addLeaf(gateX0 + 0.12, 1, -1.92)
  addLeaf(gateX1 - 0.12, -1, 1.92)

  g.add(stock)
}

function buildRiverLanding(g: THREE.Group, mats: ArchitectureMaterials, pal: L1Palette): void {
  const landing = new THREE.Group()
  landing.name = "l1RiverLanding"
  const zc = 4.6
  landing.add(box(1.75, 0.14, 2.3, mats.teakMat, 0.48, -0.07, zc))
  for (const [px, pz] of [[0.05, 3.6], [0.05, 5.6], [1.15, 3.6], [1.15, 5.6]] as Array<[number, number]>) {
    const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 4.0, 8), mats.darkTimberMat)
    pile.position.set(px, -2.0, pz)
    pile.castShadow = true
    landing.add(pile)
  }
  for (let i = 0; i < 6; i++) {
    landing.add(box(0.42, 0.13, 2.0, mats.teakMat, -0.62 - i * 0.36, -0.19 - i * 0.36, zc))
  }
  for (const pz of [3.55, 5.65]) {
    landing.add(box(0.09, 1.0, 0.09, mats.darkTimberMat, -0.32, 0.5, pz))
    landing.add(box(0.09, 1.0, 0.09, mats.darkTimberMat, 1.15, 0.5, pz))
    landing.add(cylinderBetween(new THREE.Vector3(-0.32, 0.96, pz), new THREE.Vector3(0.42, 0.84, pz), 0.018, 0.018, mats.ropeMat, 5))
    landing.add(cylinderBetween(new THREE.Vector3(0.42, 0.84, pz), new THREE.Vector3(1.15, 0.96, pz), 0.018, 0.018, mats.ropeMat, 5))
  }
  for (const pz of [3.55, 5.65]) {
    const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 7), mats.darkTimberMat)
    pile.position.set(-2.35, -2.15, pz)
    landing.add(pile)
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), pal.stoneGrey)
    cap.position.set(-2.35, -0.38, pz)
    landing.add(cap)
  }
  g.add(landing)
}

function buildCargoYard(g: THREE.Group, mats: ArchitectureMaterials, pal: L1Palette): void {
  const cargo = new THREE.Group()
  cargo.name = "l1CargoYard"

  // Hide bales (rolled deerskins), stacked and loose.
  const hideGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.9, 8)
  hideGeo.rotateX(Math.PI / 2)
  const hideM: THREE.Matrix4[] = [
    xf({ p: [11.15, 0.17, -5.2] }), xf({ p: [11.47, 0.17, -5.2] }), xf({ p: [11.31, 0.47, -5.2] }),
    xf({ p: [12.85, 0.17, -6.1] }), xf({ p: [13.17, 0.17, -6.1] }), xf({ p: [13.01, 0.47, -6.1] }),
  ]
  cargo.add(makeInstanced(hideGeo, pal.hideTan, hideM, true, true))
  for (const [hx, hz, ry] of [[10.55, -5.9, 0.5], [13.5, -5.3, -0.4]] as Array<[number, number, number]>) {
    const loose = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.86, 8), pal.hideDark)
    loose.rotation.set(Math.PI / 2, 0, ry)
    loose.position.set(hx, 0.15, hz)
    loose.castShadow = true
    cargo.add(loose)
  }

  // Sappanwood log bundle with rope ties.
  const logGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.9, 7)
  logGeo.rotateZ(Math.PI / 2)
  const logM: THREE.Matrix4[] = [
    xf({ p: [12.4, 0.12, -7.35], r: [0, 0.04, 0] }),
    xf({ p: [12.4, 0.12, -7.12] }),
    xf({ p: [12.4, 0.12, -6.89], r: [0, -0.03, 0] }),
    xf({ p: [12.38, 0.31, -7.24], r: [0, 0.02, 0] }),
    xf({ p: [12.42, 0.31, -7.0] }),
  ]
  cargo.add(makeInstanced(logGeo, mats.darkTimberMat, logM, true, true))
  const logTieGeo = new THREE.TorusGeometry(0.36, 0.035, 5, 12)
  for (const tx of [11.82, 12.96]) {
    const tie = new THREE.Mesh(logTieGeo, mats.ropeMat)
    tie.rotation.y = Math.PI / 2
    tie.position.set(tx, 0.2, -7.12)
    cargo.add(tie)
  }

  // Barrels with iron hoops.
  const barrelPts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.5), new THREE.Vector2(0.23, -0.5), new THREE.Vector2(0.295, -0.28),
    new THREE.Vector2(0.315, 0), new THREE.Vector2(0.295, 0.28), new THREE.Vector2(0.23, 0.5),
    new THREE.Vector2(0.001, 0.5),
  ]
  const barrelGeo = new THREE.LatheGeometry(barrelPts, 10)
  const barrelM: THREE.Matrix4[] = [
    xf({ p: [10.9, 0.5, -3.6] }), xf({ p: [11.55, 0.5, -3.35], r: [0, 0.5, 0] }),
    xf({ p: [11.2, 0.5, -2.95], r: [0, 1.1, 0] }), xf({ p: [10.45, 0.5, -2.95], r: [0, 0.3, 0] }),
    xf({ p: [12.15, 0.33, -3.75], r: [0, 0.4, Math.PI / 2] }),
  ]
  cargo.add(makeInstanced(barrelGeo, mats.teakMat, barrelM, true, true))
  const hoopGeo = new THREE.TorusGeometry(0.31, 0.022, 5, 12)
  const hoopM: THREE.Matrix4[] = []
  for (let i = 0; i < 4; i++) {
    const b = barrelM[i].elements
    const bx = b[12], by = b[13], bz = b[14]
    for (const dy of [-0.3, 0, 0.3]) hoopM.push(xf({ p: [bx, by + dy, bz], r: [Math.PI / 2, 0, 0] }))
  }
  for (const dx of [-0.28, 0.28]) hoopM.push(xf({ p: [12.15 + dx * 0.92, 0.33 + dx * 0.39, -3.75], r: [0, Math.PI / 2, 0.4] }))
  cargo.add(makeInstanced(hoopGeo, pal.ironDark, hoopM, false, false))

  // Textile bales.
  const baleGeo = new THREE.BoxGeometry(0.62, 0.26, 0.44)
  const baleSpots: Array<[number, number, number, number, THREE.Material]> = [
    [12.95, 0.13, -5.0, 0.08, pal.textileRed],
    [12.95, 0.13, -4.52, -0.05, pal.textileBlue],
    [12.96, 0.39, -4.76, 0.12, pal.textileGold],
    [13.65, 0.13, -4.9, 0.4, pal.textileBlue],
    [13.66, 0.39, -4.86, -0.2, pal.textileRed],
  ]
  for (const [bx, by, bz, ry, mat] of baleSpots) {
    const bale = new THREE.Mesh(baleGeo, mat)
    bale.position.set(bx, by, bz)
    bale.rotation.y = ry
    bale.castShadow = true
    cargo.add(bale)
  }

  // Crates and rope coils.
  for (const [cx, cy, cz, cs, ry] of [
    [10.7, 0.36, -6.4, 0.72, 0.12],
    [11.45, 0.32, -6.3, 0.64, -0.18],
    [11.05, 0.98, -6.36, 0.56, 0.3],
  ] as Array<[number, number, number, number, number]>) {
    const crate = box(cs, cs, cs, mats.teakMat, cx, cy, cz)
    crate.rotation.y = ry
    cargo.add(crate)
  }
  const coilGeo = new THREE.TorusGeometry(0.26, 0.05, 5, 12)
  coilGeo.rotateX(Math.PI / 2)
  const coilM: THREE.Matrix4[] = [
    xf({ p: [11.75, 0.055, -4.35] }), xf({ p: [11.77, 0.115, -4.33], r: [0, 0.3, 0] }), xf({ p: [11.74, 0.175, -4.36], r: [0, 0.6, 0] }),
  ]
  cargo.add(makeInstanced(coilGeo, mats.ropeMat, coilM, true, true))

  g.add(cargo)
}

function buildLowWarehouseRange(g: THREE.Group, mats: ArchitectureMaterials, pal: L1Palette): void {
  const range = new THREE.Group()
  range.name = "l1LowWarehouseRange"
  range.position.set(17.3, 0, -10.2)
  const white = mats.stuccoWarmWhite

  range.add(box(3.8, 0.55, 11.4, mats.sharedBrickMat, 0, 0.275, 0))
  const postGeo = new THREE.BoxGeometry(0.16, 2.55, 0.16)
  const postM: THREE.Matrix4[] = []
  for (const z of [-5.0, -2.5, 0, 2.5, 5.0]) {
    postM.push(xf({ p: [-1.65, 1.825, z] }))
    postM.push(xf({ p: [1.65, 1.825, z] }))
  }
  range.add(makeInstanced(postGeo, mats.teakMat, postM, true, true))
  range.add(box(0.09, 1.35, 10.9, mats.teakMat, 1.75, 1.225, 0))
  for (const sz of [-5.55, 5.55]) {
    range.add(box(3.4, 1.35, 0.09, mats.teakMat, 0, 1.225, sz))
  }
  for (const z of [-5.45, 0, 5.45]) {
    range.add(box(3.52, 0.14, 0.16, mats.darkTimberMat, 0, 3.02, z))
  }
  const roofShape = new THREE.Shape()
  roofShape.moveTo(-2.1, 0)
  roofShape.lineTo(0, 1.45)
  roofShape.lineTo(2.1, 0)
  roofShape.closePath()
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 11.9, bevelEnabled: false })
  roofGeo.translate(0, 0, -5.95)
  const roof = new THREE.Mesh(roofGeo, mats.roofTileRedMat)
  roof.position.set(0, 3.1, 0)
  roof.castShadow = true
  range.add(roof)
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 12.0, 6), mats.roofTileRedMat)
  ridge.rotation.x = Math.PI / 2
  ridge.position.set(0, 4.59, 0)
  range.add(ridge)
  const slopeLen = Math.hypot(2.1, 1.45)
  const nx = 1.45 / slopeLen
  const ny = 2.1 / slopeLen
  const tileGeo = new THREE.CylinderGeometry(0.06, 0.06, 11.85, 6)
  tileGeo.rotateX(Math.PI / 2)
  const tileM: THREE.Matrix4[] = []
  for (const side of [-1, 1]) {
    for (const f of [0.55, 1.15, 1.75]) {
      tileM.push(xf({ p: [side * 2.1 * (f / slopeLen) + side * nx * 0.045, 3.1 + 1.45 - 1.45 * (f / slopeLen) + ny * 0.045, 0] }))
    }
  }
  range.add(makeInstanced(tileGeo, mats.roofTileRedMat, tileM, false, true))
  range.add(box(0.06, 0.2, 11.5, white, -1.67, 3.02, 0, false, true))

  // Stored cargo in the open bays.
  const barrelPts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.5), new THREE.Vector2(0.23, -0.5), new THREE.Vector2(0.295, -0.28),
    new THREE.Vector2(0.315, 0), new THREE.Vector2(0.295, 0.28), new THREE.Vector2(0.23, 0.5),
    new THREE.Vector2(0.001, 0.5),
  ]
  const barrelGeo = new THREE.LatheGeometry(barrelPts, 10)
  range.add(makeInstanced(barrelGeo, mats.teakMat, [
    xf({ p: [-0.95, 1.05, -3.0] }), xf({ p: [-0.95, 1.05, 0.2] }), xf({ p: [-0.95, 1.05, 2.9] }),
  ], true, true))
  for (const [cx, cz] of [[-1.0, -4.4], [-1.05, 1.3], [-0.95, 4.3]] as Array<[number, number]>) {
    range.add(box(0.62, 0.62, 0.62, mats.teakMat, cx, 0.86, cz))
  }
  for (const [hx, hz] of [[-0.85, -1.5], [-1.0, 3.6]] as Array<[number, number]>) {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.9, 8), pal.hideTan)
    roll.rotation.x = Math.PI / 2
    roll.position.set(hx, 0.72, hz)
    roll.castShadow = true
    range.add(roll)
  }
  g.add(range)
}

function buildEvacState(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials, pal: L1Palette, ctx: L1Context): void {
  const evac = new THREE.Group()
  evac.name = "l1EvacState"
  evac.userData.detailState = "L1-3"
  evac.userData.dynamic = true
  evac.visible = false

  // 1. Half-loaded cargo on the river landing.
  const deckY = 0
  const crate = box(0.8, 0.42, 0.6, mats.teakMat, 0.45, deckY + 0.21, 3.98)
  evac.add(crate)
  const lid = box(0.8, 0.05, 0.62, mats.teakMat, 0.48, deckY + 0.66, 4.28)
  lid.rotation.x = -0.9
  evac.add(lid)
  const bale1 = box(0.56, 0.24, 0.42, pal.textileGold, 0.42, deckY + 0.12, 4.5)
  bale1.rotation.y = 0.2
  evac.add(bale1)
  const bale2 = box(0.56, 0.24, 0.42, pal.textileRed, 0.48, deckY + 0.37, 4.46)
  bale2.rotation.y = -0.15
  evac.add(bale2)
  const barrelPts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.5), new THREE.Vector2(0.23, -0.5), new THREE.Vector2(0.295, -0.28),
    new THREE.Vector2(0.315, 0), new THREE.Vector2(0.295, 0.28), new THREE.Vector2(0.23, 0.5),
    new THREE.Vector2(0.001, 0.5),
  ]
  const barrel = new THREE.Mesh(new THREE.LatheGeometry(barrelPts, 10), mats.teakMat)
  barrel.position.set(0.55, deckY + 0.5, 5.15)
  barrel.castShadow = true
  evac.add(barrel)
  const hide = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.86, 8), pal.hideDark)
  hide.rotation.set(Math.PI / 2, 0, 0.3)
  hide.position.set(0.35, deckY + 0.15, 5.5)
  evac.add(hide)

  // 2. Timber cart loaded with crates passing through the open stockade gateway.
  const cart = new THREE.Group()
  cart.position.set(9.9, 0, -16.55)
  cart.rotation.y = -Math.PI / 2 + 0.1
  cart.add(box(1.5, 0.12, 0.86, mats.teakMat, 0, 0.72, 0))
  cart.add(box(1.5, 0.28, 0.06, mats.darkTimberMat, 0, 0.92, 0.42))
  cart.add(box(1.5, 0.28, 0.06, mats.darkTimberMat, 0, 0.92, -0.42))
  const cartWheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.1, 12)
  cartWheelGeo.rotateX(Math.PI / 2)
  for (const wz of [-0.5, 0.5]) {
    const wheel = new THREE.Mesh(cartWheelGeo, mats.darkTimberMat)
    wheel.position.set(0.05, 0.42, wz)
    wheel.castShadow = true
    cart.add(wheel)
  }
  for (const sz of [-0.32, 0.32]) {
    const shaft = box(1.15, 0.07, 0.07, mats.darkTimberMat, 1.18, 0.6, sz)
    shaft.rotation.z = -0.16
    cart.add(shaft)
  }
  cart.add(box(0.56, 0.5, 0.5, mats.teakMat, 0.42, 1.03, 0.16))
  cart.add(box(0.56, 0.44, 0.48, mats.teakMat, -0.18, 1.0, -0.1))
  const loadRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.8, 8), pal.hideTan)
  loadRoll.rotation.x = Math.PI / 2
  loadRoll.position.set(-0.1, 1.35, 0.02)
  cart.add(loadRoll)
  evac.add(cart)
  const dropped = box(0.62, 0.56, 0.58, mats.teakMat, 10.75, 0.28, -15.2)
  dropped.rotation.y = 0.4
  evac.add(dropped)
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 5, 12), mats.ropeMat)
  coil.rotation.x = Math.PI / 2
  coil.position.set(10.0, 0.055, -15.3)
  evac.add(coil)

  // 3. Offshore outbound ship silhouette (beyond the moored retourschip, in open channel).
  const sil = new THREE.Group()
  sil.position.set(-28, ctx.waterY, -15)
  sil.rotation.y = 0.16
  sil.add(box(2.2, 1.3, 7.6, pal.silhouetteDark, 0, 0.25, 0, false, false))
  sil.add(box(1.8, 1.5, 1.2, pal.silhouetteDark, 0, 0.7, 3.4, false, false))
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.0, 4), pal.silhouetteDark)
  bow.rotation.set(-Math.PI / 2, 0, Math.PI / 4)
  bow.position.set(0, 0.25, -4.7)
  sil.add(bow)
  for (const [mz, mh] of [[-1.8, 6.2], [0.4, 5.2], [2.6, 4.0]] as Array<[number, number]>) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, mh, 6), pal.silhouetteDark)
    mast.position.set(0, 0.9 + mh * 0.5, mz)
    sil.add(mast)
    for (const [yy, ww] of [[mh * 0.62, 3.2], [mh * 0.4, 2.5]] as Array<[number, number]>) {
      const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, ww, 5), pal.silhouetteDark)
      yard.rotation.z = Math.PI / 2
      yard.position.set(0, 0.9 + yy, mz)
      sil.add(yard)
      const furled = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, ww * 0.82, 6), pal.silhouetteSail)
      furled.rotation.z = Math.PI / 2
      furled.position.set(0, 0.9 + yy - 0.16, mz + 0.06)
      sil.add(furled)
    }
  }
  const silFlag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.52), pal.flagRed)
  silFlag.position.set(0.45, 6.85, -1.8)
  sil.add(silFlag)
  sil.traverse((o) => { o.castShadow = false; o.receiveShadow = false })
  evac.add(sil)

  evac.traverse((o) => {
    o.userData.detailState = "L1-3"
    o.userData.dynamic = true
  })
  root.add(evac)
  addPart(parts, "compound", evac)
}

function buildCompound(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials, pal: L1Palette, ctx: L1Context): void {
  const g = new THREE.Group()
  g.name = "l1CompoundDetail"
  buildRiverLanding(g, mats, pal)
  buildGarden(g, mats, pal)
  buildGhostEnclosure(g, pal, ctx)
  buildStockade(g, mats, pal, ctx)
  buildCargoYard(g, mats, pal)
  buildLowWarehouseRange(g, mats, pal)
  root.add(g)
  addPart(parts, "compound", g)
  buildEvacState(root, parts, mats, pal, ctx)
}

function makeVocMonogram(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group()
  const barGeo = new THREE.BoxGeometry(0.18, 1.5, 0.06)
  for (const [sx, rz] of [[-0.24, 0.32], [0.24, -0.32]] as Array<[number, number]>) {
    const bar = new THREE.Mesh(barGeo, mat)
    bar.position.set(-1.55 + sx, 0.04, 0)
    bar.rotation.z = rz
    g.add(bar)
  }
  const o = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.15, 8, 20), mat)
  o.position.set(0, 0.05, 0)
  g.add(o)
  const c = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.15, 8, 16, Math.PI * 1.45), mat)
  c.position.set(1.55, 0.05, 0)
  c.rotation.z = Math.PI * 0.275
  g.add(c)
  return g
}

function buildVocShipDetail(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials, pal: L1Palette): void {
  const S = L1_COORDS.ship
  const L = S.length
  const hullW = L * 0.27
  const halfB = hullW * 0.5 + 0.32
  const teak = mats.teakMat
  const dark = mats.darkTimberMat
  const gold = mats.goldLeafMat
  const rope = mats.ropeMat
  const g = new THREE.Group()
  g.name = "l1VocShipDetail"
  g.position.set(S.x, S.y, S.z)
  g.rotation.y = S.rotY
  g.userData.dynamic = true
  const unit = new THREE.BoxGeometry(1, 1, 1)

  // 1. Red-ochre wales and gold fillets along both sides and across the stern.
  for (const side of [-1, 1]) {
    g.add(box(11.8, 0.26, 0.07, pal.ochre, 0, 0.92, side * (halfB + 0.025), false, false))
    g.add(box(11.8, 0.055, 0.05, gold, 0, 1.12, side * (halfB + 0.025), false, false))
    g.add(box(4.7, 0.20, 0.06, pal.ochre, -4.3, 1.72, side * (halfB + 0.02), false, false))
    g.add(box(4.7, 0.05, 0.045, gold, -4.3, 1.86, side * (halfB + 0.02), false, false))
  }
  g.add(box(0.07, 0.30, 2.8, pal.ochre, -7.39, 1.75, 0, false, false))

  // 2. Stern gallery, quarter galleries, high poop cabin and roof rail.
  g.add(box(0.09, 1.25, 2.76, dark, -7.40, 2.85, 0))
  g.add(box(0.07, 0.11, 2.92, gold, -7.45, 3.50, 0))
  g.add(box(0.07, 0.09, 2.92, gold, -7.45, 2.20, 0))
  for (const pz of [-1.2, -0.4, 0.4, 1.2]) {
    g.add(box(0.07, 1.22, 0.10, gold, -7.45, 2.85, pz))
  }
  for (const wz of [-0.8, 0, 0.8]) {
    g.add(box(0.06, 0.62, 0.50, gold, -7.46, 2.85, wz))
    g.add(box(0.05, 0.46, 0.34, pal.glassDark, -7.49, 2.85, wz))
  }
  for (const side of [-1, 1]) {
    g.add(box(0.78, 0.62, 0.24, dark, -6.35, 3.15, side * (halfB + 0.11)))
    g.add(box(0.82, 0.07, 0.26, gold, -6.35, 3.47, side * (halfB + 0.11)))
    g.add(box(0.82, 0.07, 0.26, gold, -6.35, 2.83, side * (halfB + 0.11)))
    g.add(box(0.07, 0.58, 0.26, gold, -6.72, 3.15, side * (halfB + 0.11)))
    g.add(box(0.07, 0.58, 0.26, gold, -5.98, 3.15, side * (halfB + 0.11)))
    g.add(box(0.42, 0.32, 0.05, pal.glassDark, -6.35, 3.15, side * (halfB + 0.24)))
  }
  g.add(box(2.5, 0.74, 3.1, teak, -5.75, 4.08, 0))
  for (const side of [-1, 1]) {
    g.add(box(2.52, 0.16, 0.06, pal.ochre, -5.75, 4.08, side * 1.58))
    g.add(box(2.56, 0.07, 0.07, gold, -5.75, 4.44, side * 1.58))
  }
  g.add(box(0.07, 0.07, 3.16, gold, -7.03, 4.44, 0))
  const sideWinFrames: THREE.Matrix4[] = []
  const sideWinGlass: THREE.Matrix4[] = []
  for (const side of [-1, 1]) {
    for (const wx of [-6.55, -6.05, -5.55, -5.05]) {
      sideWinFrames.push(xf({ p: [wx, 4.1, side * 1.58], s: [0.34, 0.44, 0.055] }))
      sideWinGlass.push(xf({ p: [wx, 4.1, side * 1.61], s: [0.24, 0.32, 0.045] }))
    }
  }
  g.add(makeInstanced(unit, gold, sideWinFrames, false, false))
  g.add(makeInstanced(unit, pal.glassDark, sideWinGlass, false, false))
  g.add(box(2.78, 0.10, 3.38, dark, -5.75, 4.50, 0))
  for (const side of [-1, 1]) {
    g.add(box(2.82, 0.055, 0.07, gold, -5.75, 4.55, side * 1.70))
  }
  for (const rx of [-7.14, -4.36]) {
    g.add(box(0.07, 0.055, 3.42, gold, rx, 4.55, 0))
  }
  const railPosts: THREE.Matrix4[] = []
  for (let i = 0; i < 7; i++) {
    const px = -7.0 + i * (2.42 / 6)
    for (const side of [-1, 1]) railPosts.push(xf({ p: [px, 4.67, side * 1.62], s: [0.045, 0.28, 0.045] }))
  }
  for (const rx of [-7.02, -4.46]) {
    for (const pz of [-1.42, -0.72, 0, 0.72, 1.42]) railPosts.push(xf({ p: [rx, 4.67, pz], s: [0.045, 0.28, 0.045] }))
  }
  g.add(makeInstanced(unit, gold, railPosts, false, false))
  for (const side of [-1, 1]) {
    g.add(box(2.7, 0.05, 0.06, gold, -5.75, 4.82, side * 1.62, false, false))
  }
  for (const rz of [-1.09, 1.09]) {
    g.add(box(0.06, 0.05, 1.16, gold, -7.02, 4.82, rz, false, false))
  }

  // Stern lantern on a carved bracket behind the staff.
  g.add(box(0.62, 0.08, 0.08, dark, -7.32, 4.98, 0))
  g.add(box(0.08, 0.36, 0.08, dark, -7.56, 5.14, 0))
  const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.34, 8), pal.lanternGlow)
  lanternBody.position.set(-7.58, 5.42, 0)
  g.add(lanternBody)
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.2, 8), dark)
  lanternCap.position.set(-7.58, 5.69, 0)
  g.add(lanternCap)
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.05, 8), gold)
  lanternBase.position.set(-7.58, 5.23, 0)
  g.add(lanternBase)
  const lanternFinial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), gold)
  lanternFinial.position.set(-7.58, 5.82, 0)
  g.add(lanternFinial)

  // 3. Gun-port lids (alternating open/closed) and stern chasers.
  const lidM: THREE.Matrix4[] = []
  const portPerSide = 6
  const portSpan = L * 0.54
  for (const side of [-1, 1]) {
    for (let i = 0; i < portPerSide; i++) {
      const x = -L * 0.2 + ((i + 0.5) / portPerSide) * portSpan
      if (i % 2 === 0) {
        lidM.push(xf({ p: [x, 1.386, side * 2.493], s: [0.62, 0.46, 0.045], r: [-side * 1.0, 0, 0] }))
      } else {
        lidM.push(xf({ p: [x, 1.475, side * 2.527], s: [0.62, 0.46, 0.045], r: [-side * 1.42, 0, 0] }))
      }
    }
  }
  g.add(makeInstanced(unit, pal.ochre, lidM, false, false))
  for (const cz of [-0.62, 0.62]) {
    const chaser = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.10, 0.9, 10), mats.bronzeCannonMat)
    chaser.rotation.z = Math.PI / 2
    chaser.position.set(-7.72, 1.95, cz)
    g.add(chaser)
  }

  // 4. Extra shrouds, chainplates, ratlines, stays and the mizzen mast with lateen yard.
  const mainTop = new THREE.Vector3(0.4, 10.83, 0)
  const foreTop = new THREE.Vector3(L * 0.29, 8.08, 0)
  const chainMats: THREE.Matrix4[] = []
  for (const [top, mx] of [[mainTop, 0.4], [foreTop, L * 0.29]] as Array<[THREE.Vector3, number]>) {
    for (const side of [-1, 1]) {
      for (const dx of [-0.75, 0.75]) {
        g.add(cylinderBetween(top, new THREE.Vector3(mx + dx, 1.72, side * 2.28), 0.018, 0.018, rope, 4))
        chainMats.push(xf({ p: [mx + dx, 1.78, side * 2.28], s: [0.11, 0.11, 0.1] }))
      }
    }
  }
  g.add(makeInstanced(new THREE.SphereGeometry(0.5, 6, 5), dark, chainMats, false, false))
  const rungM: THREE.Matrix4[] = []
  for (const [top, mx, y0] of [
    [mainTop, 0.4, 10.83],
    [foreTop, L * 0.29, 8.08],
  ] as Array<[THREE.Vector3, number, number]>) {
    const count = mx === 0.4 ? 7 : 6
    for (let k = 0; k < count; k++) {
      const h = 2.5 + k * 0.85
      const f = (h - 1.55) / (y0 - 1.55)
      if (f >= 0.92) continue
      const halfSpan = 0.9 * (1 - f)
      for (const side of [-1, 1]) {
        rungM.push(xf({ p: [mx, h, side * 2.19], s: [halfSpan * 2 + 0.12, 0.03, 0.028] }))
      }
    }
  }
  g.add(makeInstanced(unit, rope, rungM, false, false))
  g.add(cylinderBetween(foreTop, new THREE.Vector3(9.9, 3.36, 0), 0.022, 0.022, rope, 5))
  g.add(cylinderBetween(new THREE.Vector3(0.4, 11.3, -0.35), new THREE.Vector3(L * 0.29, 6.7, -0.2), 0.022, 0.022, rope, 5))
  g.add(cylinderBetween(new THREE.Vector3(0.4, 12.05, 0), new THREE.Vector3(-2.2, 1.9, 2.28), 0.018, 0.018, rope, 4))
  g.add(cylinderBetween(new THREE.Vector3(0.4, 12.05, 0), new THREE.Vector3(-2.2, 1.9, -2.28), 0.018, 0.018, rope, 4))
  g.add(cylinderBetween(foreTop, new THREE.Vector3(6.9, 1.9, 2.28), 0.018, 0.018, rope, 4))
  g.add(cylinderBetween(foreTop, new THREE.Vector3(6.9, 1.9, -2.28), 0.018, 0.018, rope, 4))

  // Mizzen mast on the poop deck, lateen yard, furled spanker and standing rigging.
  const mizX = -3.55
  const mizBase = 3.03
  const mizH = 4.9
  const mizTop = new THREE.Vector3(mizX, mizBase + mizH, 0)
  const miz = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, mizH, 8), dark)
  miz.position.set(mizX, mizBase + mizH * 0.5, 0)
  miz.castShadow = true
  g.add(miz)
  g.add(cylinderBetween(new THREE.Vector3(-5.7, 5.3, 0.05), new THREE.Vector3(-1.5, 7.7, 0.05), 0.05, 0.045, dark, 6))
  g.add(cylinderBetween(new THREE.Vector3(-5.2, 5.58, 0.16), new THREE.Vector3(-2.0, 7.39, 0.16), 0.11, 0.11, pal.sailCloth, 7))
  g.add(cylinderBetween(mizTop, new THREE.Vector3(mizX, 3.1, 1.95), 0.016, 0.016, rope, 4))
  g.add(cylinderBetween(mizTop, new THREE.Vector3(mizX, 3.1, -1.95), 0.016, 0.016, rope, 4))
  g.add(cylinderBetween(mizTop, new THREE.Vector3(0.4, 8.7, 0), 0.018, 0.018, rope, 4))
  g.add(cylinderBetween(mizTop, new THREE.Vector3(-6.95, 4.3, 0), 0.016, 0.016, rope, 4))

  // 5. Black VOC monogram on the main sail (same transform as the existing sail assembly).
  const mastH = L * 0.78
  const sailW = L * 0.42
  const sailH = L * 0.52
  const sailGroup = new THREE.Group()
  sailGroup.position.set(0.4 + 0.18, 1.1 + mastH * 0.52, 0)
  sailGroup.rotation.y = 0.28
  const belly = (x: number, y: number): number => {
    const u = x / sailW + 0.5
    const v = y / sailH + 0.5
    return Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.92) * (sailW * 0.21)
  }
  const sailMono = makeVocMonogram(pal.monogramBlack)
  sailMono.position.set(0, 0.4, 0)
  for (const child of sailMono.children) {
    let bMax = 0
    for (let s = 0; s <= 8; s++) {
      const bx = child.position.x - 0.62 + (s / 8) * 1.24
      bMax = Math.max(bMax, belly(bx, 0.45))
    }
    child.position.z = bMax + 0.09
    child.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = false })
  }
  sailGroup.add(sailMono)
  g.add(sailGroup)

  // 6. Flag monogram (both faces of the existing tricolor at the stern staff).
  const flagW = Math.max(1.0, L * 0.1)
  const flagH = Math.max(0.55, L * 0.062)
  const staffX = -L * 0.488
  const flagMidX = staffX + 0.04 + flagW * 0.5
  const flagMidY = (3.03 + 2.7 - 0.12) - (flagH / 3) * 1.5
  const flagMono = makeVocMonogram(pal.monogramBlack)
  flagMono.scale.setScalar(0.36)
  flagMono.position.set(flagMidX, flagMidY, 0.1)
  flagMono.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = false })
  g.add(flagMono)
  const flagMonoBack = makeVocMonogram(pal.monogramBlack)
  flagMonoBack.scale.setScalar(0.36)
  flagMonoBack.rotation.y = Math.PI
  flagMonoBack.position.set(flagMidX, flagMidY, -0.1)
  flagMonoBack.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = false })
  g.add(flagMonoBack)

  // 7. Deck cargo: forecastle deck panel, crates, barrels, sacks, planks and coiled rope.
  g.add(box(2.2, 0.08, 2.7, teak, 3.7, 2.26, 0))
  g.add(box(1.4, 0.07, 1.7, teak, 5.35, 2.24, 0))
  for (const [cx, cy, cz, cs, ry] of [
    [3.05, 2.58, -0.55, 0.62, 0.15],
    [3.12, 2.55, 0.35, 0.56, -0.1],
    [3.08, 3.07, -0.15, 0.5, 0.3],
  ] as Array<[number, number, number, number, number]>) {
    const crate = box(cs, cs, cs, teak, cx, cy, cz)
    crate.rotation.y = ry
    g.add(crate)
  }
  const barrelPts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.5), new THREE.Vector2(0.23, -0.5), new THREE.Vector2(0.295, -0.28),
    new THREE.Vector2(0.315, 0), new THREE.Vector2(0.295, 0.28), new THREE.Vector2(0.23, 0.5),
    new THREE.Vector2(0.001, 0.5),
  ]
  const barrelGeo = new THREE.LatheGeometry(barrelPts, 10)
  g.add(makeInstanced(barrelGeo, teak, [
    xf({ p: [4.15, 2.8, 0.55], r: [0, 0.3, 0] }),
    xf({ p: [4.35, 2.8, -0.4], r: [0, 1.0, 0] }),
    xf({ p: [5.45, 2.61, 0.1], s: [0.75, 0.75, 0.75] }),
  ], true, true))
  const sackGeo = new THREE.SphereGeometry(0.28, 8, 6)
  for (const [sx, sy, sz] of [[3.95, 2.46, -0.05], [4.32, 2.43, 0.08], [3.98, 2.72, 0.02]] as Array<[number, number, number]>) {
    const sack = new THREE.Mesh(sackGeo, pal.hideTan)
    sack.position.set(sx, sy, sz)
    sack.scale.set(1, 0.66, 0.82)
    g.add(sack)
  }
  for (let i = 0; i < 3; i++) {
    const plank = box(1.55, 0.08, 0.2, teak, 2.65, 2.36 + i * 0.085, 1.02, false, false)
    plank.rotation.y = 0.05 + i * 0.04
    g.add(plank)
  }
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 5, 12), rope)
  coil.rotation.x = Math.PI / 2
  coil.position.set(4.62, 2.35, 1.05)
  g.add(coil)

  mergeSubtreeByMaterial(g, null)
  root.add(g)
  addPart(parts, "vocship", g)
}

export function buildBaanHollandaDetail(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials): void {
  const ctx = createContext(root)
  const pal = createPalette(mats)
  buildMuseum(root, parts, mats, pal)
  buildLodgeFoundations(root, parts, mats, pal)
  buildCompound(root, parts, mats, pal, ctx)
  buildVocShipDetail(root, parts, mats, pal)
}

// Integration notes for scene/landmarks.ts (one writer at a time):
// 1. import { buildBaanHollandaDetail } from "./detailL1"
// 2. inside buildBaanHollanda, immediately after addPart(parts, "vocship", vocShip) and before "return root":
//      buildBaanHollandaDetail(root, parts, mats)
// Parts added: "museum" (facade/roof/stair/cutaway), "warehouse" (trench/finds/drain/monument),
// "compound" (landing, garden, 1634 ghost palisade, stockade/gate, cargo yard, low range, L1-3 evac overlay),
// "vocship" (stern castle, wales, gun lids, rigging, mizzen, monogram, deck cargo).
// Does not move the root, rescale the 14.5 m ship, or touch existing objects.
