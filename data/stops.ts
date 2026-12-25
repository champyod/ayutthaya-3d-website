// 156 stops: overview (drone orbit first) -> landing, gangplank, aboard (dock boarding) -> riverstart -> per landmark (sail, arrival,
// zoomfit; details focus, card, image) -> dock, disembark, ending, elevated finale.
import type { Stop } from '../lib/types'
import { DETAILS } from './details'
import {
  FINALE_BOAT_U,
  FINALE_BOAT_YAW_OFFSET,
  FINALE_DISEMBARK_CAM,
  FINALE_DOCK_CAM,
  FINALE_ELEVATED_CAM,
  FINALE_ENDING_CAM,
  LANDMARK_ARRIVAL_BOAT_U,
  LANDMARK_ARRIVAL_CAMS,
  LANDMARK_ARRIVAL_TURNS,
  LANDMARK_ZOOM_TURNS,
  OPENING_ABOARD_CAM,
  OPENING_ABOARD_YAW_OFFSET,
  OPENING_BOAT_U_CAST,
  OPENING_BOAT_U_MOOR,
  OPENING_GANGPLANK_CAM,
  OPENING_LANDING_CAM,
  OVERVIEW_BOAT_U,
  RIVERSTART_BOAT_U,
} from './journeyLayout'

const SAIL_WHISPERS: Array<string | null> = [
  null,
  'เรือเบนหัวทวนน้ำค่อยคล้อยไป เลียบฝั่งสายธารไหลสู่ย่านค้า\nแดนวิลันดาตั้งบ้านเรือนมา ผู้คนนานามาค้าที่ท่า',
  'แสงสายทองจับยอดวัดงามตา เรือค่อยพาเข้าคุ้งน้ำไหลช้า\nวัดพนัญเชิงเด่นเป็นสง่า พระโตใหญ่ศรัทธากันมานาน',
  'สามแยกบางกะจะชลไหลมา เจ้าพระยาขุ่นข้นพัดลงท่า\nน้ำป่าสักเขียวเข้มไหลผ่านตา ป้อมเพชรตั้งอยู่หน้าดูสง่า',
  'คล้อยบ่ายเรือน้อยลอยไปตามทาง ค่อยเลียบข้างลำน้ำไปทางใต้\nย่านโปรตุเกสตั้งถิ่นฐานไว้ ย่านสำเภาล่มได้เล่าขานไป',
  'ตะวันคล้อยต่ำลงตรงหน้าฟ้า เรือค่อยพาเข้าฝั่งบ้านป้อมมา\nวัดไชยวัฒนาเด่นตา ยอดปรางค์ทอแสงฟ้าแดงอร่าม',
]

const SAIL_CAMERAS: Array<{ camPos: [number, number, number]; lookAt: [number, number, number] } | null> = [
  null,
  { camPos: [122, 4, 121], lookAt: [128, 4.8, 88] },
  { camPos: [104, 4, 56], lookAt: [98, 7.5, 22] },
  { camPos: [72, 4.2, 11], lookAt: [52, 5.5, -12] },
  { camPos: [-12, 4, 18], lookAt: [-68, 5.8, 38] },
  { camPos: [-156, 4.1, -12], lookAt: [-186, 11, -68] },
]

const LANDMARK_BOAT_START: number[] = [0.085, 0.215, 0.345, 0.485, 0.68, 0.885]
// L5 detail span ends at the finale dock berth (0.900) so the boat never moves backwards into the pier.
const LANDMARK_BOAT_END: number[] = [0.1075, 0.2375, 0.3725, 0.515, 0.7225, 0.9]
const SAIL_BOAT_U: number[] = [0.165, 0.3, 0.405, 0.61, 0.82]

