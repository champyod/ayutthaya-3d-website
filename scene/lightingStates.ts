// Per-detail lighting/atmosphere overlay applied after updateSolarCycle each frame.
// Base solar values are rewritten every frame, so stopping a state restores the day ramp with no leak.
import * as THREE from "three"
import { getTerrainHeight } from "./riverSDF"
import type { SkyUniforms, WaterUniforms } from "./shaders"

export type LightingDetail = { landmarkIndex: number; detailIndex: number } | null

export type LightingStateRefs = {
  sunLight?: THREE.DirectionalLight
  hemiLight?: THREE.HemisphereLight
  fog?: THREE.FogExp2
  skyUniforms?: SkyUniforms
  waterUniforms?: WaterUniforms
}

export type LightingStateController = {
  group: THREE.Group
  update: (
    elapsed: number,
    activeDetail: LightingDetail,
    solarT: number,
    reducedMotion: boolean,
    deterministic: boolean,
  ) => void
  setLights: (sun: THREE.DirectionalLight, hemi: THREE.HemisphereLight) => void
  dispose: () => void
  setReducedMotion: (reduced: boolean) => void
}

type StateTint = {
  skyTop: THREE.Color
  skyTopAmt: number
  skyHorizon: THREE.Color
  skyHorizonAmt: number
  sunColor: THREE.Color
  sunColorAmt: number
  fogColor: THREE.Color
  fogColorAmt: number
  fogDensityMul: number
  hemiColor: THREE.Color
  hemiColorAmt: number
  hemiGround: THREE.Color
  hemiGroundAmt: number
  hemiIntensityMul: number
  sunIntensityMul: number
  sunLowYFactor: number
}

const KEY_L0_3 = 0 * 16 + 3
const KEY_L1_3 = 1 * 16 + 3
const KEY_L2_1 = 2 * 16 + 1
const KEY_L2_2 = 2 * 16 + 2
const KEY_L2_3 = 2 * 16 + 3
const KEY_L4_3 = 4 * 16 + 3
const KEY_L5_4 = 5 * 16 + 4

