// Hero Slice 1 (L5 Wat Chaiwatthanaram): atomic detail additions.
// Called from buildWatChaiwatthanaram before part boxes / merge snapshot; every group is registered in root.userData.parts.
import * as THREE from "three"
import {
  createChineseTieredRoof,
  createRedentedPrang,
  createThaiPlinth,
  type ArchitectureMaterials,
} from "./architecture"
import { hash2 } from "./noise"

export type L5Materials = ArchitectureMaterials & {
  blackLacquerGoldMat?: THREE.MeshStandardMaterial
  graniteOysterMat?: THREE.MeshStandardMaterial
}

type PartsMap = Record<string, THREE.Object3D[]>

function addPart(parts: PartsMap, id: string, ...objects: THREE.Object3D[]): void {
  const list = parts[id] ?? []
  for (const obj of objects) list.push(obj)
  parts[id] = list
}

export const L5_MAIN_PRANG = {
  baseWidth: 8.8,
  height: 25.8,
  plinthRatio: 0.12,
  shaftRatio: 0.38,
  spireRatio: 0.5,
  finialScale: 1,
} as const

type BoxSpec = { p: [number, number, number]; s: [number, number, number]; ry?: number; rx?: number; rz?: number }

function localMat4(spec: BoxSpec): THREE.Matrix4 {
  const o = new THREE.Object3D()
  o.position.set(spec.p[0], spec.p[1], spec.p[2])
  o.rotation.set(spec.rx ?? 0, spec.ry ?? 0, spec.rz ?? 0)
  o.scale.set(spec.s[0], spec.s[1], spec.s[2])
  o.updateMatrix()
  return o.matrix.clone()
}

function parentedMat4(parent: THREE.Matrix4, spec: BoxSpec): THREE.Matrix4 {
  return parent.clone().multiply(localMat4(spec))
}

function sideRoot(ang: number, x = 0, z = 0): THREE.Matrix4 {
  const o = new THREE.Object3D()
  o.position.set(x, 0, z)
  o.rotation.set(0, ang, 0)
  o.updateMatrix()
  return o.matrix.clone()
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

export function buildMainPrangDetail(parent: THREE.Group, mats: L5Materials): void {
  const W = L5_MAIN_PRANG.baseWidth
  const H = L5_MAIN_PRANG.height
  const plinthH = H * L5_MAIN_PRANG.plinthRatio
  const shaftH = H * L5_MAIN_PRANG.shaftRatio
  const spireH = H * L5_MAIN_PRANG.spireRatio
  const coreW = W * 0.62
  const coreHalf = coreW * 0.5
  const nw = coreW * 0.36
  const nh = shaftH * 0.72
  const nd = coreW * 0.22
  const porchFront = coreHalf + nd * 0.75
  const detail = new THREE.Group()

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b100a, roughness: 0.95 })
  const rainMat = new THREE.MeshStandardMaterial({ color: 0x4a3929, roughness: 0.96 })
  const unitBox = new THREE.BoxGeometry(1, 1, 1)

  const shaftFaceDepth = (absU: number): number => (absU <= 1.528 ? 2.728 : absU <= 1.855 ? 2.51 : 2.237)
  const warmFrames: THREE.Matrix4[] = []
  const agedCheeks: THREE.Matrix4[] = []
  const darkPanels: THREE.Matrix4[] = []
  const goldStrips: THREE.Matrix4[] = []
  const nailMats: THREE.Matrix4[] = []
  const rainMats: THREE.Matrix4[] = []
  const spallMats: THREE.Matrix4[] = []

  for (let side = 0; side < 4; side++) {
    const ang = (side * Math.PI) / 2
    const rootM = sideRoot(ang)
    // projecting porch frames (lintel, outer pilasters, stepped pediment)
    warmFrames.push(parentedMat4(rootM, { p: [0, plinthH + nh + 0.12, porchFront - 0.05], s: [nw + 0.75, 0.26, 0.5] }))
    warmFrames.push(parentedMat4(rootM, { p: [-(nw * 0.5 + 0.18), plinthH + nh * 0.5, porchFront - 0.02], s: [0.22, nh + 0.1, 0.35] }))
    warmFrames.push(parentedMat4(rootM, { p: [nw * 0.5 + 0.18, plinthH + nh * 0.5, porchFront - 0.02], s: [0.22, nh + 0.1, 0.35] }))
    warmFrames.push(parentedMat4(rootM, { p: [0, plinthH + nh + 0.35, porchFront - 0.12], s: [1.9, 0.18, 0.4] }))
    warmFrames.push(parentedMat4(rootM, { p: [0, plinthH + nh + 0.54, porchFront - 0.2], s: [1.1, 0.16, 0.34] }))

    // steep stair side cheeks (slope follows the 4-side stairs up to the halfway niches)
    const runLen = plinthH * 0.9
    const slopeLen = Math.hypot(plinthH, runLen)
    const slopeRx = -Math.atan2(plinthH, -runLen)
    for (const sgn of [-1, 1]) {
      agedCheeks.push(
        parentedMat4(rootM, {
          p: [sgn * (W * 0.1 + 0.2), plinthH * 0.5, W * 0.5 + runLen * 0.5],
          s: [0.24, 0.55, slopeLen],
          rx: slopeRx,
        }),
      )
    }

    // dark halfway niche openings: side reveals + header shadow around the figure
    darkPanels.push(parentedMat4(rootM, { p: [-(nw * 0.3), plinthH + nh * 0.47, porchFront - 0.24], s: [0.14, nh * 0.7, 0.26] }))
    darkPanels.push(parentedMat4(rootM, { p: [nw * 0.3, plinthH + nh * 0.47, porchFront - 0.24], s: [0.14, nh * 0.7, 0.26] }))
    darkPanels.push(parentedMat4(rootM, { p: [0, plinthH + nh * 0.78, porchFront - 0.2], s: [nw * 0.72, 0.36, 0.28] }))

    // gold-sheet edge hints along cornices and porch frames
    goldStrips.push(parentedMat4(rootM, { p: [0, plinthH + nh + 0.27, porchFront + 0.2], s: [nw + 0.5, 0.05, 0.04] }))
    goldStrips.push(parentedMat4(rootM, { p: [nw * 0.5 + 0.18, plinthH + nh * 0.55, porchFront + 0.16], s: [0.05, nh * 0.5, 0.04] }))
    goldStrips.push(parentedMat4(rootM, { p: [0, plinthH + 0.06, porchFront + 0.28], s: [nw * 0.9, 0.04, 0.05] }))

    // nail holes for gold-plated tin sheet fixings over the shaft faces
    for (let k = -4; k <= 4; k++) {
      const u = k * 0.5
      for (let y = plinthH + 0.4; y <= plinthH + shaftH - 0.35; y += 0.72) {
        const inPorch = Math.abs(u) < nw * 0.62 && y < plinthH + nh + 0.4
        if (inPorch) continue
        const jitter = (hash2(side * 17.1 + u, y * 3.7) - 0.5) * 0.07
        const ju = u + jitter
        nailMats.push(parentedMat4(rootM, {
          p: [ju, y + jitter, shaftFaceDepth(Math.abs(ju)) + 0.04],
          s: [0.05, 0.05, 0.05],
        }))
      }
    }

    // rain streaks down shaft faces outside the porch
    for (const u of [-coreHalf * 0.72, -coreHalf * 0.52, coreHalf * 0.52, coreHalf * 0.72]) {
      const faceZ = shaftFaceDepth(Math.abs(u)) + 0.04
      for (let k = 0; k < 2; k++) {
        const y0 = plinthH + 0.6 + k * shaftH * 0.42 + hash2(side * 9.3 + u, k) * 1.2
        const len = 0.9 + hash2(side + u, k * 5.1) * 1.9
        rainMats.push(parentedMat4(rootM, {
          p: [u + (hash2(u, k) - 0.5) * 0.3, y0 + len * 0.5, faceZ],
          s: [0.11, len, 0.03],
        }))
      }
    }

    // exposed laterite spall patches near the shaft base
    const spallU1 = coreHalf * 0.68
    spallMats.push(parentedMat4(rootM, {
      p: [spallU1, plinthH + 0.75, shaftFaceDepth(spallU1) + 0.04],
      s: [0.42, 0.9, 0.05],
      rz: (hash2(side, 2.2) - 0.5) * 0.2,
    }))
    const spallU2 = coreHalf * 0.62
    spallMats.push(parentedMat4(rootM, {
      p: [-spallU2, plinthH + shaftH * 0.28, shaftFaceDepth(spallU2) + 0.04],
      s: [0.34, 1.15, 0.05],
      rz: (hash2(side, 7.4) - 0.5) * 0.16,
    }))
  }

  // east chamber entrance (only east niche enters the chamber)
  const eastM = sideRoot(Math.PI / 2)
  darkPanels.push(parentedMat4(eastM, { p: [0, plinthH + 1.02, porchFront - 0.22], s: [1.3, 2.15, 0.12] }))
  warmFrames.push(parentedMat4(eastM, { p: [-0.68, plinthH + 1.08, porchFront - 0.06], s: [0.16, 2.3, 0.32] }))
  warmFrames.push(parentedMat4(eastM, { p: [0.68, plinthH + 1.08, porchFront - 0.06], s: [0.16, 2.3, 0.32] }))
  warmFrames.push(parentedMat4(eastM, { p: [0, plinthH + 2.2, porchFront - 0.04], s: [1.56, 0.2, 0.38] }))
  warmFrames.push(parentedMat4(eastM, { p: [0, plinthH + 0.08, porchFront + 0.28], s: [1.45, 0.16, 0.62] }))

  // rain streaks + spall on the 7 spire tiers
  let curY = plinthH + shaftH
  for (let t = 0; t < 7; t++) {
    const frac = t / 7
    const scale = Math.pow(1 - frac * 0.72, 1.15)
    const th = (spireH / 7) * (1.06 - frac * 0.12)
    const tw = coreW * 0.84 * scale
    if (t < 6) {
      for (let side = 0; side < 4; side++) {
        const ang = (side * Math.PI) / 2
        const rootM = sideRoot(ang)
        if (t % 2 === 0) {
          rainMats.push(parentedMat4(rootM, {
            p: [(hash2(t, side + 3.1) - 0.5) * tw * 0.5, curY + th * 0.5, tw * 0.6],
            s: [0.12, th * 0.72, 0.03],
          }))
        } else {
          spallMats.push(parentedMat4(rootM, {
            p: [tw * 0.32, curY + th * 0.42, tw * 0.6],
            s: [tw * 0.24, th * 0.45, 0.05],
          }))
        }
        if (t === 0 || t === 2 || t === 4) {
          goldStrips.push(parentedMat4(rootM, {
            p: [0, curY + th * 0.82, tw * 0.6],
            s: [tw * 0.55, 0.045, 0.04],
          }))
        }
      }
    }
    curY += th
  }

  detail.add(makeInstanced(unitBox, mats.stuccoWarmWhite, warmFrames, true))
  detail.add(makeInstanced(unitBox, mats.stuccoAgedMat, agedCheeks, true))
  detail.add(makeInstanced(unitBox, darkMat, darkPanels, false))
  detail.add(makeInstanced(unitBox, mats.goldLeafMat, goldStrips, false))
  detail.add(makeInstanced(unitBox, darkMat, nailMats, false))
  detail.add(makeInstanced(unitBox, rainMat, rainMats, false))
  detail.add(makeInstanced(unitBox, mats.sharedLateriteMat, spallMats, false))
  parent.add(detail)
}

