// Per-stop camera resolution for the 156-stop journey flow: opening boarding stops, overview/riverstart,
// low river-level arrival + geometry-derived zoomfit/detail focus cameras, Wat Chai dock-off finale, boat
// turn offsets, floating title billboards and boat visibility rules.
import * as THREE from "three"
import { STOPS } from "../data/stops"
import { LANDMARKS } from "../data/landmarks"
import { DETAILS } from "../data/details"
import { boatSpline, getTerrainHeight } from "./riverSDF"
import { getTitleMetrics, isTitleGroup, setTitleOpacity, setTitleScale } from "./titles"
import { partsOf, type LandmarkBuildResult, type PartMap } from "./landmarks"
import type { Stop, Vec3 } from "../lib/types"

export type TitleProbe = {
  visible: boolean
  landmarkIndex: number
  opacity: number
  scale: number
  distanceAhead: number
}

export type RigState = {
  smoothProgress: number
  curCamPos: THREE.Vector3
  curLookAt: THREE.Vector3
  cameraPos: THREE.Vector3
  cameraLook: THREE.Vector3
  desiredCam: THREE.Vector3
  desiredLook: THREE.Vector3
  boatWorldPos: THREE.Vector3
  boatTangent: THREE.Vector3
  boatU: number
  boatYawOffset: number
  boatVisible: boolean
  viewOffset: ViewOffset
  cellFocus: number
  floatStop: number
  pointerX: number
  pointerY: number
  smoothPtrX: number
  smoothPtrY: number
  title: TitleProbe
}

export type FloatingTitleEntry = {
  grp: THREE.Object3D
  landmarkIndex: number
}

export type LandmarkBounds = {
  centre: Vec3
  size: Vec3
}

export type StopCameraTables = {
  camPos: THREE.Vector3[]
  lookAt: THREE.Vector3[]
}

const LAST_STOP = STOPS.length - 1
const DEFAULT_CAM: Vec3 = [142, 4.3, 212]
const DEFAULT_LOOK_AT: Vec3 = [146, 5.2, 162]

const PROGRESS_DAMP = 3.2
// Opening boarding stages (stops 0..3) glide more slowly so the drone -> dock -> board move reads.
const OPENING_PROGRESS_DAMP = 1.6
const OPENING_END_STOP = 3
const POINTER_DAMP = 5.0
const CAMERA_DAMP = 2.6
const PARALLAX_RIGHT = 0.42
const PARALLAX_UP = 0.24
const BOAT_DECK_Y = 2.38
const BOAT_WAVE_Y = 0.65
const BOAT_HEAVE_AMP = 0.06
const BOAT_HEAVE_SPEED = 1.9
const BOAT_ROLL_AMP = 0.022
const BOAT_ROLL_SPEED = 1.45
const BOAT_PITCH_AMP = 0.015
const BOAT_PITCH_SPEED = 1.6
const BOAT_TURN_DAMP = 2.4
const CAMERA_FOV_DEG = 48
const CAMERA_ASPECT = 16 / 9
const ARRIVAL_ELEVATION = 0.24
const ARRIVAL_MARGIN = 1.16
const L2_BUDDHA_LANDMARK = 2
const L2_BUDDHA_DETAIL = 1
const L2_BUDDHA_ELEVATION = 0.06
const L2_BUDDHA_MARGIN = 1.14
// The model-3 L2 vihara portal is at local x~15.4; keep the Buddha camera outside it on the -X approach side.
const L2_BUDDHA_SAFE_LOCAL_X = 14.6
const L2_VIHARA_LANDMARK = 2
const L2_VIHARA_INTERIOR_DETAIL = 5
// model-3 FOCUS_PRESETS[2] (cam 13.2,11.8,16.2 -> target 26.8,12.6,1.0) mapped through the L2 model-3 site
// transform (scale 0.55, offsetX 8.29, siteY 0.15-0.55*1.7) into live root-local coordinates: the SW cutaway
// side that looks into the vihara nave at the crimson-gold pillars, votive walls and roof trusses.
const L2_VIHARA_LOCAL_CAM: Vec3 = [15.55, 5.705, 8.91]
const L2_VIHARA_LOCAL_LOOK: Vec3 = [23.03, 6.145, 0.55]
const L2_FORECOURT_LANDMARK = 2
const L2_FORECOURT_DETAIL = 6
// River/south-west composed forecourt view: model-3 coords cam (-18,23,19) -> look (8.5,4.5,6.6)
// mapped through the L2 model-3 site transform (scale 0.55, offsetX 8.29, siteY 0.15-0.55*1.7)
// into live root-local coordinates: sign, ubosot and wihan khian fully in frame, separated, unobstructed.
const L2_FORECOURT_LOCAL_CAM: Vec3 = [-1.61, 11.865, 10.45]
const L2_FORECOURT_LOCAL_LOOK: Vec3 = [12.965, 1.69, 3.63]
const ZOOMFIT_MARGIN = 1.12
const ZOOMFIT_ELEVATION = 0.07
const FOCUS_MARGIN_SMALL = 1.3
const FOCUS_MARGIN_MEDIUM = 1.2
const FOCUS_MARGIN_LARGE = 1.17
const FOCUS_MARGIN_CAP = 1.35
const FOCUS_MARGIN_BOOST = 1.04
const FOCUS_YAW_STEP_DEG = 15
const FOCUS_YAW_RANGE = 12
const FOCUS_ELEVATIONS = [0.28, 0.16, 0.4, 0.06, 0.52]
const FOCUS_CORE_RATIO = 0.6
const FOCUS_PART_CAP = 58
const FOCUS_SAMPLE_RAYS = 10
const FOCUS_OCCLUSION_WEIGHT = 1
const FOCUS_YAW_WEIGHT = 0.12
const FOCUS_ELEVATION_WEIGHT = 0.1
const FOCUS_BOX_SKIP_BIG_M = 30
const FOCUS_BOX_SKIP_SMALL_M = 0.2
const TERRAIN_FLOOR = 2
const ORBIT_CENTRE_X = 74
const ORBIT_CENTRE_Z = 38
const ORBIT_RADIUS_X = 116
const ORBIT_RADIUS_Z = 108
const ORBIT_HEIGHT = 48
const ORBIT_HEIGHT_AMP = 5.5
const ORBIT_HEIGHT_SPEED = 0.27
const ORBIT_SPEED = 0.14
const ORBIT_BASE_ANGLE = -0.35
const ORBIT_LOOK_X = 68
const ORBIT_LOOK_Y = 4.5
const ORBIT_LOOK_Z = 22
const ORBIT_LOOK_SWING = 18
const ORBIT_LOOK_RATE = 0.7
const DECK_EYE_Y = 2.45
const DECK_LOOK_AHEAD_U = 0.045
const DECK_LOOK_Y = 2.2
const DECK_SWAY_X = 0.12
const DECK_SWAY_RATE = 0.55
const SAIL_BOARD_STOPS = 2
const SAIL_DISEMBARK_STOPS = 1
// Sail look target: over the latter part of the sail window the deck look blends from the along-river
// tangent toward the approaching landmark's look target (its arrival stop, or zoomfit when arrival is
// absent). The blend ramps with smoothstep from DEST_LOOK_START_FRAC to DEST_LOOK_END_FRAC of the window.
const DEST_LOOK_START_FRAC = 0.45
const DEST_LOOK_END_FRAC = 0.92
const DEST_LOOK_MAX = 0.85
// One occlusion ray's worth of weight per this many metres of camera travel between stop cameras.
const CONTINUITY_DIST_SCALE = 3
const CONTINUITY_YAW_OFFSETS = [0, 8, -8, 16, -16, 28, -28, 45, -45]
const VIEW_PITCH_MIN = -1.2
const VIEW_PITCH_MAX = 1.2
const VIEW_ZOOM_MIN = 0.45
const VIEW_ZOOM_MAX = 2.2
const VIEW_ROTATE_RATE = 0.005
const VIEW_PAN_RATE = 0.05
const VIEW_WHEEL_RATE = 0.0012
const VIEW_OFFSET_MAX_FLAT = 60
const VIEW_OFFSET_MAX_UP = 45
const VIEW_OFFSET_MAX_DOWN = 14
const VIEW_CAM_FLOOR = 0.8

