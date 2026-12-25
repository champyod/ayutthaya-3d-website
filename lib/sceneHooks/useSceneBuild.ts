// Builds every scene resource (textures, terrain, landmarks, boats, atmosphere) once per mount.
// Split out of SceneRoot so the root component stays a thin composition; the build order is unchanged.
import { useEffect, useMemo, useState } from "react"
import { useThree } from "@react-three/fiber"
import * as THREE from "three"
import { buildSDFTerrainGeometry } from "../../scene/riverSDF"
import { buildFloodplain } from "../../scene/floodplain"
import {
  buildWaterGeometry,
  createSkyMaterial,
  createSkyUniforms,
  createWaterMaterial,
  createWaterUniforms,
} from "../../scene/shaders"
import { buildAllLandmarks, type LandmarkBuildResult } from "../../scene/landmarks"
import { disposeObjectGroup, sharedMaterialList } from "../../scene/dispose"
import { buildAyutthayaBoat } from "../../scene/userBoat"
import { buildMovingFleet, type FleetBuild } from "../../scene/fleet"
import { createHighlightPulse } from "../../scene/highlight"
import { computeStopCameras } from "../../scene/cameraRig"
import { createR3Materials, disposeR3Materials } from "../../scene/r3materials"
import { buildWorldLife } from "../../scene/worldLife"
import { buildJourneyLandings } from "../../scene/journeyLanding"
import { buildAtmosphere } from "../../scene/atmosphere"
import { createLightingStates, type LightingStateController } from "../../scene/lightingStates"
import { computeDetailOcclusion, createDetailOcclusionFader, type DetailOcclusionBuild } from "../../scene/detailOcclusion"
import type { SceneMaterials } from "../../scene/materials"
import { collectDetailHideEntries, type DetailHideEntry } from "./detailPhase"

export type SceneBuild = {
  materials: SceneMaterials
  terrainGeometry: THREE.BufferGeometry
  terrainMaterial: THREE.MeshStandardMaterial
  floodplain: ReturnType<typeof buildFloodplain>
  journeyLandings: ReturnType<typeof buildJourneyLandings>
  skyUniforms: ReturnType<typeof createSkyUniforms>
  skyMaterial: THREE.ShaderMaterial
  waterUniforms: ReturnType<typeof createWaterUniforms>
  waterMaterial: THREE.ShaderMaterial
  waterGeometry: THREE.BufferGeometry
  fog: THREE.FogExp2
  sunTarget: THREE.Object3D
  skyGeometry: THREE.SphereGeometry
  landmarkBuild: LandmarkBuildResult
  stopCameras: ReturnType<typeof computeStopCameras>
  highlightPulse: ReturnType<typeof createHighlightPulse>
  playerBoatBuild: ReturnType<typeof buildAyutthayaBoat>
  fleetBuild: FleetBuild
  r3Materials: ReturnType<typeof createR3Materials>
  worldLife: ReturnType<typeof buildWorldLife>
  occlusionFader: ReturnType<typeof createDetailOcclusionFader>
  atmosphere: ReturnType<typeof buildAtmosphere>
  detailHideEntries: DetailHideEntry[]
  lighting: LightingStateController
}