const OVERVIEW_CAM = { camPos: [142, 4.3, 212] as [number, number, number], lookAt: [146, 5.2, 162] as [number, number, number] }
const RIVERSTART_CAM = { camPos: [139, 4.1, 190] as [number, number, number], lookAt: [148, 5.0, 154] as [number, number, number] }
// Ship-focus 3/4 views from the open channel south-west of each moored ship; the place (pier/settlement)
// sits beyond the ship at right, the ship stays whole (<=60% height, <=70% width), >=12 m above terrain.
// L0 frames the large go-shuinsen at 46-47 m. L1 frames the smaller model-2 jacht from the open channel at
// ~23 m: the yacht fills ~56% of frame height (29% width), the T-head jetty/crane and Wilanda house stay in frame.
const SHIP_FOCUS_CAMERAS: Record<number, { camPos: [number, number, number]; lookAt: [number, number, number] }> = {
  0: { camPos: [132.71, 6.65, 146.64], lookAt: [146.67, 3.29, 152.16] },
  1: { camPos: [114.3, 11.5, 104.8], lookAt: [126.4, 3.9, 86.4] },
}

// L0 Japanese Village explicit cameras: wide river-side arrival/overview, then one close framing per detail
// (0 ship, 1 settlement, 2 old stele, 3 ship aftermath, 4 stele monument, 5 statue/furin/koinobori, 6 hall cutaway,
// 7 annex cutaway, 8 torii/shrine/chozuya, 9 red bridge/azumaya/pier). Checked for sightlines/occlusion.
const L0_LANDMARK = 0
const L0_ZOOMFIT_CAM: FixedCamera = { camPos: [141.23, 10.77, 148.38], lookAt: [160.86, 2.79, 150.45] }
const L0_DETAIL_CAMS: FixedCamera[] = [
  { camPos: [132.71, 6.65, 146.64], lookAt: [146.67, 3.29, 152.16] },
  { camPos: [138.78, 13.52, 146.46], lookAt: [160.86, 2.79, 150.45] },
  { camPos: [167.98, 5.05, 145.16], lookAt: [164.56, 2.79, 147.57] },
  { camPos: [132.03, 6.92, 145.62], lookAt: [147.76, 3.51, 152.03] },
  { camPos: [167.68, 4.61, 145.42], lookAt: [164.51, 2.85, 147.63] },
  { camPos: [157.4, 6.1, 146.99], lookAt: [161.0, 3.29, 151.54] },
  { camPos: [148.42, 5.38, 157.49], lookAt: [156.65, 3.29, 158.71] },
  { camPos: [162.84, 6.48, 150.76], lookAt: [161.74, 3.29, 141.59] },
  { camPos: [157.8, 4.72, 147.05], lookAt: [153.67, 2.85, 144.11] },
  { camPos: [147.09, 5.0, 141.86], lookAt: [152.96, 2.52, 151.51] },
]
function shipFocusCamera(landmarkIndex: number, parts: string[]): { camPos: [number, number, number]; lookAt: [number, number, number] } | null {
  if (!parts.includes('ship') && !parts.includes('vocship')) return null
  return SHIP_FOCUS_CAMERAS[landmarkIndex] ?? null
}

// L3 Pom Phet: explicit river-side cameras (south / south-south-west of the fort), clear of Wat Phanan Choeng
// (vihara box x 102..126, z 9..36) and of the moored junks. Arrival/zoomfit frame fort + landing + junks;
// detail cameras frame each part tightly (distances ~40-56). Focus/card/image share one pose per detail.
const L3_LANDMARK = 3
type FixedCamera = { camPos: [number, number, number]; lookAt: [number, number, number] }
const L3_ZOOMFIT_CAM: FixedCamera = { camPos: [70.0, 21.0, 24.0], lookAt: [37.0, 6.5, -7.0] }
const L3_DETAIL_CAMS: FixedCamera[] = [
  { camPos: [58.0, 18.0, 26.0], lookAt: [44.0, 6.3, -15.0] },
  { camPos: [64.0, 11.5, 23.0], lookAt: [46.5, 5.4, -12.0] },
  { camPos: [10.0, 18.0, 42.0], lookAt: [30.0, 8.0, 6.0] },
  { camPos: [57.0, 17.5, 25.0], lookAt: [45.0, 6.0, -13.0] },
]

function boatUFor(landmarkIndex: number, detailIndex: number, phaseOffset: number): number {
  const start = LANDMARK_BOAT_START[landmarkIndex]
  const span = LANDMARK_BOAT_END[landmarkIndex] - start
  const perDetail = span / DETAILS[landmarkIndex].length
  return Number((start + perDetail * (detailIndex + phaseOffset)).toFixed(4))
}

