// Hero Slice 3 (L3 Pom Phet): atomic detail additions for rampart, embrasures and waterfront.
// Called from buildPomPhet before part boxes / merge snapshot; every top-level group is registered in root.userData.parts.
import * as THREE from "three"
import {
  createChineseTieredRoof,
  createDetailedTradingShip,
  createThatchedRoof,
  type ArchitectureMaterials,
} from "./architecture"
import { hash2 } from "./noise"
import { getTerrainHeight, LANDMARK_PADS } from "./riverSDF"

type PartsMap = Record<string, THREE.Object3D[]>

// Root transform kept from the live Pom Phet builder (x/z/rotation unchanged). Root Y uses the actual ground pad
// height (LANDMARK_PADS h = 2.4) so the rampart foot rests on the pad/apron at local y 0 (world 2.4) above the
// water plane (world 0); the 5.6 m walkway sits at world 8.0 and the R3 sentries at local y 5.6 stay grounded.
const PAD_H = LANDMARK_PADS.find((p) => p.x === 44 && p.z === -15)?.h ?? 2.4
export const L3_ROOT = { x: 44, y: PAD_H, z: -15, rotY: Math.PI * 0.24, deckY: 5.6 } as const

const ROOT_X = L3_ROOT.x
const ROOT_Y = L3_ROOT.y
const ROOT_Z = L3_ROOT.z
const ROOT_ROT = L3_ROOT.rotY
const COS_R = Math.cos(ROOT_ROT)
const SIN_R = Math.sin(ROOT_ROT)

function localGroundY(lx: number, lz: number): number {
  const gx = ROOT_X + lx * COS_R + lz * SIN_R
  const gz = ROOT_Z - lx * SIN_R + lz * COS_R
  return getTerrainHeight(gx, gz) - ROOT_Y
}

const WATER_Y = -ROOT_Y
const DECK_Y = L3_ROOT.deckY
const R_DECK = 13.5
const BATTER_RAD = THREE.MathUtils.degToRad(9)
const BATTER_TAN = Math.tan(BATTER_RAD)
const COS30 = Math.cos(Math.PI / 6)
const APOTHEM_DECK = R_DECK * COS30
const SPLIT_Y = 2.4
const BASE_PANEL_BOTTOM = 0.0
const BASE_PANEL_TOP = SPLIT_Y
const UPPER_PANEL_TOP = 5.0
const APRON_TOP_R = 20.0
const APRON_BOT_R = 23.4
const R_INNER = 6.6
const FACE_ANGLES = [30, 90, 150, 210, 270, 330].map((deg) => THREE.MathUtils.degToRad(deg))
const RIVER_FACE_IDX = [0, 1, 4, 5]
const GATE_FACE_IDX = [2, 3]
const GATE_S: Record<number, number> = { 2: 4.5, 3: -4.5 }

function apothemAt(y: number): number {
  return APOTHEM_DECK + (DECK_Y - y) * BATTER_TAN
}

function radiusAt(y: number): number {
  return apothemAt(y) / COS30
}

function faceBase(angle: number, apothem: number, y: number): THREE.Matrix4 {
  const m = new THREE.Matrix4().makeRotationY(angle)
  m.setPosition(Math.sin(angle) * apothem, y, Math.cos(angle) * apothem)
  return m
}

function localMatrix(p: [number, number, number], r?: [number, number, number], s?: [number, number, number]): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(p[0], p[1], p[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0)),
    new THREE.Vector3(s ? s[0] : 1, s ? s[1] : 1, s ? s[2] : 1),
  )
}

function faceMatrix(angle: number, s: number, actualY: number, yRef: number, zLocal: number, r?: [number, number, number], sc?: [number, number, number]): THREE.Matrix4 {
  const base = faceBase(angle, apothemAt(yRef), yRef)
  return base.multiply(localMatrix([s, actualY - yRef, zLocal], r, sc))
}

// Point on the battered outer face (out is measured along the face normal).
function onFace(angle: number, s: number, actualY: number, yRef: number, out = 0): THREE.Matrix4 {
  const z = -(actualY - yRef) * BATTER_TAN + out
  return faceMatrix(angle, s, actualY, yRef, z)
}

// Coordinate frame lying on the battered face at (s, actualY) with local Z = face normal and origin at the surface.
function onTiltedFace(angle: number, s: number, actualY: number, yRef: number, out = 0): THREE.Matrix4 {
  return onFace(angle, s, actualY, yRef, out).multiply(localMatrix([0, 0, 0], [-BATTER_RAD, 0, 0]))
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

function meshAt(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  m: THREE.Matrix4,
  castShadow = false,
  receiveShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat)
  m.decompose(mesh.position, mesh.quaternion, mesh.scale)
  mesh.castShadow = castShadow
  mesh.receiveShadow = receiveShadow
  return mesh
}

function boxMeshAt(
  w: number, h: number, d: number,
  mat: THREE.Material,
  p: [number, number, number],
  r?: [number, number, number],
  castShadow = false,
  receiveShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  mesh.position.set(p[0], p[1], p[2])
  if (r) mesh.rotation.set(r[0], r[1], r[2])
  mesh.castShadow = castShadow
  mesh.receiveShadow = receiveShadow
  return mesh
}

function addPart(parts: PartsMap, id: string, ...objects: THREE.Object3D[]): void {
  const list = parts[id] ?? []
  for (const obj of objects) list.push(obj)
  parts[id] = list
}

type L3Palette = {
  brickPanel: THREE.MeshStandardMaterial
  lateritePanel: THREE.MeshStandardMaterial
  soot: THREE.MeshStandardMaterial
  lossPocket: THREE.MeshStandardMaterial
  algae: THREE.MeshStandardMaterial
  weed: THREE.MeshStandardMaterial
  stain: THREE.MeshStandardMaterial
  thatch: THREE.MeshStandardMaterial
  bamboo: THREE.MeshStandardMaterial
  apronEarth: THREE.MeshStandardMaterial
  thatchHouse: THREE.MeshStandardMaterial
  mud: THREE.MeshStandardMaterial
  cartWood: THREE.MeshStandardMaterial
  jar: THREE.MeshStandardMaterial
  sack: THREE.MeshStandardMaterial
  bronzeDark: THREE.MeshStandardMaterial
  confluenceMud: THREE.MeshBasicMaterial
  confluenceGreen: THREE.MeshBasicMaterial
  confluenceFoam: THREE.MeshBasicMaterial
}

function createPalette(mats: ArchitectureMaterials): L3Palette {
  const brickPanel = mats.sharedBrickMat.clone()
  brickPanel.color.setHex(0xc98262)
  const lateritePanel = mats.sharedLateriteMat.clone()
  lateritePanel.color.setHex(0xb56a4f)
  return {
    brickPanel,
    lateritePanel,
    soot: new THREE.MeshStandardMaterial({ color: 0x0c0a08, roughness: 1, metalness: 0, side: THREE.DoubleSide }),
    lossPocket: new THREE.MeshStandardMaterial({ color: 0x3b2a21, roughness: 0.98, metalness: 0 }),
    algae: new THREE.MeshStandardMaterial({ color: 0x3d4b2d, roughness: 1, metalness: 0 }),
    weed: new THREE.MeshStandardMaterial({ color: 0x4c5f2e, roughness: 0.95, metalness: 0, side: THREE.DoubleSide }),
    stain: new THREE.MeshStandardMaterial({ color: 0x39352f, roughness: 0.96, metalness: 0 }),
    thatch: new THREE.MeshStandardMaterial({ color: 0x7f6c44, roughness: 0.95, metalness: 0 }),
    bamboo: new THREE.MeshStandardMaterial({ color: 0xb59a62, roughness: 0.82, metalness: 0 }),
    apronEarth: new THREE.MeshStandardMaterial({ color: 0x6d5b3e, roughness: 0.96, metalness: 0 }),
    thatchHouse: new THREE.MeshStandardMaterial({ color: 0x8a7446, roughness: 0.94, metalness: 0 }),
    mud: new THREE.MeshStandardMaterial({ color: 0x7a5a3f, roughness: 0.95, metalness: 0 }),
    cartWood: new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 0.88, metalness: 0 }),
    jar: new THREE.MeshStandardMaterial({ color: 0x5e3221, roughness: 0.5, metalness: 0.08 }),
    sack: new THREE.MeshStandardMaterial({ color: 0xa98f62, roughness: 0.92, metalness: 0 }),
    bronzeDark: new THREE.MeshStandardMaterial({ color: 0x6b5124, roughness: 0.55, metalness: 0.72 }),
    confluenceMud: new THREE.MeshBasicMaterial({ color: 0x8a6f4a, transparent: true, opacity: 0.15, depthWrite: false, side: THREE.DoubleSide }),
    confluenceGreen: new THREE.MeshBasicMaterial({ color: 0x3f6b55, transparent: true, opacity: 0.15, depthWrite: false, side: THREE.DoubleSide }),
    confluenceFoam: new THREE.MeshBasicMaterial({ color: 0xc3bca4, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
  }
}

type ArchHole = { s: number; sill: number; spring: number; r: number }

