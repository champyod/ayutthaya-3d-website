// L1 Baan Hollanda — model-2.html port (approved 2026-12-19).
// Coordinates are root-local inside buildBaanHollanda (root at 132, getTerrainHeight(136,86), 86, rotY 0.22).
// Model-2 metres are scaled by 0.55 into live diorama units. Model ground top y=1.60 maps to local GROUND_TOP=0.49
// on a smooth terrain-shaped mound apron built in groundDetail.ts (no pad box or skirt); the sunken excavation
// trench floor sits above live terrain and the bank-edge revetment follows the natural bank line below water.
// The armed VOC jacht is placed with its model waterline (y=0) on the live water plane (root-local -root.position.y).
// The Wilanda house roof shell + north gable wall section are split into tagged groups (detailHideOn "1-8") so
// the wilanda-interior detail reveals the two-storey interior (the live derived inspect camera approaches from
// the inland north-east side) without any model-2 UI/controls/cutaway buttons.
// No standalone model-2 UI, orbit controls, pins, inspector, sun slider, sky, water, lights or 400x ground plane.
// No Han or kana characters. Thai and English text only.
import * as THREE from "three"
import { hash2, fbm } from "./noise"
import { mergeSubtreeByMaterial } from "./merge"
import { getTerrainHeight } from "./riverSDF"
import { addBanyanCanopy, type LandmarkMaterials } from "./landmarks"

type PartsMap = Record<string, THREE.Object3D[]>

export const L1_MODEL2 = {
  scale: 0.55,
  root: { x: 132, z: 86, rotY: 0.22 },
  groundTop: 0.49,
  offsetX: 2.7 - 0.55 * 0.35,
  offsetZ: 0,
  siteY: 0.49 - 0.55 * 1.6,
  bankAngle: Math.atan(0.087),
  waterLocalY: -getTerrainHeight(136, 86),
  pad: { x0: 0.2, x1: 20.0, z0: -15.4, z1: 15.6 },
  shipModel: { x: -14.8, z: -0.8, rotY: Math.PI / 2 },
  cutawayDetailKey: "1-8",
  partIds: ["museum", "warehouse", "vocship", "pierRail", "vocStele", "excavation", "houseInterior", "jachtRig"],
  detailKeys: [
    "waterfront-rail-crane",
    "voc-stele",
    "voc-excavation",
    "wilanda-exterior",
    "wilanda-interior",
    "voc-jacht-ship",
  ],
} as const

const S = L1_MODEL2.scale
const GROUND_TOP = L1_MODEL2.groundTop
const SITE_Y = L1_MODEL2.siteY
const OFFSET_X = L1_MODEL2.offsetX
const OFFSET_Z = L1_MODEL2.offsetZ
const ROOT_Y = getTerrainHeight(136, 86)
const WATER_LOCAL_Y = -ROOT_Y
const COS_R = Math.cos(0.22)
const SIN_R = Math.sin(0.22)

function toLocalX(mx: number): number { return OFFSET_X + S * mx }
function toLocalZ(mz: number): number { return OFFSET_Z + S * mz }
function toLocalY(my: number): number { return SITE_Y + S * my }
function localToSiteModelY(ly: number): number { return (ly - SITE_Y) / S }

function l1GroundY(lx: number, lz: number): number {
  const wx = 132 + lx * COS_R + lz * SIN_R
  const wz = 86 - lx * SIN_R + lz * COS_R
  return getTerrainHeight(wx, wz) - ROOT_Y
}

function localTerrainMin(x0: number, x1: number, z0: number, z1: number, step = 1.4): number {
  let m = Infinity
  for (let x = x0; x <= x1 + 1e-6; x += step) {
    for (let z = z0; z <= z1 + 1e-6; z += step) m = Math.min(m, l1GroundY(Math.min(x, x1), Math.min(z, z1)))
  }
  return m
}

function addPart(parts: PartsMap, id: string, ...objects: THREE.Object3D[]): void {
  const list = parts[id] ?? []
  for (const obj of objects) list.push(obj)
  parts[id] = list
}

function require2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("2D canvas context unavailable")
  return ctx
}

// --- Procedural PBR / epigraphy textures ported from model-2 (Thai and English only) ---

function createSingleBrickGrainMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const SZ = 256
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  diffC.width = bumpC.width = SZ
  diffC.height = bumpC.height = SZ
  const dCtx = require2d(diffC)
  const bCtx = require2d(bumpC)
  dCtx.fillStyle = "#bb6647"
  dCtx.fillRect(0, 0, SZ, SZ)
  bCtx.fillStyle = "#909090"
  bCtx.fillRect(0, 0, SZ, SZ)
  for (let i = 0; i < 1800; i++) {
    const x = hash2(i, 1.3) * SZ
    const y = hash2(i, 7.9) * SZ
    const w = 2 + hash2(i, 3.4) * 7
    const h = 1 + hash2(i, 5.1) * 2.5
    const dark = hash2(i, 9.2) > 0.45
    dCtx.fillStyle = dark ? "rgba(68, 30, 18, 0.24)" : "rgba(222, 140, 100, 0.22)"
    dCtx.fillRect(x, y, w, h)
    bCtx.fillStyle = dark ? "rgba(35, 35, 35, 0.42)" : "rgba(215, 215, 215, 0.30)"
    bCtx.fillRect(x, y, w, h)
  }
  const map = new THREE.CanvasTexture(diffC)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const bumpMap = new THREE.CanvasTexture(bumpC)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.anisotropy = 8
  return { map, bumpMap }
}

function createHerringboneBrickMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const SZ = 512
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  diffC.width = bumpC.width = SZ
  diffC.height = bumpC.height = SZ
  const dCtx = require2d(diffC)
  const bCtx = require2d(bumpC)
  dCtx.fillStyle = "#6f5f50"
  dCtx.fillRect(0, 0, SZ, SZ)
  bCtx.fillStyle = "#242424"
  bCtx.fillRect(0, 0, SZ, SZ)
  const unit = 32
  for (let gy = -2; gy < SZ / unit + 2; gy++) {
    for (let gx = -2; gx < SZ / unit + 2; gx++) {
      const horiz = (gx + gy) % 2 === 0
      const x = gx * unit
      const y = gy * unit
      const w = horiz ? unit * 2 - 4 : unit - 4
      const h = horiz ? unit - 4 : unit * 2 - 4
      const seed = hash2(gx * 7.1, gy * 13.3)
      const r = (158 + (seed - 0.5) * 42) | 0
      const g = (82 + (seed - 0.5) * 26) | 0
      const b = (56 + (seed - 0.5) * 20) | 0
      dCtx.fillStyle = "rgb(" + r + "," + g + "," + b + ")"
      dCtx.fillRect(x + 2, y + 2, w, h)
      const bv = (175 + seed * 60) | 0
      bCtx.fillStyle = "rgb(" + bv + "," + bv + "," + bv + ")"
      bCtx.fillRect(x + 2, y + 2, w, h)
    }
  }
  const map = new THREE.CanvasTexture(diffC)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(6, 6)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const bumpMap = new THREE.CanvasTexture(bumpC)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.repeat.set(6, 6)
  bumpMap.anisotropy = 8
  return { map, bumpMap }
}

function createLateriteGrainMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const SZ = 256
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  diffC.width = bumpC.width = SZ
  diffC.height = bumpC.height = SZ
  const dCtx = require2d(diffC)
  const bCtx = require2d(bumpC)
  dCtx.fillStyle = "#7d3f2b"
  dCtx.fillRect(0, 0, SZ, SZ)
  bCtx.fillStyle = "#b4b4b4"
  bCtx.fillRect(0, 0, SZ, SZ)
  for (let i = 0; i < 1900; i++) {
    const x = hash2(i, 2.1) * SZ
    const y = hash2(i, 6.7) * SZ
    const r = 1.2 + hash2(i, 4.8) * 4.4
    const cavity = i % 2 === 0
    dCtx.fillStyle = cavity ? "rgba(34, 15, 10, 0.62)" : "rgba(158, 84, 52, 0.36)"
    dCtx.beginPath()
    dCtx.arc(x, y, r, 0, Math.PI * 2)
    dCtx.fill()
    bCtx.fillStyle = cavity ? "rgba(18, 18, 18, 0.78)" : "rgba(235, 235, 235, 0.35)"
    bCtx.beginPath()
    bCtx.arc(x, y, r, 0, Math.PI * 2)
    bCtx.fill()
  }
  const map = new THREE.CanvasTexture(diffC)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const bumpMap = new THREE.CanvasTexture(bumpC)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.anisotropy = 8
  return { map, bumpMap }
}

function createWoodMaps(baseHex: string, plankLines: boolean): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const SZ = 512
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  diffC.width = bumpC.width = SZ
  diffC.height = bumpC.height = SZ
  const dCtx = require2d(diffC)
  const bCtx = require2d(bumpC)
  dCtx.fillStyle = baseHex
  dCtx.fillRect(0, 0, SZ, SZ)
  bCtx.fillStyle = "#888888"
  bCtx.fillRect(0, 0, SZ, SZ)
  for (let y = 0; y < SZ; y += 2) {
    const n = fbm(y * 0.07, 2.3, 4)
    dCtx.fillStyle = n > 0.5 ? "rgba(255, 220, 180, 0.07)" : "rgba(22, 12, 6, 0.14)"
    dCtx.fillRect(0, y, SZ, 2)
    const bv = Math.floor(110 + n * 55)
    bCtx.fillStyle = "rgb(" + bv + "," + bv + "," + bv + ")"
    bCtx.fillRect(0, y, SZ, 2)
  }
  if (plankLines) {
    dCtx.strokeStyle = "rgba(18, 10, 5, 0.65)"
    dCtx.lineWidth = 2.5
    bCtx.strokeStyle = "#1e1e1e"
    bCtx.lineWidth = 3.5
    for (let y = 0; y < SZ; y += 64) {
      dCtx.beginPath()
      dCtx.moveTo(0, y)
      dCtx.lineTo(SZ, y)
      dCtx.stroke()
      bCtx.beginPath()
      bCtx.moveTo(0, y)
      bCtx.lineTo(SZ, y)
      bCtx.stroke()
    }
  }
  const map = new THREE.CanvasTexture(diffC)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const bumpMap = new THREE.CanvasTexture(bumpC)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.anisotropy = 8
  return { map, bumpMap }
}

function createVOCSteleEpigraphyMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const W = 1024
  const H = 1792
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  const roughC = document.createElement("canvas")
  diffC.width = bumpC.width = roughC.width = W
  diffC.height = bumpC.height = roughC.height = H
  const dCtx = require2d(diffC)
  const bCtx = require2d(bumpC)
  const rCtx = require2d(roughC)

  dCtx.fillStyle = "#3c4043"
  dCtx.fillRect(0, 0, W, H)
  bCtx.fillStyle = "#dadada"
  bCtx.fillRect(0, 0, W, H)
  rCtx.fillStyle = "#565656"
  rCtx.fillRect(0, 0, W, H)

  for (let i = 0; i < 6500; i++) {
    const x = hash2(i, 2.3) * W
    const y = hash2(i, 5.1) * H
    const sz = 1 + hash2(i, 7.8) * 3.4
    const lite = hash2(i, 3.9) > 0.52
    dCtx.fillStyle = lite ? "rgba(182, 188, 194, 0.15)" : "rgba(16, 18, 20, 0.25)"
    dCtx.fillRect(x, y, sz, sz)
    bCtx.fillStyle = lite ? "rgba(238, 238, 238, 0.18)" : "rgba(170, 170, 170, 0.20)"
    bCtx.fillRect(x, y, sz, sz)
  }

  const drawGrooveRect = (x: number, y: number, w: number, h: number, lw: number): void => {
    dCtx.strokeStyle = "#d8b674"
    dCtx.lineWidth = lw
    dCtx.strokeRect(x, y, w, h)
    bCtx.strokeStyle = "#121212"
    bCtx.lineWidth = lw + 7
    bCtx.strokeRect(x, y, w, h)
    rCtx.strokeStyle = "#dddddd"
    rCtx.lineWidth = lw + 4
    rCtx.strokeRect(x, y, w, h)
  }

  drawGrooveRect(54, 58, W - 108, H - 116, 8)
  drawGrooveRect(76, 80, W - 152, H - 160, 3)

  const cx = W * 0.5
  const medY = 355

  for (const [rad, lw] of [[192, 9], [172, 4]]) {
    dCtx.strokeStyle = "#dfc082"
    dCtx.lineWidth = lw
    dCtx.beginPath()
    dCtx.arc(cx, medY, rad, 0, Math.PI * 2)
    dCtx.stroke()
    bCtx.strokeStyle = "#0e0e0e"
    bCtx.lineWidth = lw + 8
    bCtx.beginPath()
    bCtx.arc(cx, medY, rad, 0, Math.PI * 2)
    bCtx.stroke()
    rCtx.strokeStyle = "#e0e0e0"
    rCtx.lineWidth = lw + 5
    rCtx.beginPath()
    rCtx.arc(cx, medY, rad, 0, Math.PI * 2)
    rCtx.stroke()
  }

  const chiselText = (text: string, x: number, y: number, fontStr: string, fillCol = "#ecd095"): void => {
    dCtx.font = bCtx.font = rCtx.font = fontStr
    dCtx.textAlign = bCtx.textAlign = rCtx.textAlign = "center"
    dCtx.textBaseline = bCtx.textBaseline = rCtx.textBaseline = "middle"
    bCtx.strokeStyle = "#565656"
    bCtx.lineWidth = 14
    bCtx.strokeText(text, x, y)
    bCtx.fillStyle = "#080808"
    bCtx.fillText(text, x, y)
    dCtx.fillStyle = "rgba(10, 10, 10, 0.76)"
    dCtx.fillText(text, x - 3, y - 3)
    dCtx.fillStyle = fillCol
    dCtx.fillText(text, x, y)
    rCtx.fillStyle = "#e0e0e0"
    rCtx.fillText(text, x, y)
  }

  // Intertwined VOC Monogram + ANNO 1634 inside the stone medallion.
  chiselText("V", cx, medY - 12, "700 225px 'Cinzel', Georgia, serif", "#f3d89c")
  chiselText("O", cx - 104, medY - 4, "700 132px 'Cinzel', Georgia, serif", "#e6c580")
  chiselText("C", cx + 106, medY - 4, "700 132px 'Cinzel', Georgia, serif", "#e6c580")
  chiselText("A N N O   1 6 3 4", cx, medY + 128, "700 27px 'Cinzel', Georgia, serif", "#dfc082")

  // Chiseled Dutch, Thai and historical dedication lines.
  chiselText("BAAN HOLLANDA, FACTORIJ SIAM", cx, 635, "700 40px 'Cinzel', Georgia, serif", "#f0d79e")
  dCtx.fillStyle = "#cba768"
  dCtx.fillRect(140, 692, W - 280, 5)
  bCtx.fillStyle = "#101010"
  bCtx.fillRect(138, 689, W - 276, 11)

  chiselText("บ้านฮอลันดา กรุงศรีอยุธยา", cx, 780, "700 60px 'Noto Serif Thai', 'Thonburi', serif", "#f4dcab")
  chiselText("สถานีการค้าบริษัทอินเดียตะวันออกของฮอลันดา (VOC)", cx, 875, "500 34px 'Sarabun', sans-serif", "#e6dfd0")
  chiselText("สมเด็จพระเจ้าปราสาททองพระราชทานที่ดิน พ.ศ. ๒๑๗๗", cx, 945, "500 33px 'Sarabun', sans-serif", "#e6dfd0")
  chiselText("คลังสินค้าหนังกวาง ไม้ฝาง ดีบุก เครื่องเทศ และเงินเหรียญ", cx, 1015, "400 31px 'Sarabun', sans-serif", "#d7cdbb")

  dCtx.fillStyle = "#cba768"
  dCtx.fillRect(190, 1095, W - 380, 4)
  bCtx.fillStyle = "#101010"
  bCtx.fillRect(188, 1092, W - 376, 10)

  chiselText("VEREENIGDE OOSTINDISCHE COMPAGNIE", cx, 1178, "700 31px 'Cinzel', Georgia, serif", "#dfc082")
  chiselText("DE HOLLANDSCHE LOGIE TE JUDEA, OOSTZIJDE DER RIVIER", cx, 1240, "600 23px 'Sarabun', sans-serif", "#c9b796")
  chiselText("JOOST SCHOUTEN & JEREMIAS VAN VLIET, OPPERHOOFDEN", cx, 1298, "500 22px 'Sarabun', sans-serif", "#bdb097")
  chiselText("EXCAVATED BRICK WAREHOUSE FOUNDATIONS, 12.5 x 45 M", cx, 1405, "600 24px 'Sarabun', sans-serif", "#d4b475")
  chiselText("PHRA NAKHON SI AYUTTHAYA, CHAO PHRAYA EAST BANK", cx, 1462, "500 22px 'Sarabun', sans-serif", "#b8a88c")

  const setup = (c: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(c)
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  return {
    map: setup(diffC, true),
    bumpMap: setup(bumpC, false),
    roughnessMap: setup(roughC, false),
  }
}

function createTrenchPlaqueMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const W = 1024
  const H = 640
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  diffC.width = bumpC.width = W
  diffC.height = bumpC.height = H
  const dCtx = require2d(diffC)
  const bCtx = require2d(bumpC)
  dCtx.fillStyle = "#2b241d"
  dCtx.fillRect(0, 0, W, H)
  bCtx.fillStyle = "#7c7c7c"
  bCtx.fillRect(0, 0, W, H)
  dCtx.strokeStyle = "#d9b066"
  dCtx.lineWidth = 8
  dCtx.strokeRect(26, 26, W - 52, H - 52)
  bCtx.strokeStyle = "#f5f5f5"
  bCtx.lineWidth = 10
  bCtx.strokeRect(26, 26, W - 52, H - 52)
  dCtx.strokeStyle = "#ecd096"
  dCtx.lineWidth = 4
  bCtx.strokeStyle = "#ffffff"
  bCtx.lineWidth = 5
  for (const [rx, ry, rw, rh] of [[72, 155, 250, 340], [72, 155, 125, 170], [197, 325, 125, 170], [72, 265, 250, 60]]) {
    dCtx.strokeRect(rx, ry, rw, rh)
    bCtx.strokeRect(rx, ry, rw, rh)
  }
  const writeRight = (txt: string, y: number, font: string, col = "#f1d69c"): void => {
    dCtx.font = bCtx.font = font
    dCtx.textAlign = bCtx.textAlign = "left"
    dCtx.fillStyle = col
    dCtx.fillText(txt, 365, y)
    bCtx.fillStyle = "#f6f6f6"
    bCtx.fillText(txt, 365, y)
  }
  writeRight("ผังหลุมขุดค้นฐานรากคลังสินค้า VOC (พ.ศ. ๒๑๗๗)", 112, "700 31px 'Noto Serif Thai', serif", "#f5da9f")
  writeRight("กรมศิลปากรขุดแต่งพบแนวกำแพงอิฐมอญก่อสันหนา", 188, "400 26px 'Sarabun', sans-serif", "#e6dfd1")
  writeRight("ปูพื้นอิฐลายก้างปลา แบ่งห้องเก็บสินค้าและเงินเหรียญ", 242, "400 26px 'Sarabun', sans-serif", "#e6dfd1")
  writeRight("พร้อมร่องระบายน้ำก่ออิฐทอดลงสู่แม่น้ำเจ้าพระยา", 296, "400 26px 'Sarabun', sans-serif", "#e6dfd1")
  writeRight("ตามบันทึกของ วัน วลิต (Jeremias van Vliet)", 350, "400 26px 'Sarabun', sans-serif", "#e6dfd1")
  writeRight("ARCHAEOLOGICAL EXCAVATION, VOC LOGIE 1634", 445, "700 23px 'Cinzel', serif", "#dbb56e")
  writeRight("FINE ARTS DEPARTMENT, BAAN HOLLANDA SITE", 495, "500 21px 'Sarabun', sans-serif", "#bda988")
  const map = new THREE.CanvasTexture(diffC)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const bumpMap = new THREE.CanvasTexture(bumpC)
  bumpMap.anisotropy = 8
  return { map, bumpMap }
}

// 17th-century Prinsenvlag (orange-white-blue) with intertwined VOC monogram ensign.
function createDutchVOCFlagTexture(): THREE.CanvasTexture {
  const W = 512
  const H = 320
  const c = document.createElement("canvas")
  c.width = W
  c.height = H
  const ctx = require2d(c)
  ctx.fillStyle = "#dd6e27"
  ctx.fillRect(0, 0, W, H / 3)
  ctx.fillStyle = "#f4efe4"
  ctx.fillRect(0, H / 3, W, H / 3)
  ctx.fillStyle = "#244b7a"
  ctx.fillRect(0, (H * 2) / 3, W, H / 3)
  ctx.fillStyle = "#1d1b18"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.font = "700 78px 'Cinzel', Georgia, serif"
  ctx.fillText("V", W * 0.5, H * 0.5 + 3)
  ctx.font = "700 48px 'Cinzel', Georgia, serif"
  ctx.fillText("O", W * 0.5 - 38, H * 0.5 + 4)
  ctx.fillText("C", W * 0.5 + 39, H * 0.5 + 4)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function createSailClothMap(tint = "#e5d8be"): THREE.CanvasTexture {
  const SZ = 256
  const c = document.createElement("canvas")
  c.width = c.height = SZ
  const ctx = require2d(c)
  ctx.fillStyle = tint
  ctx.fillRect(0, 0, SZ, SZ)
  for (let x = 0; x < SZ; x += 28) {
    ctx.strokeStyle = "rgba(82, 64, 42, 0.20)"
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, SZ)
    ctx.stroke()
  }
  for (let y = 0; y < SZ; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? "rgba(70, 52, 32, 0.08)" : "rgba(255, 250, 240, 0.07)"
    ctx.fillRect(0, y, SZ, 1.5)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// 17th-century terrestrial globe map for the Opperhoofd council room.
function createAntiqueGlobeMap(): THREE.CanvasTexture {
  const W = 512
  const H = 256
  const c = document.createElement("canvas")
  c.width = W
  c.height = H
  const ctx = require2d(c)
  ctx.fillStyle = "#cbb484"
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = "rgba(78, 52, 28, 0.35)"
  ctx.lineWidth = 1
  for (let x = 0; x <= W; x += 32) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, H)
    ctx.stroke()
  }
  for (let y = 0; y <= H; y += 32) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }
  ctx.fillStyle = "rgba(124, 78, 42, 0.58)"
  for (let i = 0; i < 48; i++) {
    const x = hash2(i, 4.1) * W
    const y = 36 + hash2(i, 8.3) * (H - 72)
    const rx = 14 + hash2(i, 2.7) * 38
    const ry = 10 + hash2(i, 6.5) * 24
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, hash2(i, 1.9), 0, Math.PI * 2)
    ctx.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function createModel2Palette() {
  const brickGrain = createSingleBrickGrainMaps()
  const herringboneMaps = createHerringboneBrickMaps()
  const lateriteGrain = createLateriteGrainMaps()
  const teakMaps = createWoodMaps("#6f492c", true)
  const darkOakMaps = createWoodMaps("#3e2818", false)
  const sailCanvasMap = createSailClothMap("#e6d9bf")
  const vocFlagMap = createDutchVOCFlagTexture()
  const vocSteleMaps = createVOCSteleEpigraphyMaps()
  const trenchPlaqueMaps = createTrenchPlaqueMaps()
  const antiqueGlobeMap = createAntiqueGlobeMap()

  const mortarMat = new THREE.MeshStandardMaterial({ color: 0x78695a, roughness: 0.96 })
  const singleBrickMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: brickGrain.map,
    bumpMap: brickGrain.bumpMap,
    bumpScale: 0.018,
    roughness: 0.88,
    metalness: 0.02,
  })
  const singleLateriteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: lateriteGrain.map,
    bumpMap: lateriteGrain.bumpMap,
    bumpScale: 0.032,
    roughness: 0.95,
    metalness: 0.02,
  })
  const herringboneFloorMat = new THREE.MeshStandardMaterial({
    map: herringboneMaps.map,
    bumpMap: herringboneMaps.bumpMap,
    bumpScale: 0.022,
    roughness: 0.88,
  })
  const wilandaTerracottaMat = new THREE.MeshStandardMaterial({
    color: 0xd66c49,
    bumpMap: brickGrain.bumpMap,
    bumpScale: 0.008,
    roughness: 0.79,
  })
  const limeStuccoWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4ede0,
    bumpMap: brickGrain.bumpMap,
    bumpScale: 0.004,
    roughness: 0.76,
  })
  const stoneDressedMat = new THREE.MeshStandardMaterial({
    color: 0x8d8980,
    bumpMap: lateriteGrain.bumpMap,
    bumpScale: 0.008,
    roughness: 0.66,
    metalness: 0.05,
  })
  const vocSteleFrontMat = new THREE.MeshStandardMaterial({
    map: vocSteleMaps.map,
    bumpMap: vocSteleMaps.bumpMap,
    bumpScale: 0.026,
    roughnessMap: vocSteleMaps.roughnessMap,
    roughness: 0.56,
    metalness: 0.12,
  })
  const bluestoneSideMat = new THREE.MeshStandardMaterial({
    color: 0x3f4346,
    bumpMap: brickGrain.bumpMap,
    bumpScale: 0.006,
    roughness: 0.5,
    metalness: 0.1,
  })
  const trenchPlaqueBronzeMat = new THREE.MeshStandardMaterial({
    map: trenchPlaqueMaps.map,
    bumpMap: trenchPlaqueMaps.bumpMap,
    bumpScale: 0.015,
    roughness: 0.4,
    metalness: 0.7,
  })
  const teakPlankMat = new THREE.MeshStandardMaterial({
    map: teakMaps.map,
    bumpMap: teakMaps.bumpMap,
    bumpScale: 0.015,
    roughness: 0.76,
    metalness: 0.03,
  })
  const darkTimberMat = new THREE.MeshStandardMaterial({
    map: darkOakMaps.map,
    bumpMap: darkOakMaps.bumpMap,
    bumpScale: 0.016,
    roughness: 0.82,
    metalness: 0.03,
  })
  const crimsonDoorMat = new THREE.MeshStandardMaterial({
    color: 0x9b261e,
    bumpMap: darkOakMaps.bumpMap,
    bumpScale: 0.008,
    roughness: 0.52,
  })
  const dutchPantileMat = new THREE.MeshStandardMaterial({
    color: 0x9c3d26,
    roughness: 0.62,
    metalness: 0.06,
  })
  const crownGlassMat = new THREE.MeshStandardMaterial({
    color: 0x9fc4cf,
    roughness: 0.14,
    metalness: 0.28,
    transparent: true,
    opacity: 0.54,
  })
  const ironForgedMat = new THREE.MeshStandardMaterial({
    color: 0x232426,
    roughness: 0.42,
    metalness: 0.84,
  })
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x8f6c38,
    roughness: 0.32,
    metalness: 0.86,
  })
  const goldLeafMat = new THREE.MeshStandardMaterial({
    color: 0xebb94d,
    roughness: 0.25,
    metalness: 0.88,
  })
  const hempRopeMat = new THREE.MeshStandardMaterial({
    color: 0xbda175,
    roughness: 0.92,
  })
  const delftBlueMat = new THREE.MeshStandardMaterial({
    color: 0x2c568c,
    roughness: 0.24,
    metalness: 0.12,
  })
  const agedPlasterMat = new THREE.MeshStandardMaterial({
    color: 0xd8cbb4,
    bumpMap: lateriteGrain.bumpMap,
    bumpScale: 0.018,
    roughness: 0.92,
  })
  const wellWaterMat = new THREE.MeshStandardMaterial({ color: 0x1b241e, roughness: 0.12, metalness: 0.65 })
  const pipeMat = new THREE.MeshStandardMaterial({
    color: 0xb55d3e,
    bumpMap: brickGrain.bumpMap,
    bumpScale: 0.012,
    roughness: 0.8,
  })
  const hideMat = new THREE.MeshStandardMaterial({ color: 0xb88f5c, map: sailCanvasMap, roughness: 0.9 })
  const globeMat = new THREE.MeshStandardMaterial({ map: antiqueGlobeMap, roughness: 0.48 })
  const seaChartMat = new THREE.MeshStandardMaterial({ color: 0xf2e5c6, roughness: 0.72 })
  const sternLanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xff9b32,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  })
  const hullMat = new THREE.MeshStandardMaterial({
    map: teakMaps.map,
    bumpMap: teakMaps.bumpMap,
    bumpScale: 0.022,
    color: 0x744c2e,
    roughness: 0.76,
    side: THREE.DoubleSide,
  })
  const sailMat = new THREE.MeshStandardMaterial({ map: sailCanvasMap, side: THREE.DoubleSide, roughness: 0.86 })
  const flagMat = new THREE.MeshStandardMaterial({ map: vocFlagMap, side: THREE.DoubleSide, roughness: 0.76 })
  const earthMat = new THREE.MeshStandardMaterial({ color: 0x5a4531, roughness: 0.96 })
  const earthTopMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    bumpMap: lateriteGrain.bumpMap,
    bumpScale: 0.024,
  })
  const gridMat = new THREE.MeshBasicMaterial({ color: 0xefe8d8 })

  return {
    mortarMat,
    singleBrickMat,
    singleLateriteMat,
    herringboneFloorMat,
    wilandaTerracottaMat,
    limeStuccoWhiteMat,
    stoneDressedMat,
    vocSteleFrontMat,
    bluestoneSideMat,
    trenchPlaqueBronzeMat,
    teakPlankMat,
    darkTimberMat,
    crimsonDoorMat,
    dutchPantileMat,
    crownGlassMat,
    ironForgedMat,
    bronzeMat,
    goldLeafMat,
    hempRopeMat,
    delftBlueMat,
    agedPlasterMat,
    wellWaterMat,
    pipeMat,
    hideMat,
    globeMat,
    seaChartMat,
    sternLanternMat,
    hullMat,
    sailMat,
    flagMat,
    earthMat,
    earthTopMat,
    gridMat,
  }
}

