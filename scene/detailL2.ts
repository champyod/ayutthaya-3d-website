// Hero Slice 2 (L2 Wat Phanan Choeng): atomic detail additions.
// Called from buildWatPhananChoeng before part boxes / merge snapshot; every group is registered in root.userData.parts.
import * as THREE from "three"
import {
  createChineseTieredRoof,
  createThaiPlinth,
  createThaiTieredRoof,
  type ArchitectureMaterials,
} from "./architecture"
import { hash2 } from "./noise"

type PartsMap = Record<string, THREE.Object3D[]>

export const L2_SCALE = {
  viharaCx: 8.0,
  viharaCz: 2.5,
  plinthH: 2.1,
  floorY: 2.15,
  wallH: 20.9,
  wallTop: 23.0,
  wallT: 0.6,
  doorZ0: -0.1,
  doorZ1: 5.1,
  doorTop: 10.95,
  ceilY: 22.8,
  roofBase: 22.95,
  buddhaX: 8.2,
  buddhaZ: 2.5,
  seatY: 3.55,
  buddhaH: 16.8,
  buddhaLap: 12.4,
  shrineZ: -10.2,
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

type Xform = { p: [number, number, number]; s?: [number, number, number]; r?: [number, number, number] }

function mat4(spec: Xform): THREE.Matrix4 {
  const o = new THREE.Object3D()
  o.position.set(spec.p[0], spec.p[1], spec.p[2])
  if (spec.r) o.rotation.set(spec.r[0], spec.r[1], spec.r[2])
  if (spec.s) o.scale.set(spec.s[0], spec.s[1], spec.s[2])
  o.updateMatrix()
  return o.matrix.clone()
}

function boxMesh(
  w: number, h: number, d: number,
  mat: THREE.Material,
  x: number, y: number, z: number,
  castShadow = false,
  receiveShadow = false,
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
  radial = 10,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p1, p0)
  const len = dir.length()
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, radial), mat)
  mesh.position.copy(p0).addScaledVector(dir, 0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  return mesh
}

type L2Palette = {
  oxblood: THREE.MeshStandardMaterial
  oxbloodDark: THREE.MeshStandardMaterial
  ceilingRed: THREE.MeshStandardMaterial
  checkerBlack: THREE.MeshStandardMaterial
  checkerWhite: THREE.MeshStandardMaterial
  goldPatina: THREE.MeshStandardMaterial
  goldDeep: THREE.MeshStandardMaterial
  ironDark: THREE.MeshStandardMaterial
  fuelBlack: THREE.MeshStandardMaterial
  tileGreen: THREE.Material
  flameWarm: THREE.MeshStandardMaterial
  robeGrey: THREE.MeshStandardMaterial
  reedMat: THREE.MeshStandardMaterial
  glassRelic: THREE.MeshStandardMaterial
  yellowCloth: THREE.MeshStandardMaterial
  flowerPink: THREE.MeshStandardMaterial
  flowerWhite: THREE.MeshStandardMaterial
  chineseRed: THREE.MeshStandardMaterial
  chineseCream: THREE.MeshStandardMaterial
}

function createPalette(mats: ArchitectureMaterials): L2Palette {
  return {
    oxblood: new THREE.MeshStandardMaterial({ color: 0x5e1a12, roughness: 0.48, metalness: 0.08 }),
    oxbloodDark: new THREE.MeshStandardMaterial({ color: 0x3d110c, roughness: 0.55, metalness: 0.06 }),
    ceilingRed: new THREE.MeshStandardMaterial({ color: 0x5a1710, roughness: 0.62, metalness: 0.05 }),
    checkerBlack: new THREE.MeshStandardMaterial({ color: 0x1b1b1e, roughness: 0.5, metalness: 0.05 }),
    checkerWhite: new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.58, metalness: 0.02 }),
    goldPatina: new THREE.MeshStandardMaterial({ color: 0x9c7a2c, roughness: 0.52, metalness: 0.74 }),
    goldDeep: new THREE.MeshStandardMaterial({ color: 0x6f5218, roughness: 0.56, metalness: 0.7 }),
    ironDark: new THREE.MeshStandardMaterial({ color: 0x36332f, roughness: 0.62, metalness: 0.55 }),
    fuelBlack: new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: 0.95 }),
    tileGreen: mats.roofTileGreenMat,
    flameWarm: new THREE.MeshStandardMaterial({ color: 0xffb050, emissive: 0xff8a2a, emissiveIntensity: 0.9, roughness: 0.6 }),
    robeGrey: new THREE.MeshStandardMaterial({ color: 0xa89a82, roughness: 0.88, metalness: 0.02 }),
    reedMat: new THREE.MeshStandardMaterial({ color: 0x7b7a3c, roughness: 0.9 }),
    glassRelic: new THREE.MeshStandardMaterial({ color: 0xb9d6d2, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.42 }),
    yellowCloth: new THREE.MeshStandardMaterial({ color: 0xd9a51f, roughness: 0.72 }),
    flowerPink: new THREE.MeshStandardMaterial({ color: 0xd0647e, roughness: 0.75 }),
    flowerWhite: new THREE.MeshStandardMaterial({ color: 0xefe6d6, roughness: 0.78 }),
    chineseRed: new THREE.MeshStandardMaterial({ color: 0xa5241a, roughness: 0.46, metalness: 0.06 }),
    chineseCream: new THREE.MeshStandardMaterial({ color: 0xe9dcc2, roughness: 0.82 }),
  }
}