function buildHoledPanelGeometry(width: number, height: number, thickness: number, holes: ArchHole[]): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-width * 0.5, -height * 0.5)
  shape.lineTo(width * 0.5, -height * 0.5)
  shape.lineTo(width * 0.5, height * 0.5)
  shape.lineTo(-width * 0.5, height * 0.5)
  shape.closePath()
  for (const hole of holes) {
    const path = new THREE.Path()
    const bottom = hole.sill - height * 0.5
    const spring = hole.spring - height * 0.5
    path.moveTo(hole.s - hole.r, bottom)
    path.lineTo(hole.s + hole.r, bottom)
    path.lineTo(hole.s + hole.r, spring)
    path.absarc(hole.s, spring, hole.r, 0, Math.PI, false)
    path.lineTo(hole.s - hole.r, bottom)
    path.closePath()
    shape.holes.push(path)
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 10 })
  geo.translate(0, 0, -thickness)
  geo.computeVertexNormals()
  return geo
}

function addPanel(
  parent: THREE.Object3D,
  mat: THREE.Material,
  angle: number,
  apothem: number,
  yMid: number,
  tiltRad: number,
  width: number,
  height: number,
  thickness: number,
  holes: ArchHole[],
  castShadow = true,
): void {
  const geo = buildHoledPanelGeometry(width, height, thickness, holes)
  const m = faceBase(angle, apothem, yMid).multiply(localMatrix([0, 0, 0], [tiltRad, 0, 0]))
  const mesh = meshAt(geo, mat, m, castShadow, true)
  parent.add(mesh)
}

