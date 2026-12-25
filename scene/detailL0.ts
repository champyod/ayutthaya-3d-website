// Hero Slice 6 (L0 Japanese Village): atomic detail additions for settlement, stele, ship and the L0-3 fire state.
// Integration (scene/landmarks.ts buildJapaneseVillage):
//   1. import { buildJapaneseVillageDetail } from "./detailL0"
//   2. Keep the root transform (148, getTerrainHeight(152,152), 152, rotY 0.12), the existing waterfront
//      (part settlement), the existing two trees and the shuinsen creation/position/rotation/userData.dynamic line.
//   3. Delete the old two-house loop (for zOff of [-5.8, 5.8]) and the old steleBase/stele block.
//   4. After addPart(parts, "ship", shuinsen) and before the lantern block, add:
//        buildJapaneseVillageDetail(root, parts, mats, shuinsen)
//   5. Nothing else changes: 96 stops, fixed explicit ship-focus cameras and Thai copy/data/CSS stay untouched.
// F3 defaults already provide 8 gun ports/cannons, the red-seal stern flag, the high poop and the mast pennant.
// This module adds the permit banner, crew, deck cargo, stern/prow detail, deck underlay, houses, hall, quay,
// jetties, canal edge, walkways, groves, Portuguese flag and backdrop massing. The modern stele garden is a
// separate modern layer (userData.modern) hidden only during L0-3 (detailHideOn "0-3"). The L0-3 fire layer is
// root-only (never a part, never reassigning ship), userData.detailState "L0-3", hidden by default; F2
// lightingStates toggles it and its existing fire sprites sit at root-local (-0.4, 2, +-5.2) and (6.2, 1.76, 0),
// which this layer matches with burning quay cargo and a yard fire where the modern garden hides.
// Yamada statue is skipped by default (L0_LAYOUT.includeYamadaStatue = false; enable only after approval).
import * as THREE from "three"
import { createThatchedRoof, type ArchitectureMaterials } from "./architecture"
import { mergeStaticChildren } from "./merge"
import { hash2 } from "./noise"
import { getTerrainHeight } from "./riverSDF"
import { addPalmTree, type LandmarkMaterials } from "./landmarks"

type PartsMap = Record<string, THREE.Object3D[]>

// Scene scale S = 0.55 units per metre (same as L4). The bank ribbon is compressed: ~100 local units of
// frontage shown with main houses, a second row, canal/groves and backdrop roof massing suggesting the
// ~1 x 0.5 km settlement within the existing diorama scale.
export const L0_LAYOUT = {
  scale: 0.55,
  root: { x: 148, z: 152, rotY: 0.12 },
  quay: { x0: -7.55, x1: 5.4, z0: -17, z1: 17, top: 0.21 },
  pad: { x0: 5.2, x1: 36.6, z0: -20.6, z1: 23.6 },
  hall: { cx: 17.3, cz: 0, frontX: 13.8, backX: 20.8, halfZ: 4.2, plinthH: 0.66 },
  stele: { x: 10.05, z: 0, garden: { x0: 6.4, x1: 12.2, z0: -4.8, z1: 4.8 } },
  canal: { x0: 7.2, x1: 42.0, z0: 25.0, z1: 28.6 },
  bridge: { x: 12.6, halfW: 1.2 },
  portugueseFlag: { x: -52.0, z: 0.0 },
  fireState: "L0-3",
  modernHideOn: "0-3",
  includeYamadaStatue: false,
} as const

const ROOT_Y = getTerrainHeight(152, 152)
const COS_R = Math.cos(0.12)
const SIN_R = Math.sin(0.12)
const WATER_LOCAL_Y = -ROOT_Y

// Root-local ground height (root sits at 148, ROOT_Y, 152 with rotation 0.12; matches buildJapaneseVillage).
export function l0GroundY(lx: number, lz: number): number {
  const wx = 148 + lx * COS_R + lz * SIN_R
  const wz = 152 - lx * SIN_R + lz * COS_R
  return getTerrainHeight(wx, wz) - ROOT_Y
}

function terrainMax(x0: number, x1: number, z0: number, z1: number, step = 1.2): number {
  let m = -Infinity
  for (let x = x0; x <= x1 + 1e-6; x += step) {
    for (let z = z0; z <= z1 + 1e-6; z += step) m = Math.max(m, l0GroundY(Math.min(x, x1), Math.min(z, z1)))
  }
  return m
}

function terrainMin(x0: number, x1: number, z0: number, z1: number, step = 1.2): number {
  let m = Infinity
  for (let x = x0; x <= x1 + 1e-6; x += step) {
    for (let z = z0; z <= z1 + 1e-6; z += step) m = Math.min(m, l0GroundY(Math.min(x, x1), Math.min(z, z1)))
  }
  return m
}

const QUAY = L0_LAYOUT.quay
const PAD = L0_LAYOUT.pad
const HALL = L0_LAYOUT.hall
const CANAL = L0_LAYOUT.canal
const BRIDGE = L0_LAYOUT.bridge

const PAD_TOP = terrainMax(PAD.x0, PAD.x1, PAD.z0, PAD.z1, 1.5) + 0.06
const PAD_BOTTOM = terrainMin(PAD.x0, PAD.x1, PAD.z0, PAD.z1, 1.5) - 0.65
const WALK_TOP = PAD_TOP + 0.25
const CANAL_WATER_Y = terrainMax(CANAL.x0, CANAL.x1, CANAL.z0, CANAL.z1, 1.5) + 0.05
const BRIDGE_TOP = Math.max(WALK_TOP, CANAL_WATER_Y + 0.36)

function onPad(x: number, z: number): boolean {
  return x >= PAD.x0 && x <= PAD.x1 && z >= PAD.z0 && z <= PAD.z1
}

function baseGround(x: number, z: number): number {
  return onPad(x, z) ? PAD_TOP : l0GroundY(x, z)
}

function addPart(parts: PartsMap, id: string, ...objects: THREE.Object3D[]): void {
  const list = parts[id] ?? []
  for (const obj of objects) list.push(obj)
  parts[id] = list
}

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1)
const tmpO = new THREE.Object3D()

function mat4(
  p: [number, number, number],
  s: [number, number, number] = [1, 1, 1],
  r: [number, number, number] = [0, 0, 0],
): THREE.Matrix4 {
  tmpO.position.set(p[0], p[1], p[2])
  tmpO.rotation.set(r[0], r[1], r[2])
  tmpO.scale.set(s[0], s[1], s[2])
  tmpO.updateMatrix()
  return tmpO.matrix.clone()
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

type MeshOpts = { rx?: number; ry?: number; rz?: number; cast?: boolean; receive?: boolean }

function addBox(
  parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material,
  x: number, y: number, z: number, opts: MeshOpts = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  mesh.position.set(x, y, z)
  if (opts.rx) mesh.rotation.x = opts.rx
  if (opts.ry) mesh.rotation.y = opts.ry
  if (opts.rz) mesh.rotation.z = opts.rz
  mesh.castShadow = opts.cast ?? false
  mesh.receiveShadow = opts.receive ?? false
  parent.add(mesh)
  return mesh
}

function addCyl(
  parent: THREE.Object3D, rTop: number, rBot: number, h: number, seg: number, mat: THREE.Material,
  x: number, y: number, z: number, opts: MeshOpts = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat)
  mesh.position.set(x, y, z)
  if (opts.rx) mesh.rotation.x = opts.rx
  if (opts.ry) mesh.rotation.y = opts.ry
  if (opts.rz) mesh.rotation.z = opts.rz
  mesh.castShadow = opts.cast ?? false
  mesh.receiveShadow = opts.receive ?? false
  parent.add(mesh)
  return mesh
}

function addRod(
  parent: THREE.Object3D, mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 6,
): THREE.Mesh {
  const dir = b.clone().sub(a)
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, Math.max(0.01, dir.length()), seg), mat)
  mesh.position.copy(a).addScaledVector(dir, 0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
  parent.add(mesh)
  return mesh
}

function createL0Palette() {
  const std = (color: number, roughness: number) => new THREE.MeshStandardMaterial({ color, roughness })
  return {
    pitchDark: std(0x2b1e15, 0.92),
    earth: std(0x4f3d2c, 0.96),
    earthTop: std(0x5a4a34, 0.95),
    thatchDark: std(0x463c2f, 0.96),
    thatchShingle: std(0x39302a, 0.9),
    timberWeathered: std(0x6d5a45, 0.9),
    timberWarm: std(0x86694a, 0.88),
    plasterWarm: std(0xcfc3ad, 0.9),
    windowDark: std(0x18130f, 0.92),
    stoneGrey: std(0x69665f, 0.88),
    stonePale: std(0xb7ad9b, 0.86),
    gravel: std(0xa89e8b, 0.95),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.5, metalness: 0.65 }),
    ironDark: new THREE.MeshStandardMaterial({ color: 0x2f3033, roughness: 0.52, metalness: 0.7 }),
    hedge: std(0x3b582c, 0.92),
    betelLeaf: std(0x3f6430, 0.86),
    hideTan: std(0xb48c5c, 0.9),
    hideDark: std(0x6b4a30, 0.9),
    jarClay: std(0xa35c3a, 0.82),
    basketWoven: std(0x94784d, 0.9),
    sharkSkin: std(0x565c59, 0.72),
    betelBundle: std(0x546832, 0.88),
    canalWater: new THREE.MeshStandardMaterial({ color: 0x2c3b37, roughness: 0.28, metalness: 0.15, transparent: true, opacity: 0.9 }),
    flagWhite: new THREE.MeshStandardMaterial({ color: 0xe8e2d5, roughness: 0.85, side: THREE.DoubleSide }),
    flagBlue: new THREE.MeshStandardMaterial({ color: 0x27477a, roughness: 0.85, side: THREE.DoubleSide }),
    redSealCloth: new THREE.MeshStandardMaterial({ color: 0xb02a20, roughness: 0.85, side: THREE.DoubleSide }),
    bronzeTrim: new THREE.MeshStandardMaterial({ color: 0x8a6a32, roughness: 0.5, metalness: 0.65 }),
    clothOffWhite: std(0xd8cdb8, 0.86),
    clothIndigo: std(0x2f3e52, 0.86),
    clothCrimson: std(0x7d2922, 0.84),
    clothTeal: std(0x34565a, 0.86),
    clothBrown: std(0x6a4d33, 0.88),
    skin: std(0xa67452, 0.8),
    straw: std(0xb49a63, 0.9),
    lanternGlow: new THREE.MeshStandardMaterial({ color: 0xffc46a, roughness: 0.4, emissive: 0xff9a3c, emissiveIntensity: 0.9 }),
    charDark: std(0x221a14, 0.96),
    flameOuter: new THREE.MeshBasicMaterial({ color: 0xff6a1e }),
    flameInner: new THREE.MeshBasicMaterial({ color: 0xffd25a }),
    smoke: new THREE.MeshBasicMaterial({ color: 0x1c1b1e, transparent: true, opacity: 0.22, depthWrite: false }),
    ember: new THREE.MeshBasicMaterial({ color: 0xff9a3a }),
  }
}

type L0Palette = ReturnType<typeof createL0Palette>

// --- Main ground platform, quay, jetties, canal, walkways ---

function addOwnPad(
  parent: THREE.Object3D, pal: L0Palette, x0: number, x1: number, z0: number, z1: number,
): number {
  const top = terrainMax(x0, x1, z0, z1, 0.9) + 0.05
  const bottom = terrainMin(x0, x1, z0, z1, 0.9) - 0.6
  const w = x1 - x0
  const d = z1 - z0
  const cx = (x0 + x1) * 0.5
  const cz = (z0 + z1) * 0.5
  addBox(parent, w, top - bottom, d, pal.earth, cx, (top + bottom) * 0.5, cz, { receive: true })
  // Stone edging blocks around the pad rim.
  const blocks: THREE.Matrix4[] = []
  const nx = Math.max(2, Math.round(w / 1.5))
  const nz = Math.max(2, Math.round(d / 1.5))
  for (let i = 0; i < nx; i++) {
    const px = x0 + ((i + 0.5) / nx) * w
    for (const ez of [z0 + 0.16, z1 - 0.16]) {
      const hu = hash2(px, ez)
      blocks.push(mat4([px, top + 0.05, ez], [w / nx - 0.08, 0.22 + hu * 0.05, 0.33], [0, (hu - 0.5) * 0.12, 0]))
    }
  }
  for (let i = 0; i < nz; i++) {
    const pz = z0 + ((i + 0.5) / nz) * d
    for (const ex of [x0 + 0.16, x1 - 0.16]) {
      const hu = hash2(ex, pz)
      blocks.push(mat4([ex, top + 0.05, pz], [0.33, 0.22 + hu * 0.05, d / nz - 0.08], [0, (hu - 0.5) * 0.12, 0]))
    }
  }
  parent.add(makeInstanced(UNIT_BOX, pal.stoneGrey, blocks, false, true))
  return top
}