const TITLE_ARRIVE_IN = 0.82
const TITLE_ARRIVE_END = 0.98
const TITLE_HOLD_END = 1.12
const TITLE_FLY_OUT_END = 1.85
const TITLE_ARRIVE_SCALE = 0.85
const TITLE_FLY_OUT_SCALE = 2.75
const TITLE_BOB_AMP = 0.16
const TITLE_BOB_SPEED = 1.1
const TITLE_SCREEN_DISTANCE = 12
const TITLE_VIEW_FILL = 0.86

let stopTables: StopCameraTables | null = null
const OVERVIEW_STOP_INDEX = STOPS.findIndex((stop) => stop.type === "overview")
// For each sail stop: the floatStop window [start, end] where the camera is aboard the boat, plus the stop
// whose look target frames the approaching landmark (this landmark's arrival, else zoomfit).
// Board eases in over the two stops before the sail stop; disembark eases out over the next stop.
const sailWindows: Array<{ start: number; end: number; destStop: number }> = STOPS.map((stop, idx) => {
  if (stop.type !== "sail") return { start: 0, end: 0, destStop: -1 }
  const start = Math.max(0, idx - SAIL_BOARD_STOPS)
  const end = Math.min(STOPS.length - 1, idx + SAIL_DISEMBARK_STOPS)
  let destStop = -1
  if (stop.type === "sail") {
    const lm = stop.landmarkIndex
    for (let k = idx + 1; k < STOPS.length && k <= end + 3; k++) {
      const next = STOPS[k]
      const nextLm = next.type === "sail" || next.type === "arrival" || next.type === "zoomfit" || next.type === "focus" || next.type === "card" || next.type === "image"
        ? next.landmarkIndex
        : undefined
      if (nextLm !== lm) break
      if (next.type === "arrival") { destStop = k; break }
      if (next.type === "zoomfit") destStop = k
    }
  }
  return { start, end, destStop }
})

// Eased boarding weight (0..1) at a floatStop: 1 inside the sail window, smoothstep ramps at the edges.
function boatProgressFrac(i0: number, i1: number, smoothFrac: number): number {
  const s0 = STOPS[i0]
  const s1 = STOPS[i1]
  if (s0.type === "gangplank" && s1.type === "aboard") {
    // Hold the moored boat while stepping across the gangplank; cast off in the second half of the beat.
    return smooth01((smoothFrac - 0.55) / 0.45)
  }
  return smoothFrac
}

function sailDeckWeight(floatStop: number): number {
  for (let k = 0; k < sailWindows.length; k++) {
    const win = sailWindows[k]
    if (win.end <= win.start) continue
    if (floatStop > win.start && floatStop < win.end) {
      const board = smooth01((floatStop - win.start) / SAIL_BOARD_STOPS)
      const disembark = smooth01((win.end - floatStop) / SAIL_DISEMBARK_STOPS)
      return Math.min(board, disembark)
    }
  }
  return 0
}

let viewControls: ViewControls | null = null

export function setViewControls(view: ViewControls | null): void {
  viewControls = view
}

const tmpBox = new THREE.Box3()
const tmpBox2 = new THREE.Box3()
const tmpVec = new THREE.Vector3()
const tmpVec2 = new THREE.Vector3()
const tmpVec3 = new THREE.Vector3()
const tmpDir = new THREE.Vector3()
const tmpForward = new THREE.Vector3()
const tmpRight = new THREE.Vector3()
const tmpUp = new THREE.Vector3()
const tmpOrbitCam = new THREE.Vector3()
const tmpOrbitLook = new THREE.Vector3()
const tmpTitlePos = new THREE.Vector3()
const tmpTitleCamDir = new THREE.Vector3()
const tmpTitleCamUp = new THREE.Vector3()
const tmpBoat = new THREE.Vector3()
const tmpDeckPos = new THREE.Vector3()
const tmpDeckTan = new THREE.Vector3()
const tmpChaseCam = new THREE.Vector3()
const tmpChaseLook = new THREE.Vector3()
const tmpCandCam = new THREE.Vector3()
const tmpPanCam = new THREE.Vector3()
const tmpPanLook = new THREE.Vector3()
const tmpPanDir = new THREE.Vector3()
const tmpPanRight = new THREE.Vector3()
const tmpPanUp = new THREE.Vector3()
const camForward = new THREE.Vector3()
const camRight = new THREE.Vector3()
const camUp = new THREE.Vector3(0, 1, 0)

function smooth01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1)
  return c * c * (3 - 2 * c)
}

function readSeaHeave(elapsed: number): number {
  return Math.sin(elapsed * BOAT_HEAVE_SPEED) * BOAT_HEAVE_AMP
}

function horizontalDir(from: THREE.Vector3, to: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  out.set(to.x - from.x, 0, to.z - from.z)
  if (out.lengthSq() < 1e-6) out.set(0, 0, 1)
  return out.normalize()
}

function dirFromYawElevation(yaw: number, elevation: number, out: THREE.Vector3): THREE.Vector3 {
  const cosE = Math.cos(elevation)
  return out.set(Math.sin(yaw) * cosE, Math.sin(elevation), Math.cos(yaw) * cosE).normalize()
}

function fitBoxToCamera(box: THREE.Box3, centre: THREE.Vector3, yaw: number, elevation: number, margin: number, outCam: THREE.Vector3): void {
  dirFromYawElevation(yaw, elevation, tmpDir)
  tmpForward.copy(tmpDir).negate()
  tmpRight.crossVectors(tmpForward, camUp).normalize()
  if (tmpRight.lengthSq() < 1e-6) tmpRight.set(1, 0, 0)
  tmpUp.crossVectors(tmpRight, tmpForward).normalize()
  const vFov = THREE.MathUtils.degToRad(CAMERA_FOV_DEG)
  const tanV = Math.tan(vFov / 2)
  const tanH = Math.tan(vFov / 2) * CAMERA_ASPECT
  let dist = 0
  for (let i = 0; i < 8; i++) {
    tmpVec.set(
      i & 1 ? box.max.x : box.min.x,
      i & 2 ? box.max.y : box.min.y,
      i & 4 ? box.max.z : box.min.z,
    ).sub(centre)
    const depth = tmpVec.dot(tmpDir)
    const up = Math.abs(tmpVec.dot(tmpUp))
    const right = Math.abs(tmpVec.dot(tmpRight))
    dist = Math.max(dist, depth + up / tanV, depth + right / tanH)
  }
  outCam.copy(centre).addScaledVector(tmpDir, dist * margin)
  const terrain = getTerrainHeight(outCam.x, outCam.z)
  if (outCam.y < terrain + TERRAIN_FLOOR) outCam.y = terrain + TERRAIN_FLOOR
}