function buildRampart(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials, pal: L3Palette): void {
  const group = new THREE.Group()
  group.name = "l3Rampart"
  root.add(group)
  addPart(parts, "rampart", group)

  // --- Ground foundation: laterite/brick revetment apron + sloped riverbank ring around the fort base ---
  // Top at local y 0 (world 2.4 = ground pad); bottom at the waterline local y -2.4 (world 0). Nothing below water.
  const apronH = -WATER_Y
  const apronSideMat = mats.sharedLateriteMat
  const apronGeo = new THREE.CylinderGeometry(APRON_TOP_R, APRON_BOT_R, apronH, 6, 1, false)
  const apron = new THREE.Mesh(apronGeo, [apronSideMat, pal.apronEarth, apronSideMat])
  apron.position.y = WATER_Y + apronH * 0.5
  apron.receiveShadow = true
  group.add(apron)

  const apronR = (y: number): number => APRON_BOT_R + ((y - WATER_Y) / apronH) * (APRON_TOP_R - APRON_BOT_R)
  // Retaining lip/coping around the apron rim, masonry revetment block courses and a wet algae band at the waterline.
  const copingRing = new THREE.Mesh(
    new THREE.CylinderGeometry(APRON_TOP_R + 0.14, APRON_TOP_R + 0.14, 0.3, 6, 1, true),
    mats.sharedBrickMat,
  )
  copingRing.position.y = 0.12
  copingRing.receiveShadow = true
  group.add(copingRing)
  const limeEdge = new THREE.Mesh(
    new THREE.CylinderGeometry(APRON_TOP_R + 0.2, APRON_TOP_R + 0.2, 0.12, 6, 1, true),
    mats.stuccoAgedMat,
  )
  limeEdge.position.y = 0.3
  group.add(limeEdge)
  const algaeEdge = new THREE.Mesh(
    new THREE.CylinderGeometry(apronR(-1.35) + 0.05, apronR(WATER_Y + 0.03) + 0.05, 1.35, 6, 1, true),
    pal.algae,
  )
  algaeEdge.position.y = WATER_Y + 0.03 + 1.35 * 0.5
  group.add(algaeEdge)
  const revetM: THREE.Matrix4[] = []
  const revetWeedM: THREE.Matrix4[] = []
  for (let i = 0; i < 96; i++) {
    const fi = i % 6
    const ang = FACE_ANGLES[fi]
    const s = (hash2(i, 4.3) - 0.5) * (apronR(-0.9) * 1.45)
    const y = -2.15 + (i % 4) * 0.55 + hash2(i, 2.7) * 0.18
    const rOut = apronR(y) * COS30 + 0.05
    const posX = Math.sin(ang) * rOut + Math.cos(ang) * s
    const posZ = Math.cos(ang) * rOut - Math.sin(ang) * s
    const w = 0.75 + hash2(i, 6.1) * 0.5
    revetM.push(localMatrix([posX, y, posZ], [0, ang, (hash2(i, 8.2) - 0.5) * 0.08], [w, 0.36 + hash2(i, 3.5) * 0.12, 0.32]))
    if (i % 3 === 0) {
      const rW = apronR(WATER_Y + 0.18) * COS30 + 0.2
      const rr = rW + (hash2(i, 5.1) - 0.5) * 0.5
      const wh = 0.55 + hash2(i, 9.1) * 0.5
      revetWeedM.push(localMatrix([Math.sin(ang) * rr + Math.cos(ang) * s, WATER_Y + wh * 0.5 + 0.02, Math.cos(ang) * rr - Math.sin(ang) * s], [(hash2(i, 1.9) - 0.5) * 0.3, ang, (hash2(i, 7.3) - 0.5) * 0.3], [0.07, wh, 0.07]))
    }
  }
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), mats.sharedLateriteMat, revetM))
  group.add(makeInstanced(new THREE.ConeGeometry(0.8, 1, 4), pal.weed, revetWeedM))

  const baseCore = new THREE.Mesh(new THREE.CylinderGeometry(10.6, 10.9, BASE_PANEL_TOP - BASE_PANEL_BOTTOM, 6), pal.soot)
  baseCore.position.y = (BASE_PANEL_TOP + BASE_PANEL_BOTTOM) * 0.5
  group.add(baseCore)

  const upperCore = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, UPPER_PANEL_TOP - SPLIT_Y, 6), pal.soot)
  upperCore.position.y = (UPPER_PANEL_TOP + SPLIT_Y) * 0.5
  group.add(upperCore)

  const yMidBase = (BASE_PANEL_BOTTOM + BASE_PANEL_TOP) * 0.5
  const yMidUpper = (SPLIT_Y + UPPER_PANEL_TOP) * 0.5
  const baseW = 2 * apothemAt(BASE_PANEL_BOTTOM) / Math.sqrt(3) + 0.2
  const upperW = 2 * apothemAt(SPLIT_Y) / Math.sqrt(3) + 0.2

  const lowerArchS = [-5.1, -1.7, 1.7, 5.1]
  const lowerHoles: ArchHole[] = lowerArchS.map((s) => ({ s, sill: 0.62, spring: 1.17, r: 0.55 }))
  const upperArchS = [-3.1, 3.1]
  const upperHoles: ArchHole[] = upperArchS.map((s) => ({ s, sill: 2.95 - SPLIT_Y, spring: 3.75 - SPLIT_Y, r: 0.85 }))

  for (const fi of [0, 1, 2, 3, 4, 5]) {
    const ang = FACE_ANGLES[fi]
    const isRiver = RIVER_FACE_IDX.includes(fi)
    addPanel(group, pal.lateritePanel, ang, apothemAt(yMidBase), yMidBase, -BATTER_RAD, baseW, BASE_PANEL_TOP - BASE_PANEL_BOTTOM, 0.9, isRiver ? lowerHoles : [])
    const upperHolesForFace = isRiver ? upperHoles : []
    addPanel(group, pal.brickPanel, ang, apothemAt(yMidUpper), yMidUpper, -BATTER_RAD, upperW, UPPER_PANEL_TOP - SPLIT_Y, 0.9, upperHolesForFace)
  }

  // Walkway deck slab at 5.6 (world 8.0): solid hex, top surface carries the R3 sentries/cannonballs/casks.
  const deck = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusAt(DECK_Y), radiusAt(UPPER_PANEL_TOP), DECK_Y - UPPER_PANEL_TOP, 6),
    mats.sharedBrickMat,
  )
  deck.position.y = (DECK_Y + UPPER_PANEL_TOP) * 0.5
  deck.castShadow = true
  deck.receiveShadow = true
  group.add(deck)

  // Stained lime string courses around the hex (split line and below the upper arch sills).
  const addRing = (yBot: number, yTop: number, mat: THREE.Material, out: number, cast = false): void => {
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(radiusAt(yTop) + out / COS30, radiusAt(yBot) + out / COS30, yTop - yBot, 6, 1, true),
      mat,
    )
    ring.position.y = (yBot + yTop) * 0.5
    ring.castShadow = cast
    ring.receiveShadow = true
    group.add(ring)
  }
  addRing(SPLIT_Y - 0.02, SPLIT_Y + 0.16, mats.stuccoAgedMat, 0.035)
  addRing(2.74, 2.88, mats.stuccoAgedMat, 0.03)

  // Loss pockets (irregular dark laterite scars) and algae streaks on the base faces.
  const pocketM: THREE.Matrix4[] = []
  const seaweedM: THREE.Matrix4[] = []
  for (let i = 0; i < 54; i++) {
    const fi = [0, 1, 4, 5, 0, 1, 4, 5, 2, 3][i % 10]
    const ang = FACE_ANGLES[fi]
    const s = (hash2(i, 3.1) - 0.5) * 11.5
    const y = 0.15 + hash2(i, 7.3) * 2.05
    const nearLowerArch = lowerArchS.some((ls) => Math.abs(s - ls) < 0.85 && y < 1.8)
    if (nearLowerArch) continue
    const w = 0.22 + hash2(i, 1.7) * 0.5
    const h = 0.14 + hash2(i, 5.9) * 0.26
    pocketM.push(onFace(ang, s, y, yMidBase, 0.045).multiply(localMatrix([0, 0, 0], [0, 0, (hash2(i, 2.2) - 0.5) * 0.5], [w, h, 0.06])))
    if (i < 30) {
      seaweedM.push(onFace(ang, s + 0.5, 0.12 + hash2(i, 9.4) * 0.8, yMidBase, 0.055).multiply(localMatrix([0, 0, 0], [0, 0, 0], [0.09 + hash2(i, 4.4) * 0.08, 0.4 + hash2(i, 6.3) * 0.45, 0.05])))
    }
  }
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.lossPocket, pocketM))
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.algae, seaweedM))

  // Weeds: reeds at the waterline foot and tufts in the laterite joints / deck cracks.
  const weedM: THREE.Matrix4[] = []
  const bladeGeo = new THREE.ConeGeometry(0.7, 1, 4)
  for (let i = 0; i < 96; i++) {
    const fi = [0, 1, 4, 5, 2, 3][i % 6]
    const ang = FACE_ANGLES[fi]
    const atWater = i < 44
    const s = (hash2(i, 2.9) - 0.5) * 11.8
    const y = atWater ? 0.08 + hash2(i, 8.1) * 0.35 : 0.55 + hash2(i, 8.1) * 1.65
    const out = atWater ? 0.16 : 0.08
    const h = 0.22 + hash2(i, 5.2) * 0.42
    const m = onFace(ang, s, y, atWater ? yMidBase : yMidBase, out)
      .multiply(localMatrix([0, h * 0.5, 0], [(hash2(i, 3.3) - 0.5) * 0.35, hash2(i, 6.6) * 3, (hash2(i, 4.1) - 0.5) * 0.35], [0.05 + hash2(i, 1.1) * 0.03, h, 0.05]))
    weedM.push(m)
  }
  // Tufts along the landward foot and deck edges.
  for (let i = 0; i < 36; i++) {
    const ang = FACE_ANGLES[i % 6]
    const s = (hash2(i + 200, 3.7) - 0.5) * 11.5
    const y = DECK_Y + (i % 2 === 0 ? 0.05 : 0.05)
    const r = radiusAt(DECK_Y) - 0.35 - hash2(i + 200, 1.3) * 0.5
    const pos = new THREE.Vector3(Math.sin(ang) * r + Math.cos(ang) * s, y, Math.cos(ang) * r - Math.sin(ang) * s)
    const h = 0.16 + hash2(i + 200, 4.9) * 0.26
    weedM.push(localMatrix([pos.x, pos.y + h * 0.5, pos.z], [(hash2(i, 2.2) - 0.5) * 0.3, hash2(i, 6.1) * 3, (hash2(i, 3.3) - 0.5) * 0.3], [0.045, h, 0.045]))
  }
  group.add(makeInstanced(bladeGeo, pal.weed, weedM))

  // Exposed projecting brick courses on the brick faces (chipped masonry texture).
  const brickM: THREE.Matrix4[] = []
  for (let i = 0; i < 110; i++) {
    const fi = [0, 1, 4, 5, 0, 1, 4, 5, 2, 3][i % 10]
    const ang = FACE_ANGLES[fi]
    const s = (hash2(i, 4.7) - 0.5) * 11.6
    const y = 2.55 + hash2(i, 9.2) * 2.3
    const nearUpper = RIVER_FACE_IDX.includes(fi) && upperArchS.some((us) => Math.abs(s - us) < 1.25 && y > 2.75 && y < 4.75)
    if (nearUpper) continue
    brickM.push(onFace(ang, s, y, yMidUpper, 0.06).multiply(localMatrix([0, 0, 0], [0, 0, (hash2(i, 6.3) - 0.5) * 0.06], [0.35 + hash2(i, 2.4) * 0.25, 0.11, 0.16])))
  }
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), mats.sharedBrickMat, brickM))

  // Low outer parapet curb (all six faces) + 8 chipped merlon spans on the river faces.
  const brickBoxM: THREE.Matrix4[] = []
  const stoneCapM: THREE.Matrix4[] = []
  for (let fi = 0; fi < 6; fi++) {
    const ang = FACE_ANGLES[fi]
    const parapetH = 0.34
    const ap = APOTHEM_DECK - 0.3
    brickBoxM.push(faceBase(ang, ap, DECK_Y + parapetH * 0.5).multiply(localMatrix([0, 0, 0], undefined, [R_DECK - 0.7, parapetH, 0.52])))
    stoneCapM.push(faceBase(ang, ap, DECK_Y + parapetH + 0.045).multiply(localMatrix([0, 0, 0], undefined, [R_DECK - 0.62, 0.09, 0.62])))
  }
  const merlonHeights = [1.26, 1.12, 1.3, 1.16, 1.22, 1.08, 1.28, 1.18]
  let merlonIndex = 0
  for (const fi of RIVER_FACE_IDX) {
    const ang = FACE_ANGLES[fi]
    for (const side of [-1, 1]) {
      const baseS = side * 5.32
      const spanW = 2.2
      const ap = APOTHEM_DECK - 0.32
      const height = merlonHeights[merlonIndex % merlonHeights.length]
      const sliceDefs: Array<[number, number, number]> = [
        [-spanW * 0.32, spanW * 0.36, height * 0.72],
        [0.02, spanW * 0.42, height],
        [spanW * 0.33, spanW * 0.34, height * 0.62 + (hash2(merlonIndex, 2.1) > 0.5 ? 0.18 : 0)],
      ]
      for (const [off, sw, sh] of sliceDefs) {
        const chipDrop = hash2(merlonIndex * 7 + off * 3, 4.2) > 0.62 ? 0.16 : 0
        const hh = Math.max(0.62, sh - chipDrop)
        brickBoxM.push(faceBase(ang, ap, DECK_Y + hh * 0.5).multiply(localMatrix([baseS + off, 0, 0], undefined, [sw, hh, 0.52])))
      }
      // A single loose chunk sitting on the deck beside the chipped merlon.
      const chunky = 0.16 + hash2(merlonIndex, 6.1) * 0.1
      brickBoxM.push(faceBase(ang, ap - 0.9 - hash2(merlonIndex, 3.3) * 0.4, DECK_Y + chunky * 0.5).multiply(localMatrix([baseS - side * (0.6 + hash2(merlonIndex, 8.2) * 0.7), 0, 0], [0, hash2(merlonIndex, 7.7) * 1.2, 0], [chunky * 1.5, chunky, chunky])))
      merlonIndex++
    }
  }

  // Low enclosure wall (kamphaeng kaeo, NOT glass) on the inner hex: 0.95 m high with a pale coping,
  // split on the landward face (150 deg) to give access to the cavalier tower.
  const innerWallH = 0.95
  for (let fi = 0; fi < 6; fi++) {
    const ang = FACE_ANGLES[fi]
    const ap = R_INNER * COS30
    if (fi === 2) {
      const segLen = (R_INNER - 1.7) * 0.5
      for (const sgn of [-1, 1]) {
        const cx = sgn * (0.85 + segLen * 0.5)
        brickBoxM.push(faceBase(ang, ap, DECK_Y + innerWallH * 0.5).multiply(localMatrix([cx, 0, 0], undefined, [segLen, innerWallH, 0.5])))
        stoneCapM.push(faceBase(ang, ap, DECK_Y + innerWallH + 0.055).multiply(localMatrix([cx, 0, 0], undefined, [segLen + 0.08, 0.11, 0.62])))
      }
    } else {
      brickBoxM.push(faceBase(ang, ap, DECK_Y + innerWallH * 0.5).multiply(localMatrix([0, 0, 0], undefined, [R_INNER - 0.06, innerWallH, 0.5])))
      stoneCapM.push(faceBase(ang, ap, DECK_Y + innerWallH + 0.055).multiply(localMatrix([0, 0, 0], undefined, [R_INNER + 0.02, 0.11, 0.62])))
    }
  }

  // Cavalier tower inside the enclosure (hexagonal lookout) on the deck.
  const cavaBaseY = DECK_Y
  const cavaR = 2.25
  const cavaGeo = new THREE.CylinderGeometry(cavaR * 0.96, cavaR, 1.15, 6)
  const cavaLower = new THREE.Mesh(cavaGeo, mats.sharedLateriteMat)
  cavaLower.position.y = cavaBaseY + 1.15 * 0.5
  cavaLower.castShadow = true
  cavaLower.receiveShadow = true
  group.add(cavaLower)
  const cavaUpper = new THREE.Mesh(new THREE.CylinderGeometry(cavaR * 0.92, cavaR * 0.96, 2.0, 6), mats.sharedBrickMat)
  cavaUpper.position.y = cavaBaseY + 1.15 + 1.0
  cavaUpper.castShadow = true
  cavaUpper.receiveShadow = true
  group.add(cavaUpper)
  const cavaCorbel = new THREE.Mesh(new THREE.CylinderGeometry(cavaR * 1.16, cavaR * 0.94, 0.3, 6), mats.sharedBrickMat)
  cavaCorbel.position.y = cavaBaseY + 3.15 + 0.15
  cavaCorbel.castShadow = true
  group.add(cavaCorbel)
  const cavaCap = new THREE.Mesh(new THREE.CylinderGeometry(cavaR * 1.16, cavaR * 1.16, 0.14, 6), mats.stuccoAgedMat)
  cavaCap.position.y = cavaBaseY + 3.45 + 0.07
  group.add(cavaCap)
  // Cavalier door facing the enclosure opening (150 deg) + slit windows.
  const cavaDoorAng = FACE_ANGLES[2]
  const cavaDoorM: THREE.Matrix4[] = []
  const cavaSlitM: THREE.Matrix4[] = []
  for (let i = 0; i < 6; i++) {
    const ang = i * Math.PI / 3 + Math.PI / 6
    const rr = cavaR * 1.17
    const px = Math.sin(ang) * rr
    const pz = Math.cos(ang) * rr
    const hM = 0.55 + (i % 2 === 0 ? 0.1 : 0)
    cavaDoorM.push(localMatrix([px, cavaBaseY + 3.45 + hM * 0.5, pz], [0, ang, 0], [i === 0 ? 1.4 : 1.05, hM, 0.36]))
  }
  for (const sy of [1.5, 2.45]) {
    const rr = (cavaR * 0.96) - (sy - 1.15) * 0.02
    const p = new THREE.Vector3(Math.sin(cavaDoorAng + Math.PI) * rr, cavaBaseY + sy, Math.cos(cavaDoorAng + Math.PI) * rr)
    cavaSlitM.push(localMatrix([p.x, p.y, p.z], [0, cavaDoorAng, 0], [0.34, 0.55, 0.12]))
  }
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), mats.sharedBrickMat, cavaDoorM, true, true))
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.soot, cavaSlitM))
  // Dark door recess and pale surround on the cavalier base.
  const cavaDoorPos = new THREE.Vector3(Math.sin(cavaDoorAng) * (cavaR + 0.05), cavaBaseY + 1.05, Math.cos(cavaDoorAng) * (cavaR + 0.05))
  group.add(boxMeshAt(1.0, 1.85, 0.14, mats.stuccoAgedMat, [cavaDoorPos.x, cavaDoorPos.y, cavaDoorPos.z], [0, cavaDoorAng, 0]))
  const cavaRecess = new THREE.Vector3(Math.sin(cavaDoorAng) * (cavaR + 0.09), cavaBaseY + 1.02, Math.cos(cavaDoorAng) * (cavaR + 0.09))
  group.add(boxMeshAt(0.72, 1.6, 0.12, pal.soot, [cavaRecess.x, cavaRecess.y, cavaRecess.z], [0, cavaDoorAng, 0]))

  // Rear vault gates (pratu chong kudi) at deck level on the two landward faces, with projecting stairs.
  const gatePanelM: THREE.Matrix4[] = []
  for (const fi of GATE_FACE_IDX) {
    const ang = FACE_ANGLES[fi]
    const gs = GATE_S[fi]
    const wallBot = DECK_Y - 0.05
    const wallTop = DECK_Y + 2.75
    const gh = wallTop - wallBot
    const gateHole: ArchHole = { s: gs, sill: 0.05, spring: 1.45, r: 0.85 }
    const panelW = 3.6
    addPanel(group, pal.brickPanel, ang, APOTHEM_DECK - 0.42, (wallBot + wallTop) * 0.5, 0, panelW, gh, 0.62, [gateHole])
    // pale plaster surround + dark reveal
    const springY = DECK_Y + 1.4
    const out = APOTHEM_DECK - 0.42
    const surroundGeo = new THREE.TorusGeometry(1.02, 0.085, 6, 14, Math.PI)
    group.add(meshAt(surroundGeo, mats.stuccoAgedMat, faceBase(ang, out + 0.34, springY).multiply(localMatrix([gs, 0, 0], undefined, [1, 1, 1])), false, false))
    // side piers shadow strips inside gate reveal
    for (const sgn of [-1, 1]) {
      const reveal = faceBase(ang, out, springY - 0.2).multiply(localMatrix([gs + sgn * 0.72, 0, -0.62], undefined, [0.16, 2.4, 0.12]))
      gatePanelM.push(reveal)
    }
    // coping cap on the gatehouse
    stoneCapM.push(faceBase(ang, out, wallTop + 0.06).multiply(localMatrix([gs, 0, 0], undefined, [panelW + 0.24, 0.12, 0.72])))
    // open timber door leaf hinged on the outer pier
    const doorPos = [
      Math.sin(ang) * (out + 0.30) + Math.cos(ang) * (gs - 1.02),
      DECK_Y + 0.95,
      Math.cos(ang) * (out + 0.30) - Math.sin(ang) * (gs - 1.02),
    ] as [number, number, number]
    group.add(boxMeshAt(0.08, 1.86, 0.95, mats.darkTimberMat, doorPos, [0, ang + 0.85, 0], true))

    // Projecting stair flight from the gate down to the apron ground pad (local y 0; nothing below waterline).
    const stairWidth = 1.8
    const steps = 13
    const run = 5.2
    const rise = (DECK_Y - 0.08) / steps
    const padGeo = new THREE.BoxGeometry(stairWidth + 0.5, 0.12, run + 0.6)
    const padMat = faceBase(ang, APOTHEM_DECK + run * 0.5 + 0.1, 0.06).multiply(localMatrix([gs, 0, 0]))
    group.add(meshAt(padGeo, mats.sharedLateriteMat, padMat, false, true))

    for (let i = 0; i < steps; i++) {
      const topY = 0.08 + (i + 1) * rise
      const radial = APOTHEM_DECK + run - (i + 0.5) * (run / steps)
      const stepBox = new THREE.Mesh(new THREE.BoxGeometry(stairWidth, topY, run / steps + 0.05), mats.sharedLateriteMat)
      group.add(meshAt(stepBox.geometry, stepBox.material, faceBase(ang, radial, topY * 0.5).multiply(localMatrix([gs, 0, 0])), false, true))
    }
    const cheekLen = Math.hypot(run, DECK_Y - 0.08) + 0.15
    const cheekTilt = Math.atan2(DECK_Y - 0.08, run)
    for (const sgn of [-1, 1]) {
      const cheekGeo = new THREE.BoxGeometry(0.24, 0.75, cheekLen)
      const cheekMat = faceBase(ang, APOTHEM_DECK + run * 0.5, (DECK_Y + 0.08) * 0.5 + 0.12)
        .multiply(localMatrix([gs + sgn * (stairWidth * 0.5 + 0.13), 0, 0], [cheekTilt, 0, 0]))
      group.add(meshAt(cheekGeo, mats.sharedBrickMat, cheekMat, false, true))
    }
  }

  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), mats.sharedBrickMat, brickBoxM, true, true))
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), mats.stuccoAgedMat, stoneCapM, false, true))
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.soot, gatePanelM))

  // Connecting curtain walls + 3 extra bastions on the land side.
  const bastions: Array<{ from: [number, number]; to: [number, number]; r: number }> = [
    { from: [Math.sin(FACE_ANGLES[0]) * radiusAt(DECK_Y), Math.cos(FACE_ANGLES[0]) * radiusAt(DECK_Y)], to: [17, -13], r: 2.7 },
    { from: [0, -radiusAt(DECK_Y)], to: [-8, -23], r: 2.7 },
    { from: [0, -radiusAt(DECK_Y)], to: [10, -24.5], r: 2.7 },
  ]
  const bastionBrickM: THREE.Matrix4[] = []
  for (const b of bastions) {
    const dx = b.to[0] - b.from[0]
    const dz = b.to[1] - b.from[1]
    const len = Math.hypot(dx, dz)
    const ang = Math.atan2(dx, dz)
    const cx = (b.from[0] + b.to[0]) * 0.5
    const cz = (b.from[1] + b.to[1]) * 0.5
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.8, len), mats.sharedLateriteMat)
    lower.position.set(cx, 1.0, cz)
    lower.rotation.y = ang
    lower.castShadow = true
    lower.receiveShadow = true
    group.add(lower)
    const upper = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, len), mats.sharedBrickMat)
    upper.position.set(cx, 2.4 + 0.95, cz)
    upper.rotation.y = ang
    upper.castShadow = true
    upper.receiveShadow = true
    group.add(upper)
    // crenellation stubs along the curtain wall
    for (let k = -1; k <= 1; k++) {
      const t = (k + 0.5) / 3
      const px = b.from[0] + dx * t
      const pz = b.from[1] + dz * t
      bastionBrickM.push(localMatrix([px, 4.3 + 0.32, pz], [0, ang, 0], [1.15, 0.64, Math.max(0.9, len / 3 - 0.5)]))
    }
    const baseY = Math.min(0, localGroundY(b.to[0], b.to[1]) - 0.1)
    const towerLower = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.96, b.r, 2.5, 6), mats.sharedLateriteMat)
    towerLower.position.set(b.to[0], baseY + 2.5 * 0.5, b.to[1])
    towerLower.castShadow = true
    towerLower.receiveShadow = true
    group.add(towerLower)
    const towerUpper = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.9, b.r * 0.96, 2.4, 6), mats.sharedBrickMat)
    towerUpper.position.set(b.to[0], baseY + 2.5 + 1.2, b.to[1])
    towerUpper.castShadow = true
    towerUpper.receiveShadow = true
    group.add(towerUpper)
    const towerCap = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.95, b.r * 0.95, 0.14, 6), mats.stuccoAgedMat)
    towerCap.position.set(b.to[0], baseY + 4.9 + 0.07, b.to[1])
    group.add(towerCap)
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3 + Math.PI / 6
      const h = 0.5 + (k % 2) * 0.14
      bastionBrickM.push(localMatrix([b.to[0] + Math.sin(a) * b.r * 0.82, baseY + 4.97 + h * 0.5, b.to[1] + Math.cos(a) * b.r * 0.82], [0, a, 0], [1.15, h, 0.42]))
    }
  }
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), mats.sharedBrickMat, bastionBrickM, true, true))
}