function buildLandmarkStops(landmarkIndex: number): Stop[] {
  const stops: Stop[] = []
  const sail: Stop = {
    type: 'sail',
    landmarkIndex,
    boatU: SAIL_BOAT_U[landmarkIndex - 1] ?? boatUFor(landmarkIndex, 0, 0),
    ...(SAIL_CAMERAS[landmarkIndex] ?? {}),
    ...(SAIL_WHISPERS[landmarkIndex] ? { whisper: SAIL_WHISPERS[landmarkIndex] as string } : {}),
  }
  stops.push(sail)
  const startU = LANDMARK_BOAT_START[landmarkIndex]
  const arrivalU = LANDMARK_ARRIVAL_BOAT_U[landmarkIndex] ?? startU
  stops.push({
    type: 'arrival',
    landmarkIndex,
    boatU: arrivalU,
    boatYawOffset: LANDMARK_ARRIVAL_TURNS[landmarkIndex] ?? 0,
    ...(LANDMARK_ARRIVAL_CAMS[landmarkIndex] ?? {}),
  })
  stops.push({
    type: 'zoomfit',
    landmarkIndex,
    boatU: arrivalU,
    boatYawOffset: LANDMARK_ZOOM_TURNS[landmarkIndex] ?? 0,
    ...(landmarkIndex === L3_LANDMARK ? L3_ZOOMFIT_CAM : landmarkIndex === L0_LANDMARK ? L0_ZOOMFIT_CAM : {}),
  })

  DETAILS[landmarkIndex].forEach((detail, detailIndex) => {
    const shipCam = shipFocusCamera(landmarkIndex, detail.parts)
    const cam = landmarkIndex === L0_LANDMARK
      ? L0_DETAIL_CAMS[detailIndex]
      : shipCam ?? (landmarkIndex === L3_LANDMARK ? L3_DETAIL_CAMS[detailIndex] : undefined)
    stops.push({ type: 'focus', landmarkIndex, detailIndex, boatU: boatUFor(landmarkIndex, detailIndex, 0), ...(cam ?? {}) })
    stops.push({ type: 'card', landmarkIndex, detailIndex, boatU: boatUFor(landmarkIndex, detailIndex, 0.3), ...(cam ?? {}) })
    stops.push({ type: 'image', landmarkIndex, detailIndex, boatU: boatUFor(landmarkIndex, detailIndex, 0.6), ...(cam ?? {}) })
  })
  return stops
}

function buildStops(): Stop[] {
  const stops: Stop[] = [
    { type: 'overview', boatU: OVERVIEW_BOAT_U, ...OVERVIEW_CAM },
    { type: 'landing', boatU: OPENING_BOAT_U_MOOR, ...OPENING_LANDING_CAM },
    { type: 'gangplank', boatU: OPENING_BOAT_U_MOOR, ...OPENING_GANGPLANK_CAM },
    {
      type: 'aboard',
      boatU: OPENING_BOAT_U_CAST,
      boatYawOffset: OPENING_ABOARD_YAW_OFFSET,
      ...OPENING_ABOARD_CAM,
    },
    { type: 'riverstart', boatU: RIVERSTART_BOAT_U, ...RIVERSTART_CAM },
  ]
  for (let landmarkIndex = 0; landmarkIndex < DETAILS.length; landmarkIndex++) {
    stops.push(...buildLandmarkStops(landmarkIndex))
  }
  stops.push({ type: 'dock', boatU: FINALE_BOAT_U, boatYawOffset: FINALE_BOAT_YAW_OFFSET, ...FINALE_DOCK_CAM })
  stops.push({ type: 'disembark', boatU: FINALE_BOAT_U, boatYawOffset: FINALE_BOAT_YAW_OFFSET, ...FINALE_DISEMBARK_CAM })
  stops.push({ type: 'ending', boatU: FINALE_BOAT_U, boatYawOffset: FINALE_BOAT_YAW_OFFSET, ...FINALE_ENDING_CAM })
  stops.push({ type: 'finale', boatU: FINALE_BOAT_U, boatYawOffset: FINALE_BOAT_YAW_OFFSET, ...FINALE_ELEVATED_CAM })
  return stops
}

export const STOPS: Stop[] = buildStops()