function cameraYawFrom(centre: THREE.Vector3, cam: THREE.Vector3): number {
  const dx = cam.x - centre.x
  const dz = cam.z - centre.z
  if (dx * dx + dz * dz < 1e-6) return 0
  return Math.atan2(dx, dz)
}

function prevStopCam(camPos: THREE.Vector3[], stopIdx: number): THREE.Vector3 | null {
  if (stopIdx <= 0) return null
  return camPos[stopIdx - 1]
}

// Arrival/zoomfit fit on the same side as the previous stop camera: the yaw closest to the previous
// camera's yaw (same side of the landmark), then the fit nearest to the previous camera position.
function fitSameSide(
  box: THREE.Box3,
  centre: THREE.Vector3,
  baseYaw: number,
  elevation: number,
  margin: number,
  prev: THREE.Vector3 | null,
  out: THREE.Vector3,
): void {
  if (!prev) {
    fitBoxToCamera(box, centre, baseYaw, elevation, margin, out)
    return
  }
  const prevYaw = cameraYawFrom(centre, prev)
  let bestCam: THREE.Vector3 | null = null
  let bestCost = Infinity
  for (const offsetDeg of CONTINUITY_YAW_OFFSETS) {
    const offset = THREE.MathUtils.degToRad(offsetDeg)
    fitBoxToCamera(box, centre, prevYaw + offset, elevation, margin, tmpCandCam)
    const cost = tmpCandCam.distanceTo(prev) / CONTINUITY_DIST_SCALE + Math.abs(offsetDeg) * 0.01
    if (cost < bestCost) {
      bestCost = cost
      bestCam = tmpCandCam.clone()
    }
  }
  if (bestCam) out.copy(bestCam)
  else fitBoxToCamera(box, centre, baseYaw, elevation, margin, out)
}

export function partsFor(built: LandmarkBuildResult, landmarkIndex: number, partIds?: string[]): THREE.Object3D[] {
  const map: PartMap = built.parts[landmarkIndex] ?? partsOf(built.roots[landmarkIndex])
  const out: THREE.Object3D[] = []
  const seen = new Set<THREE.Object3D>()
  if (!partIds || partIds.length === 0) {
    for (const list of Object.values(map)) {
      for (const obj of list) {
        if (seen.has(obj)) continue
        seen.add(obj)
        out.push(obj)
      }
    }
    return out
  }
  for (const id of partIds) {
    for (const obj of map[id] ?? []) {
      if (seen.has(obj)) continue
      seen.add(obj)
      out.push(obj)
    }
  }
  return out
}

export function boxOfParts(objs: THREE.Object3D[], out = new THREE.Box3(), partBoxes?: Map<THREE.Object3D, THREE.Box3>): THREE.Box3 {
  out.makeEmpty()
  for (const obj of objs) {
    const snap = partBoxes?.get(obj)
    if (snap && !snap.isEmpty()) out.union(snap)
    else out.expandByObject(obj)
  }
  return out
}

function boxInside(points: THREE.Vector3[], cam: THREE.Vector3, look: THREE.Vector3, vFov: number, aspect: number, vfOVFactor: number): number {
  tmpForward.subVectors(look, cam).normalize()
  tmpRight.crossVectors(tmpForward, camUp).normalize()
  tmpUp.crossVectors(tmpRight, tmpForward).normalize()
  const tanV = Math.tan(vFov / 2) / vfOVFactor
  const tanH = tanV * aspect
  let worst = -Infinity
  for (const p of points) {
    tmpVec.subVectors(p, cam)
    const depth = tmpVec.dot(tmpForward)
    if (depth <= 0.01) return Infinity
    const x = Math.abs(tmpVec.dot(tmpRight)) / (depth * tanH)
    const y = Math.abs(tmpVec.dot(tmpUp)) / (depth * tanV)
    worst = Math.max(worst, x, y)
  }
  return worst
}

function samplePoints(box: THREE.Box3): THREE.Vector3[] {
  const pts: THREE.Vector3[] = []
  for (let i = 0; i < 8; i++) {
    pts.push(new THREE.Vector3(
      i & 1 ? box.max.x : box.min.x,
      i & 2 ? box.max.y : box.min.y,
      i & 4 ? box.max.z : box.min.z,
    ))
  }
  return pts
}

function occludedSamples(partBox: THREE.Box3, otherBoxes: THREE.Box3[], cam: THREE.Vector3, centre: THREE.Vector3): number {
  const size = partBox.getSize(tmpVec)
  const radius = Math.max(0.35, Math.min(size.x, size.y, size.z) * 0.3)
  const baseY = centre.y - size.y * 0.25
  const ray = new THREE.Ray()
  let occluded = 0
  for (let i = 0; i < FOCUS_SAMPLE_RAYS; i++) {
    const ang = (i / FOCUS_SAMPLE_RAYS) * Math.PI * 2
    const origin = new THREE.Vector3(centre.x, baseY, centre.z)
    origin.x += Math.cos(ang) * radius
    origin.z += Math.sin(ang) * radius
    const dir = new THREE.Vector3().subVectors(cam, origin)
    const dist = dir.length()
    if (dist < 1e-4) continue
    dir.normalize()
    ray.set(origin, dir)
    for (const ob of otherBoxes) {
      if (ob.containsPoint(origin)) continue
      const hit = ray.intersectBox(ob, tmpVec2)
      if (hit && origin.distanceTo(hit) < dist - 0.25) {
        occluded++
        break
      }
    }
  }
  return occluded
}

function largeOtherBoxes(built: LandmarkBuildResult, landmarkIndex: number, partObjs: Set<THREE.Object3D>, partIds?: string[]): THREE.Box3[] {
  const root = built.roots[landmarkIndex]
  const boxes: THREE.Box3[] = []
  const snap = built.partBoxList?.[landmarkIndex]
  const owners = built.partBoxOwners?.[landmarkIndex]
  if (snap && owners && partIds) {
    const want = new Set(partIds)
    for (let i = 0; i < snap.length; i++) {
      const own = owners[i]
      let owned = false
      for (const id of own) { if (want.has(id)) { owned = true; break } }
      if (owned) continue
      const box = snap[i]
      if (box.isEmpty()) continue
      const size = box.getSize(new THREE.Vector3())
      const extent = Math.max(size.x, size.y, size.z)
      if (extent > FOCUS_BOX_SKIP_BIG_M || extent < FOCUS_BOX_SKIP_SMALL_M) continue
      boxes.push(box)
    }
  } else {
    root.updateMatrixWorld(true)
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return
      if (partObjs.has(obj)) return
      const box = new THREE.Box3().setFromObject(obj)
      if (box.isEmpty()) return
      const size = box.getSize(new THREE.Vector3())
      const extent = Math.max(size.x, size.y, size.z)
      if (extent > FOCUS_BOX_SKIP_BIG_M || extent < FOCUS_BOX_SKIP_SMALL_M) return
      boxes.push(box)
    })
  }
  boxes.sort((a, b) => {
    const sa = a.getSize(new THREE.Vector3())
    const sb = b.getSize(new THREE.Vector3())
    return sb.x * sb.y * sb.z - sa.x * sa.y * sa.z
  })
  return boxes.slice(0, FOCUS_PART_CAP)
}