function buildMainPad(g: THREE.Group, pal: L0Palette): void {
  const w = PAD.x1 - PAD.x0
  const d = PAD.z1 - PAD.z0
  const cx = (PAD.x0 + PAD.x1) * 0.5
  const cz = (PAD.z0 + PAD.z1) * 0.5
  const h = PAD_TOP - PAD_BOTTOM
  addBox(g, w, h, d, pal.earth, cx, PAD_TOP - h * 0.5, cz, { receive: true })
  addBox(g, w - 0.5, 0.035, d - 0.5, pal.earthTop, cx, PAD_TOP + 0.014, cz, { receive: true })
  const blocks: THREE.Matrix4[] = []
  for (let x = PAD.x0 + 0.5; x <= PAD.x1 - 0.4; x += 1.55) {
    for (const ez of [PAD.z0 + 0.22, PAD.z1 - 0.22]) {
      const hu = hash2(x, ez)
      blocks.push(mat4([x, PAD_TOP + 0.06 + hu * 0.03, ez], [1.25 + hu * 0.25, 0.26 + hu * 0.06, 0.42], [0, (hu - 0.5) * 0.1, 0]))
    }
  }
  for (let z = PAD.z0 + 0.5; z <= PAD.z1 - 0.4; z += 1.55) {
    for (const ex of [PAD.x0 + 0.22, PAD.x1 - 0.22]) {
      if (ex < 5.5 && z > QUAY.z0 - 0.5 && z < QUAY.z1 + 0.5) continue
      const hu = hash2(ex, z)
      blocks.push(mat4([ex, PAD_TOP + 0.06 + hu * 0.03, z], [0.42, 0.26 + hu * 0.06, 1.25 + hu * 0.25], [0, (hu - 0.5) * 0.1, 0]))
    }
  }
  g.add(makeInstanced(UNIT_BOX, pal.stoneGrey, blocks, false, true))
}

function buildCargoStash(
  parent: THREE.Object3D, mats: ArchitectureMaterials, pal: L0Palette,
  x: number, baseY: number, z: number, kind: "bales" | "jars",
): void {
  if (kind === "bales") {
    const spots: Array<[number, number, number, number]> = [
      [x, baseY + 0.19, z, 0.08],
      [x + 0.68, baseY + 0.19, z + 0.05, -0.06],
      [x + 0.34, baseY + 0.57, z + 0.02, 0.03],
      [x + 1.32, baseY + 0.19, z - 0.04, 0.14],
    ]
    for (const [bx, by, bz, ry] of spots) {
      addBox(parent, 0.66, 0.37, 0.46, pal.hideTan, bx, by, bz, { ry, receive: true })
      addBox(parent, 0.68, 0.05, 0.48, pal.hideDark, bx, by + 0.18, bz, { ry })
      addBox(parent, 0.05, 0.4, 0.48, mats.ropeMat, bx - 0.2, by, bz, { ry })
      addBox(parent, 0.05, 0.4, 0.48, mats.ropeMat, bx + 0.2, by, bz, { ry })
    }
  } else {
    const jarPts: THREE.Vector2[] = [
      new THREE.Vector2(0.001, 0), new THREE.Vector2(0.16, 0), new THREE.Vector2(0.22, 0.17),
      new THREE.Vector2(0.19, 0.4), new THREE.Vector2(0.12, 0.52), new THREE.Vector2(0.15, 0.6),
      new THREE.Vector2(0.13, 0.62), new THREE.Vector2(0.001, 0.62),
    ]
    const jarGeo = new THREE.LatheGeometry(jarPts, 9)
    const spots: Array<[number, number, number, number]> = [
      [x, baseY, z, 1], [x + 0.46, baseY, z + 0.1, 0.9], [x + 0.24, baseY, z + 0.44, 0.96],
      [x - 0.34, baseY, z + 0.2, 0.86], [x + 0.52, baseY + 0.56, z - 0.2, 0.84],
    ]
    for (const [jx, jy, jz, sc] of spots) {
      const jar = new THREE.Mesh(jarGeo, pal.jarClay)
      jar.position.set(jx, jy, jz)
      jar.scale.setScalar(sc)
      jar.rotation.y = hash2(jx, jz) * 3
      parent.add(jar)
    }
    addBox(parent, 0.56, 0.18, 0.5, mats.teakMat, x, baseY + 0.09, z + 0.24, {})
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 5), pal.betelBundle)
    cap.scale.y = 0.6
    cap.position.set(x, baseY + 0.75, z + 0.18)
    parent.add(cap)
  }
}

function buildQuay(g: THREE.Group, mats: ArchitectureMaterials, pal: L0Palette): void {
  const w = QUAY.x1 - QUAY.x0
  const d = QUAY.z1 - QUAY.z0
  const cx = (QUAY.x0 + QUAY.x1) * 0.5
  const cz = (QUAY.z0 + QUAY.z1) * 0.5
  const baseBottom = terrainMin(QUAY.x0, QUAY.x1, QUAY.z0, QUAY.z1, 2) - 0.65
  const baseH = QUAY.top - 0.10 - baseBottom
  addBox(g, w, baseH, d, mats.sharedBrickWideMat, cx, baseBottom + baseH * 0.5, cz, { cast: true, receive: true })
  addBox(g, w, 0.10, d, mats.teakMat, cx, QUAY.top - 0.05, cz, { cast: false, receive: true })
  const seams: THREE.Matrix4[] = []
  for (let x = QUAY.x0 + 0.45; x < QUAY.x1 - 0.2; x += 0.62) {
    seams.push(mat4([x, QUAY.top + 0.006, cz], [0.025, 0.012, d - 0.2]))
  }
  g.add(makeInstanced(UNIT_BOX, pal.windowDark, seams))
  addBox(g, 0.34, 0.24, d, pal.stoneGrey, QUAY.x1 - 0.15, QUAY.top - 0.07, cz, { cast: false, receive: true })
  for (let z = QUAY.z0 + 1.8; z <= QUAY.z1 - 1.6; z += 3.2) {
    if (Math.abs(z) < 2.0) continue
    addCyl(g, 0.12, 0.15, 0.9, 8, mats.darkTimberMat, QUAY.x0 + 0.34, QUAY.top + 0.35, z, { cast: true })
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 5, 9), mats.ropeMat)
    ring.rotation.x = Math.PI / 2
    ring.position.set(QUAY.x0 + 0.34, QUAY.top + 0.56, z)
    g.add(ring)
  }
  for (const z of [14.2, 15.6, 16.5, -14.2, -15.6, -16.5]) {
    addBox(g, 0.16, 2.2, 0.34, mats.darkTimberMat, QUAY.x0 - 0.07, QUAY.top - 1.25, z, { cast: true })
  }
  buildCargoStash(g, mats, pal, -5.4, QUAY.top, -12.2, "bales")
  buildCargoStash(g, mats, pal, -5.3, QUAY.top, 11.9, "jars")
  buildCargoStash(g, mats, pal, 1.6, QUAY.top, -14.6, "jars")
}

function buildJetty(
  g: THREE.Group, mats: ArchitectureMaterials, pal: L0Palette,
  zCenter: number, xEnd: number, withCargo: boolean,
): void {
  const deckTop = -0.5
  const deckW = 2.4
  const xStart = QUAY.x0
  const len = xStart - xEnd
  const cx = (xStart + xEnd) * 0.5
  addBox(g, len, 0.14, deckW, mats.teakMat, cx, deckTop - 0.07, zCenter, { cast: true, receive: true })
  const seams: THREE.Matrix4[] = []
  for (let x = xStart - 0.35; x > xEnd + 0.2; x -= 0.55) {
    seams.push(mat4([x, deckTop + 0.006, zCenter], [0.025, 0.012, deckW - 0.14]))
  }
  g.add(makeInstanced(UNIT_BOX, pal.windowDark, seams))
  const pileXs: number[] = []
  for (let x = xStart - 0.55; x >= xEnd + 0.35; x -= 2.6) pileXs.push(x)
  const piles: THREE.Matrix4[] = []
  const pileGeo = new THREE.CylinderGeometry(0.14, 0.18, 1, 8)
  for (const px of pileXs) {
    for (const sz of [-1, 1]) {
      const pz = zCenter + sz * 1.0
      const bottom = l0GroundY(px, pz) - 0.5
      const top = deckTop - 0.14
      const h = top - bottom
      piles.push(mat4([px, bottom + h * 0.5, pz], [1, h, 1]))
    }
    addBox(g, 0.18, 0.14, deckW + 0.3, mats.darkTimberMat, px, deckTop - 0.21, zCenter, { cast: true })
  }
  for (const sz of [-1, 1]) {
    addBox(g, len, 0.13, 0.12, mats.darkTimberMat, cx, deckTop - 0.20, zCenter + sz * (deckW * 0.5 - 0.12), { cast: true })
  }
  g.add(makeInstanced(pileGeo, mats.darkTimberMat, piles, true, true))
  const stepCount = 4
  const stepRise = (QUAY.top - deckTop) / stepCount
  const stepDepth = 0.30
  for (let i = 0; i < stepCount - 1; i++) {
    const top = QUAY.top - (i + 1) * stepRise
    const bottom = deckTop - 0.02
    addBox(g, stepDepth + 0.02, top - bottom, deckW - 0.35, mats.teakMat, QUAY.x0 - (i + 0.5) * stepDepth, (top + bottom) * 0.5, zCenter, { cast: true, receive: true })
  }
  const headLen = 2.6
  const headW = 3.6
  const headCx = xEnd + headLen * 0.5
  addBox(g, headLen, 0.14, headW, mats.teakMat, headCx, deckTop - 0.07, zCenter, { cast: true, receive: true })
  const headSeams: THREE.Matrix4[] = []
  for (let x = xEnd + 0.25; x < xEnd + headLen - 0.1; x += 0.5) {
    headSeams.push(mat4([x, deckTop + 0.006, zCenter], [0.025, 0.012, headW - 0.15]))
  }
  g.add(makeInstanced(UNIT_BOX, pal.windowDark, headSeams))
  for (const hx of [xEnd + 0.3, xEnd + headLen - 0.3]) {
    for (const hz of [-headW * 0.42, headW * 0.42]) {
      const pz = zCenter + hz
      const bottom = l0GroundY(hx, pz) - 0.5
      const top = deckTop - 0.14
      const h = top - bottom
      addCyl(g, 0.14, 0.18, h, 8, mats.darkTimberMat, hx, bottom + h * 0.5, pz, { cast: true })
      addCyl(g, 0.11, 0.13, 1.0, 8, mats.darkTimberMat, hx, deckTop + 0.42, pz, { cast: true })
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 5, 8), mats.ropeMat)
      ring.rotation.x = Math.PI / 2
      ring.position.set(hx, deckTop + 0.62, pz)
      g.add(ring)
    }
    addBox(g, 0.16, 0.13, headW + 0.25, mats.darkTimberMat, hx, deckTop - 0.20, zCenter, { cast: true })
  }
  const lx = xEnd - 0.05
  for (const lz of [-0.42, 0.42]) {
    addCyl(g, 0.05, 0.05, 2.3, 6, mats.darkTimberMat, lx, deckTop - 0.75, zCenter + lz, { cast: false })
  }
  const rungs: THREE.Matrix4[] = []
  for (let ry = deckTop - 0.1; ry > WATER_LOCAL_Y - 0.4; ry -= 0.34) {
    rungs.push(mat4([lx, ry, zCenter], [0.06, 0.06, 0.9]))
  }
  g.add(makeInstanced(UNIT_BOX, mats.darkTimberMat, rungs))
  if (withCargo) {
    buildCargoStash(g, mats, pal, xEnd + 0.85, deckTop, zCenter - 1.25, "bales")
    buildCargoStash(g, mats, pal, xEnd + 0.72, deckTop, zCenter + 0.55, "jars")
  }
}

function buildCanal(g: THREE.Group, mats: ArchitectureMaterials, pal: L0Palette): void {
  const { x0, x1, z0, z1 } = CANAL
  const waterY = CANAL_WATER_Y
  const w = x1 - x0
  const d = z1 - z0
  const cx = (x0 + x1) * 0.5
  const cz = (z0 + z1) * 0.5
  addBox(g, w, 0.06, d, pal.canalWater, cx, waterY - 0.03, cz, { cast: false, receive: false })
  const buildEdge = (ax: "x" | "z", fixed: number, from: number, to: number, sign: number): void => {
    const segs = Math.max(4, Math.round((to - from) / 2.2))
    for (let i = 0; i < segs; i++) {
      const t0 = from + ((to - from) * i) / segs
      const t1 = from + ((to - from) * (i + 1)) / segs
      const tm = (t0 + t1) * 0.5
      const g0 = ax === "x" ? l0GroundY(tm, fixed) : l0GroundY(fixed, tm)
      const top = waterY + 0.22
      const bottom = g0 - 0.55
      const h = top - bottom
      if (ax === "x") addBox(g, t1 - t0 + 0.04, h, 0.22, mats.darkTimberMat, tm, bottom + h * 0.5, fixed + sign * 0.02, { cast: true, receive: true })
      else addBox(g, 0.22, h, t1 - t0 + 0.04, mats.darkTimberMat, fixed + sign * 0.02, bottom + h * 0.5, tm, { cast: true, receive: true })
    }
  }
  buildEdge("z", z0, x0, x1, -1)
  buildEdge("z", z1, x0, x1, 1)
  buildEdge("x", x0, z0, z1, -1)
  buildEdge("x", x1, z0, z1, 1)
  const posts: THREE.Matrix4[] = []
  for (let x = x0 + 0.8; x <= x1 - 0.6; x += 3.1) {
    for (const ez of [z0 - 0.16, z1 + 0.16]) {
      const bottom = l0GroundY(x, ez) - 0.55
      const top = waterY + 0.48
      const h = top - bottom
      posts.push(mat4([x, bottom + h * 0.5, ez], [1, h, 1]))
    }
  }
  g.add(makeInstanced(new THREE.CylinderGeometry(0.085, 0.11, 1, 6), mats.darkTimberMat, posts, true, true))
  const bx = BRIDGE.x
  const bw = BRIDGE.halfW * 2
  const bz0 = z0 - 0.55
  const bz1 = z1 + 0.55
  const deckTop = BRIDGE_TOP
  addBox(g, bw, 0.12, bz1 - bz0, mats.teakMat, bx, deckTop - 0.06, (bz0 + bz1) * 0.5, { cast: true, receive: true })
  const bseams: THREE.Matrix4[] = []
  for (let z = bz0 + 0.35; z < bz1 - 0.2; z += 0.5) {
    bseams.push(mat4([bx, deckTop + 0.006, z], [bw - 0.14, 0.012, 0.025]))
  }
  g.add(makeInstanced(UNIT_BOX, pal.windowDark, bseams))
  for (const sx of [-bw * 0.5 + 0.16, bw * 0.5 - 0.16]) {
    for (const pz of [bz0 + 0.3, (bz0 + bz1) * 0.5, bz1 - 0.3]) {
      const bottom = l0GroundY(bx + sx, pz) - 0.45
      const top = deckTop - 0.12
      const h = top - bottom
      addCyl(g, 0.10, 0.12, h, 7, mats.darkTimberMat, bx + sx, bottom + h * 0.5, pz, { cast: true })
      addBox(g, 0.09, 0.72, 0.09, mats.darkTimberMat, bx + sx, deckTop + 0.36, pz, { cast: true })
    }
    addBox(g, 0.08, 0.08, bz1 - bz0 - 0.2, mats.darkTimberMat, bx + sx, deckTop + 0.72, (bz0 + bz1) * 0.5, { cast: true })
    addBox(g, 0.06, 0.06, bz1 - bz0 - 0.25, mats.darkTimberMat, bx + sx, deckTop + 0.38, (bz0 + bz1) * 0.5)
  }
  const stepTop = (deckTop + WALK_TOP) * 0.5
  for (const ez of [bz0 - 0.16, bz1 + 0.16]) {
    const top = stepTop + 0.04
    const bottom = WALK_TOP - 0.06
    addBox(g, bw - 0.3, top - bottom, 0.34, mats.teakMat, bx, (top + bottom) * 0.5, ez, { cast: true })
  }
}

