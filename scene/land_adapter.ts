// Adapts the ported Ayutthaya dirt scatter to the app's riverbank terrain: places props on the land
// band around each landmark pad (above the waterline, outside paving and dirt paths).
import { LANDMARK_PADS, getRiverSDF, getTerrainHeight } from "./riverSDF"

export type DirtLandSurface = {
  heightAboveWater: (x: number, z: number) => number
  blocked: (x: number, z: number) => boolean
  pick: (ang: number, dist: number, k: number) => { x: number; z: number }
}

export function createDirtLandSurface(blocked: (x: number, z: number) => boolean): DirtLandSurface {
  const pads = LANDMARK_PADS
  const pick = (ang: number, dist: number, k: number): { x: number; z: number } => {
    const pad = pads[k % pads.length]
    const r = pad.r + 7 + dist
    return { x: pad.x + Math.sin(ang) * r, z: pad.z + Math.cos(ang) * r }
  }
  return {
    heightAboveWater: (x, z) => {
      const d = getRiverSDF(x, z)
      if (d < 0) return Math.min(0, d) * 0.3 - 0.2
      return getTerrainHeight(x, z)
    },
    blocked: (x, z) => blocked(x, z) || getRiverSDF(x, z) < 1.4,
    pick,
  }
}