function stopIndexFor(type: Stop["type"], landmarkIndex?: number, detailIndex?: number): number {
  return STOPS.findIndex((s) => {
    if (s.type !== type) return false
    const lm = (s as { landmarkIndex?: number }).landmarkIndex
    const di = (s as { detailIndex?: number }).detailIndex
    return (landmarkIndex === undefined || lm === landmarkIndex) && (detailIndex === undefined || di === detailIndex)
  })
}

export function computeStopCameras(built: LandmarkBuildResult): StopCameraTables {
  const camPos: THREE.Vector3[] = STOPS.map((s) => new THREE.Vector3(...(s.camPos ?? DEFAULT_CAM)))
  const lookAt: THREE.Vector3[] = STOPS.map((s) => new THREE.Vector3(...(s.lookAt ?? DEFAULT_LOOK_AT)))
  const explicitCams: boolean[] = STOPS.map((s) => Boolean(s.camPos && s.lookAt))
  const bounds: LandmarkBounds[] = built.roots.map((root, li) => {
    root.updateMatrixWorld(true)
    const box = built.rootBoxes?.[li] && !built.rootBoxes[li].isEmpty() ? built.rootBoxes[li] : new THREE.Box3().setFromObject(root)
    const centre = box.getCenter(new THREE.Vector3())
    const size = box.getSize(new THREE.Vector3())
    return { centre: [centre.x, centre.y, centre.z], size: [size.x, size.y, size.z] }
  })
  const vFov = THREE.MathUtils.degToRad(CAMERA_FOV_DEG)

  for (let li = 0; li < LANDMARKS.length; li++) {
    const root = built.roots[li]
    root.updateMatrixWorld(true)
    const snapBox = built.rootBoxes?.[li]
    if (snapBox && !snapBox.isEmpty()) tmpBox.copy(snapBox)
    else tmpBox.setFromObject(root)
    const centre = tmpBox.getCenter(new THREE.Vector3())
    const size = tmpBox.getSize(new THREE.Vector3())
    const sailIdx = stopIndexFor("sail", li)
    const arrivalIdx = stopIndexFor("arrival", li)
    const zoomIdx = stopIndexFor("zoomfit", li)
    if (arrivalIdx < 0 || zoomIdx < 0) continue

    const sailCam = sailIdx >= 0 && STOPS[sailIdx].camPos ? new THREE.Vector3(...(STOPS[sailIdx].camPos as Vec3)) : (sailIdx > 0 ? camPos[sailIdx - 1] : new THREE.Vector3(...DEFAULT_CAM))
    const arrivalDir = horizontalDir(centre, sailCam, new THREE.Vector3())
    const yaw = Math.atan2(-arrivalDir.x, -arrivalDir.z)
    const sideYaw = cameraYawFrom(centre, sailCam)
    if (!explicitCams[arrivalIdx]) {
      fitSameSide(tmpBox, centre, sideYaw, ARRIVAL_ELEVATION, ARRIVAL_MARGIN, prevStopCam(camPos, arrivalIdx), camPos[arrivalIdx])
      lookAt[arrivalIdx].copy(centre)
    }
    if (!explicitCams[zoomIdx]) {
      fitSameSide(tmpBox, centre, yaw, ZOOMFIT_ELEVATION, ZOOMFIT_MARGIN, prevStopCam(camPos, zoomIdx), camPos[zoomIdx])
      lookAt[zoomIdx].copy(centre)
    }

    const details = DETAILS[li] ?? []
    for (let di = 0; di < details.length; di++) {
      const focusIdx = stopIndexFor("focus", li, di)
      const cardIdx = stopIndexFor("card", li, di)
      const imageIdx = stopIndexFor("image", li, di)
      if (focusIdx < 0) continue
      const detail = details[di]
      const partObjs = partsFor(built, li, detail.parts)
      const partBox = boxOfParts(partObjs, new THREE.Box3(), built.partBoxes?.[li])
      if (partBox.isEmpty()) {
        camPos[focusIdx].copy(camPos[zoomIdx])
        lookAt[focusIdx].copy(centre)
        if (cardIdx >= 0) camPos[cardIdx].copy(camPos[focusIdx])
        if (cardIdx >= 0) lookAt[cardIdx].copy(centre)
        if (imageIdx >= 0) camPos[imageIdx].copy(camPos[focusIdx])
        if (imageIdx >= 0) lookAt[imageIdx].copy(centre)
        continue
      }
      const pCentre = partBox.getCenter(new THREE.Vector3())
      if (li === L2_FORECOURT_LANDMARK && di === L2_FORECOURT_DETAIL) {
        const forecourtCam = root.localToWorld(new THREE.Vector3(...L2_FORECOURT_LOCAL_CAM))
        const forecourtLook = root.localToWorld(new THREE.Vector3(...L2_FORECOURT_LOCAL_LOOK))
        if (!explicitCams[focusIdx]) {
          camPos[focusIdx].copy(forecourtCam)
          lookAt[focusIdx].copy(forecourtLook)
        }
        if (cardIdx >= 0 && !explicitCams[cardIdx]) {
          camPos[cardIdx].copy(camPos[focusIdx])
          lookAt[cardIdx].copy(lookAt[focusIdx])
        }
        if (imageIdx >= 0 && !explicitCams[imageIdx]) {
          camPos[imageIdx].copy(camPos[focusIdx])
          lookAt[imageIdx].copy(lookAt[focusIdx])
        }
        continue
      }
      if (li === L2_VIHARA_LANDMARK && di === L2_VIHARA_INTERIOR_DETAIL) {
        const viharaCam = root.localToWorld(new THREE.Vector3(...L2_VIHARA_LOCAL_CAM))
        const viharaLook = root.localToWorld(new THREE.Vector3(...L2_VIHARA_LOCAL_LOOK))
        if (!explicitCams[focusIdx]) {
          camPos[focusIdx].copy(viharaCam)
          lookAt[focusIdx].copy(viharaLook)
        }
        if (cardIdx >= 0 && !explicitCams[cardIdx]) {
          camPos[cardIdx].copy(camPos[focusIdx])
          lookAt[cardIdx].copy(lookAt[focusIdx])
        }
        if (imageIdx >= 0 && !explicitCams[imageIdx]) {
          camPos[imageIdx].copy(camPos[focusIdx])
          lookAt[imageIdx].copy(lookAt[focusIdx])
        }
        continue
      }
      if (li === L2_BUDDHA_LANDMARK && (di === L2_BUDDHA_DETAIL || detail.parts.includes("buddha"))) {
        const frontDir = new THREE.Vector3(-1, 0, 0).applyQuaternion(root.quaternion)
        frontDir.y = 0
        if (frontDir.lengthSq() < 1e-6) frontDir.set(-1, 0, 0)
        frontDir.normalize()
        const frontYaw = Math.atan2(frontDir.x, frontDir.z)
        const buddhaCam = new THREE.Vector3()
        fitBoxToCamera(partBox, pCentre, frontYaw, L2_BUDDHA_ELEVATION, L2_BUDDHA_MARGIN, buddhaCam)
        const localCam = root.worldToLocal(buddhaCam.clone())
        if (localCam.x > L2_BUDDHA_SAFE_LOCAL_X) {
          buddhaCam.addScaledVector(frontDir, localCam.x - L2_BUDDHA_SAFE_LOCAL_X)
          buddhaCam.y = Math.max(buddhaCam.y, getTerrainHeight(buddhaCam.x, buddhaCam.z) + TERRAIN_FLOOR)
        }
        if (!explicitCams[focusIdx]) {
          camPos[focusIdx].copy(buddhaCam)
          lookAt[focusIdx].copy(pCentre)
        }
        if (cardIdx >= 0 && !explicitCams[cardIdx]) {
          camPos[cardIdx].copy(camPos[focusIdx])
          lookAt[cardIdx].copy(lookAt[focusIdx])
        }
        if (imageIdx >= 0 && !explicitCams[imageIdx]) {
          camPos[imageIdx].copy(camPos[focusIdx])
          lookAt[imageIdx].copy(lookAt[focusIdx])
        }
        continue
      }
      const extent = Math.max(...partBox.getSize(new THREE.Vector3()).toArray())
      const baseMargin = extent <= 12 ? FOCUS_MARGIN_SMALL : extent <= 24 ? FOCUS_MARGIN_MEDIUM : FOCUS_MARGIN_LARGE
      const fitMargin = Math.min(FOCUS_MARGIN_CAP, baseMargin * FOCUS_MARGIN_BOOST)
      const offset = tmpVec.subVectors(pCentre, centre)
      const offsetHoriz = Math.hypot(offset.x, offset.z)
      const footprint = Math.max(size.x, size.z)
      const baseYaw = offsetHoriz < footprint * FOCUS_CORE_RATIO ? yaw : Math.atan2(-offset.x, -offset.z)
      const points = samplePoints(partBox)
      const partSet = new Set<THREE.Object3D>()
      for (const obj of partObjs) {
        obj.traverse((child) => partSet.add(child))
      }
      const otherBoxes = largeOtherBoxes(built, li, partSet, detail.parts)
      const prevCam = prevStopCam(camPos, focusIdx)
      let bestCam: THREE.Vector3 | null = null
      const fallbackCam = new THREE.Vector3()
      let bestScore = Infinity
      let bestCost = Infinity
      const candidate = new THREE.Vector3()
      for (let k = -FOCUS_YAW_RANGE; k <= FOCUS_YAW_RANGE; k++) {
        const candYaw = baseYaw + THREE.MathUtils.degToRad(k * FOCUS_YAW_STEP_DEG)
        for (const elev of FOCUS_ELEVATIONS) {
          fitBoxToCamera(partBox, pCentre, candYaw, elev, fitMargin, candidate)
          if (candidate.y < getTerrainHeight(candidate.x, candidate.z) + TERRAIN_FLOOR) continue
          const inside = boxInside(points, candidate, pCentre, vFov, CAMERA_ASPECT, 0.999)
          if (inside > 0.999) continue
          const occ = occludedSamples(partBox, otherBoxes, candidate, pCentre)
          const cost = occ * FOCUS_OCCLUSION_WEIGHT + Math.abs(k * FOCUS_YAW_STEP_DEG) * FOCUS_YAW_WEIGHT + Math.abs(elev - 0.28) * FOCUS_ELEVATION_WEIGHT
          const nearPrev = prevCam ? candidate.distanceTo(prevCam) / CONTINUITY_DIST_SCALE : 0
          const score = cost + nearPrev * 2
          if (score < bestScore || (score === bestScore && cost < bestCost)) {
            bestScore = score
            bestCost = cost
            bestCam = candidate.clone()
          }
        }
      }
      if (!bestCam) {
        fitBoxToCamera(partBox, pCentre, baseYaw, FOCUS_ELEVATIONS[0], fitMargin, fallbackCam)
        bestCam = fallbackCam
      }
      const chosenCam: THREE.Vector3 = bestCam
      const detailOverride = explicitCams[focusIdx]
      if (!detailOverride) {
        camPos[focusIdx].copy(chosenCam)
        lookAt[focusIdx].copy(pCentre)
      }
      if (cardIdx >= 0 && !explicitCams[cardIdx]) {
        camPos[cardIdx].copy(camPos[focusIdx])
        lookAt[cardIdx].copy(lookAt[focusIdx])
      }
      if (imageIdx >= 0 && !explicitCams[imageIdx]) {
        camPos[imageIdx].copy(camPos[focusIdx])
        lookAt[imageIdx].copy(lookAt[focusIdx])
      }
    }
  }

  stopTables = { camPos, lookAt }
  return stopTables
}