type WalkSeg = { x0: number; z0: number; x1: number; z1: number; width?: number }

const WALKWAYS: WalkSeg[] = [
  { x0: 5.55, z0: -20.8, x1: 5.55, z1: 23.9, width: 1.3 },
  { x0: 5.55, z0: -6.4, x1: 32.4, z1: -6.4, width: 1.4 },
  { x0: 5.55, z0: 15.2, x1: 34.9, z1: 15.2, width: 1.3 },
  { x0: 5.55, z0: 0.0, x1: 6.4, z1: 0.0, width: 1.3 },
  { x0: 5.55, z0: 23.9, x1: 12.6, z1: 23.9, width: 1.3 },
  { x0: 12.6, z0: 29.1, x1: 12.6, z1: 40.6, width: 1.3 },
  { x0: 12.6, z0: 40.5, x1: 27.2, z1: 40.5, width: 1.3 },
  { x0: 22.8, z0: -6.4, x1: 22.8, z1: 15.2, width: 1.3 },
]

function buildWalkways(g: THREE.Group, mats: ArchitectureMaterials, pal: L0Palette): void {
  const decks: THREE.Matrix4[] = []
  const piles: THREE.Matrix4[] = []
  const seams: THREE.Matrix4[] = []
  for (const seg of WALKWAYS) {
    const w = seg.width ?? 1.2
    const top = WALK_TOP
    const alongZ = Math.abs(seg.z1 - seg.z0) >= Math.abs(seg.x1 - seg.x0)
    const len = alongZ ? Math.abs(seg.z1 - seg.z0) : Math.abs(seg.x1 - seg.x0)
    const pieces = Math.max(1, Math.round(len / 2.2))
    const pieceLen = len / pieces
    for (let i = 0; i < pieces; i++) {
      const t = (i + 0.5) / pieces
      const sx = alongZ ? seg.x0 : seg.x0 + (seg.x1 - seg.x0) * t
      const sz = alongZ ? seg.z0 + (seg.z1 - seg.z0) * t : seg.z0
      if (alongZ) {
        decks.push(mat4([sx, top - 0.05, sz], [w, 0.10, pieceLen + 0.03]))
        seams.push(mat4([sx, top + 0.006, sz], [w - 0.12, 0.012, 0.03]))
      } else {
        decks.push(mat4([sx, top - 0.05, sz], [pieceLen + 0.03, 0.10, w]))
        seams.push(mat4([sx, top + 0.006, seg.z0], [0.03, 0.012, w - 0.12]))
      }
      for (const f of [0, 1]) {
        const u = (i + f) / pieces
        const ex = alongZ ? seg.x0 : seg.x0 + (seg.x1 - seg.x0) * u
        const ez = alongZ ? seg.z0 + (seg.z1 - seg.z0) * u : seg.z0
        for (const side of [-0.36, 0.36]) {
          const px = alongZ ? seg.x0 + side * w : ex
          const pz = alongZ ? ez : seg.z0 + side * w
          const ground = baseGround(px, pz)
          const bottom = ground - 0.45
          const pileTop = top - 0.10
          const h = pileTop - bottom
          if (h > 0.1) piles.push(mat4([px, bottom + h * 0.5, pz], [1, h, 1]))
        }
      }
    }
    if (alongZ) {
      const cz = (seg.z0 + seg.z1) * 0.5
      for (const side of [-w * 0.5 + 0.12, w * 0.5 - 0.12]) {
        addBox(g, 0.12, 0.12, Math.abs(seg.z1 - seg.z0), mats.darkTimberMat, seg.x0 + side, top - 0.17, cz, { cast: true })
      }
    } else {
      const cx = (seg.x0 + seg.x1) * 0.5
      for (const side of [-w * 0.5 + 0.12, w * 0.5 - 0.12]) {
        addBox(g, Math.abs(seg.x1 - seg.x0), 0.12, 0.12, mats.darkTimberMat, cx, top - 0.17, seg.z0 + side, { cast: true })
      }
    }
  }
  g.add(makeInstanced(UNIT_BOX, mats.teakMat, decks, true, true))
  g.add(makeInstanced(UNIT_BOX, pal.windowDark, seams))
  g.add(makeInstanced(new THREE.CylinderGeometry(0.075, 0.095, 1, 6), mats.darkTimberMat, piles, true, true))
}

// --- Stilt houses, brick-footed hall, backdrop rows, groves, villagers, Portuguese flag ---

type AccessSide = "W" | "E" | "N" | "S"

type HouseSpec = {
  x: number
  z: number
  w: number
  d: number
  floorH: number
  wallH: number
  roofH: number
  tiers: 1 | 2
  ridge: "x" | "z"
  roof: "thatch" | "shingle"
  access: AccessSide
  style: number
  spurFrom?: number
}