function buildBuddhaDetail(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials, pal: L2Palette): void {
  const S = L2_SCALE
  const bx = S.buddhaX
  const bz = S.buddhaZ
  const seatY = S.seatY
  const gold = mats.goldLeafMat
  const ped = createThaiPlinth(9.2, 14.0, 1.4, mats, mats.stuccoReliefMat, { hasSinghaLegs: true, useStuccoFrieze: true })
  ped.position.set(bx, S.floorY, bz)
  root.add(ped)
  addPart(parts, "buddha", ped)

  // gold trim band around pedestal top lip
  const pedTrim = boxMesh(8.4, 0.12, 12.78, gold, bx, seatY - 0.05, bz)
  root.add(pedTrim)
  addPart(parts, "buddha", pedTrim)

  const body = new THREE.Group()
  body.name = "buddhaMaravijaya"
  const sphere = (r: number, ws = 12, hs = 10) => new THREE.SphereGeometry(r, ws, hs)
  const addEllipsoid = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number, y: number, z: number,
    sx: number, sy: number, sz: number,
    cast = false,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.scale.set(sx, sy, sz)
    m.castShadow = cast
    body.add(m)
    return m
  }

  // Folded legs (lap 12.4 wide along z), knees, feet and late U-Thong broad shallow folds
  addEllipsoid(sphere(1, 18, 12), gold, bx - 0.4, seatY + 0.95, bz, 3.3, 1.28, S.buddhaLap * 0.5, true)
  addEllipsoid(sphere(1, 14, 10), gold, bx - 1.85, seatY + 1.0, bz - 4.65, 1.45, 1.1, 1.55, true)
  addEllipsoid(sphere(1, 14, 10), gold, bx - 1.85, seatY + 1.0, bz + 4.65, 1.45, 1.1, 1.55, true)
  const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 9.0, 12), gold)
  shin.rotation.x = Math.PI / 2
  shin.position.set(bx - 2.72, seatY + 0.72, bz)
  shin.castShadow = true
  body.add(shin)
  addEllipsoid(sphere(1, 10, 8), gold, bx - 1.15, seatY + 2.18, bz - 2.1, 0.95, 0.3, 0.55)
  const foldYs = [1.25, 1.55, 1.85]
  for (let i = 0; i < foldYs.length; i++) {
    const len = 9.6 - i * 1.7
    const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, len, 6), pal.goldDeep)
    fold.rotation.x = Math.PI / 2
    fold.position.set(bx - 2.55 + i * 0.42, seatY + foldYs[i], bz)
    body.add(fold)
  }

  // Torso: waist, chest, shoulders (shoulders ~6.1 wide)
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.2, 3.6, 18), gold)
  waist.position.set(bx - 0.1, seatY + 3.95, bz)
  waist.castShadow = true
  body.add(waist)
  addEllipsoid(sphere(1, 18, 14), gold, bx - 0.35, seatY + 7.45, bz, 1.95, 2.9, 3.05, true)
  addEllipsoid(sphere(1, 16, 12), gold, bx - 0.15, seatY + 9.25, bz, 1.8, 1.5, 3.05, true)

  // Robe over the left shoulder (+z), right shoulder bare; diagonal broad fold bands
  addEllipsoid(sphere(1, 14, 10), gold, bx - 1.15, seatY + 8.15, bz + 1.05, 0.92, 2.3, 1.9)
  addEllipsoid(sphere(1, 12, 8), gold, bx - 0.6, seatY + 10.05, bz + 1.3, 1.55, 0.62, 1.95)
  const robeDiag = new THREE.Mesh(new THREE.BoxGeometry(0.26, 6.9, 0.42), pal.goldDeep)
  robeDiag.position.set(bx - 2.02, seatY + 7.55, bz + 0.25)
  robeDiag.rotation.x = 0.68
  body.add(robeDiag)
  for (let i = 0; i < 3; i++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.14, 5.6 - i * 0.5, 0.32), pal.goldPatina)
    band.position.set(bx - 2.1 - i * 0.06, seatY + 7.2 - i * 0.35, bz + 1.25 - i * 0.95)
    band.rotation.x = 0.68
    body.add(band)
  }
  // shallow chest fold curves
  const chestFolds = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.1, 6), pal.goldDeep)
  chestFolds.rotation.x = Math.PI / 2
  chestFolds.position.set(bx - 2.18, seatY + 8.75, bz + 0.45)
  body.add(chestFolds)

  // Right arm (bare): shoulder -> elbow -> wrist, hand in bhumisparsha over right knee (-z)
  const rShoulder = new THREE.Vector3(bx - 0.5, seatY + 9.55, bz - 2.5)
  const rElbow = new THREE.Vector3(bx - 2.05, seatY + 6.3, bz - 3.55)
  const rWrist = new THREE.Vector3(bx - 3.1, seatY + 3.5, bz - 4.5)
  body.add(cylinderBetween(rShoulder, rElbow, 0.62, 0.52, gold, 12))
  addEllipsoid(sphere(0.55, 12, 10), gold, rElbow.x, rElbow.y, rElbow.z, 1, 1, 1)
  body.add(cylinderBetween(rElbow, rWrist, 0.5, 0.36, gold, 12))
  const rPalm = addEllipsoid(sphere(1, 12, 10), gold, bx - 3.25, seatY + 2.8, bz - 4.62, 0.42, 0.58, 0.5)
  for (let f = 0; f < 4; f++) {
    const finger = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.13), gold)
    finger.position.set(bx - 3.38 - f * 0.02, seatY + 2.1, bz - 4.95 + f * 0.22)
    finger.rotation.x = 0.18
    body.add(finger)
  }
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.16), gold)
  thumb.position.set(bx - 3.32, seatY + 2.5, bz - 4.18)
  thumb.rotation.x = -0.4
  body.add(thumb)
  void rPalm

  // Left arm (robed): shoulder -> elbow -> wrist, palm up in lap (+z)
  const lShoulder = new THREE.Vector3(bx - 0.5, seatY + 9.45, bz + 2.5)
  const lElbow = new THREE.Vector3(bx - 1.7, seatY + 5.0, bz + 3.85)
  const lWrist = new THREE.Vector3(bx - 2.65, seatY + 2.6, bz + 2.15)
  body.add(cylinderBetween(lShoulder, lElbow, 0.74, 0.64, gold, 12))
  addEllipsoid(sphere(0.62, 12, 10), gold, lElbow.x, lElbow.y, lElbow.z, 1, 1, 1)
  body.add(cylinderBetween(lElbow, lWrist, 0.56, 0.4, gold, 12))
  addEllipsoid(sphere(1, 12, 10), gold, bx - 2.95, seatY + 1.98, bz + 1.35, 0.52, 0.22, 0.58)
  for (let f = 0; f < 4; f++) {
    const finger = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.12), gold)
    finger.position.set(bx - 3.35, seatY + 2.05, bz + 1.02 + f * 0.21)
    finger.rotation.z = -0.08
    body.add(finger)
  }

  // Neck with three folds
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.0, 1.35, 16), gold)
  neck.position.set(bx - 0.45, seatY + 10.6, bz)
  body.add(neck)
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.88 - i * 0.04, 0.055, 5, 18), pal.goldDeep)
    ring.rotation.x = Math.PI / 2
    ring.position.set(bx - 0.45, seatY + 10.32 + i * 0.26, bz)
    body.add(ring)
  }

  // Head (downcast eyes, long ears), hair cap, ushnisha knob and flame finial to 19.2 m (~16.8 units)
  const hx = bx - 0.55
  const hcy = seatY + 12.35
  addEllipsoid(sphere(1, 18, 14), gold, hx, hcy, bz, 1.28, 1.45, 1.22, true)
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(1.3, 16, 9, 0, Math.PI * 2, 0, Math.PI * 0.56),
    pal.goldDeep,
  )
  hair.position.set(hx, hcy + 0.03, bz)
  hair.scale.set(1.03, 1.17, 0.98)
  body.add(hair)
  const curlMats: THREE.Matrix4[] = []
  for (let row = 0; row < 2; row++) {
    for (let k = -3; k <= 3; k++) {
      const ang = k * 0.24
      const rr = 1.32
      curlMats.push(mat4({
        p: [hx + Math.cos(ang) * rr * 0.4, hcy + 0.42 + row * 0.32, bz + Math.sin(ang) * rr],
        s: [0.1, 0.1, 0.1],
      }))
    }
  }
  body.add(makeInstanced(sphere(1, 6, 5), pal.goldDeep, curlMats))
  const faceX = hx - 1.24
  for (const sgn of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.62), pal.goldDeep)
    eye.position.set(faceX, hcy - 0.15, bz + sgn * 0.52)
    eye.rotation.x = sgn * 0.14
    body.add(eye)
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.78), pal.goldDeep)
    brow.position.set(faceX - 0.01, hcy + 0.3, bz + sgn * 0.5)
    brow.rotation.x = sgn * 0.2
    body.add(brow)
    const ear = new THREE.Mesh(sphere(1, 10, 10), gold)
    ear.position.set(hx + 0.05, hcy - 0.42, bz + sgn * 1.26)
    ear.scale.set(0.19, 1.08, 0.3)
    body.add(ear)
  }
  const noseBridge = boxMesh(0.28, 0.72, 0.22, gold, faceX - 0.06, hcy - 0.22, bz)
  const noseTip = boxMesh(0.34, 0.26, 0.3, gold, faceX - 0.18, hcy - 0.58, bz)
  const lips = boxMesh(0.14, 0.16, 0.56, pal.goldPatina, faceX, hcy - 0.92, bz)
  const urna = new THREE.Mesh(sphere(0.1, 8, 8), gold)
  urna.position.set(faceX - 0.05, hcy + 0.5, bz)
  body.add(noseBridge, noseTip, lips, urna)
  addEllipsoid(sphere(0.64, 14, 12), gold, hx, seatY + 14.25, bz, 1.05, 0.95, 1.05)
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.37, 1.78, 10), gold)
  flame.position.set(hx, seatY + 15.8, bz)
  flame.castShadow = true
  body.add(flame)
  const flameTip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 6), gold)
  flameTip.position.set(hx, seatY + 16.7, bz)
  body.add(flameTip)
  for (const sgn of [-1, 1]) {
    const lick = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.62, 6), pal.goldPatina)
    lick.position.set(hx + sgn * 0.18, seatY + 15.55, bz)
    lick.rotation.z = sgn * 0.52
    body.add(lick)
  }
  root.add(body)
  addPart(parts, "buddha", body)

  // Two standing gilded disciples on lotus pedestals flanking the knees
  for (const sgn of [-1, 1]) {
    const dg = new THREE.Group()
    dg.position.set(bx - 4.0, seatY, bz + sgn * 2.62)
    const lotus = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.3, 0.4, 12), pal.goldPatina)
    lotus.position.y = 0.2
    const bodyM = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 1.55, 10), gold)
    bodyM.position.y = 1.18
    const headM = new THREE.Mesh(sphere(0.25, 10, 8), gold)
    headM.position.y = 2.18
    const topM = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 8), gold)
    topM.position.y = 2.5
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.85, 8), gold)
    armL.position.set(0.22, 1.32, 0.12)
    armL.rotation.z = -0.35
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.85, 8), gold)
    armR.position.set(0.22, 1.32, -0.12)
    armR.rotation.z = -0.35
    dg.add(lotus, bodyM, headM, topM, armL, armR)
    dg.traverse((o) => { o.castShadow = false })
    root.add(dg)
    addPart(parts, "buddha", dg)
  }

  // Gold Bodhi-leaf fan on a pole (viewer right of image)
  const fan = new THREE.Group()
  fan.position.set(bx - 3.15, seatY, bz + 4.15)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.7, 8), pal.goldPatina)
  pole.position.y = 2.35
  const fanLeaf = new THREE.Mesh(sphere(1, 14, 12), gold)
  fanLeaf.position.set(0, 5.1, 0)
  fanLeaf.scale.set(0.1, 1.1, 0.8)
  const fanTip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 8), gold)
  fanTip.position.set(0, 6.08, 0)
  const fanRim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.055, 6, 18), pal.goldPatina)
  fanRim.rotation.y = Math.PI / 2
  fanRim.position.set(0, 5.1, 0)
  fanRim.scale.set(1, 1.5, 1)
  const fanBase = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 0.35, 10), pal.goldPatina)
  fanBase.position.y = 0.17
  fan.add(pole, fanLeaf, fanTip, fanRim, fanBase)
  root.add(fan)
  addPart(parts, "buddha", fan)

  // Altar table with yellow cloth, alms bowl, glass reliquary, flowers
  const altar = new THREE.Group()
  const ax = 2.92
  const topY = S.floorY + 1.12
  altar.add(boxMesh(0.95, 0.14, 4.6, pal.oxbloodDark, ax, topY - 0.07, bz, true, true))
  altar.add(boxMesh(0.78, 1.0, 4.2, pal.oxblood, ax, S.floorY + 0.5, bz))
  altar.add(boxMesh(0.06, 0.55, 2.4, pal.yellowCloth, ax - 0.5, topY - 0.1, bz))
  const food = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.28, 0.42, 14), pal.goldPatina)
  food.position.set(ax, topY + 0.21, bz - 1.15)
  altar.add(food)
  const relic = new THREE.Group()
  relic.position.set(ax, topY, bz + 1.35)
  const relicBase = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.22, 10), pal.goldPatina)
  relicBase.position.y = 0.11
  const relicGlass = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.72, 0.44), pal.glassRelic)
  relicGlass.position.y = 0.58
  const relicGold = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 8), gold)
  relicGold.position.y = 1.2
  relic.add(relicBase, relicGlass, relicGold)
  altar.add(relic)
  const flowerBlobs: THREE.Matrix4[] = []
  const flowerWhiteBlobs: THREE.Matrix4[] = []
  const stemPink: THREE.Matrix4[] = []
  for (let v = 0; v < 2; v++) {
    const vz = bz - 0.25 + v * 0.62
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.5, 8), pal.goldPatina)
    vase.position.set(ax + (v === 0 ? 0.16 : -0.05), topY + 0.25, vz)
    altar.add(vase)
    for (let f = 0; f < 5; f++) {
      const ang = (f / 5) * Math.PI * 2
      const fp: [number, number, number] = [
        ax + (v === 0 ? 0.16 : -0.05) + Math.cos(ang) * 0.2,
        topY + 0.72 + Math.sin(ang * 2) * 0.08,
        vz + Math.sin(ang) * 0.24,
      ]
      flowerBlobs.push(mat4({ p: fp, s: [0.13, 0.12, 0.13] }))
      if (f < 2) flowerWhiteBlobs.push(mat4({ p: [fp[0] + 0.03, fp[1] + 0.1, fp[2] - 0.03], s: [0.085, 0.08, 0.085] }))
    }
    stemPink.push(mat4({ p: [ax + (v === 0 ? 0.16 : -0.05), topY + 0.55, vz], s: [0.03, 0.5, 0.03] }))
  }
  altar.add(makeInstanced(sphere(1, 6, 5), pal.flowerPink, flowerBlobs))
  altar.add(makeInstanced(sphere(1, 6, 5), pal.flowerWhite, flowerWhiteBlobs))
  altar.add(makeInstanced(new THREE.CylinderGeometry(1, 1, 1, 5), mats.darkTimberMat, stemPink))
  root.add(altar)
  addPart(parts, "buddha", altar)
}