export function createCameraRig(): RigState {
  const startCam = stopTables ? stopTables.camPos[0] : new THREE.Vector3(...DEFAULT_CAM)
  const startLook = stopTables ? stopTables.lookAt[0] : new THREE.Vector3(...DEFAULT_LOOK_AT)
  return {
    smoothProgress: 0,
    curCamPos: startCam.clone(),
    curLookAt: startLook.clone(),
    cameraPos: startCam.clone(),
    cameraLook: startLook.clone(),
    desiredCam: startCam.clone(),
    desiredLook: startLook.clone(),
    boatWorldPos: new THREE.Vector3(),
    boatTangent: new THREE.Vector3(),
    boatU: STOPS[0].boatU,
    boatYawOffset: 0,
    boatVisible: true,
    viewOffset: { x: 0, y: 0, z: 0 },
    cellFocus: 0,
    floatStop: 0,
    pointerX: 0,
    pointerY: 0,
    smoothPtrX: 0,
    smoothPtrY: 0,
    title: { visible: false, landmarkIndex: -1, opacity: 0, scale: 1, distanceAhead: 0 },
  }
}

export function setRigPointer(rig: RigState, clientX: number, clientY: number): void {
  const width = Math.max(1, window.innerWidth)
  const height = Math.max(1, window.innerHeight)
  rig.pointerX = (clientX / width) * 2 - 1
  rig.pointerY = -(clientY / height) * 2 + 1
}

export function isBoatStop(stop: Stop | undefined): boolean {
  if (!stop) return false
  return stop.type === "landing" ||
    stop.type === "gangplank" ||
    stop.type === "aboard" ||
    stop.type === "overview" ||
    stop.type === "riverstart" ||
    stop.type === "sail" ||
    stop.type === "arrival" ||
    stop.type === "zoomfit" ||
    stop.type === "dock" ||
    stop.type === "disembark" ||
    stop.type === "ending" ||
    stop.type === "finale"
}