function addStiltHouse(parent: THREE.Object3D, mats: ArchitectureMaterials, pal: L0Palette, spec: HouseSpec, baseTop: number): void {
  const { x, z, w, d } = spec
  const floorY = baseTop + spec.floorH
  const wallTop = floorY + spec.wallH

  const nx = Math.max(2, Math.round(w / 1.7) + 1)
  const nz = Math.max(2, Math.round(d / 1.7) + 1)
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const px = x - w / 2 + 0.18 + (w - 0.36) * (i / (nx - 1))
      const pz = z - d / 2 + 0.18 + (d - 0.36) * (j / (nz - 1))
      const top = floorY - 0.10
      const bottom = baseTop - 0.28
      const h = top - bottom
      addCyl(parent, 0.095, 0.12, h, 6, mats.darkTimberMat, px, bottom + h * 0.5, pz, { cast: true })
      addBox(parent, 0.34, 0.18, 0.34, pal.stoneGrey, px, baseTop + 0.07, pz, { receive: true })
    }
  }
  // Under-deck beams and joists.
  for (const sz of [-1, 1]) {
    addBox(parent, w - 0.15, 0.14, 0.14, mats.darkTimberMat, x, floorY - 0.15, z + sz * (d / 2 - 0.14), { cast: true })
  }
  for (const sx of [-1, 1]) {
    addBox(parent, 0.14, 0.14, d - 0.15, mats.darkTimberMat, x + sx * (w / 2 - 0.14), floorY - 0.15, z, { cast: true })
  }
  // Plank floor.
  addBox(parent, w + 0.3, 0.10, d + 0.3, mats.teakMat, x, floorY - 0.05, z, { cast: true, receive: true })

  // Walls (timber, optional plaster infill) on top of the floor.
  const plankMat = spec.style === 2 ? mats.darkTimberMat : pal.timberWeathered
  const t = 0.11
  const cy = floorY + spec.wallH * 0.5
  addBox(parent, t, spec.wallH, d - 0.18, plankMat, x - (w / 2 - 0.06), cy, z, { cast: true, receive: true })
  addBox(parent, t, spec.wallH, d - 0.18, plankMat, x + (w / 2 - 0.06), cy, z, { cast: true, receive: true })
  addBox(parent, w - 0.18, spec.wallH, t, plankMat, x, cy, z - (d / 2 - 0.06), { cast: true, receive: true })
  addBox(parent, w - 0.18, spec.wallH, t, plankMat, x, cy, z + (d / 2 - 0.06), { cast: true, receive: true })
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(parent, 0.18, spec.wallH, 0.18, mats.darkTimberMat, x + sx * (w / 2 - 0.08), cy, z + sz * (d / 2 - 0.08), { cast: true })
    }
  }
  for (const sz of [-1, 1]) {
    addBox(parent, w + 0.04, 0.12, 0.14, mats.darkTimberMat, x, wallTop - 0.10, z + sz * (d / 2 - 0.06))
    addBox(parent, w + 0.04, 0.10, 0.14, mats.darkTimberMat, x, floorY + 0.09, z + sz * (d / 2 - 0.06))
  }
  for (const sx of [-1, 1]) {
    addBox(parent, 0.14, 0.12, d + 0.04, mats.darkTimberMat, x + sx * (w / 2 - 0.06), wallTop - 0.10, z)
    addBox(parent, 0.14, 0.10, d + 0.04, mats.darkTimberMat, x + sx * (w / 2 - 0.06), floorY + 0.09, z)
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = x + sx * w * 0.24
      addBox(parent, 0.11, spec.wallH, 0.09, mats.darkTimberMat, px, cy, z + sz * (d / 2 - 0.05))
    }
  }
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const pz = z + sz * d * 0.24
      addBox(parent, 0.09, spec.wallH, 0.11, mats.darkTimberMat, x + sx * (w / 2 - 0.05), cy, pz)
    }
  }
  // Plaster infill panels (varied by style).
  const infillH = spec.wallH - 1.25
  if (infillH > 0.35) {
    const py = floorY + 1.08 + infillH * 0.5
    if (spec.style === 1) {
      addBox(parent, 0.055, infillH, d * 0.52, pal.plasterWarm, x - w / 2 - 0.008, py, z)
      addBox(parent, 0.055, infillH, d * 0.52, pal.plasterWarm, x + w / 2 + 0.008, py, z)
      addBox(parent, w * 0.52, infillH, 0.055, pal.plasterWarm, x, py, z - d / 2 - 0.008)
      addBox(parent, w * 0.52, infillH, 0.055, pal.plasterWarm, x, py, z + d / 2 + 0.008)
    } else if (spec.style === 0) {
      addBox(parent, w * 0.46, infillH, 0.055, pal.plasterWarm, x, py, z + d / 2 + 0.008)
    }
  }
  // Windows on the two faces perpendicular to the access side.
  const winY = floorY + 1.22
  const addWindow = (side: AccessSide, off: number): void => {
    if (side === "W") {
      addBox(parent, 0.06, 0.5, 0.6, pal.windowDark, x - w / 2 - 0.015, winY, z + off)
      addBox(parent, 0.07, 0.07, 0.72, mats.darkTimberMat, x - w / 2 - 0.025, winY + 0.29, z + off)
      addBox(parent, 0.07, 0.07, 0.72, mats.darkTimberMat, x - w / 2 - 0.025, winY - 0.29, z + off)
      addBox(parent, 0.07, 0.62, 0.07, mats.darkTimberMat, x - w / 2 - 0.025, winY, z + off - 0.33)
      addBox(parent, 0.07, 0.62, 0.07, mats.darkTimberMat, x - w / 2 - 0.025, winY, z + off + 0.33)
    } else if (side === "E") {
      addBox(parent, 0.06, 0.5, 0.6, pal.windowDark, x + w / 2 + 0.015, winY, z + off)
      addBox(parent, 0.07, 0.07, 0.72, mats.darkTimberMat, x + w / 2 + 0.025, winY + 0.29, z + off)
      addBox(parent, 0.07, 0.07, 0.72, mats.darkTimberMat, x + w / 2 + 0.025, winY - 0.29, z + off)
      addBox(parent, 0.07, 0.62, 0.07, mats.darkTimberMat, x + w / 2 + 0.025, winY, z + off - 0.33)
      addBox(parent, 0.07, 0.62, 0.07, mats.darkTimberMat, x + w / 2 + 0.025, winY, z + off + 0.33)
    } else if (side === "N") {
      addBox(parent, 0.6, 0.5, 0.06, pal.windowDark, x + off, winY, z - d / 2 - 0.015)
      addBox(parent, 0.72, 0.07, 0.07, mats.darkTimberMat, x + off, winY + 0.29, z - d / 2 - 0.025)
      addBox(parent, 0.72, 0.07, 0.07, mats.darkTimberMat, x + off, winY - 0.29, z - d / 2 - 0.025)
      addBox(parent, 0.07, 0.62, 0.07, mats.darkTimberMat, x + off - 0.33, winY, z - d / 2 - 0.025)
      addBox(parent, 0.07, 0.62, 0.07, mats.darkTimberMat, x + off + 0.33, winY, z - d / 2 - 0.025)
    } else {
      addBox(parent, 0.6, 0.5, 0.06, pal.windowDark, x + off, winY, z + d / 2 + 0.015)
      addBox(parent, 0.72, 0.07, 0.07, mats.darkTimberMat, x + off, winY + 0.29, z + d / 2 + 0.025)
      addBox(parent, 0.72, 0.07, 0.07, mats.darkTimberMat, x + off, winY - 0.29, z + d / 2 + 0.025)
      addBox(parent, 0.07, 0.62, 0.07, mats.darkTimberMat, x + off - 0.33, winY, z + d / 2 + 0.025)
      addBox(parent, 0.07, 0.62, 0.07, mats.darkTimberMat, x + off + 0.33, winY, z + d / 2 + 0.025)
    }
  }
  if (spec.access === "W" || spec.access === "E") {
    addWindow("N", -w * 0.2)
    addWindow("N", w * 0.2)
    addWindow("S", 0)
  } else {
    addWindow("W", -d * 0.2)
    addWindow("W", d * 0.2)
    addWindow("E", 0)
  }
  // Door on the access side.
  const doorW = spec.style === 2 ? 1.05 : 0.74
  const doorH = spec.style === 2 ? 1.45 : 1.3
  const doorY = floorY + 0.03 + doorH * 0.5
  if (spec.access === "W") {
    addBox(parent, 0.06, doorH, doorW, pal.windowDark, x - w / 2 - 0.015, doorY, z)
    addBox(parent, 0.09, 1.45, 0.09, mats.darkTimberMat, x - w / 2 - 0.02, floorY + 0.72, z - doorW * 0.5 - 0.05)
    addBox(parent, 0.09, 1.45, 0.09, mats.darkTimberMat, x - w / 2 - 0.02, floorY + 0.72, z + doorW * 0.5 + 0.05)
    addBox(parent, 0.09, 0.1, doorW + 0.22, mats.darkTimberMat, x - w / 2 - 0.02, floorY + 1.47, z)
  } else if (spec.access === "E") {
    addBox(parent, 0.06, doorH, doorW, pal.windowDark, x + w / 2 + 0.015, doorY, z)
    addBox(parent, 0.09, 1.45, 0.09, mats.darkTimberMat, x + w / 2 + 0.02, floorY + 0.72, z - doorW * 0.5 - 0.05)
    addBox(parent, 0.09, 1.45, 0.09, mats.darkTimberMat, x + w / 2 + 0.02, floorY + 0.72, z + doorW * 0.5 + 0.05)
    addBox(parent, 0.09, 0.1, doorW + 0.22, mats.darkTimberMat, x + w / 2 + 0.02, floorY + 1.47, z)
  } else if (spec.access === "N") {
    addBox(parent, doorW, doorH, 0.06, pal.windowDark, x, doorY, z - d / 2 - 0.015)
    addBox(parent, 0.09, 1.45, 0.09, mats.darkTimberMat, x - doorW * 0.5 - 0.05, floorY + 0.72, z - d / 2 - 0.02)
    addBox(parent, 0.09, 1.45, 0.09, mats.darkTimberMat, x + doorW * 0.5 + 0.05, floorY + 0.72, z - d / 2 - 0.02)
    addBox(parent, doorW + 0.22, 0.1, 0.09, mats.darkTimberMat, x, floorY + 1.47, z - d / 2 - 0.02)
  } else {
    addBox(parent, doorW, doorH, 0.06, pal.windowDark, x, doorY, z + d / 2 + 0.015)
    addBox(parent, 0.09, 1.45, 0.09, mats.darkTimberMat, x - doorW * 0.5 - 0.05, floorY + 0.72, z + d / 2 + 0.02)
    addBox(parent, 0.09, 1.45, 0.09, mats.darkTimberMat, x + doorW * 0.5 + 0.05, floorY + 0.72, z + d / 2 + 0.02)
    addBox(parent, doorW + 0.22, 0.1, 0.09, mats.darkTimberMat, x, floorY + 1.47, z + d / 2 + 0.02)
  }

  // Dark thatch / wood-shingle roof seated on the wall plate (no gold Thai ornaments).
  const roofMat = spec.roof === "thatch" ? pal.thatchDark : pal.thatchShingle
  const roofW = w + 1.05
  const roofL = d + 1.05
  const roofGrp = createThatchedRoof(
    spec.ridge === "z" ? roofW : roofL,
    spec.ridge === "z" ? roofL : roofW,
    spec.roofH,
    mats,
    roofMat,
    { tiers: spec.tiers, lashings: true },
  )
  roofGrp.position.set(x, wallTop, z)
  if (spec.ridge === "x") roofGrp.rotation.y = Math.PI / 2
  parent.add(roofGrp)

  // Veranda on the access side, outer posts on stone footings, steps down to the boardwalk.
  const vertical = spec.access === "W" || spec.access === "E"
  const out = spec.access === "W" || spec.access === "N" ? -1 : 1
  const edge = spec.access === "W" ? x - w / 2 : spec.access === "E" ? x + w / 2 : spec.access === "N" ? z - d / 2 : z + d / 2
  const sideLen = vertical ? d : w
  const vDepth = 0.75
  const vCenter = edge + out * (0.15 + vDepth * 0.5)
  if (vertical) addBox(parent, vDepth, 0.10, sideLen + 0.1, mats.teakMat, vCenter, floorY - 0.05, z, { cast: true, receive: true })
  else addBox(parent, sideLen + 0.1, 0.10, vDepth, mats.teakMat, x, floorY - 0.05, vCenter, { cast: true, receive: true })
  const outerCoord = edge + out * (0.15 + vDepth - 0.12)
  for (const s of [-1, 1]) {
    const along = s * (sideLen * 0.5 - 0.25)
    const px = vertical ? outerCoord : x + along
    const pz = vertical ? z + along : outerCoord
    const top = floorY - 0.08
    const bottom = baseTop - 0.25
    addCyl(parent, 0.085, 0.10, top - bottom, 6, mats.darkTimberMat, px, (top + bottom) * 0.5, pz, { cast: true })
    addBox(parent, 0.3, 0.16, 0.3, pal.stoneGrey, px, baseTop + 0.06, pz, { receive: true })
  }
  const riseTarget = floorY - WALK_TOP
  const nSteps = Math.max(2, Math.ceil(riseTarget / 0.22))
  const rise = riseTarget / nSteps
  const stepDepth = 0.27
  const stepStart = edge + out * 0.90
  // Draw n-1 solid blocks: the last riser lands directly on the boardwalk/spur deck at WALK_TOP.
  const drawSteps = nSteps - 1
  for (let i = 0; i < drawSteps; i++) {
    const top = floorY - (i + 1) * rise
    const bottom = WALK_TOP - 0.04
    const c = stepStart + out * (i + 0.5) * stepDepth
    if (vertical) addBox(parent, stepDepth + 0.015, top - bottom, 1.15, mats.teakMat, c, (top + bottom) * 0.5, z, { cast: true, receive: true })
    else addBox(parent, 1.15, top - bottom, stepDepth + 0.015, mats.teakMat, x, (top + bottom) * 0.5, c, { cast: true, receive: true })
  }
  const foot = stepStart + out * drawSteps * stepDepth
  if (spec.spurFrom !== undefined) {
    const from = spec.spurFrom
    const gap = Math.abs(foot - from)
    if (gap > 0.06) {
      const c = (from + foot) * 0.5
      if (vertical) addBox(parent, gap, 0.10, 1.2, mats.teakMat, c, WALK_TOP - 0.05, z, { cast: true, receive: true })
      else addBox(parent, 1.2, 0.10, gap, mats.teakMat, x, WALK_TOP - 0.05, c, { cast: true, receive: true })
      for (const f of [0, 0.5, 1]) {
        const coord = from + (foot - from) * f
        for (const s of [-0.36, 0.36]) {
          const px = vertical ? coord : x + s * 1.2
          const pz = vertical ? z + s * 1.2 : coord
          const ground = baseGround(px, pz)
          const bottom = ground - 0.4
          const ptop = WALK_TOP - 0.10
          const h = ptop - bottom
          if (h > 0.08) addCyl(parent, 0.07, 0.09, h, 6, mats.darkTimberMat, px, bottom + h * 0.5, pz, { cast: true })
        }
      }
    }
  }
}

function buildHall(g: THREE.Object3D, mats: ArchitectureMaterials, pal: L0Palette, baseTop: number): void {
  const { cx, cz, frontX, backX, halfZ, plinthH } = HALL
  const plinthTop = baseTop + plinthH
  const spanX = backX - frontX
  const spanZ = halfZ * 2
  // Brick-footed plinth sitting on the ground pad (15 m back from the quay edge at scene scale).
  addBox(g, spanX + 0.5, plinthH + 0.06, spanZ + 0.4, mats.sharedBrickMat, cx, baseTop + plinthH * 0.5 - 0.03, cz, { cast: true, receive: true })
  addBox(g, spanX + 0.56, 0.07, spanZ + 0.46, pal.stonePale, cx, plinthTop + 0.01, cz, { receive: true })
  // Brick course relief blocks on the front face.
  const relief: THREE.Matrix4[] = []
  for (let i = 0; i < 18; i++) {
    const rz = -spanZ * 0.44 + (i % 9) * (spanZ * 0.11) + (i > 8 ? 0.16 : 0)
    const ry = baseTop + 0.14 + (i > 8 ? 0.32 : 0.04)
    relief.push(mat4([frontX - 0.27, ry, cz + rz], [0.14, 0.16, 0.36]))
  }
  g.add(makeInstanced(UNIT_BOX, mats.sharedBrickMat, relief, false, true))
  // Three stone steps down to the pad path.
  const nSteps = 3
  const rise = plinthH / nSteps
  for (let i = 0; i < nSteps; i++) {
    const top = plinthTop - (i + 1) * rise
    const bottom = baseTop - 0.03
    addBox(g, 0.30, top - bottom, 2.6, pal.stonePale, frontX - 0.25 - (i + 0.5) * 0.30, (top + bottom) * 0.5, cz, { cast: true, receive: true })
  }
  // Timber floor on the plinth.
  const floorY = plinthTop + 0.07
  addBox(g, spanX + 0.16, 0.09, spanZ + 0.16, mats.teakMat, cx, floorY - 0.045, cz, { cast: true, receive: true })
  // Enclosed walls set back behind a front veranda.
  const wallFrontX = frontX + 1.0
  const wallBackX = backX - 0.1
  const wallZ = halfZ - 0.28
  const wallH = 2.9
  const wallTop = floorY + wallH
  const wallCy = floorY + wallH * 0.5
  addBox(g, 0.15, wallH, wallZ * 2, pal.plasterWarm, wallFrontX, wallCy, cz, { cast: true, receive: true })
  addBox(g, 0.15, wallH, wallZ * 2, pal.plasterWarm, wallBackX, wallCy, cz, { cast: true, receive: true })
  addBox(g, wallBackX - wallFrontX, wallH, 0.15, pal.plasterWarm, (wallFrontX + wallBackX) * 0.5, wallCy, cz - wallZ, { cast: true, receive: true })
  addBox(g, wallBackX - wallFrontX, wallH, 0.15, pal.plasterWarm, (wallFrontX + wallBackX) * 0.5, wallCy, cz + wallZ, { cast: true, receive: true })
  // Lower wainscot and timber frame.
  addBox(g, 0.18, 0.85, wallZ * 2, pal.timberWeathered, wallFrontX, floorY + 0.425, cz, { cast: true })
  addBox(g, 0.18, 0.85, wallZ * 2, pal.timberWeathered, wallBackX, floorY + 0.425, cz, { cast: true })
  addBox(g, wallBackX - wallFrontX, 0.85, 0.18, pal.timberWeathered, (wallFrontX + wallBackX) * 0.5, floorY + 0.425, cz - wallZ, { cast: true })
  addBox(g, wallBackX - wallFrontX, 0.85, 0.18, pal.timberWeathered, (wallFrontX + wallBackX) * 0.5, floorY + 0.425, cz + wallZ, { cast: true })
  for (const sx of [wallFrontX, wallBackX]) {
    for (const sz of [-1, 1]) {
      addBox(g, 0.22, wallH + 0.1, 0.22, mats.darkTimberMat, sx, wallCy, cz + sz * (wallZ - 0.04), { cast: true })
    }
  }
  addBox(g, 0.18, 0.15, wallZ * 2 + 0.2, mats.darkTimberMat, wallFrontX, wallTop - 0.10, cz, { cast: true })
  addBox(g, 0.18, 0.15, wallZ * 2 + 0.2, mats.darkTimberMat, wallBackX, wallTop - 0.10, cz, { cast: true })
  // Veranda posts on stone footings supporting the eave.
  for (const pz of [-3.1, -1.1, 1.1, 3.1]) {
    const px = frontX + 0.02
    const top = wallTop - 0.14
    const bottom = floorY - 0.03
    addCyl(g, 0.11, 0.13, top - bottom, 7, mats.darkTimberMat, px, (top + bottom) * 0.5, cz + pz, { cast: true })
    addBox(g, 0.32, 0.14, 0.32, pal.stoneGrey, px, floorY + 0.06, cz + pz)
  }
  addBox(g, 0.18, 0.16, spanZ + 0.4, mats.darkTimberMat, frontX + 0.02, wallTop - 0.12, cz, { cast: true })
  // Central sliding door and lattice side windows.
  const doorW = 1.35
  const doorH = 1.95
  addBox(g, 0.07, doorH, doorW, pal.windowDark, wallFrontX - 0.10, floorY + 0.03 + doorH * 0.5, cz)
  addBox(g, 0.10, doorH + 0.12, 0.10, mats.darkTimberMat, wallFrontX - 0.11, floorY + 0.03 + doorH * 0.5, cz - doorW * 0.5 - 0.06)
  addBox(g, 0.10, doorH + 0.12, 0.10, mats.darkTimberMat, wallFrontX - 0.11, floorY + 0.03 + doorH * 0.5, cz + doorW * 0.5 + 0.06)
  addBox(g, 0.10, 0.12, doorW + 0.32, mats.darkTimberMat, wallFrontX - 0.11, floorY + doorH + 0.12, cz)
  for (let i = 0; i < 4; i++) {
    addBox(g, 0.04, doorH - 0.1, 0.04, mats.darkTimberMat, wallFrontX - 0.14, floorY + 0.03 + doorH * 0.5, cz - 0.45 + i * 0.3)
  }
  for (const wz of [-2.5, 2.5]) {
    addBox(g, 0.07, 0.85, 1.1, pal.windowDark, wallFrontX - 0.10, floorY + 1.55, cz + wz)
    for (let i = 0; i < 3; i++) {
      addBox(g, 0.05, 0.05, 1.16, mats.darkTimberMat, wallFrontX - 0.14, floorY + 1.25 + i * 0.3, cz + wz)
    }
  }
  // Dark thatch roof with two tiers, seated on the wall plate.
  const roofW = spanX + 1.45
  const roofL = spanZ + 1.15
  const roofGrp = createThatchedRoof(roofW, roofL, 2.55, mats, pal.thatchDark, { tiers: 2, lashings: true })
  roofGrp.position.set(cx, wallTop, cz)
  g.add(roofGrp)
}

