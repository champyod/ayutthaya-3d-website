// Renders every already-built scene object into the R3F root. Pure composition; materials and geometries come
// from the build result, so the build can be deferred without changing what is attached.
import type { MutableRefObject } from 'react'
import type * as THREE from 'three'
import type { SceneBuild } from '../lib/sceneHooks/useSceneBuild'
import type { FloatingTitleEntry } from '../scene/cameraRig'
import { FloatingTitles } from './FloatingTitles'
import { Landmarks } from './Landmarks'

export const SHADOW_CAM_EXTENT = 80
export const SHADOW_MAP_SIZE = 1024
export const SHADOW_UPDATE_INTERVAL = 3

export function ScenePortals({
  build,
  sunLightRef,
  hemiLightRef,
  landmarkLanternsRef,
  titlesRef,
}: {
  build: SceneBuild
  sunLightRef: MutableRefObject<THREE.DirectionalLight | null>
  hemiLightRef: MutableRefObject<THREE.HemisphereLight | null>
  landmarkLanternsRef: MutableRefObject<THREE.PointLight[]>
  titlesRef: MutableRefObject<FloatingTitleEntry[]>
}) {
  const { landmarkBuild } = build
  return (
    <>
      <primitive object={build.fog} attach="fog" />
      <hemisphereLight ref={hemiLightRef} color={0xffdfba} groundColor={0x4b4233} intensity={0.75} />
      <primitive object={build.sunTarget} />
      <directionalLight
        ref={sunLightRef}
        target={build.sunTarget}
        color={0xffcf92}
        intensity={2.2}
        castShadow
        shadow-mapSize-width={SHADOW_MAP_SIZE}
        shadow-mapSize-height={SHADOW_MAP_SIZE}
        shadow-camera-near={10}
        shadow-camera-far={360}
        shadow-camera-left={-SHADOW_CAM_EXTENT}
        shadow-camera-right={SHADOW_CAM_EXTENT}
        shadow-camera-top={SHADOW_CAM_EXTENT}
        shadow-camera-bottom={-SHADOW_CAM_EXTENT}
        shadow-bias={-0.0005}
      />
      <mesh name="terrain" geometry={build.terrainGeometry} material={build.terrainMaterial} receiveShadow />
      <mesh name="sky" geometry={build.skyGeometry} material={build.skyMaterial} />
      <mesh name="water" geometry={build.waterGeometry} material={build.waterMaterial} />
      <primitive object={build.floodplain.group} />
      <primitive object={build.journeyLandings.group} />
      <Landmarks built={landmarkBuild} lanternsRef={landmarkLanternsRef} />
      <primitive object={build.playerBoatBuild.group} />
      <primitive object={build.fleetBuild.group} />
      <primitive object={build.highlightPulse.group} />
      <primitive object={build.atmosphere.group} />
      <primitive object={build.lighting.group} />
      <FloatingTitles titlesRef={titlesRef} />
    </>
  )
}