export type MeruInfo = { corner: boolean; height: number; width: number; buddhas: number; openings: number }

export function buildMerusDetail(root: THREE.Group, parts: PartsMap, mats: L5Materials, centerX: number, radius: number): MeruInfo[] {
  const lacquerMat = mats.blackLacquerGoldMat ?? mats.goldLeafMat
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b100a, roughness: 0.95 })
  const offsets: Array<[number, number]> = [
    [-radius, -radius], [0, -radius], [radius, -radius],
    [-radius, 0], [radius, 0],
    [-radius, radius], [0, radius], [radius, radius],
  ]
  const info: MeruInfo[] = []
  const boxGeo = new THREE.BoxGeometry(1, 1, 1)
  const sphereGeo = new THREE.SphereGeometry(1, 8, 6)
  const cone4Geo = new THREE.ConeGeometry(1, 1, 4)
  const cone6Geo = new THREE.ConeGeometry(1, 1, 6)

  for (const [mx, mz] of offsets) {
    const corner = mx !== 0 && mz !== 0
    const W = corner ? 5.2 : 4.6
    const H = corner ? 25.4 : 25.0
    const meruGrp = new THREE.Group()
    meruGrp.position.set(centerX + mx, 0, mz)

    const brickMats: THREE.Matrix4[] = []
    const stuccoMats: THREE.Matrix4[] = []
    const reliefMats: THREE.Matrix4[] = []
    const darkMats: THREE.Matrix4[] = []
    const starMats: THREE.Matrix4[] = []
    const pedimentMats: THREE.Matrix4[] = []
    const bodyBoxMats: THREE.Matrix4[] = []
    const headMats: THREE.Matrix4[] = []
    const crownMats: THREE.Matrix4[] = []
    const goldSphereMats: THREE.Matrix4[] = []
    const budSphereMats: THREE.Matrix4[] = []

    const hb = H * 0.055
    brickMats.push(localMat4({ p: [0, hb * 0.2, 0], s: [W * 1.02, hb * 0.4, W * 1.02] }))
    brickMats.push(localMat4({ p: [0, hb * 0.55, 0], s: [W * 0.95, hb * 0.32, W * 0.95] }))
    stuccoMats.push(localMat4({ p: [0, hb * 0.78, 0], s: [W * 0.9, hb * 0.12, W * 0.9] }))
    stuccoMats.push(localMat4({ p: [0, hb, 0], s: [W * 0.86, hb * 0.12, W * 0.86] }))

    const tierH = H * 0.66
    const weights = [1.12, 1.08, 1.04, 1.0, 0.96, 0.92, 0.88]
    let curY = hb
    let w0 = W * 0.92
    let th0 = 0
    for (let t = 0; t < 7; t++) {
      const th = (tierH * weights[t]) / 7
      const w = W * 0.92 * (1 - t * 0.075)
      if (t === 0) { w0 = w; th0 = th }
      brickMats.push(localMat4({ p: [0, curY + th * 0.39, 0], s: [w * 0.8, th * 0.78, w * 0.8] }))
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          brickMats.push(localMat4({ p: [sx * w * 0.38, curY + th * 0.39, sz * w * 0.38], s: [w * 0.22, th * 0.82, w * 0.22] }))
        }
      }
      stuccoMats.push(localMat4({ p: [0, curY + th * 0.06, 0], s: [w * 0.88, th * 0.08, w * 0.88] }))
      stuccoMats.push(localMat4({ p: [0, curY + th * 0.9, 0], s: [w * 1.06, th * 0.1, w * 1.06] }))
      curY += th
    }

    // 12 exterior relief strips clockwise around the base stage
    const stripSides: Array<[number, number]> = [[0, 1], [1, 0], [0, -1], [-1, 0]]
    for (const [nx, nz] of stripSides) {
      const ry = Math.atan2(nx, nz)
      for (const u of [-W * 0.26, 0, W * 0.26]) {
        const tx = nz
        const tz = -nx
        reliefMats.push(localMat4({
          p: [nx * W * 0.45 + tx * u, hb + H * 0.036, nz * W * 0.45 + tz * u],
          s: [W * 0.12, H * 0.072, 0.1],
          ry,
        }))
      }
    }

    // openings: corner 2 / midpoint 3; crowned Buddhas: corner 2 / midpoint 1 outward
    let faces: Array<[number, number]>
    if (corner) {
      faces = [[Math.sign(mx), 0], [0, Math.sign(mz)]]
    } else if (mx === 0) {
      faces = [[0, Math.sign(mz)], [1, 0], [-1, 0]]
    } else {
      faces = [[Math.sign(mx), 0], [0, 1], [0, -1]]
    }
    const faceOffset = w0 * 0.4 + 0.03
    const openH = H * 0.07
    const yOpen = hb + th0 * 0.5
    let buddhas = 0
    for (const [nx, nz] of faces) {
      const ry = Math.atan2(nx, nz)
      const tx = nz
      const tz = -nx
      const outward = nx * mx + nz * mz > 0.1
      darkMats.push(localMat4({ p: [nx * faceOffset, yOpen, nz * faceOffset], s: [0.95, openH, 0.12], ry }))
      // frame jambs, lintel, pediment
      for (const sgn of [-1, 1]) {
        stuccoMats.push(localMat4({
          p: [nx * (faceOffset + 0.04) + tx * sgn * 0.53, yOpen, nz * (faceOffset + 0.04) + tz * sgn * 0.53],
          s: [0.14, openH * 1.08, 0.18],
          ry,
        }))
      }
      stuccoMats.push(localMat4({ p: [nx * (faceOffset + 0.05), yOpen + openH * 0.5 + 0.1, nz * (faceOffset + 0.05)], s: [1.3, 0.16, 0.2], ry }))
      pedimentMats.push(localMat4({ p: [nx * (faceOffset + 0.06), yOpen + openH * 0.5 + 0.4, nz * (faceOffset + 0.06)], s: [0.62, 0.42, 0.16], ry: ry + Math.PI / 4 }))
      // dark ceiling soffit + gold star dots on the black-lacquer wood ceiling
      darkMats.push(localMat4({ p: [nx * (faceOffset - 0.02), yOpen + openH * 0.42, nz * (faceOffset - 0.02)], s: [0.96, 0.1, 0.36], ry }))
      for (let s = 0; s < 5; s++) {
        const u = (s % 3 - 1) * 0.24
        const yOff = yOpen + openH * 0.06 + Math.floor(s / 3) * 0.28
        const nOff = faceOffset + 0.07
        starMats.push(localMat4({
          p: [nx * nOff + tx * u, yOff, nz * nOff + tz * u],
          s: [0.07, 0.07, 0.04],
          ry,
        }))
      }
      const hasBuddha = corner ? true : outward
      if (hasBuddha) {
        buddhas++
        const nOff = faceOffset + 0.12
        const baseY = yOpen - openH * 0.36
        const place = (u: number, y: number, extraN = 0): [number, number, number] => [
          nx * (nOff + extraN) + tx * u,
          y,
          nz * (nOff + extraN) + tz * u,
        ]
        brickMats.push(localMat4({ p: place(0, baseY + 0.08), s: [0.5, 0.16, 0.34], ry }))
        bodyBoxMats.push(localMat4({ p: place(0, baseY + 0.22), s: [0.46, 0.12, 0.3], ry }))
        bodyBoxMats.push(localMat4({ p: place(0, baseY + 0.46), s: [0.3, 0.36, 0.2], ry }))
        bodyBoxMats.push(localMat4({ p: place(0, baseY + 0.3, 0.1), s: [0.28, 0.08, 0.14], ry }))
        headMats.push(localMat4({ p: place(0, baseY + 0.72), s: [0.135, 0.135, 0.135], ry }))
        headMats.push(localMat4({ p: place(0, baseY + 0.86), s: [0.06, 0.08, 0.06], ry }))
        crownMats.push(localMat4({ p: place(0, baseY + 0.96), s: [0.16, 0.22, 0.16], ry }))
      }
    }

    // upper spire: 5 diminishing blocks, lotus bud, neutral gold orb/tip (finial form UNKNOWN)
    const spireStart = curY
    const rem = H - spireStart
    const blockH = rem * 0.6
    const blockWeights = [1.25, 1.1, 1.0, 0.9, 0.75]
    for (let t = 0; t < 5; t++) {
      const th = (blockH * blockWeights[t]) / 5
      const wb = W * 0.47 * (1 - t * 0.145)
      brickMats.push(localMat4({ p: [0, curY + th * 0.39, 0], s: [wb, th * 0.82, wb] }))
      stuccoMats.push(localMat4({ p: [0, curY + th * 0.92, 0], s: [wb * 1.08, th * 0.12, wb * 1.08] }))
      curY += th
    }
    const rem2 = Math.max(0.1, H - curY)
    budSphereMats.push(localMat4({ p: [0, curY + rem2 * 0.45, 0], s: [W * 0.11, W * 0.16, W * 0.11] }))
    goldSphereMats.push(localMat4({ p: [0, curY + rem2 * 0.78, 0], s: [0.17, 0.2, 0.17] }))
    crownMats.push(localMat4({ p: [0, curY + rem2 * 0.93, 0], s: [0.11, 0.58, 0.11] }))

    meruGrp.add(makeInstanced(boxGeo, mats.sharedBrickTowerMat, brickMats, true))
    meruGrp.add(makeInstanced(boxGeo, mats.stuccoAgedMat, stuccoMats, true))
    meruGrp.add(makeInstanced(boxGeo, mats.stuccoReliefMat, reliefMats, false))
    meruGrp.add(makeInstanced(boxGeo, darkMat, darkMats, false))
    meruGrp.add(makeInstanced(boxGeo, mats.goldLeafMat, starMats, false))
    meruGrp.add(makeInstanced(cone4Geo, mats.stuccoAgedMat, pedimentMats, false))
    meruGrp.add(makeInstanced(boxGeo, lacquerMat, bodyBoxMats, false))
    meruGrp.add(makeInstanced(sphereGeo, lacquerMat, headMats, false))
    meruGrp.add(makeInstanced(cone6Geo, mats.goldLeafMat, crownMats, false))
    meruGrp.add(makeInstanced(sphereGeo, mats.goldLeafMat, goldSphereMats, false))
    meruGrp.add(makeInstanced(sphereGeo, mats.stuccoAgedMat, budSphereMats, false))

    root.add(meruGrp)
    addPart(parts, "merus", meruGrp)
    addPart(parts, "compound", meruGrp)
    info.push({ corner, height: H, width: W, buddhas, openings: faces.length })
  }
  return info
}