type BackdropSpec = {
  x: number
  z: number
  w: number
  d: number
  ry: number
  tiers: 1 | 2
  ridge: "x" | "z"
  roof: "thatch" | "shingle"
  style: number
}

function buildBackdropHouse(parent: THREE.Object3D, mats: ArchitectureMaterials, pal: L0Palette, spec: BackdropSpec): void {
  const halfX = spec.w / 2 + Math.abs(Math.sin(spec.ry)) * spec.d / 2 + 0.9
  const halfZ = spec.d / 2 + Math.abs(Math.sin(spec.ry)) * spec.w / 2 + 0.9
  const baseTop = addOwnPad(parent, pal, spec.x - halfX, spec.x + halfX, spec.z - halfZ, spec.z + halfZ)
  const h = new THREE.Group()
  h.position.set(spec.x, 0, spec.z)
  h.rotation.y = spec.ry
  parent.add(h)
  const { w, d } = spec
  const floorH = 0.7
  const floorY = baseTop + floorH
  const wallH = 1.65
  const wallTop = floorY + wallH
  const cols = Math.max(2, Math.round(w / 1.8) + 1)
  for (let i = 0; i < cols; i++) {
    const px = -w / 2 + 0.16 + (w - 0.32) * (i / (cols - 1))
    for (const sz of [-1, 1]) {
      const top = floorY - 0.08
      const bottom = baseTop - 0.25
      addCyl(h, 0.095, 0.12, top - bottom, 6, mats.darkTimberMat, px, (top + bottom) * 0.5, sz * (d / 2 - 0.14), { cast: true })
      addBox(h, 0.32, 0.16, 0.32, pal.stoneGrey, px, baseTop + 0.06, sz * (d / 2 - 0.14))
    }
  }
  addBox(h, w + 0.25, 0.10, d + 0.25, mats.teakMat, 0, floorY - 0.05, 0, { cast: true, receive: true })
  addBox(h, w, wallH, d, spec.style === 2 ? mats.darkTimberMat : pal.timberWeathered, 0, floorY + wallH * 0.5, 0, { cast: true, receive: true })
  if (spec.style % 2 === 0) {
    addBox(h, w * 0.56, wallH * 0.4, d + 0.06, pal.plasterWarm, 0, floorY + wallH * 0.72, 0)
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(h, 0.17, wallH, 0.17, mats.darkTimberMat, sx * (w / 2 - 0.04), floorY + wallH * 0.5, sz * (d / 2 - 0.04), { cast: true })
    }
  }
  addBox(h, w + 0.06, 0.13, 0.14, mats.darkTimberMat, 0, wallTop - 0.08, -d / 2 + 0.06)
  addBox(h, w + 0.06, 0.13, 0.14, mats.darkTimberMat, 0, wallTop - 0.08, d / 2 - 0.06)
  addBox(h, 0.07, 1.12, 0.72, pal.windowDark, -w / 2 - 0.012, floorY + 0.58, 0)
  addBox(h, 0.07, 0.46, 0.55, pal.windowDark, w / 2 + 0.012, floorY + 1.0, d * 0.22)
  const roofMat = spec.roof === "thatch" ? pal.thatchDark : pal.thatchShingle
  const roofGrp = createThatchedRoof(
    spec.ridge === "z" ? w + 0.95 : d + 0.95,
    spec.ridge === "z" ? d + 0.95 : w + 0.95,
    1.45 + (spec.style % 3) * 0.16,
    mats,
    roofMat,
    { tiers: spec.tiers, lashings: false },
  )
  roofGrp.position.set(0, wallTop, 0)
  if (spec.ridge === "x") roofGrp.rotation.y = Math.PI / 2
  h.add(roofGrp)
  addBox(h, 0.4, 0.60, 0.82, pal.stoneGrey, -w / 2 - 0.18, baseTop + 0.25, 0, { receive: true })
}

function buildAllHouses(g: THREE.Object3D, mats: ArchitectureMaterials, pal: L0Palette): void {
  const houses: HouseSpec[] = [
    { x: 9.0, z: -13.2, w: 4.6, d: 3.6, floorH: 0.95, wallH: 1.95, roofH: 1.75, tiers: 1, ridge: "z", roof: "shingle", access: "S", style: 2, spurFrom: -6.4 },
    { x: 16.6, z: -13.4, w: 4.8, d: 3.6, floorH: 1.15, wallH: 2.0, roofH: 1.85, tiers: 1, ridge: "z", roof: "thatch", access: "S", style: 0, spurFrom: -6.4 },
    { x: 24.0, z: -12.8, w: 4.4, d: 3.4, floorH: 1.0, wallH: 1.9, roofH: 1.7, tiers: 1, ridge: "x", roof: "thatch", access: "S", style: 1, spurFrom: -6.4 },
    { x: 31.5, z: -10.5, w: 4.0, d: 3.4, floorH: 1.0, wallH: 1.9, roofH: 1.65, tiers: 1, ridge: "z", roof: "shingle", access: "S", style: 2, spurFrom: -6.4 },
    { x: 8.8, z: 19.0, w: 4.2, d: 3.4, floorH: 1.1, wallH: 1.95, roofH: 1.75, tiers: 1, ridge: "z", roof: "thatch", access: "N", style: 1 },
    { x: 18.0, z: 18.6, w: 4.8, d: 3.8, floorH: 1.05, wallH: 1.95, roofH: 1.8, tiers: 1, ridge: "x", roof: "shingle", access: "N", style: 0 },
    { x: 27.2, z: 11.8, w: 5.0, d: 3.8, floorH: 1.2, wallH: 2.05, roofH: 1.9, tiers: 2, ridge: "z", roof: "thatch", access: "W", style: 1 },
    { x: 32.2, z: 11.8, w: 4.0, d: 3.4, floorH: 1.0, wallH: 1.9, roofH: 1.7, tiers: 1, ridge: "x", roof: "thatch", access: "S", style: 2 },
    { x: 28.5, z: 20.3, w: 4.6, d: 3.6, floorH: 0.95, wallH: 1.9, roofH: 1.7, tiers: 1, ridge: "z", roof: "thatch", access: "N", style: 0, spurFrom: 15.2 },
  ]
  for (const hs of houses) addStiltHouse(g, mats, pal, hs, PAD_TOP)
  // Two houses on the far side of the canal, each on its own sampled earth pad.
  const south: HouseSpec[] = [
    { x: 16.8, z: 33.2, w: 4.6, d: 3.6, floorH: 1.0, wallH: 1.9, roofH: 1.7, tiers: 1, ridge: "z", roof: "thatch", access: "W", style: 0 },
    { x: 23.5, z: 36.8, w: 5.0, d: 3.8, floorH: 1.1, wallH: 2.0, roofH: 1.85, tiers: 2, ridge: "x", roof: "thatch", access: "S", style: 1 },
  ]
  for (const hs of south) {
    const base = addOwnPad(g, pal, hs.x - hs.w / 2 - 1.4, hs.x + hs.w / 2 + 1.4, hs.z - hs.d / 2 - 1.4, hs.z + hs.d / 2 + 1.4)
    addStiltHouse(g, mats, pal, hs, base)
  }
  const backdrop: BackdropSpec[] = [
    { x: 13.5, z: -27.0, w: 3.8, d: 3.0, ry: 0.1, tiers: 1, ridge: "z", roof: "thatch", style: 0 },
    { x: 22.5, z: -29.5, w: 4.2, d: 3.2, ry: -0.08, tiers: 1, ridge: "x", roof: "shingle", style: 1 },
    { x: 31.5, z: -26.5, w: 3.8, d: 3.0, ry: 0.06, tiers: 1, ridge: "z", roof: "thatch", style: 2 },
    { x: 16.5, z: -37.5, w: 4.4, d: 3.2, ry: 0.12, tiers: 2, ridge: "z", roof: "thatch", style: 1 },
    { x: 26.5, z: -39.5, w: 4.0, d: 3.0, ry: -0.05, tiers: 1, ridge: "x", roof: "shingle", style: 0 },
    { x: 36.5, z: -34.0, w: 3.8, d: 3.0, ry: 0.03, tiers: 1, ridge: "z", roof: "thatch", style: 2 },
    { x: 12.5, z: -45.5, w: 4.2, d: 3.0, ry: -0.1, tiers: 1, ridge: "x", roof: "thatch", style: 0 },
    { x: 23.0, z: -47.0, w: 3.8, d: 2.9, ry: 0.08, tiers: 1, ridge: "z", roof: "shingle", style: 1 },
    { x: 34.0, z: -45.0, w: 4.0, d: 3.0, ry: 0.0, tiers: 2, ridge: "x", roof: "thatch", style: 0 },
    { x: 40.5, z: -18.5, w: 4.2, d: 3.2, ry: 0.05, tiers: 1, ridge: "z", roof: "thatch", style: 1 },
    { x: 43.0, z: -7.5, w: 3.8, d: 3.0, ry: -0.06, tiers: 1, ridge: "x", roof: "shingle", style: 2 },
    { x: 40.2, z: 2.5, w: 4.4, d: 3.2, ry: 0.08, tiers: 2, ridge: "z", roof: "thatch", style: 0 },
    { x: 44.0, z: 10.5, w: 4.0, d: 3.0, ry: -0.04, tiers: 1, ridge: "x", roof: "thatch", style: 1 },
    { x: 41.0, z: 18.5, w: 4.2, d: 3.2, ry: 0.09, tiers: 1, ridge: "z", roof: "shingle", style: 0 },
    { x: 48.0, z: -26.0, w: 4.0, d: 3.0, ry: 0.04, tiers: 1, ridge: "z", roof: "thatch", style: 2 },
    { x: 49.0, z: -11.0, w: 4.2, d: 3.0, ry: -0.07, tiers: 1, ridge: "x", roof: "thatch", style: 0 },
    { x: 47.0, z: 3.0, w: 3.8, d: 3.0, ry: 0.05, tiers: 1, ridge: "z", roof: "shingle", style: 1 },
    { x: 48.5, z: 15.0, w: 4.0, d: 3.0, ry: -0.03, tiers: 2, ridge: "x", roof: "thatch", style: 0 },
    { x: 30.5, z: 32.0, w: 4.0, d: 3.0, ry: 0.06, tiers: 1, ridge: "z", roof: "thatch", style: 1 },
    { x: 38.0, z: 34.0, w: 4.2, d: 3.2, ry: -0.05, tiers: 1, ridge: "x", roof: "shingle", style: 0 },
    { x: 33.0, z: 44.8, w: 3.8, d: 2.9, ry: 0.04, tiers: 1, ridge: "z", roof: "thatch", style: 2 },
    { x: 31.5, z: 37.5, w: 4.0, d: 3.0, ry: 0.07, tiers: 1, ridge: "x", roof: "thatch", style: 0 },
    { x: 39.5, z: 40.0, w: 3.8, d: 3.0, ry: -0.06, tiers: 1, ridge: "z", roof: "thatch", style: 1 },
    { x: 27.0, z: 46.8, w: 4.2, d: 3.0, ry: 0.03, tiers: 2, ridge: "x", roof: "thatch", style: 0 },
  ]
  for (const bs of backdrop) buildBackdropHouse(g, mats, pal, bs)
}

type PalmSpec = { x: number; z: number; h: number }