function buildEmbrasures(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials, pal: L3Palette): void {
  const group = new THREE.Group()
  group.name = "l3Embrasures"
  root.add(group)
  addPart(parts, "embrasures", group)

  const yMidUpper = (SPLIT_Y + UPPER_PANEL_TOP) * 0.5
  const yMidBase = (BASE_PANEL_BOTTOM + BASE_PANEL_TOP) * 0.5
  const upperArchS = [-3.1, 3.1]
  const lowerArchS = [-5.1, -1.7, 1.7, 5.1]

  const upperVoussoirM: THREE.Matrix4[] = []
  const lowerVoussoirM: THREE.Matrix4[] = []
  const upperSurroundM: THREE.Matrix4[] = []
  const lowerSurroundM: THREE.Matrix4[] = []
  const upperLinerM: THREE.Matrix4[] = []
  const lowerLinerM: THREE.Matrix4[] = []
  const upperFloorM: THREE.Matrix4[] = []
  const lowerFloorM: THREE.Matrix4[] = []
  const upperEndM: THREE.Matrix4[] = []
  const lowerEndM: THREE.Matrix4[] = []
  const upperBarrelM: THREE.Matrix4[] = []
  const lowerBarrelM: THREE.Matrix4[] = []
  const upperCarriageM: THREE.Matrix4[] = []
  const lowerCarriageM: THREE.Matrix4[] = []
  const wheelM: THREE.Matrix4[] = []
  const railM: THREE.Matrix4[] = []
  const sootStainM: THREE.Matrix4[] = []
  const gunCarriageGeo = new THREE.BoxGeometry(1, 1, 1)

  for (const fi of RIVER_FACE_IDX) {
    const ang = FACE_ANGLES[fi]

    // --- Upper level: 8 semicircular through-vault embrasures (2 per river face) ---
    const ySpringU = 3.75
    const rU = 0.85
    const zSurfU = -(ySpringU - yMidUpper) * BATTER_TAN
    for (const s of upperArchS) {
      const Rv = rU + 0.14
      const n = 9
      for (let k = 0; k < n; k++) {
        const theta = Math.PI * (k + 0.5) / n
        const local = localMatrix(
          [Math.cos(theta) * Rv, Math.sin(theta) * Rv, 0],
          [0, 0, theta - Math.PI / 2],
          [0.32, 0.25, 0.18],
        )
        upperVoussoirM.push(onTiltedFace(ang, s, ySpringU, yMidUpper, 0.07).multiply(local))
      }
      upperSurroundM.push(onTiltedFace(ang, s, ySpringU, yMidUpper, 0.095))
      // Deep soot vault liner, floor, end wall.
      const linerCenterZ = zSurfU - 0.05 - 1.8
      upperLinerM.push(faceMatrix(ang, s, ySpringU, yMidUpper, linerCenterZ))
      upperFloorM.push(faceMatrix(ang, s, 2.95 - 0.07, yMidUpper, zSurfU - 0.08 - 1.8, undefined, [1.74, 0.14, 3.64]))
      upperEndM.push(faceMatrix(ang, s, 3.72, yMidUpper, zSurfU - 0.07 - 3.66, undefined, [1.78, 1.78, 0.1]))
      // Upper gun (puen saek, bronze silhouette) seated inside the vault, muzzle behind the mouth plane.
      upperBarrelM.push(faceMatrix(ang, s, 3.5, yMidUpper, zSurfU - 0.22 - 0.86))
      upperCarriageM.push(faceMatrix(ang, s, 3.13, yMidUpper, zSurfU - 0.96, undefined, [0.54, 0.32, 1.24]))
      for (const wx of [-0.31, 0.31]) {
        for (const wz of [-0.58, -1.42]) {
          wheelM.push(faceMatrix(ang, s + wx, 3.17, yMidUpper, zSurfU + wz, undefined, [1.0, 1.0, 1.0]))
        }
      }
      for (const rx of [-0.54, 0.54]) {
        railM.push(faceMatrix(ang, s + rx, 3.03, yMidUpper, zSurfU - 1.8, undefined, [0.1, 0.1, 2.8]))
      }
      sootStainM.push(onTiltedFace(ang, s - 0.42, 2.7, yMidUpper, 0.035).multiply(localMatrix([0, 0, 0], undefined, [0.13, 0.44, 0.03])))
      sootStainM.push(onTiltedFace(ang, s + 0.35, 2.75, yMidUpper, 0.035).multiply(localMatrix([0, 0, 0], undefined, [0.1, 0.32, 0.03])))
    }

    // --- Lower level: 16 wheeled-carriage openings (4 per river face) ---
    const ySpringL = 1.17
    const rL = 0.55
    const zSurfL = -(ySpringL - yMidBase) * BATTER_TAN
    for (const s of lowerArchS) {
      const Rv = rL + 0.11
      const n = 5
      for (let k = 0; k < n; k++) {
        const theta = Math.PI * (k + 0.5) / n
        const local = localMatrix(
          [Math.cos(theta) * Rv, Math.sin(theta) * Rv, 0],
          [0, 0, theta - Math.PI / 2],
          [0.24, 0.2, 0.14],
        )
        lowerVoussoirM.push(onTiltedFace(ang, s, ySpringL, yMidBase, 0.06).multiply(local))
      }
      lowerSurroundM.push(onTiltedFace(ang, s, ySpringL, yMidBase, 0.08))
      lowerLinerM.push(faceMatrix(ang, s, ySpringL, yMidBase, zSurfL - 0.04 - 1.0))
      lowerFloorM.push(faceMatrix(ang, s, 0.62 - 0.06, yMidBase, zSurfL - 0.04 - 1.0, undefined, [1.12, 0.12, 2.0]))
      lowerEndM.push(faceMatrix(ang, s, 1.14, yMidBase, zSurfL - 2.05, undefined, [1.14, 1.14, 0.1]))
      lowerBarrelM.push(faceMatrix(ang, s, 1.09, yMidBase, zSurfL - 0.16 - 0.63))
      lowerCarriageM.push(faceMatrix(ang, s, 0.93, yMidBase, zSurfL - 0.82, undefined, [0.62, 0.22, 0.92]))
      for (const wx of [-0.26, 0.26]) {
        for (const wz of [-0.52, -1.1]) {
          wheelM.push(faceMatrix(ang, s + wx, 0.8, yMidBase, zSurfL + wz, undefined, [0.82, 0.82, 0.82]))
        }
      }
      sootStainM.push(onTiltedFace(ang, s - 0.22, 0.38, yMidBase, 0.03).multiply(localMatrix([0, 0, 0], undefined, [0.11, 0.3, 0.025])))
    }
  }

  const voussoirGeo = new THREE.BoxGeometry(1, 1, 1)
  const upperSurroundGeo = new THREE.TorusGeometry(1.06, 0.085, 6, 16, Math.PI)
  const lowerSurroundGeo = new THREE.TorusGeometry(0.68, 0.06, 6, 14, Math.PI)
  const linerUpperGeo = new THREE.CylinderGeometry(0.81, 0.81, 3.6, 12, 1, true)
  linerUpperGeo.rotateX(Math.PI / 2)
  const linerLowerGeo = new THREE.CylinderGeometry(0.52, 0.52, 2.0, 10, 1, true)
  linerLowerGeo.rotateX(Math.PI / 2)
  const barrelUpperGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.7, 10)
  barrelUpperGeo.rotateX(Math.PI / 2)
  const barrelLowerGeo = new THREE.CylinderGeometry(0.085, 0.14, 1.25, 8)
  barrelLowerGeo.rotateX(Math.PI / 2)
  const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.1, 10)
  wheelGeo.rotateZ(Math.PI / 2)

  group.add(makeInstanced(voussoirGeo, mats.sharedBrickMat, upperVoussoirM))
  group.add(makeInstanced(voussoirGeo, mats.sharedBrickMat, lowerVoussoirM))
  group.add(makeInstanced(upperSurroundGeo, mats.stuccoAgedMat, upperSurroundM))
  group.add(makeInstanced(lowerSurroundGeo, mats.stuccoAgedMat, lowerSurroundM))
  group.add(makeInstanced(linerUpperGeo, pal.soot, upperLinerM))
  group.add(makeInstanced(linerLowerGeo, pal.soot, lowerLinerM))
  group.add(makeInstanced(gunCarriageGeo, pal.soot, upperFloorM))
  group.add(makeInstanced(gunCarriageGeo, pal.soot, lowerFloorM))
  group.add(makeInstanced(gunCarriageGeo, pal.soot, upperEndM))
  group.add(makeInstanced(gunCarriageGeo, pal.soot, lowerEndM))
  group.add(makeInstanced(barrelUpperGeo, mats.bronzeCannonMat, upperBarrelM))
  group.add(makeInstanced(barrelLowerGeo, mats.bronzeCannonMat, lowerBarrelM))
  group.add(makeInstanced(gunCarriageGeo, pal.cartWood, upperCarriageM))
  group.add(makeInstanced(gunCarriageGeo, pal.cartWood, lowerCarriageM))
  group.add(makeInstanced(wheelGeo, pal.cartWood, wheelM))
  group.add(makeInstanced(gunCarriageGeo, mats.darkTimberMat, railM))
  group.add(makeInstanced(gunCarriageGeo, pal.stain, sootStainM))

  // Cascabel knobs at the breech of each upper gun (small bronze spheres behind the barrel inside the vault).
  const upperCascabelM: THREE.Matrix4[] = []
  const lowerCascabelM: THREE.Matrix4[] = []
  const ySpringU = 3.75
  const ySpringL = 1.17
  const zSurfU = -(ySpringU - yMidUpper) * BATTER_TAN
  const zSurfL = -(ySpringL - yMidBase) * BATTER_TAN
  for (const fi of RIVER_FACE_IDX) {
    const ang = FACE_ANGLES[fi]
    for (const s of upperArchS) upperCascabelM.push(faceMatrix(ang, s, 3.5, yMidUpper, zSurfU - 0.22 - 1.72, undefined, [1, 1, 1]))
    for (const s of lowerArchS) lowerCascabelM.push(faceMatrix(ang, s, 1.09, yMidBase, zSurfL - 0.16 - 1.255, undefined, [1, 1, 1]))
  }
  group.add(makeInstanced(new THREE.SphereGeometry(0.09, 8, 6), mats.bronzeCannonMat, upperCascabelM))
  group.add(makeInstanced(new THREE.SphereGeometry(0.06, 7, 6), mats.bronzeCannonMat, lowerCascabelM))
}