type Model2Palette = ReturnType<typeof createModel2Palette>

function createRopeCylinder(pA: THREE.Vector3, pB: THREE.Vector3, r = 0.018, mat: THREE.Material = new THREE.MeshStandardMaterial()): THREE.Mesh {
  const d = pB.clone().sub(pA)
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), mat)
  m.position.copy(pA).addScaledVector(d, 0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
  return m
}

type MasonryRingOpts = {
  width: number
  depth: number
  courses: number
  brickLen?: number
  brickH?: number
  brickThick?: number
  joint?: number
  isLaterite?: boolean
}

function createInterlockingMasonryRing(pal: Model2Palette, opts: MasonryRingOpts): THREE.Group {
  const { width, depth, courses, brickLen = 0.34, brickH = 0.08, brickThick = 0.17, joint = 0.012, isLaterite = false } = opts
  const grp = new THREE.Group()
  const totalH = courses * (brickH + joint)
  const inset = 0.028
  const mortarCore = new THREE.Mesh(new THREE.BoxGeometry(width - inset, totalH - 0.01, depth - inset), pal.mortarMat)
  mortarCore.position.y = totalH * 0.5
  mortarCore.receiveShadow = true
  grp.add(mortarCore)

  const perim = 2 * (width + depth)
  const maxBricks = Math.ceil((perim / (brickLen * 0.68)) * courses) + courses * 8
  const bGeo = new THREE.BoxGeometry(1, 1, 1)
  const inst = new THREE.InstancedMesh(bGeo, isLaterite ? pal.singleLateriteMat : pal.singleBrickMat, maxBricks)
  inst.castShadow = true
  inst.receiveShadow = true

  const dummy = new THREE.Object3D()
  const tmpColor = new THREE.Color()
  let idx = 0

  const addUnit = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, seed: number): void => {
    if (idx >= maxBricks) return
    dummy.position.set(
      cx + (hash2(seed, 1.1) - 0.5) * 0.004,
      cy,
      cz + (hash2(seed, 2.2) - 0.5) * 0.004,
    )
    dummy.rotation.set(0, 0, (hash2(seed, 3.3) - 0.5) * 0.014)
    dummy.scale.set(sx, sy, sz)
    dummy.updateMatrix()
    inst.setMatrixAt(idx, dummy.matrix)

    if (isLaterite) {
      const v = 0.82 + hash2(seed, 5.5) * 0.32
      tmpColor.setRGB(v, v * 0.88, v * 0.84)
    } else {
      const kiln = hash2(seed, 6.6)
      if (kiln > 0.88) tmpColor.setRGB(0.68, 0.55, 0.48)
      else if (kiln < 0.18) tmpColor.setRGB(1.12, 0.94, 0.82)
      else {
        const v = 0.88 + kiln * 0.24
        tmpColor.setRGB(v, v * 0.92, v * 0.88)
      }
    }
    inst.setColorAt(idx, tmpColor)
    idx++
  }

  const halfW = width * 0.5
  const halfD = depth * 0.5
  for (let c = 0; c < courses; c++) {
    const y = c * (brickH + joint) + brickH * 0.5
    const even = c % 2 === 0
    const nsSpan = even ? width : width - 2 * (brickThick + joint)
    const ewSpan = even ? depth - 2 * (brickThick + joint) : depth

    const nsCount = Math.max(2, Math.round(nsSpan / (brickLen + joint)))
    const nsUnit = nsSpan / nsCount
    for (const zSgn of [-1, 1]) {
      const cz = zSgn * (halfD - brickThick * 0.5)
      for (let i = 0; i < nsCount; i++) {
        const cx = -nsSpan * 0.5 + (i + 0.5) * nsUnit
        addUnit(cx, y, cz, nsUnit - joint, brickH, brickThick, idx * 1.7 + c * 13)
      }
    }

    const ewCount = Math.max(2, Math.round(ewSpan / (brickLen + joint)))
    const ewUnit = ewSpan / ewCount
    for (const xSgn of [-1, 1]) {
      const cx = xSgn * (halfW - brickThick * 0.5)
      for (let i = 0; i < ewCount; i++) {
        const cz = -ewSpan * 0.5 + (i + 0.5) * ewUnit
        addUnit(cx, y, cz, brickThick, brickH, ewUnit - joint, idx * 2.3 + c * 19)
      }
    }
  }

  inst.count = idx
  inst.instanceMatrix.needsUpdate = true
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true
  inst.computeBoundingSphere()
  grp.add(inst)
  grp.userData.totalHeight = totalH
  return grp
}

type WallOpening = { x: number; y: number; w: number; h: number; arched?: boolean }

function createPerforatedWall(opts: {
  width: number
  height: number
  gablePeakH?: number
  thickness?: number
  openings?: WallOpening[]
  mat?: THREE.Material
}): THREE.Mesh {
  const { width, height, gablePeakH = 0, thickness = 0.44, openings = [], mat } = opts
  const shape = new THREE.Shape()
  shape.moveTo(-width * 0.5, 0)
  shape.lineTo(width * 0.5, 0)
  shape.lineTo(width * 0.5, height)
  if (gablePeakH > 0) shape.lineTo(0, height + gablePeakH)
  shape.lineTo(-width * 0.5, height)
  shape.closePath()

  for (const op of openings) {
    const hole = new THREE.Path()
    const x0 = op.x - op.w * 0.5
    const x1 = op.x + op.w * 0.5
    const y0 = op.y
    const y1 = op.y + op.h
    hole.moveTo(x0, y0)
    hole.lineTo(x1, y0)
    if (op.arched) {
      const r = op.w * 0.5
      hole.lineTo(x1, y1 - r)
      hole.absarc(op.x, y1 - r, r, 0, Math.PI, false)
      hole.lineTo(x0, y0)
    } else {
      hole.lineTo(x1, y1)
      hole.lineTo(x0, y1)
      hole.closePath()
    }
    shape.holes.push(hole)
  }

  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false })
  geo.translate(0, 0, -thickness * 0.5)
  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) * 0.35, pos.getY(i) * 0.35)
  }
  const mesh = new THREE.Mesh(geo, mat)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function createDutchShutterWindow(
  pal: Model2Palette,
  w = 1.08,
  h = 1.66,
  wallThick = 0.44,
  openL = 2.42,
  openR = -2.25,
): THREE.Group {
  const grp = new THREE.Group()
  const ft = 0.065
  const topFrame = new THREE.Mesh(new THREE.BoxGeometry(w, ft, wallThick + 0.04), pal.limeStuccoWhiteMat)
  topFrame.position.y = h - ft * 0.5
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.085, wallThick + 0.14), pal.limeStuccoWhiteMat)
  sill.position.y = 0.02
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(ft, h, wallThick + 0.04), pal.limeStuccoWhiteMat)
  jambL.position.set(-w * 0.5 + ft * 0.5, h * 0.5, 0)
  const jambR = jambL.clone()
  jambR.position.x = w * 0.5 - ft * 0.5
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.045, h - ft * 2, 0.06), pal.limeStuccoWhiteMat)
  mullionV.position.set(0, h * 0.5, 0)
  const transomH = new THREE.Mesh(new THREE.BoxGeometry(w - ft * 2, 0.045, 0.06), pal.limeStuccoWhiteMat)
  transomH.position.set(0, h * 0.56, 0)
  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(w - ft * 2, h - ft * 2), pal.crownGlassMat)
  glassPane.position.set(0, h * 0.5, 0)
  grp.add(topFrame, sill, jambL, jambR, mullionV, transomH, glassPane)

  const leafW = (w - 0.04) * 0.5
  const leafH = h - 0.1
  const makeLeaf = (sideSgn: number, rotAngle: number): THREE.Group => {
    const pivot = new THREE.Group()
    pivot.position.set(sideSgn * (w * 0.5 - 0.02), h * 0.5, wallThick * 0.5 + 0.025)
    pivot.rotation.y = rotAngle
    const leaf = new THREE.Group()
    leaf.position.x = -sideSgn * leafW * 0.5
    const stileW = 0.048
    for (const sx of [-1, 1]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(stileW, leafH, 0.034), pal.darkTimberMat)
      st.position.x = sx * (leafW * 0.5 - stileW * 0.5)
      st.castShadow = true
      leaf.add(st)
    }
    for (const ry of [-leafH * 0.5 + 0.03, 0, leafH * 0.5 - 0.03]) {
      const rl = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.055, 0.034), pal.darkTimberMat)
      rl.position.y = ry
      leaf.add(rl)
    }
    const slats = 14
    for (let s = 0; s < slats; s++) {
      const ly = -leafH * 0.43 + (s / (slats - 1)) * (leafH * 0.86)
      if (Math.abs(ly) < 0.045) continue
      const slat = new THREE.Mesh(new THREE.BoxGeometry(leafW - stileW * 1.8, 0.016, 0.036), pal.darkTimberMat)
      slat.position.y = ly
      slat.rotation.x = 0.48
      leaf.add(slat)
    }
    for (const hy of [-leafH * 0.35, leafH * 0.35]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.6, 0.028, 0.044), pal.ironForgedMat)
      strap.position.set(sideSgn * leafW * 0.18, hy, 0.005)
      leaf.add(strap)
    }
    pivot.add(leaf)
    return pivot
  }
  grp.add(makeLeaf(-1, -openL))
  grp.add(makeLeaf(1, -openR))
  return grp
}

// Ground is shaped by the terrain-conforming L1 site cap in groundDetail.ts (no pad box, skirt, slab or kerb).

// --- Waterfront revetment, balustrade rail and VOC jib crane (model-2 waterfront-rail-crane) ---

type WaterfrontParts = { railGrp: THREE.Group; jettyGrp: THREE.Group; craneGrp: THREE.Group }