function buildGroves(g: THREE.Object3D, mats: ArchitectureMaterials, pal: L0Palette): void {
  const palms: PalmSpec[] = [
    { x: 14.3, z: -17.0, h: 4.4 }, { x: 15.4, z: -17.5, h: 3.4 }, { x: 28.4, z: -15.3, h: 4.8 },
    { x: 29.4, z: -14.2, h: 3.5 }, { x: 34.4, z: -14.8, h: 4.2 }, { x: 7.0, z: -8.6, h: 3.6 },
    { x: 19.4, z: -9.4, h: 4.6 }, { x: 20.0, z: 7.0, h: 3.8 }, { x: 21.6, z: 6.2, h: 3.2 },
    { x: 34.0, z: 5.6, h: 4.4 }, { x: 35.0, z: 9.6, h: 3.4 }, { x: 34.6, z: 18.8, h: 4.0 },
    { x: 20.8, z: 22.0, h: 3.4 }, { x: 12.6, z: 21.2, h: 4.2 }, { x: 6.5, z: -18.6, h: 3.6 },
    { x: 19.4, z: 9.0, h: 4.0 }, { x: 39.0, z: -24.0, h: 4.6 }, { x: 39.5, z: -13.0, h: 3.8 },
    { x: 38.2, z: -29.8, h: 3.2 }, { x: 46.5, z: -20.0, h: 4.4 }, { x: 47.0, z: -3.5, h: 3.6 },
    { x: 46.0, z: 6.8, h: 4.2 }, { x: 50.5, z: -15.0, h: 3.4 }, { x: 13.2, z: -22.6, h: 3.8 },
    { x: 29.0, z: -22.8, h: 4.2 }, { x: 11.4, z: -33.0, h: 3.6 }, { x: 21.0, z: -34.0, h: 4.4 },
    { x: 30.0, z: -33.5, h: 3.4 }, { x: 38.5, z: -29.0, h: 4.0 }, { x: 17.0, z: 45.0, h: 4.2 },
    { x: 28.6, z: 43.8, h: 3.6 }, { x: 42.8, z: 32.0, h: 4.0 }, { x: 38.0, z: 46.0, h: 3.4 },
    { x: 9.8, z: 29.8, h: 3.4 }, { x: 26.8, z: 29.8, h: 3.8 }, { x: 10.8, z: 44.5, h: 4.0 },
  ]
  const shrubs: THREE.Matrix4[] = []
  for (const pm of palms) {
    addPalmTree(g, pm.x, baseGround(pm.x, pm.z) - 0.14, pm.z, mats as LandmarkMaterials, pm.h, "coconut")
  }
  // Low betel / shrub clusters around houses, canal bank and pad edges.
  const shrubSpots: Array<[number, number, number]> = [
    [7.4, -15.8, 0.42], [11.8, -15.2, 0.36], [13.8, -11.2, 0.4], [19.6, -15.9, 0.38], [26.8, -15.0, 0.36],
    [27.5, -10.4, 0.34], [34.8, -12.0, 0.4], [6.1, -10.8, 0.3], [6.4, 12.2, 0.36], [6.4, 17.0, 0.34],
    [12.4, 16.0, 0.38], [13.9, 19.8, 0.42], [22.0, 18.4, 0.36], [16.0, 22.6, 0.4], [23.6, 22.8, 0.36],
    [30.8, 22.4, 0.34], [35.6, 13.4, 0.4], [35.9, -8.4, 0.36], [17.9, 6.8, 0.32], [14.8, 8.0, 0.3],
    [20.6, 9.8, 0.34], [11.9, 6.4, 0.3], [8.0, 7.4, 0.34], [31.5, 2.4, 0.38], [34.8, 1.4, 0.34],
    [38.0, 8.6, 0.4], [38.4, -8.0, 0.36], [28.6, 30.0, 0.36], [9.2, 31.2, 0.34], [20.6, 30.0, 0.38],
    [25.4, 30.2, 0.36], [36.0, 30.6, 0.4], [15.8, 42.6, 0.36], [23.4, 44.2, 0.4], [29.4, 41.6, 0.34],
    [40.4, 0.6, 0.36], [46.8, 20.4, 0.38], [41.8, -30.4, 0.36], [24.0, -43.4, 0.38],
  ]
  for (const [sx, sz, sr] of shrubSpots) {
    const gy = baseGround(sx, sz)
    shrubs.push(mat4([sx, gy + sr * 0.45, sz], [sr * 1.4, sr * 1.1, sr * 1.3], [0, hash2(sx, sz) * 3, 0]))
  }
  g.add(makeInstanced(new THREE.DodecahedronGeometry(0.55, 0), pal.betelLeaf, shrubs, false, true))
}

type FigureSpec = {
  x: number
  y: number
  z: number
  ry: number
  cloth: THREE.MeshStandardMaterial
  hat?: boolean
  topknot?: boolean
  scale?: number
}

function addInstancedFigures(parent: THREE.Object3D, mats: ArchitectureMaterials, pal: L0Palette, specs: FigureSpec[]): void {
  if (specs.length === 0) return
  const lowerGeo = new THREE.CylinderGeometry(0.135, 0.18, 0.7, 6)
  const torsoGeo = new THREE.CylinderGeometry(0.165, 0.14, 0.56, 6)
  const headGeo = new THREE.SphereGeometry(0.115, 7, 6)
  const hatGeo = new THREE.ConeGeometry(0.27, 0.17, 8)
  const knotGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.12, 5)
  const compose = (sp: FigureSpec, offY: number): THREE.Matrix4 => {
    const s = sp.scale ?? 1
    const root = new THREE.Object3D()
    root.position.set(sp.x, sp.y, sp.z)
    root.rotation.y = sp.ry
    root.updateMatrix()
    const local = new THREE.Matrix4().makeTranslation(0, offY * s, 0)
    const scale = new THREE.Matrix4().makeScale(s, s, s)
    return root.matrix.clone().multiply(local).multiply(scale)
  }
  const byCloth = new Map<THREE.MeshStandardMaterial, FigureSpec[]>()
  for (const sp of specs) {
    const list = byCloth.get(sp.cloth) ?? []
    list.push(sp)
    byCloth.set(sp.cloth, list)
  }
  for (const [mat, list] of byCloth) {
    parent.add(makeInstanced(lowerGeo, mat, list.map((sp) => compose(sp, 0.35))))
    parent.add(makeInstanced(torsoGeo, mat, list.map((sp) => compose(sp, 0.93))))
  }
  parent.add(makeInstanced(headGeo, pal.skin, specs.map((sp) => compose(sp, 1.34))))
  const hats = specs.filter((sp) => sp.hat)
  if (hats.length > 0) parent.add(makeInstanced(hatGeo, pal.straw, hats.map((sp) => compose(sp, 1.5))))
  const knots = specs.filter((sp) => sp.topknot)
  if (knots.length > 0) parent.add(makeInstanced(knotGeo, mats.darkTimberMat, knots.map((sp) => compose(sp, 1.49))))
}

function buildVillagers(g: THREE.Object3D, mats: ArchitectureMaterials, pal: L0Palette): void {
  const specs: FigureSpec[] = [
    { x: 5.55, y: WALK_TOP, z: -4.2, ry: 2.9, cloth: pal.clothIndigo },
    { x: 7.0, y: QUAY.top, z: -8.2, ry: 1.8, cloth: pal.clothBrown, hat: true },
    { x: 9.6, y: WALK_TOP, z: -6.9, ry: 0.4, cloth: pal.clothTeal },
    { x: 16.8, y: WALK_TOP, z: -6.1, ry: 3.1, cloth: pal.clothCrimson, topknot: true },
    { x: 8.9, y: PAD_TOP, z: 8.4, ry: -0.8, cloth: pal.clothOffWhite, hat: true },
    { x: 12.4, y: WALK_TOP, z: 15.2, ry: 1.2, cloth: pal.clothIndigo },
    { x: 23.6, y: WALK_TOP, z: 15.2, ry: -1.4, cloth: pal.clothBrown },
    { x: 12.2, y: PAD_TOP, z: 1.6, ry: 2.2, cloth: pal.clothCrimson, topknot: true },
  ]
  addInstancedFigures(g, mats, pal, specs)
}

function buildPortugueseFlag(g: THREE.Object3D, mats: ArchitectureMaterials, pal: L0Palette): void {
  const { x: fx, z: fz } = L0_LAYOUT.portugueseFlag
  const gy = l0GroundY(fx, fz)
  const padTop = gy + 0.28
  addBox(g, 2.4, padTop - (gy - 0.7), 2.4, pal.stoneGrey, fx, (padTop + gy - 0.7) * 0.5, fz, { receive: true })
  addBox(g, 1.5, 0.16, 1.5, pal.stonePale, fx, padTop + 0.05, fz, { receive: true })
  addCyl(g, 0.2, 0.24, 0.28, 8, pal.stonePale, fx, padTop + 0.2, fz)
  addCyl(g, 0.075, 0.11, 5.6, 8, mats.darkTimberMat, fx, padTop + 0.28 + 2.8, fz, { cast: true })
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), pal.bronzeTrim)
  finial.position.set(fx, padTop + 5.95, fz)
  g.add(finial)
  const topY = padTop + 5.25
  const flag = new THREE.Group()
  flag.position.set(fx, topY, fz)
  flag.userData.dynamic = true
  g.add(flag)
  const clothGeo = new THREE.PlaneGeometry(1.5, 0.95, 6, 3)
  clothGeo.translate(0.75, -0.475, 0)
  const cp = clothGeo.attributes.position
  for (let i = 0; i < cp.count; i++) {
    const t = cp.getX(i) / 1.5
    cp.setZ(i, Math.sin(t * Math.PI * 1.8) * 0.12 * t)
  }
  clothGeo.computeVertexNormals()
  const cloth = new THREE.Mesh(clothGeo, pal.flagWhite)
  cloth.rotation.y = -Math.PI / 2
  cloth.userData.dynamic = true
  flag.add(cloth)
  const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.74, 0.17), pal.flagBlue)
  vBar.position.set(0.015, -0.475, 0.75)
  vBar.userData.dynamic = true
  flag.add(vBar)
  const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.17, 1.16), pal.flagBlue)
  hBar.position.set(0.015, -0.475, 0.75)
  hBar.userData.dynamic = true
  flag.add(hBar)
  for (const [dz, dy] of [[-0.34, 0.2], [0.34, 0.2], [-0.34, -0.2], [0.34, -0.2]] as Array<[number, number]>) {
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.14, 0.14), pal.flagBlue)
    shield.position.set(0.016, -0.475 + dy, 0.75 + dz)
    shield.userData.dynamic = true
    flag.add(shield)
  }
  addRod(g, mats.ropeMat, new THREE.Vector3(fx + 0.08, topY + 0.55, fz), new THREE.Vector3(fx + 0.02, topY, fz + 0.15), 0.012, 4)
  addRod(g, mats.ropeMat, new THREE.Vector3(fx + 0.08, topY + 0.55, fz), new THREE.Vector3(fx + 0.02, topY, fz + 1.45), 0.012, 4)
}

// --- Modern stele garden (separate modern layer, hidden only in L0-3) ---

function buildModernMemorial(parent: THREE.Object3D, parts: PartsMap, mats: ArchitectureMaterials, pal: L0Palette): void {
  const { x: sx, z: sz, garden } = L0_LAYOUT.stele
  const { x0, x1, z0, z1 } = garden
  const w = x1 - x0
  const d = z1 - z0
  const cx = (x0 + x1) * 0.5
  const cz = (z0 + z1) * 0.5
  const g = new THREE.Group()
  g.name = "l0SteleModern"
  g.userData.modern = true
  parent.add(g)
  const gardenTop = PAD_TOP + 0.05

  // Gravel garden bed and stone edging (gaps at west/east gates).
  addBox(g, w, 0.12, d, pal.gravel, cx, PAD_TOP - 0.01, cz, { receive: true })
  for (const ez of [z0 + 0.08, z1 - 0.08]) {
    addBox(g, w, 0.16, 0.16, pal.stonePale, cx, gardenTop - 0.02, ez, { receive: true })
  }
  const gate = 1.0
  for (const ex of [x0 + 0.08, x1 - 0.08]) {
    for (const [za, zb] of [[z0, -gate], [gate, z1]] as Array<[number, number]>) {
      addBox(g, 0.16, 0.16, zb - za, pal.stonePale, ex, gardenTop - 0.02, (za + zb) * 0.5, { receive: true })
    }
  }
  // Low timber fence around the garden, open at the west/east gates.
  const fenceY = gardenTop + 0.60
  for (let z = z0 + 0.25; z <= z1 - 0.2; z += 1.2) {
    if (Math.abs(z) < gate + 0.15) continue
    for (const ex of [x0 + 0.2, x1 - 0.2]) {
      addBox(g, 0.08, 0.68, 0.08, mats.darkTimberMat, ex, gardenTop + 0.29, z)
    }
  }
  for (let x = x0 + 0.35; x <= x1 - 0.25; x += 1.25) {
    for (const ez of [z0 + 0.2, z1 - 0.2]) {
      addBox(g, 0.08, 0.68, 0.08, mats.darkTimberMat, x, gardenTop + 0.29, ez)
    }
  }
  for (const ez of [z0 + 0.2, z1 - 0.2]) {
    addBox(g, w - 0.35, 0.05, 0.05, mats.darkTimberMat, cx, fenceY - 0.08, ez)
    addBox(g, w - 0.35, 0.05, 0.05, mats.darkTimberMat, cx, fenceY - 0.30, ez)
  }
  for (const ex of [x0 + 0.2, x1 - 0.2]) {
    for (const [za, zb] of [[z0 + 0.2, -gate], [gate, z1 - 0.2]] as Array<[number, number]>) {
      addBox(g, 0.05, 0.05, zb - za, mats.darkTimberMat, ex, fenceY - 0.08, (za + zb) * 0.5)
      addBox(g, 0.05, 0.05, zb - za, mats.darkTimberMat, ex, fenceY - 0.30, (za + zb) * 0.5)
    }
  }
  // Clipped hedges near the fence line.
  for (const ez of [z0 + 0.48, z1 - 0.48]) {
    addBox(g, w - 1.8, 0.36, 0.42, pal.hedge, cx, gardenTop + 0.18, ez, { receive: true })
  }
  for (const ex of [x0 + 0.48, x1 - 0.48]) {
    for (const [za, zb] of [[z0 + 0.7, -1.6], [1.6, z1 - 0.7]] as Array<[number, number]>) {
      addBox(g, 0.4, 0.34, zb - za, pal.hedge, ex, gardenTop + 0.17, (za + zb) * 0.5, { receive: true })
    }
  }
  // Threshold step from the boardwalk down to the garden path.
  const stepTop = WALK_TOP - 0.10
  const stepBottom = PAD_TOP - 0.05
  addBox(g, 0.42, stepTop - stepBottom, 1.3, pal.stonePale, x0 + 0.15, (stepTop + stepBottom) * 0.5, sz, { receive: true })
  // Stepping-stone path from the west gate to the stele and on to the east exit.
  const stoneXs = [6.85, 7.55, 8.25, 8.95, 11.15, 11.65]
  for (const px of stoneXs) {
    addBox(g, 0.5, 0.07, 0.44, pal.stonePale, px, gardenTop + 0.015, sz, { receive: true })
  }
  // Stone stele on a two-tier stone base, facing the river; abstract relief only, no text.
  addBox(g, 1.3, 0.26, 1.8, pal.stoneGrey, sx, gardenTop + 0.13, sz, { cast: true, receive: true })
  addBox(g, 1.0, 0.22, 1.4, pal.stonePale, sx, gardenTop + 0.37, sz, { cast: true, receive: true })
  addBox(g, 0.32, 1.85, 0.74, pal.stoneGrey, sx + 0.03, gardenTop + 1.405, sz, { cast: true, receive: true })
  addBox(g, 0.38, 0.10, 0.82, pal.stonePale, sx + 0.03, gardenTop + 2.38, sz, { cast: true, receive: true })
  const reliefX = sx - 0.14
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 14), pal.stonePale)
  disc.rotation.z = Math.PI / 2
  disc.position.set(reliefX - 0.01, gardenTop + 1.94, sz)
  g.add(disc)
  addBox(g, 0.05, 0.055, 0.46, pal.stonePale, reliefX, gardenTop + 1.60, sz)
  addBox(g, 0.05, 0.055, 0.36, pal.stonePale, reliefX, gardenTop + 1.46, sz)
  for (const [dz, hh] of [[-0.18, 0.54], [0, 0.44], [0.18, 0.34]] as Array<[number, number]>) {
    addBox(g, 0.05, hh, 0.06, pal.stonePale, reliefX, gardenTop + 0.66 + hh * 0.5, sz + dz)
  }
  // Two low clipped shrubs at the corners.
  for (const ez of [z0 + 1.0, z1 - 1.0]) {
    const sh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 1), pal.hedge)
    sh.position.set(x0 + 1.05, gardenTop + 0.3, ez)
    sh.scale.y = 0.85
    g.add(sh)
  }
  mergeStaticChildren(g)
  g.userData.detailHideOn = L0_LAYOUT.modernHideOn
  addPart(parts, "stele", g)
}