export type CloisterSpec = { centerX: number; radius: number; wallThickness: number }

type SeatSpec = { x: number; z: number; rotY: number }

export function buildCloisterDetail(root: THREE.Group, parts: PartsMap, mats: L5Materials, spec: CloisterSpec): void {
  const { centerX, radius: R, wallThickness } = spec
  const lacquerMat = mats.blackLacquerGoldMat ?? mats.goldLeafMat
  const group = new THREE.Group()

  const seats: SeatSpec[] = []
  const inR = R - 1.15
  for (let side = 0; side < 4; side++) {
    const ang = (side * Math.PI) / 2
    for (const seg of [-1, 1]) {
      for (let k = 0; k < 13; k++) {
        const along = seg * (1.2 + ((k + 0.5) / 13) * (10.8 - 1.2))
        const px = centerX + Math.sin(ang) * inR + Math.cos(ang) * along
        const pz = Math.cos(ang) * inR - Math.sin(ang) * along
        seats.push({ x: px, z: pz, rotY: Math.atan2(centerX - px, -pz) })
      }
    }
  }
  // 16 meru-flankers: 2 per meru, tucked into the inner side of each meru
  const meruOffsets: Array<[number, number]> = [
    [-R, -R], [0, -R], [R, -R],
    [-R, 0], [R, 0],
    [-R, R], [0, R], [R, R],
  ]
  for (const [mx, mz] of meruOffsets) {
    const corner = mx !== 0 && mz !== 0
    const rl = Math.hypot(mx, mz)
    const rx = mx / rl, rz = mz / rl
    const tx = -rz, tz = rx
    const inward = corner ? 2.15 : 1.6
    const tangent = corner ? 0.65 : 0.8
    for (const sgn of [-1, 1]) {
      const fx = centerX + mx - rx * inward + tx * tangent * sgn
      const fz = mz - rz * inward + tz * tangent * sgn
      seats.push({ x: fx, z: fz, rotY: Math.atan2(centerX - fx, -fz) })
    }
  }

  const count = seats.length
  const dummy = new THREE.Object3D()
  const buildStatueInstances = (geo: THREE.BufferGeometry, mat: THREE.Material): THREE.InstancedMesh => {
    const inst = new THREE.InstancedMesh(geo, mat, count)
    for (let i = 0; i < count; i++) {
      dummy.position.set(seats[i].x, 0, seats[i].z)
      dummy.rotation.set(0, seats[i].rotY, 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      inst.setMatrixAt(i, dummy.matrix)
    }
    inst.count = count
    inst.castShadow = false
    inst.receiveShadow = true
    inst.instanceMatrix.needsUpdate = true
    inst.computeBoundingBox()
    inst.computeBoundingSphere()
    return inst
  }

  const pedGeo = new THREE.BoxGeometry(0.58, 0.34, 0.5).translate(0, 0.17, 0)
  const legGeo = new THREE.BoxGeometry(0.54, 0.16, 0.36).translate(0, 0.42, 0)
  const torsoGeo = new THREE.BoxGeometry(0.34, 0.5, 0.25).translate(0, 0.75, 0)
  const headGeo = new THREE.SphereGeometry(0.15, 10, 8).translate(0, 1.11, 0)
  const ushGeo = new THREE.SphereGeometry(0.065, 6, 6).translate(0, 1.27, 0)
  const handGeo = new THREE.BoxGeometry(0.3, 0.09, 0.16).translate(0, 0.55, 0.14)
  group.add(buildStatueInstances(pedGeo, mats.sharedBrickMat))
  group.add(buildStatueInstances(legGeo, lacquerMat))
  group.add(buildStatueInstances(torsoGeo, lacquerMat))
  group.add(buildStatueInstances(headGeo, lacquerMat))
  group.add(buildStatueInstances(ushGeo, lacquerMat))
  group.add(buildStatueInstances(handGeo, lacquerMat))

  // slender gallery pillars along the open inner side
  const pillarGeo = new THREE.CylinderGeometry(0.12, 0.14, 3.15, 8).translate(0, 1.575, 0)
  const pillarPos: THREE.Matrix4[] = []
  const pillarR = R - 2.55
  for (let side = 0; side < 4; side++) {
    const ang = (side * Math.PI) / 2
    for (let k = 0; k < 8; k++) {
      const along = -9.45 + k * 2.7
      pillarPos.push(localMat4({
        p: [centerX + Math.sin(ang) * pillarR + Math.cos(ang) * along, 0, Math.cos(ang) * pillarR - Math.sin(ang) * along],
        s: [1, 1, 1],
      }))
    }
  }
  group.add(makeInstanced(pillarGeo, mats.stuccoAgedMat, pillarPos, true))

  // outer false-window mullion pattern
  const winDark: THREE.Matrix4[] = []
  const winFrame: THREE.Matrix4[] = []
  const rOutFace = R + wallThickness * 0.5 + 0.02
  const stations = [-10.2, -7.3, -4.4, -1.6, 1.6, 4.4, 7.3, 10.2]
  const unitBox = new THREE.BoxGeometry(1, 1, 1)
  for (let side = 0; side < 4; side++) {
    const ang = (side * Math.PI) / 2
    const rootM = sideRoot(ang, centerX, 0)
    for (const along of stations) {
      const basePos: [number, number, number] = [along, 1.15, rOutFace]
      winDark.push(parentedMat4(rootM, { p: basePos, s: [0.95, 1.25, 0.1] }))
      winFrame.push(parentedMat4(rootM, { p: [along, 1.79, rOutFace + 0.03], s: [1.08, 0.1, 0.14] }))
      winFrame.push(parentedMat4(rootM, { p: [along, 0.51, rOutFace + 0.03], s: [1.08, 0.1, 0.14] }))
      for (const mu of [-0.3, -0.1, 0.1, 0.3]) {
        winFrame.push(parentedMat4(rootM, { p: [along + mu, 1.15, rOutFace + 0.04], s: [0.055, 1.16, 0.12] }))
      }
    }
  }
  group.add(makeInstanced(unitBox, mats.stuccoAgedMat, winDark, false))
  group.add(makeInstanced(unitBox, mats.stuccoWarmWhite, winFrame, false))

  // inner Vessantara panel strips
  const panelMats: THREE.Matrix4[] = []
  const rInFace = R - wallThickness * 0.5 - 0.035
  for (let side = 0; side < 4; side++) {
    const ang = (side * Math.PI) / 2
    const rootM = sideRoot(ang, centerX, 0)
    for (let k = 0; k < 24; k++) {
      const along = -10.35 + k * 0.9
      panelMats.push(parentedMat4(rootM, { p: [along, 1.76, rInFace], s: [0.62, 0.46, 0.08] }))
    }
  }
  group.add(makeInstanced(unitBox, mats.stuccoReliefMat, panelMats, false))

  // gallery roof: gabled ring with tile ridge and beams
  const roofGroup = new THREE.Group()
  const rOutEave = R + 0.8
  const rInEave = R - 3.0
  const ridgeZ = R - 1.25
  const ridgeY = 4.55
  const eaveOutY = 3.55
  const eaveInY = 3.45
  const slabLenX = 2 * R + 0.9
  const addSlab = (sideGrp: THREE.Group, z1: number, y1: number, z2: number, y2: number): void => {
    const dz = z2 - z1
    const dy = y2 - y1
    const len = Math.hypot(dy, dz)
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(slabLenX, 0.14, len),
      mats.roofTileRedMat,
    )
    slab.position.set(0, (y1 + y2) * 0.5, (z1 + z2) * 0.5)
    slab.rotation.x = -Math.atan2(dy, dz)
    slab.castShadow = true
    sideGrp.add(slab)
  }
  for (let side = 0; side < 4; side++) {
    const ang = (side * Math.PI) / 2
    const sideGrp = new THREE.Group()
    sideGrp.position.set(centerX, 0, 0)
    sideGrp.rotation.y = ang
    addSlab(sideGrp, ridgeZ, ridgeY, rOutEave, eaveOutY)
    addSlab(sideGrp, ridgeZ, ridgeY, rInEave, eaveInY)
    const ridge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, slabLenX, 6),
      mats.roofTileRedMat,
    )
    ridge.rotation.z = Math.PI / 2
    ridge.position.set(0, ridgeY + 0.05, ridgeZ)
    sideGrp.add(ridge)
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2 * pillarR + 0.9, 0.2, 0.18), mats.darkTimberMat)
    beam.position.set(0, 3.2, pillarR)
    sideGrp.add(beam)
    roofGroup.add(sideGrp)
  }
  group.add(roofGroup)

  // east and west doorway dark recesses with frames
  const doorDark = new THREE.MeshStandardMaterial({ color: 0x1d120c, roughness: 0.95 })
  for (const sgn of [-1, 1]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(wallThickness + 0.12, 1.85, 1.6), doorDark)
    door.position.set(centerX + sgn * R, 0.95, 0)
    group.add(door)
    for (const zs of [-0.9, 0.9]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.1, 0.24), mats.stuccoWarmWhite)
      jamb.position.set(centerX + sgn * (R + wallThickness * 0.5 + 0.06), 1.08, zs)
      group.add(jamb)
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 2.35), mats.stuccoWarmWhite)
    lintel.position.set(centerX + sgn * (R + wallThickness * 0.5 + 0.06), 2.2, 0)
    group.add(lintel)
  }

  root.add(group)
  addPart(parts, "cloister", group)
  addPart(parts, "compound", group)
}