function buildWaterfrontRailAndCrane(site: THREE.Group, pal: Model2Palette): WaterfrontParts {
  const root = new THREE.Group()
  root.name = "l1Model2Waterfront"

  // Bank-edge retaining wall group: rotated to follow the natural bank line, shortened to the site frontage.
  const wallGrp = new THREE.Group()
  wallGrp.name = "l1BankEdgeRevetment"
  wallGrp.position.set(0.35, 0, 0)
  wallGrp.rotation.y = L1_MODEL2.bankAngle
  root.add(wallGrp)

  // Lower cellular laterite scour-course: extended down below the live water/riverbed so nothing floats.
  const lateriteTop = 0.575
  const latWall = createInterlockingMasonryRing(pal, {
    width: 1.45, depth: 40.0, courses: 26, brickLen: 0.52, brickH: 0.19, brickThick: 0.28, joint: 0.015, isLaterite: true,
  })
  const latTotalH = latWall.userData.totalHeight as number
  latWall.position.set(0, lateriteTop - latTotalH, 0)
  wallGrp.add(latWall)

  const brickWall = createInterlockingMasonryRing(pal, {
    width: 1.32, depth: 39.8, courses: 12, brickLen: 0.36, brickH: 0.078, brickThick: 0.18, joint: 0.012, isLaterite: false,
  })
  brickWall.position.set(0.03, lateriteTop, 0)
  wallGrp.add(brickWall)

  const wallTopY = lateriteTop + (brickWall.userData.totalHeight as number)
  const coping = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.11, 40.1), pal.limeStuccoWhiteMat)
  coping.position.set(0.03, wallTopY + 0.055, 0)
  coping.receiveShadow = true
  wallGrp.add(coping)

  for (const bz of [-16.5, -8.5, 6.5, 15.5]) {
    const buttress = createInterlockingMasonryRing(pal, {
      width: 0.74, depth: 1.12, courses: 60, brickLen: 0.34, brickH: 0.08, brickThick: 0.17, joint: 0.011, isLaterite: false,
    })
    const topOriginal = 0.05 + 16 * 0.091
    buttress.position.set(-0.57, topOriginal - (buttress.userData.totalHeight as number), bz)
    wallGrp.add(buttress)
  }

  // Baan Hollanda waterfront balustrade rail.
  const railGrp = new THREE.Group()
  railGrp.name = "l1Model2Rail"
  const railBaseY = wallTopY + 0.11
  for (let rz = -19.5; rz <= 19.5; rz += 1.62) {
    if (rz > -3.4 && rz < 1.2) continue
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.24), pal.stoneDressedMat)
    plinth.position.set(0.12, railBaseY + 0.06, rz)
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.86, 0.16), pal.limeStuccoWhiteMat)
    shaft.position.set(0.12, railBaseY + 0.55, rz)
    shaft.castShadow = true
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.08, 10), pal.limeStuccoWhiteMat)
    neck.position.set(0.12, railBaseY + 1.02, rz)
    const ballFinial = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), pal.limeStuccoWhiteMat)
    ballFinial.position.set(0.12, railBaseY + 1.13, rz)
    railGrp.add(plinth, shaft, neck, ballFinial)
  }
  for (const [z0, z1] of [[-19.5, -3.4], [1.2, 19.5]]) {
    const segL = z1 - z0
    const zMid = (z0 + z1) * 0.5
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.085, segL), pal.limeStuccoWhiteMat)
    topRail.position.set(0.12, railBaseY + 0.9, zMid)
    const midBar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, segL, 8), pal.ironForgedMat)
    midBar.rotation.x = Math.PI / 2
    midBar.position.set(0.12, railBaseY + 0.58, zMid)
    const lowBar = midBar.clone()
    lowBar.position.y = railBaseY + 0.3
    railGrp.add(topRail, midBar, lowBar)
  }
  railGrp.position.x = 0.12 - 0.35
  wallGrp.add(railGrp)

  // Braced teak T-head landing jetty.
  const jettyGrp = new THREE.Group()
  jettyGrp.name = "l1Model2Jetty"
  const pierZ = -1.1
  const deckY = 1.28

  const pileBottomModelY = (mx: number, mz: number): number => {
    const targetLocal = Math.min(l1GroundY(toLocalX(mx), toLocalZ(mz)) - 0.35, WATER_LOCAL_Y - 0.6)
    return Math.min(-2.6, localToSiteModelY(targetLocal))
  }

  for (const bx of [-1.2, -3.5, -5.8, -8.0, -10.0]) {
    const wide = bx < -7.2
    const spanZ = wide ? 9.4 : 4.1
    const pZs = wide ? [-4.3, -1.5, 1.5, 4.3] : [-1.8, 1.8]
    for (const oz of pZs) {
      const mz = pierZ + oz
      const bottom = pileBottomModelY(bx, mz)
      const top = 1.72
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, top - bottom, 12), pal.darkTimberMat)
      pile.position.set(bx, (top + bottom) * 0.5, mz)
      pile.castShadow = true
      const ironRing = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.162, 0.08, 12), pal.ironForgedMat)
      ironRing.position.set(bx, deckY - 0.24, mz)
      jettyGrp.add(pile, ironRing)
    }
    const capBeam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, spanZ), pal.darkTimberMat)
    capBeam.position.set(bx, deckY - 0.14, pierZ)
    jettyGrp.add(capBeam)
    const dLen = Math.hypot(spanZ * 0.72, 1.45)
    for (const sgn of [-1, 1]) {
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, dLen), pal.darkTimberMat)
      br.position.set(bx, 0.40, pierZ)
      br.rotation.x = sgn * Math.atan2(1.45, spanZ * 0.72)
      jettyGrp.add(br)
    }
  }

  for (let px = -10.35; px <= -0.25; px += 0.26) {
    const pSpan = px < -7.4 ? 9.6 : 4.2
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.065, pSpan), pal.teakPlankMat)
    plank.position.set(px, deckY, pierZ)
    plank.castShadow = true
    plank.receiveShadow = true
    jettyGrp.add(plank)
  }

  for (const [mx, mz] of [[-10.0, pierZ - 4.1], [-10.0, pierZ + 4.1], [-7.7, pierZ - 4.1], [-7.7, pierZ + 4.1]]) {
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.82, 12), pal.darkTimberMat)
    bol.position.set(mx, deckY + 0.41, mz)
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), pal.ironForgedMat)
    cap.scale.y = 0.45
    cap.position.set(mx, deckY + 0.82, mz)
    jettyGrp.add(bol, cap)
    for (let r = 0; r < 4; r++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.024, 6, 16), pal.hempRopeMat)
      coil.rotation.x = Math.PI / 2
      coil.position.set(mx, deckY + 0.22 + r * 0.048, mz)
      jettyGrp.add(coil)
    }
  }

  // Pivoting 17th-century Dutch VOC timber dockside crane hoisting a chest.
  const craneGrp = new THREE.Group()
  craneGrp.name = "l1Model2Crane"
  craneGrp.position.set(-8.6, deckY, pierZ - 2.9)
  const kingPost = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 4.35, 12), pal.darkTimberMat)
  kingPost.position.y = 2.18
  kingPost.castShadow = true
  craneGrp.add(kingPost)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4
    const brace = createRopeCylinder(
      new THREE.Vector3(Math.cos(a) * 0.85, 0.04, Math.sin(a) * 0.85),
      new THREE.Vector3(Math.cos(a) * 0.14, 1.45, Math.sin(a) * 0.14),
      0.075,
      pal.darkTimberMat,
    )
    craneGrp.add(brace)
  }
  const jibTip = new THREE.Vector3(-2.55, 4.55, -0.45)
  craneGrp.add(createRopeCylinder(new THREE.Vector3(0, 3.72, 0), jibTip, 0.105, pal.teakPlankMat))
  craneGrp.add(createRopeCylinder(new THREE.Vector3(0, 2.25, 0), new THREE.Vector3(-1.95, 4.3, -0.34), 0.085, pal.darkTimberMat))
  const winchWheel = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.045, 8, 20), pal.darkTimberMat)
  winchWheel.position.set(0.32, 1.45, 0.26)
  craneGrp.add(winchWheel)
  for (let sp = 0; sp < 6; sp++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.04, 0.04), pal.teakPlankMat)
    spoke.position.copy(winchWheel.position)
    spoke.rotation.z = (sp / 6) * Math.PI
    craneGrp.add(spoke)
  }
  const pulleyBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.09, 12), pal.ironForgedMat)
  pulleyBlock.rotation.x = Math.PI / 2
  pulleyBlock.position.set(jibTip.x, jibTip.y - 0.14, jibTip.z)
  craneGrp.add(pulleyBlock)
  craneGrp.add(createRopeCylinder(
    new THREE.Vector3(jibTip.x, jibTip.y - 0.16, jibTip.z),
    new THREE.Vector3(jibTip.x, 1.65, jibTip.z),
    0.018,
    pal.hempRopeMat,
  ))
  const slungChest = new THREE.Group()
  slungChest.position.set(jibTip.x, 1.32, jibTip.z)
  const chestBox = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.64, 0.68), pal.teakPlankMat)
  chestBox.castShadow = true
  const ironBand1 = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.66, 0.05), pal.ironForgedMat)
  ironBand1.position.z = -0.22
  const ironBand2 = ironBand1.clone()
  ironBand2.position.z = 0.22
  slungChest.add(chestBox, ironBand1, ironBand2)
  craneGrp.add(slungChest)
  jettyGrp.add(craneGrp)

  root.add(jettyGrp)
  site.add(root)

  mergeSubtreeByMaterial(railGrp, null)
  mergeSubtreeByMaterial(jettyGrp, null)

  return { railGrp, jettyGrp, craneGrp }
}

// --- VOC ANNO 1634 commemorative monument with interlocking brick/laterite pedestal ---

function buildVOCCommemorativeMonument(site: THREE.Group, pal: Model2Palette): THREE.Group {
  const root = new THREE.Group()
  root.name = "l1Model2Stele"
  // Model-2 stele stands by the river walkway; rotated 90 deg from model-2's river-facing yaw so the
  // chiselled VOC face is readable in the live derived inspect camera (which approaches from the inland side).
  root.position.set(3.4, 1.6, 0.5)
  root.rotation.y = 0

  const tier1 = createInterlockingMasonryRing(pal, {
    width: 3.4, depth: 2.5, courses: 2, brickLen: 0.46, brickH: 0.15, brickThick: 0.23, joint: 0.012, isLaterite: true,
  })
  root.add(tier1)
  const h1 = tier1.userData.totalHeight as number

  const tier2 = createInterlockingMasonryRing(pal, {
    width: 2.45, depth: 1.55, courses: 6, brickLen: 0.32, brickH: 0.076, brickThick: 0.16, joint: 0.011, isLaterite: false,
  })
  tier2.position.y = h1
  root.add(tier2)
  const h2 = h1 + (tier2.userData.totalHeight as number)

  const capSlab = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.1, 1.72), pal.limeStuccoWhiteMat)
  capSlab.position.y = h2 + 0.05
  capSlab.castShadow = true
  capSlab.receiveShadow = true
  root.add(capSlab)

  const socle = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.22, 0.72), pal.bluestoneSideMat)
  socle.position.y = h2 + 0.21
  root.add(socle)

  const steleW = 1.44
  const steleH = 2.42
  const steleD = 0.32
  const steleMats: THREE.Material[] = [
    pal.bluestoneSideMat, pal.bluestoneSideMat, pal.bluestoneSideMat, pal.bluestoneSideMat,
    pal.vocSteleFrontMat, pal.vocSteleFrontMat,
  ]
  const steleSlab = new THREE.Mesh(new THREE.BoxGeometry(steleW, steleH, steleD), steleMats)
  steleSlab.position.y = h2 + 0.32 + steleH * 0.5
  steleSlab.castShadow = true
  steleSlab.receiveShadow = true
  root.add(steleSlab)

  const crownY = h2 + 0.32 + steleH
  for (const sx of [-1, 1]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.16, steleH, 0.38), pal.limeStuccoWhiteMat)
    pil.position.set(sx * (steleW * 0.5 + 0.06), h2 + 0.32 + steleH * 0.5, 0)
    pil.castShadow = true
    const volute = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.38, 14), pal.limeStuccoWhiteMat)
    volute.rotation.x = Math.PI / 2
    volute.position.set(sx * 0.68, crownY + 0.16, 0)
    root.add(pil, volute)
  }
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.13, 0.48), pal.limeStuccoWhiteMat)
  cornice.position.y = crownY + 0.06
  const archCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.4, 20, 1, false, 0, Math.PI), pal.limeStuccoWhiteMat)
  archCrown.rotation.z = Math.PI / 2
  archCrown.rotation.y = Math.PI / 2
  archCrown.position.y = crownY + 0.12
  const brassFinial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), pal.goldLeafMat)
  brassFinial.position.y = crownY + 0.78
  root.add(cornice, archCrown, brassFinial)

  site.add(root)
  mergeSubtreeByMaterial(root, null)
  return root
}

// --- Excavated 1634 VOC brick warehouse foundations (trench, well, drains, finds, bronze plan plaque) ---