function createOaredBoat(mats: ArchitectureMaterials, pal: L3Palette, length: number, beam: number, seed: number, canopy = false): THREE.Group {
  const boat = new THREE.Group()
  const hullGeo = new THREE.CylinderGeometry(1, 0.72, 1, 10, 1, false, Math.PI, Math.PI)
  hullGeo.rotateZ(Math.PI / 2)
  const hull = new THREE.Mesh(hullGeo, mats.darkTimberMat)
  hull.scale.set(length, beam * 0.46, beam * 0.5)
  hull.position.y = 0.16
  hull.castShadow = true
  hull.receiveShadow = true
  boat.add(hull)

  for (const side of [-1, 1]) {
    const gunwale = new THREE.Mesh(new THREE.BoxGeometry(length * 0.94, 0.11, 0.12), mats.teakMat)
    gunwale.position.set(0, 0.2, side * beam * 0.46)
    boat.add(gunwale)
  }
  for (let k = -1; k <= 1; k++) {
    const thwart = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, beam * 0.82), mats.teakMat)
    thwart.position.set(k * length * 0.24, 0.08, 0)
    boat.add(thwart)
  }
  for (const endSgn of [-1, 1]) {
    const prow = new THREE.Mesh(new THREE.ConeGeometry(beam * 0.2, length * 0.14, 6), mats.darkTimberMat)
    prow.rotation.z = -endSgn * 1.35
    prow.position.set(endSgn * (length * 0.53), 0.32, 0)
    boat.add(prow)
  }
  // Two oars shipped over the thwarts, blades resting inside the hull.
  for (const side of [-1, 1]) {
    const oar = new THREE.Group()
    oar.position.set(side * 0.25, 0.24, side * beam * 0.34)
    oar.rotation.set(0.12 * side, side * 0.16, Math.PI / 2 - 0.1)
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, length * 0.62, 6), pal.bamboo)
    oar.add(shaft)
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.16), mats.teakMat)
    blade.position.y = length * 0.31
    oar.add(blade)
    boat.add(oar)
  }
  if (canopy) {
    const canopyGeo = new THREE.CylinderGeometry(beam * 0.5, beam * 0.5, length * 0.34, 10, 1, true, 0, Math.PI)
    canopyGeo.rotateZ(Math.PI / 2)
    canopyGeo.rotateX(Math.PI)
    const canopyMesh = new THREE.Mesh(canopyGeo, pal.thatchHouse)
    canopyMesh.position.set(-length * 0.12, 0.34, 0)
    canopyMesh.scale.set(1, 1, 0.95)
    canopyMesh.castShadow = true
    boat.add(canopyMesh)
  }
  if (seed % 2 === 0) {
    const basket = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 7), pal.jar)
    basket.position.set(length * 0.22, 0.2, 0.05)
    basket.scale.y = 1.15
    boat.add(basket)
  }
  return boat
}