export function overviewOrbitPose(elapsed: number, outCam: THREE.Vector3, outLook: THREE.Vector3, staticPose = false): void {
  const t = staticPose ? 0 : elapsed
  const orbitAngle = t * ORBIT_SPEED + ORBIT_BASE_ANGLE
  outCam.set(
    ORBIT_CENTRE_X + Math.cos(orbitAngle) * ORBIT_RADIUS_X,
    ORBIT_HEIGHT + Math.sin(t * ORBIT_HEIGHT_SPEED) * ORBIT_HEIGHT_AMP,
    ORBIT_CENTRE_Z + Math.sin(orbitAngle) * ORBIT_RADIUS_Z,
  )
  outLook.set(
    ORBIT_LOOK_X + Math.sin(orbitAngle * ORBIT_LOOK_RATE) * ORBIT_LOOK_SWING,
    ORBIT_LOOK_Y,
    ORBIT_LOOK_Z + Math.cos(orbitAngle * ORBIT_LOOK_RATE) * ORBIT_LOOK_SWING,
  )
}

// Sail travel: first-person view on the boat deck. Eye height above the deck at the boat position,
// looking ahead down the river tangent toward the next place, blending toward the destination's look
// target as the boat approaches it (destWeight 0..1, destLook is the arrival/zoomfit look target).
function deckPovPose(
  rig: RigState,
  elapsed: number,
  frozen: boolean,
  destLook: THREE.Vector3 | null,
  destWeight: number,
  outCam: THREE.Vector3,
  outLook: THREE.Vector3,
): void {
  boatSpline.getPointAt(rig.boatU, tmpDeckPos)
  boatSpline.getTangentAt(rig.boatU, tmpDeckTan)
  tmpDeckTan.y = 0
  if (tmpDeckTan.lengthSq() < 1e-6) tmpDeckTan.set(0, 0, -1)
  tmpDeckTan.normalize()
  const sway = frozen ? 0 : Math.sin(elapsed * DECK_SWAY_RATE) * DECK_SWAY_X
  outCam.set(tmpDeckPos.x + sway, tmpDeckPos.y + DECK_EYE_Y, tmpDeckPos.z)
  const aheadU = Math.min(1, rig.boatU + DECK_LOOK_AHEAD_U)
  boatSpline.getPointAt(aheadU, outLook)
  outLook.y = tmpDeckPos.y + DECK_LOOK_Y
  if (destLook && destWeight > 0) outLook.lerp(destLook, destWeight)
  const floor = getTerrainHeight(outCam.x, outCam.z) + 0.8
  if (outCam.y < floor) outCam.y = floor
}

// Approaching-destination look weight at a floatStop: 0 on the early sail, easing to DEST_LOOK_MAX near the
// end of the sail window (smoothstep), so the landmark is framed while still sailing.
function sailDestLookWeight(sailIdx: number, floatStop: number): number {
  const win = sailWindows[sailIdx]
  if (win.destStop < 0 || win.end <= win.start) return 0
  const span = win.end - win.start
  const t = (floatStop - win.start) / span
  if (t <= DEST_LOOK_START_FRAC) return 0
  const ramp = smooth01((t - DEST_LOOK_START_FRAC) / (DEST_LOOK_END_FRAC - DEST_LOOK_START_FRAC))
  return ramp * DEST_LOOK_MAX
}

function activeSailWindow(floatStop: number): { win: { start: number; end: number; destStop: number }; index: number } | null {
  for (let k = 0; k < sailWindows.length; k++) {
    const win = sailWindows[k]
    if (win.end <= win.start) continue
    if (floatStop > win.start && floatStop < win.end) return { win, index: k }
  }
  return null
}

export function resolveBoatTransform(elapsed: number, rig: RigState, target: THREE.Object3D, staticPose = false): void {
  const t = staticPose ? 0 : elapsed
  boatSpline.getPointAt(rig.boatU, rig.boatWorldPos)
  boatSpline.getTangentAt(rig.boatU, rig.boatTangent)
  const waveHeave = readSeaHeave(t)
  const waveRoll = Math.cos(t * BOAT_ROLL_SPEED) * BOAT_ROLL_AMP
  target.position.set(rig.boatWorldPos.x, 0.02 + waveHeave, rig.boatWorldPos.z)
  target.rotation.set(
    Math.sin(t * BOAT_PITCH_SPEED) * BOAT_PITCH_AMP,
    Math.atan2(-rig.boatTangent.x, -rig.boatTangent.z) + rig.boatYawOffset,
    waveRoll,
  )
}

export type FrameInput = {
  rawProgress: number
  dt: number
  elapsed: number
  reducedMotion: boolean
  deterministic: boolean
}