export function buildSubPrangsDetail(
  root: THREE.Group,
  parts: PartsMap,
  mats: L5Materials,
  centerX: number,
  baseY: number,
  offsets: Array<[number, number]>,
): void {
  const W = 4.0
  const H = 6.2
  const plinthH = H * 0.22
  const shaftH = H * 0.3
  const spireH = H * 0.4
  const coreW = W * 0.62
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x24140c, roughness: 0.96 })
  const unitBox = new THREE.BoxGeometry(1, 1, 1)

  for (let i = 0; i < offsets.length; i++) {
    const [sx, sz] = offsets[i]
    const variant = i % 2
    const sub = createRedentedPrang(W, H, mats, false, { finialScale: 0.85 })
    sub.position.set(centerX + sx, baseY, sz)

    const laterite: THREE.Matrix4[] = []
    const cracks: THREE.Matrix4[] = []
    const gold: THREE.Matrix4[] = []
    const faceSpecs: Array<[number, number]> = [[0, 1], [1, 0], [0, -1], [-1, 0]]
    if (variant === 0) {
      // stucco loss exposing laterite on west + south shaft faces, small spire patch
      for (const [nx, nz] of [faceSpecs[3], faceSpecs[0]]) {
        const ry = Math.atan2(nx, nz)
        laterite.push(localMat4({ p: [nx * coreW * 0.505, plinthH + shaftH * 0.42, nz * coreW * 0.505], s: [coreW * 0.34, shaftH * 0.52, 0.06], ry, rz: 0.08 * nx }))
        laterite.push(localMat4({ p: [nx * coreW * 0.4 + nz * 0.35, plinthH + shaftH * 0.2, nz * coreW * 0.4 - nx * 0.35], s: [coreW * 0.2, shaftH * 0.3, 0.06], ry }))
        cracks.push(localMat4({ p: [nx * coreW * 0.51, plinthH + shaftH * 0.68, nz * coreW * 0.51], s: [0.08, shaftH * 0.32, 0.05], ry, rz: 0.2 * nx }))
      }
      laterite.push(localMat4({ p: [0, plinthH + shaftH + spireH * 0.18, coreW * 0.42], s: [coreW * 0.3, spireH * 0.16, 0.06] }))
      gold.push(localMat4({ p: [coreW * 0.32, plinthH + shaftH * 0.82, coreW * 0.5], s: [coreW * 0.26, 0.05, 0.04] }))
    } else {
      // second damage pattern: north/east shaft patches + larger spire base loss + chipped niche lip
      for (const [nx, nz] of [faceSpecs[2], faceSpecs[1]]) {
        const ry = Math.atan2(nx, nz)
        laterite.push(localMat4({ p: [nx * coreW * 0.505, plinthH + shaftH * 0.55, nz * coreW * 0.505], s: [coreW * 0.42, shaftH * 0.58, 0.06], ry, rz: -0.06 * nz }))
        laterite.push(localMat4({ p: [nx * coreW * 0.32, plinthH + shaftH * 0.25, nz * coreW * 0.5], s: [coreW * 0.16, shaftH * 0.26, 0.06], ry }))
        cracks.push(localMat4({ p: [nx * coreW * 0.51, plinthH + shaftH * 0.3, nz * coreW * 0.51], s: [0.07, shaftH * 0.4, 0.05], ry, rz: -0.15 }))
      }
      laterite.push(localMat4({ p: [coreW * 0.22, plinthH + shaftH + spireH * 0.14, coreW * 0.42], s: [coreW * 0.46, spireH * 0.2, 0.06] }))
      laterite.push(localMat4({ p: [-coreW * 0.3, plinthH + shaftH + spireH * 0.34, -coreW * 0.3], s: [coreW * 0.18, spireH * 0.16, 0.06] }))
      darkMat.name = "l5SubPrangDark"
      cracks.push(localMat4({ p: [0, plinthH + 0.25, coreW * 0.55], s: [coreW * 0.5, 0.16, 0.1] }))
      gold.push(localMat4({ p: [-coreW * 0.28, plinthH + shaftH * 0.72, -coreW * 0.5], s: [coreW * 0.2, 0.05, 0.04] }))
    }
    sub.add(makeInstanced(unitBox, mats.sharedLateriteMat, laterite, true))
    sub.add(makeInstanced(unitBox, darkMat, cracks, false))
    sub.add(makeInstanced(unitBox, mats.goldLeafMat, gold, false))

    root.add(sub)
    addPart(parts, "subPrangs", sub)
    addPart(parts, "compound", sub)
  }
}