const STATE_TINTS: Record<number, StateTint> = {
  [KEY_L0_3]: {
    skyTop: new THREE.Color(0x0c1530), skyTopAmt: 0.78,
    skyHorizon: new THREE.Color(0x8c3a22), skyHorizonAmt: 0.62,
    sunColor: new THREE.Color(0xff7a36), sunColorAmt: 0.72,
    fogColor: new THREE.Color(0x221822), fogColorAmt: 0.68, fogDensityMul: 1.35,
    hemiColor: new THREE.Color(0x26314e), hemiColorAmt: 0.78,
    hemiGround: new THREE.Color(0x24140e), hemiGroundAmt: 0.6,
    hemiIntensityMul: 0.5, sunIntensityMul: 0.34, sunLowYFactor: 1,
  },
  [KEY_L1_3]: {
    skyTop: new THREE.Color(0x3c4a6b), skyTopAmt: 0.35,
    skyHorizon: new THREE.Color(0xe58a4c), skyHorizonAmt: 0.5,
    sunColor: new THREE.Color(0xff9a50), sunColorAmt: 0.55,
    fogColor: new THREE.Color(0xc98a63), fogColorAmt: 0.45, fogDensityMul: 1.4,
    hemiColor: new THREE.Color(0xf0b98a), hemiColorAmt: 0.3,
    hemiGround: new THREE.Color(0x3a2a22), hemiGroundAmt: 0.3,
    hemiIntensityMul: 0.92, sunIntensityMul: 0.9, sunLowYFactor: 0.62,
  },
  [KEY_L2_1]: {
    skyTop: new THREE.Color(0x27334d), skyTopAmt: 0.25,
    skyHorizon: new THREE.Color(0xb08a66), skyHorizonAmt: 0.2,
    sunColor: new THREE.Color(0xffc078), sunColorAmt: 0.2,
    fogColor: new THREE.Color(0x6a5848), fogColorAmt: 0.25, fogDensityMul: 1.12,
    hemiColor: new THREE.Color(0x9a8f86), hemiColorAmt: 0.25,
    hemiGround: new THREE.Color(0x2a211b), hemiGroundAmt: 0.3,
    hemiIntensityMul: 0.78, sunIntensityMul: 0.82, sunLowYFactor: 1,
  },
  [KEY_L2_3]: {
    skyTop: new THREE.Color(0x4a7eb4), skyTopAmt: 0.18,
    skyHorizon: new THREE.Color(0xf7ebd2), skyHorizonAmt: 0.28,
    sunColor: new THREE.Color(0xfff3d8), sunColorAmt: 0.3,
    fogColor: new THREE.Color(0xdde6e8), fogColorAmt: 0.18, fogDensityMul: 0.88,
    hemiColor: new THREE.Color(0xffffff), hemiColorAmt: 0.15,
    hemiGround: new THREE.Color(0x54493a), hemiGroundAmt: 0.1,
    hemiIntensityMul: 1.08, sunIntensityMul: 1.1, sunLowYFactor: 1,
  },
  [KEY_L4_3]: {
    skyTop: new THREE.Color(0x3a4f7c), skyTopAmt: 0.28,
    skyHorizon: new THREE.Color(0xf4a45c), skyHorizonAmt: 0.55,
    sunColor: new THREE.Color(0xffb35e), sunColorAmt: 0.6,
    fogColor: new THREE.Color(0xe3b184), fogColorAmt: 0.45, fogDensityMul: 1.18,
    hemiColor: new THREE.Color(0xffc98f), hemiColorAmt: 0.35,
    hemiGround: new THREE.Color(0x3b281c), hemiGroundAmt: 0.35,
    hemiIntensityMul: 0.94, sunIntensityMul: 0.98, sunLowYFactor: 0.6,
  },
  [KEY_L5_4]: {
    skyTop: new THREE.Color(0x7f93a3), skyTopAmt: 0.25,
    skyHorizon: new THREE.Color(0xbcc8cd), skyHorizonAmt: 0.35,
    sunColor: new THREE.Color(0xe8e2d2), sunColorAmt: 0.3,
    fogColor: new THREE.Color(0xb8c0c3), fogColorAmt: 0.3, fogDensityMul: 1.08,
    hemiColor: new THREE.Color(0xd4dee2), hemiColorAmt: 0.3,
    hemiGround: new THREE.Color(0x3c4a4a), hemiGroundAmt: 0.25,
    hemiIntensityMul: 0.95, sunIntensityMul: 0.88, sunLowYFactor: 1,
  },
}

type AnchorSpec = { index: number; x: number; z: number; rotY: number }

const ANCHOR_L0: AnchorSpec = { index: 0, x: 148, z: 152, rotY: 0.12 }
const ANCHOR_L2: AnchorSpec = { index: 2, x: 106, z: 24, rotY: 0.46 }

type DetailToggle = { obj: THREE.Object3D; landmarkIndex: number; detailIndex: number; baseVisible: boolean }

type SmokeSpec = {
  baseX: number
  baseY: number
  baseZ: number
  scale: number
  rise: number
  driftX: number
  driftZ: number
  phase: number
  speed: number
  opacity: number
}

type SmokeEntry = SmokeSpec & { sp: THREE.Sprite; mat: THREE.SpriteMaterial }
type FireEntry = { sp: THREE.Sprite; mat: THREE.SpriteMaterial; baseScale: number; baseOpacity: number; phase: number }
type FireLightEntry = { light: THREE.PointLight; base: number; phase: number }
type SpotEntry = { light: THREE.SpotLight; base: number }

const VILLAGE_FIRE_SPOTS: Array<{ x: number; y: number; z: number; scale: number; phase: number }> = [
  { x: 6.6, y: 0.9, z: 6.7, scale: 2.0, phase: 0.0 },
  { x: -0.9, y: 0.35, z: 1.5, scale: 1.7, phase: 2.1 },
  { x: 3.6, y: 0.9, z: 2.0, scale: 1.9, phase: 4.2 },
]

