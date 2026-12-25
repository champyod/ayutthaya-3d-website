// Hover/click part index for the landmarks and the raycast helpers used by the pointer handlers.
import { useMemo } from "react"
import * as THREE from "three"
import { DETAILS } from "../../data/details"
import { STOPS } from "../../data/stops"
import type { LandmarkBuildResult } from "../../scene/landmarks"

export type HoverPartDef = {
  partId: string
  detailIndex: number
  title: string
  cardStop: number
  box: THREE.Box3
  volume: number
  matchCount: number
}

export type PartHoverIndex = {
  roots: THREE.Group[]
  meshes: THREE.Mesh[]
  meshLandmark: Map<THREE.Mesh, number>
  meshParts: Map<THREE.Mesh, string[]>
  partDefs: HoverPartDef[][]
  partById: Map<string, HoverPartDef>[]
}

export type ResolvedPartHit = {
  landmarkIndex: number
  detailIndex: number
  title: string
  cardStop: number
}

const hoverNdc = new THREE.Vector2()

export function buildPartHoverIndex(built: LandmarkBuildResult): PartHoverIndex {
  const cardStops = new Map<string, number>()
  STOPS.forEach((stop, idx) => {
    if (stop.type === "card" && stop.landmarkIndex !== undefined && stop.detailIndex !== undefined) {
      cardStops.set(stop.landmarkIndex + "-" + stop.detailIndex, idx)
    }
  })
  const index: PartHoverIndex = {
    roots: built.roots,
    meshes: [],
    meshLandmark: new Map(),
    meshParts: new Map(),
    partDefs: [],
    partById: [],
  }
  for (let li = 0; li < built.roots.length; li++) {
    const root = built.roots[li]
    root.updateMatrixWorld(true)
    const defs: HoverPartDef[] = []
    const byId = new Map<string, HoverPartDef>()
    const parts = built.parts[li] ?? {}
    const details = DETAILS[li] ?? []
    const snapshot = built.partBoxes?.[li]
    for (const partId of Object.keys(parts)) {
      const matches: number[] = []
      for (let i = 0; i < details.length; i++) {
        if (details[i].parts.includes(partId)) matches.push(i)
      }
      if (matches.length === 0) continue
      const portMatch = matches.find((idx) => idx >= 4)
      const detailIndex = portMatch !== undefined ? portMatch : matches[0]
      const cardStop = cardStops.get(li + "-" + detailIndex)
      if (cardStop === undefined) continue
      const box = new THREE.Box3()
      for (const obj of parts[partId]) {
        const snap = snapshot?.get(obj)
        if (snap && !snap.isEmpty()) box.union(snap)
        else if (obj) {
          obj.updateMatrixWorld(true)
          const cur = new THREE.Box3().setFromObject(obj)
          if (!cur.isEmpty()) box.union(cur)
        }
      }
      if (box.isEmpty()) continue
      const size = box.getSize(new THREE.Vector3())
      const volume = Math.max(1e-4, size.x * size.y * size.z)
      const def: HoverPartDef = {
        partId,
        detailIndex,
        title: details[detailIndex].title,
        cardStop,
        box,
        volume,
        matchCount: matches.length,
      }
      defs.push(def)
      byId.set(partId, def)
    }
    root.traverse((obj: THREE.Object3D) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh) return
      index.meshes.push(mesh)
      index.meshLandmark.set(mesh, li)
    })
    for (const partId of Object.keys(parts)) {
      for (const obj of parts[partId]) {
        obj.traverse((child: THREE.Object3D) => {
          const mesh = child as THREE.Mesh
          if (!mesh.isMesh || index.meshLandmark.get(mesh) !== li) return
          let list = index.meshParts.get(mesh)
          if (!list) {
            list = []
            index.meshParts.set(mesh, list)
          }
          if (!list.includes(partId)) list.push(partId)
        })
      }
    }
    index.partDefs.push(defs)
    index.partById.push(byId)
  }
  return index
}

export function usePartHoverIndex(built: LandmarkBuildResult): PartHoverIndex {
  return useMemo(() => buildPartHoverIndex(built), [built])
}

export function resolvePartHit(index: PartHoverIndex, hit: THREE.Intersection): ResolvedPartHit | null {
  const mesh = hit.object as THREE.Mesh
  const li = index.meshLandmark.get(mesh)
  if (li === undefined) return null
  const root = index.roots[li]
  if (!root.visible) return null
  let current: THREE.Object3D | null = mesh
  while (current && current !== root) {
    if (!current.visible) return null
    current = current.parent
  }
  if (current !== root) return null
  const byId = index.partById[li]
  if (!byId) return null
  const direct = index.meshParts.get(mesh)
  const candidates: HoverPartDef[] = []
  if (direct && direct.length > 0) {
    const seen = new Set<string>()
    for (const partId of direct) {
      if (seen.has(partId)) continue
      seen.add(partId)
      const def = byId.get(partId)
      if (def) candidates.push(def)
    }
  } else {
    for (const def of index.partDefs[li] ?? []) {
      if (def.box.containsPoint(hit.point)) candidates.push(def)
    }
  }
  if (candidates.length === 0) return null
  let best: HoverPartDef | null = null
  for (const def of candidates) {
    if (!best) {
      best = def
      continue
    }
    if (def.matchCount !== best.matchCount) {
      if (def.matchCount < best.matchCount) best = def
      continue
    }
    if (def.volume < best.volume) best = def
  }
  if (!best) return null
  return { landmarkIndex: li, detailIndex: best.detailIndex, title: best.title, cardStop: best.cardStop }
}

export function raycastPartHit(
  index: PartHoverIndex,
  camera: THREE.PerspectiveCamera,
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
  raycaster: THREE.Raycaster,
): ResolvedPartHit | null {
  const rect = canvas.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null
  hoverNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
  camera.updateMatrixWorld()
  raycaster.setFromCamera(hoverNdc, camera)
  const intersections = raycaster.intersectObjects(index.meshes, false)
  for (const hit of intersections) {
    const resolved = resolvePartHit(index, hit)
    if (resolved) return resolved
  }
  return null
}