// --- Red-seal ship detail (dynamic, unmerged, ship-local coordinates) ---

function buildShipDetail(ship: THREE.Object3D, mats: ArchitectureMaterials, pal: L0Palette): void {
  const L = 16.5
  const W = L * 0.27
  const deckY = 1.80
  const poopY = 3.03
  const detail = new THREE.Group()
  detail.name = "l0ShipDetail"
  ship.add(detail)

  // Deck underlay filling the hull between gunwales, plus a riser under the existing hatch.
  addBox(detail, 9.5, 0.86, 3.7, mats.darkTimberMat, 1.75, deckY - 0.43, 0, { cast: true, receive: true })
  addBox(detail, 9.5, 0.06, 3.7, mats.teakMat, 1.75, deckY - 0.03, 0, { cast: true, receive: true })
  const seams: THREE.Matrix4[] = []
  for (let x = -2.55; x <= 6.35; x += 0.55) seams.push(mat4([x, deckY + 0.004, 0], [0.025, 0.01, 3.5]))
  detail.add(makeInstanced(UNIT_BOX, pal.windowDark, seams))
  addBox(detail, 2.6, 0.28, 1.9, mats.teakMat, 1.98, deckY + 0.14, 0, { cast: true, receive: true })

  // Deck cargo: hide bales, pottery jars, betel bundles and shark-skin rolls.
  const addBale = (x: number, z: number, ry = 0, stack = 1): void => {
    for (let k = 0; k < stack; k++) {
      const y = deckY + 0.18 + k * 0.38
      addBox(detail, 0.72, 0.36, 0.5, pal.hideTan, x, y, z, { ry })
      addBox(detail, 0.74, 0.05, 0.52, pal.hideDark, x, y + 0.16, z, { ry })
      addBox(detail, 0.05, 0.38, 0.52, mats.ropeMat, x - 0.22, y, z, { ry })
      addBox(detail, 0.05, 0.38, 0.52, mats.ropeMat, x + 0.22, y, z, { ry })
    }
  }
  const jarPts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0), new THREE.Vector2(0.16, 0), new THREE.Vector2(0.22, 0.17),
    new THREE.Vector2(0.19, 0.4), new THREE.Vector2(0.12, 0.52), new THREE.Vector2(0.15, 0.6),
    new THREE.Vector2(0.13, 0.62), new THREE.Vector2(0.001, 0.62),
  ]
  const jarGeo = new THREE.LatheGeometry(jarPts, 8)
  const addJar = (x: number, z: number, s = 1): void => {
    const jar = new THREE.Mesh(jarGeo, pal.jarClay)
    jar.position.set(x, deckY, z)
    jar.scale.setScalar(s)
    jar.rotation.y = hash2(x, z) * 3
    detail.add(jar)
  }
  const rollGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.95, 8)
  rollGeo.rotateZ(Math.PI / 2)
  const addSharkRoll = (x: number, z: number, ry = 0, stack = 1): void => {
    for (let k = 0; k < stack; k++) {
      const roll = new THREE.Mesh(rollGeo, pal.sharkSkin)
      roll.position.set(x, deckY + 0.15 + k * 0.29, z)
      roll.rotation.y = ry
      detail.add(roll)
    }
  }
  const addBetel = (x: number, z: number): void => {
    addBox(detail, 0.52, 0.3, 0.44, pal.basketWoven, x, deckY + 0.15, z)
    for (let k = 0; k < 3; k++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), pal.betelBundle)
      leaf.position.set(x - 0.14 + k * 0.14, deckY + 0.36, z + (k === 1 ? 0.1 : -0.06))
      leaf.scale.y = 0.7
      detail.add(leaf)
    }
  }
  addBale(1.6, -1.45, 0.05, 2)
  addBale(2.55, -1.42, -0.04, 1)
  addBale(5.9, -1.35, 0.08, 2)
  addBale(5.35, 1.42, -0.06, 1)
  addBale(2.4, 1.42, 0.06, 2)
  addBale(-2.2, -1.3, 0.1, 1)
  addJar(4.35, -1.42, 0.86)
  addJar(4.8, -1.38, 0.76)
  addJar(3.6, 1.4, 0.8)
  addJar(3.15, 1.44, 0.72)
  addJar(-2.5, 1.25, 0.8)
  addSharkRoll(3.95, -1.42, 0.08, 2)
  addSharkRoll(0.2, -1.45, -0.05, 1)
  addBetel(6.15, 1.35)
  addBetel(-1.35, 1.36)

  // Mixed crew: samurai, Siamese, Chinese and European mariners, some in conical hats, some topknotted.
  const crew: FigureSpec[] = [
    { x: -2.55, y: deckY, z: -0.55, ry: 0.4, cloth: pal.clothIndigo, topknot: true },
    { x: -2.0, y: deckY, z: 0.6, ry: 2.1, cloth: pal.clothBrown, hat: true },
    { x: -0.9, y: deckY, z: -0.55, ry: 1.4, cloth: pal.clothTeal },
    { x: -0.7, y: deckY, z: 0.7, ry: -0.6, cloth: pal.clothOffWhite, hat: true },
    { x: 0.05, y: deckY, z: 0.55, ry: 2.8, cloth: pal.clothCrimson, topknot: true },
    { x: 3.55, y: deckY, z: 0.5, ry: -1.2, cloth: pal.clothIndigo },
    { x: 3.75, y: deckY, z: -0.4, ry: 1.1, cloth: pal.clothBrown, hat: true },
    { x: 4.35, y: deckY, z: 0.65, ry: 0.3, cloth: pal.clothTeal },
    { x: 5.3, y: deckY, z: 0.45, ry: 2.4, cloth: pal.clothOffWhite },
    { x: 5.7, y: deckY, z: -0.35, ry: -1.8, cloth: pal.clothCrimson, topknot: true },
    { x: -4.2, y: poopY, z: -1.0, ry: 0.8, cloth: pal.clothIndigo, topknot: true },
    { x: -4.35, y: poopY, z: 0.85, ry: 2.6, cloth: pal.clothBrown, hat: true },
    { x: -5.1, y: poopY, z: 1.62, ry: -0.9, cloth: pal.clothTeal },
  ]
  addInstancedFigures(detail, mats, pal, crew)

  // Red-seal permit banner on the poop deck (vertical nobori-like banner, attached to a short staff).
  const staffX = -3.95
  const staffZ = -1.65
  addBox(detail, 0.34, 0.10, 0.34, mats.darkTimberMat, staffX, poopY + 0.05, staffZ, { cast: true })
  addCyl(detail, 0.055, 0.07, 3.5, 7, mats.darkTimberMat, staffX, poopY + 0.10 + 1.75, staffZ, { cast: true })
  addRod(detail, mats.darkTimberMat, new THREE.Vector3(staffX, poopY + 3.30, staffZ), new THREE.Vector3(staffX, poopY + 3.30, staffZ + 0.95), 0.035, 6)
  const banner = new THREE.Group()
  banner.userData.dynamic = true
  detail.add(banner)
  const bGeo = new THREE.PlaneGeometry(0.55, 1.4, 4, 6)
  bGeo.translate(0.275, -0.7, 0)
  const bp = bGeo.attributes.position
  for (let i = 0; i < bp.count; i++) {
    const t = bp.getX(i) / 0.55
    bp.setZ(i, Math.sin(t * Math.PI * 1.6) * 0.06 * t)
  }
  bGeo.computeVertexNormals()
  const bCloth = new THREE.Mesh(bGeo, pal.redSealCloth)
  bCloth.rotation.y = -Math.PI / 2
  bCloth.position.set(staffX, poopY + 3.27, staffZ + 0.25)
  bCloth.userData.dynamic = true
  banner.add(bCloth)
  const sealGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.04, 12)
  sealGeo.rotateZ(Math.PI / 2)
  const seal = new THREE.Mesh(sealGeo, mats.goldLeafMat)
  seal.position.set(staffX + 0.03, poopY + 2.76, staffZ + 0.53)
  seal.userData.dynamic = true
  banner.add(seal)
  addRod(banner, mats.ropeMat, new THREE.Vector3(staffX, poopY + 3.28, staffZ + 0.23), new THREE.Vector3(staffX, poopY + 3.28, staffZ + 0.80), 0.016, 4)

  // Stern gallery windows, stern lanterns and carved trim.
  for (const wz of [-1.05, 0, 1.05]) {
    addBox(detail, 0.05, 0.42, 0.5, pal.windowDark, -8.40, 2.02, wz)
    addBox(detail, 0.06, 0.5, 0.06, pal.bronzeTrim, -8.42, 2.02, wz - 0.27)
    addBox(detail, 0.06, 0.5, 0.06, pal.bronzeTrim, -8.42, 2.02, wz + 0.27)
    addBox(detail, 0.06, 0.06, 0.6, pal.bronzeTrim, -8.42, 2.28, wz)
    addBox(detail, 0.06, 0.06, 0.6, pal.bronzeTrim, -8.42, 1.76, wz)
  }
  addBox(detail, 0.07, 0.10, W * 0.7, mats.teakMat, -8.39, 2.42, 0)
  for (const lz of [-1.55, 1.55]) {
    addRod(detail, pal.ironDark, new THREE.Vector3(-8.38, 3.28, lz), new THREE.Vector3(-8.72, 3.28, lz), 0.028, 5)
    addBox(detail, 0.22, 0.30, 0.22, pal.lanternGlow, -8.74, 3.08, lz)
    addBox(detail, 0.27, 0.06, 0.27, pal.bronzeTrim, -8.74, 3.26, lz)
    addBox(detail, 0.25, 0.06, 0.25, pal.bronzeTrim, -8.74, 2.90, lz)
  }
  // Gun-port lids above the eight F3 cannon ports.
  const portPerSide = 4
  const portSpan = L * 0.54
  const portStart = -L * 0.2
  for (const side of [-1, 1]) {
    for (let i = 0; i < portPerSide; i++) {
      const px = portStart + ((i + 0.5) / portPerSide) * portSpan
      addBox(detail, 0.68, 0.06, 0.22, mats.teakMat, px, 1.57, side * (W * 0.5 + 0.20), { rx: -side * 0.5 })
      addBox(detail, 0.5, 0.05, 0.05, pal.bronzeTrim, px, 1.50, side * (W * 0.5 + 0.11))
    }
  }
  // Prow stem post, head rails, figurehead block, hawse holes, anchor and bowsprit rigging.
  const stem = addBox(detail, 0.22, 1.9, 0.3, mats.darkTimberMat, 8.35, 2.05, 0, { cast: true })
  stem.rotation.z = 0.12
  addRod(detail, mats.darkTimberMat, new THREE.Vector3(8.05, 2.28, 0.65), new THREE.Vector3(8.95, 2.58, 0.25), 0.065, 6)
  addRod(detail, mats.darkTimberMat, new THREE.Vector3(8.05, 2.28, -0.65), new THREE.Vector3(8.95, 2.58, -0.25), 0.065, 6)
  addBox(detail, 0.32, 0.36, 0.24, mats.darkTimberMat, 9.02, 2.5, 0, { cast: true })
  const prowRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 5, 8), pal.bronzeTrim)
  prowRing.position.set(9.06, 2.25, 0)
  detail.add(prowRing)
  for (const side of [-1, 1]) {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10), pal.windowDark)
    hole.rotation.x = Math.PI / 2
    hole.position.set(8.12, 2.02, side * (W * 0.5 + 0.01))
    detail.add(hole)
  }
  const anchorZ = W * 0.5 + 0.34
  addRod(detail, pal.ironDark, new THREE.Vector3(8.32, 2.62, anchorZ), new THREE.Vector3(8.16, 1.42, anchorZ), 0.045, 6)
  addBox(detail, 0.62, 0.11, 0.12, pal.ironDark, 8.16, 1.4, anchorZ)
  addBox(detail, 0.14, 0.2, 0.14, pal.ironDark, 8.33, 2.64, anchorZ)
  const anchorRing = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 5, 8), pal.ironDark)
  anchorRing.position.set(8.33, 2.78, anchorZ)
  detail.add(anchorRing)
  addRod(detail, mats.ropeMat, new THREE.Vector3(8.12, 2.02, W * 0.5 + 0.05), new THREE.Vector3(8.33, 2.78, anchorZ), 0.02, 5)
  const bowTip = new THREE.Vector3(11.25, 3.48, 0)
  addRod(detail, mats.ropeMat, bowTip, new THREE.Vector3(4.785, 8.85, 0), 0.018, 4)
  addRod(detail, mats.ropeMat, bowTip, new THREE.Vector3(4.785, 5.9, 0), 0.016, 4)
  addRod(detail, mats.ropeMat, bowTip, new THREE.Vector3(8.42, 1.25, 0), 0.018, 4)
  addRod(detail, mats.ropeMat, bowTip, new THREE.Vector3(7.95, 2.0, 1.65), 0.016, 4)
  addRod(detail, mats.ropeMat, bowTip, new THREE.Vector3(7.95, 2.0, -1.65), 0.016, 4)
  addRod(detail, mats.ropeMat, new THREE.Vector3(0.4, 13.7, 0), new THREE.Vector3(4.785, 10.2, 0), 0.018, 4)
  // Merge rigid ship decorations per material inside the ship-local frame; the group stays dynamic under the ship.
  detail.removeFromParent()
  mergeStaticChildren(detail)
  detail.userData.dynamic = true
  ship.add(detail)
}

