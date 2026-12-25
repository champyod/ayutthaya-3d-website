// Per-frame scene update: camera rig, boats, fleet, detail runtime, solar cycle, lights, shadows and atmosphere.
// Scratch objects (solar refs, lantern array, light refs) are allocated once per mount, not per frame.
import type { MutableRefObject } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { STOPS } from "../../data/stops"
import { updateL0Animations } from "../../scene/model1L0"
import { updateSolarCycle, type SolarRefs } from "../../scene/solarCycle"
import { resolveBoatTransform, updateCameraRig, type FloatingTitleEntry, type RigState } from "../../scene/cameraRig"
import { recordSceneFrame } from "../sceneProbe"
import type { SceneBuild } from "./useSceneBuild"
import { detailPhaseAt } from "./detailPhase"
import type { DetailRuntime } from "./useDetailRuntime"

const SHADOW_UPDATE_INTERVAL = 3
const SOLAR_DRONE_START = 0.08
const SOLAR_DRONE_END = 0.04
const SOLAR_VOYAGE_MIN = 0.04
const SOLAR_VOYAGE_MAX = 1.0
const SOLAR_VOYAGE_SPAN = STOPS.length - 2

export type SceneFrameState = {
  deterministicRef: MutableRefObject<boolean>
  reducedMotionRef: MutableRefObject<boolean>
  frameCountRef: MutableRefObject<number>
  shadowLightPosRef: MutableRefObject<THREE.Vector3>
  sunLightRef: MutableRefObject<THREE.DirectionalLight | null>
  hemiLightRef: MutableRefObject<THREE.HemisphereLight | null>
  landmarkLanternsRef: MutableRefObject<THREE.PointLight[]>
  bowLanternsRef: MutableRefObject<THREE.PointLight[]>
  titlesRef: MutableRefObject<FloatingTitleEntry[]>
  rigRef: MutableRefObject<RigState>
  cameraRef: MutableRefObject<THREE.PerspectiveCamera | null>
  progressRef: MutableRefObject<number>
  solarRefsRef: MutableRefObject<SolarRefs | null>
  onFrame?: () => void
}

export function useSceneFrame(build: SceneBuild, state: SceneFrameState, detailRuntime: DetailRuntime): void {
  const { waterUniforms, playerBoatBuild, fleetBuild, fog, skyUniforms, atmosphere, lighting } = build

  useFrame((frameState, delta) => {
    recordSceneFrame()
    state.onFrame?.()
    const deterministic = state.deterministicRef.current
    const reducedMotion = state.reducedMotionRef.current
    const frozen = deterministic || reducedMotion
    const elapsed = frozen ? 0 : frameState.clock.elapsedTime
    updateL0Animations(elapsed, frozen)
    const dt = Math.min(0.05, delta)
    const camera = frameState.camera as THREE.PerspectiveCamera
    state.cameraRef.current = camera
    waterUniforms.uTime.value = elapsed

    const rig = state.rigRef.current
    updateCameraRig(
      rig,
      { rawProgress: state.progressRef.current, dt, elapsed, reducedMotion, deterministic },
      camera,
      state.titlesRef.current,
    )

    const boatVisible = rig.boatVisible
    playerBoatBuild.group.visible = boatVisible
    resolveBoatTransform(elapsed, rig, playerBoatBuild.group, frozen)
    playerBoatBuild.update(elapsed, 0.58, Math.sin(elapsed * 0.6) * 0.22)
    fleetBuild.update(elapsed, dt, { camera, focus: rig.cellFocus })

    const activeDetail = detailPhaseAt(rig.floatStop)
    detailRuntime.apply(activeDetail, elapsed)

    const sun = state.sunLightRef.current
    const hemi = state.hemiLightRef.current
    if (!sun || !hemi) return
    let solarRefs = state.solarRefsRef.current
    if (!solarRefs) {
      solarRefs = {
        sunLight: sun,
        hemiLight: hemi,
        fog,
        skyUniforms,
        waterUniforms,
        duskLanternLights: [],
      }
      state.solarRefsRef.current = solarRefs
    }
    solarRefs.sunLight = sun
    solarRefs.hemiLight = hemi
    const duskLanternLights = solarRefs.duskLanternLights
    duskLanternLights.length = 0
    const landmarkLanterns = state.landmarkLanternsRef.current
    for (let i = 0; i < landmarkLanterns.length; i++) duskLanternLights.push(landmarkLanterns[i])
    if (boatVisible) {
      const bowLanterns = state.bowLanternsRef.current
      for (let i = 0; i < bowLanterns.length; i++) duskLanternLights.push(bowLanterns[i])
    }
    const floatStop = rig.floatStop
    const solarT =
      floatStop < 1.0
        ? THREE.MathUtils.lerp(SOLAR_DRONE_START, SOLAR_DRONE_END, floatStop)
        : THREE.MathUtils.clamp((floatStop - 1) / SOLAR_VOYAGE_SPAN, SOLAR_VOYAGE_MIN, SOLAR_VOYAGE_MAX)
    updateSolarCycle(solarT, rig.curCamPos, solarRefs)
    lighting.setLights(sun, hemi)
    lighting.update(elapsed, activeDetail, solarT, reducedMotion, deterministic)
    const shadow = sun.shadow
    state.frameCountRef.current++
    const moved = sun.position.distanceToSquared(state.shadowLightPosRef.current) > 16
    const first = state.frameCountRef.current === 1
    if (first || moved || state.frameCountRef.current % SHADOW_UPDATE_INTERVAL === 0) {
      shadow.autoUpdate = true
      shadow.needsUpdate = true
      state.shadowLightPosRef.current.copy(sun.position)
    } else {
      shadow.autoUpdate = false
    }
    atmosphere.update(elapsed, solarT)
    atmosphere.updateLanternHalos(elapsed, solarT)
  })
}