type GateSpec = { x: number; z: number; rotY: number }

function wallLineSegments(
  axis: "x" | "z",
  fixed: number,
  min: number,
  max: number,
  gaps: number[],
  gapHalf: number,
  height: number,
  thick: number,
  yOffset = 0,
): { boxes: BoxSpec[]; copings: BoxSpec[] } {
  const boxes: BoxSpec[] = []
  const copings: BoxSpec[] = []
  const sorted = gaps.slice().sort((a, b) => a - b)
  let cur = min
  const pushSeg = (a: number, b: number): void => {
    if (b - a < 0.15) return
    const mid = (a + b) * 0.5
    const len = b - a
    if (axis === "x") {
      boxes.push({ p: [mid, yOffset + height * 0.5, fixed], s: [len, height, thick] })
      copings.push({ p: [mid, yOffset + height + 0.07, fixed], s: [len + 0.08, 0.14, thick + 0.16] })
    } else {
      boxes.push({ p: [fixed, yOffset + height * 0.5, mid], s: [thick, height, len] })
      copings.push({ p: [fixed, yOffset + height + 0.07, mid], s: [thick + 0.16, 0.14, len + 0.08] })
    }
  }
  for (const g of sorted) {
    if (g - gapHalf > cur) pushSeg(cur, g - gapHalf)
    cur = Math.max(cur, g + gapHalf)
  }
  if (max > cur) pushSeg(cur, max)
  return { boxes, copings }
}

