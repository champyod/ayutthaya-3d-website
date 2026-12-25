// Ported Ayutthaya dirt-ground logic from ayutthaya_natural_dirt_ground_3d.html (buildAyutthayaGround):
// analytical path compaction mask, warped moisture, subtle ground height/normal detail (macro, micro,
// rut, hollow, rock mounds), rock contact AO, season palette and the demo ground material parameters.
import * as THREE from "three"
import { createNoise2D, createRng, type SeededNoise2D } from "./dirtGround"

export type DirtSeason = "dry" | "transitional" | "monsoon"

export type DirtAnchorRock = { x: number; z: number; scale: number }

export type DirtLogic = {
  seed: number
  season: DirtSeason
  pathMask: (x: number, z: number) => number
  moistureAt: (x: number, z: number) => number
  /** Demo ground detail offset added on top of the app terrain height (m). */
  detailHeightAt: (x: number, z: number) => number
  /** Contact AO multiplier around major rocks and low hollows (1 = open). */
  contactAoAt: (x: number, z: number, heightOffset: number) => number
  /** Effective roughness factor for the season (demo baseRoughness). */
  baseRoughness: number
  normalScale: number
  /** Set after scatter so rock mound AO is shared with the terrain shading. */
  setAnchors: (anchors: DirtAnchorRock[]) => void
}

export function createDirtLogic(seed = 25694, season: DirtSeason = "transitional"): DirtLogic {
  const rng = createRng(seed)
  const pathShift = (rng() - 0.5) * 2.5
  const pathAngle = (rng() - 0.5) * 0.9
  const noise = createNoise2D(seed)
  const moistureNoise = createNoise2D(seed + 551)
  const pathCos = Math.cos(pathAngle)
  const pathSin = Math.sin(pathAngle)
  const seasonBias = season === "dry" ? -0.22 : season === "monsoon" ? 0.24 : 0.0
  let anchors: DirtAnchorRock[] = []

  const pathMask = (x: number, z: number): number => {
    const rx = x * pathCos - z * pathSin
    const rz = x * pathSin + z * pathCos
    const meander = Math.sin(rz * 0.16 + pathShift) * 2.2 + Math.sin(rz * 0.07) * 1.4
    const d = Math.abs(rx - meander)
    return Math.max(0, 1 - d / 1.85)
  }

  const moistureAt = (x: number, z: number): number => {
    const m = moistureNoise.warped(x * 0.085, z * 0.085)
    const p = pathMask(x, z)
    return THREE.MathUtils.clamp(m - p * 0.28 + seasonBias, 0, 1)
  }

  const hollowAt = (x: number, z: number): number => {
    const moist = moistureNoise.warped(x * 0.085, z * 0.085)
    return moist > 0.62 ? -(moist - 0.62) * 0.22 : 0
  }

  const detailFrom = (noiseSrc: SeededNoise2D, x: number, z: number, withAnchors: boolean): number => {
    const macro = (noiseSrc.fbm(x * 0.055, z * 0.055, 3) - 0.5) * 0.24
    const micro = (noiseSrc.value(x * 0.35, z * 0.35) - 0.5) * 0.05
    const p = pathMask(x, z)
    const rut = -p * p * 0.06
    const hollow = hollowAt(x, z)
    let mound = 0
    if (withAnchors) {
      for (let i = 0; i < anchors.length; i++) {
        const r = anchors[i]
        const dx = x - r.x
        const dz = z - r.z
        const d2 = dx * dx + dz * dz
        const rad = r.scale * 2.1
        if (d2 < rad * rad) {
          const f = 1 - Math.sqrt(d2) / rad
          mound += f * f * 0.065 * r.scale
        }
      }
    }
    return macro + micro + rut + hollow + mound
  }

  const detailHeightAt = (x: number, z: number): number => detailFrom(noise, x, z, true)

  const contactAoAt = (x: number, z: number, heightOffset: number): number => {
    let ao = 1.0
    for (let i = 0; i < anchors.length; i++) {
      const r = anchors[i]
      const d = Math.hypot(x - r.x, z - r.z)
      const rad = r.scale * 1.15
      if (d < rad) ao *= THREE.MathUtils.lerp(0.56, 1.0, d / rad)
    }
    if (heightOffset < -0.04) ao *= THREE.MathUtils.clamp(1.0 + heightOffset * 1.4, 0.72, 1.0)
    return ao
  }

  return {
    seed,
    season,
    pathMask,
    moistureAt,
    detailHeightAt,
    contactAoAt,
    baseRoughness: season === "monsoon" ? 0.68 : season === "dry" ? 0.96 : 0.88,
    normalScale: 1.35,
    setAnchors: (list: DirtAnchorRock[]) => {
      anchors = list
    },
  }
}

export type DirtSeasonPalette = {
  dry: THREE.Color
  mid: THREE.Color
  wet: THREE.Color
  path: THREE.Color
}

export function dirtSeasonPalette(season: DirtSeason): DirtSeasonPalette {
  const dry = season === "dry" ? 0xc49c6e : season === "monsoon" ? 0x8f6b47 : 0xb89166
  const mid = season === "dry" ? 0x8d6140 : season === "monsoon" ? 0x674129 : 0x7d5235
  const wet = season === "dry" ? 0x5c3e2a : season === "monsoon" ? 0x352013 : 0x40291a
  const path = season === "monsoon" ? 0x725036 : 0x9c7651
  return {
    dry: new THREE.Color(dry),
    mid: new THREE.Color(mid),
    wet: new THREE.Color(wet),
    path: new THREE.Color(path),
  }
}

/** Demo vertex colour for a ground point: dry/mid/wet lerp by moisture, then path compaction. */
export function dirtGroundTint(out: THREE.Color, palette: DirtSeasonPalette, moist: number, path: number): THREE.Color {
  if (moist < 0.5) out.copy(palette.dry).lerp(palette.mid, moist * 2.0)
  else out.copy(palette.mid).lerp(palette.wet, (moist - 0.5) * 2.0)
  if (path > 0) out.lerp(palette.path, path * 0.45)
  return out
}
