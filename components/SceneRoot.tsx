'use client'

// Thin composition root: every heavy concern lives in lib/sceneHooks/* (build, frame, pointer, hover, detail)
// so this component only wires story progress, lifecycle effects and the probe to the scene modules.
import { useEffect, useRef } from "react"
import * as THREE from "three"
import { useStoryScroll } from "../lib/storyScroll"
import { STOPS } from "../data/stops"
import { useSceneBuild } from "../lib/sceneHooks/useSceneBuild"
import { useSceneFrame } from "../lib/sceneHooks/useSceneFrame"
import { useDetailRuntime } from "../lib/sceneHooks/useDetailRuntime"
import { usePartHoverIndex } from "../lib/sceneHooks/useSceneHover"
import { useScenePointer } from "../lib/sceneHooks/useScenePointer"
import {
  createCameraRig,
  createViewControls,
  resetRigViewState,
  type FloatingTitleEntry,
  type ViewControls,
} from "../scene/cameraRig"
import { installSceneProbe, markSceneReady, recordSceneError, registerSceneRenderer, setProbeSource } from "../lib/sceneProbe"
import { getSceneMaterials } from "../scene/materials"
import type { SolarRefs } from "../scene/solarCycle"
import { ScenePortals } from "./ScenePortals"

export type SceneRootProps = {
  initialLookAt: [number, number, number]
}

function isDeterministicQuery(): boolean {
  if (typeof window === "undefined") return false
  const params = new URLSearchParams(window.location.search)
  return params.get("deterministic") === "1"
}

function readSceneState(): "ok" | "fallback" | "context-lost" {
  if (typeof document === "undefined") return "ok"
  const viewport = document.getElementById("viewport")
  if (!viewport?.classList.contains("is-scene-fallback")) return "ok"
  return viewport.dataset.sceneFallback === "context-lost" ? "context-lost" : "fallback"
}