function buildViharaDetail(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials, pal: L2Palette): void {
  const S = L2_SCALE
  const cx = S.viharaCx
  const cz = S.viharaCz
  const ground = new THREE.Group()
  ground.name = "viharaGround"
  const shell = new THREE.Group()
  shell.name = "viharaDetail"
  shell.userData.detailHideOn = "2-1"
  shell.userData.dynamic = true
  const cream = mats.stuccoWarmWhite
  const gold = mats.goldLeafMat
  const ox = pal.oxblood

  const plinth = createThaiPlinth(16.7, 18.4, S.plinthH, mats, mats.stuccoWarmWhite, { hasSinghaLegs: true, useStuccoFrieze: true })
  plinth.position.set(7.45, 0, cz)
  ground.add(plinth)

  const wallCY = S.plinthH + S.wallH * 0.5
  const wallH = S.wallH
  // Hollow hall shell: back wall, two side walls, front wall split around the open portal
  const backWall = boxMesh(0.6, wallH, 16.2, cream, 14.1, wallCY, cz, true, true)
  const sideWallA = boxMesh(12.8, wallH, 0.6, cream, cx, wallCY, -5.3, true, true)
  const sideWallB = boxMesh(12.8, wallH, 0.6, cream, cx, wallCY, 10.3, true, true)
  const frontPierL = boxMesh(0.6, wallH, 5.5, cream, 1.9, wallCY, -2.85, true, true)
  const frontPierR = boxMesh(0.6, wallH, 5.5, cream, 1.9, wallCY, 7.85, true, true)
  const lintelH = S.wallTop - S.doorTop
  const lintel = boxMesh(0.6, lintelH, 5.2, cream, 1.9, S.doorTop + lintelH * 0.5, cz, true, true)
  shell.add(backWall, sideWallA, sideWallB, frontPierL, frontPierR, lintel)

  // Cornice and base bands
  const bands = new THREE.Group()
  bands.add(boxMesh(13.0, 0.55, 16.4, mats.stuccoReliefMat, cx, S.wallTop - 0.35, cz))
  bands.add(boxMesh(13.4, 0.4, 16.8, mats.stuccoReliefMat, cx, S.wallTop - 0.05, cz))
  bands.add(boxMesh(13.0, 0.5, 16.4, mats.stuccoAgedMat, cx, S.plinthH + 0.25, cz))
  shell.add(bands)

  // Black-white checkered floor inside (12 x 15 tiles), visible through the open portal
  const floorSlab = boxMesh(11.9, 0.1, 15.3, pal.fuelBlack, cx, S.floorY - 0.03, cz)
  ground.add(floorSlab)
  const blackM: THREE.Matrix4[] = []
  const whiteM: THREE.Matrix4[] = []
  const tileGeo = new THREE.BoxGeometry(11.6 / 12 * 0.94, 0.05, 0.94)
  for (let ix = 0; ix < 12; ix++) {
    for (let iz = 0; iz < 15; iz++) {
      const tx = 2.2 + (ix + 0.5) * (11.6 / 12)
      const tz = -5.0 + (iz + 0.5) * 1.0
      const m = mat4({ p: [tx, S.floorY + 0.02, tz] })
      if ((ix + iz) % 2 === 0) blackM.push(m)
      else whiteM.push(m)
    }
  }
  ground.add(makeInstanced(tileGeo, pal.checkerBlack, blackM, false, true))
  ground.add(makeInstanced(tileGeo, pal.checkerWhite, whiteM, false, true))

  // Red coffered ceiling with gold medallions
  const ceil = boxMesh(12.4, 0.3, 15.7, pal.ceilingRed, cx, S.ceilY + 0.16, cz)
  shell.add(ceil)
  const beamM: THREE.Matrix4[] = []
  for (let i = 0; i < 4; i++) {
    beamM.push(mat4({ p: [3.1 + i * 3.27, S.ceilY - 0.12, cz], s: [0.36, 0.34, 15.2] }))
  }
  for (let j = 0; j < 6; j++) {
    beamM.push(mat4({ p: [cx, S.ceilY - 0.12, -4.6 + j * 2.84], s: [11.8, 0.34, 0.36] }))
  }
  shell.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.oxbloodDark, beamM))
  const medM: THREE.Matrix4[] = []
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 5; j++) {
      medM.push(mat4({
        p: [4.735 + i * 3.27, S.ceilY - 0.3, -3.18 + j * 2.84],
      }))
    }
  }
  shell.add(makeInstanced(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 12), gold, medM))

  // Exterior colonnade: oxblood round columns with gold lattice stencils, lotus capitals and bases
  const frontColPos: Array<[number, number]> = [
    [0.62, -5.1], [0.62, -1.3], [0.62, 2.5], [0.62, 6.3], [0.62, 10.1],
  ]
  const sideColPos: Array<[number, number]> = [
    [3.4, -6.15], [7.2, -6.15], [11.0, -6.15], [14.6, -6.15],
    [3.4, 11.15], [7.2, 11.15], [11.0, 11.15], [14.6, 11.15],
  ]
  const colPos = frontColPos.concat(sideColPos)
  const colH = S.roofBase - S.plinthH
  const colCY = S.plinthH + colH * 0.5
  const colM = frontColPos.map(([x, z]) => mat4({ p: [x, colCY, z] }))
  const sideColM = sideColPos.map(([x, z]) => mat4({ p: [x, S.roofBase * 0.5, z] }))
  shell.add(makeInstanced(new THREE.CylinderGeometry(0.34, 0.42, colH, 12), ox, colM, true))
  shell.add(makeInstanced(new THREE.CylinderGeometry(0.34, 0.42, S.roofBase, 12), ox, sideColM, true))
  const capM = colPos.map(([x, z]) => mat4({ p: [x, S.roofBase - 0.375, z] }))
  shell.add(makeInstanced(new THREE.CylinderGeometry(0.72, 0.4, 0.75, 8), mats.stuccoReliefMat, capM))
  const baseM = frontColPos.map(([x, z]) => mat4({ p: [x, S.plinthH + 0.18, z] }))
    .concat(sideColPos.map(([x, z]) => mat4({ p: [x, 0.18, z] })))
  shell.add(makeInstanced(new THREE.BoxGeometry(0.95, 0.36, 0.95), mats.stuccoReliefMat, baseM))
  const ringM: THREE.Matrix4[] = []
  const studM: THREE.Matrix4[] = []
  for (const [x, z] of colPos) {
    for (const ringY of [4.3, 6.5, 8.7]) {
      ringM.push(mat4({ p: [x, ringY, z], r: [Math.PI / 2, 0, 0] }))
    }
    for (const bandY of [5.4, 7.6]) {
      for (let a = 0; a < 4; a++) {
        const ang = (a / 4) * Math.PI * 2 + Math.PI / 4
        studM.push(mat4({
          p: [x + Math.cos(ang) * 0.37, bandY, z + Math.sin(ang) * 0.37],
          r: [0, -ang, 0],
          s: [0.55, 1.15, 0.55],
        }))
      }
    }
  }
  shell.add(makeInstanced(new THREE.TorusGeometry(0.42, 0.06, 6, 12), gold, ringM))
  shell.add(makeInstanced(new THREE.OctahedronGeometry(0.2, 0), gold, studM))

  // Six huge interior oxblood pillars with gold capitals, flanking the image
  const pillarPos: Array<[number, number]> = [
    [2.98, -4.45], [8.0, -4.45], [13.25, -4.45],
    [2.98, 9.45], [8.0, 9.45], [13.25, 9.45],
  ]
  const pColH = S.ceilY + 0.05 - S.floorY
  const pColM = pillarPos.map(([x, z]) => mat4({ p: [x, S.floorY + pColH * 0.5, z] }))
  shell.add(makeInstanced(new THREE.CylinderGeometry(0.42, 0.48, pColH, 12), ox, pColM))
  const pCapM: THREE.Matrix4[] = []
  for (const [x, z] of pillarPos) {
    pCapM.push(mat4({ p: [x, S.ceilY - 0.75, z] }))
    pCapM.push(mat4({ p: [x, S.ceilY - 1.55, z], r: [Math.PI / 2, 0, 0] }))
  }
  shell.add(makeInstanced(new THREE.CylinderGeometry(0.78, 0.5, 0.8, 8), mats.stuccoReliefMat, pCapM.filter((_, i) => i % 2 === 0)))
  shell.add(makeInstanced(new THREE.TorusGeometry(0.53, 0.08, 6, 14), gold, pCapM.filter((_, i) => i % 2 === 1)))

  // Gilded portal surround, pediment and open carved dark-red double doors
  const portalFrame = new THREE.Group()
  portalFrame.add(boxMesh(0.3, 9.1, 0.34, gold, 1.56, S.floorY + 4.5, S.doorZ0 - 0.16))
  portalFrame.add(boxMesh(0.3, 9.1, 0.34, gold, 1.56, S.floorY + 4.5, S.doorZ1 + 0.16))
  portalFrame.add(boxMesh(0.34, 0.46, 6.0, gold, 1.56, S.doorTop + 0.2, cz))
  const pediment = new THREE.Mesh(new THREE.ConeGeometry(2.7, 2.3, 4), gold)
  pediment.rotation.y = Math.PI / 4
  pediment.scale.set(0.26, 1, 1.12)
  pediment.position.set(1.5, 12.55, cz)
  portalFrame.add(pediment)
  const pedTip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.2, 6), gold)
  pedTip.position.set(1.46, 14.25, cz)
  portalFrame.add(pedTip)
  for (const sgn of [-1, 1]) {
    const makara = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), gold)
    makara.position.set(1.48, S.doorTop + 0.28, cz + sgn * 2.65)
    makara.scale.set(1.0, 0.85, 1.25)
    portalFrame.add(makara)
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.85, 6), gold)
    horn.position.set(1.48, S.doorTop + 0.78, cz + sgn * 2.95)
    horn.rotation.x = sgn * -0.55
    portalFrame.add(horn)
  }
  shell.add(portalFrame)

  for (const sgn of [-1, 1]) {
    const hinge = new THREE.Group()
    hinge.position.set(1.72, S.floorY, sgn < 0 ? S.doorZ0 : S.doorZ1)
    hinge.rotation.y = sgn < 0 ? 1.85 : -1.85
    const dir = sgn < 0 ? 1 : -1
    const leaf = boxMesh(0.22, 8.6, 2.5, pal.oxbloodDark, 0, 4.3, dir * 1.25, true)
    hinge.add(leaf)
    for (const by of [1.5, 4.3, 7.1]) {
      hinge.add(boxMesh(0.26, 0.12, 2.32, pal.goldPatina, 0, by, dir * 1.25))
    }
    for (const faceX of [-0.14, 0.14]) {
      const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 12), pal.goldPatina)
      medallion.rotation.z = Math.PI / 2
      medallion.position.set(faceX, 4.3, dir * 1.25)
      hinge.add(medallion)
      for (const py of [2.5, 6.1]) {
        const panel = boxMesh(0.04, 1.1, 1.5, pal.goldDeep, faceX, py, dir * 1.25)
        hinge.add(panel)
      }
    }
    shell.add(hinge)
  }

  // Louvered dark-red panels on the side walls (6 windows)
  const frameM: THREE.Matrix4[] = []
  const slatM: THREE.Matrix4[] = []
  const louverX = [3.6, 8.0, 12.4]
  for (const zFace of [-5.61, 10.61]) {
    for (const wx of louverX) {
      const yC = 6.6
      frameM.push(mat4({ p: [wx, yC + 1.75, zFace], s: [2.05, 0.18, 0.14] }))
      frameM.push(mat4({ p: [wx, yC - 1.75, zFace], s: [2.05, 0.18, 0.14] }))
      frameM.push(mat4({ p: [wx - 1.0, yC, zFace], s: [0.18, 3.5, 0.14] }))
      frameM.push(mat4({ p: [wx + 1.0, yC, zFace], s: [0.18, 3.5, 0.14] }))
      for (let s = 0; s < 12; s++) {
        slatM.push(mat4({ p: [wx, yC - 1.55 + s * 0.28, zFace + (zFace > 0 ? 0.03 : -0.03)], r: [zFace > 0 ? 0.35 : -0.35, 0, 0], s: [1.78, 0.09, 0.16] }))
      }
    }
  }
  shell.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.oxbloodDark, frameM))
  shell.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.oxblood, slatM))

  // Rows of small gilt Buddha niches on the cream exterior walls (81 instances)
  type Niche = { x: number; y: number; z: number; ry: number; ox: number; oz: number }
  const niches: Niche[] = []
  const rowsY = [13.4, 15.6, 17.8]
  const frontZ = [-4.4, -2.9, -1.5, 6.5, 8.0, 9.4]
  for (const y of rowsY) {
    for (const z of frontZ) niches.push({ x: 1.6, y, z, ry: Math.PI / 2, ox: -1, oz: 0 })
    for (const x of [3.1, 4.7, 6.3, 7.9, 9.5, 11.1, 12.7]) {
      niches.push({ x, y, z: -5.6, ry: 0, ox: 0, oz: -1 })
      niches.push({ x, y, z: 10.6, ry: 0, ox: 0, oz: 1 })
    }
    for (const z of [-3.6, -1.6, 0.4, 2.4, 4.4, 6.4, 8.4]) {
      niches.push({ x: 14.4, y, z, ry: Math.PI / 2, ox: 1, oz: 0 })
    }
  }
  const recessM: THREE.Matrix4[] = []
  const nFrameM: THREE.Matrix4[] = []
  const nBodyM: THREE.Matrix4[] = []
  const nHeadM: THREE.Matrix4[] = []
  const nTopM: THREE.Matrix4[] = []
  for (const n of niches) {
    recessM.push(mat4({ p: [n.x + n.ox * 0.05, n.y, n.z + n.oz * 0.05], r: [0, n.ry, 0] }))
    nFrameM.push(mat4({ p: [n.x + n.ox * 0.015, n.y, n.z + n.oz * 0.015], r: [0, n.ry, 0] }))
    const bxF = n.x + n.ox * 0.16
    const bzF = n.z + n.oz * 0.16
    nBodyM.push(mat4({ p: [bxF, n.y - 0.12, bzF], r: [0, n.ry, 0] }))
    nHeadM.push(mat4({ p: [bxF + n.ox * 0.02, n.y + 0.12, bzF + n.oz * 0.02], s: [1, 1, 1] }))
    nTopM.push(mat4({ p: [bxF + n.ox * 0.02, n.y + 0.3, bzF + n.oz * 0.02] }))
  }
  shell.add(makeInstanced(new THREE.BoxGeometry(0.62, 0.86, 0.1), gold, nFrameM))
  shell.add(makeInstanced(new THREE.BoxGeometry(0.46, 0.68, 0.14), pal.oxbloodDark, recessM))
  shell.add(makeInstanced(new THREE.CylinderGeometry(0.07, 0.15, 0.3, 6), gold, nBodyM))
  shell.add(makeInstanced(new THREE.SphereGeometry(0.09, 7, 6), gold, nHeadM))
  shell.add(makeInstanced(new THREE.ConeGeometry(0.045, 0.14, 5), gold, nTopM))

  // Hanging gilded lamps and candle cues inside (emissive geometry only)
  const lampPos: Array<[number, number]> = [[4.9, -1.6], [4.9, 6.6], [11.0, -1.6], [11.0, 6.6]]
  const lampRodM = lampPos.map(([x, z]) => mat4({ p: [x, S.ceilY - 0.85, z], s: [0.05, 1.95, 0.05] }))
  const lampCapM = lampPos.map(([x, z]) => mat4({ p: [x, 20.9, z] }))
  const lampFlameM = lampPos.map(([x, z]) => mat4({ p: [x, 20.55, z], s: [0.16, 0.22, 0.16] }))
  shell.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.goldPatina, lampRodM))
  shell.add(makeInstanced(new THREE.ConeGeometry(0.28, 0.45, 8), gold, lampCapM))
  shell.add(makeInstanced(new THREE.SphereGeometry(1, 8, 6), pal.flameWarm, lampFlameM))

  // Double-tiered Thai roof with chofah and naga details
  const roof = createThaiTieredRoof(19.4, 15.6, 7.2, mats, mats.roofTileRedMat)
  roof.rotation.y = Math.PI / 2
  roof.position.set(cx, S.roofBase, cz)
  shell.add(roof)
  const ridgeY = S.roofBase + 3.35
  for (const sgn of [-1, 1]) {
    const nagaHead = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), gold)
    nagaHead.position.set(cx - 6.9, ridgeY + 0.15, cz + sgn * 1.85)
    nagaHead.scale.set(1.25, 0.85, 0.85)
    shell.add(nagaHead)
    const nagaCrest = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.95, 6), gold)
    nagaCrest.position.set(cx - 7.15, ridgeY + 0.65, cz + sgn * 1.85)
    nagaCrest.rotation.z = 0.62
    shell.add(nagaCrest)
  }

  shell.traverse((obj) => { obj.userData.dynamic = true })
  root.add(ground, shell)
  addPart(parts, "vihara", ground, shell)
}