function buildExcavatedVOCFoundations(site: THREE.Group, pal: Model2Palette): THREE.Group {
  const trench = new THREE.Group()
  trench.name = "l1Model2Trench"
  trench.position.set(8.7, 0.78, -8.3)

  const brickH = 0.072
  const brickW = 0.15
  const joint = 0.012
  const unitCourseH = brickH + joint

  const MAX_RUIN_BRICKS = 6200
  const ruinBrickInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), pal.singleBrickMat, MAX_RUIN_BRICKS)
  ruinBrickInst.castShadow = true
  ruinBrickInst.receiveShadow = true

  const dummy = new THREE.Object3D()
  const bCol = new THREE.Color()
  let bIdx = 0

  const placeRuinBrick = (
    x: number, y: number, z: number,
    sx: number, sy: number, sz: number,
    rotY = 0, tiltZ = 0, seed = 1, dampness = 0,
  ): void => {
    if (bIdx >= MAX_RUIN_BRICKS) return
    dummy.position.set(x, y, z)
    dummy.rotation.set((hash2(seed, 4.4) - 0.5) * 0.02, rotY, tiltZ)
    dummy.scale.set(sx, sy, sz)
    dummy.updateMatrix()
    ruinBrickInst.setMatrixAt(bIdx, dummy.matrix)

    const kiln = hash2(seed, 7.3)
    let r = 0.88 + kiln * 0.24
    let g = 0.74 + kiln * 0.18
    let b = 0.66 + kiln * 0.16
    if (kiln > 0.87) { r = 0.52; g = 0.41; b = 0.37 } else if (kiln < 0.16) { r = 1.14; g = 0.88; b = 0.7 }
    if (dampness > 0) {
      r = THREE.MathUtils.lerp(r, 0.44, dampness * 0.68)
      g = THREE.MathUtils.lerp(g, 0.49, dampness * 0.62)
      b = THREE.MathUtils.lerp(b, 0.34, dampness * 0.68)
    }
    bCol.setRGB(r, g, b)
    ruinBrickInst.setColorAt(bIdx, bCol)
    bIdx++
  }

  const addRuinedWall = (opts: {
    x0: number
    z0: number
    x1: number
    z1: number
    thickness?: number
    courseFn: (u: number) => number
    gapRange?: [number, number] | null
  }): void => {
    const { x0, z0, x1, z1, thickness = 0.64, courseFn, gapRange = null } = opts
    const dx = x1 - x0
    const dz = z1 - z0
    const len = Math.hypot(dx, dz)
    const ang = Math.atan2(-dz, dx)
    const cosA = dx / len
    const sinA = dz / len
    const nx = -sinA
    const nz = cosA
    const maxPossibleC = 22
    for (let c = 0; c < maxPossibleC; c++) {
      const footingExtra = c === 0 ? 0.22 : (c === 1 ? 0.11 : 0.0)
      const curThick = thickness + footingExtra
      const wythes = Math.max(2, Math.round(curThick / (brickW + joint)))
      const wytheStep = curThick / wythes
      const cols = Math.max(2, Math.round(len / (0.3 + joint)))
      const stepU = len / cols
      const stagger = (c % 2) * 0.48
      const y = c * unitCourseH + brickH * 0.5
      const damp = Math.max(0, 1 - c / 3.5)
      for (let i = 0; i < cols; i++) {
        const uNorm = (i + 0.5) / cols
        if (gapRange && uNorm > gapRange[0] && uNorm < gapRange[1] && c >= 2) continue
        const targetCourses = courseFn(uNorm)
        if (c >= targetCourses) continue
        const distAlong = Math.min(len - 0.15, Math.max(0.15, (i + 0.3 + stagger * 0.5) * stepU))
        const bx = x0 + cosA * distAlong
        const bz = z0 + sinA * distAlong
        for (let w = 0; w < wythes; w++) {
          const isTop = c >= targetCourses - 1
          if (isTop && hash2(i * 5.1 + w, c * 11.3) > 0.74) continue
          const lat = -curThick * 0.5 + (w + 0.5) * wytheStep
          const jx = (hash2(bIdx, 1.7) - 0.5) * 0.008
          const jz = (hash2(bIdx, 2.9) - 0.5) * 0.008
          placeRuinBrick(
            bx + nx * lat + jx,
            y,
            bz + nz * lat + jz,
            stepU - joint,
            brickH,
            wytheStep - joint,
            ang,
            isTop ? (hash2(bIdx, 6.2) - 0.5) * 0.04 : 0,
            bIdx * 1.3 + c * 17,
            damp,
          )
        }
      }
    }
  }

  // 1. Partial surviving 3D herringbone / stretcher brick floor paving patches.
  for (let gx = -3.6; gx <= 3.4; gx += 0.22) {
    for (let gz = -4.6; gz <= 4.4; gz += 0.22) {
      const patchA = Math.hypot(gx + 2.1, gz + 2.6) < 1.85
      const patchB = Math.hypot(gx - 0.4, gz - 0.3) < 1.95
      const patchC = Math.hypot(gx - 2.1, gz + 2.5) < 1.45
      const edgeNoise = fbm(gx * 1.3, gz * 1.3, 2)
      if ((!patchA && !patchB && !patchC) || edgeNoise < 0.36) continue
      const herring = ((Math.round(gx * 4.5) + Math.round(gz * 4.5)) % 2) === 0
      placeRuinBrick(
        gx + (hash2(gx * 11, gz * 7) - 0.5) * 0.015,
        0.032 + (edgeNoise - 0.5) * 0.018,
        gz + (hash2(gz * 13, gx * 5) - 0.5) * 0.015,
        herring ? 0.26 : 0.13,
        0.055,
        herring ? 0.13 : 0.26,
        0,
        0,
        bIdx * 0.9,
        0.65,
      )
    }
  }

  // 2. Main excavated 1634 VOC logie foundations + reconstructed high NE corner.
  addRuinedWall({
    x0: -4.1, z0: -5.0, x1: 3.9, z1: -5.0, thickness: 0.72,
    courseFn: (u) => Math.round(6 + u * 13 + Math.sin(u * 9.0) * 1.4),
  })
  addRuinedWall({
    x0: 3.9, z0: -5.0, x1: 3.9, z1: 4.8, thickness: 0.72,
    courseFn: (u) => Math.round(19 - Math.pow(u, 0.78) * 12 + Math.cos(u * 11.0) * 1.2),
    gapRange: [0.52, 0.68],
  })
  addRuinedWall({
    x0: -4.1, z0: 4.8, x1: 3.9, z1: 4.8, thickness: 0.68,
    courseFn: (u) => Math.round(5 + Math.sin(u * Math.PI) * 4 + (hash2(u * 20, 3) - 0.5) * 2),
    gapRange: [0.24, 0.40],
  })
  addRuinedWall({
    x0: -4.1, z0: -5.0, x1: -4.1, z1: 4.8, thickness: 0.72,
    courseFn: (u) => Math.round(7 + Math.sin(u * Math.PI * 1.5) * 3),
    gapRange: [0.42, 0.58],
  })
  addRuinedWall({
    x0: -0.8, z0: -4.8, x1: -0.8, z1: 4.6, thickness: 0.52,
    courseFn: (u) => Math.round(5 + (1 - u) * 5 + Math.sin(u * 8) * 1.2),
    gapRange: [0.45, 0.60],
  })
  addRuinedWall({
    x0: -4.0, z0: -0.9, x1: 3.8, z1: -0.9, thickness: 0.50,
    courseFn: (u) => Math.round(4 + u * 6 + Math.cos(u * 7) * 1.1),
    gapRange: [0.16, 0.30],
  })
  addRuinedWall({
    x0: -0.7, z0: 2.1, x1: 3.8, z1: 2.1, thickness: 0.46,
    courseFn: (u) => Math.round(4 + Math.sin(u * Math.PI) * 3),
  })
  addRuinedWall({
    x0: -4.1, z0: -5.0, x1: -4.1, z1: -6.15, thickness: 0.70,
    courseFn: (u) => Math.max(2, Math.round(6 * (1 - u))),
  })
  addRuinedWall({
    x0: -0.8, z0: -5.0, x1: -0.8, z1: -6.05, thickness: 0.52,
    courseFn: (u) => Math.max(2, Math.round(7 * (1 - u))),
  })

  // Flaking lime-stucco patches on the high reconstructed NE brick corner.
  const plasterPatch1 = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.82, 0.045), pal.agedPlasterMat)
  plasterPatch1.position.set(2.45, 0.88, -4.62)
  const plasterPatch2 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.92, 2.15), pal.agedPlasterMat)
  plasterPatch2.position.set(3.52, 0.92, -3.55)
  trench.add(plasterPatch1, plasterPatch2)

  // Stepped square brick column piers inside the warehouse hall.
  for (const [px, pz, topC] of [[-2.45, -2.95, 7], [-2.45, 1.95, 6], [1.55, -2.95, 8], [1.55, 0.55, 6]] as Array<[number, number, number]>) {
    for (let c = 0; c < topC; c++) {
      const wSpan = c < 2 ? 0.96 : (c < 4 ? 0.80 : 0.66)
      const half = wSpan * 0.5 - 0.07
      const y = c * unitCourseH + brickH * 0.5
      for (let s = 0; s < 4; s++) {
        const a = (s * Math.PI) / 2 + (c % 2) * (Math.PI / 2)
        placeRuinBrick(
          px + Math.cos(a) * half, y, pz + Math.sin(a) * half,
          wSpan * 0.52, brickH, 0.15,
          a + Math.PI / 2, 0, bIdx + c, Math.max(0, 1 - c / 3),
        )
      }
    }
  }

  // 3. Ancient circular brick well.
  const wellX = 4.35
  const wellZ = 3.55
  const wellR = 0.68
  const wellCourses = 10
  for (let c = 0; c < wellCourses; c++) {
    const ringCount = 16
    const y = c * unitCourseH + brickH * 0.5 - 0.08
    for (let k = 0; k < ringCount; k++) {
      if (c >= wellCourses - 2 && hash2(k * 3.7, c * 5.1) > 0.68) continue
      const ang = ((k + (c % 2) * 0.5) / ringCount) * Math.PI * 2
      placeRuinBrick(
        wellX + Math.cos(ang) * wellR, y, wellZ + Math.sin(ang) * wellR,
        0.24, brickH, 0.25,
        -ang + Math.PI / 2, 0, bIdx * 1.1, Math.max(0, 1 - c / 4),
      )
    }
  }
  const wellWater = new THREE.Mesh(new THREE.CircleGeometry(wellR - 0.11, 20), pal.wellWaterMat)
  wellWater.rotation.x = -Math.PI / 2
  wellWater.position.set(wellX, 0.14, wellZ)
  trench.add(wellWater)

  // 4. Socketed terracotta drain-pipe line and brick gutter.
  for (let seg = 0; seg < 7; seg++) {
    const px = -4.25 - seg * 0.44
    const py = 0.22 - seg * 0.016
    const pz = 3.25 + seg * 0.08
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.102, 0.48, 12, 1, true), pal.pipeMat)
    pipe.rotation.z = Math.PI / 2 + 0.035
    pipe.rotation.y = -0.18
    pipe.position.set(px, py, pz)
    pipe.castShadow = true
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.018, 8, 14), pal.pipeMat)
    collar.rotation.y = Math.PI / 2 - 0.18
    collar.position.set(px + 0.21, py + 0.008, pz - 0.038)
    trench.add(pipe, collar)
    for (const side of [-0.2, 0.2]) {
      placeRuinBrick(px, py + 0.02, pz + side, 0.34, brickH, 0.13, -0.18, 0, bIdx + seg, 0.5)
    }
  }

  // Fallen broken bricks on the excavated floor.
  for (let f = 0; f < 46; f++) {
    const fx = (hash2(f, 1.9) - 0.5) * 9.2
    const fz = (hash2(f, 8.4) - 0.5) * 10.6
    placeRuinBrick(
      fx, 0.036, fz,
      0.14 + hash2(f, 3.2) * 0.14, 0.068, 0.13,
      hash2(f, 5.5) * Math.PI, (hash2(f, 9.1) - 0.5) * 0.16,
      f * 19.7, 0.55,
    )
  }

  ruinBrickInst.count = bIdx
  ruinBrickInst.instanceMatrix.needsUpdate = true
  if (ruinBrickInst.instanceColor) ruinBrickInst.instanceColor.needsUpdate = true
  ruinBrickInst.computeBoundingSphere()
  trench.add(ruinBrickInst)

  // 5. Survey string grid, photo scale bar and in-situ VOC artifacts.
  const stakePositions: Array<[number, number]> = [
    [-4.55, -5.45], [0.0, -5.45], [4.45, -5.45],
    [-4.55, 0.0], [4.45, 0.0],
    [-4.55, 5.35], [0.0, 5.35], [4.45, 5.35],
  ]
  for (const [sx, sz] of stakePositions) {
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.015, 0.52, 6), pal.teakPlankMat)
    stake.position.set(sx, 0.24, sz)
    trench.add(stake)
  }
  for (const [ax, az, bx, bz] of [
    [-4.55, -5.45, 4.45, -5.45], [-4.55, 5.35, 4.45, 5.35],
    [-4.55, -5.45, -4.55, 5.35], [4.45, -5.45, 4.45, 5.35],
  ]) {
    trench.add(createRopeCylinder(new THREE.Vector3(ax, 0.44, az), new THREE.Vector3(bx, 0.44, bz), 0.005, pal.gridMat))
  }
  for (let seg = 0; seg < 4; seg++) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.018, 0.045),
      seg % 2 === 0 ? pal.crimsonDoorMat : pal.limeStuccoWhiteMat,
    )
    bar.position.set(-2.35 + seg * 0.25, 0.015, 0.65)
    bar.rotation.y = 0.18
    trench.add(bar)
  }
  for (const [cx, cz, r] of [[-2.1, 1.05, 0.15], [-1.75, 0.92, 0.12], [1.2, 3.1, 0.18]]) {
    const sherd = new THREE.Mesh(
      new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      pal.delftBlueMat,
    )
    sherd.rotation.x = Math.PI + 0.28
    sherd.position.set(cx, 0.06, cz)
    trench.add(sherd)
  }
  for (const [px, pz, rot] of [[-1.95, 1.24, 0.6], [-1.62, 1.15, -0.8]]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.24, 6), pal.limeStuccoWhiteMat)
    stem.rotation.z = Math.PI / 2
    stem.rotation.y = rot
    stem.position.set(px, 0.02, pz)
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.014, 0.048, 8), pal.limeStuccoWhiteMat)
    bowl.position.set(px + Math.cos(rot) * 0.11, 0.038, pz - Math.sin(rot) * 0.11)
    bowl.rotation.z = -0.35
    trench.add(stem, bowl)
  }

  // 6. Angled bronze archaeological site-plan plaque on the south rim.
  const lectern = new THREE.Group()
  lectern.position.set(-3.9, 0.82, 6.45)
  lectern.rotation.y = -0.35
  const lecBase = createInterlockingMasonryRing(pal, {
    width: 1.18, depth: 0.74, courses: 7, brickLen: 0.30, brickH: 0.074, brickThick: 0.15, joint: 0.01, isLaterite: false,
  })
  const slant = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.80), pal.stoneDressedMat)
  slant.position.set(0, 0.70, 0)
  slant.rotation.x = 0.56
  const tabletMats: THREE.Material[] = [
    pal.ironForgedMat, pal.ironForgedMat, pal.trenchPlaqueBronzeMat, pal.ironForgedMat, pal.ironForgedMat, pal.ironForgedMat,
  ]
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.026, 0.68), tabletMats)
  tablet.position.set(0, 0.745, 0.025)
  tablet.rotation.x = 0.56
  lectern.add(lecBase, slant, tablet)
  trench.add(lectern)

  // Keep the protected warehouse/excavation part compact: merge static standard meshes per material first.
  mergeSubtreeByMaterial(trench, null)
  site.add(trench)
  return trench
}

