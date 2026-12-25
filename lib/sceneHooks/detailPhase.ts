// Pure detail-phase / hide-list helpers shared by the scene build and per-frame hook.
import type * as THREE from "three"
import { STOPS } from "../../data/stops"

export type DetailPhase = { landmarkIndex: number; detailIndex: number }

export type DetailHideKey = { landmarkIndex: number; detailIndex: number }

export type DetailHideEntry = {
  obj: THREE.Object3D
  keys: DetailHideKey[]
  baseVisible: boolean
}

const LAST_STOP = STOPS.length - 1
const DETAIL_ENTER_FRAC = 0.35
const DETAIL_SWITCH_FRAC = 0.55
const DETAIL_LEAVE_FRAC = 0.55

export function parseDetailHideOn(value: unknown): DetailHideKey[] {
  const out: DetailHideKey[] = []
  if (typeof value === "string") {
    for (const token of value.split(/[,\s]+/)) {
      const match = /^(\d+)-(\d+)$/.exec(token.trim())
      if (match) out.push({ landmarkIndex: Number(match[1]), detailIndex: Number(match[2]) })
    }
    return out
  }
  if (value && typeof value === "object") {
    const rec = value as { landmarkIndex?: unknown; detailIndex?: unknown }
    if (
      typeof rec.landmarkIndex === "number" && Number.isFinite(rec.landmarkIndex) &&
      typeof rec.detailIndex === "number" && Number.isFinite(rec.detailIndex)
    ) {
      out.push({ landmarkIndex: rec.landmarkIndex, detailIndex: rec.detailIndex })
    }
  }
  return out
}

export function collectDetailHideEntries(roots: THREE.Object3D[]): DetailHideEntry[] {
  const entries: DetailHideEntry[] = []
  for (const root of roots) {
    root.traverse((obj: THREE.Object3D) => {
      const keys = parseDetailHideOn(obj.userData.detailHideOn)
      if (keys.length === 0) return
      entries.push({ obj, keys, baseVisible: obj.visible })
    })
  }
  return entries
}

export function detailPhaseAt(floatStop: number): DetailPhase | null {
  const i0 = Math.min(LAST_STOP, Math.max(0, Math.floor(floatStop)))
  const i1 = Math.min(LAST_STOP, i0 + 1)
  const frac = floatStop - i0
  const s0 = STOPS[i0]
  const s1 = STOPS[i1]
  if (s0.type === "zoomfit" && s1.type === "focus" && s0.landmarkIndex === s1.landmarkIndex && s1.detailIndex !== undefined) {
    return frac > DETAIL_ENTER_FRAC ? { landmarkIndex: s1.landmarkIndex, detailIndex: s1.detailIndex } : null
  }
  if (s0.type === "image" && s1.type === "focus" && s0.landmarkIndex === s1.landmarkIndex) {
    if (frac < DETAIL_LEAVE_FRAC) {
      return s0.detailIndex !== undefined && s0.landmarkIndex !== undefined ? { landmarkIndex: s0.landmarkIndex, detailIndex: s0.detailIndex } : null
    }
    return s1.detailIndex !== undefined ? { landmarkIndex: s1.landmarkIndex, detailIndex: s1.detailIndex } : null
  }
  if ((s0.type === "focus" || s0.type === "card" || s0.type === "image") && s0.detailIndex !== undefined && s0.landmarkIndex !== undefined) {
    // The detail phase belongs to the stop the story is on (the same rounded stop the band uses), so the
    // glow clears when the next stop (sail/arrival/zoomfit/dock) takes over. Without this, the smoothed
    // floatStop lingering just below the next stop (it eases asymptotically toward it) kept the previous
    // detail's highlight lit through the whole following sail/arrival dwell.
    const currentStop = Math.min(LAST_STOP, Math.max(0, Math.round(floatStop)))
    const owner = STOPS[currentStop]
    const owned = (owner.type === "focus" || owner.type === "card" || owner.type === "image") &&
      owner.landmarkIndex === s0.landmarkIndex
    return owned ? { landmarkIndex: s0.landmarkIndex, detailIndex: s0.detailIndex } : null
  }
  return null
}