function buildShrineDetail(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials, pal: L2Palette): void {
  const S = L2_SCALE
  const sz0 = S.shrineZ
  const gold = mats.goldLeafMat
  const shrine = new THREE.Group()
  shrine.name = "chineseShrine"
  const red = pal.chineseRed
  const cream = pal.chineseCream

  shrine.add(boxMesh(6.8, 0.9, 6.8, mats.stuccoAgedMat, 3.0, 0.45, sz0, true, true))
  shrine.add(boxMesh(3.4, 0.08, 5.2, mats.sharedLateriteMat, 1.5, 0.93, sz0))

  // Rear two-storey block with an open-front ground chapel
  const lower = boxMesh(2.8, 2.5, 5.4, cream, 4.9, 2.15, sz0, true, true)
  shrine.add(lower)
  shrine.add(boxMesh(0.6, 2.5, 0.34, cream, 3.2, 2.15, sz0 - 2.53))
  shrine.add(boxMesh(0.6, 2.5, 0.34, cream, 3.2, 2.15, sz0 + 2.53))
  shrine.add(boxMesh(0.6, 0.55, 5.4, cream, 3.2, 3.13, sz0))
  shrine.add(boxMesh(0.14, 2.15, 4.7, pal.oxbloodDark, 3.56, 1.98, sz0))
  const upper = boxMesh(2.6, 2.1, 4.6, cream, 4.6, 4.45, sz0, true, true)
  shrine.add(upper)
  // cornice and red belt courses
  shrine.add(boxMesh(3.7, 0.16, 5.7, red, 4.9, 3.42, sz0))
  shrine.add(boxMesh(2.9, 0.16, 4.9, red, 4.6, 5.52, sz0))

  // Red round columns (front porch + corner posts) with gold rings
  const colXZ: Array<[number, number, number]> = [
    [0.85, sz0 - 2.15, 2.45], [0.85, sz0, 2.45], [0.85, sz0 + 2.15, 2.45],
    [2.85, sz0 - 2.6, 2.45], [2.85, sz0 + 2.6, 2.45],
  ]
  const colM = colXZ.map(([x, z, h]) => mat4({ p: [x, 0.9 + h * 0.5, z], s: [1, h / 2.45, 1] }))
  shrine.add(makeInstanced(new THREE.CylinderGeometry(0.15, 0.17, 2.45, 10), red, colM, false))
  const colRingM: THREE.Matrix4[] = []
  for (const [x, z] of colXZ) {
    colRingM.push(mat4({ p: [x, 1.15, z], r: [Math.PI / 2, 0, 0] }))
    colRingM.push(mat4({ p: [x, 3.15, z], r: [Math.PI / 2, 0, 0] }))
  }
  shrine.add(makeInstanced(new THREE.TorusGeometry(0.19, 0.045, 5, 12), gold, colRingM))
  const capMass = boxMesh(5.4, 0.22, 6.0, red, 2.2, 3.32, sz0)
  shrine.add(capMass)

  // Chinese tiered roofs (ridge dragons/phoenixes via F3 helper + extra ridge ornaments)
  const upperRoof = createChineseTieredRoof(6.4, 4.7, 1.65, mats, pal.tileGreen, { tiers: 2, ridgeOrnament: true, tileRibs: true })
  upperRoof.rotation.y = Math.PI / 2
  upperRoof.position.set(4.6, 5.5, sz0)
  shrine.add(upperRoof)
  const frontRoof = createChineseTieredRoof(5.9, 3.3, 1.0, mats, pal.tileGreen, { tiers: 1, ridgeOrnament: false, tileRibs: true })
  frontRoof.rotation.y = Math.PI / 2
  frontRoof.position.set(1.55, 3.4, sz0)
  shrine.add(frontRoof)

  // Ridge dragons and phoenix silhouettes (Chinese ridge, not Thai chofa)
  const ridgeTop = 5.5 + 1.65 * 0.42 + 1.65 * 0.58 + 0.22
  for (const zs of [-1, 1]) {
    const dragon = new THREE.Group()
    dragon.position.set(2.95, ridgeTop, sz0 + zs * 2.5)
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), gold)
    body.scale.set(1.7, 0.9, 0.8)
    const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.5, 6), red)
    jaw.rotation.z = Math.PI / 2
    jaw.position.set(-0.36, 0.06, 0)
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.8, 6), gold)
    tail.position.set(0.42, 0.28, 0)
    tail.rotation.z = -0.7
    dragon.add(body, jaw, tail)
    shrine.add(dragon)
  }
  const phoenix = new THREE.Group()
  phoenix.position.set(5.45, ridgeTop, sz0)
  const phBody = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), gold)
  phBody.scale.set(1.4, 1.0, 0.7)
  const phCrest = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.7, 6), red)
  phCrest.position.y = 0.35
  for (const zs of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9, 5), gold)
    wing.position.set(0.15, 0.2, zs * 0.35)
    wing.rotation.x = zs * 0.7
    phoenix.add(wing)
  }
  phoenix.add(phBody, phCrest)
  shrine.add(phoenix)

  // Signboard above the chapel door (blank dark-red board with gold frame, no invented text)
  shrine.add(boxMesh(0.09, 0.58, 2.35, pal.oxbloodDark, 2.86, 2.72, sz0))
  for (const sy of [-0.31, 0.31]) {
    shrine.add(boxMesh(0.13, 0.08, 2.45, gold, 2.85, 2.72 + sy, sz0))
  }
  for (const zs of [-1, 1]) {
    shrine.add(boxMesh(0.13, 0.66, 0.09, gold, 2.85, 2.72, sz0 + zs * 1.2))
  }

  // Gold/red relief panels on side and rear walls
  const panelFrameM: THREE.Matrix4[] = []
  const panelInsetM: THREE.Matrix4[] = []
  const addPanel = (x: number, y: number, z: number, ry: number) => {
    panelFrameM.push(mat4({ p: [x, y, z], r: [0, ry, 0], s: [0.86, 0.72, 0.1] }))
    panelInsetM.push(mat4({ p: [x, y, z], r: [0, ry, 0], s: [0.68, 0.54, 0.14] }))
  }
  for (const zs of [-1, 1]) {
    for (const px of [4.05, 5.35]) {
      for (const py of [1.85, 2.85]) addPanel(px, py, sz0 + zs * 2.72, 0)
    }
  }
  for (const pz of [sz0 - 1.4, sz0 + 1.4]) addPanel(6.32, 2.2, pz, Math.PI / 2)
  for (const px of [4.35, 5.2]) addPanel(px, 4.55, sz0 - 2.32, 0)
  shrine.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), gold, panelFrameM))
  shrine.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), red, panelInsetM))

  // Upper-storey red shutters with gold lattice bars
  const shutterM: THREE.Matrix4[] = []
  const barM: THREE.Matrix4[] = []
  for (const pz of [sz0 - 1.15, sz0 + 1.15]) {
    shutterM.push(mat4({ p: [3.28, 4.55, pz], s: [0.12, 1.15, 1.3] }))
    for (let k = -1; k <= 1; k++) barM.push(mat4({ p: [3.21, 4.55, pz + k * 0.36], s: [0.06, 1.05, 0.07] }))
  }
  shrine.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.oxbloodDark, shutterM))
  shrine.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), gold, barM))

  // Altar, crowned female figure, Guanyin, offerings
  const altarX = 2.6
  shrine.add(boxMesh(0.9, 0.86, 3.4, pal.oxbloodDark, altarX, 1.33, sz0, false, true))
  shrine.add(boxMesh(1.0, 0.1, 3.6, red, altarX, 1.81, sz0))
  shrine.add(boxMesh(0.96, 0.1, 3.55, gold, altarX, 1.8, sz0))

  const guanyin = new THREE.Group()
  guanyin.position.set(3.12, 0.95, sz0 - 0.85)
  const gyLotus = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.22, 10), gold)
  const gyBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 1.15, 10), pal.flowerWhite)
  gyBody.position.y = 0.75
  const gySash = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.27, 0.36, 10), gold)
  gySash.position.y = 1.0
  const gyHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), pal.flowerWhite)
  gyHead.position.y = 1.42
  const gyHood = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.4, 8), pal.flowerWhite)
  gyHood.position.y = 1.66
  guanyin.add(gyLotus, gyBody, gySash, gyHead, gyHood)
  shrine.add(guanyin)

  const chaoMae = new THREE.Group()
  chaoMae.position.set(3.16, 0.95, sz0 + 0.85)
  const cmLotus = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.25, 0.22, 10), gold)
  const cmBody = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.38, 1.1, 10), red)
  cmBody.position.y = 0.75
  const cmFace = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), pal.ironDark)
  cmFace.position.y = 1.42
  const cmCrown = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.38, 8), gold)
  cmCrown.position.y = 1.63
  const cmNeck = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 5, 12), pal.flowerWhite)
  cmNeck.position.set(0, 1.25, 0)
  cmNeck.rotation.x = Math.PI / 2
  const cmPeacock = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 5, 14, Math.PI), gold)
  cmPeacock.position.set(0.16, 1.55, 0)
  cmPeacock.rotation.y = Math.PI / 2
  cmPeacock.scale.set(1, 1.25, 1)
  chaoMae.add(cmLotus, cmBody, cmFace, cmCrown, cmNeck, cmPeacock)
  shrine.add(chaoMae)

  const offeringM: THREE.Matrix4[] = []
  for (let i = 0; i < 5; i++) {
    offeringM.push(mat4({ p: [altarX - 0.05, 2.0, sz0 - 1.3 + i * 0.65], s: [0.18, 0.18, 0.18] }))
  }
  shrine.add(makeInstanced(new THREE.SphereGeometry(1, 8, 6), pal.flowerPink, offeringM))
  const tray1 = boxMesh(0.55, 0.08, 1.1, gold, altarX, 1.9, sz0 - 0.55)
  const tray2 = boxMesh(0.55, 0.08, 1.1, gold, altarX, 1.9, sz0 + 0.55)
  shrine.add(tray1, tray2)

  // Lamps, incense burner, sticks and embers
  const lanternM: THREE.Matrix4[] = []
  const lanternCapM: THREE.Matrix4[] = []
  const lanternRodM: THREE.Matrix4[] = []
  const emberM: THREE.Matrix4[] = []
  const lanternXZ: Array<[number, number]> = [[0.85, sz0 - 2.15], [0.85, sz0 + 2.15], [2.85, sz0 - 2.6], [2.85, sz0 + 2.6]]
  for (const [lx, lz] of lanternXZ) {
    lanternM.push(mat4({ p: [lx, 2.72, lz] }))
    lanternCapM.push(mat4({ p: [lx, 2.98, lz] }))
    lanternRodM.push(mat4({ p: [lx, 3.12, lz], s: [0.03, 0.28, 0.03] }))
    emberM.push(mat4({ p: [lx, 2.62, lz], s: [0.14, 0.18, 0.14] }))
  }
  shrine.add(makeInstanced(new THREE.SphereGeometry(0.22, 9, 8), red, lanternM))
  shrine.add(makeInstanced(new THREE.CylinderGeometry(0.14, 0.2, 0.12, 8), gold, lanternCapM))
  shrine.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.goldPatina, lanternRodM))
  shrine.add(makeInstanced(new THREE.SphereGeometry(1, 7, 6), pal.flameWarm, emberM))
  const burnerX = 0.7
  const burnerZ = sz0
  shrine.add(boxMesh(0.7, 0.3, 0.9, mats.sharedBrickMat, burnerX, 1.05, burnerZ))
  const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.55, 12), pal.goldPatina)
  burner.position.set(burnerX, 1.48, burnerZ)
  shrine.add(burner)
  const stickM: THREE.Matrix4[] = []
  const tipM: THREE.Matrix4[] = []
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2
    const px = burnerX + Math.cos(ang) * 0.1
    const pz = burnerZ + Math.sin(ang) * 0.1
    stickM.push(mat4({ p: [px, 2.05, pz], s: [0.022, 0.95, 0.022] }))
    tipM.push(mat4({ p: [px, 2.53, pz], s: [0.05, 0.08, 0.05] }))
  }
  shrine.add(makeInstanced(new THREE.CylinderGeometry(1, 1, 1, 5), pal.oxbloodDark, stickM))
  shrine.add(makeInstanced(new THREE.SphereGeometry(1, 6, 5), pal.flameWarm, tipM))

  // Old ship anchor kept beside the shrine
  const anchor = new THREE.Group()
  anchor.position.set(0.25, 0.9, sz0 - 2.15)
  anchor.rotation.z = 0.14
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 8), pal.ironDark)
  shank.position.y = 1.1
  const stock = boxMesh(1.45, 0.13, 0.13, pal.ironDark, 0, 1.95, 0)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 6, 14), pal.ironDark)
  ring.position.y = 2.32
  anchor.add(shank, stock, ring)
  for (const zs of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.98, 7), pal.ironDark)
    arm.position.set(0, 0.4, zs * 0.275)
    arm.rotation.x = zs * 0.6
    const fluke = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 5), pal.ironDark)
    fluke.position.set(0, 0.84, zs * 0.56)
    fluke.rotation.x = zs * 0.35
    anchor.add(arm, fluke)
  }
  anchor.position.z = sz0 - 2.15
  shrine.add(anchor)

  // Courtyard outer wall with green tile caps (front gate gap)
  const wallX = -0.35
  shrine.add(boxMesh(0.28, 1.3, 2.2, cream, wallX, 1.55, sz0 - 2.25))
  shrine.add(boxMesh(0.28, 1.3, 2.2, cream, wallX, 1.55, sz0 + 2.25))
  shrine.add(boxMesh(0.5, 0.14, 2.45, pal.tileGreen, wallX, 2.27, sz0 - 2.25))
  shrine.add(boxMesh(0.5, 0.14, 2.45, pal.tileGreen, wallX, 2.27, sz0 + 2.25))
  for (const zs of [-1, 1]) {
    shrine.add(boxMesh(3.25, 1.1, 0.28, cream, 1.27, 1.45, sz0 + zs * 3.25))
    shrine.add(boxMesh(3.45, 0.14, 0.5, pal.tileGreen, 1.27, 2.07, sz0 + zs * 3.25))
  }

  root.add(shrine)
  addPart(parts, "shrine", shrine)
}