export function updateCameraRig(
  rig: RigState,
  input: FrameInput,
  camera: THREE.PerspectiveCamera,
  titles: FloatingTitleEntry[],
): void {
  const { rawProgress, dt, elapsed, reducedMotion, deterministic } = input
  const frozen = reducedMotion || deterministic
  const tables = stopTables ?? { camPos: STOPS.map((s) => new THREE.Vector3(...(s.camPos ?? DEFAULT_CAM))), lookAt: STOPS.map((s) => new THREE.Vector3(...(s.lookAt ?? DEFAULT_LOOK_AT))) }

  if (frozen) {
    rig.smoothProgress = rawProgress
  } else {
    const opening = rig.smoothProgress * LAST_STOP < OPENING_END_STOP + 1 && rawProgress * LAST_STOP < OPENING_END_STOP + 1
    const damp = opening ? OPENING_PROGRESS_DAMP : PROGRESS_DAMP
    rig.smoothProgress += (rawProgress - rig.smoothProgress) * Math.min(1, dt * damp)
  }
  const floatStop = rig.smoothProgress * LAST_STOP
  rig.floatStop = floatStop

  if (frozen) {
    rig.smoothPtrX = 0
    rig.smoothPtrY = 0
  } else {
    rig.smoothPtrX += (rig.pointerX - rig.smoothPtrX) * Math.min(1, dt * POINTER_DAMP)
    rig.smoothPtrY += (rig.pointerY - rig.smoothPtrY) * Math.min(1, dt * POINTER_DAMP)
  }

  const i0 = Math.min(LAST_STOP, Math.max(0, Math.floor(floatStop)))
  const i1 = Math.min(LAST_STOP, i0 + 1)
  const frac = floatStop - i0
  const smoothFrac = frac * frac * (3 - 2 * frac)

  rig.boatU = THREE.MathUtils.lerp(STOPS[i0].boatU, STOPS[i1].boatU, boatProgressFrac(i0, i1, smoothFrac))
  const yawOffsetTarget = THREE.MathUtils.lerp(STOPS[i0].boatYawOffset ?? 0, STOPS[i1].boatYawOffset ?? 0, smoothFrac)
  if (frozen) {
    rig.boatYawOffset = yawOffsetTarget
  } else {
    const delta = Math.atan2(Math.sin(yawOffsetTarget - rig.boatYawOffset), Math.cos(yawOffsetTarget - rig.boatYawOffset))
    rig.boatYawOffset += delta * Math.min(1, dt * BOAT_TURN_DAMP)
  }

  const waveHeave = frozen ? 0 : readSeaHeave(elapsed)
  const boat0 = isBoatStop(STOPS[i0])
  const boat1 = isBoatStop(STOPS[i1])
  const boatPresence = (boat0 ? 1 - smoothFrac : 0) + (boat1 ? smoothFrac : 0)
  rig.cellFocus = 1 - boatPresence

  rig.desiredCam.lerpVectors(tables.camPos[i0], tables.camPos[i1], smoothFrac)
  rig.desiredLook.lerpVectors(tables.lookAt[i0], tables.lookAt[i1], smoothFrac)
  if (i0 === OVERVIEW_STOP_INDEX || i1 === OVERVIEW_STOP_INDEX) {
    overviewOrbitPose(elapsed, tmpOrbitCam, tmpOrbitLook, frozen)
    const overviewWeight = i0 === OVERVIEW_STOP_INDEX ? 1 - smoothFrac : smoothFrac
    if (overviewWeight > 0) {
      rig.desiredCam.lerp(tmpOrbitCam, overviewWeight)
      rig.desiredLook.lerp(tmpOrbitLook, overviewWeight)
    }
  }
  rig.desiredCam.y += waveHeave * BOAT_WAVE_Y * boatPresence

  const sailWeight = sailDeckWeight(floatStop)
  if (sailWeight > 0) {
    const sail = activeSailWindow(floatStop)
    let destLook: THREE.Vector3 | null = null
    let destWeight = 0
    if (sail) {
      destWeight = sailDestLookWeight(sail.index, floatStop)
      if (destWeight > 0 && sail.win.destStop >= 0 && sail.win.destStop < tables.lookAt.length) {
        destLook = tables.lookAt[sail.win.destStop]
      }
    }
    deckPovPose(rig, elapsed, frozen, destLook, destWeight, tmpChaseCam, tmpChaseLook)
    rig.desiredCam.lerp(tmpChaseCam, sailWeight)
    rig.desiredLook.lerp(tmpChaseLook, sailWeight)
  }

  if (frozen) {
    rig.curCamPos.copy(rig.desiredCam)
    rig.curLookAt.copy(rig.desiredLook)
  } else if (rig.curCamPos.lengthSq() === 0) {
    rig.curCamPos.copy(rig.desiredCam)
    rig.curLookAt.copy(rig.desiredLook)
  } else {
    rig.curCamPos.lerp(rig.desiredCam, Math.min(1, dt * CAMERA_DAMP))
    rig.curLookAt.lerp(rig.desiredLook, Math.min(1, dt * CAMERA_DAMP))
  }

  camForward.subVectors(rig.curLookAt, rig.curCamPos).normalize()
  camRight.crossVectors(camForward, camUp).normalize()
  const parallaxEnabled = !frozen
  rig.cameraPos
    .copy(rig.curCamPos)
    .addScaledVector(camRight, parallaxEnabled ? rig.smoothPtrX * PARALLAX_RIGHT : 0)
    .addScaledVector(camUp, parallaxEnabled ? rig.smoothPtrY * PARALLAX_UP : 0)
  rig.cameraLook.copy(rig.curLookAt)

  if (viewControls) {
    clampViewOffset(rig.viewOffset, rig)
    applyViewControls(rig, viewControls, rig.cameraPos, rig.cameraLook)
  }

  camera.position.copy(rig.cameraPos)
  camera.lookAt(rig.cameraLook)
  camera.updateMatrixWorld()

  updateFloatingTitles(titles, rig, camera, elapsed, frozen)
  rig.boatVisible = boatPresence > 0.5
}

// User-driven 3D view controls that stick until reset: yaw/pitch orbit around the look target,
// look-target pan (world X/Y/Z) and zoom. Applied as offsets after the scroll-driven rig pose each frame.
export type ViewControls = {
  yaw: number
  pitch: number
  panX: number
  panY: number
  panZ: number
  zoom: number
}

export type ViewOffset = { x: number; y: number; z: number }

export function createViewControls(): ViewControls {
  return { yaw: 0, pitch: 0, panX: 0, panY: 0, panZ: 0, zoom: 1 }
}

export function resetViewControls(view: ViewControls): void {
  view.yaw = 0
  view.pitch = 0
  view.panX = 0
  view.panY = 0
  view.panZ = 0
  view.zoom = 1
}

export function resetRigViewState(rig: RigState, view: ViewControls): void {
  resetViewControls(view)
  rig.viewOffset.x = 0
  rig.viewOffset.y = 0
  rig.viewOffset.z = 0
}

export function rotateViewControls(view: ViewControls, dx: number, dy: number): void {
  view.yaw -= dx * VIEW_ROTATE_RATE
  view.pitch = THREE.MathUtils.clamp(view.pitch - dy * VIEW_ROTATE_RATE, VIEW_PITCH_MIN, VIEW_PITCH_MAX)
}

export function zoomViewBy(view: ViewControls, factor: number): void {
  view.zoom = THREE.MathUtils.clamp(view.zoom * factor, VIEW_ZOOM_MIN, VIEW_ZOOM_MAX)
}

export function zoomViewControls(view: ViewControls, deltaY: number): void {
  zoomViewBy(view, Math.exp(deltaY * VIEW_WHEEL_RATE))
}

export function zoomActiveView(factor: number): void {
  if (!viewControls) return
  zoomViewBy(viewControls, factor)
}

// Unit basis for the user pan: camera right and up from the current view direction.
function viewDirFromBasis(rig: RigState, view: ViewControls, outDir: THREE.Vector3): void {
  const offset = rig.viewOffset
  const lookX = rig.curLookAt.x + view.panX
  const lookY = rig.curLookAt.y + view.panY
  const lookZ = rig.curLookAt.z + view.panZ
  const dx = rig.curCamPos.x + offset.x - lookX
  const dy = rig.curCamPos.y + offset.y - lookY
  const dz = rig.curCamPos.z + offset.z - lookZ
  const dist = Math.max(0.5, Math.hypot(dx, dy, dz))
  const baseYaw = Math.atan2(dx, dz)
  const basePitch = Math.asin(THREE.MathUtils.clamp(dy / dist, -1, 1))
  const yaw = baseYaw + view.yaw
  const pitch = THREE.MathUtils.clamp(basePitch + view.pitch, VIEW_PITCH_MIN, VIEW_PITCH_MAX)
  const cosP = Math.cos(pitch)
  outDir.set(Math.sin(yaw) * cosP, Math.sin(pitch), Math.cos(yaw) * cosP)
}

export function panViewControls(view: ViewControls, right: THREE.Vector3, up: THREE.Vector3, amountRight: number, amountUp: number): void {
  view.panX += right.x * amountRight + up.x * amountUp
  view.panY += right.y * amountRight + up.y * amountUp
  view.panZ += right.z * amountRight + up.z * amountUp
}