// --- L0-3 fire / night ambient layer (hidden by default; toggled by F2 lightingStates) ---

function addFlames(parent: THREE.Object3D, pal: L0Palette, x: number, baseY: number, z: number, s: number): void {
  const spikes: Array<[number, number, number, number]> = [
    [0, 0, 1.15, 0.27],
    [0.27, 0.1, 0.82, 0.2],
    [-0.23, -0.12, 0.74, 0.18],
    [0.05, -0.26, 0.64, 0.16],
  ]
  for (const [dx, dz, hh, rr] of spikes) {
    const outer = new THREE.Mesh(new THREE.ConeGeometry(rr * s, hh * s, 6), pal.flameOuter)
    outer.position.set(x + dx * s, baseY + hh * s * 0.5, z + dz * s)
    parent.add(outer)
    const inner = new THREE.Mesh(new THREE.ConeGeometry(rr * 0.55 * s, hh * 0.62 * s, 6), pal.flameInner)
    inner.position.set(x + dx * s, baseY + hh * s * 0.36, z + dz * s)
    parent.add(inner)
  }
}

function buildFleeingFigure(
  parent: THREE.Object3D, pal: L0Palette,
  x: number, baseY: number, z: number, heading: number,
  cloth: THREE.MeshStandardMaterial, hasBundle = true,
): void {
  const outer = new THREE.Group()
  outer.position.set(x, baseY, z)
  outer.rotation.y = heading
  parent.add(outer)
  const body = new THREE.Group()
  body.rotation.x = 0.14
  outer.add(body)
  addBox(body, 0.13, 0.52, 0.15, cloth, -0.1, 0.27, 0.1, { rx: 0.3 })
  addBox(body, 0.13, 0.52, 0.15, cloth, 0.1, 0.27, -0.08, { rx: -0.32 })
  addBox(body, 0.36, 0.52, 0.22, cloth, 0, 0.80, 0.02)
  addBox(body, 0.1, 0.44, 0.12, cloth, -0.24, 0.82, 0.02, { rx: 0.55 })
  addBox(body, 0.1, 0.44, 0.12, cloth, 0.24, 0.82, 0.02, { rx: -0.5 })
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 7, 6), pal.skin)
  head.position.set(0, 1.19, 0.04)
  body.add(head)
  if (hasBundle) {
    addBox(body, 0.36, 0.3, 0.38, pal.clothOffWhite, 0, 0.86, -0.24)
    addBox(body, 0.38, 0.05, 0.05, pal.clothBrown, 0, 0.93, -0.04)
  }
}

function buildEscapeBoat(
  parent: THREE.Object3D, mats: ArchitectureMaterials, pal: L0Palette,
  x: number, z: number, rotY: number,
  figs: Array<{ lx: number; lz: number; cloth: THREE.MeshStandardMaterial }>,
): void {
  const boat = new THREE.Group()
  boat.position.set(x, WATER_LOCAL_Y, z)
  boat.rotation.y = rotY
  parent.add(boat)
  addBox(boat, 3.2, 0.12, 0.95, mats.teakMat, 0, -0.18, 0)
  addBox(boat, 3.3, 0.06, 0.9, mats.teakMat, 0, 0.16, 0)
  for (const sz of [-0.5, 0.5]) addBox(boat, 3.4, 0.42, 0.09, mats.darkTimberMat, 0, 0.04, sz, { rx: sz > 0 ? 0.06 : -0.06 })
  for (const sx of [-1.72, 1.72]) addBox(boat, 0.12, 0.42, 0.95, mats.darkTimberMat, sx, 0.06, 0, { rz: sx > 0 ? -0.12 : 0.12 })
  for (const sx of [-0.65, 0.65]) addBox(boat, 0.52, 0.06, 0.86, mats.teakMat, sx, 0.24, 0)
  for (const sx of [-0.9, 0.9]) {
    for (const sz of [-0.42, 0.42]) addCyl(boat, 0.035, 0.04, 0.95, 5, mats.darkTimberMat, sx, 0.66, sz)
  }
  addBox(boat, 2.0, 0.06, 1.0, pal.basketWoven, 0, 1.16, 0)
  addRod(boat, mats.darkTimberMat, new THREE.Vector3(0.2, 0.26, 0.5), new THREE.Vector3(-0.9, -0.25, 1.45), 0.035, 5)
  addBox(boat, 0.42, 0.32, 0.4, pal.hideTan, 1.35, 0.32, 0.1)
  for (const f of figs) buildFleeingFigure(boat, pal, f.lx, 0.19, f.lz, 0.2, f.cloth, true)
}

function buildFireState(root: THREE.Object3D, mats: ArchitectureMaterials, pal: L0Palette): void {
  const g = new THREE.Group()
  g.name = "l0FireState"
  g.visible = false
  g.userData.detailState = L0_LAYOUT.fireState
  g.userData.dynamic = true
  root.add(g)

  // 1. Burning cargo stashes on the quay at the F2 sprite spots (-0.4, +-5.2).
  for (const fz of [5.2, -5.2]) {
    const bx = -0.4
    const by = QUAY.top
    addBox(g, 0.78, 0.5, 0.56, pal.charDark, bx, by + 0.25, fz, { ry: 0.2 })
    addBox(g, 0.66, 0.42, 0.5, pal.charDark, bx + 0.1, by + 0.71, fz + 0.05, { ry: -0.15 })
    addBox(g, 0.7, 0.36, 0.5, pal.charDark, bx + 0.85, by + 0.18, fz - 0.1, { ry: 0.35 })
    addFlames(g, pal, bx, by + 0.15, fz, 1.0)
  }

  // 2. Burning timber storehouse in the open yard where the modern garden hides in L0-3 (x 6.4..12.2, z -4.8..4.8).
  const yardY = PAD_TOP
  const yardX = 8.9
  const yardZ = 0.3
  const burnPosts: Array<[number, number, number, number, number]> = [
    [7.4, 1.5, -0.9, 0.08, 0.12], [10.1, 1.2, -0.9, -0.1, 0.1],
    [7.4, 1.15, 1.35, 0.1, -0.12], [10.0, 1.75, 1.3, -0.06, 0.15],
  ]
  for (const [px, ph, pz, tiltX, tiltZ] of burnPosts) {
    const bottom = yardY - 0.12
    const h = ph + 0.16
    addCyl(g, 0.11, 0.14, h, 6, pal.charDark, px, bottom + h * 0.5, pz, { rx: tiltX, rz: tiltZ, cast: false })
  }
  addBox(g, 3.0, 0.12, 0.14, pal.charDark, yardX, yardY + 0.45, yardZ - 1.2, { rz: 0.04 })
  addBox(g, 3.0, 0.12, 0.14, pal.charDark, yardX, yardY + 0.32, yardZ + 1.0, { rz: -0.07 })
  // Collapsed roof slabs resting from standing post tops down onto ground debris (no floating edges).
  const slabTopX = 10.0
  const slabTopY = yardY + 1.75
  const slabTopZ = 1.3
  const slabLen = 2.7
  const slabAng = 0.66
  const dx = Math.cos(slabAng) * slabLen * 0.5
  const dy = Math.sin(slabAng) * slabLen * 0.5
  addBox(g, slabLen, 0.13, 1.8, pal.charDark, slabTopX - dx, slabTopY - dy + 0.03, slabTopZ, { rz: slabAng })
  addBox(g, 2.1, 0.12, 1.5, pal.charDark, 8.2, yardY + 0.78, 0.1, { rz: 0.9 })
  // Charred debris on the pad under the fallen roof edge.
  addBox(g, 1.1, 0.26, 1.5, pal.charDark, slabTopX - dx * 2 - 0.05, yardY + 0.13, slabTopZ - 0.1, { ry: 0.2 })
  addBox(g, 2.4, 0.28, 0.5, pal.charDark, yardX, yardY + 0.14, yardZ + 0.2, { ry: -0.12 })
  for (const [fx, fz, fs] of [[8.5, 0.2, 1.25], [9.4, -0.5, 0.95], [7.9, 0.9, 0.8]] as Array<[number, number, number]>) {
    addFlames(g, pal, fx, yardY + 0.15, fz, fs)
  }

  // 3. Fleeing figures with bundles on quay, boardwalk and pad (never inside halls).
  buildFleeingFigure(g, pal, -3.2, QUAY.top, 3.0, -Math.PI / 2, pal.clothIndigo)
  buildFleeingFigure(g, pal, 1.6, QUAY.top, 8.2, -Math.PI / 2 + 0.3, pal.clothBrown)
  buildFleeingFigure(g, pal, 5.55, WALK_TOP, 11.4, 0.0, pal.clothCrimson)
  buildFleeingFigure(g, pal, 9.8, PAD_TOP, 3.4, 0.4, pal.clothTeal)
  buildFleeingFigure(g, pal, 12.6, WALK_TOP, 32.5, 0.0, pal.clothOffWhite)

  // 4. Small boats pushed off into the river, passengers aboard.
  buildEscapeBoat(g, mats, pal, -10.7, 4.7, -0.2, [
    { lx: -0.55, lz: 0.12, cloth: pal.clothIndigo },
    { lx: -0.1, lz: -0.18, cloth: pal.clothCrimson },
  ])
  buildEscapeBoat(g, mats, pal, -12.6, -4.3, 0.35, [
    { lx: 0.35, lz: 0.05, cloth: pal.clothBrown },
  ])

  // 5. Smoke pall blobs above the fires and embers.
  for (const [sx, sy, sz, ss] of [
    [8.9, yardY + 3.0, 0.3, 1.7], [9.6, yardY + 4.3, 1.0, 1.4], [8.2, yardY + 4.0, -0.4, 1.3],
    [-0.4, QUAY.top + 3.1, 5.2, 1.35], [-0.4, QUAY.top + 4.4, 5.0, 1.15],
    [-0.4, QUAY.top + 3.1, -5.2, 1.35], [-0.4, QUAY.top + 4.4, -5.0, 1.15],
  ] as Array<[number, number, number, number]>) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.85, 7, 5), pal.smoke)
    puff.position.set(sx, sy, sz)
    puff.scale.set(ss, ss * 0.82, ss)
    g.add(puff)
  }
  const emberM: THREE.Matrix4[] = []
  for (let i = 0; i < 34; i++) {
    const atYard = i < 20
    const cx = atYard ? yardX : -0.4
    const cz = atYard ? yardZ : (i % 2 === 0 ? 5.2 : -5.2)
    const base = atYard ? yardY : QUAY.top
    const h1 = hash2(i, 1.7)
    const h2 = hash2(i, 5.3)
    emberM.push(mat4([cx + (h1 - 0.5) * 3.4, base + 0.5 + h2 * 2.6, cz + (h2 - 0.5) * 2.4], [0.06, 0.06, 0.06]))
  }
  g.add(makeInstanced(UNIT_BOX, pal.ember, emberM))

  g.traverse((o: THREE.Object3D) => {
    o.userData.detailState = L0_LAYOUT.fireState
    o.userData.dynamic = true
    const mesh = o as unknown as THREE.Mesh
    if (mesh.isMesh) {
      mesh.castShadow = false
      mesh.receiveShadow = false
    }
  })
}

// --- Entry point ---

export function buildJapaneseVillageDetail(
  root: THREE.Object3D, parts: PartsMap, mats: ArchitectureMaterials, shuinsen: THREE.Object3D,
): void {
  const pal = createL0Palette()
  const settlement = new THREE.Group()
  settlement.name = "l0SettlementDetail"
  root.add(settlement)
  addPart(parts, "settlement", settlement)

  buildMainPad(settlement, pal)
  buildQuay(settlement, mats, pal)
  buildJetty(settlement, mats, pal, 7.2, -18.0, true)
  buildJetty(settlement, mats, pal, -9.8, -14.8, false)
  buildCanal(settlement, mats, pal)
  buildWalkways(settlement, mats, pal)
  buildAllHouses(settlement, mats, pal)
  buildHall(settlement, mats, pal, PAD_TOP)
  // Stone path from the garden's east exit to the hall steps (stays visible in L0-3).
  addBox(settlement, 0.85, 0.14, 1.5, pal.stonePale, 12.625, PAD_TOP + 0.01, 0, { receive: true })
  buildGroves(settlement, mats, pal)
  buildVillagers(settlement, mats, pal)
  buildPortugueseFlag(settlement, mats, pal)

  buildModernMemorial(root, parts, mats, pal)
  buildShipDetail(shuinsen, mats, pal)
  buildFireState(root, mats, pal)
}