function buildTerraceDetail(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials): void {
  const terrace = new THREE.Group()
  terrace.name = "l2RiverTerrace"
  const cream = mats.stuccoWarmWhite
  const tx0 = -9.0
  const tx1 = 27.8
  const tz0 = -14.6
  const tz1 = 19.4
  const cxT = (tx0 + tx1) * 0.5
  const czT = (tz0 + tz1) * 0.5
  // Deliberate raised ground platform under hall, shrine and compound (paved top near local y 0)
  terrace.add(boxMesh(tx1 - tx0, 0.22, tz1 - tz0, mats.sharedLateriteMat, cxT, -0.11, czT, false, true))
  const paveLat: THREE.Matrix4[] = []
  const paveBri: THREE.Matrix4[] = []
  const gx = (tx1 - tx0) / 18
  const gz = (tz1 - tz0) / 17
  for (let ix = 0; ix < 18; ix++) {
    for (let iz = 0; iz < 17; iz++) {
      const m = mat4({ p: [tx0 + gx * (ix + 0.5), -0.03, tz0 + gz * (iz + 0.5)] })
      if (ix < 2) paveBri.push(m)
      else paveLat.push(m)
    }
  }
  terrace.add(makeInstanced(new THREE.BoxGeometry(1.92, 0.1, 1.92), mats.sharedLateriteMat, paveLat, false, true))
  terrace.add(makeInstanced(new THREE.BoxGeometry(1.92, 0.1, 1.92), mats.sharedBrickWideMat, paveBri, false, true))

  // Laterite retaining bank walls reaching below the waterline; gap on -x edge for the landing
  const wallH = 5.65
  const wallY = (0.05 - 5.6) * 0.5
  terrace.add(boxMesh(0.6, wallH, 15.5, mats.sharedLateriteMat, -9.3, wallY, -7.45, true, true))
  terrace.add(boxMesh(0.6, wallH, 15.0, mats.sharedLateriteMat, -9.3, wallY, 12.2, true, true))
  terrace.add(boxMesh(23.2, wallH, 0.6, mats.sharedLateriteMat, 2.0, wallY, tz0 - 0.3, true, true))
  terrace.add(boxMesh(23.2, wallH, 0.6, mats.sharedLateriteMat, 2.0, wallY, tz1 + 0.3, true, true))
  // Brick cap course on the retaining walls and landing threshold
  terrace.add(boxMesh(0.78, 0.18, 15.5, mats.sharedBrickMat, -9.3, 0.09, -7.45))
  terrace.add(boxMesh(0.78, 0.18, 15.0, mats.sharedBrickMat, -9.3, 0.09, 12.2))
  terrace.add(boxMesh(23.4, 0.18, 0.78, mats.sharedBrickMat, 2.0, 0.09, tz0 - 0.3))
  terrace.add(boxMesh(23.4, 0.18, 0.78, mats.sharedBrickMat, 2.0, 0.09, tz1 + 0.3))
  terrace.add(boxMesh(0.7, 0.16, 4.4, mats.sharedBrickMat, -9.3, -0.02, 2.5))

  // Low cream parapet with rail and posts along the river-facing edges (open at the landing)
  const postM: THREE.Matrix4[] = []
  const addParapetZ = (x: number, z0: number, z1: number) => {
    const len = z1 - z0
    const zc = (z0 + z1) * 0.5
    terrace.add(boxMesh(0.26, 0.5, len, cream, x, 0.25, zc))
    terrace.add(boxMesh(0.4, 0.1, len + 0.1, cream, x, 0.62, zc))
    const n = Math.max(2, Math.round(len / 2.6))
    for (let i = 0; i <= n; i++) postM.push(mat4({ p: [x, 0.475, z0 + (len * i) / n], s: [0.36, 0.95, 0.36] }))
  }
  const addParapetX = (z: number, x0: number, x1: number) => {
    const len = x1 - x0
    const xc = (x0 + x1) * 0.5
    terrace.add(boxMesh(len, 0.5, 0.26, cream, xc, 0.25, z))
    terrace.add(boxMesh(len + 0.1, 0.1, 0.4, cream, xc, 0.62, z))
    const n = Math.max(2, Math.round(len / 2.6))
    for (let i = 0; i <= n; i++) postM.push(mat4({ p: [x0 + (len * i) / n, 0.475, z], s: [0.36, 0.95, 0.36] }))
  }
  addParapetZ(-8.78, -14.35, 0.2)
  addParapetZ(-8.78, 4.8, 19.15)
  addParapetX(-14.32, -8.9, 13.5)
  addParapetX(19.12, -8.9, 13.5)
  terrace.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), cream, postM))

  // River landing steps: solid laterite stair descending from the terrace into the water
  const stepM: THREE.Matrix4[] = []
  for (let i = 0; i < 8; i++) {
    const topY = 0.0 - i * 0.42
    const botY = topY > -2.6 ? -2.6 : topY - 0.5
    stepM.push(mat4({
      p: [-9.95 - i * 0.62, (topY + botY) * 0.5, 2.5],
      s: [0.68, topY - botY, 4.4],
    }))
  }
  terrace.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), mats.sharedLateriteMat, stepM, true, true))
  terrace.add(boxMesh(4.9, 2.9, 4.4, mats.sharedLateriteMat, -11.95, -4.05, 2.5, false, true))

  root.add(terrace)
  addPart(parts, "compound", terrace)
}