function camPlaneBasis(rig: RigState, view: ViewControls, outRight: THREE.Vector3, outUp: THREE.Vector3): void {
  viewDirFromBasis(rig, view, tmpPanDir)
  const flat = Math.hypot(tmpPanDir.x, tmpPanDir.z)
  const dirX = flat > 1e-4 ? tmpPanDir.x / flat : 0
  const dirZ = flat > 1e-4 ? tmpPanDir.z / flat : -1
  outRight.set(-dirZ, 0, dirX)
  outUp.crossVectors(outRight, tmpPanDir).normalize()
  if (outUp.lengthSq() < 1e-6) outUp.set(0, 1, 0)
}

export function panViewByPixels(rig: RigState, view: ViewControls, dx: number, dy: number): void {
  camPlaneBasis(rig, view, tmpPanRight, tmpPanUp)
  const amountRight = -dx * VIEW_PAN_RATE
  const amountUp = dy * VIEW_PAN_RATE
  panViewControls(view, tmpPanRight, tmpPanUp, amountRight, amountUp)
  const off = rig.viewOffset
  off.x += tmpPanRight.x * amountRight + tmpPanUp.x * amountUp
  off.y += tmpPanRight.y * amountRight + tmpPanUp.y * amountUp
  off.z += tmpPanRight.z * amountRight + tmpPanUp.z * amountUp
}

export function clampViewOffset(offset: ViewOffset, rig: RigState): void {
  const flat = Math.hypot(offset.x, offset.z)
  if (flat > VIEW_OFFSET_MAX_FLAT) {
    offset.x = (offset.x / flat) * VIEW_OFFSET_MAX_FLAT
    offset.z = (offset.z / flat) * VIEW_OFFSET_MAX_FLAT
  }
  const ceiling = rig.curCamPos.y + VIEW_OFFSET_MAX_UP - rig.curLookAt.y
  const floor = rig.curCamPos.y - VIEW_OFFSET_MAX_DOWN - rig.curLookAt.y
  if (offset.y > ceiling) offset.y = ceiling
  if (offset.y < floor) offset.y = floor
}

export function applyViewControls(rig: RigState, view: ViewControls, outCam: THREE.Vector3, outLook: THREE.Vector3): void {
  const offset = rig.viewOffset
  const lookX = rig.curLookAt.x + view.panX
  const lookY = rig.curLookAt.y + view.panY
  const lookZ = rig.curLookAt.z + view.panZ
  const dx = rig.curCamPos.x + offset.x - lookX
  const dy = rig.curCamPos.y + offset.y - lookY
  const dz = rig.curCamPos.z + offset.z - lookZ
  const dist = Math.max(0.5, Math.hypot(dx, dy, dz))
  const baseYaw = Math.atan2(dx, dz)
  const basePitch = Math.asin(THREE.MathUtils.clamp(dy / dist, -1, 1))
  const yaw = baseYaw + view.yaw
  const pitch = THREE.MathUtils.clamp(basePitch + view.pitch, VIEW_PITCH_MIN, VIEW_PITCH_MAX)
  const cosP = Math.cos(pitch)
  tmpPanDir.set(Math.sin(yaw) * cosP, Math.sin(pitch), Math.cos(yaw) * cosP)
  tmpPanLook.set(lookX, lookY, lookZ)
  outCam.copy(tmpPanLook).addScaledVector(tmpPanDir, dist * view.zoom)
  const camFloor = getTerrainHeight(outCam.x, outCam.z) + VIEW_CAM_FLOOR
  if (outCam.y < camFloor) outCam.y = camFloor
  outLook.copy(tmpPanLook)
}

export function updateFloatingTitles(
  entries: FloatingTitleEntry[],
  rig: RigState,
  camera: THREE.Camera,
  elapsed: number,
  staticPose = false,
): void {
  const t = staticPose ? 0 : elapsed
  const floatStop = rig.floatStop
  let activeIdx = -1
  let activeVisible = false
  let activeOpacity = 0
  let activeScale = 1
  let activeDistance = 0
  camera.updateMatrixWorld()
  camera.getWorldDirection(tmpTitleCamDir)
  tmpTitleCamUp.set(0, 1, 0).applyQuaternion(camera.quaternion)
  const fovDeg = camera instanceof THREE.PerspectiveCamera ? camera.fov : CAMERA_FOV_DEG
  const aspect = camera instanceof THREE.PerspectiveCamera && camera.aspect > 0 ? camera.aspect : CAMERA_ASPECT
  const visibleHeight = 2 * TITLE_SCREEN_DISTANCE * Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2)
  const visibleWidth = visibleHeight * aspect
  const maxWidth = TITLE_VIEW_FILL * visibleWidth
  const maxHeight = TITLE_VIEW_FILL * visibleHeight
  for (let idx = 0; idx < entries.length; idx++) {
    const entry = entries[idx]
    const grp = entry.grp
    const lmIdx = entry.landmarkIndex
    const sailIdx = STOPS.findIndex((s) => s.type === "sail" && s.landmarkIndex === lmIdx)
    const local = sailIdx >= 0 ? floatStop - sailIdx : -100
    if (local < TITLE_ARRIVE_IN || local >= TITLE_FLY_OUT_END) {
      grp.visible = false
      continue
    }
    grp.visible = true
    let scale = 1
    let opacity = 1
    let bob = 0
    if (!staticPose) {
      if (local < TITLE_ARRIVE_END) {
        const arriveT = smooth01((local - TITLE_ARRIVE_IN) / (TITLE_ARRIVE_END - TITLE_ARRIVE_IN))
        scale = THREE.MathUtils.lerp(TITLE_ARRIVE_SCALE, 1, arriveT)
        opacity = arriveT
        bob = Math.sin(t * TITLE_BOB_SPEED + idx) * TITLE_BOB_AMP
      } else if (local >= TITLE_HOLD_END) {
        const flyT = THREE.MathUtils.clamp((local - TITLE_HOLD_END) / (TITLE_FLY_OUT_END - TITLE_HOLD_END), 0, 1)
        const eased = smooth01(flyT)
        scale = THREE.MathUtils.lerp(1, TITLE_FLY_OUT_SCALE, eased)
        opacity = 1 - eased
      }
    }
    const metrics = getTitleMetrics(grp)
    const fitScale = metrics
      ? Math.min(maxWidth / metrics.planeW, maxHeight / metrics.planeH) / metrics.baseScale
      : 1
    tmpTitlePos.copy(camera.position).addScaledVector(tmpTitleCamDir, TITLE_SCREEN_DISTANCE)
    if (bob !== 0) tmpTitlePos.addScaledVector(tmpTitleCamUp, bob)
    grp.position.copy(tmpTitlePos)
    if (isTitleGroup(grp)) grp.quaternion.copy(camera.quaternion)
    setTitleScale(grp, scale * fitScale)
    setTitleOpacity(grp, opacity)
    if (opacity > activeOpacity) {
      activeIdx = lmIdx
      activeVisible = true
      activeOpacity = opacity
      activeScale = scale
      activeDistance = camera.position.distanceTo(tmpTitlePos)
    }
  }
  rig.title = {
    visible: activeVisible,
    landmarkIndex: activeIdx,
    opacity: activeOpacity,
    scale: activeScale,
    distanceAhead: activeDistance,
  }
}