const VILLAGE_FIRE_LIGHTS: Array<{ x: number; y: number; z: number; base: number; phase: number; distance: number }> = [
  { x: 6.6, y: 1.3, z: 6.7, base: 44, phase: 0.0, distance: 24 },
  { x: -0.9, y: 0.75, z: 1.5, base: 48, phase: 1.7, distance: 24 },
  { x: 3.6, y: 1.3, z: 2.0, base: 36, phase: 3.1, distance: 22 },
]

const VILLAGE_SMOKE: SmokeSpec[] = [
  { baseX: 6.6, baseY: 1.4, baseZ: 6.7, scale: 2.6, rise: 8.5, driftX: 2.4, driftZ: 1.6, phase: 0.05, speed: 0.055, opacity: 0.32 },
  { baseX: -0.9, baseY: 0.95, baseZ: 1.5, scale: 2.4, rise: 9.0, driftX: 2.6, driftZ: 1.8, phase: 0.3, speed: 0.048, opacity: 0.3 },
  { baseX: 3.6, baseY: 1.4, baseZ: 2.0, scale: 2.5, rise: 7.6, driftX: 2.1, driftZ: 1.5, phase: 0.55, speed: 0.062, opacity: 0.28 },
  { baseX: 6.8, baseY: 1.5, baseZ: 6.9, scale: 2.6, rise: 8.0, driftX: 2.2, driftZ: 1.7, phase: 0.76, speed: 0.05, opacity: 0.26 },
  { baseX: -0.95, baseY: 1.0, baseZ: 1.55, scale: 2.3, rise: 7.8, driftX: 2.0, driftZ: 1.4, phase: 0.9, speed: 0.06, opacity: 0.25 },
]

const HALL_SMOKE: SmokeSpec[] = [
  { baseX: 11.75, baseY: 3.1, baseZ: 2.0, scale: 1.1, rise: 6.2, driftX: 0.35, driftZ: 0.3, phase: 0.08, speed: 0.065, opacity: 0.26 },
  { baseX: 11.55, baseY: 3.4, baseZ: 2.45, scale: 1.3, rise: 6.8, driftX: 0.42, driftZ: 0.35, phase: 0.42, speed: 0.055, opacity: 0.24 },
  { baseX: 11.7, baseY: 2.9, baseZ: 2.85, scale: 0.95, rise: 5.6, driftX: 0.3, driftZ: 0.28, phase: 0.74, speed: 0.07, opacity: 0.22 },
]

const SHRINE_SMOKE: SmokeSpec[] = [
  { baseX: 10.9, baseY: 2.4, baseZ: -13.45, scale: 1.2, rise: 5.2, driftX: 0.45, driftZ: 0.4, phase: 0.12, speed: 0.06, opacity: 0.28 },
  { baseX: 11.05, baseY: 2.2, baseZ: -12.95, scale: 1.0, rise: 4.8, driftX: 0.5, driftZ: 0.35, phase: 0.5, speed: 0.052, opacity: 0.25 },
  { baseX: 10.85, baseY: 2.6, baseZ: -12.45, scale: 1.3, rise: 5.6, driftX: 0.4, driftZ: 0.42, phase: 0.82, speed: 0.068, opacity: 0.24 },
]

type SpotSpec = {
  x: number
  y: number
  z: number
  tx: number
  ty: number
  tz: number
  color: number
  intensity: number
  angle: number
  distance: number
}

const HALL_SPOTS: SpotSpec[] = [
  { x: 17.2, y: 11.4, z: 2.2, tx: 23.5, ty: 8.8, tz: 2.2, color: 0xffc46e, intensity: 180, angle: 0.55, distance: 34 },
  { x: 15.2, y: 5.0, z: 5.0, tx: 23.3, ty: 4.4, tz: 2.2, color: 0xffb055, intensity: 120, angle: 0.55, distance: 32 },
]

function require2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("2D canvas context unavailable")
  return ctx
}