// --- Two-storey terracotta Wilanda factorij house (exterior + two-storey interior + exposed trusses + split roof/west shell) ---

type HouseParts = {
  house: THREE.Group
  exteriorShell: THREE.Group
  interiorGrp: THREE.Group
  roofShell: THREE.Group
  westCutawayGrp: THREE.Group
}

function buildWilandaFactorijHouse(site: THREE.Group, pal: Model2Palette): HouseParts {
  const house = new THREE.Group()
  house.name = "l1Model2House"
  house.position.set(10.2, 1.6, 6.8)

  const hD = 8.4
  const hW = 12.2
  const floor1H = 3.45
  const floor2H = 3.35
  const wallH = floor1H + floor2H
  const gableH = 3.35
  const wallT = 0.44

  // 1. Interlocking brick plinth foundation under the house.
  const housePlinth = createInterlockingMasonryRing(pal, {
    width: hD + 0.52, depth: hW + 0.52, courses: 5, brickLen: 0.34, brickH: 0.08, brickThick: 0.18, joint: 0.012, isLaterite: false,
  })
  house.add(housePlinth)
  const baseY = housePlinth.userData.totalHeight as number

  const exteriorShell = new THREE.Group()
  exteriorShell.name = "l1Model2HouseExterior"

  // 2. West river-facing perforated brick wall in a split group so the interior detail opens both floors.
  const westFacadeCutawayGrp = new THREE.Group()
  westFacadeCutawayGrp.name = "l1Model2WestFacadeCutaway"
  const westOpenings: WallOpening[] = [
    { x: -3.75, y: 0.92, w: 1.08, h: 1.66 },
    { x: 0.0, y: 0.0, w: 1.46, h: 2.55, arched: true },
    { x: 3.75, y: 0.92, w: 1.08, h: 1.66 },
    { x: -3.75, y: 4.35, w: 1.08, h: 1.66 },
    { x: 0.0, y: 4.35, w: 1.08, h: 1.66 },
    { x: 3.75, y: 4.35, w: 1.08, h: 1.66 },
  ]
  const westWall = createPerforatedWall({
    width: hW, height: wallH, thickness: wallT, openings: westOpenings, mat: pal.wilandaTerracottaMat,
  })
  westWall.rotation.y = -Math.PI / 2
  westWall.position.set(-hD * 0.5, baseY, 0)
  westFacadeCutawayGrp.add(westWall)

  for (const [wz, wy, oL, oR] of [
    [-3.75, 0.92, 2.48, -2.22], [3.75, 0.92, 2.25, -2.52],
    [-3.75, 4.35, 2.55, -2.35], [0.0, 4.35, 2.32, -2.32], [3.75, 4.35, 2.38, -2.48],
  ] as Array<[number, number, number, number]>) {
    const win = createDutchShutterWindow(pal, 1.08, 1.66, wallT, oL, oR)
    win.rotation.y = -Math.PI / 2
    win.position.set(-hD * 0.5, baseY + wy, wz)
    westFacadeCutawayGrp.add(win)
  }

  // White stucco arch surround and open crimson double doors at the ground entrance.
  const archRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.86, 0.86, wallT + 0.1, 20, 1, false, 0, Math.PI),
    pal.limeStuccoWhiteMat,
  )
  archRing.rotation.z = Math.PI / 2
  archRing.position.set(-hD * 0.5, baseY + 1.82, 0)
  westFacadeCutawayGrp.add(archRing)

  for (const sgn of [-1, 1]) {
    const dPivot = new THREE.Group()
    dPivot.position.set(-hD * 0.5 + 0.14, baseY, sgn * 0.7)
    dPivot.rotation.y = sgn * 1.18
    const dLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.065, 2.18, 0.68), pal.crimsonDoorMat)
    dLeaf.position.set(0, 1.09, -sgn * 0.34)
    dLeaf.castShadow = true
    dPivot.add(dLeaf)
    westFacadeCutawayGrp.add(dPivot)
  }
  exteriorShell.add(westFacadeCutawayGrp)

  // Front stone entrance steps.
  for (let s = 0; s < 3; s++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.15, 2.35), pal.stoneDressedMat)
    st.position.set(-hD * 0.5 - 0.42 - (2 - s) * 0.36, 0.075 + s * 0.15, 0)
    st.receiveShadow = true
    exteriorShell.add(st)
  }

  // East rear wall.
  const eastWall = createPerforatedWall({
    width: hW, height: wallH, thickness: wallT, mat: pal.wilandaTerracottaMat,
    openings: [
      { x: -3.6, y: 0.92, w: 1.08, h: 1.66 },
      { x: 3.6, y: 0.92, w: 1.08, h: 1.66 },
      { x: -3.6, y: 4.35, w: 1.08, h: 1.66 },
      { x: 3.6, y: 4.35, w: 1.08, h: 1.66 },
    ],
  })
  eastWall.rotation.y = Math.PI / 2
  eastWall.position.set(hD * 0.5, baseY, 0)
  exteriorShell.add(eastWall)

  for (const [wz, wy] of [[-3.6, 0.92], [3.6, 0.92], [-3.6, 4.35], [3.6, 4.35]] as Array<[number, number]>) {
    const win = createDutchShutterWindow(pal, 1.08, 1.66, wallT, 2.35, -2.35)
    win.rotation.y = Math.PI / 2
    win.position.set(hD * 0.5, baseY + wy, wz)
    exteriorShell.add(win)
  }

  // North gable wall + its door frame, upper door, window and gable vent are split into a shell group:
  // the wilanda-interior detail hides this group together with the roof shell so the live derived inspect
  // camera (which approaches from the inland north-east side) sees straight into both storeys.
  const northShellGrp = new THREE.Group()
  northShellGrp.name = "l1Model2NorthGableCutaway"

  // North and south load-bearing Wilanda brick gable walls.
  const northGable = createPerforatedWall({
    width: hD, height: wallH, gablePeakH: gableH, thickness: wallT, mat: pal.wilandaTerracottaMat,
    openings: [
      { x: -1.35, y: floor1H + 0.06, w: 1.26, h: 2.24 },
      { x: 2.05, y: 0.92, w: 1.08, h: 1.66 },
      { x: 0.0, y: wallH + 0.85, w: 0.82, h: 1.15, arched: true },
    ],
  })
  northGable.position.set(0, baseY, -hW * 0.5)
  northShellGrp.add(northGable)

  // Upper north crimson Dutch door with hollow three-piece stucco doorframe.
  const uDoorY = baseY + floor1H + 0.06
  for (const jx of [-1.35 - 0.63, -1.35 + 0.63]) {
    const dJamb = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.28, wallT + 0.08), pal.limeStuccoWhiteMat)
    dJamb.position.set(jx, uDoorY + 1.14, -hW * 0.5)
    northShellGrp.add(dJamb)
  }
  const dLintel = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, wallT + 0.1), pal.limeStuccoWhiteMat)
  dLintel.position.set(-1.35, uDoorY + 2.31, -hW * 0.5)
  const upperCrimsonLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.18, 0.065), pal.crimsonDoorMat)
  upperCrimsonLeaf.position.set(-0.82, uDoorY + 1.09, -hW * 0.5 + 0.44)
  upperCrimsonLeaf.rotation.y = 0.98
  northShellGrp.add(dLintel, upperCrimsonLeaf)

  const southGable = createPerforatedWall({
    width: hD, height: wallH, gablePeakH: gableH, thickness: wallT, mat: pal.wilandaTerracottaMat,
    openings: [
      { x: -2.0, y: 0.92, w: 1.08, h: 1.66 },
      { x: 2.0, y: 4.35, w: 1.08, h: 1.66 },
      { x: 0.0, y: wallH + 0.85, w: 0.82, h: 1.15, arched: true },
    ],
  })
  southGable.position.set(0, baseY, hW * 0.5)
  exteriorShell.add(southGable)

  const nWin = createDutchShutterWindow(pal, 1.08, 1.66, wallT, 2.35, -2.35)
  nWin.rotation.y = Math.PI
  nWin.position.set(2.05, baseY + 0.92, -hW * 0.5)
  const sWin1 = createDutchShutterWindow(pal, 1.08, 1.66, wallT, 2.4, -2.25)
  sWin1.position.set(-2.0, baseY + 0.92, hW * 0.5)
  const sWin2 = createDutchShutterWindow(pal, 1.08, 1.66, wallT, 2.3, -2.45)
  sWin2.position.set(2.0, baseY + 4.35, hW * 0.5)
  northShellGrp.add(nWin)
  exteriorShell.add(sWin1, sWin2)

  // Arched attic louver vents and white stucco gable raking copings.
  const gSlopeLen = Math.hypot(hD * 0.5, gableH)
  const gSlopeAng = Math.atan2(gableH, hD * 0.5)
  for (const zSgn of [-1, 1]) {
    const gz = zSgn * hW * 0.5
    const gableTarget = zSgn < 0 ? northShellGrp : exteriorShell
    const vRingGeo = new THREE.CylinderGeometry(0.46, 0.46, wallT + 0.08, 16, 1, false, 0, Math.PI)
    vRingGeo.rotateX(Math.PI / 2)
    vRingGeo.rotateZ(Math.PI / 2)
    const vRing = new THREE.Mesh(vRingGeo, pal.limeStuccoWhiteMat)
    vRing.position.set(0, baseY + wallH + 1.59, gz)
    gableTarget.add(vRing)
    for (let lv = 0; lv < 7; lv++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.025, 0.09), pal.darkTimberMat)
      slat.position.set(0, baseY + wallH + 0.95 + lv * 0.12, gz)
      slat.rotation.x = 0.42
      gableTarget.add(slat)
    }
    for (const xSgn of [-1, 1]) {
      const rake = new THREE.Mesh(new THREE.BoxGeometry(gSlopeLen + 0.22, 0.18, wallT + 0.12), pal.limeStuccoWhiteMat)
      rake.position.set(xSgn * hD * 0.25, baseY + wallH + gableH * 0.5 + 0.04, gz)
      rake.rotation.z = -xSgn * gSlopeAng
      gableTarget.add(rake)
    }
  }

  // White belt-course, eave cornice, corner pilasters and Dutch forged-iron wall-tie anchors.
  const beltCourse = new THREE.Mesh(new THREE.BoxGeometry(hD + 0.26, 0.24, hW + 0.26), pal.limeStuccoWhiteMat)
  beltCourse.position.y = baseY + floor1H
  const eaveCornice = new THREE.Mesh(new THREE.BoxGeometry(hD + 0.34, 0.22, hW + 0.34), pal.limeStuccoWhiteMat)
  eaveCornice.position.y = baseY + wallH
  exteriorShell.add(beltCourse, eaveCornice)

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.58, wallH + 0.12, 0.58), pal.limeStuccoWhiteMat)
      pil.position.set(sx * hD * 0.5, baseY + wallH * 0.5, sz * hW * 0.5)
      pil.castShadow = true
      exteriorShell.add(pil)
    }
  }
  for (const az of [-5.1, -1.9, 1.9, 5.1]) {
    const tieBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.58, 0.06), pal.ironForgedMat)
    tieBar.position.set(-hD * 0.5 - 0.24, baseY + floor1H + 0.02, az)
    const boltBoss = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), pal.ironForgedMat)
    boltBoss.position.set(-hD * 0.5 - 0.25, baseY + floor1H + 0.02, az)
    exteriorShell.add(tieBar, boltBoss)
  }

  // Exterior north teak staircase to the second-storey door.
  const stairGrp = new THREE.Group()
  const landY = baseY + floor1H
  const landing = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.16, 2.25), pal.teakPlankMat)
  landing.position.set(-1.35, landY, -hW * 0.5 - 1.32)
  landing.castShadow = true
  stairGrp.add(landing)
  for (const lx of [-2.45, -0.25]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, landY, 0.16), pal.darkTimberMat)
    post.position.set(lx, landY * 0.5, -hW * 0.5 - 2.3)
    post.castShadow = true
    stairGrp.add(post)
  }
  const numSteps = 14
  for (let i = 0; i < numSteps; i++) {
    const f = i / numSteps
    const sx = -5.15 + f * 2.7
    const sy = 0.22 + f * (landY - 0.18)
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.075, 1.42), pal.teakPlankMat)
    tread.position.set(sx, sy, -hW * 0.5 - 1.32)
    tread.castShadow = true
    const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.92, 8), pal.limeStuccoWhiteMat)
    bal.position.set(sx, sy + 0.46, -hW * 0.5 - 1.96)
    stairGrp.add(tread, bal)
  }
  stairGrp.add(createRopeCylinder(
    new THREE.Vector3(-5.25, 1.15, -hW * 0.5 - 1.96),
    new THREE.Vector3(-2.45, landY + 0.92, -hW * 0.5 - 1.96),
    0.045,
    pal.teakPlankMat,
  ))
  exteriorShell.add(stairGrp)
  exteriorShell.add(northShellGrp)
  house.add(exteriorShell)

  // 3. Full two-storey 3D interior (ground trade hall + upper Opperhoofd council and chart room).
  const interiorGrp = new THREE.Group()
  interiorGrp.name = "l1Model2HouseInterior"

  const groundSlab = new THREE.Mesh(new THREE.BoxGeometry(hD - 0.5, 0.08, hW - 0.5), pal.herringboneFloorMat)
  groundSlab.position.y = baseY + 0.04
  groundSlab.receiveShadow = true
  interiorGrp.add(groundSlab)

  for (let jz = -5.2; jz <= 5.2; jz += 1.04) {
    const joist = new THREE.Mesh(new THREE.BoxGeometry(hD - 0.46, 0.24, 0.16), pal.darkTimberMat)
    joist.position.set(0, baseY + floor1H - 0.16, jz)
    joist.castShadow = true
    interiorGrp.add(joist)
  }
  for (let fx = -hD * 0.5 + 0.42; fx <= hD * 0.5 - 0.42; fx += 0.3) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.06, hW - 0.52), pal.teakPlankMat)
    plank.position.set(fx, baseY + floor1H, 0)
    plank.receiveShadow = true
    interiorGrp.add(plank)
  }

  // Ground-floor cargo: iron-strapped VOC chests, deerskin bales, Delftware jars and beam scale.
  for (const [cx, cy, cz] of [[2.1, 0.42, -3.8], [2.1, 0.42, -2.5], [2.1, 1.06, -3.2], [2.0, 0.42, 3.2], [2.0, 0.42, 4.4]]) {
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.64, 0.72), pal.teakPlankMat)
    chest.position.set(cx, baseY + cy, cz)
    chest.castShadow = true
    const strap = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.66, 0.06), pal.ironForgedMat)
    strap.position.copy(chest.position)
    interiorGrp.add(chest, strap)
  }
  for (let t = 0; t < 3; t++) {
    const bale = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.38, 0.64), pal.hideMat)
    bale.position.set(-1.6, baseY + 0.27 + t * 0.39, -4.1)
    bale.castShadow = true
    interiorGrp.add(bale)
  }
  for (const [jx, jz] of [[-1.5, 3.6], [-0.9, 4.1], [-1.7, 4.3]]) {
    const jar = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), pal.delftBlueMat)
    jar.scale.y = 1.32
    jar.position.set(jx, baseY + 0.36, jz)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 10), pal.limeStuccoWhiteMat)
    neck.position.set(jx, baseY + 0.68, jz)
    interiorGrp.add(jar, neck)
  }
  const scaleStand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.15, 10), pal.darkTimberMat)
  scaleStand.position.set(0.2, baseY + 1.12, -1.2)
  const scaleArm = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.55, 8), pal.bronzeMat)
  scaleArm.rotation.x = Math.PI / 2
  scaleArm.position.set(0.2, baseY + 2.08, -1.2)
  interiorGrp.add(scaleStand, scaleArm)
  for (const pz of [-1.92, -0.48]) {
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.05, 12), pal.bronzeMat)
    pan.position.set(0.2, baseY + 1.18, pz)
    interiorGrp.add(pan)
  }

  // Upper floor Opperhoofd council and chart room.
  const uFloorY = baseY + floor1H + 0.03
  const councilTable = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.09, 4.55), pal.darkTimberMat)
  councilTable.position.set(0.15, uFloorY + 0.8, 0.65)
  councilTable.castShadow = true
  interiorGrp.add(councilTable)

  for (const tx of [-0.58, 0.88]) {
    for (const tz of [-1.35, 2.65]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.78, 10), pal.darkTimberMat)
      leg.position.set(tx, uFloorY + 0.4, tz)
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), pal.darkTimberMat)
      bulb.position.set(tx, uFloorY + 0.52, tz)
      interiorGrp.add(leg, bulb)
    }
  }
  for (const cz of [-0.85, 0.65, 2.15]) {
    for (const side of [-1, 1]) {
      const chair = new THREE.Group()
      chair.position.set(0.15 + side * 1.22, uFloorY, cz)
      chair.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.48), pal.crimsonDoorMat)
      seat.position.y = 0.46
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.62, 0.05), pal.darkTimberMat)
      back.position.set(0, 0.78, -0.22)
      chair.add(seat, back)
      for (const [lx, lz] of [[-0.21, -0.2], [0.21, -0.2], [-0.21, 0.2], [0.21, 0.2]]) {
        const cLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.022, 0.46, 6), pal.darkTimberMat)
        cLeg.position.set(lx, 0.23, lz)
        chair.add(cLeg)
      }
      interiorGrp.add(chair)
    }
  }

  // Brass-meridian terrestrial navigation globe, unrolled sea chart, ledger book and candlestick.
  const globeGrp = new THREE.Group()
  globeGrp.position.set(0.15, uFloorY + 0.85, -0.55)
  const gBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.08, 12), pal.darkTimberMat)
  gBase.position.y = 0.04
  const gSphere = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 14), pal.globeMat)
  gSphere.position.y = 0.36
  gSphere.rotation.z = 0.41
  const gMeridian = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.018, 8, 28), pal.goldLeafMat)
  gMeridian.position.y = 0.36
  const gHorizon = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.022, 6, 28), pal.darkTimberMat)
  gHorizon.rotation.x = Math.PI / 2
  gHorizon.position.y = 0.36
  globeGrp.add(gBase, gSphere, gMeridian, gHorizon)
  interiorGrp.add(globeGrp)

  const seaChart = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.012, 1.18), pal.seaChartMat)
  seaChart.position.set(0.18, uFloorY + 0.855, 1.05)
  const ledger = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.48), pal.crimsonDoorMat)
  ledger.position.set(-0.22, uFloorY + 0.88, 2.05)
  ledger.rotation.y = 0.24
  const candleStick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 0.26, 10), pal.goldLeafMat)
  candleStick.position.set(0.42, uFloorY + 0.98, 1.95)
  interiorGrp.add(seaChart, ledger, candleStick)

  // 4. Exposed Dutch collar-beam and king-post timber roof trusses.
  const trussGrp = new THREE.Group()
  const eaveY = baseY + wallH
  for (let tz = -4.8; tz <= 4.8; tz += 2.4) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(hD - 0.3, 0.2, 0.18), pal.darkTimberMat)
    tie.position.set(0, eaveY + 0.05, tz)
    const collar = new THREE.Mesh(new THREE.BoxGeometry(hD * 0.54, 0.16, 0.15), pal.darkTimberMat)
    collar.position.set(0, eaveY + gableH * 0.48, tz)
    const king = new THREE.Mesh(new THREE.BoxGeometry(0.16, gableH * 0.96, 0.16), pal.darkTimberMat)
    king.position.set(0, eaveY + gableH * 0.5, tz)
    const rL = createRopeCylinder(new THREE.Vector3(-hD * 0.5, eaveY, tz), new THREE.Vector3(0, eaveY + gableH, tz), 0.085, pal.darkTimberMat)
    const rR = createRopeCylinder(new THREE.Vector3(hD * 0.5, eaveY, tz), new THREE.Vector3(0, eaveY + gableH, tz), 0.085, pal.darkTimberMat)
    trussGrp.add(tie, collar, king, rL, rR)
  }
  const ridgePole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, hW + 0.5), pal.darkTimberMat)
  ridgePole.position.set(0, eaveY + gableH, 0)
  trussGrp.add(ridgePole)
  interiorGrp.add(trussGrp)
  house.add(interiorGrp)

  // 5. Split Dutch pantile roof shell (hidden while the wilanda-interior detail 1-8 is active).
  const roofShell = new THREE.Group()
  roofShell.name = "l1Model2RoofShell"
  const slopeLen = Math.hypot(hD * 0.5 + 0.45, gableH + 0.18)
  const slopeAng = Math.atan2(gableH + 0.18, hD * 0.5 + 0.45)
  const rSpanZ = hW + 0.85
  for (const sgn of [-1, 1]) {
    const sheathing = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.08, rSpanZ), pal.darkTimberMat)
    sheathing.position.set(sgn * (hD * 0.25 + 0.15), eaveY + gableH * 0.5, 0)
    sheathing.rotation.z = -sgn * slopeAng
    sheathing.castShadow = true
    roofShell.add(sheathing)
  }
  const pCols = 32
  const pGeo = new THREE.CylinderGeometry(0.062, 0.062, slopeLen + 0.08, 7, 1, false, 0, Math.PI)
  pGeo.rotateZ(Math.PI / 2)
  const pInst = new THREE.InstancedMesh(pGeo, pal.dutchPantileMat, pCols * 2)
  pInst.castShadow = true
  const pDummy = new THREE.Object3D()
  let pIdx = 0
  for (const sgn of [-1, 1]) {
    for (let c = 0; c < pCols; c++) {
      const tz = -rSpanZ * 0.485 + (c / (pCols - 1)) * (rSpanZ * 0.97)
      pDummy.position.set(sgn * (hD * 0.25 + 0.15), eaveY + gableH * 0.5 + 0.06, tz)
      pDummy.rotation.set(0, 0, -sgn * slopeAng)
      pDummy.updateMatrix()
      pInst.setMatrixAt(pIdx++, pDummy.matrix)
    }
  }
  pInst.count = pIdx
  pInst.instanceMatrix.needsUpdate = true
  pInst.computeBoundingSphere()
  roofShell.add(pInst)
  const ridgeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, rSpanZ + 0.15, 10), pal.limeStuccoWhiteMat)
  ridgeCap.rotation.x = Math.PI / 2
  ridgeCap.position.set(0, eaveY + gableH + 0.14, 0)
  roofShell.add(ridgeCap)
  house.add(roofShell)

  // Self-merge the cutaway shell groups before tagging detailHideOn so they stay compact when parts are protected.
  mergeSubtreeByMaterial(westFacadeCutawayGrp, null)
  mergeSubtreeByMaterial(northShellGrp, null)
  mergeSubtreeByMaterial(roofShell, null)
  northShellGrp.userData.detailHideOn = L1_MODEL2.cutawayDetailKey
  roofShell.userData.detailHideOn = L1_MODEL2.cutawayDetailKey
  mergeSubtreeByMaterial(exteriorShell, null)
  mergeSubtreeByMaterial(interiorGrp, null)

  site.add(house)
  return { house, exteriorShell, interiorGrp, roofShell, westCutawayGrp: westFacadeCutawayGrp }
}