function addChineseShophouse(
  parent: THREE.Group,
  mats: ArchitectureMaterials,
  pal: L3Palette,
  x: number, z: number, rotY: number,
  w: number, d: number,
  tileMat: THREE.Material,
  plasterLower: boolean,
): void {
  const groundY = localGroundY(x, z)
  const g = new THREE.Group()
  g.position.set(x, groundY, z)
  g.rotation.y = rotY
  parent.add(g)

  const plinthTop = 0.36
  g.add(boxMeshAt(w + 0.5, 1.35, d + 0.5, mats.sharedLateriteMat, [0, plinthTop - 1.35 * 0.5, 0], undefined, false, true))
  g.add(boxMeshAt(w + 0.3, 0.16, d + 0.3, mats.sharedBrickWideMat, [0, plinthTop - 0.02, 0], undefined, false, true))
  const lowerH = 1.75
  const lowerMat = plasterLower ? mats.stuccoAgedMat : mats.sharedBrickWideMat
  g.add(boxMeshAt(w, lowerH, d, lowerMat, [0, plinthTop + lowerH * 0.5, 0], undefined, true, true))
  const upperH = 1.5
  const upperY = plinthTop + lowerH + upperH * 0.5
  g.add(boxMeshAt(w - 0.16, upperH, d - 0.16, mats.teakMat, [0, upperY, 0], undefined, true, true))
  // Timber balcony band and posts on the upper storey front.
  g.add(boxMeshAt(w + 0.1, 0.1, 0.65, mats.darkTimberMat, [0, plinthTop + lowerH, d * 0.5 + 0.28], undefined, false, true))
  const frontZ = d * 0.5
  // Open shopfront bay (dark recess) + door posts + awning.
  g.add(boxMeshAt(w * 0.58, 1.3, 0.14, pal.soot, [-w * 0.06, plinthTop + 0.72, frontZ + 0.02], undefined, false, true))
  for (const sgn of [-1, 1]) {
    g.add(boxMeshAt(0.16, lowerH, 0.16, mats.darkTimberMat, [sgn * w * 0.32, plinthTop + lowerH * 0.5, frontZ + 0.06], undefined, false, true))
  }
  const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.09, 0.85), mats.teakMat)
  awning.position.set(0, plinthTop + lowerH - 0.15, frontZ + 0.36)
  awning.rotation.x = 0.2
  awning.castShadow = true
  g.add(awning)
  for (const sgn of [-1, 1]) {
    g.add(boxMeshAt(0.1, lowerH - 0.2, 0.1, mats.darkTimberMat, [sgn * w * 0.34, plinthTop + (lowerH - 0.2) * 0.5, frontZ + 0.72], undefined, false, true))
  }
  // Upper Storey dark shuttered windows.
  for (let k = -1; k <= 1; k++) {
    if (k === 0 && w < 5.4) continue
    g.add(boxMeshAt(w * 0.16, 0.78, 0.08, pal.soot, [k * w * 0.26, plinthTop + lowerH + 0.78, frontZ - 0.02], undefined, false, true))
    g.add(boxMeshAt(w * 0.19, 0.08, 0.12, mats.darkTimberMat, [k * w * 0.26, plinthTop + lowerH + 0.36, frontZ + 0.01], undefined, false, true))
  }
  // front step grounded through the plinth
  g.add(boxMeshAt(w * 0.72, 0.3, 0.62, mats.sharedLateriteMat, [0, plinthTop - 0.18, frontZ + 0.62], undefined, false, true))

  const wallTop = plinthTop + lowerH + upperH
  const roof = createChineseTieredRoof(w + 1.2, d + 1.2, 1.75, mats, tileMat, { tiers: 1, ridgeOrnament: false, tileRibs: true })
  roof.position.set(0, wallTop - 0.12, 0)
  g.add(roof)
}

function addStiltHouse(
  parent: THREE.Group,
  mats: ArchitectureMaterials,
  pal: L3Palette,
  x: number, z: number, rotY: number,
  w: number, d: number,
): void {
  const groundY = localGroundY(x, z)
  const g = new THREE.Group()
  g.position.set(x, groundY, z)
  g.rotation.y = rotY
  parent.add(g)
  const floorY = 1.05
  // Stilts reach below ground so the house stays anchored on the sloped bank.
  const postPositions: Array<[number, number]> = []
  for (const sx of [-1, 0, 1]) {
    for (const sz of [-1, 1]) postPositions.push([sx * (w * 0.44), sz * (d * 0.42)])
  }
  for (const [px, pz] of postPositions) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, floorY + 1.4, 7), mats.darkTimberMat)
    post.position.set(px, (floorY - 1.4) * 0.5, pz)
    post.castShadow = true
    g.add(post)
  }
  g.add(boxMeshAt(w, 0.16, d, mats.teakMat, [0, floorY + 0.08, 0], undefined, true, true))
  const wallH = 1.7
  g.add(boxMeshAt(w - 0.3, wallH, d - 0.3, mats.teakMat, [0, floorY + 0.16 + wallH * 0.5, 0], undefined, true, true))
  g.add(boxMeshAt(w * 0.3, 1.35, 0.1, pal.soot, [w * 0.16, floorY + 0.16 + 0.75, d * 0.5 - 0.14], undefined, false, true))
  g.add(boxMeshAt(w * 0.42, 0.1, 0.7, mats.darkTimberMat, [-w * 0.1, floorY + 1.5, d * 0.5 + 0.3], undefined, false, true))
  // short lean-to ladder
  for (const sgn of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 2.1, 6), mats.darkTimberMat)
    rail.position.set(-w * 0.25 + sgn * 0.25, floorY * 0.55, d * 0.5 + 0.55)
    rail.rotation.x = -0.35
    g.add(rail)
  }
  const roof = createThatchedRoof(w + 1.3, d + 1.3, 2.0, mats, pal.thatchHouse, { tiers: 1, lashings: true })
  roof.position.set(0, floorY + 0.16 + wallH, 0)
  g.add(roof)
}