function buildCompoundDetail(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials, pal: L2Palette): void {
  const cream = mats.stuccoWarmWhite
  const compound = new THREE.Group()
  compound.name = "l2Compound"

  // Low-poly kuti wing and school wing behind the vihara
  compound.add(boxMesh(7.1, 0.4, 9.6, mats.stuccoAgedMat, 21.5, 0.2, 1.0, true, true))
  compound.add(boxMesh(6.5, 4.2, 9.0, cream, 21.5, 2.1, 1.0, true, true))
  const kutiRoof = createThaiTieredRoof(7.6, 10.2, 2.0, mats, mats.roofTileRedMat)
  kutiRoof.position.set(21.5, 4.2, 1.0)
  compound.add(kutiRoof)
  compound.add(boxMesh(1.7, 0.34, 9.0, mats.stuccoAgedMat, 17.85, 0.17, 1.0))
  compound.add(boxMesh(1.85, 0.12, 9.2, mats.roofTileRedMat, 17.7, 3.08, 1.0))
  const kutiPostM: THREE.Matrix4[] = []
  for (const pz of [-3.3, -1.1, 1.1, 3.3, 5.2]) {
    kutiPostM.push(mat4({ p: [16.95, 1.51, pz], s: [1, 1, 1] }))
  }
  compound.add(makeInstanced(new THREE.CylinderGeometry(0.12, 0.14, 3.06, 8), mats.darkTimberMat, kutiPostM))

  compound.add(boxMesh(8.1, 0.4, 9.1, mats.stuccoAgedMat, 22.5, 0.2, 12.0, true, true))
  compound.add(boxMesh(7.5, 4.6, 8.5, cream, 22.5, 2.3, 12.0, true, true))
  const schoolRoof = createThaiTieredRoof(8.6, 9.8, 2.2, mats, mats.roofTileRedMat)
  schoolRoof.position.set(22.5, 4.6, 12.0)
  compound.add(schoolRoof)
  const winM: THREE.Matrix4[] = []
  for (const pz of [9.5, 11.1, 12.7, 14.3]) {
    winM.push(mat4({ p: [18.72, 2.55, pz], s: [0.1, 1.15, 1.35] }))
  }
  compound.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.oxbloodDark, winM))

  // Tiled gallery along the rear and a short return beside the kuti
  compound.add(boxMesh(18.0, 2.3, 0.35, cream, 7.0, 1.15, 17.5, true, true))
  compound.add(boxMesh(18.6, 0.14, 1.2, mats.roofTileRedMat, 7.0, 2.37, 17.5))
  compound.add(boxMesh(1.2, 0.18, 0.3, mats.roofTileRedMat, 7.0, 2.51, 17.5))
  const galleryPostM: THREE.Matrix4[] = []
  for (let i = 0; i < 7; i++) {
    galleryPostM.push(mat4({ p: [-1.4 + i * 2.8, 1.3, 16.95] }))
  }
  compound.add(makeInstanced(new THREE.CylinderGeometry(0.11, 0.13, 2.6, 8), mats.darkTimberMat, galleryPostM))
  compound.add(boxMesh(0.35, 2.3, 5.9, cream, 16.85, 1.15, 14.42, true, true))
  compound.add(boxMesh(1.2, 0.14, 6.2, mats.roofTileRedMat, 16.85, 2.37, 14.42))

  // Period river landing: brick path connecting plinth steps to the river terrace stair
  compound.add(boxMesh(8.0, 0.12, 3.8, mats.sharedBrickWideMat, -5.0, 0.0, 2.5))
  const upperSteps: THREE.Matrix4[] = []
  for (let i = 0; i < 5; i++) {
    upperSteps.push(mat4({ p: [-1.2 - i * 0.56, 1.89 - i * 0.42, 2.5], s: [0.62, 0.42, 5.2] }))
  }
  compound.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), mats.sharedLateriteMat, upperSteps, true, true))
  const mooringM: THREE.Matrix4[] = []
  for (const [mx, mz] of [[-12.3, 6.0], [-12.3, -0.8], [-12.6, 7.9]]) {
    mooringM.push(mat4({ p: [mx, -2.2, mz] }))
  }
  compound.add(makeInstanced(new THREE.CylinderGeometry(0.15, 0.18, 7.0, 8), mats.darkTimberMat, mooringM))

  // Incense stalls along the riverfront (inference layer)
  const stallSpots: Array<[number, number]> = [[-5.4, -8.4], [-5.6, 14.2], [-5.8, 17.6]]
  const counterM: THREE.Matrix4[] = []
  const roofM: THREE.Matrix4[] = []
  const postM: THREE.Matrix4[] = []
  const goodsM: THREE.Matrix4[] = []
  for (const [sx, sz] of stallSpots) {
    counterM.push(mat4({ p: [sx, 0.425, sz], s: [1.7, 0.85, 1.25] }))
    roofM.push(mat4({ p: [sx, 2.35, sz], s: [2.15, 0.16, 1.75] }))
    for (const dx of [-0.85, 0.85]) {
      for (const dz of [-0.62, 0.62]) {
        postM.push(mat4({ p: [sx + dx, 1.2, sz + dz], s: [0.1, 2.4, 0.1] }))
      }
    }
    for (let k = 0; k < 3; k++) {
      goodsM.push(mat4({ p: [sx - 0.5 + k * 0.5, 0.96, sz + (hash2(k, sx) - 0.5) * 0.5], s: [0.22, 0.2, 0.22] }))
    }
  }
  compound.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), mats.teakMat, counterM, true))
  compound.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), mats.darkTimberMat, postM))
  compound.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), mats.roofTileRedMat, roofM))
  compound.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.goldPatina, goodsM))

  root.add(compound)
  addPart(parts, "compound", compound)
}