// --- Armed Dutch VOC jacht (moored alongside the T-head jetty, waterline on the live water plane) ---

type JachtBuild = { ship: THREE.Group; shipPlace: THREE.Group }

function buildArmedDutchVOCJacht(root: THREE.Group, pal: Model2Palette): JachtBuild {
  const shipPlace = new THREE.Group()
  shipPlace.name = "l1Model2JachtPlacement"
  shipPlace.position.set(toLocalX(L1_MODEL2.shipModel.x), WATER_LOCAL_Y, toLocalZ(L1_MODEL2.shipModel.z))
  shipPlace.rotation.y = L1_MODEL2.shipModel.rotY
  shipPlace.scale.setScalar(S)

  const ship = new THREE.Group()
  ship.name = "l1Model2Jacht"

  const hullL = 20.4
  const beam = 5.4

  // Lofted parametric Dutch carvel hull.
  const stCount = 28
  const prCount = 18
  const verts: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  const jachtSection = (u: number, v: number): { x: number; y: number; z: number } => {
    const x = (u - 0.5) * hullL
    const bowTap = u > 0.56 ? Math.pow(Math.cos(((u - 0.56) / 0.44) * (Math.PI * 0.48)), 0.72) : 1.0
    const sternTap = u < 0.34 ? 0.62 + 0.38 * Math.sin((u / 0.34) * (Math.PI * 0.5)) : 1.0
    const halfB = beam * 0.5 * bowTap * sternTap
    const sternRise = Math.pow(Math.max(0, 0.44 - u) / 0.44, 1.75) * 1.95
    const bowRise = Math.pow(Math.max(0, u - 0.6) / 0.4, 1.6) * 1.18
    const sheerY = 1.98 + sternRise + bowRise
    const keelY = -1.42 + Math.pow(Math.max(0, u - 0.8) / 0.2, 1.8) * 1.18
    const side = v < 0.5 ? -1 : 1
    const s = Math.abs(v - 0.5) * 2.0
    const wCurve = s < 0.74 ? Math.sin((s / 0.74) * (Math.PI * 0.5)) : 1.0 - (s - 0.74) * 0.28
    return { x, y: keelY + Math.pow(s, 0.85) * (sheerY - keelY), z: side * halfB * wCurve }
  }

  for (let iu = 0; iu <= stCount; iu++) {
    const u = iu / stCount
    for (let iv = 0; iv <= prCount; iv++) {
      const v = iv / prCount
      const p = jachtSection(u, v)
      verts.push(p.x, p.y, p.z)
      uvs.push(u * 6, v * 4)
    }
  }
  for (let iu = 0; iu < stCount; iu++) {
    for (let iv = 0; iv < prCount; iv++) {
      const a = iu * (prCount + 1) + iv
      const b = a + (prCount + 1)
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }

  const hullGeo = new THREE.BufferGeometry()
  hullGeo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3))
  hullGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2))
  hullGeo.setIndex(indices)
  hullGeo.computeVertexNormals()

  const hullMesh = new THREE.Mesh(hullGeo, pal.hullMat)
  hullMesh.castShadow = true
  hullMesh.receiveShadow = true
  ship.add(hullMesh)

  // Longitudinal oak wales along the hull sides.
  for (const side of [-1, 1]) {
    for (const sf of [0.58, 0.78, 0.98]) {
      const pts: THREE.Vector3[] = []
      for (let iu = 0; iu <= 24; iu++) {
        const p = jachtSection(iu / 24, 0.5 + side * 0.5 * sf)
        pts.push(new THREE.Vector3(p.x, p.y, p.z + side * 0.03))
      }
      const wale = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 26, sf > 0.9 ? 0.072 : 0.052, 6, false),
        pal.darkTimberMat,
      )
      ship.add(wale)
    }
  }

  // Hull-contoured planked weather deck.
  const deckShape = new THREE.Shape()
  for (let iu = 0; iu <= 24; iu++) {
    const u = iu / 24
    const p = jachtSection(u, 0.86)
    if (iu === 0) deckShape.moveTo(p.x, p.z)
    else deckShape.lineTo(p.x, p.z)
  }
  for (let iu = 24; iu >= 0; iu--) {
    const u = iu / 24
    const p = jachtSection(u, 0.14)
    deckShape.lineTo(p.x, p.z)
  }
  deckShape.closePath()
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.1, bevelEnabled: false })
  deckGeo.rotateX(Math.PI / 2)
  const deck = new THREE.Mesh(deckGeo, pal.teakPlankMat)
  deck.position.set(0, 1.94, 0)
  deck.receiveShadow = true
  ship.add(deck)

  // Slatted wooden cargo hatch grating.
  const hatch = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 1.95), pal.darkTimberMat)
  hatch.position.set(1.2, 2.02, 0)
  ship.add(hatch)
  for (let hx = -1.1; hx <= 1.1; hx += 0.24) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.8), pal.teakPlankMat)
    slat.position.set(1.2 + hx, 2.15, 0)
    ship.add(slat)
  }

  // Anchor capstan with bars, bow catheads and iron fluke anchor.
  const capstan = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.82, 10), pal.darkTimberMat)
  capstan.position.set(4.1, 2.3, 0)
  ship.add(capstan)
  for (let b = 0; b < 6; b++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.05, 0.05), pal.teakPlankMat)
    bar.position.set(4.1, 2.62, 0)
    bar.rotation.y = (b / 6) * Math.PI
    ship.add(bar)
  }
  for (const sgn of [-1, 1]) {
    const cathead = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.25), pal.darkTimberMat)
    cathead.position.set(7.8, 2.75, sgn * 1.72)
    ship.add(cathead)
  }
  const anchorShank = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.45, 8), pal.ironForgedMat)
  anchorShank.position.set(7.8, 1.5, -2.18)
  const anchorArc = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.045, 8, 14, Math.PI), pal.ironForgedMat)
  anchorArc.rotation.z = Math.PI
  anchorArc.position.set(7.8, 1.08, -2.18)
  ship.add(anchorShank, anchorArc)

  // Ornate Dutch high transom stern, gilded taffrail, stern windows and lantern.
  const sternGrp = new THREE.Group()
  const qCabin = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.85, 3.25), pal.teakPlankMat)
  qCabin.position.set(-6.8, 2.82, 0)
  qCabin.castShadow = true
  const transomPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.95, 3.32), pal.crimsonDoorMat)
  transomPlate.position.set(-hullL * 0.49, 2.15, 0)
  const goldTaffrail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.85, 3.42), pal.goldLeafMat)
  goldTaffrail.position.set(-hullL * 0.495, 3.92, 0)
  sternGrp.add(qCabin, transomPlate, goldTaffrail)
  for (const wz of [-0.95, 0.0, 0.95]) {
    const sWin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, 0.58), pal.crownGlassMat)
    sWin.position.set(-hullL * 0.495, 3.05, wz)
    const sFrame = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.86, 0.66), pal.goldLeafMat)
    sFrame.position.set(-hullL * 0.492, 3.05, wz)
    sternGrp.add(sFrame, sWin)
  }
  const sternLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.46, 8), pal.sternLanternMat)
  sternLantern.position.set(-hullL * 0.52, 4.65, 0)
  sternGrp.add(sternLantern)
  const rudder = new THREE.Mesh(new THREE.BoxGeometry(1.05, 3.7, 0.14), pal.darkTimberMat)
  rudder.position.set(-hullL * 0.53, 0.3, 0)
  sternGrp.add(rudder)
  ship.add(sternGrp)

  // Six recessed broadside gunports with crimson lids and bronze naval cannons.
  const gunsGrp = new THREE.Group()
  for (const side of [-1, 1]) {
    for (const gx of [-2.2, 0.6, 3.4]) {
      const p = jachtSection(gx / hullL + 0.5, side < 0 ? 0.15 : 0.85)
      const gPort = new THREE.Group()
      gPort.position.set(gx, 1.45, p.z)
      const hole = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.54, 0.26), pal.ironForgedMat)
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.52, 0.06), pal.crimsonDoorMat)
      lid.position.set(0, 0.44, side * 0.2)
      lid.rotation.x = -side * 0.92
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.13, 1.22, 12), pal.bronzeMat)
      cannon.rotation.x = side * (Math.PI / 2 - 0.05)
      cannon.position.set(0, -0.05, side * 0.35)
      gPort.add(hole, lid, cannon)
      gunsGrp.add(gPort)
    }
  }
  ship.add(gunsGrp)

  // Square-rigged foremast and mainmast, deadeyes, ratlines and VOC ensign.
  const rigGrp = new THREE.Group()

  const buildEuropeanMast = (mx: number, deckY: number, mastH: number, hullHalfW: number, sailW: number, sailH: number): THREE.Group => {
    const mGrp = new THREE.Group()
    mGrp.position.set(mx, deckY, 0)

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, mastH, 14), pal.darkTimberMat)
    mast.position.y = mastH * 0.5
    mast.castShadow = true
    mGrp.add(mast)

    const topY = mastH * 0.76
    const crows = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.54, 0.14, 12), pal.teakPlankMat)
    crows.position.y = topY
    mGrp.add(crows)

    for (const side of [-1, 1]) {
      const cw = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.34), pal.darkTimberMat)
      cw.position.set(0, 0.2, side * (hullHalfW + 0.12))
      mGrp.add(cw)
      const sTop = new THREE.Vector3(0, topY - 0.12, side * 0.16)
      const bots: THREE.Vector3[] = []
      for (let s = 0; s < 4; s++) {
        const sx = (s - 1.5) * 0.58
        const sz = side * (hullHalfW + 0.22)
        for (const dy of [0.28, 0.54]) {
          const de = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.045, 10), pal.darkTimberMat)
          de.rotation.z = Math.PI / 2
          de.position.set(sx, dy, sz)
          mGrp.add(de)
        }
        const bp = new THREE.Vector3(sx, 0.56, sz)
        bots.push(bp)
        mGrp.add(createRopeCylinder(bp, sTop, 0.017, pal.hempRopeMat))
      }
      for (let r = 1; r < 15; r++) {
        const f = r / 15
        const p0 = bots[0].clone().lerp(sTop, f)
        const p1 = bots[3].clone().lerp(sTop, f)
        if (p0.distanceTo(p1) > 0.12) mGrp.add(createRopeCylinder(p0, p1, 0.009, pal.hempRopeMat))
      }
    }

    const yardY = mastH * 0.68
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, sailW + 0.7, 10), pal.darkTimberMat)
    yard.rotation.x = Math.PI / 2
    yard.rotation.y = 0.22
    yard.position.set(0.22, yardY, 0)
    mGrp.add(yard)

    const sGeo = new THREE.PlaneGeometry(sailW, sailH, 14, 14)
    sGeo.rotateY(Math.PI / 2)
    const sp = sGeo.attributes.position
    for (let i = 0; i < sp.count; i++) {
      const u = sp.getZ(i) / sailW + 0.5
      const v = sp.getY(i) / sailH + 0.5
      const belly = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * (sailW * 0.18)
      sp.setX(i, belly)
    }
    sGeo.computeVertexNormals()
    const sail = new THREE.Mesh(sGeo, pal.sailMat)
    sail.position.set(0.32, yardY - sailH * 0.5, 0)
    sail.rotation.y = 0.22
    sail.castShadow = true
    mGrp.add(sail)
    return mGrp
  }

  rigGrp.add(buildEuropeanMast(0.4, 1.88, 13.8, 2.55, 6.2, 5.4))
  rigGrp.add(buildEuropeanMast(5.6, 2.05, 10.6, 2.05, 4.6, 4.1))

  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.14, 6.2, 10), pal.darkTimberMat)
  bowsprit.position.set(11.2, 3.85, 0)
  bowsprit.rotation.z = -1.1
  rigGrp.add(bowsprit)
  rigGrp.add(createRopeCylinder(new THREE.Vector3(0.4, 12.4, 0), new THREE.Vector3(5.6, 4.2, 0), 0.02, pal.hempRopeMat))
  rigGrp.add(createRopeCylinder(new THREE.Vector3(5.6, 10.1, 0), new THREE.Vector3(12.8, 4.4, 0), 0.02, pal.hempRopeMat))

  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 3.8, 8), pal.darkTimberMat)
  flagPole.position.set(-10.1, 5.65, 0)
  flagPole.rotation.z = 0.24
  rigGrp.add(flagPole)

  const flagGeo = new THREE.PlaneGeometry(2.35, 1.48, 14, 10)
  const fp = flagGeo.attributes.position
  for (let i = 0; i < fp.count; i++) {
    const fx = fp.getX(i)
    const pinFactor = Math.max(0, (1.175 - fx) / 2.35)
    fp.setZ(i, Math.sin(fx * 3.1) * 0.09 * pinFactor)
  }
  flagGeo.computeVertexNormals()
  const flagMesh = new THREE.Mesh(flagGeo, pal.flagMat)
  flagMesh.position.set(-11.45, 6.85, 0)
  rigGrp.add(flagMesh)

  ship.add(rigGrp)

  mergeSubtreeByMaterial(ship, null)
  shipPlace.add(ship)
  root.add(shipPlace)
  return { ship, shipPlace }
}