function createGlowTexture(): THREE.CanvasTexture {
  const S = 64
  const c = document.createElement("canvas")
  c.width = c.height = S
  const ctx = require2d(c)
  const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 2, S * 0.5, S * 0.5, S * 0.48)
  g.addColorStop(0.0, "rgba(255, 224, 168, 1)")
  g.addColorStop(0.35, "rgba(255, 138, 48, 0.62)")
  g.addColorStop(0.72, "rgba(200, 72, 22, 0.16)")
  g.addColorStop(1.0, "rgba(180, 60, 16, 0)")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, S, S)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function createSmokeTexture(): THREE.CanvasTexture {
  const S = 64
  const c = document.createElement("canvas")
  c.width = c.height = S
  const ctx = require2d(c)
  const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 3, S * 0.5, S * 0.5, S * 0.48)
  g.addColorStop(0.0, "rgba(255, 255, 255, 0.62)")
  g.addColorStop(0.45, "rgba(236, 232, 226, 0.34)")
  g.addColorStop(0.8, "rgba(210, 204, 196, 0.1)")
  g.addColorStop(1.0, "rgba(200, 196, 188, 0)")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, S, S)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function parseDetailState(value: unknown): { landmarkIndex: number; detailIndex: number } | null {
  if (typeof value === "string") {
    const match = /^L?(\d+)-(\d+)$/.exec(value.trim())
    if (!match) return null
    return { landmarkIndex: Number(match[1]), detailIndex: Number(match[2]) }
  }
  if (value && typeof value === "object") {
    const record = value as { landmarkIndex?: unknown; detailIndex?: unknown }
    if (typeof record.landmarkIndex === "number" && typeof record.detailIndex === "number") {
      return { landmarkIndex: record.landmarkIndex, detailIndex: record.detailIndex }
    }
  }
  return null
}

function makeAnchor(roots: THREE.Object3D[] | undefined, spec: AnchorSpec): THREE.Group {
  const anchor = new THREE.Group()
  const root = roots?.[spec.index]
  if (root) {
    anchor.position.copy(root.position)
    anchor.rotation.y = root.rotation.y
  } else {
    anchor.position.set(spec.x, getTerrainHeight(spec.x, spec.z), spec.z)
    anchor.rotation.y = spec.rotY
  }
  return anchor
}

function flickerAt(t: number, phase: number, frozen: boolean): number {
  if (frozen) return 0.9
  return 0.82 + Math.sin(t * 5.7 + phase) * 0.12 + Math.sin(t * 9.3 + phase * 1.7) * 0.06
}

function stateKey(detail: LightingDetail): number {
  return detail ? detail.landmarkIndex * 16 + detail.detailIndex : -1
}