function buildGateBatch(
  specs: GateSpec[],
  mats: L5Materials,
  darkMat: THREE.MeshStandardMaterial,
  emphasized: boolean[],
): THREE.Group {
  const grp = new THREE.Group()
  const unitBox = new THREE.BoxGeometry(1, 1, 1)
  const archRingGeo = new THREE.TorusGeometry(1.02, 0.16, 6, 12, Math.PI)
  const roofTierGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true, 0, Math.PI)
  roofTierGeo.rotateZ(Math.PI / 2)
  const ribGeo = new THREE.TorusGeometry(1, 0.05, 4, 10, Math.PI)
  ribGeo.rotateY(Math.PI / 2)
  const crestConeGeo = new THREE.ConeGeometry(1, 1, 4)

  const pierMats: THREE.Matrix4[] = []
  const darkMats: THREE.Matrix4[] = []
  const ringMats: THREE.Matrix4[] = []
  const emphasisMats: THREE.Matrix4[] = []
  const roofMats: THREE.Matrix4[] = []
  const ribMats: THREE.Matrix4[] = []
  const crestBoxMats: THREE.Matrix4[] = []
  const crestConeMats: THREE.Matrix4[] = []

  specs.forEach((spec, gi) => {
    const gateRoot = new THREE.Object3D()
    gateRoot.position.set(spec.x, 0, spec.z)
    gateRoot.rotation.y = spec.rotY
    gateRoot.updateMatrix()
    const G = gateRoot.matrix.clone()

    for (const sgn of [-1, 1]) {
      pierMats.push(parentedMat4(G, { p: [sgn * 1.18, 1.15, 0], s: [0.65, 2.3, 1.5] }))
    }
    darkMats.push(parentedMat4(G, { p: [0, 1.02, 0], s: [1.75, 2.05, 1.72] }))
    ringMats.push(parentedMat4(G, { p: [0, 2.02, 0.86], s: [1, 1, 1] }))
    ringMats.push(parentedMat4(G, { p: [0, 2.02, -0.86], s: [1, 1, 1] }))
    if (emphasized[gi]) {
      emphasisMats.push(parentedMat4(G, { p: [0, 2.02, 0.9], s: [1.1, 1.1, 1.1] }))
      emphasisMats.push(parentedMat4(G, { p: [0, 2.02, -0.9], s: [1.1, 1.1, 1.1] }))
    }
    for (let t = 0; t < 3; t++) {
      const radius = 1.55 - t * 0.32
      const lenX = 3.2 - t * 0.42
      const baseY = 2.25 + t * 0.48
      roofMats.push(parentedMat4(G, { p: [0, baseY, 0], s: [lenX, radius, radius] }))
      for (let k = 0; k < 5; k++) {
        const x = ((k + 0.5) / 5 - 0.5) * lenX * 0.84
        ribMats.push(parentedMat4(G, { p: [x, baseY, 0], s: [1, radius * 1.01, radius * 1.01] }))
      }
    }
    crestBoxMats.push(parentedMat4(G, { p: [0, 4.25, 0], s: [1.0, 0.22, 0.5] }))
    crestConeMats.push(parentedMat4(G, { p: [0, 4.68, 0], s: [0.3, 0.6, 0.3], ry: Math.PI / 4 }))
  })

  grp.add(makeInstanced(unitBox, mats.sharedBrickWideMat, pierMats, true))
  grp.add(makeInstanced(unitBox, darkMat, darkMats, false))
  grp.add(makeInstanced(archRingGeo, mats.stuccoAgedMat, ringMats, false))
  grp.add(makeInstanced(roofTierGeo, mats.stuccoAgedMat, roofMats, true))
  grp.add(makeInstanced(ribGeo, mats.stuccoWarmWhite, ribMats, false))
  grp.add(makeInstanced(unitBox, mats.stuccoAgedMat, crestBoxMats, false))
  grp.add(makeInstanced(crestConeGeo, mats.stuccoWarmWhite, crestConeMats, false))
  if (emphasisMats.length > 0) grp.add(makeInstanced(archRingGeo, mats.stuccoWarmWhite, emphasisMats, false))
  return grp
}

function buildChedi(mats: L5Materials, x: number, z: number): THREE.Group {
  const grp = new THREE.Group()
  grp.position.set(x, 0, z)
  grp.scale.set(0.85, 1, 0.85)
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.4, 0.55, 12), mats.sharedBrickWideMat)
  base.position.y = 0.275
  base.castShadow = true
  base.receiveShadow = true
  grp.add(base)
  const bodyPts = [
    new THREE.Vector2(2.2, 0), new THREE.Vector2(2.2, 0.35), new THREE.Vector2(1.95, 0.44),
    new THREE.Vector2(1.95, 0.76), new THREE.Vector2(1.7, 0.86), new THREE.Vector2(1.7, 1.2),
    new THREE.Vector2(1.42, 1.36), new THREE.Vector2(1.52, 1.62), new THREE.Vector2(1.42, 2.4),
    new THREE.Vector2(1.12, 3.75), new THREE.Vector2(0.82, 4.75), new THREE.Vector2(0.64, 5.4),
    new THREE.Vector2(0.62, 5.8),
  ]
  const body = new THREE.Mesh(new THREE.LatheGeometry(bodyPts, 12), mats.stuccoAgedMat)
  body.position.y = 0.5
  body.castShadow = true
  grp.add(body)
  const harmika = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.0, 1.12), mats.stuccoWarmWhite)
  harmika.position.y = 6.48
  grp.add(harmika)
  const spirePts = [
    new THREE.Vector2(0.56, 6.95), new THREE.Vector2(0.5, 7.7), new THREE.Vector2(0.42, 9.1),
    new THREE.Vector2(0.34, 11.1), new THREE.Vector2(0.25, 13.5), new THREE.Vector2(0.17, 15.9),
    new THREE.Vector2(0.1, 18.0), new THREE.Vector2(0.045, 19.55),
  ]
  const spire = new THREE.Mesh(new THREE.LatheGeometry(spirePts, 12), mats.stuccoAgedMat)
  spire.castShadow = true
  grp.add(spire)
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.72, 8), mats.goldLeafMat)
  tip.position.y = 19.75
  grp.add(tip)
  return grp
}

