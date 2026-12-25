import * as THREE from "three"
import { boatSpline } from "./riverSDF"
import { hash2 } from "./noise"
import type { R3Materials } from "./r3materials"
import type { WorldLifeBuild } from "./worldLife"

export type AtmosphereBuild = {
  group: THREE.Group
  halos: THREE.Sprite[]
  setReducedMotion: (reduced: boolean) => void
  setStatic: (frozen: boolean) => void
  update: (elapsed: number, solarT: number) => void
  updateLanternHalos: (elapsed: number, solarT: number) => void
  resetToOverview: () => void
  dispose: () => void
}

const MIST_COUNT = 40
const BIRD_COUNT = 64
const MOTE_COUNT = 90
const MIST_ATLAS_OPACITY = 0.24

const WORLD_HALO_POSITIONS: Array<[number, number, number, number]> = [
  [146, 5.6, 152, 2.8], [130, 6.2, 88, 2.8], [103, 6.6, 14, 2.5], [105, 6.6, 18, 2.5],
  [46, 9.2, -10, 3.2], [-84, 8.2, 47, 3.0],
  [-178.8, 3.9, -81.5, 2.2], [-178.8, 3.9, -76.8, 2.2], [-178.8, 3.9, -71.2, 2.2], [-178.8, 3.9, -66.5, 2.2],
]

const BOW_HALO_POS: [number, number, number] = [0.34, 0.88, -4.25]
const BOW_HALO_SCALE = 1.35
const LANTERN_HALO_SCALE = 1.5
const LANTERN_HALO_OPACITY = 0.55

type MistPatch = { baseX: number; baseZ: number; baseSx: number; baseSz: number; phase: number; weight: number; baseY: number; rotY: number }
type BirdAgent = { cx: number; cy: number; cz: number; rx: number; rz: number; ang: number; speed: number; flapSpeed: number; phase: number; scale: number }
type HaloEntry = { sp: THREE.Sprite; mat: THREE.SpriteMaterial; baseScale: number; phase: number; baseOpacity: number }