export function createLightingStates(
  refs: LightingStateRefs = {},
  roots?: THREE.Object3D[],
): LightingStateController {
  const group = new THREE.Group()
  group.name = "lightingStates"
  const materials: THREE.Material[] = []
  const textures: THREE.Texture[] = []
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    materials.push(mat)
    return mat
  }

  const glowTex = createGlowTexture()
  const smokeTex = createSmokeTexture()
  textures.push(glowTex, smokeTex)

  const toggles: DetailToggle[] = []
  if (roots) {
    for (const root of roots) {
      root.traverse((obj) => {
        const parsed = parseDetailState(obj.userData.detailState)
        if (parsed) {
          toggles.push({ obj, landmarkIndex: parsed.landmarkIndex, detailIndex: parsed.detailIndex, baseVisible: obj.visible })
          obj.visible = false
        }
      })
    }
  }

  const makeSmoke = (parent: THREE.Object3D, specs: SmokeSpec[], colorHex: number): SmokeEntry[] => {
    const entries: SmokeEntry[] = []
    for (const spec of specs) {
      const mat = trackMat(
        new THREE.SpriteMaterial({
          map: smokeTex,
          color: colorHex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.NormalBlending,
        }),
      )
      const sp = new THREE.Sprite(mat)
      sp.renderOrder = 2
      parent.add(sp)
      entries.push({ ...spec, sp, mat })
    }
    return entries
  }

  const makeFire = (parent: THREE.Object3D, spots: Array<{ x: number; y: number; z: number; scale: number; phase: number }>): FireEntry[] => {
    const entries: FireEntry[] = []
    for (const spot of spots) {
      const mat = trackMat(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffb45a,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      )
      const sp = new THREE.Sprite(mat)
      sp.position.set(spot.x, spot.y, spot.z)
      sp.renderOrder = 2
      parent.add(sp)
      entries.push({ sp, mat, baseScale: spot.scale, baseOpacity: 0.95, phase: spot.phase })
    }
    return entries
  }

  const villageFx = makeAnchor(roots, ANCHOR_L0)
  villageFx.visible = false
  group.add(villageFx)
  const fireEntries = makeFire(villageFx, VILLAGE_FIRE_SPOTS)
  const villageSmoke = makeSmoke(villageFx, VILLAGE_SMOKE, 0x262833)

  const villageLightsAnchor = makeAnchor(roots, ANCHOR_L0)
  group.add(villageLightsAnchor)
  const villageFireLights: FireLightEntry[] = []
  for (const spec of VILLAGE_FIRE_LIGHTS) {
    const light = new THREE.PointLight(0xff8a3a, 0, spec.distance, 2)
    light.position.set(spec.x, spec.y, spec.z)
    light.castShadow = false
    villageLightsAnchor.add(light)
    villageFireLights.push({ light, base: spec.base, phase: spec.phase })
  }

  const hallLightsAnchor = makeAnchor(roots, ANCHOR_L2)
  group.add(hallLightsAnchor)
  const hallSpots: SpotEntry[] = []
  for (const spec of HALL_SPOTS) {
    const light = new THREE.SpotLight(spec.color, 0, spec.distance, spec.angle, 0.55, 2)
    light.position.set(spec.x, spec.y, spec.z)
    light.castShadow = false
    const target = new THREE.Object3D()
    target.position.set(spec.tx, spec.ty, spec.tz)
    hallLightsAnchor.add(target)
    light.target = target
    hallLightsAnchor.add(light)
    hallSpots.push({ light, base: spec.intensity })
  }

  const hallFx = makeAnchor(roots, ANCHOR_L2)
  hallFx.visible = false
  group.add(hallFx)
  const hallSmoke = makeSmoke(hallFx, HALL_SMOKE, 0xded2bd)

  const shrineFx = makeAnchor(roots, ANCHOR_L2)
  shrineFx.visible = false
  group.add(shrineFx)
  const shrineSmoke = makeSmoke(shrineFx, SHRINE_SMOKE, 0xd8c8b0)

  let reduced = false
  const sunDirScratch = new THREE.Vector3()

  const applyTint = (tint: StateTint): void => {
    const sky = refs.skyUniforms
    const water = refs.waterUniforms
    const sunLight = refs.sunLight
    if (sky) {
      sky.uTopColor.value.lerp(tint.skyTop, tint.skyTopAmt)
      sky.uHorizonColor.value.lerp(tint.skyHorizon, tint.skyHorizonAmt)
      sky.uSunColor.value.lerp(tint.sunColor, tint.sunColorAmt)
    }
    const fog = refs.fog
    if (fog) {
      fog.color.lerp(tint.fogColor, tint.fogColorAmt)
      fog.density *= tint.fogDensityMul
    }
    if (sunLight) {
      sunLight.color.lerp(tint.sunColor, tint.sunColorAmt)
      sunLight.intensity *= tint.sunIntensityMul
      if (tint.sunLowYFactor < 1) {
        const targetY = sunLight.target.position.y
        sunLight.position.y = targetY + (sunLight.position.y - targetY) * tint.sunLowYFactor
        if (sky) {
          sunDirScratch.copy(sunLight.position).sub(sunLight.target.position).normalize()
          sky.uSunDir.value.copy(sunDirScratch)
        }
      }
    }
    if (water && sky) {
      water.uSkyZenith.value.copy(sky.uTopColor.value)
      water.uSkyHorizon.value.copy(sky.uHorizonColor.value)
      water.uSunColor.value.copy(sky.uSunColor.value)
      if (tint.sunLowYFactor < 1) water.uSunDir.value.copy(sky.uSunDir.value)
    }
    const hemiLight = refs.hemiLight
    if (hemiLight) {
      hemiLight.color.lerp(tint.hemiColor, tint.hemiColorAmt)
      hemiLight.groundColor.lerp(tint.hemiGround, tint.hemiGroundAmt)
      hemiLight.intensity *= tint.hemiIntensityMul
    }
  }

  const updateSmoke = (entries: SmokeEntry[], t: number, frozen: boolean): void => {
    for (const entry of entries) {
      const cyc = frozen ? entry.phase : (t * entry.speed + entry.phase) % 1
      const swayX = frozen ? 0 : Math.sin(t * 0.55 + entry.phase * 12.0) * entry.driftX
      const swayZ = frozen ? 0 : Math.cos(t * 0.47 + entry.phase * 9.0) * entry.driftZ
      entry.sp.position.set(entry.baseX + swayX, entry.baseY + cyc * entry.rise, entry.baseZ + swayZ)
      const scale = entry.scale * (0.72 + cyc * 0.65)
      entry.sp.scale.set(scale, scale, 1)
      const fade = Math.max(0, Math.sin(cyc * Math.PI)) * 0.75 + 0.25 * (1 - cyc)
      entry.mat.opacity = entry.opacity * fade
    }
  }

  const update = (
    elapsed: number,
    activeDetail: LightingDetail,
    solarT: number,
    reducedMotion: boolean,
    deterministic: boolean,
  ): void => {
    const frozen = reduced || reducedMotion || deterministic
    const t = frozen ? 0 : elapsed
    const key = stateKey(activeDetail)
    const fireDayGain = THREE.MathUtils.clamp(1.05 - solarT * 0.35, 0.75, 1.05)

    for (const entry of toggles) {
      const desired =
        activeDetail !== null &&
        activeDetail.landmarkIndex === entry.landmarkIndex &&
        activeDetail.detailIndex === entry.detailIndex
      if (entry.obj.visible !== desired) entry.obj.visible = desired
    }
    const villageActive = key === KEY_L0_3
    const l2DetailActive = (idx: number): boolean =>
      activeDetail !== null && activeDetail.landmarkIndex === 2 && activeDetail.detailIndex === idx
    const hallActive = key === KEY_L2_1 || l2DetailActive(4) || l2DetailActive(5)
    const shrineActive = key === KEY_L2_2 || l2DetailActive(8)
    villageFx.visible = villageActive
    hallFx.visible = hallActive
    shrineFx.visible = shrineActive

    for (const entry of villageFireLights) {
      entry.light.intensity = villageActive ? entry.base * flickerAt(t, entry.phase, frozen) * fireDayGain : 0
    }
    for (const entry of hallSpots) {
      entry.light.intensity = hallActive ? entry.base : 0
    }

    if (villageActive) {
      for (const entry of fireEntries) {
        const k = flickerAt(t, entry.phase, frozen)
        entry.mat.opacity = entry.baseOpacity * k * fireDayGain
        const s = entry.baseScale * (0.85 + k * 0.2)
        entry.sp.scale.set(s, s, 1)
      }
      updateSmoke(villageSmoke, t, frozen)
    }
    if (hallActive) updateSmoke(hallSmoke, t, frozen)
    if (shrineActive) updateSmoke(shrineSmoke, t, frozen)
  }

  const dispose = (): void => {
    group.parent?.remove(group)
    for (const entry of toggles) entry.obj.visible = entry.baseVisible
    toggles.length = 0
    for (const mat of materials) mat.dispose()
    for (const tex of textures) tex.dispose()
    materials.length = 0
    textures.length = 0
  }

  return {
    group,
    update,
    setLights: (sun: THREE.DirectionalLight, hemi: THREE.HemisphereLight) => {
      refs.sunLight = sun
      refs.hemiLight = hemi
    },
    dispose,
    setReducedMotion: (value: boolean) => {
      reduced = value
    },
  }
}