function buildWaterfront(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials, pal: L3Palette): void {
  const group = new THREE.Group()
  group.name = "l3Waterfront"
  root.add(group)
  addPart(parts, "waterfront", group)

  const LAND_A = THREE.MathUtils.degToRad(-105)
  const dirX = Math.sin(LAND_A), dirZ = Math.cos(LAND_A)
  const tanX = Math.cos(LAND_A), tanZ = -Math.sin(LAND_A)
  const polar = (r: number, s: number): [number, number] => [dirX * r + tanX * s, dirZ * r + tanZ * s]
  const radialMatrix = (r: number, s: number, y: number, rotX = 0, sc?: [number, number, number]): THREE.Matrix4 => {
    const [px, pz] = polar(r, s)
    return localMatrix([px, y, pz], [rotX, LAND_A, 0], sc)
  }
  const AP_TOP = APRON_TOP_R * COS30
  const AP_BOT = APRON_BOT_R * COS30
  const rayDelta = Math.abs(LAND_A - THREE.MathUtils.degToRad(-90))
  const topEdgeR = AP_TOP / Math.cos(rayDelta)
  const botEdgeR = AP_BOT / Math.cos(rayDelta)

  // Brick path system on the apron/ground pad: connects both rear gate stairs, the landing pad and the shophouse street.
  const addPath = (p0: [number, number], p1: [number, number], width: number, mat: THREE.Material): void => {
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1]
    const len = Math.hypot(dx, dz)
    if (len < 0.2) return
    const m = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, len + 0.18), mat)
    m.position.set((p0[0] + p1[0]) * 0.5, 0.07, (p0[1] + p1[1]) * 0.5)
    m.rotation.y = Math.atan2(dx, dz)
    m.receiveShadow = true
    group.add(m)
  }
  const gateA: [number, number] = [4.45, -16.7]
  const gateB: [number, number] = [-4.45, -16.7]
  const padCentre: [number, number] = polar(16.5, 0.55)
  // West path: gate B stair foot to the landing pad (outside the west curtain wall).
  addPath(gateB, [-9.5, -13.2], 2.2, mats.sharedBrickWideMat)
  addPath([-9.5, -13.2], [-13.8, -8.2], 2.2, mats.sharedLateriteMat)
  addPath([-13.8, -8.2], padCentre, 2.2, mats.sharedBrickWideMat)
  // East path: gate A stair foot to the shophouse street.
  addPath(gateA, [8.6, -18.6], 2.0, mats.sharedLateriteMat)
  addPath([8.6, -18.6], [15.4, -19.4], 2.0, mats.sharedBrickWideMat)
  addPath([15.4, -19.4], [17.0, -21.6], 1.8, mats.sharedLateriteMat)

  // --- Period river landing: stepped laterite/brick stair descending the revetment to the waterline ---
  const padRadial = 16.5, padW = 5.8, padD = 2.3
  {
    const [px, pz] = polar(padRadial, 0.55)
    const pad = new THREE.Mesh(new THREE.BoxGeometry(padW, 0.26, padD), mats.sharedBrickWideMat)
    pad.position.set(px, 0.13, pz)
    pad.rotation.y = LAND_A
    pad.receiveShadow = true
    group.add(pad)
    // apron edge coping around the landing head
    group.add(meshAt(new THREE.BoxGeometry(padW + 0.4, 0.16, 0.34), mats.sharedLateriteMat, radialMatrix(padRadial + padD * 0.5 + 0.1, 0.55, 0.08), false, true))
  }
  const stepCount = 8
  const stepRun = 0.38
  for (let i = 0; i < stepCount; i++) {
    const topY = -0.04 - i * 0.295
    const r = topEdgeR + 0.12 + (i + 0.5) * stepRun
    const h = topY - WATER_Y
    group.add(meshAt(
      new THREE.BoxGeometry(2.9, h, stepRun + 0.04),
      i % 2 === 0 ? mats.sharedLateriteMat : mats.sharedBrickWideMat,
      radialMatrix(r, -0.65, WATER_Y + h * 0.5),
      false, true,
    ))
  }
  for (const sgn of [-1, 1]) {
    const cheek = new THREE.BoxGeometry(0.34, 2.44, 3.4)
    group.add(meshAt(cheek, mats.sharedLateriteMat, radialMatrix((topEdgeR + botEdgeR) * 0.5 + 0.1, -0.65 + sgn * 1.62, WATER_Y + 1.22), false, true))
  }
  // mooring posts at the landing foot (bottom at waterline)
  for (const sgn of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 2.0, 7), mats.darkTimberMat)
    const [px, pz] = polar(botEdgeR + 0.1, -0.65 + sgn * 2.0)
    post.position.set(px, WATER_Y + 1.0, pz)
    post.castShadow = true
    group.add(post)
  }

  // --- Bamboo / timber pier from the landing pad out into the river (piles stop at the waterline) ---
  const PIER_R0 = 17.4
  const PIER_R1 = 32.6
  const PIER_S = 2.6
  const deckCenterY = -0.45
  const deckTopY = deckCenterY + 0.05
  {
    const pierLen = PIER_R1 - PIER_R0
    const pierMid = (PIER_R0 + PIER_R1) * 0.5
    // access ramp from the landing pad down to the pier deck
    group.add(meshAt(
      new THREE.BoxGeometry(1.9, 0.12, 2.4),
      mats.teakMat,
      radialMatrix(17.35, PIER_S, -0.12, 0.3),
      false, true,
    ))
    // planks
    const plankM: THREE.Matrix4[] = []
    for (let r = PIER_R0 + 0.4; r <= PIER_R1 - 0.2; r += 0.42) {
      plankM.push(radialMatrix(r, PIER_S, deckCenterY + (hash2(r, 3.1) - 0.5) * 0.025))
    }
    // T-head planks
    const headR = PIER_R1 + 1.25
    for (let sOff = -1.7; sOff <= 1.7; sOff += 0.42) {
      plankM.push(radialMatrix(headR, PIER_S + sOff, deckCenterY))
    }
    group.add(makeInstanced(new THREE.BoxGeometry(0.34, 0.08, 2.1), mats.teakMat, plankM, false, true))
    // stringers, crossbeams, handrails
    for (const sgn of [-1, 1]) {
      group.add(meshAt(new THREE.BoxGeometry(0.16, 0.18, pierLen), mats.darkTimberMat, radialMatrix(pierMid, PIER_S + sgn * 0.82, deckCenterY - 0.12), true, true))
      group.add(meshAt(new THREE.BoxGeometry(0.1, 0.1, pierLen), pal.bamboo, radialMatrix(pierMid, PIER_S + sgn * 1.02, deckCenterY + 0.58), false, true))
    }
    for (let r = PIER_R0 + 1.2; r < PIER_R1; r += 2.4) {
      group.add(meshAt(new THREE.BoxGeometry(2.4, 0.14, 0.16), mats.darkTimberMat, radialMatrix(r, PIER_S, deckCenterY - 0.25), false, true))
    }
    // piles: from waterline (WATER_Y) up to 0.55 above deck
    const pileTop = deckCenterY + 0.6
    const pileH = pileTop - WATER_Y
    const pileBambooM: THREE.Matrix4[] = []
    const pileTimberM: THREE.Matrix4[] = []
    const lashM: THREE.Matrix4[] = []
    for (let r = PIER_R0 + 0.9; r <= PIER_R1; r += 2.35) {
      for (const sgn of [-1, 1]) {
        const m = radialMatrix(r, PIER_S + sgn * 1.0, WATER_Y + pileH * 0.5, 0)
        if (sgn > 0) pileBambooM.push(m)
        else pileTimberM.push(m)
        lashM.push(radialMatrix(r, PIER_S + sgn * 1.0, deckTopY + 0.22, Math.PI / 2))
      }
    }
    for (const sgnR of [-1, 1]) {
      for (const sgnS of [-1, 1]) {
        pileTimberM.push(radialMatrix(headR + sgnR * 1.25, PIER_S + sgnS * 1.5, WATER_Y + pileH * 0.5, 0))
      }
    }
    group.add(makeInstanced(new THREE.CylinderGeometry(0.11, 0.14, pileH, 7), pal.bamboo, pileBambooM, true, true))
    group.add(makeInstanced(new THREE.CylinderGeometry(0.11, 0.14, pileH, 7), mats.darkTimberMat, pileTimberM, true, true))
    group.add(makeInstanced(new THREE.TorusGeometry(0.14, 0.035, 5, 8), mats.ropeMat, lashM))
    const [hx, hz] = polar(headR, PIER_S)
    const head = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 2.9), mats.teakMat)
    head.position.set(hx, deckCenterY - 0.02, hz)
    head.rotation.y = LAND_A
    head.castShadow = true
    group.add(head)
  }

  // --- Dark timber junks with brown mat sails (largest mast ~20 m vs 6.5 m rampart) ---
  const junkA = createDetailedTradingShip(mats, { length: 24.0, sailMat: mats.sailMapRust, isDutch: false })
  junkA.position.set(-31.0, WATER_Y + 1.28, 12.0)
  junkA.rotation.y = Math.PI / 2 + 0.1
  group.add(junkA)

  const junkB = createDetailedTradingShip(mats, { length: 17.5, sailMat: mats.sailMapTan, isDutch: false })
  junkB.position.set(-24.0, WATER_Y + 1.28, 26.0)
  junkB.rotation.y = 0.38
  group.add(junkB)

  const junkC = createDetailedTradingShip(mats, { length: 13.5, sailMat: mats.sailMapRust, isDutch: false })
  junkC.position.set(-39.0, WATER_Y + 1.28, -6.5)
  junkC.rotation.y = Math.PI / 2 + 0.05
  group.add(junkC)

  const ropeSeg = (p0: [number, number, number], p1: [number, number, number], r: number): THREE.Mesh => {
    const a = new THREE.Vector3(p0[0], p0[1], p0[2])
    const b = new THREE.Vector3(p1[0], p1[1], p1[2])
    const dir = new THREE.Vector3().subVectors(b, a)
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dir.length(), 5), mats.ropeMat)
    mesh.position.copy(a).addScaledVector(dir, 0.5)
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
    return mesh
  }
  {
    const [hx, hz] = polar(PIER_R1 + 1.25, PIER_S - 1.4)
    group.add(ropeSeg([-37.4, WATER_Y + 2.1, -7.2], [hx, deckTopY + 0.55, hz], 0.035))
  }

  // --- Mid-size oared boats around the pier and landing ---
  const [b1x, b1z] = polar(25.0, PIER_S + 2.2)
  const [b2x, b2z] = polar(23.6, -3.0)
  const boatSpecs: Array<{ x: number; z: number; rot: number; len: number; beam: number; canopy: boolean; seed: number }> = [
    { x: b1x, z: b1z, rot: LAND_A + Math.PI / 2, len: 6.8, beam: 1.7, canopy: true, seed: 2 },
    { x: b2x, z: b2z, rot: -0.5, len: 6.0, beam: 1.5, canopy: false, seed: 3 },
    { x: -10.5, z: 14.5, rot: -0.55, len: 5.6, beam: 1.45, canopy: false, seed: 4 },
  ]
  for (const bs of boatSpecs) {
    const b = createOaredBoat(mats, pal, bs.len, bs.beam, bs.seed, bs.canopy)
    b.position.set(bs.x, WATER_Y + 0.86, bs.z)
    b.rotation.y = bs.rot
    group.add(b)
  }
  {
    const [hx, hz] = polar(24.6, PIER_S + 1.0)
    group.add(ropeSeg([b1x + 1.2, WATER_Y + 1.15, b1z], [hx, deckTopY + 0.45, hz], 0.03))
  }
  // --- Timber / Chinese shophouses and stilt houses on the land behind the apron ---
  addChineseShophouse(group, mats, pal, 17, -19, -0.42, 5.6, 4.2, mats.roofTileRedMat, true)
  addChineseShophouse(group, mats, pal, 23, -25, -0.5, 6.2, 4.4, mats.roofTileGreenMat, false)
  addChineseShophouse(group, mats, pal, 8, -31, 0.06, 5.8, 4.2, mats.roofTileRedMat, false)
  addChineseShophouse(group, mats, pal, -3, -27, 0.22, 5.4, 4.0, mats.roofTileGreenMat, true)
  addStiltHouse(group, mats, pal, -13, -29, 0.38, 5.2, 3.8)
  addStiltHouse(group, mats, pal, 19, -31, -0.22, 4.8, 3.6)

  // --- Cargo: crates, sacks, jars and bales on the landing pad, pier head and shophouse fronts ---
  const crateM: THREE.Matrix4[] = []
  const sackM: THREE.Matrix4[] = []
  const jarM: THREE.Matrix4[] = []
  const baleM: THREE.Matrix4[] = []
  const addCrate = (x: number, yBase: number, z: number, sx: number, sy: number, sz: number, rot: number): void => {
    crateM.push(localMatrix([x, yBase + sy * 0.5, z], [0, rot, 0], [sx, sy, sz]))
  }
  const addSack = (x: number, yBase: number, z: number, rot: number): void => {
    sackM.push(localMatrix([x, yBase + 0.2, z], [0, rot, 0.12], [0.62, 0.4, 0.42]))
  }
  const addJar = (x: number, yBase: number, z: number, r: number): void => {
    jarM.push(localMatrix([x, yBase + r * 1.15, z], undefined, [r, r * 1.25, r]))
  }
  const addBale = (x: number, yBase: number, z: number, rot: number): void => {
    baleM.push(localMatrix([x, yBase + 0.21, z], [0, rot, 0], [0.75, 0.42, 0.5]))
  }
  {
    const [px1, pz1] = polar(16.2, 2.1)
    addCrate(px1, 0.26, pz1, 0.72, 0.58, 0.66, LAND_A + 0.25)
    const [px2, pz2] = polar(15.6, 2.9)
    addSack(px2, 0.26, pz2, LAND_A - 0.2)
    const [px3, pz3] = polar(15.1, 2.2)
    addJar(px3, 0.26, pz3, 0.24)
    const [px4, pz4] = polar(16.4, -1.9)
    addBale(px4, 0.26, pz4, LAND_A + 0.4)
    const [px5, pz5] = polar(15.5, -2.4)
    addJar(px5, 0.26, pz5, 0.22)
  }
  {
    const deckBase = -0.41
    const spots: Array<[number, number, number, number, number, number]> = [
      [PIER_R1 + 1.25, PIER_S - 0.9, 0.7, 0.55, 0.62, 0.25],
      [PIER_R1 + 1.5, PIER_S + 0.1, 0.62, 0.48, 0.56, -0.35],
      [PIER_R1 + 1.05, PIER_S + 1.0, 0.66, 0.52, 0.6, 0.4],
    ]
    for (const [r, sOff, sx, sy, sz, rot] of spots) {
      const [wx, wz] = polar(r, sOff)
      addCrate(wx, deckBase, wz, sx, sy, sz, LAND_A + rot)
    }
    for (const [r, sOff, rad] of [[PIER_R1 + 1.4, PIER_S + 1.15, 0.23], [PIER_R1 + 0.9, PIER_S - 0.2, 0.2]] as Array<[number, number, number]>) {
      const [wx, wz] = polar(r, sOff)
      addJar(wx, deckBase, wz, rad)
    }
    for (const r of [22.5, 27.5]) {
      const [wx, wz] = polar(r, PIER_S - 0.6)
      addSack(wx, deckBase, wz, LAND_A + 0.3)
      const [wx2, wz2] = polar(r + 0.5, PIER_S + 0.55)
      addCrate(wx2, deckBase, wz2, 0.55, 0.45, 0.55, LAND_A - 0.25)
    }
  }
  for (const [sx, sz, cr] of [[17, -19, -0.42], [23, -25, -0.5], [8, -31, 0.06], [-3, -27, 0.22]] as Array<[number, number, number]>) {
    const gy = localGroundY(sx, sz) + 0.36
    const fx = sx + Math.sin(cr) * 2.6
    const fz = sz + Math.cos(cr) * 2.6
    addCrate(fx + 1.1, gy, fz + 0.4, 0.72, 0.58, 0.66, cr + 0.2)
    addSack(fx - 0.9, gy, fz + 0.8, cr)
    addJar(fx - 0.2, gy, fz + 1.0, 0.25)
    addBale(fx + 0.5, gy, fz + 1.1, cr - 0.2)
  }
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), mats.teakMat, crateM, true, true))
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.sack, sackM, false, true))
  group.add(makeInstanced(new THREE.SphereGeometry(1, 9, 8), pal.jar, jarM, false, true))
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.thatchHouse, baleM, true, true))

  // Two-tone confluence cue (INF): subtle silt/green overlays where Pa Sak meets the Chao Phraya.
  const overlayGeo = new THREE.PlaneGeometry(1, 1)
  overlayGeo.rotateX(-Math.PI / 2)
  const addOverlay = (mat: THREE.Material, cx: number, cz: number, sx: number, sz: number, rotY: number): void => {
    const m = new THREE.Mesh(overlayGeo, mat)
    m.position.set(cx, WATER_Y + 0.12, cz)
    m.rotation.y = rotY
    m.scale.set(sx, 1, sz)
    group.add(m)
  }
  addOverlay(pal.confluenceMud, -6, 17, 26, 5.6, 0.28)
  addOverlay(pal.confluenceGreen, 9, 22, 24, 5.0, 0.2)
  addOverlay(pal.confluenceFoam, 1.5, 19.5, 22, 0.55, 0.24)
}

export function buildPomPhetDetail(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials): void {
  const pal = createPalette(mats)
  buildRampart(root, parts, mats, pal)
  buildEmbrasures(root, parts, mats, pal)
  buildWaterfront(root, parts, mats, pal)
}