// --- Tropical courtyard trees + mooring hawsers ---

function buildModel2Trees(site: THREE.Group, pal: Model2Palette): void {
  const treeMats = { darkTimberMat: pal.darkTimberMat } as unknown as LandmarkMaterials
  addBanyanCanopy(site, 17.5, 1.6, -13.8, treeMats, 1.35, "chamchuri")
  addBanyanCanopy(site, 18.6, 1.6, -0.5, treeMats, 1.22, "chamchuri")
  addBanyanCanopy(site, 18.2, 1.6, 14.2, treeMats, 1.42, "chamchuri")
}

function buildMooringHawsers(root: THREE.Group, pal: Model2Palette): void {
  const bollardY = toLocalY(1.28 + 0.55)
  const shipRailY = WATER_LOCAL_Y + S * 2.35
  const hawsers: Array<[THREE.Vector3, THREE.Vector3]> = [
    [new THREE.Vector3(toLocalX(-10.0), bollardY, toLocalZ(-5.2)), new THREE.Vector3(toLocalX(-12.6), shipRailY, toLocalZ(-7.6))],
    [new THREE.Vector3(toLocalX(-10.0), bollardY, toLocalZ(3.0)), new THREE.Vector3(toLocalX(-12.6), shipRailY, toLocalZ(6.8))],
  ]
  for (const [pA, pB] of hawsers) {
    const mid = pA.clone().lerp(pB, 0.5)
    mid.y -= 0.55
    const hawser = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([pA, mid, pB]), 16, 0.028, 6, false),
      pal.hempRopeMat,
    )
    root.add(hawser)
  }
}

// --- Entry point ---

export function buildModel2BaanHollanda(root: THREE.Group, parts: PartsMap): void {
  const pal = createModel2Palette()

  const site = new THREE.Group()
  site.name = "l1Model2Site"
  site.position.set(OFFSET_X, SITE_Y, OFFSET_Z)
  site.scale.setScalar(S)
  root.add(site)

  // Ground is shaped by the terrain-conforming L1 site cap in groundDetail.ts (no pad box, skirt or slab).
  const waterfront = buildWaterfrontRailAndCrane(site, pal)
  const steleRoot = buildVOCCommemorativeMonument(site, pal)
  const trench = buildExcavatedVOCFoundations(site, pal)
  const houseParts = buildWilandaFactorijHouse(site, pal)
  buildModel2Trees(site, pal)

  const jacht = buildArmedDutchVOCJacht(root, pal)
  buildMooringHawsers(root, pal)

  addPart(parts, "museum", houseParts.house)
  addPart(parts, "warehouse", trench)
  addPart(parts, "excavation", trench)
  addPart(parts, "vocship", jacht.ship)
  addPart(parts, "jachtRig", jacht.ship)
  addPart(parts, "pierRail", waterfront.railGrp, waterfront.jettyGrp)
  addPart(parts, "vocStele", steleRoot)
  addPart(parts, "houseInterior", houseParts.interiorGrp)
}