export function buildCompoundDetail(root: THREE.Group, parts: PartsMap, mats: L5Materials): void {
  const group = new THREE.Group()
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1d120c, roughness: 0.95 })
  const unitBox = new THREE.BoxGeometry(1, 1, 1)
  const centerX = -4.5

  // --- Ubosot: body, 3-tier glazed roof, 2x5 colonnade, false windows, 8 bai sema ---
  const ub = { x: 13.7, plinthW: 4.0, plinthD: 11.8, plinthH: 1.1, bodyW: 2.0, bodyD: 9.4, bodyH: 3.4 }
  const ubosot = new THREE.Group()
  const ubPlinth = createThaiPlinth(ub.plinthW, ub.plinthD, ub.plinthH, mats, mats.sharedBrickWideMat)
  ubPlinth.position.set(ub.x, 0, 0)
  ubosot.add(ubPlinth)
  const body = new THREE.Mesh(new THREE.BoxGeometry(ub.bodyW, ub.bodyH, ub.bodyD), mats.stuccoWarmWhite)
  body.position.set(ub.x, ub.plinthH + ub.bodyH * 0.5, 0)
  body.castShadow = true
  body.receiveShadow = true
  ubosot.add(body)

  const colGeo = new THREE.CylinderGeometry(0.13, 0.16, 3.3, 8).translate(0, 1.65, 0)
  const colMats: THREE.Matrix4[] = []
  const colTrimMats: THREE.Matrix4[] = []
  const colX = [ub.x - 1.5, ub.x + 1.5]
  const colZ = [-4.4, -2.2, 0, 2.2, 4.4]
  for (const cx of colX) {
    for (const cz of colZ) {
      colMats.push(localMat4({ p: [cx, ub.plinthH, cz], s: [1, 1, 1] }))
      colTrimMats.push(localMat4({ p: [cx, ub.plinthH + 0.09, cz], s: [0.44, 0.18, 0.44] }))
      colTrimMats.push(localMat4({ p: [cx, ub.plinthH + 3.3, cz], s: [0.5, 0.16, 0.5] }))
    }
  }
  ubosot.add(makeInstanced(colGeo, mats.stuccoWarmWhite, colMats, true))
  ubosot.add(makeInstanced(unitBox, mats.stuccoWarmWhite, colTrimMats, false))

  const ubDark: THREE.Matrix4[] = []
  const ubFrame: THREE.Matrix4[] = []
  const winY = 2.55
  for (const sgn of [-1, 1]) {
    const xFace = ub.x + sgn * (ub.bodyW * 0.5 + 0.02)
    for (const wz of [-3.6, -1.2, 1.2, 3.6]) {
      ubDark.push(localMat4({ p: [xFace, winY, wz], s: [0.1, 1.0, 0.72] }))
      for (const dy of [-0.55, 0.55]) {
        ubFrame.push(localMat4({ p: [xFace + sgn * 0.02, winY + dy, wz], s: [0.14, 0.09, 0.86] }))
      }
      for (const dz of [-0.24, 0, 0.24]) {
        ubFrame.push(localMat4({ p: [xFace + sgn * 0.02, winY, wz + dz], s: [0.14, 0.9, 0.055] }))
      }
    }
  }
  for (const sgn of [-1, 1]) {
    const zFace = sgn * (ub.bodyD * 0.5 + 0.02)
    ubDark.push(localMat4({ p: [ub.x, winY, zFace], s: [0.72, 1.0, 0.1] }))
    for (const dx of [-0.55, 0.55]) {
      ubFrame.push(localMat4({ p: [ub.x + dx, winY, zFace + sgn * 0.02], s: [0.86, 0.09, 0.14] }))
    }
    for (const dx of [-0.24, 0, 0.24]) {
      ubFrame.push(localMat4({ p: [ub.x + dx, winY, zFace + sgn * 0.02], s: [0.055, 0.9, 0.14] }))
    }
  }
  const eastFace = ub.x + ub.bodyW * 0.5 + 0.02
  ubDark.push(localMat4({ p: [eastFace, ub.plinthH + 1.1, 0], s: [0.1, 2.2, 1.15] }))
  for (const dz of [-0.66, 0.66]) {
    ubFrame.push(localMat4({ p: [eastFace + 0.02, ub.plinthH + 1.15, dz], s: [0.16, 2.3, 0.16] }))
  }
  ubFrame.push(localMat4({ p: [eastFace + 0.02, ub.plinthH + 2.34, 0], s: [0.18, 0.2, 1.52] }))
  ubosot.add(makeInstanced(unitBox, darkMat, ubDark, false))
  ubosot.add(makeInstanced(unitBox, mats.stuccoWarmWhite, ubFrame, false))

  // 8 bai sema around the ubosot perimeter
  const semaMats: THREE.Matrix4[] = []
  const semaLeafMats: THREE.Matrix4[] = []
  const semaPositions: Array<[number, number]> = [
    [-1.6, -5.3], [1.6, -5.3], [-1.6, 5.3], [1.6, 5.3],
    [0, -5.3], [0, 5.3], [-1.6, 0], [1.6, 0],
  ]
  for (const [ox, oz] of semaPositions) {
    semaMats.push(localMat4({ p: [ub.x + ox, ub.plinthH + 0.11, oz], s: [0.34, 0.22, 0.34] }))
    semaLeafMats.push(localMat4({ p: [ub.x + ox, ub.plinthH + 0.48, oz], s: [0.2, 0.52, 0.14] }))
  }
  ubosot.add(makeInstanced(unitBox, mats.stuccoWarmWhite, semaMats, false))
  ubosot.add(makeInstanced(new THREE.ConeGeometry(1, 1, 4), mats.stuccoWarmWhite, semaLeafMats, false))

  const ubRoof = createChineseTieredRoof(3.5, 11.6, 4.0, mats, mats.roofTileGreenMat, { tiers: 3, ridgeOrnament: true, tileRibs: true })
  ubRoof.position.set(ub.x, 4.42, 0)
  ubosot.add(ubRoof)
  group.add(ubosot)

  // --- Walls: outer enclosure + inner wall around the platform ---
  const wallBoxes: BoxSpec[] = []
  const wallCopings: BoxSpec[] = []
  const pushWall = (res: { boxes: BoxSpec[]; copings: BoxSpec[] }): void => {
    wallBoxes.push(...res.boxes)
    wallCopings.push(...res.copings)
  }
  const outerH = 2.0
  const outerT = 0.8
  const oW = -32.5, oE = 17.5, oN = -18, oS = 18
  const gapHalf = 1.5
  pushWall(wallLineSegments("z", oW, oN, oS, [0], gapHalf, outerH, outerT))
  pushWall(wallLineSegments("z", oE, oN, oS, [-9, 0, 9], gapHalf, outerH, outerT))
  pushWall(wallLineSegments("x", oN, oW, oE, [-22, -6], gapHalf, outerH, outerT))
  pushWall(wallLineSegments("x", oS, oW, oE, [-22, -6], gapHalf, outerH, outerT))

  const innerH = 2.5
  const innerT = 0.6
  const innerHalf = 10.4
  pushWall(wallLineSegments("z", centerX - innerHalf, -innerHalf, innerHalf, [0], 1.8, innerH, innerT))
  pushWall(wallLineSegments("z", centerX + innerHalf, -innerHalf, innerHalf, [0], 1.8, innerH, innerT))
  pushWall(wallLineSegments("x", -innerHalf, centerX - innerHalf, centerX + innerHalf, [centerX], 1.8, innerH, innerT))
  pushWall(wallLineSegments("x", innerHalf, centerX - innerHalf, centerX + innerHalf, [centerX], 1.8, innerH, innerT))
  group.add(makeInstanced(unitBox, mats.sharedBrickWideMat, wallBoxes.map(localMat4), true))
  group.add(makeInstanced(unitBox, mats.stuccoAgedMat, wallCopings.map(localMat4), false))

  // --- 8 arched gates with triple-tier barrel roofs (all intact) ---
  const westGate: GateSpec = { x: oW, z: 0, rotY: -Math.PI / 2 }
  const eastGates: GateSpec[] = [-9, 0, 9].map((z) => ({ x: oE, z, rotY: Math.PI / 2 }))
  const northGates: GateSpec[] = [-22, -6].map((x) => ({ x, z: oN, rotY: Math.PI }))
  const southGates: GateSpec[] = [-22, -6].map((x) => ({ x, z: oS, rotY: 0 }))
  const riverGates = buildGateBatch(eastGates, mats, darkMat, [false, true, false])
  const inlandGates = buildGateBatch([westGate, ...northGates, ...southGates], mats, darkMat, [true, false, false, false, false])
  group.add(riverGates)
  group.add(inlandGates)

  // --- Platform corner redentations + molding + 4 stepped stair runs ---
  const brickDet: THREE.Matrix4[] = []
  const stuccoDet: THREE.Matrix4[] = []
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      brickDet.push(localMat4({ p: [centerX + sx * 7.8, 1.45, sz * 7.8], s: [2.2, 2.9, 2.2] }))
    }
  }
  group.add(makeInstanced(unitBox, mats.sharedBrickMat, brickDet, true))
  for (const sx of [-1, 1]) {
    stuccoDet.push(localMat4({ p: [centerX + sx * 7.8, 2.55, 0], s: [2.25, 0.22, 18.0] }))
    stuccoDet.push(localMat4({ p: [centerX, 2.55, sx * 7.8], s: [18.0, 0.22, 2.25] }))
  }
  group.add(makeInstanced(unitBox, mats.stuccoAgedMat, stuccoDet, false))

  const stairMats: THREE.Matrix4[] = []
  const cheekMats: THREE.Matrix4[] = []
  const terraceHalf = 8.8
  const stairRun = 2.8
  const terraceH = 3.1
  const slopeLen = Math.hypot(stairRun, terraceH)
  const slopeRx = -Math.atan2(terraceH, -stairRun)
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2
    const rootM = sideRoot(ang, centerX, 0)
    for (let k = 0; k < 10; k++) {
      const radial = terraceHalf + stairRun * (1 - (k + 0.5) / 10)
      const hStep = ((k + 1) / 10) * terraceH
      stairMats.push(parentedMat4(rootM, { p: [0, hStep * 0.5, radial], s: [2.2, hStep, (stairRun / 10) * 1.06] }))
    }
    for (const sgn of [-1, 1]) {
      cheekMats.push(parentedMat4(rootM, {
        p: [sgn * 1.23, terraceH * 0.5, terraceHalf + stairRun * 0.5],
        s: [0.22, 0.55, slopeLen],
        rx: slopeRx,
      }))
    }
  }
  group.add(makeInstanced(unitBox, mats.sharedBrickMat, stairMats, true))
  group.add(makeInstanced(unitBox, mats.stuccoAgedMat, cheekMats, false))

  // --- twin 12-sided chedi ~20 m north and south near the river ---
  group.add(buildChedi(mats, 14.4, -12.2))
  group.add(buildChedi(mats, 14.4, 12.2))

  // --- brick path from the east gate to the ubosot porch ---
  const path = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.08, 2.2), mats.sharedBrickMat)
  path.position.set(16.6, 0.05, 0)
  path.receiveShadow = true
  group.add(path)

  root.add(group)
  addPart(parts, "compound", group)
  addPart(parts, "riverside", riverGates)
}