export function SceneRoot(_props: SceneRootProps) {
  const { progress, stopIndex, jumpToStop } = useStoryScroll()
  const progressRef = useRef(progress)
  const solarRefsRef = useRef<SolarRefs | null>(null)
  const sunLightRef = useRef<THREE.DirectionalLight>(null)
  const hemiLightRef = useRef<THREE.HemisphereLight>(null)
  const landmarkLanternsRef = useRef<THREE.PointLight[]>([])
  const bowLanternsRef = useRef<THREE.PointLight[]>([])
  const titlesRef = useRef<FloatingTitleEntry[]>([])
  const rigRef = useRef(createCameraRig())
  const viewRef = useRef<ViewControls>(createViewControls())
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const hoverClearRef = useRef<() => void>(() => {})
  const reducedMotionRef = useRef(false)
  const deterministicRef = useRef(false)
  const frameCountRef = useRef(0)
  const renderedOnceRef = useRef(false)
  const shadowLightPosRef = useRef(new THREE.Vector3(9999, 0, 0))
  const materials = getSceneMaterials()
  const { build, detailOcclusion, gl } = useSceneBuild(materials)
  const {
    waterUniforms, landmarkBuild, playerBoatBuild, fleetBuild, worldLife, atmosphere, lighting,
  } = build
  const detailRuntime = useDetailRuntime(build, detailOcclusion)
  const hoverIndex = usePartHoverIndex(landmarkBuild)

  useSceneFrame(
    build,
    {
      deterministicRef,
      reducedMotionRef,
      frameCountRef,
      shadowLightPosRef,
      sunLightRef,
      hemiLightRef,
      landmarkLanternsRef,
      bowLanternsRef,
      titlesRef,
      rigRef,
      cameraRef,
      progressRef,
      solarRefsRef,
      onFrame: () => {
        if (renderedOnceRef.current) return
        renderedOnceRef.current = true
        markSceneReady(true)
      },
    },
    detailRuntime,
  )

  useScenePointer(gl, {
    rigRef,
    viewRef,
    cameraRef,
    hoverClearRef,
    reducedMotionRef,
    deterministicRef,
    hoverIndex,
    jumpToStop,
  })

  useEffect(() => {
    progressRef.current = progress
  }, [progress])

  useEffect(() => {
    const deterministic = isDeterministicQuery()
    deterministicRef.current = deterministic
    atmosphere.setReducedMotion(reducedMotionRef.current)
    atmosphere.setStatic(deterministic)
    lighting.setReducedMotion(reducedMotionRef.current)
    fleetBuild.setStatic(deterministic)
    const rig = rigRef.current
    if (deterministic) {
      rig.smoothProgress = progressRef.current
      rig.floatStop = progressRef.current * (STOPS.length - 1)
      rig.smoothPtrX = 0
      rig.smoothPtrY = 0
      rig.pointerX = 0
      rig.pointerY = 0
      rig.curCamPos.set(0, 0, 0)
      rig.curLookAt.set(0, 0, 0)
      waterUniforms.uTime.value = 0
      atmosphere.resetToOverview()
    }
  }, [atmosphere, fleetBuild, lighting, waterUniforms])

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return
    const query = window.matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => {
      reducedMotionRef.current = query.matches
      atmosphere.setReducedMotion(query.matches)
      lighting.setReducedMotion(query.matches)
      fleetBuild.setStatic(deterministicRef.current || query.matches)
    }
    sync()
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", sync)
      return () => query.removeEventListener("change", sync)
    }
    query.addListener(sync)
    return () => query.removeListener(sync)
  }, [atmosphere, fleetBuild, lighting])

  useEffect(() => {
    bowLanternsRef.current = playerBoatBuild.lanterns
    return () => {
      bowLanternsRef.current = []
    }
  }, [playerBoatBuild])

  useEffect(() => {
    registerSceneRenderer(gl)
    return () => registerSceneRenderer(null)
  }, [gl])

  useEffect(() => {
    resetRigViewState(rigRef.current, viewRef.current)
    hoverClearRef.current()
  }, [stopIndex])

  useEffect(() => {
    installSceneProbe()
    setProbeSource(() => {
      const rig = rigRef.current
      return {
        stopIndex,
        smoothStop: rig.floatStop,
        cameraPos: [rig.cameraPos.x, rig.cameraPos.y, rig.cameraPos.z],
        cameraLook: [rig.cameraLook.x, rig.cameraLook.y, rig.cameraLook.z],
        boatVisible: rig.boatVisible,
        title: { ...rig.title },
        lightboxOpen: false,
        sceneState: readSceneState(),
      }
    })
  }, [stopIndex])

  useEffect(() => {
    const viewport = document.getElementById("viewport")
    if (!viewport) return
    const syncSceneState = () => {
      if (viewport.classList.contains("is-scene-fallback")) markSceneReady(false)
    }
    const observer = new MutationObserver(syncSceneState)
    observer.observe(viewport, { attributes: true, attributeFilter: ["class", "data-scene-fallback"] })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const onError = (event: ErrorEvent) => recordSceneError(event.error ?? event.message)
    const onRejection = (event: PromiseRejectionEvent) => recordSceneError(event.reason ?? "unhandled rejection")
    window.addEventListener("error", onError)
    window.addEventListener("unhandledrejection", onRejection)
    return () => {
      window.removeEventListener("error", onError)
      window.removeEventListener("unhandledrejection", onRejection)
    }
  }, [])

  useEffect(() => {
    renderedOnceRef.current = false
    markSceneReady(false)
  }, [detailOcclusion])

  useEffect(() => {
    return () => {
      markSceneReady(false)
    }
  }, [])

  return (
    <ScenePortals
      build={build}
      sunLightRef={sunLightRef}
      hemiLightRef={hemiLightRef}
      landmarkLanternsRef={landmarkLanternsRef}
      titlesRef={titlesRef}
    />
  )
}