function buildEarlyState(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials, pal: L2Palette): void {
  const S = L2_SCALE
  const early = new THREE.Group()
  early.name = "l2Early1324"
  early.userData.detailState = "L2-0"
  early.userData.dynamic = true
  early.visible = false
  const bx = S.buddhaX - 0.2
  const bz = S.buddhaZ
  // open-air laterite/brick plinth
  early.add(boxMesh(8.6, 1.2, 13.2, mats.sharedLateriteMat, bx, 0.6, bz, true, true))
  early.add(boxMesh(7.8, 0.3, 12.4, mats.sharedBrickWideMat, bx, 1.35, bz))
  // un-gilded grey-tan stucco image (same maravijaya silhouette)
  const seat = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), pal.robeGrey)
  seat.position.set(bx - 0.4, 2.68, bz)
  seat.scale.set(3.1, 1.2, 6.0)
  seat.castShadow = true
  const torso = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), pal.robeGrey)
  torso.position.set(bx - 0.25, 6.9, bz)
  torso.scale.set(1.95, 3.0, 3.0)
  torso.castShadow = true
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), pal.robeGrey)
  head.position.set(bx - 0.5, 11.1, bz)
  head.scale.set(1.28, 1.45, 1.22)
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.6, 10), pal.robeGrey)
  top.position.set(bx - 0.5, 13.3, bz)
  early.add(seat, torso, head, top)
  // riverbank reeds around the open plinth
  const reedM: THREE.Matrix4[] = []
  for (let i = 0; i < 64; i++) {
    const side = i % 2
    const t = (hash2(i, 4.1) - 0.5) * 11.6
    const rx = side === 0 ? 0.1 + hash2(i, 2.3) * 0.5 : 15.2 + hash2(i, 2.3) * 0.5
    const rz = side === 0 ? bz + t : bz + t
    const h = 1.3 + hash2(i, 7.7) * 1.3
    reedM.push(mat4({
      p: [rx, h * 0.5, rz],
      r: [(hash2(i, 3.3) - 0.5) * 0.24, 0, (hash2(i, 5.5) - 0.5) * 0.24],
      s: [1, h, 1],
    }))
  }
  early.add(makeInstanced(new THREE.CylinderGeometry(0.025, 0.05, 1, 4), pal.reedMat, reedM))
  early.traverse((obj) => { obj.userData.detailState = "L2-0" })
  root.add(early)
  addPart(parts, "vihara", early)
}

export function buildWatPhananChoengDetail(root: THREE.Group, parts: PartsMap, mats: ArchitectureMaterials): void {
  const pal = createPalette(mats)
  buildTerraceDetail(root, parts, mats)
  buildViharaDetail(root, parts, mats, pal)
  buildBuddhaDetail(root, parts, mats, pal)
  buildShrineDetail(root, parts, mats, pal)
  buildCompoundDetail(root, parts, mats, pal)
  buildEarlyState(root, parts, mats, pal)
}