export function buildRiversideDetail(root: THREE.Group, parts: PartsMap, mats: L5Materials): THREE.Group {
  const group = new THREE.Group()
  const graniteMat = mats.graniteOysterMat ?? mats.sharedLateriteMat
  const unitBox = new THREE.BoxGeometry(1, 1, 1)

  // landing apron + brick path into the east gate
  const apron = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.32, 5.2), mats.sharedLateriteMat)
  apron.position.set(18.65, -0.17, 0)
  apron.receiveShadow = true
  group.add(apron)
  const landingPath = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 2.2), mats.sharedBrickMat)
  landingPath.position.set(18.75, 0.03, 0)
  landingPath.receiveShadow = true
  group.add(landingPath)

  // landing steps descending to the water (inference cue: geometry only, geometry at the river edge)
  const stepMats: THREE.Matrix4[] = []
  for (let k = 0; k < 7; k++) {
    const x = 32.3 + k * (2.6 / 6)
    const y = -2.15 - k * (0.7 / 6)
    stepMats.push(localMat4({ p: [x, y, 0], s: [0.46, 0.2, 3.2] }))
  }
  const steps = makeInstanced(unitBox, mats.sharedLateriteMat, stepMats, false)
  steps.receiveShadow = true
  steps.userData.inference = "landing-steps-cue"
  group.add(steps)

  // wet river edge stones along the bank
  const edgeMats: THREE.Matrix4[] = []
  for (let i = 0; i < 28; i++) {
    const z = -19.5 + i * 1.42 + (hash2(i, 3.7) - 0.5) * 0.5
    const x = 32.2 + hash2(i, 7.1) * 1.6
    const y = -2.55 + hash2(i, 1.3) * 0.4
    edgeMats.push(localMat4({
      p: [x, y, z],
      s: [0.65 + hash2(i, 2.9) * 0.5, 0.45 + hash2(i, 9.4) * 0.3, 0.85 + hash2(i, 5.2) * 0.6],
      ry: (hash2(i, 4.4) - 0.5) * 0.5,
    }))
  }
  group.add(makeInstanced(unitBox, mats.sharedLateriteMat, edgeMats, false))

  // lost stone guardian silhouettes flanking the east landing (inference cue, unobtrusive)
  for (const sz of [-1, 1]) {
    const guardian = new THREE.Group()
    guardian.position.set(19.9, 0, sz * 3.3)
    guardian.userData.inference = "stone-guardian-cue"
    const gBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.5, 0.95), graniteMat)
    gBase.position.y = 0.25
    const gBody = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.45, 8), graniteMat)
    gBody.position.y = 1.22
    const gHead = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), graniteMat)
    gHead.position.y = 2.12
    const gTop = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.5, 8), graniteMat)
    gTop.position.y = 2.56
    guardian.add(gBase, gBody, gHead, gTop)
    group.add(guardian)
  }

  root.add(group)
  addPart(parts, "riverside", group)

  // --- Conservation state layer (F2 detailState 'L5-4'): hidden by default ---
  const flood = new THREE.Group()
  flood.userData.detailState = "L5-4"
  flood.userData.dynamic = true
  flood.visible = false
  const floodMat = new THREE.MeshStandardMaterial({
    color: 0x6f5a3c,
    transparent: true,
    opacity: 0.52,
    roughness: 0.55,
    metalness: 0.05,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const floodPlaneGeo = new THREE.PlaneGeometry(56, 38)
  floodPlaneGeo.rotateX(-Math.PI / 2)
  const floodPlane = new THREE.Mesh(floodPlaneGeo, floodMat)
  floodPlane.position.set(-5.0, 2.0, 0)
  floodPlane.renderOrder = 2
  flood.add(floodPlane)

  // waterline efflorescence bands on inner wall + ubosot body just above the 2 m flood line
  const efflo: THREE.Matrix4[] = []
  const innerHalf = 10.4
  const centerX = -4.5
  for (const sgn of [-1, 1]) {
    for (const face of [-1, 1]) {
      efflo.push(localMat4({ p: [centerX + sgn * (innerHalf + face * 0.34), 2.04, 0], s: [0.06, 0.2, innerHalf * 2] }))
      efflo.push(localMat4({ p: [centerX, 2.04, sgn * (innerHalf + face * 0.34)], s: [innerHalf * 2, 0.2, 0.06] }))
    }
  }
  efflo.push(localMat4({ p: [13.7 - 1.0 - 0.04, 2.04, 0], s: [0.08, 0.2, 9.4] }))
  efflo.push(localMat4({ p: [13.7 + 1.0 + 0.04, 2.04, 0], s: [0.08, 0.2, 9.4] }))
  efflo.push(localMat4({ p: [13.7, 2.04, -4.7 - 0.04], s: [2.0, 0.2, 0.08] }))
  efflo.push(localMat4({ p: [13.7, 2.04, 4.7 + 0.04], s: [2.0, 0.2, 0.08] }))
  flood.add(makeInstanced(unitBox, mats.stuccoWarmWhite, efflo, false))

  // modern south flood wall (continuous, no breach gap) + survey markers
  const wallMat = mats.graniteOysterMat ?? mats.stuccoAgedMat
  const wallMain = new THREE.Mesh(new THREE.BoxGeometry(35, 1.8, 0.45), wallMat)
  wallMain.position.set(-5.0, 2.9, 19.4)
  flood.add(wallMain)
  const wallCap = new THREE.Mesh(new THREE.BoxGeometry(35.3, 0.18, 0.6), wallMat)
  wallCap.position.set(-5.0, 3.86, 19.4)
  flood.add(wallCap)
  const wallReturn = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 0.45), wallMat)
  wallReturn.position.set(13.2, 2.9, 17.6)
  wallReturn.rotation.y = -0.9
  flood.add(wallReturn)

  const stakeGeo = new THREE.CylinderGeometry(0.035, 0.045, 1.3, 6)
  const stakeMats: THREE.Matrix4[] = []
  const stakeTopMats: THREE.Matrix4[] = []
  const stakePos: Array<[number, number]> = [[-20.5, 18.4], [-14, 18.5], [-6, 18.5], [2, 18.5], [9, 18.4], [-22.5, 13.0]]
  for (const [sx, sz] of stakePos) {
    stakeMats.push(localMat4({ p: [sx, 2.65, sz], s: [1, 1, 1] }))
    stakeTopMats.push(localMat4({ p: [sx, 3.35, sz], s: [0.16, 0.16, 0.16] }))
  }
  flood.add(makeInstanced(stakeGeo, mats.stuccoWarmWhite, stakeMats, false))
  flood.add(makeInstanced(unitBox, mats.roofTileRedMat, stakeTopMats, false))

  flood.traverse((obj) => { obj.userData.detailState = "L5-4" })
  root.add(flood)
  addPart(parts, "riverside", flood)
  return group
}