export function buildAtmosphere(r3: R3Materials, boat: THREE.Object3D, life: WorldLifeBuild): AtmosphereBuild {
  const group = new THREE.Group()
  group.name = "r3Atmosphere"
  const ownedGeo: THREE.BufferGeometry[] = []
  const ownedMat: THREE.Material[] = []
  let reduced = false
  let frozen = false

  const mistPatches: MistPatch[] = []
  for (let i = 0; i < MIST_COUNT; i++) {
    const u = 0.01 + (i / (MIST_COUNT - 1)) * 0.47
    const centerPt = boatSpline.getPointAt(u)
    const lateral = (hash2(i, 5.7) - 0.5) * 34
    const alongJit = (hash2(i, 2.3) - 0.5) * 14
    mistPatches.push({
      baseX: centerPt.x + lateral,
      baseZ: centerPt.z + alongJit,
      baseSx: 22 + hash2(i, 8.1) * 24,
      baseSz: 14 + hash2(i, 3.9) * 18,
      baseY: 0.38 + hash2(i, 6.4) * 1.35,
      rotY: hash2(i, 9.2) * Math.PI,
      phase: i * 0.73,
      weight: (0.16 + hash2(i, 11.4) * 0.16) / MIST_ATLAS_OPACITY,
    })
  }

  const mistGeo = new THREE.PlaneGeometry(1, 1)
  mistGeo.rotateX(-Math.PI / 2)
  ownedGeo.push(mistGeo)
  const mistDummy = new THREE.Object3D()
  const mistInst = new THREE.InstancedMesh(mistGeo, r3.mistMat, MIST_COUNT)
  mistInst.frustumCulled = false
  mistInst.renderOrder = 1
  mistInst.visible = false
  group.add(mistInst)

  const leftWingGeo = new THREE.PlaneGeometry(0.52, 0.18)
  leftWingGeo.translate(0.26, 0, 0)
  leftWingGeo.rotateX(Math.PI / 2)
  const rightWingGeo = new THREE.PlaneGeometry(0.52, 0.18)
  rightWingGeo.translate(-0.26, 0, 0)
  rightWingGeo.rotateX(Math.PI / 2)
  ownedGeo.push(leftWingGeo, rightWingGeo)
  const birdsLeftInst = new THREE.InstancedMesh(leftWingGeo, r3.birdWingMat, BIRD_COUNT)
  const birdsRightInst = new THREE.InstancedMesh(rightWingGeo, r3.birdWingMat, BIRD_COUNT)
  birdsLeftInst.frustumCulled = false
  birdsRightInst.frustumCulled = false
  group.add(birdsLeftInst, birdsRightInst)

  const birdAgents: BirdAgent[] = []
  for (let i = 0; i < BIRD_COUNT; i++) {
    let cx: number, cy: number, cz: number, rx: number, rz: number
    if (i < 34) {
      cx = -196; cy = 24.5; cz = -74; rx = 16 + hash2(i, 1.1) * 18; rz = 15 + hash2(i, 2.2) * 16
    } else if (i < 50) {
      cx = 86; cy = 21.0; cz = 18; rx = 18 + hash2(i, 3.3) * 16; rz = 16 + hash2(i, 4.4) * 15
    } else {
      cx = 136; cy = 18.5; cz = 124; rx = 16 + hash2(i, 5.5) * 16; rz = 18 + hash2(i, 6.6) * 18
    }
    birdAgents.push({
      cx,
      cy: cy + (hash2(i, 7.7) - 0.5) * 7.5,
      cz,
      rx,
      rz,
      ang: hash2(i, 8.8) * Math.PI * 2,
      speed: (0.24 + hash2(i, 9.9) * 0.16) * (i % 3 === 0 ? -1 : 1),
      flapSpeed: 6.2 + hash2(i, 10.1) * 3.4,
      phase: hash2(i, 12.3) * Math.PI * 2,
      scale: 0.78 + hash2(i, 13.7) * 0.55,
    })
  }

  const duskMoteGeo = new THREE.BufferGeometry()
  const motePositions = new Float32Array(MOTE_COUNT * 3)
  for (let i = 0; i < MOTE_COUNT; i++) {
    const atChai = i < 62
    const bx = atChai ? -182 + (hash2(i, 1.4) - 0.5) * 36 : 102 + (hash2(i, 1.4) - 0.5) * 24
    const bz = atChai ? -74 + (hash2(i, 2.8) - 0.5) * 38 : 22 + (hash2(i, 2.8) - 0.5) * 26
    const by = 2.6 + hash2(i, 4.2) * 8.5
    motePositions[i * 3] = bx
    motePositions[i * 3 + 1] = by
    motePositions[i * 3 + 2] = bz
  }
  duskMoteGeo.setAttribute("position", new THREE.BufferAttribute(motePositions, 3))
  ownedGeo.push(duskMoteGeo)
  const duskMotes = new THREE.Points(duskMoteGeo, r3.duskMoteMat)
  group.add(duskMotes)

  const halos: THREE.Sprite[] = []
  const haloEntries: HaloEntry[] = []
  const addGlowHalo = (parent: THREE.Object3D, x: number, y: number, z: number, scale: number, baseOpacity: number): void => {
    const sm = new THREE.SpriteMaterial({
      map: r3.haloTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    ownedMat.push(sm)
    const sp = new THREE.Sprite(sm)
    sp.position.set(x, y, z)
    sp.scale.set(scale, scale, 1)
    sp.visible = false
    sp.renderOrder = 2
    parent.add(sp)
    halos.push(sp)
    haloEntries.push({ sp, mat: sm, baseScale: scale, phase: haloEntries.length * 1.1, baseOpacity })
  }
  addGlowHalo(boat, BOW_HALO_POS[0], BOW_HALO_POS[1], BOW_HALO_POS[2], BOW_HALO_SCALE, 1)
  for (const [wx, wy, wz, sc] of WORLD_HALO_POSITIONS) addGlowHalo(group, wx, wy, wz, sc, 1)
  for (const entry of life.lanterns) addGlowHalo(entry.grp, 0, -0.52, 0, LANTERN_HALO_SCALE, LANTERN_HALO_OPACITY)

  const birdDummyL = new THREE.Object3D()
  const birdDummyR = new THREE.Object3D()
  const birdBase = new THREE.Color(0x2b211b)
  const sunTint = new THREE.Color()
  const classWhite = new THREE.Color(0xfff1d8)
  const classMidSun = new THREE.Color(0xffbe73)
  const classDuskSun = new THREE.Color(0xff7742)

  const tintBirds = (solarT: number): void => {
    if (solarT < 0.45) sunTint.copy(classWhite).lerp(classWhite, solarT / 0.45)
    else if (solarT < 0.75) sunTint.copy(classWhite).lerp(classMidSun, (solarT - 0.45) / 0.30)
    else sunTint.copy(classMidSun).lerp(classDuskSun, (solarT - 0.75) / 0.25)
    r3.birdWingMat.color.copy(birdBase).lerp(sunTint, 0.18)
  }

  const update = (elapsed: number, solarT: number): void => {
    const t = reduced || frozen ? 0 : elapsed
    const mistFactor = 1.0 - THREE.MathUtils.smoothstep(solarT, 0.06, 0.38)
    mistInst.visible = mistFactor > 0.01
    r3.mistMat.opacity = Math.min(1, mistFactor)
    if (mistInst.visible) {
      for (let i = 0; i < MIST_COUNT; i++) {
        const mp = mistPatches[i]
        const swell = reduced || frozen ? 1 : 0.82 + Math.sin(t * 0.7 + mp.phase) * 0.18
        const grow = 0.5 + 0.5 * swell
        mistDummy.position.set(
          mp.baseX + Math.sin(t * 0.18 + mp.phase) * 2.6,
          mp.baseY,
          mp.baseZ + Math.cos(t * 0.15 + mp.phase) * 2.2,
        )
        mistDummy.rotation.set(0, mp.rotY, 0)
        mistDummy.scale.set(mp.baseSx * grow, 1, mp.baseSz * grow)
        mistDummy.updateMatrix()
        mistInst.setMatrixAt(i, mistDummy.matrix)
      }
      mistInst.instanceMatrix.needsUpdate = true
    }

    tintBirds(solarT)
    for (let i = 0; i < BIRD_COUNT; i++) {
      const b = birdAgents[i]
      const a = b.ang + t * b.speed
      const bx = b.cx + Math.cos(a) * b.rx
      const bz = b.cz + Math.sin(a) * b.rz
      const by = b.cy + (reduced || frozen ? 0 : Math.sin(t * 0.9 + b.phase) * 1.4)
      const vx = -Math.sin(a) * b.rx * b.speed
      const vz = Math.cos(a) * b.rz * b.speed
      const heading = Math.atan2(vx, vz)
      const flap = reduced || frozen ? 0 : Math.sin(t * b.flapSpeed + b.phase) * 0.52

      birdDummyL.position.set(bx, by, bz)
      birdDummyL.rotation.set(0, heading, flap)
      birdDummyL.scale.setScalar(b.scale)
      birdDummyL.updateMatrix()
      birdsLeftInst.setMatrixAt(i, birdDummyL.matrix)

      birdDummyR.position.set(bx, by, bz)
      birdDummyR.rotation.set(0, heading, -flap)
      birdDummyR.scale.setScalar(b.scale)
      birdDummyR.updateMatrix()
      birdsRightInst.setMatrixAt(i, birdDummyR.matrix)
    }
    birdsLeftInst.instanceMatrix.needsUpdate = true
    birdsRightInst.instanceMatrix.needsUpdate = true

    const moteBase = THREE.MathUtils.smoothstep(solarT, 0.62, 0.92) * 0.72
    r3.duskMoteMat.opacity = moteBase
    duskMotes.position.y = reduced || frozen ? 0 : Math.sin(t * 0.8) * 0.35
    duskMotes.visible = moteBase > 0.005

    if (life.slungCrate) {
      life.slungCrate.position.y = 1.95 + (reduced || frozen ? 0 : Math.sin(t * 1.3) * 0.14)
      life.slungCrate.rotation.y = 0.35 + (reduced || frozen ? 0 : Math.sin(t * 0.9) * 0.12)
    }
    for (const act of life.actors) {
      act.grp.rotation.z = reduced || frozen ? 0 : Math.sin(t * 1.6 + act.phase) * 0.025
    }
    for (const lan of life.lanterns) {
      lan.grp.rotation.z = reduced || frozen ? 0 : Math.sin(t * 2.1 + lan.phase) * 0.08
    }
  }

  const updateLanternHalos = (elapsed: number, solarT: number): void => {
    const t = reduced || frozen ? 0 : elapsed
    const duskAmt = THREE.MathUtils.smoothstep(solarT, 0.66, 0.94)
    const dawnAmt = solarT < 0.16 ? (1.0 - solarT / 0.16) * 0.65 : 0.0
    const glow = Math.max(duskAmt, dawnAmt)
    for (const h of haloEntries) {
      if (glow <= 0.01) {
        h.sp.visible = false
        continue
      }
      h.sp.visible = true
      const flicker = reduced || frozen ? 0.90 : 0.90 + Math.sin(t * 4.3 + h.phase) * 0.06 + Math.cos(t * 7.1 + h.phase) * 0.04
      h.mat.opacity = glow * 0.78 * flicker * h.baseOpacity
      const s = h.baseScale * (0.95 + flicker * 0.08)
      h.sp.scale.set(s, s, 1)
    }
  }

  const resetToOverview = (): void => {
    for (const h of haloEntries) h.sp.visible = false
    for (const lan of life.lanterns) lan.grp.rotation.z = 0
    for (const act of life.actors) act.grp.rotation.z = 0
    if (life.slungCrate) life.slungCrate.position.y = 1.95
  }

  const dispose = (): void => {
    for (const h of haloEntries) h.sp.parent?.remove(h.sp)
    for (const g of ownedGeo) g.dispose()
    for (const m of ownedMat) m.dispose()
  }

  return {
    group,
    halos,
    setReducedMotion: (value: boolean) => {
      reduced = value
    },
    setStatic: (value: boolean) => {
      frozen = value
    },
    update,
    updateLanternHalos,
    resetToOverview,
    dispose,
  }
}
