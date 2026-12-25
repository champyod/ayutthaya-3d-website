// Active-detail runtime cache: hides tagged objects and highlights one detail's parts.
// The hide list, highlight part list and large-wash flags are computed once per active detail key,
// so the per-frame path is a swap check plus a visibility loop (no allocations, no traversals).
import { useMemo } from "react"
import * as THREE from "three"
import { DETAILS } from "../../data/details"
import { partsFor } from "../../scene/cameraRig"
import type { DetailOccluder, DetailOcclusionBuild } from "../../scene/detailOcclusion"
import type { SceneBuild } from "./useSceneBuild"
import type { DetailPhase } from "./detailPhase"

export type DetailRuntime = {
  apply: (activeDetail: DetailPhase | null, elapsed: number) => void
}

type DetailState = {
  parts: THREE.Object3D[]
  isLargeShipPart: boolean
}

type WashMaps = { sailMapTan: THREE.Texture; sailMapRust: THREE.Texture }

function isSailMesh(mesh: THREE.Mesh, maps: WashMaps): boolean {
  const meshMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
  for (const mat of meshMats) {
    const map = (mat as { map?: THREE.Texture | null } | undefined)?.map
    if (map === maps.sailMapTan || map === maps.sailMapRust) return true
  }
  return false
}

function markLargeWash(parts: THREE.Object3D[], on: boolean, maps: WashMaps): void {
  for (const part of parts) {
    part.traverse((child: THREE.Object3D) => {
      if (!(child as THREE.Mesh).isMesh) return
      if (on) {
        child.userData.largeWash = true
        child.userData.sailWash = isSailMesh(child as THREE.Mesh, maps)
      } else {
        delete child.userData.largeWash
        delete child.userData.sailWash
      }
    })
  }
}

export function useDetailRuntime(build: SceneBuild, detailOcclusion: DetailOcclusionBuild | null): DetailRuntime {
  return useMemo(() => {
    const { detailHideEntries, landmarkBuild, highlightPulse, occlusionFader } = build
    const materials = build.materials
    const occluders: Record<string, DetailOccluder[]> = detailOcclusion?.occluders ?? {}
    const detailStates = new Map<string, DetailState>()
    const hiddenByDetail = new Map<string, typeof detailHideEntries>()
    let lastKey: string | null = null
    let lastOccKey: string | null = null

    const detailState = (detail: DetailPhase): DetailState => {
      const key = detail.landmarkIndex + "-" + detail.detailIndex
      const existing = detailStates.get(key)
      if (existing) return existing
      const def = DETAILS[detail.landmarkIndex]?.[detail.detailIndex]
      const state: DetailState = def
        ? {
            parts: partsFor(landmarkBuild, detail.landmarkIndex, def.parts),
            isLargeShipPart: def.parts.includes("ship") || def.parts.includes("vocship"),
          }
        : { parts: [], isLargeShipPart: false }
      detailStates.set(key, state)
      return state
    }

    const hideListFor = (detail: DetailPhase): typeof detailHideEntries => {
      const key = detail.landmarkIndex + "-" + detail.detailIndex
      let list = hiddenByDetail.get(key)
      if (!list) {
        list = detailHideEntries.filter((entry) =>
          entry.keys.some((k) => k.landmarkIndex === detail.landmarkIndex && k.detailIndex === detail.detailIndex),
        )
        hiddenByDetail.set(key, list)
      }
      return list
    }

    const apply = (activeDetail: DetailPhase | null, elapsed: number): void => {
      const key = activeDetail ? activeDetail.landmarkIndex + "-" + activeDetail.detailIndex : null
      if (key !== lastKey) {
        lastKey = key
        if (activeDetail && key) {
          const hideList = hideListFor(activeDetail)
          for (const entry of detailHideEntries) entry.obj.visible = entry.baseVisible
          for (const entry of hideList) entry.obj.visible = false
        } else {
          for (const entry of detailHideEntries) entry.obj.visible = entry.baseVisible
        }
      }

      if (key !== lastOccKey) {
        lastOccKey = key
        occlusionFader.apply(key, key ? occluders[key] : undefined)
      }

      if (!activeDetail) {
        highlightPulse.clear()
        return
      }
      const state = detailState(activeDetail)
      if (state.parts.length === 0) {
        highlightPulse.clear()
        return
      }
      if (state.isLargeShipPart) markLargeWash(state.parts, true, materials)
      highlightPulse.update(state.parts, elapsed)
      if (state.isLargeShipPart) markLargeWash(state.parts, false, materials)
    }

    return { apply }
  }, [build, detailOcclusion])
}