export function useSceneBuild(materials: SceneMaterials) {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const terrainGeometry = useMemo(() => buildSDFTerrainGeometry(), [])
  const journeyLandings = useMemo(() => buildJourneyLandings(materials), [materials])
  const skyUniforms = useMemo(() => createSkyUniforms(), [])
  const skyMaterial = useMemo(() => createSkyMaterial(skyUniforms), [skyUniforms])
  const waterUniforms = useMemo(() => createWaterUniforms(), [])
  const waterMaterial = useMemo(() => createWaterMaterial(waterUniforms), [waterUniforms])
  const waterGeometry = useMemo(() => buildWaterGeometry(), [])
  const fog = useMemo(() => new THREE.FogExp2(0xd8b894, 0.0036), [])
  const sunTarget = useMemo(() => new THREE.Object3D(), [])
  const skyGeometry = useMemo(() => new THREE.SphereGeometry(460, 24, 16), [])
  const landmarkBuild = useMemo<LandmarkBuildResult>(() => buildAllLandmarks(materials), [materials])
  const stopCameras = useMemo(() => computeStopCameras(landmarkBuild), [landmarkBuild])
  const floodplain = useMemo(() => buildFloodplain(terrainGeometry, stopCameras), [terrainGeometry, stopCameras])
  const terrainMaterial = useMemo(() => {
    const ground = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: floodplain.map,
      roughness: 0.94,
      metalness: 0.02,
      bumpMap: floodplain.soil,
      bumpScale: 0.028,
    })
    ground.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        [
          "#include <map_fragment>",
          "#ifdef USE_BUMPMAP",
          "float grit = texture2D(bumpMap, vBumpMapUv).r - 0.5;",
          "diffuseColor.rgb *= 1.0 + grit * vec3(1.05, 0.92, 0.72);",
          "#endif",
          "",
        ].join("\n"),
      )
    }
    return ground
  }, [floodplain])
  const highlightPulse = useMemo(() => createHighlightPulse(), [])
  const playerBoatBuild = useMemo(() => buildAyutthayaBoat(), [])
  const fleetBuild = useMemo<FleetBuild>(() => buildMovingFleet(materials), [materials])
  const r3Materials = useMemo(() => createR3Materials(materials.sailMapTan), [materials])
  const worldLife = useMemo(() => buildWorldLife(materials, landmarkBuild.roots, r3Materials), [materials, landmarkBuild, r3Materials])
  const [detailOcclusion, setDetailOcclusion] = useState<DetailOcclusionBuild | null>(null)
  const occlusionFader = useMemo(() => createDetailOcclusionFader(), [])
  const atmosphere = useMemo(() => buildAtmosphere(r3Materials, playerBoatBuild.group, worldLife), [r3Materials, playerBoatBuild, worldLife])
  const detailHideEntries = useMemo<DetailHideEntry[]>(() => collectDetailHideEntries(landmarkBuild.roots), [landmarkBuild])
  const lighting = useMemo(
    () => createLightingStates({ fog, skyUniforms, waterUniforms }, landmarkBuild.roots),
    [fog, skyUniforms, waterUniforms, landmarkBuild],
  )

  useEffect(() => {
    if (!scene) return
    let cancelled = false
    const table = computeDetailOcclusion({
      scene,
      built: landmarkBuild,
      camTable: stopCameras,
      excludeObjects: new Set([highlightPulse.group]),
      excludeMaterials: new Set([skyMaterial]),
    })
    if (!cancelled) setDetailOcclusion(table)
    return () => {
      cancelled = true
    }
  }, [scene, landmarkBuild, stopCameras, skyMaterial, highlightPulse, worldLife, fleetBuild, playerBoatBuild, atmosphere, floodplain, terrainGeometry, waterGeometry])

  useEffect(() => {
    return () => {
      worldLife.dispose()
      disposeObjectGroup(landmarkBuild.group, sharedMaterialList(materials))
    }
  }, [landmarkBuild, materials, worldLife])

  useEffect(() => {
    return () => {
      atmosphere.dispose()
      disposeR3Materials(r3Materials)
    }
  }, [atmosphere, r3Materials])

  useEffect(() => {
    return () => {
      lighting.dispose()
    }
  }, [lighting])

  useEffect(() => {
    const shared = sharedMaterialList(materials)
    return () => {
      playerBoatBuild.dispose()
      disposeObjectGroup(fleetBuild.group, shared)
      fleetBuild.wakeMat.dispose()
    }
  }, [playerBoatBuild, fleetBuild, materials])

  useEffect(() => {
    return () => {
      highlightPulse.dispose()
    }
  }, [highlightPulse])

  useEffect(() => {
    return () => {
      journeyLandings.dispose()
    }
  }, [journeyLandings])

  useEffect(() => {
    occlusionFader.clear()
  }, [detailOcclusion, occlusionFader])

  useEffect(() => {
    return () => {
      occlusionFader.dispose()
    }
  }, [occlusionFader])

  useEffect(() => {
    return () => {
      floodplain.dispose()
    }
  }, [floodplain])

  useEffect(() => {
    return () => {
      terrainGeometry.dispose()
      skyGeometry.dispose()
      waterGeometry.dispose()
      terrainMaterial.dispose()
      skyMaterial.dispose()
      waterMaterial.dispose()
    }
  }, [terrainGeometry, skyGeometry, waterGeometry, terrainMaterial, skyMaterial, waterMaterial])

  const build: SceneBuild = {
    materials,
    terrainGeometry,
    terrainMaterial,
    floodplain,
    journeyLandings,
    skyUniforms,
    skyMaterial,
    waterUniforms,
    waterMaterial,
    waterGeometry,
    fog,
    sunTarget,
    skyGeometry,
    landmarkBuild,
    stopCameras,
    highlightPulse,
    playerBoatBuild,
    fleetBuild,
    r3Materials,
    worldLife,
    occlusionFader,
    atmosphere,
    detailHideEntries,
    lighting,
  }
  return { build, detailOcclusion, gl }
}
