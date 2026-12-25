// Journey redesign layout: opening pier/boarding cameras, low river-level landmark arrival views,
// boat turn targets and the Wat Chai finale pier/dock poses.
import type { Vec3 } from '../lib/types'

export type StopCam = { camPos: Vec3; lookAt: Vec3 }

// Opening landing at the river-start east bank, aligned to the channel at boatU ~0.010.
// N is the east bank normal (pier runs from the boat toward shore); T is the downstream tangent.
export const OPENING_PIER = {
  x: 142.67,
  z: 220.27,
  nx: 0.974,
  nz: -0.226,
  tx: -0.226,
  tz: -0.974,
  deckY: 0.82,
  headZ: 2.0,
  bankZ: 26.0,
  rampEndZ: 30.4,
  width: 2.2,
  boatSideZ: 0.86,
} as const

export const OPENING_BOAT_U_MOOR = 0.01
export const OPENING_BOAT_U_CAST = 0.02
export const OPENING_ABOARD_YAW_OFFSET = 0.12
export const OVERVIEW_BOAT_U = 0.03
export const RIVERSTART_BOAT_U = 0.045

export const OPENING_LANDING_CAM: StopCam = {
  camPos: [157.77, 2.47, 216.76],
  lookAt: [148.0, 1.15, 216.8],
}
export const OPENING_GANGPLANK_CAM: StopCam = {
  camPos: [148.13, 2.36, 219.0],
  lookAt: [142.8, 0.95, 219.9],
}
export const OPENING_ABOARD_CAM: StopCam = {
  camPos: [142.28, 2.45, 216.82],
  lookAt: [139.63, 0.5, 209.81],
}

// Low human-height / river-level 3/4 arrival cameras: eye 2.5-3.0 m above water, boat in the lower
// foreground, landmark large behind/beside; zoomfit/detail cameras stay elevated as before.
export const LANDMARK_ARRIVAL_CAMS: StopCam[] = [
  { camPos: [118.64, 2.6, 182.97], lookAt: [146.61, 3.6, 162.74] },
  { camPos: [103.26, 2.6, 110.1], lookAt: [124.75, 4.2, 91.11] },
  { camPos: [71.68, 2.8, 43.24], lookAt: [97.79, 8.0, 27.35] },
  { camPos: [64.0, 3.0, 17.0], lookAt: [58.0, 4.0, -1.5] },
  { camPos: [-102.02, 2.7, 3.27], lookAt: [-89.25, 5.5, 33.16] },
  { camPos: [-145.62, 2.5, -64.53], lookAt: [-181.86, 7.5, -69.58] },
]

// Boat heading offsets from the channel tangent (radians) while stopped at each landmark:
// arrival already shows a broadside/3-4 pose, zoomfit completes the remaining turn while stationary.
export const LANDMARK_ARRIVAL_TURNS = [-0.28, -0.2, 0.44, -0.22, -0.13, -0.38]
export const LANDMARK_ZOOM_TURNS = [-0.36, -0.26, 0.58, -0.3, -0.18, -0.48]
// L3 Pom Phet stops at u 0.41 (~26 m from the rampart) with the low arrival camera on the east-north-east
// quarter, clearing the static riverfront junks (all junk AABBs stay left of the frame) and the fleet cull.
export const LANDMARK_ARRIVAL_BOAT_U: Array<number | null> = [null, null, null, 0.41, null, null]

// Wat Chai finale landing: grounded timber pier from the existing riverside apron east to a viewing end
// at the river channel, with the boat turned broadside and moored alongside the pier.
export const WAT_CHAI_PIER = {
  apronEdgeX: -175.2,
  apronTopY: 2.59,
  rampEndX: -172.4,
  endX: -148.2,
  z: -78.4,
  width: 1.8,
  deckY: 0.86,
  gangX: -163.0,
} as const

export const FINALE_BOAT_U = 0.9
export const FINALE_BOAT_YAW_OFFSET = 1.35

export const FINALE_DOCK_CAM: StopCam = {
  camPos: [-150, 2.8, -88],
  lookAt: [-180, 8, -76],
}
export const FINALE_DISEMBARK_CAM: StopCam = {
  camPos: [-154, 2.35, -78.4],
  lookAt: [-186, 5.5, -75.5],
}
export const FINALE_ENDING_CAM: StopCam = {
  camPos: [-149, 2.55, -78.4],
  lookAt: [-182, 8.2, -75.5],
}
export const FINALE_ELEVATED_CAM: StopCam = {
  camPos: [-142, 24, -104],
  lookAt: [-188, 8, -73],
}
