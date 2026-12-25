// L0 Japanese Village — model-1-third real-village layout (work5 integration).
// Coordinates are root-local inside buildJapaneseVillage (root at 148, getTerrainHeight(152,152), 152, rotY 0.12).
// Model metres are scaled by 0.55 into live diorama units. The model courtyard ground y=1.60 maps to live
// terrain (local GROUND_TOP=0.0); the ground surface is shaped in groundDetail as a terrain-conforming site cap
// with no pad box or skirt. The bank-edge revetment follows the natural bank line and extends below live water.
// The shuinsen sits with its waterline on the live water plane and moors alongside the pontoon with gangplank/hawsers.
// No standalone model-1 UI/controls/sky/water/ground plane/lights are ported. The open-air granite stele carries the
// real monument's single vertical Japanese inscription on its texture only (explicit user override); every other
// string, comment, sign and exhibit label in L0 stays Thai/English/Latin.
import * as THREE from "three"
import { hash2, fbm } from "./noise"
import { mergeSubtreeByMaterial } from "./merge"
import { getTerrainHeight } from "./riverSDF"
import { addBanyanCanopy, type LandmarkMaterials } from "./landmarks"

type PartsMap = Record<string, THREE.Object3D[]>

export const L0_MODEL1 = {
  scale: 0.55,
  root: { x: 148, z: 152, rotY: 0.12 },
  groundTop: 0,
  offsetX: 2.7 - 0.55 * 0.35,
  offsetZ: 0,
  siteY: 0 - 0.55 * 1.6,
  bankAngle: Math.atan(0.081),
  pierDropModel: -1.729,
  shipModel: { x: -14.6, z: 0.6, rotY: Math.PI / 2 },
  fireState: "L0-3",
  cutawayDetailKey: "0-7",
  modernHideOn: "0-3",
  partIds: ["settlement", "stele", "ship", "pier", "godown", "godownInterior", "shuinsenRig", "shuinsenHull"],
  detailKeys: [
    "waterfront-pier",
    "stele-epigraphy",
    "godown-joinery",
    "godown-interior",
    "shuinsen-rigging",
    "shuinsen-hull-cannons",
  ],
} as const

const S = L0_MODEL1.scale
const GROUND_TOP = L0_MODEL1.groundTop
const SITE_Y = L0_MODEL1.siteY
const OFFSET_X = L0_MODEL1.offsetX
const OFFSET_Z = L0_MODEL1.offsetZ
const PIER_DROP_MODEL = L0_MODEL1.pierDropModel
const ROOT_Y = getTerrainHeight(152, 152)
const COS_R = Math.cos(0.12)
const SIN_R = Math.sin(0.12)
const WATER_LOCAL_Y = -ROOT_Y

function l0GroundY(lx: number, lz: number): number {
  const wx = 148 + lx * COS_R + lz * SIN_R
  const wz = 152 - lx * SIN_R + lz * COS_R
  return getTerrainHeight(wx, wz) - ROOT_Y
}

function toLocalX(mx: number): number { return OFFSET_X + S * mx }
function toLocalZ(mz: number): number { return OFFSET_Z + S * mz }
function toLocalY(my: number): number { return SITE_Y + S * my }
function localToSiteModelY(ly: number): number { return (ly - SITE_Y) / S }

function localTerrainMin(x0: number, x1: number, z0: number, z1: number, step = 1.2): number {
  let m = Infinity
  for (let x = x0; x <= x1 + 1e-6; x += step) {
    for (let z = z0; z <= z1 + 1e-6; z += step) m = Math.min(m, l0GroundY(Math.min(x, x1), Math.min(z, z1)))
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

// --- Procedural PBR / epigraphy textures ported from model-1 (Thai and English only) ---

function createSingleBrickGrainMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const SZ = 256
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  diffC.width = bumpC.width = SZ
  diffC.height = bumpC.height = SZ
  const dCtx = require2d(diffC)
  const bCtx = require2d(bumpC)
  dCtx.fillStyle = "#b96446"
  dCtx.fillRect(0, 0, SZ, SZ)
  bCtx.fillStyle = "#909090"
  bCtx.fillRect(0, 0, SZ, SZ)
  for (let i = 0; i < 1800; i++) {
    const x = hash2(i, 1.3) * SZ
    const y = hash2(i, 7.9) * SZ
    const w = 2 + hash2(i, 3.4) * 7
    const h = 1 + hash2(i, 5.1) * 2.5
    const dark = hash2(i, 9.2) > 0.45
    dCtx.fillStyle = dark ? "rgba(68, 30, 18, 0.24)" : "rgba(218, 138, 98, 0.22)"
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

function createWoodMaps(baseHex = "#6d472c", plankLines = true): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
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

// Real monument: a single vertical column of dark chiselled Japanese characters on a rough granite face.
// Vertical characters are written top-to-bottom with each glyph upright, as on the actual stele.
const STELE_INSCRIPTION = ["\u30a2", "\u30e6", "\u30bf", "\u30e4", "\u65e5", "\u672c", "\u4eba", "\u753a", "\u8de1"]
// Canvas font stacks are resolved by the browser only, so this face must rely on installed CJK serif faces
// (the web app does not load a CJK webfont). Bold cuts are preferred, then regular fallbacks.
const STELE_JP_FAMILIES = '"Noto Serif CJK JP", "Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", "MS Mincho", "Noto Sans CJK JP", serif'

function createSteleEpigraphyMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const W = 1024, H = 1024
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  const roughC = document.createElement("canvas")
  diffC.width = bumpC.width = roughC.width = W
  diffC.height = bumpC.height = roughC.height = H
  const dCtx = require2d(diffC)
  const bCtx = require2d(bumpC)
  const rCtx = require2d(roughC)
  // Dark grey rough-hewn granite: mottled mineral albedo with cool and warm flecks.
  dCtx.fillStyle = "#515559"
  dCtx.fillRect(0, 0, W, H)
  bCtx.fillStyle = "#c8c8c8"
  bCtx.fillRect(0, 0, W, H)
  rCtx.fillStyle = "#c0c0c0"
  rCtx.fillRect(0, 0, W, H)
  const grad = dCtx.createLinearGradient(0, 0, 0, H)
  grad.addColorStop(0, "rgba(120, 126, 132, 0.20)")
  grad.addColorStop(0.45, "rgba(44, 46, 49, 0.0)")
  grad.addColorStop(1, "rgba(24, 26, 29, 0.26)")
  dCtx.fillStyle = grad
  dCtx.fillRect(0, 0, W, H)
  for (let i = 0; i < 9000; i++) {
    const x = hash2(i, 1.9) * W
    const y = hash2(i, 4.7) * H
    const sz = 0.8 + hash2(i, 8.2) * 3.4
    const kind = hash2(i, 3.3)
    const lite = kind > 0.55
    dCtx.fillStyle = lite
      ? (kind > 0.8 ? "rgba(150, 140, 126, 0.20)" : "rgba(172, 178, 184, 0.18)")
      : "rgba(14, 16, 18, 0.28)"
    dCtx.fillRect(x, y, sz, sz)
    bCtx.fillStyle = lite ? "rgba(236, 236, 236, 0.22)" : "rgba(150, 150, 150, 0.26)"
    bCtx.fillRect(x, y, sz, sz)
    rCtx.fillStyle = lite ? "rgba(90, 90, 90, 0.16)" : "rgba(255, 255, 255, 0.14)"
    rCtx.fillRect(x, y, sz, sz)
  }
  // Broad chisel drag marks left on the rough-hewn face.
  for (let i = 0; i < 60; i++) {
    const x0 = hash2(i, 11.3) * W
    const y0 = hash2(i, 13.7) * H
    const len = 60 + hash2(i, 17.1) * 220
    const ang = (hash2(i, 19.9) - 0.5) * 0.9 + Math.PI * 0.5
    const x1 = x0 + Math.cos(ang) * len
    const y1 = y0 + Math.sin(ang) * len
    dCtx.strokeStyle = "rgba(20, 22, 24, 0.10)"
    dCtx.lineWidth = 1.5 + hash2(i, 23.3) * 3
    dCtx.beginPath()
    dCtx.moveTo(x0, y0)
    dCtx.lineTo(x1, y1)
    dCtx.stroke()
    bCtx.strokeStyle = "rgba(120, 120, 120, 0.22)"
    bCtx.lineWidth = 2 + hash2(i, 29.1) * 4
    bCtx.beginPath()
    bCtx.moveTo(x0, y0)
    bCtx.lineTo(x1, y1)
    bCtx.stroke()
  }
  // Vertical column of chiselled characters, top-to-bottom, centred on the face. The 1024 x 1024 canvas
  // maps to the 0.70 m wide x 2.5 m tall front face, so canvas pixels are 3.57x coarser horizontally than
  // vertically; glyphs are drawn with a horizontal stretch (FACE_ASPECT) so each character is world-square,
  // matching the real monument's column (~0.20 m wide glyphs, ~0.23 m pitch, spanning ~83% of face height).
  const cx = W * 0.5
  const glyphH = 94
  const colTop = 87
  // Canvas pixels are 3.5714x coarser horizontally (0.70 m across W) than vertically (2.5 m across H).
  const glyphSx = 2.5 / 0.70
  const glyphFont = `700 86px ${STELE_JP_FAMILIES}`
  dCtx.font = bCtx.font = rCtx.font = glyphFont
  dCtx.textAlign = bCtx.textAlign = rCtx.textAlign = "center"
  dCtx.textBaseline = bCtx.textBaseline = rCtx.textBaseline = "middle"
  STELE_INSCRIPTION.forEach((ch, idx) => {
    const gy = colTop + glyphH * (idx + 0.5)
    // Raised lip around the groove in the bump map, then a deep V-cut channel.
    bCtx.save()
    bCtx.translate(cx, gy)
    bCtx.scale(glyphSx, 1)
    bCtx.strokeStyle = "#6a6a6a"
    bCtx.lineWidth = 7
    bCtx.strokeText(ch, 0, 0)
    bCtx.fillStyle = "#080808"
    bCtx.fillText(ch, 0, 0)
    bCtx.restore()
    // Unpolished, darker charcoal pigment inside the chiselled groove.
    dCtx.save()
    dCtx.translate(cx, gy)
    dCtx.scale(glyphSx, 1)
    dCtx.fillStyle = "rgba(10, 10, 10, 0.85)"
    dCtx.fillText(ch, -0.7, -2)
    dCtx.fillStyle = "#0c0c0e"
    dCtx.fillText(ch, 0, 0)
    dCtx.restore()
    rCtx.save()
    rCtx.translate(cx, gy)
    rCtx.scale(glyphSx, 1)
    rCtx.fillStyle = "#e6e6e6"
    rCtx.fillText(ch, 0, 0)
    rCtx.restore()
  })
  // Derive the tangent-space normal map from the bump canvas.
  const nC = document.createElement("canvas")
  nC.width = nC.height = W
  const nCtx = require2d(nC)
  const nImg = nCtx.createImageData(W, H)
  const bImg = bCtx.getImageData(0, 0, W, H).data
  const hAt = (x: number, y: number): number => {
    const px = Math.max(0, Math.min(W - 1, x))
    const py = Math.max(0, Math.min(H - 1, y))
    return bImg[(py * W + px) * 4] / 255
  }
  const nData = nImg.data
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (hAt(x + 1, y) - hAt(x - 1, y)) * 2.0
      const dy = (hAt(x, y + 1) - hAt(x, y - 1)) * 2.0
      const nx = -dx
      const ny = dy
      const nz = 1
      const inv = 1 / Math.hypot(nx, ny, nz)
      const o = (y * W + x) * 4
      nData[o] = Math.round((nx * inv * 0.5 + 0.5) * 255)
      nData[o + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255)
      nData[o + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255)
      nData[o + 3] = 255
    }
  }
  nCtx.putImageData(nImg, 0, 0)
  const setup = (c: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(c)
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  return {
    map: setup(diffC, true),
    bumpMap: setup(bumpC, false),
    normalMap: setup(nC, false),
    roughnessMap: setup(roughC, false),
  }
}

function createSailClothMap(tint = "#dfd1b4"): THREE.CanvasTexture {
  const SZ = 256
  const c = document.createElement("canvas")
  c.width = c.height = SZ
  const ctx = require2d(c)
  ctx.fillStyle = tint
  ctx.fillRect(0, 0, SZ, SZ)
  for (let y = 0; y < SZ; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? "rgba(72, 52, 32, 0.10)" : "rgba(255, 250, 240, 0.08)"
    ctx.fillRect(0, y, SZ, 1.5)
  }
  for (let x = 0; x < SZ; x += 32) {
    ctx.strokeStyle = "rgba(78, 56, 34, 0.24)"
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, SZ)
    ctx.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function createShuinBannerTexture(): THREE.CanvasTexture {
  const W = 256, H = 512
  const c = document.createElement("canvas")
  c.width = W
  c.height = H
  const ctx = require2d(c)
  ctx.fillStyle = "#f2ead9"
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = "#b6291e"
  ctx.beginPath()
  ctx.arc(W / 2, 155, 72, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = "#b6291e"
  ctx.lineWidth = 6
  ctx.strokeRect(48, 270, W - 96, 175)
  ctx.fillStyle = "#b6291e"
  ctx.font = '700 52px "Noto Serif Thai", "Sarabun", sans-serif'
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillText("ตรา", W / 2, 326)
  ctx.fillText("ชาด", W / 2, 398)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function createModel1Palette() {
  const brickGrain = createSingleBrickGrainMaps()
  const lateriteGrain = createLateriteGrainMaps()
  const teakMaps = createWoodMaps("#6e482b", true)
  const darkCedarMaps = createWoodMaps("#3f2919", false)
  const sailTanMap = createSailClothMap("#e2d4b7")
  const sailRustMap = createSailClothMap("#c66945")
  const steleMaps = createSteleEpigraphyMaps()
  const shuinBannerMap = createShuinBannerTexture()
  const gravelMaps = createKaresansuiGravelMaps()
  const realSteleMaps = createRealSteleUpdateMaps()
  const tradePanelMaps = createTradeRoutePanelMaps()
  const gateSignMaps = createTJAPlaqueMaps([
    { text: "หมู่บ้านชาวญี่ปุ่นในอยุธยา", y: 185, font: '700 68px "Noto Serif Thai", serif', color: "#ffe39e" },
    { text: "JAPANESE VILLAGE, AYUTTHAYA", y: 335, font: '600 44px "Sarabun", serif', color: "#f4efe4" },
    { text: "สมาคมไทย–ญี่ปุ่น, THAI-JAPANESE ASSOCIATION (ตำบลเกาะเรียน)", y: 475, font: '500 32px "Sarabun", sans-serif', color: "#dfc184" },
  ], "#302117", "#dfb468")
  const historyPlaqueMaps = createTJAPlaqueMaps([
    { text: "อนุสรณ์สถานหมู่บ้านญี่ปุ่น กรุงศรีอยุธยา", y: 108, font: '700 44px "Noto Serif Thai", serif', color: "#f6dc9f" },
    { text: "ถิ่นพำนักเดิมของชุมชนชาวญี่ปุ่นริมฝั่งตะวันออกของแม่น้ำเจ้าพระยา (ราว พ.ศ. ๒๑๔๗ – ต้นคริสต์ศตวรรษที่ ๑๘)", y: 192, font: '400 24px "Sarabun", sans-serif', color: "#ebe4d6" },
    { text: "สมาคมไทย–ญี่ปุ่น (ก่อตั้ง พ.ศ. ๒๔๗๘) ค้นคว้าหลักฐานและจัดซื้อที่ดินอนุรักษ์รวม ๗ ไร่ครึ่ง", y: 248, font: '400 25px "Sarabun", sans-serif', color: "#ebe4d6" },
    { text: "พ.ศ. ๒๕๒๙ รัฐบาลญี่ปุ่นสนับสนุนจัดตั้งอาคารผนวกศูนย์ศึกษาประวัติศาสตร์อยุธยา (๑๐๐ ปี ความสัมพันธ์ไทย–ญี่ปุ่น)", y: 304, font: '400 24px "Sarabun", sans-serif', color: "#ebe4d6" },
    { text: "พ.ศ. ๒๕๕๘ สมเด็จพระกนิษฐาธิราชเจ้าฯ ทรงเปิดอาคารนิทรรศการ ยามาดะ นางามาซะ และท้าวทองกีบม้า", y: 360, font: '400 24px "Sarabun", sans-serif', color: "#ebe4d6" },
    { text: "FORMER SITE OF THE AYUTTHAYA JAPANESE SETTLEMENT (AYUTAYA NIHONJIN-MACHI)", y: 462, font: '600 24px "Sarabun", sans-serif', color: "#dfb870" },
    { text: "KO RIAN SUBDISTRICT, PHRA NAKHON SI AYUTTHAYA, THAI-JAPANESE ASSOCIATION", y: 515, font: '500 21px "Sarabun", sans-serif', color: "#bfa982" },
  ], "#22201d", "#d8b268")
  const riversideSignMaps = createTJAPlaqueMaps([
    { text: "อาคารนิทรรศการริมน้ำ (Riverside Exhibition Hall)", y: 135, font: '600 36px "Sarabun", sans-serif', color: "#dfc080" },
    { text: "ยามาดะ นางามาซะ (ออกญาเสนาภิมุข) และ ท้าวทองกีบม้า", y: 275, font: '700 44px "Noto Serif Thai", serif', color: "#ffe4a3" },
    { text: "YAMADA NAGAMASA & THAO THONG KIP MA EXHIBITION", y: 395, font: '600 30px "Sarabun", sans-serif', color: "#f3ede0" },
    { text: "ทรงเปิดเมื่อวันที่ ๑๐–๑๑ กุมภาพันธ์ พ.ศ. ๒๕๕๘, สมาคมไทย–ญี่ปุ่น", y: 505, font: '400 27px "Sarabun", sans-serif', color: "#d5c5a5" },
  ], "#2c1d16", "#e2b86b")
  const koinoboriBlack = createKoinoboriTexture("#26292e")
  const koinoboriRed = createKoinoboriTexture("#d93829")
  const koinoboriBlue = createKoinoboriTexture("#2568b5")
  const koiScaleMaps = createKoiScaleTexture()
  const kawaraMaps = createKawaraRoofTileMaps()
  const multiBrickMaps = createMultiCourseBrickMaps()
  const bronzeArmorMaps = createBronzeArmorMaps()
  const mortarMat = new THREE.MeshStandardMaterial({ color: 0x76685a, roughness: 0.96 })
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
  const graniteDressedMat = new THREE.MeshStandardMaterial({
    color: 0x8c8a84,
    bumpMap: lateriteGrain.bumpMap,
    bumpScale: 0.008,
    roughness: 0.68,
    metalness: 0.06,
  })
  const steleGraniteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: steleMaps.map,
    bumpMap: steleMaps.bumpMap,
    bumpScale: 0.03,
    normalMap: steleMaps.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: steleMaps.roughnessMap,
    roughness: 0.86,
    metalness: 0.04,
  })
  const steleGranitePlainMat = new THREE.MeshStandardMaterial({
    color: 0x55585b,
    bumpMap: lateriteGrain.bumpMap,
    bumpScale: 0.012,
    roughness: 0.9,
    metalness: 0.04,
  })
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xc8cacd,
    roughness: 0.3,
    metalness: 0.86,
  })
  const chainMat = new THREE.MeshStandardMaterial({
    color: 0xb9bbbd,
    roughness: 0.36,
    metalness: 0.82,
  })
  const steleInfoPanelMat = new THREE.MeshStandardMaterial({
    color: 0x2e3134,
    roughness: 0.5,
    metalness: 0.3,
  })
  const steleInfoPlateMat = new THREE.MeshStandardMaterial({
    color: 0xd9d6cd,
    roughness: 0.62,
    metalness: 0.1,
  })
  const teakPlankMat = new THREE.MeshStandardMaterial({
    map: teakMaps.map,
    bumpMap: teakMaps.bumpMap,
    bumpScale: 0.015,
    roughness: 0.78,
    metalness: 0.03,
  })
  const darkTimberMat = new THREE.MeshStandardMaterial({
    map: darkCedarMaps.map,
    bumpMap: darkCedarMaps.bumpMap,
    bumpScale: 0.016,
    roughness: 0.82,
    metalness: 0.03,
  })
  const limeShikkuiMat = new THREE.MeshStandardMaterial({
    color: 0xf1eadf,
    bumpMap: brickGrain.bumpMap,
    bumpScale: 0.005,
    roughness: 0.84,
  })
  const kawaraTileMat = new THREE.MeshStandardMaterial({
    map: kawaraMaps.map,
    bumpMap: kawaraMaps.bumpMap,
    bumpScale: 0.038,
    roughnessMap: kawaraMaps.roughnessMap,
    roughness: 0.56,
    metalness: 0.22,
  })
  const multiCourseBrickMat = new THREE.MeshStandardMaterial({
    map: multiBrickMaps.map,
    bumpMap: multiBrickMaps.bumpMap,
    bumpScale: 0.032,
    roughness: 0.88,
  })
  const ironFittingMat = new THREE.MeshStandardMaterial({
    color: 0x232325,
    roughness: 0.44,
    metalness: 0.82,
  })
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x8b6938,
    roughness: 0.34,
    metalness: 0.84,
  })
  const goldLeafMat = new THREE.MeshStandardMaterial({
    color: 0xeab94e,
    roughness: 0.26,
    metalness: 0.88,
  })
  const hempRopeMat = new THREE.MeshStandardMaterial({
    color: 0xb99d72,
    roughness: 0.92,
  })
  const copperPatinaMat = new THREE.MeshStandardMaterial({
    color: 0x3c6b5a,
    roughness: 0.48,
    metalness: 0.52,
  })
  const earthMat = new THREE.MeshStandardMaterial({
    color: 0x4f3d2c,
    bumpMap: lateriteGrain.bumpMap,
    bumpScale: 0.02,
    roughness: 0.95,
  })
  const earthTopMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    bumpMap: lateriteGrain.bumpMap,
    bumpScale: 0.025,
  })
  const clothOffWhite = new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.86 })
  const basketWoven = new THREE.MeshStandardMaterial({ color: 0x94784d, roughness: 0.9 })
  const gravelMat = new THREE.MeshStandardMaterial({
    map: gravelMaps.map, bumpMap: gravelMaps.bumpMap, bumpScale: 0.02, roughness: 0.9,
  })
  const lightGraniteMat = new THREE.MeshStandardMaterial({
    color: 0xc8c6be, bumpMap: gravelMaps.bumpMap, bumpScale: 0.004, roughness: 0.62, metalness: 0.06,
  })
  const darkGraniteMat = new THREE.MeshStandardMaterial({
    color: 0x5c5e60, bumpMap: brickGrain.bumpMap, bumpScale: 0.006, roughness: 0.56, metalness: 0.08,
  })
  const realSteleFrontMat = new THREE.MeshStandardMaterial({
    map: realSteleMaps.map, bumpMap: realSteleMaps.bumpMap, bumpScale: 0.028,
    roughnessMap: realSteleMaps.roughnessMap, roughness: 0.65, metalness: 0.06,
  })
  const gateSignMat = new THREE.MeshStandardMaterial({
    map: gateSignMaps.map, roughness: 0.42, metalness: 0.28,
  })
  const historyPlaqueMat = new THREE.MeshStandardMaterial({
    map: historyPlaqueMaps.map, roughness: 0.38, metalness: 0.64,
  })
  const riversideSignMat = new THREE.MeshStandardMaterial({
    map: riversideSignMaps.map, roughness: 0.42, metalness: 0.35,
  })
  const whiteStuccoMat = new THREE.MeshStandardMaterial({
    color: 0xf4f0e6, bumpMap: brickGrain.bumpMap, bumpScale: 0.004, roughness: 0.78,
  })
  const toriiVermilionMat = new THREE.MeshStandardMaterial({
    color: 0xd93b22, bumpMap: darkCedarMaps.bumpMap, bumpScale: 0.008, roughness: 0.38, metalness: 0.1,
  })
  const bridgeRedMat = new THREE.MeshStandardMaterial({
    color: 0xc22b1e, map: teakMaps.map, bumpMap: teakMaps.bumpMap, bumpScale: 0.014, roughness: 0.52,
  })
  const statueBronzeMat = new THREE.MeshStandardMaterial({
    map: bronzeArmorMaps.map, bumpMap: bronzeArmorMaps.bumpMap, bumpScale: 0.022, roughness: 0.32, metalness: 0.86,
  })
  const statueFaceBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x52412e, bumpMap: brickGrain.bumpMap, bumpScale: 0.004, roughness: 0.3, metalness: 0.88,
  })
  const brassWokMat = new THREE.MeshStandardMaterial({ color: 0xebb646, roughness: 0.22, metalness: 0.88 })
  const goldenSweetMat = new THREE.MeshStandardMaterial({
    color: 0xffb319, roughness: 0.34, metalness: 0.12, emissive: new THREE.Color(0x3d2200), emissiveIntensity: 0.18,
  })
  const bambooGreenMat = new THREE.MeshStandardMaterial({ color: 0x6e8c42, roughness: 0.46, metalness: 0.06 })
  const ironBlackMat = new THREE.MeshStandardMaterial({ color: 0x222426, roughness: 0.44, metalness: 0.8 })
  const glassShowcaseMat = new THREE.MeshStandardMaterial({
    color: 0xdff2f8, transparent: true, opacity: 0.34, roughness: 0.08, metalness: 0.1, depthWrite: false,
  })
  const ceramicCeladonMat = new THREE.MeshStandardMaterial({ color: 0x7fa391, roughness: 0.32, metalness: 0.04 })
  const ceramicTerracottaMat = new THREE.MeshStandardMaterial({ color: 0xa96243, roughness: 0.78 })
  const sweetAmberMat = new THREE.MeshStandardMaterial({ color: 0xd9772b, roughness: 0.42, metalness: 0.05 })
  const fanPaperMat = new THREE.MeshStandardMaterial({ color: 0xf2e3c2, roughness: 0.7, side: THREE.DoubleSide })
  const museumRunnerMat = new THREE.MeshStandardMaterial({ color: 0x2b4f5b, roughness: 0.85 })
  const museumLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d4, emissive: 0xffd08a, emissiveIntensity: 1.3, roughness: 0.5,
  })
  const toroLightMat = new THREE.MeshStandardMaterial({
    color: 0xffe099, emissive: 0xff9b30, emissiveIntensity: 0.85, roughness: 0.4,
  })
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x6f7d3c, roughness: 0.88 })
  const lotusLeafMat = new THREE.MeshStandardMaterial({ color: 0x3f6e3a, roughness: 0.55, side: THREE.DoubleSide })
  const lotusFlowerMat = new THREE.MeshStandardMaterial({ color: 0xf2a6c0, roughness: 0.6 })
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x3f5a2c, roughness: 0.9 })
  const stonePathMat = new THREE.MeshStandardMaterial({ color: 0xb8b2a4, roughness: 0.82 })
  const basinWaterMat = new THREE.MeshStandardMaterial({ color: 0x3b7278, roughness: 0.08, metalness: 0.45 })
  const tradePanelMat = new THREE.MeshStandardMaterial({
    map: tradePanelMaps.map, roughness: 0.62, side: THREE.DoubleSide,
  })
  const koinoboriMats = {
    black: new THREE.MeshStandardMaterial({ map: koinoboriBlack, side: THREE.DoubleSide, roughness: 0.65 }),
    red: new THREE.MeshStandardMaterial({ map: koinoboriRed, side: THREE.DoubleSide, roughness: 0.65 }),
    blue: new THREE.MeshStandardMaterial({ map: koinoboriBlue, side: THREE.DoubleSide, roughness: 0.65 }),
  }
  const koiMats = {
    orange: new THREE.MeshStandardMaterial({ map: koiScaleMaps.map, color: 0xff8b2e, roughness: 0.42, metalness: 0.12 }),
    white: new THREE.MeshStandardMaterial({ map: koiScaleMaps.map, color: 0xf2efe4, roughness: 0.42, metalness: 0.12 }),
    red: new THREE.MeshStandardMaterial({ map: koiScaleMaps.map, color: 0xd63a2a, roughness: 0.42, metalness: 0.12 }),
    gold: new THREE.MeshStandardMaterial({ map: koiScaleMaps.map, color: 0xe8b44a, roughness: 0.38, metalness: 0.22 }),
  }
  return {
    brickGrain, lateriteGrain, teakMaps, darkCedarMaps, sailTanMap, sailRustMap, steleMaps,
    shuinBannerMap, gravelMaps, realSteleMaps, gateSignMaps, historyPlaqueMaps, riversideSignMaps,
    koinoboriBlack, koinoboriRed, koinoboriBlue, koinoboriMats, koiMats,
    mortarMat, singleBrickMat, singleLateriteMat, graniteDressedMat, steleGraniteMat,
    steleGranitePlainMat, stainlessMat, chainMat, steleInfoPanelMat, steleInfoPlateMat,
    teakPlankMat, darkTimberMat, limeShikkuiMat, kawaraTileMat, ironFittingMat,
    bronzeMat, goldLeafMat, hempRopeMat, copperPatinaMat, earthMat, earthTopMat, clothOffWhite, basketWoven,
    gravelMat, lightGraniteMat, darkGraniteMat, realSteleFrontMat, gateSignMat, historyPlaqueMat,
    riversideSignMat, whiteStuccoMat, toriiVermilionMat, bridgeRedMat, statueBronzeMat, statueFaceBronzeMat,
    multiCourseBrickMat, kawaraMaps, multiBrickMaps, bronzeArmorMaps, brassWokMat,
    goldenSweetMat, bambooGreenMat, ironBlackMat, glassShowcaseMat,
    tradePanelMaps, tradePanelMat, ceramicCeladonMat, ceramicTerracottaMat, sweetAmberMat,
    fanPaperMat, museumRunnerMat, museumLightMat, toroLightMat, reedMat, lotusLeafMat,
    lotusFlowerMat, hedgeMat, stonePathMat, basinWaterMat,
    treeMats: { darkTimberMat: darkTimberMat as unknown as THREE.MeshStandardMaterial } as unknown as LandmarkMaterials,
  }
}

type Model1Palette = ReturnType<typeof createModel1Palette>

// --- Interlocking masonry ring & coping cap ---

type MasonryOpts = {
  width: number
  depth: number
  courses: number
  brickLen?: number
  brickH?: number
  brickThick?: number
  joint?: number
  isLaterite?: boolean
}

function createInterlockingMasonryRing(pal: Model1Palette, opts: MasonryOpts): THREE.Group {
  const { width, depth, courses, brickLen = 0.34, brickH = 0.082, brickThick = 0.17, joint = 0.012, isLaterite = false } = opts
  const grp = new THREE.Group()
  const totalH = courses * (brickH + joint)
  const inset = 0.028
  const mortarCore = new THREE.Mesh(new THREE.BoxGeometry(width - inset, totalH - 0.01, depth - inset), pal.mortarMat)
  mortarCore.position.y = totalH * 0.5
  mortarCore.receiveShadow = true
  grp.add(mortarCore)
  const perim = 2 * (width + depth)
  const maxBricks = Math.ceil((perim / (brickLen * 0.7)) * courses) + courses * 8
  const bGeo = new THREE.BoxGeometry(1, 1, 1)
  const inst = new THREE.InstancedMesh(bGeo, isLaterite ? pal.singleLateriteMat : pal.singleBrickMat, maxBricks)
  inst.castShadow = true
  inst.receiveShadow = true
  const dummy = new THREE.Object3D()
  const tmpColor = new THREE.Color()
  let idx = 0
  const addUnit = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, seed: number): void => {
    if (idx >= maxBricks) return
    const jx = (hash2(seed, 1.1) - 0.5) * 0.004
    const jz = (hash2(seed, 2.2) - 0.5) * 0.004
    dummy.position.set(cx + jx, cy, cz + jz)
    dummy.rotation.set(0, 0, (hash2(seed, 3.3) - 0.5) * 0.014)
    dummy.scale.set(sx, sy, sz)
    dummy.updateMatrix()
    inst.setMatrixAt(idx, dummy.matrix)
    if (isLaterite) {
      const v = 0.82 + hash2(seed, 5.5) * 0.32
      tmpColor.setRGB(v, v * 0.88, v * 0.84)
    } else {
      const kiln = hash2(seed, 6.6)
      if (kiln > 0.88) tmpColor.setRGB(0.68, 0.56, 0.50)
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

function createCopingCapSlab(
  pal: Model1Palette, width: number, depth: number, h = 0.08, overhang = 0.06, mat: THREE.Material = pal.graniteDressedMat,
): THREE.Group {
  const grp = new THREE.Group()
  const cap = new THREE.Mesh(new THREE.BoxGeometry(width + overhang * 2, h, depth + overhang * 2), mat)
  cap.position.y = h * 0.5
  cap.castShadow = true
  cap.receiveShadow = true
  grp.add(cap)
  return grp
}

// --- Waterfront interlocking revetment + braced teak pier (extended down to live water/terrain) ---

function buildWaterfrontAndPier(pierRoot: THREE.Group, pal: Model1Palette): void {
  // Bank-edge retaining wall group: rotated to follow the natural bank line, shortened to the site frontage.
  const wallGrp = new THREE.Group()
  wallGrp.name = "l0BankEdgeRevetment"
  wallGrp.position.set(0.35, 0, 0)
  wallGrp.rotation.y = L0_MODEL1.bankAngle
  pierRoot.add(wallGrp)

  // Lower flood-scour courses in cellular laterite extend down to below live water level.
  const lateriteTop = 0.575
  const lateriteRevetment = createInterlockingMasonryRing(pal, {
    width: 1.45, depth: 40.0, courses: 26, brickLen: 0.52, brickH: 0.19, brickThick: 0.28, joint: 0.015, isLaterite: true,
  })
  lateriteRevetment.position.set(0, lateriteTop - (lateriteRevetment.userData.totalHeight as number), 0)
  wallGrp.add(lateriteRevetment)

  const brickRevetment = createInterlockingMasonryRing(pal, {
    width: 1.32, depth: 39.8, courses: 12, brickLen: 0.36, brickH: 0.078, brickThick: 0.18, joint: 0.012, isLaterite: false,
  })
  brickRevetment.position.set(0.03, lateriteTop, 0)
  wallGrp.add(brickRevetment)

  const wallTopY = lateriteTop + (brickRevetment.userData.totalHeight as number)
  const wallCoping = createCopingCapSlab(pal, 1.36, 40.0, 0.09, 0.05, pal.graniteDressedMat)
  wallCoping.position.set(0.03, wallTopY, 0)
  wallGrp.add(wallCoping)

  for (const bz of [-16, -8, 8, 16]) {
    const buttress = createInterlockingMasonryRing(pal, {
      width: 0.72, depth: 1.08, courses: 70, brickLen: 0.34, brickH: 0.08, brickThick: 0.17, joint: 0.011, isLaterite: false,
    })
    const topOriginal = 0.05 + 16 * 0.091
    buttress.position.set(-0.57, topOriginal - (buttress.userData.totalHeight as number), bz)
    wallGrp.add(buttress)
  }

  for (let wz = -14; wz <= 14; wz += 4) {
    if (Math.abs(wz) < 3) continue
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.35, 10), pal.kawaraTileMat)
    pipe.rotation.z = Math.PI / 2
    pipe.position.set(-0.6, 0.48, wz)
    wallGrp.add(pipe)
  }

  const pierGrp = new THREE.Group()
  pierGrp.name = "l0PierTimber"
  pierGrp.position.y = PIER_DROP_MODEL
  const pierDeckY = 1.32

  const pileBottomModelY = (bx: number, bz: number): number => {
    const terrain = l0GroundY(toLocalX(bx), toLocalZ(bz))
    const targetLocal = Math.min(terrain - 0.35, WATER_LOCAL_Y - 0.6)
    const targetGroupY = localToSiteModelY(targetLocal) - PIER_DROP_MODEL
    return Math.min(-2.6, targetGroupY)
  }

  for (const bx of [-1.2, -3.4, -5.6, -7.8, -9.8]) {
    const spanZ = bx < -7.0 ? 9.6 : 4.2
    const pileZs = bx < -7.0 ? [-4.4, -1.6, 1.6, 4.4] : [-1.85, 1.85]
    for (const pz of pileZs) {
      const bottom = pileBottomModelY(bx, pz)
      const top = 1.7
      const height = top - bottom
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, height, 12), pal.darkTimberMat)
      pile.position.set(bx, (top + bottom) * 0.5, pz)
      pile.castShadow = true
      pierGrp.add(pile)
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.162, 0.08, 12), pal.ironFittingMat)
      band.position.set(bx, pierDeckY - 0.25, pz)
      pierGrp.add(band)
      for (const sgn of [-1, 1]) {
        const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), pal.ironFittingMat)
        bolt.position.set(bx + sgn * 0.16, pierDeckY - 0.14, pz)
        pierGrp.add(bolt)
      }
    }
    const capBeam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, spanZ), pal.darkTimberMat)
    capBeam.position.set(bx, pierDeckY - 0.14, 0)
    capBeam.castShadow = true
    pierGrp.add(capBeam)
    const diagLen = Math.hypot(spanZ * 0.72, 1.45)
    for (const sgn of [-1, 1]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, diagLen), pal.darkTimberMat)
      brace.position.set(bx, 0.42, 0)
      brace.rotation.x = sgn * Math.atan2(1.45, spanZ * 0.72)
      pierGrp.add(brace)
    }
  }

  for (let px = -7.3; px <= -0.25; px += 0.26) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.065, 4.3), pal.teakPlankMat)
    plank.position.set(px, pierDeckY, 0)
    plank.castShadow = true
    plank.receiveShadow = true
    pierGrp.add(plank)
  }
  for (let px = -10.35; px <= -7.5; px += 0.26) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.065, 9.8), pal.teakPlankMat)
    plank.position.set(px, pierDeckY, 0)
    plank.castShadow = true
    plank.receiveShadow = true
    pierGrp.add(plank)
  }
  // Joist and deck boards bridging the T-head to the approach walkway (no gap in the pier deck).
  const tHeadBridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 4.3), pal.teakPlankMat)
  tHeadBridge.position.set(-7.36, pierDeckY, 0)
  tHeadBridge.castShadow = true
  tHeadBridge.receiveShadow = true
  pierGrp.add(tHeadBridge)
  for (const bz of [-1.5, 1.5]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 0.20), pal.darkTimberMat)
    stringer.position.set(-6.9, pierDeckY - 0.14, bz)
    stringer.castShadow = true
    pierGrp.add(stringer)
  }

  for (const [mx, mz] of [[-10.05, -4.2], [-10.05, 4.2], [-7.7, -4.2], [-7.7, 4.2]]) {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.82, 12), pal.darkTimberMat)
    bollard.position.set(mx, pierDeckY + 0.41, mz)
    bollard.castShadow = true
    pierGrp.add(bollard)
    const ironCap = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), pal.ironFittingMat)
    ironCap.scale.y = 0.45
    ironCap.position.set(mx, pierDeckY + 0.82, mz)
    pierGrp.add(ironCap)
    for (let r = 0; r < 4; r++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.024, 6, 16), pal.hempRopeMat)
      coil.rotation.x = Math.PI / 2
      coil.position.set(mx, pierDeckY + 0.22 + r * 0.048, mz)
      pierGrp.add(coil)
    }
  }

  for (const zSide of [-2.02, 2.02]) {
    for (const rx of [-0.5, -2.7, -4.9, -7.1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.96, 0.13), pal.darkTimberMat)
      post.position.set(rx, pierDeckY + 0.48, zSide)
      post.castShadow = true
      pierGrp.add(post)
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.11, 4), pal.copperPatinaMat)
      cap.rotation.y = Math.PI / 4
      cap.position.set(rx, pierDeckY + 1.01, zSide)
      pierGrp.add(cap)
    }
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.08, 0.11), pal.teakPlankMat)
    topRail.position.set(-3.8, pierDeckY + 0.88, zSide)
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.06, 0.08), pal.teakPlankMat)
    midRail.position.set(-3.8, pierDeckY + 0.48, zSide)
    pierGrp.add(topRail, midRail)
  }

  pierRoot.add(pierGrp)

  // Stone staircase from the courtyard (y=1.60) down to the lowered pier deck.
  const pierDeckModelY = pierDeckY + PIER_DROP_MODEL
  const stairStartX = -0.28
  const stairCount = 12
  const stairRise = (1.6 - pierDeckModelY) / stairCount
  const stairDepth = 0.26
  for (let i = 0; i < stairCount - 1; i++) {
    const top = 1.6 - (i + 1) * stairRise
    const bottom = pierDeckModelY
    const st = new THREE.Mesh(new THREE.BoxGeometry(stairDepth + 0.015, top - bottom, 3.6), pal.graniteDressedMat)
    st.position.set(stairStartX - (i + 0.5) * stairDepth, (top + bottom) * 0.5, 0)
    st.castShadow = true
    st.receiveShadow = true
    pierRoot.add(st)
  }
}

// --- Memorial stele: rough-hewn granite monolith on a low wide plinth, stainless bollard-and-chain barrier ---
// Matches the real monument (photo japanese-village-3): one tall rough-hewn dark-grey granite monolith
// (2.5 m x 0.70 m x 0.40 m) on a low wide rectangular granite plinth (2.2 x 0.8 m, 0.35 m high) on the plaza,
// inside a low barrier of short stainless bollards linked by sagging chains. The only inscription is the
// single vertical column of Japanese characters chiselled on the front face (the 1024 canvas covers the
// front face in X/Y; the other faces sample the plain border of the canvas).

function crossEuler(uAxis: number, vAxis: number, nAxis: number): number {
  // Sign of (e_u x e_v) along the n-axis for the right-handed basis.
  const third = 3 - uAxis - vAxis
  // e_x x e_y = +e_z, e_y x e_z = +e_x, e_z x e_x = +e_y; reversed order gives -.
  const cyc = (uAxis === 0 && vAxis === 1 && nAxis === 2) || (uAxis === 1 && vAxis === 2 && nAxis === 0) || (uAxis === 2 && vAxis === 0 && nAxis === 1)
  void third
  return cyc ? 1 : -1
}

type SteleFace = { role: number; uAxis: number; vAxis: number; uSize: number; vSize: number; nAxis: number; nSign: number }

function buildSteleMonolithGeometry(): THREE.BufferGeometry {
  // Rough-hewn rectangular monolith built as six subdivided quads with an explicit vertex map (no shared
  // seam vertices), so the displacement is continuous and the triangle winding always faces outward.
  const W = 0.70, H = 2.5, D = 0.40
  const SEG_W = 8, SEG_H = 36, SEG_D = 6
  const halfW = W * 0.5, halfH = H * 0.5, halfD = D * 0.5
  // face order matches BoxGeometry groups: +x, -x, +y, -y, +z, -z
  const faces: SteleFace[] = [
    { role: 2, uAxis: 2, vAxis: 1, uSize: D, vSize: H, nAxis: 0, nSign: 1 },
    { role: 4, uAxis: 2, vAxis: 1, uSize: D, vSize: H, nAxis: 0, nSign: -1 },
    { role: 6, uAxis: 0, vAxis: 2, uSize: W, vSize: D, nAxis: 1, nSign: 1 },
    { role: 8, uAxis: 0, vAxis: 2, uSize: W, vSize: D, nAxis: 1, nSign: -1 },
    { role: 0, uAxis: 0, vAxis: 1, uSize: W, vSize: H, nAxis: 2, nSign: 1 },
    { role: 1, uAxis: 0, vAxis: 1, uSize: W, vSize: H, nAxis: 2, nSign: -1 },
  ]
  const segs: Array<[number, number]> = [[SEG_D, SEG_H], [SEG_D, SEG_H], [SEG_W, SEG_D], [SEG_W, SEG_D], [SEG_W, SEG_H], [SEG_W, SEG_H]]
  const pos: number[] = []
  const uv: number[] = []
  const index: number[] = []
  const groups: Array<{ start: number; count: number; materialIndex: number }> = []
  const disp = (p: THREE.Vector3, role: number): THREE.Vector3 => {
    const ax = Math.abs(p.x) / halfW, ay = Math.abs(p.y) / halfH, az = Math.abs(p.z) / halfD
    const edge = Math.max(0, (ax * 0.5 + ay * 0.5 + az * 0.5) - 0.92) * 1.7
    const broad = (fbm(p.x * 1.9 + 3.2, p.y * 0.9 + 5.7, 3) - 0.5) * 0.13 +
      (fbm(p.y * 2.1 + 1.3, p.z * 2.6 + 8.4, 3) - 0.5) * 0.085
    const chip = (fbm(p.x * 6.3 + 2.1, p.y * 2.7 + 9.9, 2) - 0.5) * 0.035
    // The inscribed front face is dressed flatter than the rough back and sides.
    const relief = (broad + chip) * (role === 0 ? 0.38 : 1.0) - edge * 0.075
    const taper = 1 - Math.max(0, p.y / halfH) * 0.032
    const out = p.clone()
    if (role === 0) out.z += relief
    else if (role === 1) out.z -= relief
    else if (role === 2) out.x += relief
    else if (role === 4) out.x -= relief
    else if (role === 6) out.y += relief
    else if (role === 8) out.y -= relief
    out.x *= taper
    if (p.y / halfH > 0.985) out.y += (fbm(p.x * 2.4 + 1.7, 3.3, 2) - 0.45) * 0.07 - p.x * 0.04
    return out
  }
  for (let f = 0; f < faces.length; f++) {
    const face = faces[f]
    const [su, sv] = segs[f]
    const base = pos.length / 3
    for (let j = 0; j <= sv; j++) {
      for (let i = 0; i <= su; i++) {
        const u = i / su
        const v = j / sv
        const p = new THREE.Vector3()
        const comp = [0, 0, 0]
        comp[face.uAxis] = (u - 0.5) * face.uSize
        comp[face.vAxis] = (v - 0.5) * face.vSize
        comp[face.nAxis] = face.nSign * (face.nAxis === 0 ? halfW : face.nAxis === 1 ? halfH : halfD)
        p.set(comp[0], comp[1], comp[2])
        const d = disp(p, face.role)
        pos.push(d.x, d.y, d.z)
        // Planar UVs from the original (undisplaced) box face; the front face covers the 1024 canvas
        // (u = horizontal / X, v = vertical / Y, both 0..1).
        if (face.role === 0) uv.push(u, v)
        else if (face.role === 4) uv.push(0.945, v)
        else if (face.role === 2) uv.push(0.055, v)
        else if (face.role === 1) uv.push(0.055, v)
        else if (face.role === 6) uv.push(u, 0.985)
        else uv.push(u, 0.015)
      }
    }
    const start = index.length
    for (let j = 0; j < sv; j++) {
      for (let i = 0; i < su; i++) {
        const a = base + j * (su + 1) + i
        const b = a + 1
        const c = a + (su + 1)
        const d = c + 1
        // Face normal: for a positive-axis face the outward normal is +n and the grid crosses from
        // u-axis to v-axis; choose the winding that makes (b - a) x (c - a) point along +n.
        const uCrossV = crossEuler(face.uAxis, face.vAxis, face.nAxis)
        const outward = uCrossV === face.nSign
        if (outward) index.push(a, b, d, a, d, c)
        else index.push(a, d, b, a, c, d)
      }
    }
    groups.push({ start, count: index.length - start, materialIndex: 0 })
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  // One material for all faces: keep groups explicit so addGroup is not needed; the single group covers all.
  geo.addGroup(0, index.length, 0)
  geo.computeVertexNormals()
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  return geo
}

function buildSaggingChain(ax: number, ay: number, az: number, bx: number, by: number, bz: number, sag: number, mat: THREE.Material): THREE.Group {
  const grp = new THREE.Group()
  const len = Math.hypot(bx - ax, by - ay, bz - az)
  const links = Math.max(6, Math.round(len / 0.07))
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= links; i++) {
    const t = i / links
    const x = ax + (bx - ax) * t
    const z = az + (bz - az) * t
    const y = ay + (by - ay) * t - Math.sin(Math.PI * t) * sag
    pts.push(new THREE.Vector3(x, y, z))
  }
  const linkGeo = new THREE.TorusGeometry(0.03, 0.009, 5, 10)
  const inst = new THREE.InstancedMesh(linkGeo, mat, links)
  const dummy = new THREE.Object3D()
  for (let i = 0; i < links; i++) {
    const p = pts[i]
    const q = pts[i + 1]
    dummy.position.set((p.x + q.x) * 0.5, (p.y + q.y) * 0.5, (p.z + q.z) * 0.5)
    const dir = new THREE.Vector3().subVectors(q, p).normalize()
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir)
    dummy.rotateX(i % 2 === 0 ? Math.PI / 2 : 0)
    dummy.updateMatrix()
    inst.setMatrixAt(i, dummy.matrix)
  }
  inst.castShadow = true
  inst.computeBoundingSphere()
  grp.add(inst)
  return grp
}

function buildStelePrecinct(steleRoot: THREE.Group, pal: Model1Palette): void {
  // Low wide rectangular granite plinth slab (2.2 x 0.8 m, 0.35 m high) on the plaza.
  const plinthW = 2.4, plinthD = 0.85, plinthH = 0.35
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(plinthW, plinthH, plinthD, 12, 2, 6), pal.steleGranitePlainMat)
  plinth.position.y = plinthH * 0.5
  plinth.castShadow = true
  plinth.receiveShadow = true
  steleRoot.add(plinth)

  // The monolith: rough-hewn granite with the single vertical Japanese inscription.
  const monolithGeo = buildSteleMonolithGeometry()
  const monolith = new THREE.Mesh(monolithGeo, pal.steleGraniteMat)
  monolith.position.y = plinthH + 2.5 * 0.5 - 0.04
  monolith.castShadow = true
  monolith.receiveShadow = true
  monolith.name = "l0SteleMonolith"
  steleRoot.add(monolith)

  // Short stainless bollard posts with sagging chains around the plinth (posts stay low, just below the
  // top of the monolith's lower third, as on the real barrier).
  const postR = 0.05, postH = 0.9
  const halfX = 1.85, halfZ = 1.05
  const postSpots: Array<[number, number]> = [
    [-halfX, -halfZ], [0, -halfZ], [halfX, -halfZ],
    [halfX, halfZ], [0, halfZ], [-halfX, halfZ],
  ]
  for (const [px, pz] of postSpots) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 12), pal.stainlessMat)
    base.position.set(px, 0.01, pz)
    const post = new THREE.Mesh(new THREE.CylinderGeometry(postR, postR, postH, 12), pal.stainlessMat)
    post.position.set(px, postH * 0.5, pz)
    post.castShadow = true
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 8), pal.stainlessMat)
    cap.position.set(px, postH + 0.01, pz)
    cap.scale.y = 0.55
    steleRoot.add(base, post, cap)
  }
  const chainY = 0.72
  for (let i = 0; i < postSpots.length; i++) {
    const [ax, az] = postSpots[i]
    const [bx, bz] = postSpots[(i + 1) % postSpots.length]
    steleRoot.add(buildSaggingChain(ax, chainY, az, bx, chainY, bz, 0.16, pal.chainMat))
  }

  // Small info sign panel near the plaza edge (plain dark panel on a single stainless post).
  const sign = new THREE.Group()
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.02, 10), pal.stainlessMat)
  signPost.position.y = 0.51
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.035), pal.steleInfoPanelMat)
  signBoard.position.set(0, 1.10, 0)
  signBoard.rotation.x = -0.42
  const signPlate = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.56, 0.008), pal.steleInfoPlateMat)
  signPlate.position.set(0, 1.10, 0.022)
  signPlate.rotation.x = -0.42
  sign.add(signPost, signBoard, signPlate)
  sign.position.set(2.35, 0, 1.1)
  sign.rotation.y = -0.35
  steleRoot.add(sign)

  mergeSubtreeByMaterial(steleRoot, null)
}

// --- Courtyard context: perimeter walls and rain trees seated on the terrain-shaped site cap ---

function buildCourtyardContext(villageRoot: THREE.Group, pal: Model1Palette): void {
  // The ground itself is shaped by the terrain-conforming L0 site cap in groundDetail.ts (no pad box or slab).

  // Low interlocking brick courtyard perimeter walls on the north and south garden edges.
  for (const wz of [-16.2, 16.2]) {
    const gardenWall = createInterlockingMasonryRing(pal, {
      width: 18.0, depth: 0.56, courses: 9, brickLen: 0.34, brickH: 0.076, brickThick: 0.16, joint: 0.011, isLaterite: false,
    })
    gardenWall.position.set(11.2, 1.60, wz)
    const cap = createCopingCapSlab(pal, 18.0, 0.58, 0.06, 0.04, pal.graniteDressedMat)
    cap.position.set(11.2, 1.60 + (gardenWall.userData.totalHeight as number), wz)
    villageRoot.add(gardenWall, cap)
  }

  for (const [tx, tz, sc] of [[16.5, -12.5, 1.15], [18.2, -3.2, 1.0], [18.8, 11.8, 1.2], [4.2, -14.2, 0.85]] as Array<[number, number, number]>) {
    addBanyanCanopy(villageRoot, tx, 1.6, tz, pal.treeMats, 1.35 * sc, "chamchuri")
  }
}

// --- Flood-elevated machiya-Ayutthaya trading godown (split walls/roof for the 0-7 cutaway) ---

type GodownParts = { interiorPart: THREE.Group }

function buildTradingGodown(godownRoot: THREE.Group, pal: Model1Palette): GodownParts {
  const bayX = 3.2, bayZ = 3.2
  const hallW = bayX * 2
  const hallL = bayZ * 3

  const lateriteFoot = createInterlockingMasonryRing(pal, {
    width: hallW + 2.5, depth: hallL + 1.8, courses: 2, brickLen: 0.48, brickH: 0.15, brickThick: 0.24, joint: 0.012, isLaterite: true,
  })
  lateriteFoot.position.set(-0.65, 0, 0)
  godownRoot.add(lateriteFoot)

  const brickPlinth = createInterlockingMasonryRing(pal, {
    width: hallW + 2.3, depth: hallL + 1.6, courses: 7, brickLen: 0.34, brickH: 0.076, brickThick: 0.17, joint: 0.011, isLaterite: false,
  })
  brickPlinth.position.set(-0.65, lateriteFoot.userData.totalHeight as number, 0)
  godownRoot.add(brickPlinth)

  const deckBaseY = (lateriteFoot.userData.totalHeight as number) + (brickPlinth.userData.totalHeight as number)
  const plinthSlab = createCopingCapSlab(pal, hallW + 2.34, hallL + 1.64, 0.07, 0.04, pal.graniteDressedMat)
  plinthSlab.position.set(-0.65, deckBaseY, 0)
  godownRoot.add(plinthSlab)

  for (let s = 0; s < 5; s++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 2.8), pal.graniteDressedMat)
    st.position.set(-hallW * 0.5 - 1.95 - (4 - s) * 0.34, 0.09 + s * 0.18, 0)
    st.castShadow = true
    st.receiveShadow = true
    godownRoot.add(st)
  }

  const floorY = deckBaseY + 0.26
  const frameGrp = new THREE.Group()
  const upperWallsGrp = new THREE.Group()
  upperWallsGrp.name = "l0GodownUpperWalls"

  const postXs = [-hallW * 0.5, 0, hallW * 0.5]
  const postZs = [-hallL * 0.5, -bayZ * 0.5, bayZ * 0.5, hallL * 0.5]
  const postH = 3.65

  for (const px of postXs) {
    for (const pz of postZs) {
      const isMiddleInterior = px === 0 && Math.abs(pz) < hallL * 0.45
      const soseki = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.16, 8), pal.graniteDressedMat)
      soseki.position.set(px, deckBaseY + 0.15, pz)
      frameGrp.add(soseki)
      if (isMiddleInterior) continue
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.21, postH, 0.21), pal.darkTimberMat)
      col.position.set(px, floorY + postH * 0.5 - 0.08, pz)
      col.castShadow = true
      col.receiveShadow = true
      frameGrp.add(col)
      if (Math.abs(px) > 0.1 && Math.abs(pz) > hallL * 0.45) {
        const xSgn = Math.sign(px), zSgn = Math.sign(pz)
        for (const ty of [floorY + 0.02, floorY + 1.15, floorY + postH - 0.26]) {
          const tenonX = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.10), pal.teakPlankMat)
          tenonX.position.set(px + xSgn * 0.14, ty, pz)
          const pinX = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.19, 0.028), pal.darkTimberMat)
          pinX.position.set(px + xSgn * 0.18, ty, pz)
          const tenonZ = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.13, 0.16), pal.teakPlankMat)
          tenonZ.position.set(px, ty + 0.04, pz + zSgn * 0.14)
          const pinZ = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.19, 0.028), pal.darkTimberMat)
          pinZ.position.set(px, ty + 0.04, pz + zSgn * 0.18)
          frameGrp.add(tenonX, pinX, tenonZ, pinZ)
        }
      }
    }
  }

  const verandaX = -hallW * 0.5 - 1.55
  for (const pz of postZs) {
    const soseki = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.15, 8), pal.graniteDressedMat)
    soseki.position.set(verandaX, deckBaseY + 0.14, pz)
    const vPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.85, 0.16), pal.darkTimberMat)
    vPost.position.set(verandaX, floorY + 1.38, pz)
    vPost.castShadow = true
    frameGrp.add(soseki, vPost)
  }

  for (let fx = verandaX - 0.12; fx <= hallW * 0.5 + 0.05; fx += 0.28) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.055, hallL + 0.6), pal.teakPlankMat)
    board.position.set(fx, floorY, 0)
    board.receiveShadow = true
    frameGrp.add(board)
  }

  const eaveY = floorY + postH - 0.16
  for (const px of postXs) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.22, hallL + 0.5), pal.darkTimberMat)
    plate.position.set(px, eaveY, 0)
    frameGrp.add(plate)
  }
  for (const pz of postZs) {
    const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(hallW + 0.5, 0.24, 0.19), pal.darkTimberMat)
    tieBeam.position.set(0, eaveY + 0.06, pz)
    tieBeam.castShadow = true
    frameGrp.add(tieBeam)
  }

  const buildWallBay = (
    cx: number, cz: number, span: number, rotY: number, hasWindow = false, isOpenDoor = false,
  ): { lower: THREE.Group; upper: THREE.Group | null } => {
    const lower = new THREE.Group()
    lower.position.set(cx, floorY, cz)
    lower.rotation.y = rotY
    const upper = new THREE.Group()
    upper.position.set(cx, floorY, cz)
    upper.rotation.y = rotY
    if (isOpenDoor) {
      const header = new THREE.Mesh(new THREE.BoxGeometry(span - 0.20, 0.88, 0.11), pal.limeShikkuiMat)
      header.position.y = postH - 0.60
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(span - 0.18, 0.13, 0.17), pal.darkTimberMat)
      lintel.position.y = postH - 1.08
      upper.add(header, lintel)
      for (const dSgn of [-1, 1]) {
        const doorPivot = new THREE.Group()
        doorPivot.position.set(dSgn * (span * 0.5 - 0.14), 0, 0.06)
        doorPivot.rotation.y = dSgn * 1.92
        const leafW = span * 0.46
        const leafH = postH - 1.16
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.075), pal.teakPlankMat)
        leaf.position.set(-dSgn * leafW * 0.5, leafH * 0.5 + 0.03, 0)
        leaf.castShadow = true
        doorPivot.add(leaf)
        for (const hy of [0.35, leafH * 0.5, leafH - 0.32]) {
          const strap = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.78, 0.065, 0.092), pal.ironFittingMat)
          strap.position.set(-dSgn * leafW * 0.42, hy, 0)
          doorPivot.add(strap)
        }
        upper.add(doorPivot)
      }
      return { lower, upper }
    }
    const wainscotH = 1.12
    const wainscot = new THREE.Mesh(new THREE.BoxGeometry(span - 0.20, wainscotH, 0.10), pal.teakPlankMat)
    wainscot.position.y = wainscotH * 0.5
    wainscot.castShadow = true
    wainscot.receiveShadow = true
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(span - 0.18, 0.10, 0.15), pal.darkTimberMat)
    midRail.position.y = wainscotH + 0.04
    lower.add(wainscot, midRail)
    if (hasWindow) {
      const winH = 1.24
      const winY = wainscotH + 0.09 + winH * 0.5
      const topSill = new THREE.Mesh(new THREE.BoxGeometry(span - 0.18, 0.10, 0.15), pal.darkTimberMat)
      topSill.position.y = wainscotH + 0.09 + winH + 0.05
      upper.add(topSill)
      for (const sgn of [-1, 1]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.46, winH, 0.10), pal.limeShikkuiMat)
        cheek.position.set(sgn * ((span - 0.20) * 0.5 - 0.23), winY, 0)
        upper.add(cheek)
      }
      const latSpan = span - 1.14
      const barCount = 15
      for (let b = 0; b < barCount; b++) {
        const bx = -latSpan * 0.5 + (b / (barCount - 1)) * latSpan
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.028, winH, 0.045), pal.darkTimberMat)
        bar.position.set(bx, winY, 0.02)
        bar.castShadow = true
        upper.add(bar)
      }
      const upperWallH = postH - (wainscotH + winH + 0.34)
      const upperPlaster = new THREE.Mesh(new THREE.BoxGeometry(span - 0.20, upperWallH, 0.10), pal.limeShikkuiMat)
      upperPlaster.position.y = postH - upperWallH * 0.5 - 0.16
      upper.add(upperPlaster)
    } else {
      const plasterH = postH - wainscotH - 0.22
      const plaster = new THREE.Mesh(new THREE.BoxGeometry(span - 0.20, plasterH, 0.10), pal.limeShikkuiMat)
      plaster.position.y = wainscotH + 0.06 + plasterH * 0.5
      plaster.receiveShadow = true
      upper.add(plaster)
    }
    return { lower, upper }
  }

  const addBay = (bay: { lower: THREE.Group; upper: THREE.Group | null }): void => {
    frameGrp.add(bay.lower)
    if (bay.upper) upperWallsGrp.add(bay.upper)
  }
  addBay(buildWallBay(-hallW * 0.5, -bayZ, bayZ, -Math.PI / 2, true, false))
  addBay(buildWallBay(-hallW * 0.5, 0.0, bayZ, -Math.PI / 2, false, true))
  addBay(buildWallBay(-hallW * 0.5, bayZ, bayZ, -Math.PI / 2, true, false))
  addBay(buildWallBay(hallW * 0.5, -bayZ, bayZ, Math.PI / 2, true, false))
  addBay(buildWallBay(hallW * 0.5, 0.0, bayZ, Math.PI / 2, false, false))
  addBay(buildWallBay(hallW * 0.5, bayZ, bayZ, Math.PI / 2, true, false))
  addBay(buildWallBay(-bayX * 0.5, -hallL * 0.5, bayX, Math.PI, true, false))
  addBay(buildWallBay(bayX * 0.5, -hallL * 0.5, bayX, Math.PI, false, false))
  addBay(buildWallBay(-bayX * 0.5, hallL * 0.5, bayX, 0, true, false))
  addBay(buildWallBay(bayX * 0.5, hallL * 0.5, bayX, 0, false, false))

  godownRoot.add(frameGrp, upperWallsGrp)

  // Interior part: exposed roof trusses + full 3D trade cargo (registered for detail 0-7 camera framing).
  const interiorPart = new THREE.Group()
  interiorPart.name = "l0GodownInterior"
  const trussGrp = new THREE.Group()
  const ridgeH = 2.35
  for (const pz of postZs) {
    const collar = new THREE.Mesh(new THREE.BoxGeometry(hallW * 0.56, 0.16, 0.16), pal.darkTimberMat)
    collar.position.set(0, eaveY + ridgeH * 0.48, pz)
    const kingPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, ridgeH, 0.16), pal.darkTimberMat)
    kingPost.position.set(0, eaveY + ridgeH * 0.5, pz)
    trussGrp.add(collar, kingPost)
    for (const sgn of [-1, 1]) {
      const qPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, ridgeH * 0.46, 0.14), pal.darkTimberMat)
      qPost.position.set(sgn * hallW * 0.25, eaveY + ridgeH * 0.24, pz)
      const rafterLen = Math.hypot(hallW * 0.58, ridgeH)
      const principalRafter = new THREE.Mesh(new THREE.BoxGeometry(rafterLen, 0.14, 0.15), pal.darkTimberMat)
      principalRafter.position.set(sgn * hallW * 0.27, eaveY + ridgeH * 0.48, pz)
      principalRafter.rotation.z = -sgn * Math.atan2(ridgeH, hallW * 0.56)
      trussGrp.add(qPost, principalRafter)
    }
  }
  const ridgePole = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.22, hallL + 1.4), pal.darkTimberMat)
  ridgePole.position.set(0, eaveY + ridgeH, 0)
  trussGrp.add(ridgePole)
  for (const sgn of [-1, 1]) {
    for (const frac of [0.33, 0.66, 1.0]) {
      const purlin = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, hallL + 1.3), pal.teakPlankMat)
      purlin.position.set(sgn * (hallW * 0.54 * frac), eaveY + ridgeH * (1 - frac * 0.96), 0)
      trussGrp.add(purlin)
    }
  }
  interiorPart.add(trussGrp)

  const interiorGrp = new THREE.Group()
  const hideMat = new THREE.MeshStandardMaterial({ color: 0xb78f5c, map: pal.sailTanMap, roughness: 0.9 })
  const sappanMat = new THREE.MeshStandardMaterial({ color: 0x7e261b, roughness: 0.82 })
  const tinIngotMat = new THREE.MeshStandardMaterial({ color: 0x9aa2a8, roughness: 0.36, metalness: 0.85 })
  const ceramicGlazeMat = new THREE.MeshStandardMaterial({ color: 0x4b3122, roughness: 0.32, metalness: 0.12 })
  const tatamiMat = new THREE.MeshStandardMaterial({ color: 0x9ea268, roughness: 0.88 })

  for (let tier = 0; tier < 3; tier++) {
    for (let row = 0; row < 3 - (tier === 2 ? 1 : 0); row++) {
      const bale = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.36, 0.58), hideMat)
      bale.position.set(1.35 - tier * 0.06, floorY + 0.21 + tier * 0.37, -3.55 + row * 0.68)
      bale.rotation.y = (hash2(tier, row) - 0.5) * 0.08
      bale.castShadow = true
      interiorGrp.add(bale)
      for (const offZ of [-0.18, 0.18]) {
        const cord = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.38, 0.028), pal.hempRopeMat)
        cord.position.set(bale.position.x, bale.position.y, bale.position.z + offZ)
        interiorGrp.add(cord)
      }
    }
  }
  for (let l = 0; l < 14; l++) {
    const row = Math.floor(l / 5)
    const col = l % 5
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 1.55, 8), sappanMat)
    log.rotation.z = Math.PI / 2
    log.position.set(-0.95, floorY + 0.10 + row * 0.12, -3.75 + col * 0.145 + row * 0.07)
    log.castShadow = true
    interiorGrp.add(log)
  }
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const ingot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.09, 4), tinIngotMat)
      ingot.rotation.y = Math.PI / 4
      ingot.position.set(0.35 + c * 0.24, floorY + 0.075 + r * 0.09, -1.55)
      interiorGrp.add(ingot)
    }
  }
  const scaleChain = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.55, 6), pal.ironFittingMat)
  scaleChain.position.set(-0.65, eaveY - 0.75, -0.45)
  const scaleBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.015, 1.45, 8), pal.bronzeMat)
  scaleBeam.rotation.z = Math.PI / 2 + 0.06
  scaleBeam.position.set(-0.55, eaveY - 1.52, -0.45)
  const poiseWeight = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.16, 8), pal.bronzeMat)
  poiseWeight.position.set(-0.08, eaveY - 1.72, -0.45)
  const cargoPan = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.62), pal.teakPlankMat)
  cargoPan.position.set(-1.05, floorY + 0.72, -0.45)
  const weighedBale = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.30, 0.42), hideMat)
  weighedBale.position.set(-1.05, floorY + 0.90, -0.45)
  interiorGrp.add(scaleChain, scaleBeam, poiseWeight, cargoPan, weighedBale)
  for (const [rx, rz] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) {
    const sling = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.38, 4), pal.hempRopeMat)
    sling.position.set(-1.05 + rx * 0.5, floorY + 1.38, -0.45 + rz * 0.5)
    interiorGrp.add(sling)
  }
  const dais = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 3.2), tatamiMat)
  dais.position.set(1.1, floorY + 0.08, 2.85)
  dais.receiveShadow = true
  interiorGrp.add(dais)
  const desk = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.36, 1.35), pal.darkTimberMat)
  desk.position.set(0.85, floorY + 0.34, 2.85)
  desk.castShadow = true
  interiorGrp.add(desk)
  const sorobanFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.38), pal.darkTimberMat)
  sorobanFrame.position.set(0.74, floorY + 0.535, 2.68)
  interiorGrp.add(sorobanFrame)
  for (let rod = -3; rod <= 3; rod++) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), pal.goldLeafMat)
    bead.position.set(0.74, floorY + 0.55, 2.68 + rod * 0.044)
    interiorGrp.add(bead)
  }
  const scrollRoll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.42, 10),
    new THREE.MeshStandardMaterial({ color: 0xf4ead4, roughness: 0.7 }),
  )
  scrollRoll.position.set(0.92, floorY + 0.55, 3.08)
  scrollRoll.rotation.x = Math.PI / 2
  const redRibbon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.04, 10),
    new THREE.MeshStandardMaterial({ color: 0xb6291e, roughness: 0.5 }),
  )
  redRibbon.position.copy(scrollRoll.position)
  redRibbon.rotation.x = Math.PI / 2
  interiorGrp.add(scrollRoll, redRibbon)
  const rackGrp = new THREE.Group()
  rackGrp.position.set(2.15, floorY + 0.16, 2.85)
  const rackBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.62), pal.ironFittingMat)
  rackBase.position.y = 0.025
  rackGrp.add(rackBase)
  for (const rz of [-0.22, 0.22]) {
    const upright = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, 0.04), pal.ironFittingMat)
    upright.position.set(0, 0.26, rz)
    rackGrp.add(upright)
  }
  for (const [sy, sLen] of [[0.42, 0.98], [0.26, 0.72]] as Array<[number, number]>) {
    const saya = new THREE.Mesh(
      new THREE.CylinderGeometry(0.020, 0.016, sLen, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c1612, roughness: 0.28, metalness: 0.2 }),
    )
    saya.rotation.x = Math.PI / 2 - 0.06
    saya.position.set(0, sy, 0.02)
    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.012, 10), pal.goldLeafMat)
    tsuba.rotation.x = Math.PI / 2
    tsuba.position.set(0, sy + 0.01, -sLen * 0.28)
    rackGrp.add(saya, tsuba)
  }
  interiorGrp.add(rackGrp)
  for (const [jx, jz] of [[-1.6, 3.4], [-1.1, 3.8], [-3.95, -2.6], [-3.95, 2.8]]) {
    const jar = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), ceramicGlazeMat)
    jar.scale.y = 1.28
    jar.position.set(jx, floorY + 0.31, jz)
    jar.castShadow = true
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.07, 10), hideMat)
    lid.position.set(jx, floorY + 0.64, jz)
    interiorGrp.add(jar, lid)
  }
  interiorPart.add(interiorGrp)
  godownRoot.add(interiorPart)

  // Cutaway roof shell: kawara tiles, ridge, gables, pent roof.
  const roofShellGrp = new THREE.Group()
  roofShellGrp.name = "l0GodownRoofShell"
  const gableShape = new THREE.Shape()
  gableShape.moveTo(-hallW * 0.52, 0)
  gableShape.lineTo(0, ridgeH - 0.05)
  gableShape.lineTo(hallW * 0.52, 0)
  gableShape.closePath()
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.12, bevelEnabled: false })
  gableGeo.translate(0, 0, -0.06)
  for (const zSgn of [-1, 1]) {
    const gWall = new THREE.Mesh(gableGeo, pal.limeShikkuiMat)
    gWall.position.set(0, eaveY + 0.08, zSgn * hallL * 0.5)
    roofShellGrp.add(gWall)
    const gegyo = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.56, 4), pal.darkTimberMat)
    gegyo.rotation.y = Math.PI / 4
    gegyo.rotation.x = Math.PI
    gegyo.position.set(0, eaveY + ridgeH - 0.34, zSgn * (hallL * 0.5 + 0.35))
    roofShellGrp.add(gegyo)
  }
  const slopeSpan = Math.hypot(hallW * 0.60, ridgeH + 0.12)
  const slopeAng = Math.atan2(ridgeH + 0.12, hallW * 0.60)
  const roofLen = hallL + 1.45
  for (const sgn of [-1, 1]) {
    const deckBoard = new THREE.Mesh(new THREE.BoxGeometry(slopeSpan, 0.07, roofLen), pal.darkTimberMat)
    deckBoard.position.set(sgn * hallW * 0.30, eaveY + (ridgeH + 0.12) * 0.5 + 0.06, 0)
    deckBoard.rotation.z = -sgn * slopeAng
    deckBoard.castShadow = true
    roofShellGrp.add(deckBoard)
  }
  const tileCols = 28
  const tileGeo = new THREE.CylinderGeometry(0.065, 0.065, slopeSpan + 0.12, 7, 1, false, 0, Math.PI)
  tileGeo.rotateZ(Math.PI / 2)
  const tileInst = new THREE.InstancedMesh(tileGeo, pal.kawaraTileMat, tileCols * 2)
  tileInst.castShadow = true
  const tDummy = new THREE.Object3D()
  let tIdx = 0
  for (const sgn of [-1, 1]) {
    for (let c = 0; c < tileCols; c++) {
      const tz = -roofLen * 0.485 + (c / (tileCols - 1)) * (roofLen * 0.97)
      tDummy.position.set(sgn * hallW * 0.30, eaveY + (ridgeH + 0.12) * 0.5 + 0.11, tz)
      tDummy.rotation.set(0, 0, -sgn * slopeAng)
      tDummy.updateMatrix()
      tileInst.setMatrixAt(tIdx++, tDummy.matrix)
    }
  }
  roofShellGrp.add(tileInst)
  const mune = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, roofLen + 0.16), pal.kawaraTileMat)
  mune.position.set(0, eaveY + ridgeH + 0.26, 0)
  roofShellGrp.add(mune)
  for (const zSgn of [-1, 1]) {
    const oni = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.22, 6), pal.kawaraTileMat)
    oni.rotation.x = Math.PI / 2
    oni.position.set(0, eaveY + ridgeH + 0.34, zSgn * (roofLen * 0.5 + 0.06))
    const oniCrest = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), pal.copperPatinaMat)
    oniCrest.position.set(0, eaveY + ridgeH + 0.42, zSgn * (roofLen * 0.5 + 0.14))
    roofShellGrp.add(oni, oniCrest)
  }
  const pentSlope = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.08, hallL + 1.2), pal.kawaraTileMat)
  pentSlope.position.set(-hallW * 0.5 - 0.92, floorY + 2.98, 0)
  pentSlope.rotation.z = 0.32
  pentSlope.castShadow = true
  roofShellGrp.add(pentSlope)
  godownRoot.add(roofShellGrp)

  // Self-merge cutaway groups before tagging detailHideOn so they stay compact when landmark merge protects them.
  mergeSubtreeByMaterial(upperWallsGrp, null)
  mergeSubtreeByMaterial(roofShellGrp, null)
  upperWallsGrp.userData.detailHideOn = L0_MODEL1.cutawayDetailKey
  roofShellGrp.userData.detailHideOn = L0_MODEL1.cutawayDetailKey

  return { interiorPart }
}

// --- 3-mast hybrid go-shuinsen (hull + rigging split for part framing) ---

type ShipParts = { rigging: THREE.Group; hull: THREE.Group }

function buildHybridGoShuinsen(ship: THREE.Group, pal: Model1Palette): ShipParts {
  const hullPartGrp = new THREE.Group()
  hullPartGrp.name = "l0ShuinsenHull"
  ship.add(hullPartGrp)
  const riggingGrp = new THREE.Group()
  riggingGrp.name = "l0ShuinsenRig"
  ship.add(riggingGrp)

  const hullL = 21.6
  const beam = 5.6
  const stationCount = 28
  const profilePts = 18
  const hullVerts: number[] = []
  const hullUVs: number[] = []
  const hullIndices: number[] = []

  function hullCrossSection(u: number, v: number): { x: number; y: number; z: number; sheerY: number; halfB: number } {
    const x = (u - 0.5) * hullL
    const bowTaper = u > 0.55 ? Math.pow(Math.cos(((u - 0.55) / 0.45) * (Math.PI * 0.48)), 0.78) : 1.0
    const sternTaper = u < 0.35 ? 0.64 + 0.36 * Math.sin((u / 0.35) * (Math.PI * 0.5)) : 1.0
    const halfB = (beam * 0.5) * bowTaper * sternTaper
    const sternRise = Math.pow(Math.max(0, 0.42 - u) / 0.42, 1.8) * 1.85
    const bowRise = Math.pow(Math.max(0, u - 0.58) / 0.42, 1.65) * 1.35
    const sheerY = 2.05 + sternRise + bowRise
    const keelY = -1.45 + Math.pow(Math.max(0, u - 0.78) / 0.22, 1.8) * 1.25
    const sideSgn = v < 0.5 ? -1 : 1
    const s = Math.abs(v - 0.5) * 2.0
    const widthCurve = s < 0.78 ? Math.sin((s / 0.78) * (Math.PI * 0.5)) : 1.0 - (s - 0.78) * 0.22
    const z = sideSgn * halfB * widthCurve
    const y = keelY + Math.pow(s, 0.86) * (sheerY - keelY)
    return { x, y, z, sheerY, halfB }
  }

  for (let iu = 0; iu <= stationCount; iu++) {
    const u = iu / stationCount
    for (let iv = 0; iv <= profilePts; iv++) {
      const v = iv / profilePts
      const p = hullCrossSection(u, v)
      hullVerts.push(p.x, p.y, p.z)
      hullUVs.push(u * 6, v * 4)
    }
  }
  for (let iu = 0; iu < stationCount; iu++) {
    for (let iv = 0; iv < profilePts; iv++) {
      const a = iu * (profilePts + 1) + iv
      const b = a + (profilePts + 1)
      hullIndices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  const hullGeo = new THREE.BufferGeometry()
  hullGeo.setAttribute("position", new THREE.Float32BufferAttribute(hullVerts, 3))
  hullGeo.setAttribute("uv", new THREE.Float32BufferAttribute(hullUVs, 2))
  hullGeo.setIndex(hullIndices)
  hullGeo.computeVertexNormals()
  const hullMat = new THREE.MeshStandardMaterial({
    map: pal.teakMaps.map,
    bumpMap: pal.teakMaps.bumpMap,
    bumpScale: 0.022,
    color: 0x7c5132,
    roughness: 0.76,
    side: THREE.DoubleSide,
  })
  const hullMesh = new THREE.Mesh(hullGeo, hullMat)
  hullMesh.castShadow = true
  hullMesh.receiveShadow = true
  hullPartGrp.add(hullMesh)

  for (const side of [-1, 1]) {
    for (const sFrac of [0.58, 0.78, 0.98]) {
      const pts: THREE.Vector3[] = []
      for (let iu = 0; iu <= 24; iu++) {
        const u = iu / 24
        const v = 0.5 + side * 0.5 * sFrac
        const p = hullCrossSection(u, v)
        pts.push(new THREE.Vector3(p.x, p.y, p.z + side * 0.03))
      }
      const waleCurve = new THREE.CatmullRomCurve3(pts)
      const wale = new THREE.Mesh(
        new THREE.TubeGeometry(waleCurve, 28, sFrac > 0.9 ? 0.075 : 0.055, 6, false),
        pal.darkTimberMat,
      )
      wale.castShadow = true
      hullPartGrp.add(wale)
    }
  }

  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(hullL * 0.34, -1.45, 0),
    new THREE.Vector3(hullL * 0.45, -0.35, 0),
    new THREE.Vector3(hullL * 0.51, 1.85, 0),
    new THREE.Vector3(hullL * 0.545, 3.85, 0),
  ])
  const stemPost = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 18, 0.13, 8, false), pal.darkTimberMat)
  stemPost.castShadow = true
  hullPartGrp.add(stemPost)

  const transom = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.9, 3.45), pal.teakPlankMat)
  transom.position.set(-hullL * 0.495, 2.0, 0)
  hullPartGrp.add(transom)

  const rudder = new THREE.Mesh(new THREE.BoxGeometry(1.15, 3.85, 0.14), pal.darkTimberMat)
  rudder.position.set(-hullL * 0.535, 0.25, 0)
  rudder.rotation.z = -0.10
  hullPartGrp.add(rudder)
  for (const py of [-0.6, 0.4, 1.4]) {
    const pintle = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.07, 0.19), pal.ironFittingMat)
    pintle.position.set(-hullL * 0.51, py, 0)
    hullPartGrp.add(pintle)
  }

  const mainDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.55, hullL * 0.88, 18), pal.teakPlankMat)
  mainDeck.rotation.z = Math.PI / 2
  mainDeck.scale.set(1.0, 1.0, 0.06)
  mainDeck.position.set(0.1, 1.88, 0)
  mainDeck.receiveShadow = true
  hullPartGrp.add(mainDeck)

  const hatchCoaming = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 2.1), pal.darkTimberMat)
  hatchCoaming.position.set(1.1, 2.02, 0)
  hullPartGrp.add(hatchCoaming)
  for (let gx = -1.2; gx <= 1.2; gx += 0.24) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.92), pal.teakPlankMat)
    slat.position.set(1.1 + gx, 2.16, 0)
    hullPartGrp.add(slat)
  }

  const capstanBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 0.86, 10), pal.darkTimberMat)
  capstanBarrel.position.set(4.6, 2.32, 0)
  hullPartGrp.add(capstanBarrel)
  for (let b = 0; b < 6; b++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.055, 0.055), pal.teakPlankMat)
    bar.position.set(4.6, 2.66, 0)
    bar.rotation.y = (b / 6) * Math.PI
    hullPartGrp.add(bar)
  }

  for (const sgn of [-1, 1]) {
    const cathead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.35), pal.darkTimberMat)
    cathead.position.set(8.2, 2.85, sgn * 1.85)
    hullPartGrp.add(cathead)
  }
  const anchorGrp = new THREE.Group()
  anchorGrp.position.set(8.2, 1.55, 2.38)
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.55, 8), pal.ironFittingMat)
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.15), pal.darkTimberMat)
  stock.position.y = 0.62
  const crownArc = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 14, Math.PI), pal.ironFittingMat)
  crownArc.rotation.z = Math.PI
  crownArc.position.y = -0.45
  anchorGrp.add(shank, stock, crownArc)
  hullPartGrp.add(anchorGrp)

  const cannonsInspectGrp = new THREE.Group()
  cannonsInspectGrp.name = "l0ShuinsenCannons"
  for (const side of [-1, 1]) {
    for (const gx of [-2.4, 0.4, 3.2]) {
      const p = hullCrossSection((gx / hullL) + 0.5, side < 0 ? 0.14 : 0.86)
      const portGrp = new THREE.Group()
      portGrp.position.set(gx, 1.48, p.z)
      const recess = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.58, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x16100b, roughness: 0.95 }),
      )
      portGrp.add(recess)
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.56, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x9e291f, roughness: 0.65 }),
      )
      lid.position.set(0, 0.46, side * 0.22)
      lid.rotation.x = -side * 0.92
      portGrp.add(lid)
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.135, 1.25, 12), pal.bronzeMat)
      barrel.rotation.x = side * (Math.PI / 2 - 0.06)
      barrel.position.set(0, -0.06, side * 0.36)
      barrel.castShadow = true
      portGrp.add(barrel)
      cannonsInspectGrp.add(portGrp)
    }
  }
  hullPartGrp.add(cannonsInspectGrp)

  const sternCastleGrp = new THREE.Group()
  sternCastleGrp.name = "l0ShuinsenSternCastle"
  const lowCabin = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.75, 3.55), pal.teakPlankMat)
  lowCabin.position.set(-6.9, 2.75, 0)
  lowCabin.castShadow = true
  sternCastleGrp.add(lowCabin)
  const highCabin = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.55, 2.95), pal.limeShikkuiMat)
  highCabin.position.set(-7.6, 4.38, 0)
  highCabin.castShadow = true
  sternCastleGrp.add(highCabin)
  for (const side of [-1, 1]) {
    for (const wx of [-8.5, -6.7]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.68, 0.08), pal.darkTimberMat)
      win.position.set(wx, 4.45, side * 1.49)
      sternCastleGrp.add(win)
    }
  }
  for (const side of [-1, 1]) {
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.07, 0.08), pal.goldLeafMat)
    railTop.position.set(-7.5, 3.92, side * 1.72)
    sternCastleGrp.add(railTop)
    for (let bx = -9.4; bx <= -5.5; bx += 0.36) {
      const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.48, 6), pal.teakPlankMat)
      bal.position.set(bx, 3.68, side * 1.72)
      sternCastleGrp.add(bal)
    }
  }
  const castleRoof = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.14, 3.45), pal.kawaraTileMat)
  castleRoof.position.set(-7.6, 5.22, 0)
  sternCastleGrp.add(castleRoof)
  for (const lz of [-1.25, 1.25]) {
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.13, 0.38, 8),
      new THREE.MeshStandardMaterial({ color: 0xffe09c, emissive: 0xff9836, emissiveIntensity: 1.3, roughness: 0.4 }),
    )
    lantern.position.set(-9.75, 4.65, lz)
    sternCastleGrp.add(lantern)
  }
  hullPartGrp.add(sternCastleGrp)

  function buildStandingMastRig(mx: number, deckY: number, mastH: number, hullHalfW: number, shroudPairs = 4): THREE.Group {
    const mGrp = new THREE.Group()
    mGrp.position.set(mx, deckY, 0)
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.21, mastH, 14), pal.darkTimberMat)
    mast.position.y = mastH * 0.5
    mast.castShadow = true
    mGrp.add(mast)
    for (let wy = 1.0; wy < mastH * 0.82; wy += 1.45) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.20 - (wy / mastH) * 0.07, 0.20 - (wy / mastH) * 0.07, 0.07, 12),
        pal.ironFittingMat,
      )
      band.position.y = wy
      mGrp.add(band)
    }
    const topY = mastH * 0.78
    const crowsFloor = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.56, 0.12, 12), pal.teakPlankMat)
    crowsFloor.position.y = topY
    const crowsRim = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.78, 0.52, 12, 1, true), pal.darkTimberMat)
    crowsRim.position.y = topY + 0.30
    mGrp.add(crowsFloor, crowsRim)
    for (const side of [-1, 1]) {
      const chainwale = new THREE.Mesh(new THREE.BoxGeometry(shroudPairs * 0.62 + 0.4, 0.10, 0.36), pal.darkTimberMat)
      chainwale.position.set(0, 0.22, side * (hullHalfW + 0.14))
      mGrp.add(chainwale)
      const shroudTop = new THREE.Vector3(0, topY - 0.12, side * 0.16)
      const botPoints: THREE.Vector3[] = []
      for (let s = 0; s < shroudPairs; s++) {
        const sx = (s - (shroudPairs - 1) * 0.5) * 0.58
        const sz = side * (hullHalfW + 0.24)
        for (const dy of [0.28, 0.56]) {
          const deadeye = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.045, 10), pal.darkTimberMat)
          deadeye.rotation.z = Math.PI / 2
          deadeye.position.set(sx, dy, sz)
          mGrp.add(deadeye)
        }
        const lanyard = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 5), pal.hempRopeMat)
        lanyard.position.set(sx, 0.42, sz)
        mGrp.add(lanyard)
        const botP = new THREE.Vector3(sx, 0.58, sz)
        botPoints.push(botP)
        const dir = shroudTop.clone().sub(botP)
        const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, dir.length(), 5), pal.hempRopeMat)
        shroud.position.copy(botP).addScaledVector(dir, 0.5)
        shroud.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
        mGrp.add(shroud)
      }
      const steps = 16
      for (let r = 1; r < steps; r++) {
        const frac = r / steps
        const pFirst = botPoints[0].clone().lerp(shroudTop, frac)
        const pLast = botPoints[botPoints.length - 1].clone().lerp(shroudTop, frac)
        const rDir = pLast.clone().sub(pFirst)
        if (rDir.length() < 0.12) continue
        const ratline = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, rDir.length(), 4), pal.hempRopeMat)
        ratline.position.copy(pFirst).addScaledVector(rDir, 0.5)
        ratline.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), rDir.clone().normalize())
        mGrp.add(ratline)
      }
    }
    return mGrp
  }

  function buildBattenedLugsail(
    sailW: number, sailH: number, battenCount: number, clothTex: THREE.Texture, sheetAnchorLocal: THREE.Vector3,
  ): THREE.Group {
    const sGrp = new THREE.Group()
    const segX = 16, segY = 18
    const sGeo = new THREE.PlaneGeometry(sailW, sailH, segX, segY)
    const sPos = sGeo.attributes.position
    for (let i = 0; i < sPos.count; i++) {
      const u = (sPos.getX(i) / sailW) + 0.5
      const v = (sPos.getY(i) / sailH) + 0.5
      const leechTaper = 1.0 - Math.max(0, v - 0.62) * 0.52
      sPos.setX(i, sPos.getX(i) * leechTaper)
      const pocketScallop = Math.abs(Math.sin(v * (battenCount - 1) * Math.PI)) * 0.07
      const belly = Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.92) * (sailW * 0.19) + pocketScallop
      sPos.setZ(i, belly)
    }
    sGeo.computeVertexNormals()
    const sailMat = new THREE.MeshStandardMaterial({ map: clothTex, side: THREE.DoubleSide, roughness: 0.86 })
    const sailMesh = new THREE.Mesh(sGeo, sailMat)
    sailMesh.castShadow = true
    sGrp.add(sailMesh)
    const euphroePos = new THREE.Vector3(-sailW * 0.68, -sailH * 0.18, 0.25)
    const euphroeBlock = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.34, 0.08), pal.darkTimberMat)
    euphroeBlock.position.copy(euphroePos)
    sGrp.add(euphroeBlock)
    for (let b = 0; b < battenCount; b++) {
      const v = b / (battenCount - 1)
      const yLoc = (v - 0.5) * sailH
      const taper = 1.0 - Math.max(0, v - 0.62) * 0.52
      const bw = sailW * taper * 1.05
      const zMid = Math.sin(v * Math.PI * 0.92) * (sailW * 0.13)
      const bPts = [
        new THREE.Vector3(-bw * 0.5, yLoc, 0.04),
        new THREE.Vector3(0, yLoc, zMid + 0.04),
        new THREE.Vector3(bw * 0.5, yLoc, 0.04),
      ]
      const battenCurve = new THREE.CatmullRomCurve3(bPts)
      const batten = new THREE.Mesh(
        new THREE.TubeGeometry(battenCurve, 12, b === 0 || b === battenCount - 1 ? 0.052 : 0.032, 6, false),
        b === 0 || b === battenCount - 1 ? pal.darkTimberMat : pal.teakPlankMat,
      )
      batten.castShadow = true
      sGrp.add(batten)
      const aftTip = bPts[0]
      const dLine = euphroePos.clone().sub(aftTip)
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, dLine.length(), 4), pal.hempRopeMat)
      line.position.copy(aftTip).addScaledVector(dLine, 0.5)
      line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dLine.clone().normalize())
      sGrp.add(line)
    }
    const mainSheetDir = sheetAnchorLocal.clone().sub(euphroePos)
    const mainSheet = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, mainSheetDir.length(), 5), pal.hempRopeMat)
    mainSheet.position.copy(euphroePos).addScaledVector(mainSheetDir, 0.5)
    mainSheet.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), mainSheetDir.clone().normalize())
    sGrp.add(mainSheet)
    return sGrp
  }

  const mainMast = buildStandingMastRig(0.5, 1.9, 14.6, 2.65, 5)
  const mainSail = buildBattenedLugsail(6.6, 8.2, 7, pal.sailRustMap, new THREE.Vector3(-6.2, -5.2, -1.2))
  mainSail.position.set(0.22, 6.8, 0.24)
  mainSail.rotation.y = 0.24
  mainMast.add(mainSail)
  riggingGrp.add(mainMast)

  const foreMast = buildStandingMastRig(6.2, 2.1, 11.2, 2.15, 4)
  const foreSail = buildBattenedLugsail(4.6, 5.8, 6, pal.sailTanMap, new THREE.Vector3(-4.4, -3.8, -0.9))
  foreSail.position.set(0.18, 5.2, 0.20)
  foreSail.rotation.y = 0.28
  foreMast.add(foreSail)
  riggingGrp.add(foreMast)

  const mizzenMast = buildStandingMastRig(-6.4, 3.6, 8.4, 1.72, 3)
  const lateenYardLen = 7.4
  const lateenGrp = new THREE.Group()
  lateenGrp.position.set(0, 4.8, 0.16)
  lateenGrp.rotation.y = 0.18
  const lateenYard = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, lateenYardLen, 8), pal.darkTimberMat)
  lateenYard.rotation.z = -0.82
  lateenGrp.add(lateenYard)
  const latShape = new THREE.BufferGeometry()
  const pTop = [-Math.sin(-0.82) * lateenYardLen * 0.48, Math.cos(-0.82) * lateenYardLen * 0.48, 0.05]
  const pBot = [Math.sin(-0.82) * lateenYardLen * 0.48, -Math.cos(-0.82) * lateenYardLen * 0.48, 0.05]
  const pClew = [-3.1, -2.55, 0.55]
  const pMid = [-0.6, -0.45, 0.72]
  const latPositions = new Float32Array([
    ...pTop, ...pMid, ...pBot,
    ...pTop, ...pClew, ...pMid,
    ...pMid, ...pClew, ...pBot,
  ])
  const latUVs = new Float32Array([
    0.5, 1.0, 0.5, 0.5, 1.0, 0.0,
    0.5, 1.0, 0.0, 0.1, 0.5, 0.5,
    0.5, 0.5, 0.0, 0.1, 1.0, 0.0,
  ])
  latShape.setAttribute("position", new THREE.BufferAttribute(latPositions, 3))
  latShape.setAttribute("uv", new THREE.BufferAttribute(latUVs, 2))
  latShape.computeVertexNormals()
  const lateenMesh = new THREE.Mesh(
    latShape,
    new THREE.MeshStandardMaterial({ map: pal.sailTanMap, side: THREE.DoubleSide, roughness: 0.86 }),
  )
  lateenMesh.castShadow = true
  lateenGrp.add(lateenMesh)
  mizzenMast.add(lateenGrp)
  riggingGrp.add(mizzenMast)

  const bowspritGrp = new THREE.Group()
  bowspritGrp.position.set(9.4, 2.95, 0)
  const bowspritSpar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.15, 6.6, 10), pal.darkTimberMat)
  bowspritSpar.rotation.z = -1.08
  bowspritSpar.position.set(2.4, 1.35, 0)
  bowspritSpar.castShadow = true
  bowspritGrp.add(bowspritSpar)
  const spritYard = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.6, 8), pal.darkTimberMat)
  spritYard.rotation.x = Math.PI / 2
  spritYard.position.set(2.65, 1.32, 0)
  bowspritGrp.add(spritYard)
  const spritGeo = new THREE.PlaneGeometry(3.3, 2.25, 10, 10)
  spritGeo.rotateY(Math.PI / 2)
  const spPos = spritGeo.attributes.position
  for (let i = 0; i < spPos.count; i++) {
    const v = (spPos.getY(i) / 2.25) + 0.5
    const w = (spPos.getZ(i) / 3.3) + 0.5
    spPos.setX(i, Math.sin(w * Math.PI) * Math.sin(v * Math.PI) * 0.52)
  }
  spritGeo.computeVertexNormals()
  const spritSail = new THREE.Mesh(
    spritGeo,
    new THREE.MeshStandardMaterial({ map: pal.sailTanMap, side: THREE.DoubleSide, roughness: 0.86 }),
  )
  spritSail.position.set(2.75, 0.15, 0)
  spritSail.castShadow = true
  bowspritGrp.add(spritSail)
  riggingGrp.add(bowspritGrp)

  const stays: Array<[THREE.Vector3, THREE.Vector3]> = [
    [new THREE.Vector3(0.5, 13.2, 0), new THREE.Vector3(6.2, 4.2, 0)],
    [new THREE.Vector3(6.2, 10.6, 0), new THREE.Vector3(11.6, 4.1, 0)],
    [new THREE.Vector3(-6.4, 9.8, 0), new THREE.Vector3(0.5, 5.2, 0)],
  ]
  for (const [pA, pB] of stays) {
    const d = pB.clone().sub(pA)
    const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, d.length(), 5), pal.hempRopeMat)
    stay.position.copy(pA).addScaledVector(d, 0.5)
    stay.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())
    riggingGrp.add(stay)
  }

  const flagStaff = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 3.6, 8), pal.darkTimberMat)
  flagStaff.position.set(-9.65, 6.8, 0)
  flagStaff.rotation.z = 0.22
  riggingGrp.add(flagStaff)
  const bannerGeo = new THREE.PlaneGeometry(1.15, 2.25, 10, 12)
  const bannerMesh = new THREE.Mesh(
    bannerGeo,
    new THREE.MeshStandardMaterial({ map: pal.shuinBannerMap, side: THREE.DoubleSide, roughness: 0.78 }),
  )
  bannerMesh.position.set(-10.45, 7.25, 0)
  riggingGrp.add(bannerMesh)

  // Merge rigid ship geometry per material inside each part group (live model is static; highlight clones by traversal).
  mergeSubtreeByMaterial(hullPartGrp, null)
  mergeSubtreeByMaterial(riggingGrp, null)
  return { rigging: riggingGrp, hull: hullPartGrp }
}

// --- Local dock links: cleated gangplank + mooring hawsers (root-local coordinates) ---

function buildDockLinks(root: THREE.Object3D, pal: Model1Palette): void {
  const links = new THREE.Group()
  links.name = "l0DockLinks"
  root.add(links)
  const pierDeckY = SITE_Y + S * (1.32 + PIER_DROP_MODEL)
  const shipCenterX = toLocalX(-14.6)
  const shipCenterZ = toLocalZ(0.6)
  const shipDeckY = WATER_LOCAL_Y + S * 1.9

  // Cleated boarding gangplank from the T-head pier edge up onto the ship side.
  const plankLen = 1.9
  const plankCenterX = -3.60
  const plankCenterY = pierDeckY + 0.035
  const plankZ = shipCenterZ - 0.44
  const slope = Math.atan2(pierDeckY - shipDeckY, 0.77)
  const board = new THREE.Mesh(new THREE.BoxGeometry(plankLen, 0.055, 0.64), pal.teakPlankMat)
  board.position.set(plankCenterX, plankCenterY, plankZ)
  board.rotation.z = slope
  board.castShadow = true
  links.add(board)
  for (let cx = -0.8; cx <= 0.8; cx += 0.4) {
    const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.58), pal.darkTimberMat)
    cleat.position.set(plankCenterX + cx, plankCenterY + 0.05, plankZ)
    cleat.rotation.z = slope
    links.add(cleat)
  }

  // Catenary mooring hawsers from T-head bollards to bow/stern ship rails.
  const bollardY = SITE_Y + S * (1.32 + PIER_DROP_MODEL + 0.78)
  const hawserSpecs: Array<[THREE.Vector3, THREE.Vector3]> = [
    [new THREE.Vector3(toLocalX(-10.05), bollardY, toLocalZ(4.2)), new THREE.Vector3(shipCenterX + S * 2.2, WATER_LOCAL_Y + S * 2.15, shipCenterZ - S * 8.4)],
    [new THREE.Vector3(toLocalX(-10.05), bollardY, toLocalZ(-4.2)), new THREE.Vector3(shipCenterX + S * 2.2, WATER_LOCAL_Y + S * 2.15, shipCenterZ + S * 7.9)],
  ]
  for (const [pDock, pShip] of hawserSpecs) {
    const mid = pDock.clone().lerp(pShip, 0.5)
    mid.y -= 0.42
    const curve = new THREE.CatmullRomCurve3([pDock, mid, pShip])
    const hawser = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.024, 6, false), pal.hempRopeMat)
    hawser.castShadow = true
    links.add(hawser)
  }
}

// --- Hidden L0-3 fire state layer at the godown/yard/pier (root-local coordinates) ---

function buildModel1FireLayer(root: THREE.Object3D, pal: Model1Palette): void {
  const fire = new THREE.Group()
  fire.name = "l0Model1FireState"
  fire.visible = false
  fire.userData.detailState = L0_MODEL1.fireState
  fire.userData.dynamic = true
  root.add(fire)

  const charMat = new THREE.MeshStandardMaterial({ color: 0x221a14, roughness: 0.96 })
  const flameOuter = new THREE.MeshBasicMaterial({ color: 0xff6a1e })
  const flameInner = new THREE.MeshBasicMaterial({ color: 0xffd25a })
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0x1c1b1e, transparent: true, opacity: 0.22, depthWrite: false })
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xff9a3a })
  const clothMats = [
    new THREE.MeshStandardMaterial({ color: 0x2f3e52, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: 0x7d2922, roughness: 0.84 }),
    new THREE.MeshStandardMaterial({ color: 0x6a4d33, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0x34565a, roughness: 0.86 }),
  ]
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xa67452, roughness: 0.8 })

  const ly = (my: number): number => SITE_Y + S * my
  const pierDeckY = SITE_Y + S * 0.40
  const yardY = GROUND_TOP

  const addBoxLocal = (
    parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material,
    x: number, y: number, z: number, ry = 0, rz = 0,
  ): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
    m.position.set(x, y, z)
    m.rotation.y = ry
    m.rotation.z = rz
    parent.add(m)
  }
  const addFlames = (x: number, baseY: number, z: number, s: number): void => {
    const spikes: Array<[number, number, number, number]> = [
      [0, 0, 1.15, 0.27], [0.27, 0.1, 0.82, 0.2], [-0.23, -0.12, 0.74, 0.18], [0.05, -0.26, 0.64, 0.16],
    ]
    for (const [dx, dz, hh, rr] of spikes) {
      const outer = new THREE.Mesh(new THREE.ConeGeometry(rr * s, hh * s, 6), flameOuter)
      outer.position.set(x + dx * s, baseY + hh * s * 0.5, z + dz * s)
      fire.add(outer)
      const inner = new THREE.Mesh(new THREE.ConeGeometry(rr * 0.55 * s, hh * 0.62 * s, 6), flameInner)
      inner.position.set(x + dx * s, baseY + hh * s * 0.36, z + dz * s)
      fire.add(inner)
    }
  }
  const addFleeingFigure = (x: number, baseY: number, z: number, heading: number, mat: THREE.Material): void => {
    const outer = new THREE.Group()
    outer.position.set(x, baseY, z)
    outer.rotation.y = heading
    fire.add(outer)
    const body = new THREE.Group()
    body.rotation.x = 0.14
    outer.add(body)
    addBoxLocal(body, 0.13, 0.52, 0.15, mat, -0.1, 0.27, 0.1, 0, 0.3)
    addBoxLocal(body, 0.13, 0.52, 0.15, mat, 0.1, 0.27, -0.08, 0, -0.32)
    addBoxLocal(body, 0.36, 0.52, 0.22, mat, 0, 0.80, 0.02)
    addBoxLocal(body, 0.1, 0.44, 0.12, mat, -0.24, 0.82, 0.02, 0, 0.3)
    addBoxLocal(body, 0.1, 0.44, 0.12, mat, 0.24, 0.82, 0.02, 0, -0.3)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 7, 6), skinMat)
    head.position.set(0, 1.19, 0.04)
    body.add(head)
    addBoxLocal(body, 0.36, 0.3, 0.38, pal.clothOffWhite, 0, 0.86, -0.24)
  }
  const addBoat = (x: number, z: number, rotY: number, figureMat: THREE.Material): void => {
    const boat = new THREE.Group()
    boat.position.set(x, WATER_LOCAL_Y, z)
    boat.rotation.y = rotY
    fire.add(boat)
    addBoxLocal(boat, 2.6, 0.12, 0.72, pal.teakPlankMat, 0, -0.14, 0)
    addBoxLocal(boat, 2.7, 0.06, 0.66, pal.teakPlankMat, 0, 0.16, 0)
    addBoxLocal(boat, 2.8, 0.36, 0.08, pal.darkTimberMat, 0, 0.02, -0.36)
    addBoxLocal(boat, 2.8, 0.36, 0.08, pal.darkTimberMat, 0, 0.02, 0.36)
    addBoxLocal(boat, 0.1, 0.36, 0.72, pal.darkTimberMat, 1.38, 0.02, 0, 0, -0.12)
    addBoxLocal(boat, 0.1, 0.36, 0.72, pal.darkTimberMat, -1.38, 0.02, 0, 0, 0.12)
    addBoxLocal(boat, 1.4, 0.28, 0.78, pal.basketWoven, 0, 0.5, 0)
    addFleeingFigureTo(boat, 0.25, 0.19, 0.02, 0.2, figureMat)
  }
  const addFleeingFigureTo = (
    parent: THREE.Object3D, x: number, baseY: number, z: number, heading: number, mat: THREE.Material,
  ): void => {
    const outer = new THREE.Group()
    outer.position.set(x, baseY, z)
    outer.rotation.y = heading
    parent.add(outer)
    const body = new THREE.Group()
    body.rotation.x = 0.14
    outer.add(body)
    addBoxLocal(body, 0.18, 0.62, 0.2, mat, 0, 0.65, 0)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 6), skinMat)
    head.position.set(0, 1.12, 0.03)
    body.add(head)
    addBoxLocal(body, 0.34, 0.3, 0.36, pal.clothOffWhite, 0, 0.74, -0.22)
  }

  // Spot A: burning cargo stash in the open yard south of the godown.
  addBoxLocal(fire, 0.8, 0.5, 0.56, charMat, 6.3, yardY + 0.25, 6.7, 0.2)
  addBoxLocal(fire, 0.68, 0.42, 0.5, charMat, 6.42, yardY + 0.71, 6.76, -0.15)
  addBoxLocal(fire, 0.7, 0.36, 0.5, charMat, 7.15, yardY + 0.18, 6.58, 0.35)
  addFlames(6.6, yardY + 0.15, 6.7, 1.1)

  // Spot B: burning cargo on the pontoon landing deck.
  addBoxLocal(fire, 0.7, 0.46, 0.52, charMat, -1.18, pierDeckY + 0.23, 1.5, 0.1)
  addBoxLocal(fire, 0.56, 0.38, 0.44, charMat, -0.72, pierDeckY + 0.19, 1.3, -0.25)
  addFlames(-0.9, pierDeckY + 0.12, 1.5, 0.95)

  // Spot C: burning cargo in the open garden yard west of the central path.
  addBoxLocal(fire, 0.74, 0.48, 0.54, charMat, 3.6, yardY + 0.24, 2.0, -0.1)
  addBoxLocal(fire, 0.6, 0.36, 0.48, charMat, 3.9, yardY + 0.18, 1.75, 0.3)
  addFlames(3.6, yardY + 0.14, 2.0, 1.0)

  addFleeingFigure(-1.0, pierDeckY, -0.6, Math.PI, clothMats[0])
  addFleeingFigure(4.2, yardY, 0.4, 1.1, clothMats[1])
  addFleeingFigure(12.6, yardY, 3.0, -1.8, clothMats[2])
  addFleeingFigure(4.6, yardY, 6.0, 0.5, clothMats[3])

  addBoat(-9.2, 2.8, -0.25, clothMats[1])
  addBoat(-10.4, -3.6, 0.35, clothMats[0])

  for (const [sx, sy, sz, ss] of [
    [6.6, yardY + 2.4, 6.7, 1.35], [7.0, yardY + 3.5, 7.0, 1.15],
    [3.6, yardY + 2.3, 2.0, 1.25], [-0.9, pierDeckY + 2.0, 1.5, 1.05],
  ] as Array<[number, number, number, number]>) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.62, 7, 5), smokeMat)
    puff.position.set(sx, sy, sz)
    puff.scale.set(ss, ss * 0.82, ss)
    fire.add(puff)
  }
  const emberGeo = new THREE.BoxGeometry(1, 1, 1)
  const ember = new THREE.InstancedMesh(emberGeo, emberMat, 30)
  const dummy = new THREE.Object3D()
  for (let i = 0; i < 30; i++) {
    const atPier = i >= 20
    const cx = atPier ? -0.9 : (i % 2 === 0 ? 6.6 : 3.6)
    const cz = atPier ? 1.5 : (i % 2 === 0 ? 6.7 : 2.0)
    const base = atPier ? pierDeckY : yardY
    dummy.position.set(cx + (hash2(i, 1.7) - 0.5) * 1.8, base + 0.4 + hash2(i, 5.3) * 1.6, cz + (hash2(i, 2.9) - 0.5) * 1.4)
    dummy.scale.setScalar(0.065)
    dummy.updateMatrix()
    ember.setMatrixAt(i, dummy.matrix)
  }
  ember.count = 30
  fire.add(ember)

  fire.traverse((o: THREE.Object3D) => {
    o.userData.detailState = L0_MODEL1.fireState
    o.userData.dynamic = true
    const mesh = o as unknown as THREE.Mesh
    if (mesh.isMesh) {
      mesh.castShadow = false
      mesh.receiveShadow = false
    }
  })
}

// =========================================================================
// model-1-update L0 upgrade: textures, animations and update-layout builders
// =========================================================================

function createKaresansuiGravelMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const SZ = 512
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  diffC.width = bumpC.width = SZ
  diffC.height = bumpC.height = SZ
  const dCtx = require2d(diffC)
  const bCtx = require2d(bumpC)
  dCtx.fillStyle = "#dcd8ce"
  dCtx.fillRect(0, 0, SZ, SZ)
  bCtx.fillStyle = "#808080"
  bCtx.fillRect(0, 0, SZ, SZ)
  for (let y = 0; y < SZ; y++) {
    const wave = Math.sin((y / SZ) * Math.PI * 28)
    const v = (218 + wave * 18) | 0
    dCtx.fillStyle = "rgb(" + v + "," + (v - 2) + "," + (v - 8) + ")"
    dCtx.fillRect(0, y, SZ, 1)
    const bv = (128 + wave * 75) | 0
    bCtx.fillStyle = "rgb(" + bv + "," + bv + "," + bv + ")"
    bCtx.fillRect(0, y, SZ, 1)
  }
  for (let i = 0; i < 3500; i++) {
    const x = hash2(i, 2.1) * SZ, y = hash2(i, 6.7) * SZ
    dCtx.fillStyle = i % 2 === 0 ? "rgba(90,88,82,0.18)" : "rgba(255,255,252,0.22)"
    dCtx.fillRect(x, y, 2, 2)
  }
  const map = new THREE.CanvasTexture(diffC)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(4, 4)
  map.colorSpace = THREE.SRGBColorSpace
  const bumpMap = new THREE.CanvasTexture(bumpC)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.repeat.set(4, 4)
  return { map, bumpMap }
}

function createRealSteleUpdateMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const W = 512, H = 2048
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  const roughC = document.createElement("canvas")
  diffC.width = bumpC.width = roughC.width = W
  diffC.height = bumpC.height = roughC.height = H
  const dCtx = require2d(diffC)
  const bCtx = require2d(bumpC)
  const rCtx = require2d(roughC)
  dCtx.fillStyle = "#c8c6be"
  dCtx.fillRect(0, 0, W, H)
  bCtx.fillStyle = "#e0e0e0"
  bCtx.fillRect(0, 0, W, H)
  rCtx.fillStyle = "#929292"
  rCtx.fillRect(0, 0, W, H)
  for (let i = 0; i < 8500; i++) {
    const x = hash2(i, 1.9) * W
    const y = hash2(i, 4.7) * H
    const sz = 1 + hash2(i, 8.2) * 3.0
    const grain = hash2(i, 3.3)
    if (grain > 0.62) dCtx.fillStyle = "rgba(248, 246, 240, 0.35)"
    else if (grain < 0.28) dCtx.fillStyle = "rgba(48, 50, 52, 0.28)"
    else dCtx.fillStyle = "rgba(145, 140, 128, 0.20)"
    dCtx.fillRect(x, y, sz, sz)
    bCtx.fillStyle = grain > 0.5 ? "rgba(250,250,250,0.18)" : "rgba(180,180,180,0.22)"
    bCtx.fillRect(x, y, sz, sz)
  }
  const topWeath = dCtx.createLinearGradient(0, 0, 0, H)
  topWeath.addColorStop(0.0, "rgba(72, 74, 66, 0.22)")
  topWeath.addColorStop(0.14, "rgba(72, 74, 66, 0.0)")
  topWeath.addColorStop(0.85, "rgba(72, 74, 66, 0.0)")
  topWeath.addColorStop(1.0, "rgba(62, 66, 52, 0.28)")
  dCtx.fillStyle = topWeath
  dCtx.fillRect(0, 0, W, H)
  const draw = (text: string, x: number, y: number, fontStr: string): void => {
    dCtx.font = bCtx.font = rCtx.font = fontStr
    dCtx.textAlign = bCtx.textAlign = rCtx.textAlign = "center"
    dCtx.textBaseline = bCtx.textBaseline = rCtx.textBaseline = "middle"
    bCtx.strokeStyle = "#707070"
    bCtx.lineWidth = 14
    bCtx.strokeText(text, x, y)
    bCtx.fillStyle = "#080808"
    bCtx.fillText(text, x, y)
    dCtx.fillStyle = "rgba(255,255,255,0.55)"
    dCtx.fillText(text, x + 2.5, y + 2.5)
    dCtx.fillStyle = "#222426"
    dCtx.fillText(text, x, y)
    rCtx.fillStyle = "#dcdcdc"
    rCtx.fillText(text, x, y)
  }
  // Real monument inscription restored from model-1-third version (user override; only allowed Japanese glyph content in L0).
  // Single vertical column, top to bottom, exactly as chiselled on the granite pillar.
  const STELE_INSCRIPTION = "アユチヤ日本人町の跡"
  const steleFont = '700 132px "Noto Serif JP", "Hiragino Mincho ProN", Georgia, serif'
  Array.from(STELE_INSCRIPTION).forEach((ch, idx) => draw(ch, W * 0.5, 205 + idx * 170, steleFont))
  const setup = (c: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(c)
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  return { map: setup(diffC, true), bumpMap: setup(bumpC, false), roughnessMap: setup(roughC, false) }
}

function createTradeRoutePanelMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const W = 1024, H = 600
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  diffC.width = bumpC.width = W
  diffC.height = bumpC.height = H
  const dCtx = require2d(diffC)
  const bCtx = require2d(bumpC)
  dCtx.fillStyle = "#d9c9a4"
  dCtx.fillRect(0, 0, W, H)
  bCtx.fillStyle = "#808080"
  bCtx.fillRect(0, 0, W, H)
  // Aged parchment grain
  for (let i = 0; i < 1400; i++) {
    const x = hash2(i, 2.3) * W
    const y = hash2(i, 5.9) * H
    const a = 0.04 + hash2(i, 7.1) * 0.06
    dCtx.fillStyle = i % 2 === 0 ? "rgba(255,246,222," + a + ")" : "rgba(90,68,42," + a + ")"
    dCtx.fillRect(x, y, 4 + hash2(i, 3.3) * 18, 2 + hash2(i, 8.1) * 4)
  }
  // Abstract sea basin and landmass silhouettes
  dCtx.fillStyle = "rgba(92,126,138,0.34)"
  dCtx.beginPath()
  dCtx.moveTo(70, 395)
  dCtx.bezierCurveTo(200, 330, 330, 372, 470, 320)
  dCtx.bezierCurveTo(640, 258, 800, 305, 962, 248)
  dCtx.lineTo(962, 512)
  dCtx.lineTo(70, 512)
  dCtx.closePath()
  dCtx.fill()
  dCtx.strokeStyle = "#6f7c60"
  dCtx.lineWidth = 3
  for (const [x0, y0, x1, y1, x2, y2] of [
    [180, 395, 245, 355, 300, 390], [330, 360, 425, 300, 520, 335],
    [560, 330, 680, 275, 815, 310], [700, 362, 790, 330, 880, 352],
  ] as Array<[number, number, number, number, number, number]>) {
    dCtx.beginPath()
    dCtx.moveTo(x0, y0)
    dCtx.quadraticCurveTo(x1, y1, x2, y2)
    dCtx.stroke()
  }
  // River lines converging on Ayutthaya
  dCtx.strokeStyle = "rgba(72,106,126,0.85)"
  dCtx.lineWidth = 4
  for (const [x0, y0, x1, y1] of [[470, 405, 520, 322], [500, 420, 532, 330], [520, 322, 460, 300]] as Array<[number, number, number, number]>) {
    dCtx.beginPath()
    dCtx.moveTo(x0, y0)
    dCtx.lineTo(x1, y1)
    dCtx.stroke()
  }
  // Trade routes (dashed arcs)
  const routes: Array<[number, number, number, number, string]> = [
    [530, 315, 795, 285, "#9b3b2c"], [530, 315, 728, 355, "#9b3b2c"],
    [530, 315, 388, 365, "#8a621f"], [530, 315, 245, 372, "#8a621f"],
    [530, 315, 882, 320, "#5a4a7a"],
  ]
  for (const [x0, y0, x1, y1, color] of routes) {
    dCtx.strokeStyle = color
    dCtx.lineWidth = 4
    dCtx.setLineDash([10, 7])
    const mx = (x0 + x1) * 0.5, my = Math.min(y0, y1) - 28
    dCtx.beginPath()
    dCtx.moveTo(x0, y0)
    dCtx.quadraticCurveTo(mx, my, x1, y1)
    dCtx.stroke()
    dCtx.setLineDash([])
    dCtx.fillStyle = color
    dCtx.beginPath()
    dCtx.arc(x1, y1, 8, 0, Math.PI * 2)
    dCtx.fill()
  }
  // Ayutthaya hub
  dCtx.fillStyle = "#8f2c1e"
  dCtx.beginPath()
  dCtx.arc(530, 315, 13, 0, Math.PI * 2)
  dCtx.fill()
  dCtx.strokeStyle = "#8f2c1e"
  dCtx.lineWidth = 3
  dCtx.beginPath()
  dCtx.arc(530, 315, 22, 0, Math.PI * 2)
  dCtx.stroke()
  // Port labels (Latin only)
  dCtx.fillStyle = "#2f2a22"
  dCtx.textAlign = "center"
  dCtx.textBaseline = "middle"
  dCtx.font = '700 23px "Sarabun", sans-serif'
  dCtx.fillText("AYUTTHAYA", 530, 282)
  dCtx.font = '600 20px "Sarabun", sans-serif'
  for (const [label, x, y] of [
    ["JAPAN", 795, 258], ["CHINA", 728, 382], ["INDIA", 388, 392], ["PERSIA", 245, 398], ["EUROPE", 882, 296],
  ] as Array<[string, number, number]>) dCtx.fillText(label, x, y)
  // Compass rose
  dCtx.save()
  dCtx.translate(126, 150)
  dCtx.strokeStyle = "#4a3c2a"
  dCtx.lineWidth = 3
  dCtx.beginPath()
  dCtx.arc(0, 0, 42, 0, Math.PI * 2)
  dCtx.stroke()
  dCtx.beginPath()
  dCtx.moveTo(0, -54); dCtx.lineTo(10, -10); dCtx.lineTo(54, 0); dCtx.lineTo(10, 10)
  dCtx.lineTo(0, 54); dCtx.lineTo(-10, 10); dCtx.lineTo(-54, 0); dCtx.lineTo(-10, -10); dCtx.closePath()
  dCtx.fillStyle = "#7a2f22"
  dCtx.fill()
  dCtx.fillStyle = "#e7d6b0"
  dCtx.beginPath()
  dCtx.moveTo(0, -54); dCtx.lineTo(10, -10); dCtx.lineTo(0, 0); dCtx.closePath()
  dCtx.fill()
  dCtx.restore()
  // Border and titles
  dCtx.strokeStyle = "#5a4530"
  dCtx.lineWidth = 8
  dCtx.strokeRect(24, 24, W - 48, H - 48)
  dCtx.strokeStyle = "#a9854f"
  dCtx.lineWidth = 2
  dCtx.strokeRect(36, 36, W - 72, H - 72)
  dCtx.fillStyle = "#3a2c1d"
  dCtx.font = '700 50px "Noto Serif Thai", "Sarabun", serif'
  dCtx.fillText("เส้นทางการค้าของกรุงศรีอยุธยา", W * 0.5, 92)
  dCtx.font = '600 27px "Sarabun", sans-serif'
  dCtx.fillStyle = "#5b4933"
  dCtx.fillText("TRADE ROUTES OF AYUTTHAYA, 17th CENTURY", W * 0.5, 140)
  dCtx.font = '400 21px "Sarabun", sans-serif'
  dCtx.fillText("ชุมชนต่างชาติและการค้าเรือประทับตราแดง, FOREIGN COMMUNITIES AND RED-SEAL TRADE", W * 0.5, H - 62)
  // Bump from darker ink areas
  bCtx.fillStyle = "#c8c8c8"
  bCtx.font = '700 50px "Noto Serif Thai", "Sarabun", serif'
  bCtx.textAlign = "center"
  bCtx.textBaseline = "middle"
  bCtx.fillText("เส้นทางการค้าของกรุงศรีอยุธยา", W * 0.5, 92)
  bCtx.fillStyle = "#d0d0d0"
  bCtx.beginPath()
  bCtx.arc(530, 315, 13, 0, Math.PI * 2)
  bCtx.fill()
  const map = new THREE.CanvasTexture(diffC)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const bumpMap = new THREE.CanvasTexture(bumpC)
  bumpMap.anisotropy = 8
  return { map, bumpMap }
}

type PlaqueLine = { text: string; y: number; font: string; color?: string }

function createTJAPlaqueMaps(lines: PlaqueLine[], bgHex = "#23201d", borderHex = "#d8b268"): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const W = 1024, H = 640
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  diffC.width = bumpC.width = W
  diffC.height = bumpC.height = H
  const dCtx = require2d(diffC)
  const bCtx = require2d(bumpC)
  dCtx.fillStyle = bgHex
  dCtx.fillRect(0, 0, W, H)
  bCtx.fillStyle = "#505050"
  bCtx.fillRect(0, 0, W, H)
  for (const [p, lw] of [[22, 10], [40, 3]] as Array<[number, number]>) {
    dCtx.strokeStyle = borderHex
    dCtx.lineWidth = lw
    dCtx.strokeRect(p, p, W - p * 2, H - p * 2)
    bCtx.strokeStyle = "#efefef"
    bCtx.lineWidth = lw + 3
    bCtx.strokeRect(p, p, W - p * 2, H - p * 2)
  }
  lines.forEach(({ text, y, font, color }) => {
    dCtx.font = bCtx.font = font
    dCtx.textAlign = bCtx.textAlign = "center"
    dCtx.textBaseline = bCtx.textBaseline = "middle"
    dCtx.fillStyle = color || "#f2d99e"
    dCtx.fillText(text, W * 0.5, y)
    bCtx.fillStyle = "#ffffff"
    bCtx.fillText(text, W * 0.5, y)
  })
  const map = new THREE.CanvasTexture(diffC)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const bumpMap = new THREE.CanvasTexture(bumpC)
  bumpMap.anisotropy = 8
  return { map, bumpMap }
}

function createKoinoboriTexture(bodyHex = "#d93829"): THREE.CanvasTexture {
  const W = 512, H = 256
  const c = document.createElement("canvas")
  c.width = W
  c.height = H
  const ctx = require2d(c)
  ctx.fillStyle = bodyHex
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = "#f7f3ea"
  ctx.fillRect(0, 0, 96, H)
  ctx.fillStyle = "#181818"
  ctx.beginPath(); ctx.arc(54, H * 0.28, 22, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(54, H * 0.72, 22, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = "#eab84f"
  ctx.lineWidth = 5
  ctx.beginPath(); ctx.arc(54, H * 0.28, 28, 0, Math.PI * 2); ctx.stroke()
  ctx.beginPath(); ctx.arc(54, H * 0.72, 28, 0, Math.PI * 2); ctx.stroke()
  ctx.strokeStyle = "rgba(255, 245, 215, 0.82)"
  ctx.lineWidth = 3.5
  for (let col = 2; col < 11; col++) {
    for (let row = 0; row < 6; row++) {
      const cx = 75 + col * 40
      const cy = row * 46 + (col % 2) * 23
      ctx.beginPath()
      ctx.arc(cx, cy, 22, -Math.PI * 0.48, Math.PI * 0.48)
      ctx.stroke()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function createKoiScaleTexture(): { map: THREE.CanvasTexture } {
  const SZ = 128
  const c = document.createElement("canvas")
  c.width = c.height = SZ
  const ctx = require2d(c)
  ctx.fillStyle = "#f0eadc"
  ctx.fillRect(0, 0, SZ, SZ)
  ctx.strokeStyle = "rgba(50,42,32,0.35)"
  ctx.lineWidth = 2
  for (let y = 0; y < SZ + 16; y += 16) {
    for (let x = 0; x < SZ + 16; x += 16) {
      ctx.beginPath()
      ctx.arc(x + ((y / 16) % 2) * 8, y, 9, 0.15 * Math.PI, 0.85 * Math.PI)
      ctx.stroke()
    }
  }
  const map = new THREE.CanvasTexture(c)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  return { map }
}

// --- Animation registry (SceneRoot calls updateL0Animations with elapsed/frozen) ---

type ChimeInstAnim = {
  bells: THREE.InstancedMesh
  strips: THREE.InstancedMesh
  items: Array<{ x: number; y: number; z: number; phase: number }>
}
type KoinoboriAnim = { geo: THREE.BufferGeometry; baseY: Float32Array; baseZ: Float32Array; len: number; phase: number }
const l0Anim = {
  chimes: null as ChimeInstAnim | null,
  koinobori: [] as KoinoboriAnim[],
  waterUniforms: [] as Array<{ value: number }>,
}
const chimeDummy = new THREE.Object3D()
const chimeM1 = new THREE.Matrix4()
const chimeM2 = new THREE.Matrix4()
const chimeM3 = new THREE.Matrix4()

export function updateL0Animations(elapsed: number, frozen: boolean): void {
  const t = frozen ? 0 : elapsed
  if (l0Anim.chimes) {
    const amp = frozen ? 0 : 1
    const { bells, strips, items } = l0Anim.chimes
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      chimeDummy.position.set(it.x, it.y, it.z)
      chimeDummy.rotation.set(Math.cos(t * 2.1 + it.phase) * 0.14 * amp, 0, Math.sin(t * 2.6 + it.phase) * 0.24 * amp)
      chimeDummy.updateMatrix()
      chimeM1.makeTranslation(0, -0.14, 0)
      chimeM2.multiplyMatrices(chimeDummy.matrix, chimeM1)
      bells.setMatrixAt(i, chimeM2)
      chimeM1.makeTranslation(0, -0.18, 0)
      chimeM3.makeRotationZ(Math.sin(t * 3.1 + it.phase * 0.7) * 0.16 * amp)
      chimeM1.multiply(chimeM3)
      chimeM2.multiplyMatrices(chimeDummy.matrix, chimeM1)
      strips.setMatrixAt(i, chimeM2)
    }
    bells.instanceMatrix.needsUpdate = true
    strips.instanceMatrix.needsUpdate = true
  }
  for (const koi of l0Anim.koinobori) {
    const pos = koi.geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      if (frozen) {
        pos.setY(i, koi.baseY[i])
        pos.setZ(i, koi.baseZ[i])
      } else {
        const x = pos.getX(i)
        const tailAmt = Math.min(1, Math.abs(x) / koi.len)
        pos.setY(i, koi.baseY[i] + Math.cos(x * 2.8 + t * 3.6 + koi.phase) * 0.05 * tailAmt)
        pos.setZ(i, koi.baseZ[i] + Math.sin(x * 3.6 + t * 4.5 + koi.phase) * 0.14 * tailAmt)
      }
    }
    pos.needsUpdate = true
  }
  for (const u of l0Anim.waterUniforms) u.value = t
}

function koiStreamCenterXModel(z: number): number {
  return 4.6 + Math.sin(z * 0.16) * 0.55
}

function koiStreamHalfWModel(z: number): number {
  return 1.05 + Math.cos((z + 5.5) * 0.18) * 0.22
}

// Height of the carved stream channel at a model position (matches the L0 cap in groundDetail.ts).
function koiStreamGroundYModel(x: number, z: number): number {
  const cx = koiStreamCenterXModel(z)
  const hw = koiStreamHalfWModel(z)
  const d = Math.abs(x - cx)
  const p = Math.max(0, 1 - Math.max(0, d - hw * 0.55) / (hw * 0.45 + 0.35))
  const zFade = Math.min(1, Math.min((z + 15.0) / 2.2, (4.0 - z) / 2.2))
  const mix = p * p * (3 - 2 * p) * Math.max(0, zFade)
  return 1.644 - 0.68 * mix
}

function makeRod(parent: THREE.Object3D, mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.03, radial = 8): THREE.Mesh {
  const d = b.clone().sub(a)
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), radial), mat)
  m.position.copy(a).addScaledVector(d, 0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())
  m.castShadow = true
  parent.add(m)
  return m
}

function createUpdateToro(pal: Model1Palette, scale = 1): THREE.Group {
  const g = new THREE.Group()
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.16, 6), pal.lightGraniteMat)
  base.position.y = 0.08
  const baseTop = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.1, 6), pal.darkGraniteMat)
  baseTop.position.y = 0.21
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.13, 0.68, 10), pal.lightGraniteMat)
  shaft.position.y = 0.58
  const shaftRing = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.025, 6, 10), pal.lightGraniteMat)
  shaftRing.rotation.x = Math.PI / 2
  shaftRing.position.y = 0.56
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.18, 0.16, 6), pal.lightGraniteMat)
  mid.position.y = 0.99
  const fireCore = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), pal.toroLightMat)
  fireCore.position.y = 1.2
  for (const [fx, fz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]] as Array<[number, number]>) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.055), pal.lightGraniteMat)
    post.position.set(fx, 1.2, fz)
    g.add(post)
  }
  const fireCap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.4), pal.lightGraniteMat)
  fireCap.position.y = 1.38
  const kasa = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.26, 6), pal.lightGraniteMat)
  kasa.position.y = 1.55
  const hoju = new THREE.Mesh(new THREE.SphereGeometry(0.078, 8, 8), pal.lightGraniteMat)
  hoju.scale.y = 1.35
  hoju.position.y = 1.72
  g.add(base, baseTop, shaft, shaftRing, mid, fireCore, fireCap, kasa, hoju)
  g.scale.setScalar(scale)
  return g
}

// --- Third-version visual upgrades: kawara roof tiles, multi-course brick, bronze armor maps, perforated walls ---

function createKawaraRoofTileMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const SZ = 512
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  const roughC = document.createElement("canvas")
  diffC.width = bumpC.width = roughC.width = SZ
  diffC.height = bumpC.height = roughC.height = SZ
  const dCtx = require2d(diffC)
  const bCtx = require2d(bumpC)
  const rCtx = require2d(roughC)
  const cols = 16, rows = 12
  const cw = SZ / cols, rh = SZ / rows
  for (let x = 0; x < SZ; x++) {
    const u = (x % cw) / cw
    const rollProfile = u < 0.38 ? Math.sin((u / 0.38) * Math.PI) : -0.25 * Math.sin(((u - 0.38) / 0.62) * Math.PI)
    const lum = (50 + rollProfile * 26) | 0
    dCtx.fillStyle = "rgb(" + lum + "," + (lum + 3) + "," + (lum + 7) + ")"
    dCtx.fillRect(x, 0, 1, SZ)
    const bv = Math.max(8, Math.min(250, (128 + rollProfile * 112) | 0))
    bCtx.fillStyle = "rgb(" + bv + "," + bv + "," + bv + ")"
    bCtx.fillRect(x, 0, 1, SZ)
    const rv = (118 - rollProfile * 36) | 0
    rCtx.fillStyle = "rgb(" + rv + "," + rv + "," + rv + ")"
    rCtx.fillRect(x, 0, 1, SZ)
  }
  for (let rr = 0; rr <= rows; rr++) {
    const y = rr * rh
    dCtx.fillStyle = "rgba(10, 12, 14, 0.58)"
    dCtx.fillRect(0, y, SZ, 4)
    dCtx.fillStyle = "rgba(140, 148, 158, 0.22)"
    dCtx.fillRect(0, y + 4, SZ, 2)
    bCtx.fillStyle = "#121212"
    bCtx.fillRect(0, y, SZ, 5)
    bCtx.fillStyle = "#efefef"
    bCtx.fillRect(0, y + 5, SZ, 3)
  }
  for (let i = 0; i < 2400; i++) {
    const x = hash2(i, 3.1) * SZ, y = hash2(i, 7.7) * SZ
    dCtx.fillStyle = i % 2 === 0 ? "rgba(160,168,176,0.08)" : "rgba(18,20,22,0.12)"
    dCtx.fillRect(x, y, 2, 2)
  }
  const wrap = (c: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(5, 3)
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  return { map: wrap(diffC, true), bumpMap: wrap(bumpC, false), roughnessMap: wrap(roughC, false) }
}

function createMultiCourseBrickMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const SZ = 512
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  diffC.width = bumpC.width = SZ
  diffC.height = bumpC.height = SZ
  const dCtx = require2d(diffC)
  const bCtx = require2d(bumpC)
  dCtx.fillStyle = "#756658"
  dCtx.fillRect(0, 0, SZ, SZ)
  bCtx.fillStyle = "#202020"
  bCtx.fillRect(0, 0, SZ, SZ)
  const rows = 24, cols = 8
  const rh = SZ / rows, cw = SZ / cols
  for (let rr = 0; rr < rows; rr++) {
    const off = (rr % 2) * (cw * 0.5)
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + off, y = rr * rh
      const seed = hash2(c + rr * 17.3, rr * 5.9)
      const cr = (168 + (seed - 0.5) * 48) | 0
      const cg = (86 + (seed - 0.5) * 30) | 0
      const cb = (58 + (seed - 0.5) * 22) | 0
      dCtx.fillStyle = "rgb(" + cr + "," + cg + "," + cb + ")"
      dCtx.fillRect(x + 2, y + 2, cw - 4, rh - 4)
      const bv = (175 + seed * 65) | 0
      bCtx.fillStyle = "rgb(" + bv + "," + bv + "," + bv + ")"
      bCtx.fillRect(x + 2, y + 2, cw - 4, rh - 4)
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

function createBronzeArmorMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const SZ = 256
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  diffC.width = bumpC.width = SZ
  diffC.height = bumpC.height = SZ
  const dCtx = require2d(diffC)
  const bCtx = require2d(bumpC)
  dCtx.fillStyle = "#4c3c2a"
  dCtx.fillRect(0, 0, SZ, SZ)
  bCtx.fillStyle = "#808080"
  bCtx.fillRect(0, 0, SZ, SZ)
  for (let y = 0; y < SZ; y += 16) {
    dCtx.fillStyle = "rgba(20, 14, 8, 0.45)"
    dCtx.fillRect(0, y, SZ, 2.5)
    bCtx.fillStyle = "#242424"
    bCtx.fillRect(0, y, SZ, 3)
    for (let x = 0; x < SZ; x += 12) {
      dCtx.fillStyle = (x / 12) % 2 === 0 ? "rgba(110, 92, 64, 0.28)" : "rgba(62, 78, 64, 0.16)"
      dCtx.fillRect(x + 2, y + 3, 8, 12)
      bCtx.fillStyle = "#d8d8d8"
      bCtx.fillRect(x + 2, y + 3, 8, 12)
    }
  }
  const map = new THREE.CanvasTexture(diffC)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(2, 3)
  map.colorSpace = THREE.SRGBColorSpace
  const bumpMap = new THREE.CanvasTexture(bumpC)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.repeat.set(2, 3)
  return { map, bumpMap }
}

type WallOpening = { x: number; y: number; w: number; h: number }

function createPerforatedMuseumWall(
  pal: Model1Palette, w: number, h: number, thick: number, openings: WallOpening[], mat: THREE.Material,
): THREE.Mesh {
  const shape = new THREE.Shape()
  shape.moveTo(-w * 0.5, 0)
  shape.lineTo(w * 0.5, 0)
  shape.lineTo(w * 0.5, h)
  shape.lineTo(-w * 0.5, h)
  shape.closePath()
  for (const op of openings) {
    const hole = new THREE.Path()
    hole.moveTo(op.x - op.w * 0.5, op.y)
    hole.lineTo(op.x + op.w * 0.5, op.y)
    hole.lineTo(op.x + op.w * 0.5, op.y + op.h)
    hole.lineTo(op.x - op.w * 0.5, op.y + op.h)
    hole.closePath()
    shape.holes.push(hole)
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false })
  geo.translate(0, 0, -thick * 0.5)
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = true
  m.receiveShadow = true
  void pal
  return m
}

function createSlattedWindowInsert(
  pal: Model1Palette, w: number, h: number, thick = 0.28,
): THREE.Group {
  const g = new THREE.Group()
  const topF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.07, thick + 0.06), pal.darkTimberMat)
  topF.position.y = h
  const botSill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.08, thick + 0.12), pal.darkTimberMat)
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pal.glassShowcaseMat)
  pane.position.y = h * 0.5
  g.add(topF, botSill, pane)
  for (const sx of [-w * 0.5, 0, w * 0.5]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, thick + 0.04), pal.darkTimberMat)
    jamb.position.set(sx, h * 0.5, 0)
    g.add(jamb)
  }
  for (let k = -w * 0.44; k <= w * 0.44; k += 0.16) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.022, h - 0.08, 0.03), pal.teakPlankMat)
    slat.position.set(k, h * 0.5, thick * 0.45)
    g.add(slat)
  }
  return g
}

// --- Update builder 1: real open-air granite monument, TJA lectern + roofed entrance gate ---

function buildUpdateMonumentAndGate(site: THREE.Group, pal: Model1Palette, steleRoot: THREE.Group): THREE.Group {
  // steleRoot already carries model transform for the open-air monument
  const gravelBed = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.06, 4.4), pal.gravelMat)
  gravelBed.position.y = 0.03
  gravelBed.receiveShadow = true
  steleRoot.add(gravelBed)
  const curbRing = createInterlockingMasonryRing(pal, {
    width: 5.4, depth: 4.6, courses: 2, brickLen: 0.36, brickH: 0.08, brickThick: 0.16,
  })
  steleRoot.add(curbRing)
  const pedTier1 = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.28, 2.05), pal.darkGraniteMat)
  pedTier1.position.y = 0.20
  const pedTier2 = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.38, 1.38), pal.lightGraniteMat)
  pedTier2.position.y = 0.53
  const pedSocket = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.18, 0.82), pal.darkGraniteMat)
  pedSocket.position.y = 0.81
  for (const m of [pedTier1, pedTier2, pedSocket]) { m.castShadow = true; m.receiveShadow = true }
  steleRoot.add(pedTier1, pedTier2, pedSocket)
  const shaftW = 0.58, shaftH = 2.38, shaftD = 0.42
  const shaftBaseY = 0.90
  const stelePillar = new THREE.Mesh(
    new THREE.BoxGeometry(shaftW, shaftH, shaftD),
    [pal.lightGraniteMat, pal.lightGraniteMat, pal.lightGraniteMat, pal.lightGraniteMat, pal.realSteleFrontMat, pal.lightGraniteMat],
  )
  stelePillar.position.y = shaftBaseY + shaftH * 0.5
  stelePillar.castShadow = true
  // Cap highlight wash on the inscription face so the chiselled glyphs stay readable at detail 0-4.
  stelePillar.userData.largeWash = true
  steleRoot.add(stelePillar)
  const topChamfer = new THREE.Mesh(new THREE.ConeGeometry(0.41, 0.11, 4), pal.lightGraniteMat)
  topChamfer.rotation.y = Math.PI / 4
  topChamfer.scale.set(1.0, 1.0, shaftD / shaftW)
  topChamfer.position.y = shaftBaseY + shaftH + 0.055
  steleRoot.add(topChamfer)
  const postCoords: Array<[number, number]> = [
    [-2.2, -1.8], [0, -1.8], [2.2, -1.8], [2.2, 0.0], [2.2, 1.8], [0, 1.8], [-2.2, 1.8], [-2.2, 0.0],
  ]
  for (let i = 0; i < postCoords.length; i++) {
    const [px, pz] = postCoords[i]
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.14), pal.lightGraniteMat)
    post.position.set(px, 0.36, pz)
    post.castShadow = true
    steleRoot.add(post)
    const [nx, nz] = postCoords[(i + 1) % postCoords.length]
    const p0 = new THREE.Vector3(px, 0.58, pz)
    const p2 = new THREE.Vector3(nx, 0.58, nz)
    const pMid = p0.clone().lerp(p2, 0.5)
    pMid.y -= 0.14
    const chain = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p0, pMid, p2]), 12, 0.014, 6, false),
      pal.ironBlackMat,
    )
    steleRoot.add(chain)
    // Granite post collar and lotus finial enrichment
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.07, 0.20), pal.darkGraniteMat)
    collar.position.set(px, 0.68, pz)
    steleRoot.add(collar)
  }
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x3b662b, roughness: 0.88 })
  for (const [sx, sz, r] of [[-1.65, -1.1, 0.45], [1.65, -1.1, 0.48], [-1.5, 0.9, 0.36], [1.5, 0.9, 0.38]] as Array<[number, number, number]>) {
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 2), shrubMat)
    bush.scale.y = 0.76
    bush.position.set(sx, r * 0.62, sz)
    bush.castShadow = true
    steleRoot.add(bush)
  }
  const tjaLectern = new THREE.Group()
  tjaLectern.position.set(1.5, 0, 2.55)
  tjaLectern.rotation.y = -0.25
  const lPad = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.95), pal.lightGraniteMat)
  lPad.position.y = 0.04
  lPad.receiveShadow = true
  const lPed = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.68, 0.62), pal.darkGraniteMat)
  lPed.position.y = 0.38
  lPed.castShadow = true
  const lBoard = new THREE.Mesh(
    new THREE.BoxGeometry(1.24, 0.04, 0.78),
    [pal.ironBlackMat, pal.ironBlackMat, pal.historyPlaqueMat, pal.ironBlackMat, pal.ironBlackMat, pal.ironBlackMat],
  )
  lBoard.position.set(0, 0.78, 0.04)
  lBoard.rotation.x = 0.55
  tjaLectern.add(lPad, lPed, lBoard)
  steleRoot.add(tjaLectern)
  mergeSubtreeByMaterial(steleRoot, null)

  // Entrance gate group (in village context)
  const gateGrp = new THREE.Group()
  gateGrp.name = "l0Gate"
  gateGrp.userData.role = "gate"
  gateGrp.position.set(31.8, 1.60, 0.8)
  for (const gz of [-2.35, 2.35]) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.18, 8), pal.darkGraniteMat)
    pad.position.set(0, 0.09, gz)
    const mainPillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.15, 0.32), pal.darkTimberMat)
    mainPillar.position.set(0, 2.15, gz)
    mainPillar.castShadow = true
    for (const sx of [-0.95, 0.95]) {
      const subPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.85, 0.18), pal.darkTimberMat)
      subPost.position.set(sx, 1.45, gz)
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.32), pal.lightGraniteMat)
      foot.position.set(sx, 0.05, gz)
      const tie = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.16), pal.darkTimberMat)
      tie.position.set(0, 2.65, gz)
      // Upper bracket arms with wedges
      for (const wy of [3.35, 3.62]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.20), pal.darkTimberMat)
        arm.position.set(sx * 0.72, wy, gz)
        gateGrp.add(arm)
        const wedge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.12), pal.darkTimberMat)
        wedge.position.set(sx * 0.72, wy + 0.16, gz)
        gateGrp.add(wedge)
      }
      gateGrp.add(subPost, foot, tie)
    }
    gateGrp.add(pad, mainPillar)
  }
  const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 5.6), pal.darkTimberMat)
  gateBeam.position.set(0, 3.85, 0)
  const gateSignBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.96, 3.65),
    [pal.gateSignMat, pal.gateSignMat, pal.darkTimberMat, pal.darkTimberMat, pal.darkTimberMat, pal.darkTimberMat],
  )
  gateSignBoard.position.set(0.18, 3.32, 0)
  gateGrp.add(gateBeam, gateSignBoard)
  for (const sgn of [-1, 1]) {
    const gSlope = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.12, 6.4), pal.kawaraTileMat)
    gSlope.position.set(sgn * 0.68, 4.48, 0)
    gSlope.rotation.z = -sgn * 0.44
    gSlope.castShadow = true
    gateGrp.add(gSlope)
    // Instanced tile rows on gate roof
    const tiles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 1.72, 6, 1, false, 0, Math.PI), pal.kawaraTileMat, 24)
    const td = new THREE.Object3D()
    for (let k = 0; k < 24; k++) {
      const tz = -3.05 + (k / 23) * 6.1
      td.position.set(sgn * 0.68, 4.55, tz)
      td.rotation.set(0, 0, -sgn * 0.44 + Math.PI / 2)
      td.updateMatrix()
      tiles.setMatrixAt(k, td.matrix)
    }
    gateGrp.add(tiles)
    // Eave rafter tails under both roof slopes
    for (let k = 0; k < 12; k++) {
      const rz = -3.0 + (k / 11) * 6.0
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.08), pal.darkTimberMat)
      rafter.position.set(sgn * 0.66, 4.36, rz)
      rafter.rotation.z = -sgn * 0.44
      gateGrp.add(rafter)
    }
    const barge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 6.46), pal.darkTimberMat)
    barge.position.set(sgn * 1.38, 4.13, 0)
    gateGrp.add(barge)
  }
  const gRidge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 6.6), pal.kawaraTileMat)
  gRidge.position.set(0, 4.86, 0)
  gateGrp.add(gRidge)
  for (const gz of [-3.3, 3.3]) {
    const oni = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.22), pal.kawaraTileMat)
    oni.position.set(0, 4.92, gz)
    gateGrp.add(oni)
  }
  site.add(gateGrp)
  return gateGrp
}

// --- Update builder 2: Yamada Nagamasa bronze statue + furin pergola + koinobori pole ---

function buildUpdateStatueAndFurin(site: THREE.Group, pal: Model1Palette): THREE.Group {
  const root = new THREE.Group()
  root.name = "l0StatueFurin"
  const statueRoot = new THREE.Group()
  statueRoot.name = "l0Statue"
  statueRoot.userData.role = "statue"
  statueRoot.position.set(18.3, 1.60, 5.6)
  statueRoot.rotation.y = Math.PI + 0.45
  const p0 = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.22, 2.75), pal.darkGraniteMat)
  p0.position.y = 0.11
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.24, 2.35), pal.lightGraniteMat)
  p1.position.y = 0.34
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.12, 1.6), pal.lightGraniteMat)
  p2.position.y = 1.0
  const pCap = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.14, 1.78), pal.darkGraniteMat)
  pCap.position.y = 1.64
  for (const m of [p0, p1, p2, pCap]) { m.castShadow = true; m.receiveShadow = true }
  statueRoot.add(p0, p1, p2, pCap)
  // Bronze inscription plaque on pedestal
  const pedPlaque = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.36, 0.04), pal.bronzeMat)
  pedPlaque.position.set(0, 1.0, 0.81)
  const pedPlaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.46, 0.03), pal.darkGraniteMat)
  pedPlaqueFrame.position.set(0, 1.0, 0.80)
  statueRoot.add(pedPlaqueFrame, pedPlaque)
  const sam = new THREE.Group()
  sam.position.y = 1.72
  for (const sx of [-0.22, 0.22]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.82, 10), pal.statueBronzeMat)
    leg.position.set(sx, 0.41, sx < 0 ? 0.06 : -0.05)
    leg.rotation.z = sx * -0.06
    leg.castShadow = true
    sam.add(leg)
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 6), pal.statueBronzeMat)
    knee.position.set(sx, 0.42, sx < 0 ? 0.10 : -0.02)
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.3), pal.statueBronzeMat)
    foot.position.set(sx, 0.05, 0.06)
    sam.add(knee, foot)
  }
  for (let t = 0; t < 6; t++) {
    const a = (t / 6) * Math.PI * 2
    const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.05), pal.statueBronzeMat)
    tasset.position.set(Math.sin(a) * 0.26, 0.88, Math.cos(a) * 0.22)
    tasset.rotation.y = a
    tasset.rotation.x = 0.24
    sam.add(tasset)
  }
  const cuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.23, 0.62, 12), pal.statueBronzeMat)
  cuirass.scale.set(1.15, 1.0, 0.82)
  cuirass.position.y = 1.32
  cuirass.castShadow = true
  sam.add(cuirass)
  for (let r = 0; r < 5; r++) {
    const lamel = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.016, 6, 16), pal.statueBronzeMat)
    lamel.scale.set(1.16, 0.84, 1.0)
    lamel.rotation.x = Math.PI / 2
    lamel.position.y = 1.10 + r * 0.10
    sam.add(lamel)
  }
  for (const sgn of [-1, 1]) {
    const sode = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.4, 0.34), pal.statueBronzeMat)
    sode.position.set(sgn * 0.38, 1.47, 0)
    sode.rotation.z = sgn * -0.22
    const sodeLame = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.36, 0.38), pal.statueBronzeMat)
    sodeLame.position.set(sgn * 0.42, 1.42, 0)
    sodeLame.rotation.z = sgn * -0.22
    sam.add(sode, sodeLame)
    const arm = makeRod(sam, pal.statueBronzeMat, new THREE.Vector3(sgn * 0.33, 1.54, 0), new THREE.Vector3(sgn * (sgn < 0 ? 0.28 : 0.36), 1.02, sgn < 0 ? 0.24 : 0.12), 0.085)
    void arm
  }
  const katana = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 1.12, 8), pal.statueBronzeMat)
  katana.position.set(-0.28, 0.94, -0.05)
  katana.rotation.x = Math.PI / 2 - 0.38
  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.014, 10), pal.brassWokMat)
  tsuba.rotation.x = Math.PI / 2 - 0.38
  tsuba.position.set(-0.28, 1.08, 0.30)
  sam.add(katana, tsuba)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 16), pal.statueFaceBronzeMat)
  head.scale.y = 1.15
  head.position.y = 1.78
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.06), pal.statueFaceBronzeMat)
  brow.position.set(0, 1.86, 0.13)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.068, 5), pal.statueFaceBronzeMat)
  nose.position.set(0, 1.79, 0.155)
  const chinGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.08, 10, 1, false, -Math.PI * 0.45, Math.PI * 0.9), pal.statueBronzeMat)
  chinGuard.position.set(0, 1.69, 0.065)
  const kabutoBowl = new THREE.Mesh(new THREE.SphereGeometry(0.172, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), pal.statueBronzeMat)
  kabutoBowl.position.y = 1.82
  const mabizashi = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.09), pal.statueBronzeMat)
  mabizashi.position.set(0, 1.84, 0.14)
  mabizashi.rotation.x = 0.28
  const shikoro = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.22, 12, 1, true, Math.PI * 0.65, Math.PI * 1.7), pal.statueBronzeMat)
  shikoro.position.y = 1.74
  const maedate = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 6, 16, Math.PI * 1.25), pal.brassWokMat)
  maedate.rotation.z = Math.PI * 0.88
  maedate.position.set(0, 2.02, 0.16)
  sam.add(head, brow, nose, chinGuard, kabutoBowl, mabizashi, shikoro, maedate)
  statueRoot.add(sam)
  root.add(statueRoot)

  // Slatted iron pergola over the main path; chimes hang from the crossbars.
  const pergola = new THREE.Group()
  pergola.name = "l0Pergola"
  pergola.userData.role = "pergola"
  pergola.position.set(20.5, 1.60, 0.8)
  const frame = new THREE.Group()
  const pLen = 7.6, pWid = 2.9, pH = 2.75
  for (let px = -pLen * 0.5; px <= pLen * 0.5 + 0.01; px += 1.9) {
    for (const pz of [-pWid * 0.5, pWid * 0.5]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, pH, 8), pal.ironBlackMat)
      post.position.set(px, pH * 0.5, pz)
      post.castShadow = true
      frame.add(post)
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.10, 8), pal.darkGraniteMat)
      foot.position.set(px, 0.05, pz)
      frame.add(foot)
    }
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, pWid + 0.4), pal.ironBlackMat)
    crossBar.position.set(px, pH, 0)
    frame.add(crossBar)
  }
  for (const lz of [-pWid * 0.5, -0.5, 0.5, pWid * 0.5]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(pLen + 0.4, 0.04, 0.04), pal.ironBlackMat)
    rail.position.set(0, pH + 0.03, lz)
    frame.add(rail)
  }
  pergola.add(frame)
  root.add(pergola)

  const chimeCoords: Array<[number, number, number]> = []
  for (let gx = -3.36; gx <= 3.36; gx += 0.84) {
    for (const gz of [-1.42, -0.72, 0.72, 1.42]) chimeCoords.push([gx, pH, gz])
  }
  const glassBellMat = new THREE.MeshStandardMaterial({
    color: 0xdcf3ff, transparent: true, opacity: 0.62, roughness: 0.06, metalness: 0.08,
  })
  const stripMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide })
  const bellGeo = new THREE.SphereGeometry(0.058, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.72)
  const stripGeo = new THREE.PlaneGeometry(0.048, 0.22)
  stripGeo.translate(0, -0.11, 0)
  const bellInst = new THREE.InstancedMesh(bellGeo, glassBellMat, chimeCoords.length)
  const stripInst = new THREE.InstancedMesh(stripGeo, stripMat, chimeCoords.length)
  bellInst.name = "l0ChimeBells"
  stripInst.name = "l0ChimeStrips"
  bellInst.castShadow = false
  stripInst.castShadow = false
  bellInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  stripInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const tanzakuColors = [0xf46c6b, 0x5ab4e6, 0xf7d060, 0x8ad47e, 0xf3a6d8]
  const color = new THREE.Color()
  const chimeItems: Array<{ x: number; y: number; z: number; phase: number }> = []
  for (let i = 0; i < chimeCoords.length; i++) {
    const [gx, gy, gz] = chimeCoords[i]
    chimeItems.push({ x: gx, y: gy, z: gz, phase: gx * 1.9 + gz * 2.3 })
    color.setHex(tanzakuColors[Math.abs(Math.round(gx * 7 + gz * 3)) % tanzakuColors.length])
    stripInst.setColorAt(i, color)
  }
  if (stripInst.instanceColor) stripInst.instanceColor.needsUpdate = true
  pergola.add(bellInst, stripInst)
  l0Anim.chimes = { bells: bellInst, strips: stripInst, items: chimeItems }

  // Koinobori pole beside the pergola west end
  const koinoboriPole = new THREE.Group()
  koinoboriPole.name = "l0KoinoboriPole"
  koinoboriPole.userData.role = "koinobori"
  koinoboriPole.position.set(-5.1, 0, 2.15)
  const poleMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 6.4, 8), pal.bambooGreenMat)
  poleMesh.position.y = 3.2
  poleMesh.castShadow = true
  const poleFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.14, 8), pal.darkGraniteMat)
  poleFoot.position.y = 0.07
  const vane = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), pal.brassWokMat)
  vane.position.y = 6.48
  koinoboriPole.add(poleFoot, poleMesh, vane)
  const carpGroup = new THREE.Group()
  carpGroup.userData.dynamic = true
  const koiConfigs = [
    { y: 5.85, len: 1.85, r: 0.22, mat: pal.koinoboriMats.black },
    { y: 5.10, len: 1.50, r: 0.18, mat: pal.koinoboriMats.red },
    { y: 4.45, len: 1.20, r: 0.15, mat: pal.koinoboriMats.blue },
  ]
  for (const kc of koiConfigs) {
    const cGeo = new THREE.CylinderGeometry(kc.r, kc.r * 0.62, kc.len, 12, 10, true)
    cGeo.rotateZ(Math.PI / 2)
    cGeo.translate(-kc.len * 0.5 - 0.12, 0, 0)
    const baseY = new Float32Array(cGeo.attributes.position.count)
    const baseZ = new Float32Array(cGeo.attributes.position.count)
    for (let i = 0; i < baseY.length; i++) {
      baseY[i] = cGeo.attributes.position.getY(i)
      baseZ[i] = cGeo.attributes.position.getZ(i)
    }
    const carp = new THREE.Mesh(cGeo, kc.mat)
    carp.position.set(0, kc.y, 0)
    carp.castShadow = true
    carpGroup.add(carp)
    l0Anim.koinobori.push({ geo: cGeo, baseY, baseZ, len: kc.len, phase: kc.y })
  }
  koinoboriPole.add(carpGroup)
  pergola.add(koinoboriPole)

  root.updateMatrixWorld(true)
  mergeSubtreeByMaterial(statueRoot, null)
  mergeSubtreeByMaterial(frame, null)
  // Merge pole fittings while keeping the animated carp group separate.
  mergeSubtreeByMaterial(koinoboriPole, null)
  site.add(root)
  return root
}

// --- Update builder 3: riverside exhibition hall (cutaway 0-6) with full exhibits ---

function buildUpdateHall(site: THREE.Group, pal: Model1Palette): THREE.Group {
  const hall = new THREE.Group()
  hall.name = "l0ExhibitionHall"
  hall.userData.role = "hall"
  hall.position.set(9.4, 1.60, 13.8)
  const hD = 8.2, hW = 12.6, wallH = 3.65
  const plinth = createInterlockingMasonryRing(pal, { width: hD + 2.2, depth: hW + 1.2, courses: 6 })
  plinth.position.x = -0.6
  hall.add(plinth)
  const floorY = plinth.userData.totalHeight as number
  const deckFloor = new THREE.Mesh(new THREE.BoxGeometry(hD + 2.1, 0.08, hW + 1.1), pal.teakPlankMat)
  deckFloor.position.set(-0.6, floorY + 0.04, 0)
  deckFloor.receiveShadow = true
  hall.add(deckFloor)

  // Stone entry steps on river side (west)
  for (let s = 0; s < 3; s++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 3.0), pal.lightGraniteMat)
    st.position.set(-hD * 0.5 - 1.91 - s * 0.32, floorY - 0.14 - s * 0.16, 0)
    st.castShadow = true
    st.receiveShadow = true
    hall.add(st)
  }

  const frameGrp = new THREE.Group()
  for (const pz of [-5.8, -2.9, 0.0, 2.9, 5.8]) {
    const vPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, wallH, 0.18), pal.darkTimberMat)
    vPost.position.set(-hD * 0.5 - 1.45, floorY + wallH * 0.5, pz)
    vPost.castShadow = true
    frameGrp.add(vPost)
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.14, 8), pal.lightGraniteMat)
    foot.position.set(-hD * 0.5 - 1.45, floorY + 0.07, pz)
    frameGrp.add(foot)
  }
  // Veranda balustrade + open veranda header beam
  for (const pz of [-4.35, 4.35]) {
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 2.8), pal.teakPlankMat)
    topRail.position.set(-hD * 0.5 - 1.45, floorY + 0.86, pz)
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 2.8), pal.teakPlankMat)
    midRail.position.set(-hD * 0.5 - 1.45, floorY + 0.46, pz)
    frameGrp.add(topRail, midRail)
  }
  const verandaHeader = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, hW + 0.2), pal.darkTimberMat)
  verandaHeader.position.set(-hD * 0.5 - 1.45, floorY + wallH - 0.12, 0)
  frameGrp.add(verandaHeader)
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.10, 0.85, 2.85),
    [pal.darkTimberMat, pal.riversideSignMat, pal.darkTimberMat, pal.darkTimberMat, pal.darkTimberMat, pal.darkTimberMat],
  )
  signBoard.position.set(-hD * 0.5 - 1.52, floorY + wallH - 0.55, 0)
  frameGrp.add(signBoard)

  // Perforated museum walls with real openings and slatted window inserts
  const eastWall = createPerforatedMuseumWall(pal, hW, wallH, 0.24, [
    { x: -4.1, y: 1.45, w: 2.2, h: 1.55 }, { x: 0, y: 1.45, w: 2.2, h: 1.55 }, { x: 4.1, y: 1.45, w: 2.2, h: 1.55 },
  ], pal.whiteStuccoMat)
  eastWall.position.set(hD * 0.5, floorY, 0)
  eastWall.rotation.y = Math.PI / 2
  frameGrp.add(eastWall)
  for (const wz of [-4.1, 0, 4.1]) {
    const wUnit = createSlattedWindowInsert(pal, 2.2, 1.55, 0.24)
    wUnit.position.set(hD * 0.5, floorY + 1.45, wz)
    wUnit.rotation.y = Math.PI / 2
    frameGrp.add(wUnit)
  }
  for (const wz of [-hW * 0.5, hW * 0.5]) {
    const sideWall = createPerforatedMuseumWall(pal, hD, wallH, 0.24, [
      { x: -2.4, y: 1.45, w: 1.9, h: 1.55 }, { x: 2.4, y: 1.45, w: 1.9, h: 1.55 },
    ], pal.whiteStuccoMat)
    sideWall.position.set(0, floorY, wz)
    frameGrp.add(sideWall)
    for (const wx of [-2.4, 2.4]) {
      const wUnit = createSlattedWindowInsert(pal, 1.9, 1.55, 0.24)
      wUnit.position.set(wx, floorY + 1.45, wz)
      frameGrp.add(wUnit)
    }
  }
  // Timber wainscot + posts on side walls, baseboards
  for (const wz of [-hW * 0.5, hW * 0.5]) {
    const dado = new THREE.Mesh(new THREE.BoxGeometry(hD, 0.95, 0.30), pal.teakPlankMat)
    dado.position.set(0, floorY + 0.48, wz)
    frameGrp.add(dado)
  }
  for (const px of [-3.2, -1.2, 1.2, 3.2]) {
    const stud = new THREE.Mesh(new THREE.BoxGeometry(0.16, wallH, 0.30), pal.darkTimberMat)
    stud.position.set(px, floorY + wallH * 0.5, hW * 0.5)
    const stud2 = stud.clone()
    stud2.position.z = -hW * 0.5
    frameGrp.add(stud, stud2)
  }
  const rearBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, hW - 0.3), pal.darkTimberMat)
  rearBase.position.set(hD * 0.5 - 0.18, floorY + 0.11, 0)
  frameGrp.add(rearBase)

  // Front west facade group (hidden with front roof slope in cutaway 0-6)
  const frontScreenCutaway = new THREE.Group()
  frontScreenCutaway.name = "l0HallFrontCutaway"
  for (const bz of [-4.2, 0, 4.2]) {
    if (Math.abs(bz) < 0.1) {
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.55, 3.6), pal.darkTimberMat)
      lintel.position.set(-hD * 0.5, floorY + wallH - 0.32, 0)
      frontScreenCutaway.add(lintel)
      continue
    }
    const lowerWood = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 3.6), pal.teakPlankMat)
    lowerWood.position.set(-hD * 0.5, floorY + 0.48, bz)
    const glassPane = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 3.6), pal.glassShowcaseMat)
    glassPane.position.set(-hD * 0.5, floorY + 2.0, bz)
    frontScreenCutaway.add(lowerWood, glassPane)
    for (let k = -1.65; k <= 1.65; k += 0.22) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.1, 0.03), pal.darkTimberMat)
      slat.position.set(-hD * 0.5 - 0.04, floorY + 2.0, bz + k)
      frontScreenCutaway.add(slat)
    }
  }
  hall.add(frameGrp, frontScreenCutaway)

  // Hipped-gable roof: back/east slope stays as the deliberate cutaway shell; the front/west slope hides at 0-6.
  const roofKeep = new THREE.Group()
  roofKeep.name = "l0HallRoofShell"
  const roofFront = new THREE.Group()
  roofFront.name = "l0HallRoofFrontCutaway"
  const eaveY = floorY + wallH
  const rH = 2.45
  const slopeL = Math.hypot(hD * 0.5 + 1.85, rH)
  const slopeA = Math.atan2(rH, hD * 0.5 + 1.85)
  const addRoofSlope = (target: THREE.Group, sgn: number): void => {
    const rPlane = new THREE.Mesh(new THREE.BoxGeometry(slopeL, 0.14, hW + 2.4), pal.kawaraTileMat)
    rPlane.position.set(sgn * (hD * 0.25 + 0.4) - 0.5, eaveY + rH * 0.48, 0)
    rPlane.rotation.z = -sgn * slopeA
    rPlane.castShadow = true
    target.add(rPlane)
    const tiles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, slopeL, 6, 1, false, 0, Math.PI), pal.kawaraTileMat, 42)
    const td = new THREE.Object3D()
    for (let k = 0; k < 42; k++) {
      td.position.set(sgn * (hD * 0.25 + 0.4) - 0.5, eaveY + rH * 0.48 + 0.10, -(hW + 2.4) * 0.48 + (k / 41) * (hW + 2.4) * 0.96)
      td.rotation.set(0, 0, -sgn * slopeA + Math.PI / 2)
      td.updateMatrix()
      tiles.setMatrixAt(k, td.matrix)
    }
    tiles.castShadow = true
    target.add(tiles)
    for (let k = 0; k < 14; k++) {
      const rz = -(hW + 1.8) * 0.5 + (k / 13) * (hW + 1.8)
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(slopeL * 0.86, 0.08, 0.07), pal.darkTimberMat)
      rafter.position.set(sgn * (hD * 0.25 + 0.4) - 0.5, eaveY + rH * 0.48 - 0.11, rz)
      rafter.rotation.z = -sgn * slopeA
      target.add(rafter)
    }
  }
  addRoofSlope(roofKeep, 1)
  addRoofSlope(roofFront, -1)
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, hW + 2.6), pal.kawaraTileMat)
  ridge.position.set(-0.5, eaveY + rH + 0.12, 0)
  roofKeep.add(ridge)
  for (const rz of [-(hW + 2.6) * 0.5, (hW + 2.6) * 0.5]) {
    const oni = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.22), pal.kawaraTileMat)
    oni.position.set(-0.5, eaveY + rH + 0.14, rz)
    roofKeep.add(oni)
  }
  // Exposed cut edge beam where the front roof slope is removed
  const cutEdge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, hW + 2.2), pal.darkTimberMat)
  cutEdge.position.set(-1.0, eaveY + rH * 0.97 - 0.08, 0)
  roofFront.add(cutEdge)
  hall.add(roofKeep, roofFront)

  // Interior: finished museum room with floor runner, ceiling trusses/purlins, lighting bars and exhibits.
  const interior = new THREE.Group()
  interior.name = "l0HallInterior"
  const inY = floorY + 0.08
  const runner = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.02, 1.7), pal.museumRunnerMat)
  runner.position.set(-0.8, inY + 0.01, 0)
  runner.receiveShadow = true
  interior.add(runner)
  for (const px of [-2.6, 2.6]) {
    for (const pz of [-4.6, 0, 4.6]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, wallH - 0.2, 0.22), pal.darkTimberMat)
      col.position.set(px, inY + (wallH - 0.2) * 0.5, pz)
      const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.34), pal.darkGraniteMat)
      colBase.position.set(px, inY + 0.09, pz)
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.18), pal.darkTimberMat)
      bracket.position.set(px, inY + wallH - 0.35, pz)
      interior.add(col, colBase, bracket)
    }
  }
  // Cutaway trusses: tie beam + king post + east roof rafters only, so the roof reads deliberate, not scaffold.
  for (const pz of [-4.6, -1.5, 1.5, 4.6]) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(hD - 0.5, 0.18, 0.16), pal.darkTimberMat)
    tie.position.set(0, inY + wallH + 0.05, pz)
    const king = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.7, 0.16), pal.darkTimberMat)
    king.position.set(-0.5, inY + wallH + 1.0, pz)
    interior.add(tie, king)
    const rafE = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 0.14), pal.darkTimberMat)
    rafE.position.set(2.0, inY + wallH + 1.1, pz)
    rafE.rotation.z = -0.42
    interior.add(rafE)
  }
  for (const px of [0.2, 2.2, 4.0]) {
    const py = eaveY + 1.176 + (1.95 - px) * 0.4118 - 0.2
    const purlin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, hW + 1.6), pal.darkTimberMat)
    purlin.position.set(px, py, 0)
    interior.add(purlin)
  }
  for (const lz of [-3.6, 0, 3.6]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 1.8), pal.museumLightMat)
    lamp.position.set(1.0, inY + wallH + 0.28, lz)
    interior.add(lamp)
  }

  // 1) Built-in low ceramic cabinet against the east wall with celadon and terracotta vessels
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.86, 2.6), pal.darkTimberMat)
  cabinet.position.set(3.55, inY + 0.43, 0)
  const cabinetTop = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 2.7), pal.teakPlankMat)
  cabinetTop.position.set(3.53, inY + 0.89, 0)
  interior.add(cabinet, cabinetTop)
  const vesselMats = [pal.ceramicCeladonMat, pal.ceramicTerracottaMat]
  const vesselSpecs: Array<[number, number, number, number, number]> = [
    [3.5, 0.34, -0.95, 0.22, 0], [3.45, 0.30, -0.5, 0.17, 1], [3.52, 0.46, -0.05, 0.15, 0],
    [3.48, 0.28, 0.38, 0.2, 1], [3.42, 0.26, 0.8, 0.32, 0], [3.5, 0.22, 1.12, 0.14, 1],
  ]
  for (let i = 0; i < vesselSpecs.length; i++) {
    const [vx, vh, vz, vr, mi] = vesselSpecs[i]
    const body = new THREE.Mesh(new THREE.SphereGeometry(vr, 12, 8), vesselMats[mi])
    body.scale.set(1, vh / (vr * 2), 1)
    body.position.set(vx, inY + 0.92 + vh * 0.5, vz)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(vr * 0.34, vr * 0.42, vh * 0.28, 10), vesselMats[mi])
    neck.position.set(vx, inY + 0.92 + vh + vh * 0.1, vz)
    interior.add(body, neck)
  }

  // 2) Dessert display table (thong yip / thong yot / foi thong) on the north-west side
  const dessertTable = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.78, 2.25), pal.teakPlankMat)
  dessertTable.position.set(-2.55, inY + 0.39, 3.75)
  const tableCloth = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.04, 2.32), pal.clothOffWhite)
  tableCloth.position.set(-2.55, inY + 0.80, 3.75)
  const sweetGlass = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.82, 2.05), pal.glassShowcaseMat)
  sweetGlass.position.set(-2.55, inY + 1.25, 3.75)
  interior.add(dessertTable, tableCloth, sweetGlass)
  for (const [tz, kind] of [[3.05, 0], [3.75, 1], [4.45, 2]] as Array<[number, number]>) {
    const trayM = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.24, 0.045, 14), pal.brassWokMat)
    trayM.position.set(-2.55, inY + 0.85, tz)
    interior.add(trayM)
    if (kind === 0) {
      for (let k = 0; k < 7; k++) {
        const a = (k / 6) * Math.PI * 2
        const rr = k === 0 ? 0 : 0.13
        const yip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.075, 6), pal.goldenSweetMat)
        yip.position.set(-2.55 + Math.cos(a) * rr, inY + 0.92, tz + Math.sin(a) * rr)
        interior.add(yip)
      }
    } else if (kind === 1) {
      for (let k = 0; k < 7; k++) {
        const a = (k / 6) * Math.PI * 2
        const rr = k === 0 ? 0 : 0.14
        const yot = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.02, 6, 10), pal.goldenSweetMat)
        yot.rotation.x = Math.PI / 2
        yot.position.set(-2.55 + Math.cos(a) * rr, inY + 0.9, tz + Math.sin(a) * rr)
        interior.add(yot)
      }
    } else {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2
        const foi = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), pal.sweetAmberMat)
        foi.scale.set(1.35, 0.5, 1.0)
        foi.position.set(-2.55 + Math.cos(a) * 0.13, inY + 0.9, tz + Math.sin(a) * 0.12)
        interior.add(foi)
      }
    }
  }

  // 3) Samurai armor display on a low plinth in the north-east corner
  const armorStand = new THREE.Group()
  armorStand.position.set(2.05, inY, 4.05)
  const aPed = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.22, 1.65), pal.teakPlankMat)
  aPed.position.y = 0.11
  const aRail = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 1.3), pal.darkTimberMat)
  aRail.position.y = 0.25
  armorStand.add(aPed, aRail)
  const armorFigure = new THREE.Group()
  armorFigure.position.y = 0.26
  const aSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, 0.5, 12, 1, true), pal.toriiVermilionMat)
  aSkirt.position.y = 0.25
  const aCuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.62, 12), pal.toriiVermilionMat)
  aCuirass.position.y = 0.82
  const aNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.16, 10), pal.ironBlackMat)
  aNeck.position.y = 1.16
  const aHelm = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10), pal.ironBlackMat)
  aHelm.scale.y = 0.9
  aHelm.position.y = 1.4
  const aCrest = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 6, 14, Math.PI * 1.2), pal.brassWokMat)
  aCrest.rotation.z = Math.PI * 0.85
  aCrest.position.set(0, 1.58, 0.06)
  armorFigure.add(aSkirt, aCuirass, aNeck, aHelm, aCrest)
  for (const sgn of [-1, 1]) {
    const sode = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.34), pal.toriiVermilionMat)
    sode.position.set(sgn * 0.42, 0.9, 0)
    sode.rotation.z = sgn * -0.18
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6), pal.darkTimberMat)
    stand.position.set(sgn * 0.34, 0.44, 0)
    armorFigure.add(sode, stand)
  }
  const armorGlass = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.9, 1.5), pal.glassShowcaseMat)
  armorGlass.position.y = 1.2
  armorStand.add(armorFigure, armorGlass)
  interior.add(armorStand)

  // 4) Ancient coin case on the south side with low glass vitrine
  const coinCase = new THREE.Group()
  coinCase.position.set(-0.2, inY, -4.55)
  const cBase = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 1.05), pal.darkTimberMat)
  cBase.position.y = 0.36
  const cTray = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.05, 0.88), pal.museumRunnerMat)
  cTray.position.y = 0.75
  const cGlass = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.62, 1.0), pal.glassShowcaseMat)
  cGlass.position.y = 1.08
  coinCase.add(cBase, cTray, cGlass)
  const coinGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.018, 12)
  for (let k = 0; k < 18; k++) {
    const col = k % 3
    const row = Math.floor(k / 3)
    const coin = new THREE.Mesh(coinGeo, k % 4 === 0 ? pal.stainlessMat : pal.brassWokMat)
    coin.position.set(-0.68 + col * 0.24 + (row % 2) * 0.06, 0.79, -0.3 + (row % 4) * 0.21)
    coin.rotation.y = k * 0.7
    coinCase.add(coin)
  }
  interior.add(coinCase)

  // 5) Wall displays: fan (east wall north gap), knives (east wall south gap), chain (south wall centre),
  // and trade-route panel (north wall centre).
  const addFramedBack = (w: number, h: number, mat: THREE.Material): THREE.Mesh => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), mat)
    return b
  }
  const fanBoard = addFramedBack(1.45, 1.65, pal.darkTimberMat)
  fanBoard.position.set(hD * 0.5 - 0.18, floorY + 2.15, 2.05)
  fanBoard.rotation.y = Math.PI / 2
  const fanBacking = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.45, 0.03), pal.clothOffWhite)
  fanBacking.position.set(hD * 0.5 - 0.22, floorY + 2.15, 2.05)
  fanBacking.rotation.y = Math.PI / 2
  const fanRank = new THREE.Group()
  fanRank.position.set(hD * 0.5 - 0.25, floorY + 2.35, 2.05)
  fanRank.rotation.y = -Math.PI / 2
  const fanLeaf = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.48, 18, 1, Math.PI * 0.14, Math.PI * 0.72), pal.fanPaperMat)
  fanLeaf.position.z = 0.01
  fanRank.add(fanLeaf)
  for (let r = 0; r < 7; r++) {
    const a = Math.PI * 0.14 + (r / 6) * Math.PI * 0.72
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.5, 0.012), pal.toriiVermilionMat)
    rib.position.set(Math.cos(a) * 0.28, Math.sin(a) * 0.28 - 0.12, 0.02)
    rib.rotation.z = a - Math.PI / 2
    fanRank.add(rib)
  }
  const fanGlass = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.45, 0.02), pal.glassShowcaseMat)
  fanGlass.position.set(hD * 0.5 - 0.28, floorY + 2.15, 2.05)
  fanGlass.rotation.y = Math.PI / 2
  interior.add(fanBoard, fanBacking, fanRank, fanGlass)

  const knifeBoard = addFramedBack(1.45, 1.65, pal.darkTimberMat)
  knifeBoard.position.set(hD * 0.5 - 0.18, floorY + 2.15, -2.05)
  knifeBoard.rotation.y = Math.PI / 2
  const knifeBacking = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.45, 0.03), pal.clothOffWhite)
  knifeBacking.position.set(hD * 0.5 - 0.22, floorY + 2.15, -2.05)
  knifeBacking.rotation.y = Math.PI / 2
  interior.add(knifeBoard, knifeBacking)
  for (let k = 0; k < 3; k++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.72 - k * 0.08, 0.09), pal.stainlessMat)
    blade.position.set(hD * 0.5 - 0.26, floorY + 2.0 + k * 0.06, -2.42 + k * 0.36)
    blade.rotation.x = 0.35 - k * 0.3
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.11), pal.darkTimberMat)
    handle.position.set(hD * 0.5 - 0.26, floorY + 1.62, -2.42 + k * 0.36 + 0.15)
    interior.add(blade, handle)
  }
  const knifeGlass = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.45, 0.02), pal.glassShowcaseMat)
  knifeGlass.position.set(hD * 0.5 - 0.28, floorY + 2.15, -2.05)
  knifeGlass.rotation.y = Math.PI / 2
  interior.add(knifeGlass)

  const chainBoard = addFramedBack(1.8, 1.3, pal.darkTimberMat)
  chainBoard.position.set(0, floorY + 2.2, -hW * 0.5 + 0.16)
  const chainBacking = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.03), pal.clothOffWhite)
  chainBacking.position.set(0, floorY + 2.2, -hW * 0.5 + 0.2)
  interior.add(chainBoard, chainBacking)
  for (let k = 0; k < 12; k++) {
    const u = k / 11
    const lx = -0.62 + u * 1.24
    const ly = floorY + 2.42 - Math.sin(u * Math.PI) * 0.42
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 6, 10), pal.chainMat)
    link.position.set(lx, ly, -hW * 0.5 + 0.26)
    link.rotation.y = k % 2 === 0 ? 0 : Math.PI / 2
    link.rotation.z = (u - 0.5) * 0.5
    interior.add(link)
  }
  const chainGlass = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.02), pal.glassShowcaseMat)
  chainGlass.position.set(0, floorY + 2.2, -hW * 0.5 + 0.31)
  interior.add(chainGlass)

  const tradeBoard = addFramedBack(2.65, 1.85, pal.darkTimberMat)
  tradeBoard.position.set(0, floorY + 2.22, hW * 0.5 - 0.16)
  const tradePanel = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), pal.tradePanelMat)
  tradePanel.position.set(0, floorY + 2.22, hW * 0.5 - 0.2)
  tradePanel.rotation.y = Math.PI
  interior.add(tradeBoard, tradePanel)

  hall.add(interior)
  hall.updateMatrixWorld(true)
  mergeSubtreeByMaterial(roofKeep, null)
  mergeSubtreeByMaterial(roofFront, null)
  mergeSubtreeByMaterial(frontScreenCutaway, null)
  mergeSubtreeByMaterial(frameGrp, null)
  mergeSubtreeByMaterial(interior, null)
  roofKeep.traverse((o: THREE.Object3D) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } })
  roofFront.traverse((o: THREE.Object3D) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } })
  frameGrp.traverse((o: THREE.Object3D) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } })
  plinth.traverse((o: THREE.Object3D) => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = true })
  roofFront.userData.detailHideOn = "0-6"
  frontScreenCutaway.userData.detailHideOn = "0-6"
  site.add(hall)
  return hall
}

// --- Update builder 4: main historical study annex + VR room (cutaway 0-7) ---

function buildUpdateAnnex(site: THREE.Group, pal: Model1Palette): THREE.Group {
  const annex = new THREE.Group()
  annex.name = "l0MainAnnex"
  annex.userData.role = "annex"
  annex.position.set(22.5, 1.60, -15.2)
  const aW = 15.2, aD = 9.4, wallH = 4.25
  const brickPlinth = createInterlockingMasonryRing(pal, { width: aW + 1.6, depth: aD + 1.6, courses: 9 })
  annex.add(brickPlinth)
  const fY = brickPlinth.userData.totalHeight as number
  const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(aW + 1.4, 0.08, aD + 1.4), pal.lightGraniteMat)
  floorSlab.position.y = fY + 0.04
  floorSlab.receiveShadow = true
  annex.add(floorSlab)
  const woodFloor = new THREE.Mesh(new THREE.BoxGeometry(aW - 0.4, 0.05, aD - 0.4), pal.teakPlankMat)
  woodFloor.position.y = fY + 0.085
  woodFloor.receiveShadow = true
  annex.add(woodFloor)
  // Stone entry steps on the south side
  for (let s = 0; s < 3; s++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.44), pal.lightGraniteMat)
    st.position.set(0, 0.09 + s * 0.16, aD * 0.5 + 1.1 + (2 - s) * 0.32)
    st.castShadow = true
    st.receiveShadow = true
    annex.add(st)
  }
  const bodyGrp = new THREE.Group()
  for (let px = -6.8; px <= 6.8; px += 3.4) {
    const brickCol = new THREE.Mesh(new THREE.BoxGeometry(0.52, wallH, 0.52), pal.multiCourseBrickMat)
    brickCol.position.set(px, fY + wallH * 0.5, aD * 0.5 + 0.45)
    brickCol.castShadow = true
    const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.2, 0.68), pal.lightGraniteMat)
    colBase.position.set(px, fY + 0.1, aD * 0.5 + 0.45)
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.5), pal.darkTimberMat)
    bracket.position.set(px, fY + wallH - 0.2, aD * 0.5 + 0.45)
    bodyGrp.add(brickCol, colBase, bracket)
  }
  const colonnadeBeam = new THREE.Mesh(new THREE.BoxGeometry(aW + 0.6, 0.24, 0.22), pal.darkTimberMat)
  colonnadeBeam.position.set(0, fY + wallH - 0.02, aD * 0.5 + 0.45)
  bodyGrp.add(colonnadeBeam)
  const rearOpenings: WallOpening[] = []
  for (let px = -6.4; px <= 6.4; px += 2.1) rearOpenings.push({ x: px, y: 1.72, w: 1.45, h: 1.45 })
  const rearWall = createPerforatedMuseumWall(pal, aW, wallH, 0.28, rearOpenings, pal.whiteStuccoMat)
  rearWall.position.set(0, fY, -aD * 0.5)
  bodyGrp.add(rearWall)
  for (let px = -6.4; px <= 6.4; px += 2.1) {
    const wUnit = createSlattedWindowInsert(pal, 1.35, 1.45, 0.26)
    wUnit.position.set(px, fY + 1.72, -aD * 0.5)
    bodyGrp.add(wUnit)
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 0.26), pal.lightGraniteMat)
    sill.position.set(px, fY + 1.68, -aD * 0.5 - 0.14)
    bodyGrp.add(sill)
  }
  for (const side of [-1, 1]) {
    const sideOpenings: WallOpening[] = [
      { x: -2.2, y: 1.72, w: 1.8, h: 1.75 }, { x: 2.2, y: 1.72, w: 1.8, h: 1.75 },
    ]
    const sideWall = createPerforatedMuseumWall(pal, aD, wallH, 0.28, sideOpenings, pal.whiteStuccoMat)
    sideWall.position.set(side * aW * 0.5, fY, 0)
    sideWall.rotation.y = Math.PI / 2
    bodyGrp.add(sideWall)
    for (const zz of [-2.2, 2.2]) {
      const wUnit = createSlattedWindowInsert(pal, 1.8, 1.75, 0.28)
      wUnit.position.set(side * aW * 0.5, fY + 1.72, zz)
      wUnit.rotation.y = Math.PI / 2
      bodyGrp.add(wUnit)
    }
    const sideDado = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.05, aD + 0.06), pal.multiCourseBrickMat)
    sideDado.position.set(side * aW * 0.5, fY + 0.53, 0)
    bodyGrp.add(sideDado)
  }
  const rearDado = new THREE.Mesh(new THREE.BoxGeometry(aW + 0.06, 1.05, 0.32), pal.multiCourseBrickMat)
  rearDado.position.set(0, fY + 0.53, -aD * 0.5)
  bodyGrp.add(rearDado)

  const southFrontCutaway = new THREE.Group()
  southFrontCutaway.name = "l0AnnexFrontCutaway"
  const sWall = createPerforatedMuseumWall(pal, aW, wallH, 0.26, [
    { x: 0, y: 0, w: 3.0, h: 2.9 },
    { x: -4.6, y: 1.3, w: 2.2, h: 1.85 }, { x: 4.6, y: 1.3, w: 2.2, h: 1.85 },
  ], pal.whiteStuccoMat)
  sWall.position.set(0, fY, aD * 0.5 - 0.5)
  southFrontCutaway.add(sWall)
  for (const wx of [-4.6, 4.6]) {
    const wUnit = createSlattedWindowInsert(pal, 2.2, 1.85, 0.26)
    wUnit.position.set(wx, fY + 1.3, aD * 0.5 - 0.5)
    southFrontCutaway.add(wUnit)
  }
  const doorFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.8, 0.32), pal.darkTimberMat)
  doorFrameL.position.set(-1.35, fY + 1.4, aD * 0.5 - 0.34)
  const doorFrameR = doorFrameL.clone()
  doorFrameR.position.x = 1.35
  const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.28, 0.32), pal.darkTimberMat)
  doorLintel.position.set(0, fY + 2.86, aD * 0.5 - 0.34)
  southFrontCutaway.add(doorFrameL, doorFrameR, doorLintel)

  // Roof: north slope stays as a deliberate half-roof cutaway shell; south slope hides at 0-7.
  const annexRoofKeep = new THREE.Group()
  annexRoofKeep.name = "l0AnnexRoofShell"
  const annexRoofFront = new THREE.Group()
  annexRoofFront.name = "l0AnnexRoofFrontCutaway"
  const rH = 3.25
  const sLen = Math.hypot(aD * 0.5 + 1.4, rH)
  const sAng = Math.atan2(rH, aD * 0.5 + 1.4)
  const addAnnexSlope = (target: THREE.Group, sgn: number): void => {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(aW + 2.2, 0.16, sLen), pal.kawaraTileMat)
    slope.position.set(0, fY + wallH + rH * 0.48, sgn * (aD * 0.25 + 0.35))
    slope.rotation.x = sgn * sAng
    slope.castShadow = true
    target.add(slope)
    const tiles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, sLen, 6, 1, false, 0, Math.PI), pal.kawaraTileMat, 46)
    const td = new THREE.Object3D()
    for (let k = 0; k < 46; k++) {
      td.position.set(-(aW + 2.2) * 0.48 + (k / 45) * (aW + 2.2) * 0.96, fY + wallH + rH * 0.48 + 0.11, sgn * (aD * 0.25 + 0.35))
      td.rotation.set(sgn * sAng + Math.PI / 2, 0, 0)
      td.updateMatrix()
      tiles.setMatrixAt(k, td.matrix)
    }
    tiles.castShadow = true
    target.add(tiles)
  }
  addAnnexSlope(annexRoofKeep, -1)
  addAnnexSlope(annexRoofFront, 1)
  const rCap = new THREE.Mesh(new THREE.BoxGeometry(aW + 2.4, 0.28, 0.28), pal.kawaraTileMat)
  rCap.position.set(0, fY + wallH + rH + 0.12, 0)
  annexRoofKeep.add(rCap)
  for (const gx of [-(aW + 2.4) * 0.5, (aW + 2.4) * 0.5]) {
    const oni = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.38, 0.38), pal.kawaraTileMat)
    oni.position.set(gx, fY + wallH + rH + 0.14, 0)
    annexRoofKeep.add(oni)
  }
  annex.add(bodyGrp, southFrontCutaway, annexRoofKeep, annexRoofFront)

  // Interior: finished history study room + VR Street Museum.
  const annexIn = new THREE.Group()
  annexIn.name = "l0AnnexInterior"
  const inY = fY + 0.11
  const runner = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.02, 6.4), pal.museumRunnerMat)
  runner.position.set(0, inY + 0.01, 0.4)
  runner.receiveShadow = true
  annexIn.add(runner)
  const vrRunner = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.02, 2.6), pal.museumRunnerMat)
  vrRunner.position.set(4.5, inY + 0.01, 1.2)
  annexIn.add(vrRunner)
  for (const px of [-5.0, 0, 5.0]) {
    for (const pz of [-2.8, 2.8]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH - 0.2, 0.24), pal.darkTimberMat)
      col.position.set(px, fY + (wallH - 0.2) * 0.5, pz)
      const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.36), pal.darkGraniteMat)
      colBase.position.set(px, fY + 0.16, pz)
      annexIn.add(col, colBase)
    }
  }
  // Cutaway trusses: tie beam + king post + north roof rafters only.
  for (const px of [-5.1, -1.7, 1.7, 5.1]) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, aD - 0.5), pal.darkTimberMat)
    tie.position.set(px, fY + wallH + 0.05, 0)
    const king = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.9, 0.16), pal.darkTimberMat)
    king.position.set(px, fY + wallH + 1.0, 0)
    const rafN = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 5.6), pal.darkTimberMat)
    rafN.position.set(px, fY + wallH + 1.1, -2.1)
    rafN.rotation.x = -0.49
    annexIn.add(tie, king, rafN)
  }
  for (const pz of [-0.5, -2.0, -3.5]) {
    const py = fY + wallH + 1.56 + (pz + 2.7) * 0.53
    const purlin = new THREE.Mesh(new THREE.BoxGeometry(aW + 1.2, 0.18, 0.16), pal.darkTimberMat)
    purlin.position.set(0, py, pz)
    annexIn.add(purlin)
  }
  for (const lx of [-4.5, 0.0, 4.5]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.09), pal.museumLightMat)
    lamp.position.set(lx, fY + wallH + 0.22, -1.0)
    annexIn.add(lamp)
  }
  // Interior wall wainscot/trim on rear and side walls
  const rearTrim = new THREE.Mesh(new THREE.BoxGeometry(aW - 0.6, 0.16, 0.12), pal.darkTimberMat)
  rearTrim.position.set(0, fY + 1.02, -aD * 0.5 + 0.2)
  annexIn.add(rearTrim)

  // Trade route map wall panel (Thai/English labels) on the rear wall, west half
  const mapFrame = new THREE.Mesh(new THREE.BoxGeometry(5.15, 3.0, 0.1), pal.darkTimberMat)
  mapFrame.position.set(-3.4, fY + 2.28, -aD * 0.5 + 0.2)
  const mapPanel = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.8), pal.tradePanelMat)
  mapPanel.position.set(-3.4, fY + 2.28, -aD * 0.5 + 0.27)
  annexIn.add(mapFrame, mapPanel)
  // Secondary interpretive board with route lines and ship silhouette (no invented text)
  const routeBoard = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.1, 2.5), pal.darkTimberMat)
  routeBoard.position.set(-aW * 0.5 + 0.18, fY + 2.2, 0)
  const routePanel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.86, 2.26), pal.clothOffWhite)
  routePanel.position.set(-aW * 0.5 + 0.25, fY + 2.2, 0)
  annexIn.add(routeBoard, routePanel)
  for (let k = 0; k < 3; k++) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 1.8 - k * 0.22), [pal.bridgeRedMat, pal.museumRunnerMat, pal.copperPatinaMat][k])
    line.position.set(-aW * 0.5 + 0.29, fY + 2.82 - k * 0.52, -0.05 + k * 0.06)
    line.rotation.x = 0.18 - k * 0.16
    annexIn.add(line)
  }

  // Artifact plinths in front of the map (pottery vessels, coin tray, bronze weight)
  const plinthX = [-5.6, -4.25, -2.9, -1.55]
  for (let i = 0; i < plinthX.length; i++) {
    const px = plinthX[i]
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.82, 0.86), pal.darkTimberMat)
    plinth.position.set(px, inY + 0.41, -3.45)
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.05, 0.94), pal.teakPlankMat)
    top.position.set(px, inY + 0.845, -3.45)
    annexIn.add(plinth, top)
    if (i === 0) {
      const jar = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), pal.ceramicCeladonMat)
      jar.scale.set(1, 1.15, 1)
      jar.position.set(px, inY + 1.12, -3.45)
      const jarNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.18, 10), pal.ceramicCeladonMat)
      jarNeck.position.set(px, inY + 1.42, -3.45)
      annexIn.add(jar, jarNeck)
    } else if (i === 1) {
      for (let b = 0; b < 2; b++) {
        const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.25 - b * 0.04, 12, 6, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), pal.ceramicTerracottaMat)
        bowl.position.set(px, inY + 1.06 + b * 0.12, -3.45)
        annexIn.add(bowl)
      }
    } else if (i === 2) {
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.6), pal.museumRunnerMat)
      tray.position.set(px, inY + 0.9, -3.45)
      annexIn.add(tray)
      for (let c = 0; c < 8; c++) {
        const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.018, 12), c % 3 === 0 ? pal.stainlessMat : pal.brassWokMat)
        coin.position.set(px - 0.18 + (c % 4) * 0.12, inY + 0.94, -3.61 + Math.floor(c / 4) * 0.26)
        annexIn.add(coin)
      }
    } else {
      const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.26, 8), pal.bronzeMat)
      weight.position.set(px, inY + 1.0, -3.45)
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 10), pal.bronzeMat)
      loop.position.set(px, inY + 1.19, -3.45)
      annexIn.add(weight, loop)
    }
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.66, 0.8), pal.glassShowcaseMat)
    hood.position.set(px, inY + 1.24, -3.45)
    annexIn.add(hood)
  }

  // VR Street Museum: curved projection screen, projector, two bench rows, headset stations
  const vrScreenMat = new THREE.MeshStandardMaterial({
    color: 0x3b6ca6, emissive: 0x1b4578, emissiveIntensity: 0.55, roughness: 0.4, side: THREE.DoubleSide,
  })
  const vrScreen = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 2.1, 2.4, 22, 1, true, Math.PI * 0.62, Math.PI * 0.76),
    vrScreenMat,
  )
  vrScreen.position.set(4.5, fY + 1.9, -1.7)
  annexIn.add(vrScreen)
  const vrBase = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.62, 0.55), pal.darkTimberMat)
  vrBase.position.set(4.5, fY + 0.31, -2.55)
  const vrTop = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.08, 0.6), pal.teakPlankMat)
  vrTop.position.set(4.5, fY + 0.66, -2.55)
  annexIn.add(vrBase, vrTop)
  const projector = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.42), pal.ironBlackMat)
  projector.position.set(4.5, fY + 3.82, 0.1)
  const projMount = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.36, 8), pal.ironBlackMat)
  projMount.position.set(4.5, fY + 4.0, 0.1)
  annexIn.add(projector, projMount)
  for (const bz of [1.3, 2.75]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.09, 0.52), pal.teakPlankMat)
    seat.position.set(4.5, fY + 0.54, bz)
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.46), pal.darkTimberMat)
    legL.position.set(3.0, fY + 0.31, bz)
    const legR = legL.clone()
    legR.position.x = 6.0
    const legM = legL.clone()
    legM.position.x = 4.5
    annexIn.add(seat, legL, legR, legM)
  }
  for (const hx of [2.55, 6.45]) {
    const hz = -0.35
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.92, 10), pal.darkTimberMat)
    ped.position.set(hx, fY + 0.57, hz)
    const pedTop = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.06, 10), pal.lightGraniteMat)
    pedTop.position.set(hx, fY + 1.06, hz)
    const headset = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.3), pal.ironBlackMat)
    headset.position.set(hx, fY + 1.3, hz)
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 12, Math.PI), pal.ironBlackMat)
    strap.position.set(hx, fY + 1.38, hz)
    strap.rotation.x = -0.4
    annexIn.add(ped, pedTop, headset, strap)
  }

  annex.add(annexIn)
  annex.updateMatrixWorld(true)
  mergeSubtreeByMaterial(annexRoofKeep, null)
  mergeSubtreeByMaterial(annexRoofFront, null)
  mergeSubtreeByMaterial(southFrontCutaway, null)
  mergeSubtreeByMaterial(bodyGrp, null)
  mergeSubtreeByMaterial(annexIn, null)
  annexRoofKeep.traverse((o: THREE.Object3D) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } })
  annexRoofFront.traverse((o: THREE.Object3D) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } })
  bodyGrp.traverse((o: THREE.Object3D) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } })
  brickPlinth.traverse((o: THREE.Object3D) => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = true })
  annexRoofFront.userData.detailHideOn = "0-7"
  southFrontCutaway.userData.detailHideOn = "0-7"
  site.add(annex)
  return annex
}

// --- Update builder 5: vermilion torii row, wooden shrine, chozuya basin, toro lanterns ---

function buildUpdateShrine(site: THREE.Group, pal: Model1Palette): THREE.Group {
  const shrineZone = new THREE.Group()
  shrineZone.name = "l0ShrineZone"
  shrineZone.userData.role = "shrine"
  shrineZone.position.set(8.2, 1.60, -15.2)
  for (let i = 0; i < 3; i++) {
    const tz = 6.2 - i * 2.15
    const torii = new THREE.Group()
    torii.name = "l0Torii"
    torii.position.set(0, 0, tz)
    for (const tx of [-1.08, 1.08]) {
      const footing = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.48), pal.lightGraniteMat)
      footing.position.set(tx, 0.08, 0)
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.185, 0.44, 12), pal.ironBlackMat)
      base.position.set(tx, 0.34, 0)
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.115, 2.62, 12), pal.toriiVermilionMat)
      col.position.set(tx, 1.78, 0)
      col.castShadow = true
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.185, 0.12, 12), pal.ironBlackMat)
      collar.position.set(tx, 0.58, 0)
      const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.02, 6, 12), pal.ironBlackMat)
      neckRing.rotation.x = Math.PI / 2
      neckRing.position.set(tx, 2.88, 0)
      torii.add(footing, base, col, collar, neckRing)
    }
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.17, 0.15), pal.toriiVermilionMat)
    nuki.position.y = 2.42
    for (const wx of [-1.38, 1.38]) {
      const wedge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.16), pal.ironBlackMat)
      wedge.position.set(wx, 2.42, 0)
      torii.add(wedge)
    }
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.46, 0.12), pal.toriiVermilionMat)
    strut.position.y = 2.78
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.06), pal.darkTimberMat)
    plaque.position.set(0, 2.72, 0.09)
    const plaqueTrim = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.08), pal.brassWokMat)
    plaqueTrim.position.set(0, 2.94, 0.09)
    const shimaki = new THREE.Mesh(new THREE.BoxGeometry(3.34, 0.12, 0.2), pal.toriiVermilionMat)
    shimaki.position.y = 2.96
    const kasagiGeo = new THREE.BoxGeometry(3.5, 0.16, 0.24, 18, 1, 1)
    const kp = kasagiGeo.attributes.position
    for (let k = 0; k < kp.count; k++) {
      const ux = Math.abs(kp.getX(k)) / 1.75
      kp.setY(k, kp.getY(k) + Math.pow(ux, 2.4) * 0.2)
    }
    kasagiGeo.computeVertexNormals()
    const kasagi = new THREE.Mesh(kasagiGeo, pal.toriiVermilionMat)
    kasagi.position.y = 3.12
    kasagi.castShadow = true
    const topCap = new THREE.Mesh(kasagiGeo, pal.ironBlackMat)
    topCap.scale.set(1.01, 0.46, 1.05)
    topCap.position.y = 3.21
    torii.add(nuki, strut, plaque, plaqueTrim, shimaki, kasagi, topCap)
    shrineZone.add(torii)
  }

  const hokora = new THREE.Group()
  hokora.name = "l0Hokora"
  hokora.position.set(0, 0, -0.8)
  const baseLow = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.3, 2.5), pal.lightGraniteMat)
  baseLow.position.y = 0.15
  const baseUp = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.26, 2.0), pal.darkGraniteMat)
  baseUp.position.y = 0.43
  const step0 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 0.42), pal.lightGraniteMat)
  step0.position.set(0, 0.12, 1.48)
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.34, 0.42), pal.lightGraniteMat)
  step1.position.set(0, 0.24, 1.16)
  hokora.add(baseLow, baseUp, step0, step1)
  const chamberFloor = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.16, 1.65), pal.teakPlankMat)
  chamberFloor.position.set(0, 0.64, 0)
  hokora.add(chamberFloor)
  for (const sx of [-0.82, 0.82]) {
    for (const sz of [-0.68, 0.68]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.62, 0.16), pal.darkTimberMat)
      post.position.set(sx, 1.5, sz)
      post.castShadow = true
      const lintelCap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.24), pal.darkTimberMat)
      lintelCap.position.set(sx, 2.34, sz)
      hokora.add(post, lintelCap)
    }
  }
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.42, 0.12), pal.teakPlankMat)
  backWall.position.set(0, 1.46, -0.72)
  const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.42, 1.28), pal.teakPlankMat)
  sideWallL.position.set(-0.85, 1.46, 0)
  const sideWallR = sideWallL.clone()
  sideWallR.position.x = 0.85
  hokora.add(backWall, sideWallL, sideWallR)
  for (const sz of [-0.68, 0.68]) {
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.16, 0.18), pal.darkTimberMat)
    topBeam.position.set(0, 2.3, sz)
    hokora.add(topBeam)
  }
  for (const sx of [-0.82, 0.82]) {
    const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 1.55), pal.darkTimberMat)
    sideBeam.position.set(sx, 2.3, 0)
    hokora.add(sideBeam)
  }
  // Open double doors on the front
  for (const sgn of [-1, 1]) {
    const hinge = new THREE.Group()
    hinge.position.set(sgn * 0.78, 1.42, 0.74)
    hinge.rotation.y = sgn * -1.15
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.32, 0.06), pal.teakPlankMat)
    panel.position.x = -sgn * 0.37
    const boss = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), pal.brassWokMat)
    boss.position.set(-sgn * 0.62, 0.0, 0.05)
    hinge.add(panel, boss)
    hokora.add(hinge)
  }
  const altar = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.5, 0.5), pal.darkTimberMat)
  altar.position.set(0, 0.97, -0.28)
  const altarCloth = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.3, 0.42), pal.goldLeafMat)
  altarCloth.position.set(0, 1.15, -0.26)
  const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 16), pal.stainlessMat)
  mirror.rotation.x = Math.PI / 2
  mirror.position.set(0, 1.45, -0.6)
  const offering = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.1, 10), pal.ceramicCeladonMat)
  offering.position.set(0, 1.2, 0.15)
  hokora.add(altar, altarCloth, mirror, offering)
  const saisen = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.44, 0.44), pal.darkTimberMat)
  saisen.position.set(0, 0.82, 0.96)
  const saisenTop = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.36), pal.teakPlankMat)
  saisenTop.position.set(0, 1.05, 0.96)
  for (let k = -3; k <= 3; k++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 0.34), pal.darkTimberMat)
    slat.position.set(k * 0.09, 1.08, 0.96)
    slat.rotation.x = 0.35
    hokora.add(slat)
  }
  hokora.add(saisen, saisenTop)
  const ropeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.86, 2.18, 0.85),
    new THREE.Vector3(-0.42, 2.04, 0.86),
    new THREE.Vector3(0, 1.99, 0.86),
    new THREE.Vector3(0.42, 2.04, 0.86),
    new THREE.Vector3(0.86, 2.18, 0.85),
  ])
  const shimenawa = new THREE.Mesh(new THREE.TubeGeometry(ropeCurve, 16, 0.045, 7, false), pal.hempRopeMat)
  hokora.add(shimenawa)
  for (const sx of [-0.5, -0.18, 0.18, 0.5]) {
    const shide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.02), pal.whiteStuccoMat)
    shide.position.set(sx, 2.06, 0.88)
    shide.rotation.z = 0.18
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 8), pal.hempRopeMat)
    tassel.position.set(sx + 0.06, 1.96, 0.88)
    hokora.add(shide, tassel)
  }
  const roofFrontR = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.11, 2.75), pal.kawaraTileMat)
  roofFrontR.position.set(0.74, 2.86, 0)
  roofFrontR.rotation.z = -0.52
  const roofFrontL = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.11, 2.75), pal.kawaraTileMat)
  roofFrontL.position.set(-0.74, 2.86, 0)
  roofFrontL.rotation.z = 0.52
  roofFrontR.castShadow = true
  roofFrontL.castShadow = true
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 2.86), pal.kawaraTileMat)
  ridge.position.y = 3.36
  hokora.add(roofFrontL, roofFrontR, ridge)
  for (const rz of [-1.4, 1.4]) {
    const oni = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.2), pal.kawaraTileMat)
    oni.position.set(0, 3.38, rz)
    const gable = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.52, 0.08), pal.limeShikkuiMat)
    gable.position.set(0, 2.98, rz * 0.96)
    hokora.add(oni, gable)
  }
  for (const sgn of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      const rz = -1.25 + (k / 7) * 2.5
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.06, 0.07), pal.darkTimberMat)
      rafter.position.set(sgn * 0.72, 2.74, rz)
      rafter.rotation.z = -sgn * 0.52
      hokora.add(rafter)
    }
    const lanternArm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.05), pal.darkTimberMat)
    lanternArm.position.set(sgn * 1.06, 2.0, 0.86)
    const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.24, 10), pal.toroLightMat)
    lanternBody.position.set(sgn * 1.2, 1.82, 0.86)
    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.08, 8), pal.ironBlackMat)
    lanternCap.position.set(sgn * 1.2, 1.98, 0.86)
    hokora.add(lanternArm, lanternBody, lanternCap)
  }
  shrineZone.add(hokora)

  // Chozuya (purification pavilion) east of the torii path
  const chozuya = new THREE.Group()
  chozuya.name = "l0Chozuya"
  chozuya.position.set(2.95, 0, 2.6)
  const cBase = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 1.5), pal.darkGraniteMat)
  cBase.position.y = 0.05
  const basinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.1, 1.0), pal.lightGraniteMat)
  basinFloor.position.y = 0.34
  for (const sz of [-0.43, 0.43]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.68, 0.15), pal.lightGraniteMat)
    wall.position.set(0, 0.42, sz)
    chozuya.add(wall)
  }
  for (const sx of [-0.585, 0.585]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.68, 0.72), pal.lightGraniteMat)
    wall.position.set(sx, 0.42, 0)
    chozuya.add(wall)
  }
  const basinWater = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.02, 0.7), pal.basinWaterMat)
  basinWater.position.y = 0.69
  chozuya.add(cBase, basinFloor, basinWater)
  // Bamboo spout on a post behind the basin
  const bambooPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.16, 10), pal.bambooGreenMat)
  bambooPost.position.set(-0.42, 0.58, -0.62)
  const bambooPost2 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.86, 10), pal.bambooGreenMat)
  bambooPost2.position.set(0.42, 0.43, -0.62)
  const node1 = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 5, 10), pal.darkTimberMat)
  node1.rotation.x = Math.PI / 2
  node1.position.set(-0.42, 0.86, -0.62)
  const node2 = node1.clone()
  node2.position.set(0.42, 0.58, -0.62)
  const spout = makeRod(chozuya, pal.bambooGreenMat, new THREE.Vector3(-0.42, 1.14, -0.62), new THREE.Vector3(-0.42, 0.94, -0.12), 0.04, 10)
  spout.castShadow = true
  const spoutTip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10), pal.bambooGreenMat)
  spoutTip.position.set(-0.42, 0.93, -0.1)
  spoutTip.rotation.x = 1.2
  chozuya.add(bambooPost, bambooPost2, node1, node2, spoutTip)
  for (const lx of [-0.16, 0.24]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.085, 10), pal.teakPlankMat)
    cup.position.set(lx, 0.79, 0.34)
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.62, 6), pal.bambooGreenMat)
    handle.rotation.x = Math.PI / 2
    handle.position.set(lx, 0.81, 0.66)
    chozuya.add(cup, handle)
  }
  for (const [px, pz] of [[-0.82, -0.72], [0.82, -0.72], [-0.82, 0.72], [0.82, 0.72]] as Array<[number, number]>) {
    const cPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.2, 0.11), pal.darkTimberMat)
    cPost.position.set(px, 1.12, pz)
    cPost.castShadow = true
    const cFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.14, 8), pal.lightGraniteMat)
    cFoot.position.set(px, 0.07, pz)
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.08), pal.darkTimberMat)
    brace.position.set(px * 0.78, 2.08, pz)
    brace.rotation.z = px < 0 ? -0.5 : 0.5
    chozuya.add(cPost, cFoot, brace)
  }
  for (const [bx, bz, lx, lz] of [[0, -0.76, 1.86, 0.12], [0, 0.76, 1.86, 0.12], [-0.86, 0, 0.12, 1.66], [0.86, 0, 0.12, 1.66]] as Array<[number, number, number, number]>) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(lx, 0.14, lz), pal.darkTimberMat)
    beam.position.set(bx, 2.22, bz)
    chozuya.add(beam)
  }
  const cRoof = new THREE.Mesh(new THREE.ConeGeometry(1.48, 0.68, 4), pal.kawaraTileMat)
  cRoof.rotation.y = Math.PI / 4
  cRoof.position.y = 2.6
  cRoof.castShadow = true
  const cRidge = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), pal.copperPatinaMat)
  cRidge.position.y = 2.98
  const cFinial = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), pal.brassWokMat)
  cFinial.position.y = 3.1
  chozuya.add(cRoof, cRidge, cFinial)
  for (const [rx, rz, ry] of [[0.72, 0.72, Math.PI / 4], [-0.72, 0.72, -Math.PI / 4], [0.72, -0.72, -Math.PI / 4], [-0.72, -0.72, Math.PI / 4]] as Array<[number, number, number]>) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.07), pal.darkTimberMat)
    tail.position.set(rx, 2.38, rz)
    tail.rotation.y = ry
    tail.rotation.z = 0.5
    chozuya.add(tail)
  }
  shrineZone.add(chozuya)
  for (const tx of [-2.35, 2.35]) {
    const toro = createUpdateToro(pal, 0.94)
    toro.position.set(tx, 0, 1.05)
    shrineZone.add(toro)
  }
  shrineZone.updateMatrixWorld(true)
  mergeSubtreeByMaterial(shrineZone, null)
  shrineZone.traverse((o: THREE.Object3D) => {
    const m = o as THREE.Mesh
    if (m.isMesh && m.material !== pal.toroLightMat) m.castShadow = true
  })
  site.add(shrineZone)
  return shrineZone
}

// --- Update builder 6: red arched bridge, azumaya, rotated bank revetment, pier, koi stream water/koi ---

function buildUpdateBridgeRiverfront(site: THREE.Group, root: THREE.Object3D, pal: Model1Palette): { bridgeRoot: THREE.Group; streamRoot: THREE.Group } {
  const rootGrp = new THREE.Group()
  rootGrp.name = "l0BridgeRiverfront"
  rootGrp.userData.role = "bridge"
  const makeRockGeo = (seed: number, ws = 7, hs = 5): THREE.BufferGeometry => {
    const g = new THREE.SphereGeometry(1, ws, hs)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
      const n = 1 + 0.18 * Math.sin(x * 3.7 + seed * 2.1) * Math.cos(z * 4.1 + seed * 1.3) + 0.12 * Math.sin(y * 5.1 + seed)
      pos.setXYZ(i, x * n, y * n * 0.72, z * n)
    }
    g.computeVertexNormals()
    return g
  }
  const rockGeos = [makeRockGeo(0.3), makeRockGeo(1.7), makeRockGeo(3.4)]
  const addRock = (x: number, y: number, z: number, rx: number, ry: number, rz: number, ryRot: number, variant: number, mat: THREE.Material): void => {
    const rock = new THREE.Mesh(rockGeos[variant % rockGeos.length], mat)
    rock.position.set(x, y, z)
    rock.scale.set(rx, ry, rz)
    rock.rotation.y = ryRot
    rootGrp.add(rock)
  }
  const makeTiledBox = (w: number, h: number, d: number, uRep: number, vRep: number, mat: THREE.Material): THREE.Mesh => {
    const geo = new THREE.BoxGeometry(w, h, d)
    const uv = geo.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uRep, uv.getY(i) * vRep)
    return new THREE.Mesh(geo, mat)
  }

  // Bank-edge retaining wall rotated to follow the natural bank line, extended below live water/riverbed.
  const wallGrp = new THREE.Group()
  wallGrp.name = "l0BankEdgeRevetment"
  wallGrp.position.set(0.35, 0, 0)
  wallGrp.rotation.y = L0_MODEL1.bankAngle
  rootGrp.add(wallGrp)
  const wallTop = 1.56
  const topRingCourses = 4
  const topRingH = topRingCourses * 0.094
  const coreTop = wallTop - topRingH
  const coreBottom = -3.55
  const wallCore = makeTiledBox(1.35, coreTop - coreBottom, 52.0, 19, 2.2, pal.multiCourseBrickMat)
  wallCore.position.set(0, (coreTop + coreBottom) * 0.5, 0)
  wallCore.castShadow = true
  wallCore.receiveShadow = true
  wallGrp.add(wallCore)
  const topRing = createInterlockingMasonryRing(pal, { width: 1.35, depth: 52.0, courses: topRingCourses })
  topRing.position.set(0, coreTop, 0)
  wallGrp.add(topRing)
  const wallCap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 52.0), pal.lightGraniteMat)
  wallCap.position.set(0, 1.62, 0)
  wallCap.castShadow = true
  wallCap.receiveShadow = true
  wallGrp.add(wallCap)
  for (const bz of [-20, -10, 0, 10, 20]) {
    const buttress = makeTiledBox(0.74, 4.95, 1.1, 0.5, 2.2, pal.multiCourseBrickMat)
    buttress.position.set(-0.56, 1.45 - 4.95 * 0.5, bz)
    buttress.castShadow = true
    const bCap = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 1.22), pal.lightGraniteMat)
    bCap.position.set(-0.56, 1.48, bz)
    wallGrp.add(buttress, bCap)
  }

  // Promenade guardrail (leaves pier ramp gap near z=0.8)
  for (let rz = -25.5; rz <= 25.5; rz += 2.2) {
    if (Math.abs(rz - 0.8) < 2.6) continue
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.92, 0.12), pal.darkTimberMat)
    post.position.set(0.05, 2.12, rz)
    post.castShadow = true
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.1, 4), pal.copperPatinaMat)
    cap.rotation.y = Math.PI / 4
    cap.position.set(0.05, 2.62, rz)
    rootGrp.add(post, cap)
  }
  for (const [z0, z1] of [[-25.5, -1.8], [3.4, 25.5]] as Array<[number, number]>) {
    const len = z1 - z0
    const topR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, len), pal.teakPlankMat)
    topR.position.set(0.05, 2.52, (z0 + z1) * 0.5)
    const midR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, len), pal.teakPlankMat)
    midR.position.set(0.05, 2.14, (z0 + z1) * 0.5)
    rootGrp.add(topR, midR)
  }

  // Red arched bridge over the carved stream, aligned with the main east-west path at z=0.8
  const bridge = new THREE.Group()
  bridge.name = "l0RedBridge"
  bridge.userData.role = "redBridge"
  const bzCenter = 0.8
  const bxCenter = koiStreamCenterXModel(bzCenter)
  const bridgeGroundY = 1.644
  bridge.position.set(bxCenter, bridgeGroundY, bzCenter)
  const bSpan = 4.6, bWid = 1.75, archH = 0.62
  const plankCount = 24
  for (let i = 0; i < plankCount; i++) {
    const u = (i + 0.5) / plankCount
    const x = (u - 0.5) * bSpan
    const y = Math.sin(u * Math.PI) * archH
    const slopeRot = Math.atan2(Math.cos(u * Math.PI) * Math.PI * archH, bSpan)
    const plank = new THREE.Mesh(new THREE.BoxGeometry(bSpan / plankCount * 0.93, 0.055, bWid + (i % 2) * 0.03), pal.bridgeRedMat)
    plank.position.set(x, y, (i % 2 === 0 ? 1 : -1) * 0.012)
    plank.rotation.z = slopeRot
    plank.castShadow = true
    bridge.add(plank)
  }
  for (const side of [-1, 1]) {
    const zOff = side * (bWid * 0.5 - 0.07)
    const archPts: THREE.Vector3[] = []
    const railPts: THREE.Vector3[] = []
    const midPts: THREE.Vector3[] = []
    for (let k = 0; k <= 16; k++) {
      const u = k / 16
      const x = (u - 0.5) * bSpan
      const y = Math.sin(u * Math.PI) * archH
      archPts.push(new THREE.Vector3(x, y - 0.06, zOff))
      railPts.push(new THREE.Vector3(x, y + 0.82, zOff))
      midPts.push(new THREE.Vector3(x, y + 0.44, zOff))
    }
    const archStr = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 24, 0.065, 8, false), pal.bridgeRedMat)
    const topRail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 24, 0.048, 8, false), pal.bridgeRedMat)
    const midRail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(midPts), 24, 0.032, 6, false), pal.bridgeRedMat)
    archStr.castShadow = true
    topRail.castShadow = true
    bridge.add(archStr, topRail, midRail)
    for (const uPost of [0.02, 0.19, 0.37, 0.50, 0.63, 0.81, 0.98]) {
      const px = (uPost - 0.5) * bSpan
      const py = Math.sin(uPost * Math.PI) * archH
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.88, 0.10), pal.bridgeRedMat)
      post.position.set(px, py + 0.42, zOff)
      post.castShadow = true
      const giboshi = new THREE.Mesh(new THREE.SphereGeometry(0.062, 9, 7), pal.brassWokMat)
      giboshi.scale.y = 1.4
      giboshi.position.set(px, py + 0.9, zOff)
      bridge.add(post, giboshi)
    }
  }
  // Abutment blocks on both banks and approach slabs onto the paths
  for (const sgn of [-1, 1]) {
    const abut = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 2.1), pal.lightGraniteMat)
    abut.position.set(sgn * (bSpan * 0.5 - 0.42), -0.31, 0)
    abut.castShadow = true
    abut.receiveShadow = true
    const abutCap = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 2.16), pal.darkGraniteMat)
    abutCap.position.set(sgn * (bSpan * 0.5 - 0.42), 0.02, 0)
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 2.0), pal.lightGraniteMat)
    slab.position.set(sgn * (bSpan * 0.5 + 0.38), 0.0, 0)
    slab.receiveShadow = true
    bridge.add(abut, abutCap, slab)
  }
  // Piles reach down into the stream bed at three bents
  for (const sx of [-1.3, 0, 1.3]) {
    for (const sz of [-0.62, 0.62]) {
      const u = sx / bSpan + 0.5
      const deckUnder = Math.sin(u * Math.PI) * archH - 0.06
      const bedRel = koiStreamGroundYModel(bxCenter + sx, bzCenter) - bridgeGroundY
      const bottom = Math.min(bedRel - 0.28, deckUnder - 0.4)
      const h = deckUnder - bottom
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, h, 8), pal.darkTimberMat)
      pile.position.set(sx, (deckUnder + bottom) * 0.5, sz)
      pile.castShadow = true
      bridge.add(pile)
    }
  }
  rootGrp.add(bridge)

  // Azumaya riverside pavilion on the solid east bank, south of the bridge
  const azumaya = new THREE.Group()
  azumaya.name = "l0Azumaya"
  azumaya.userData.role = "azumaya"
  azumaya.position.set(11.8, 1.60, -2.8)
  const azBase = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 4.6), pal.lightGraniteMat)
  azBase.position.y = 0.11
  const azDeck = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.12, 4.1), pal.teakPlankMat)
  azDeck.position.y = 0.29
  const azStep = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.5), pal.lightGraniteMat)
  azStep.position.set(0, 0.08, 2.55)
  azumaya.add(azBase, azDeck, azStep)
  for (const [px, pz, ry] of [[-1.7, -1.7, 0], [1.7, -1.7, 0], [-1.7, 1.7, 0], [1.7, 1.7, 0]] as Array<[number, number, number]>) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.17, 2.65, 0.17), pal.darkTimberMat)
    col.position.set(px, 1.65, pz)
    col.castShadow = true
    col.rotation.y = ry
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.12, 8), pal.lightGraniteMat)
    foot.position.set(px, 0.42, pz)
    azumaya.add(col, foot)
  }
  for (const [bx, bz, lx, lz] of [[0, -1.7, 3.7, 0.16], [0, 1.7, 3.7, 0.16], [-1.7, 0, 0.16, 3.7], [1.7, 0, 0.16, 3.7]] as Array<[number, number, number, number]>) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(lx, 0.16, lz), pal.darkTimberMat)
    beam.position.set(bx, 2.98, bz)
    azumaya.add(beam)
  }
  for (const bz of [-1.35, 1.35]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.46), pal.teakPlankMat)
    bench.position.set(0, 0.78, bz)
    azumaya.add(bench)
    for (const lx of [-1.0, 1.0]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.36), pal.darkTimberMat)
      leg.position.set(lx, 0.5, bz)
      azumaya.add(leg)
    }
  }
  // Low rails on three sides (north/east/west), entrance open to the path on +z
  for (const [x0, z0, x1, z1] of [[-2.05, 2.05, 2.05, 2.05], [-2.05, -2.05, 2.05, -2.05], [-2.05, -2.05, -2.05, 2.05], [2.05, -2.05, 2.05, 2.05]] as Array<[number, number, number, number]>) {
    const horizontal = Math.abs(x1 - x0) > Math.abs(z1 - z0)
    const len = horizontal ? Math.abs(x1 - x0) : Math.abs(z1 - z0)
    if (horizontal && z0 > 0) continue
    const topR = new THREE.Mesh(new THREE.BoxGeometry(horizontal ? len : 0.08, 0.08, horizontal ? 0.08 : len), pal.teakPlankMat)
    topR.position.set((x0 + x1) * 0.5, 1.2, (z0 + z1) * 0.5)
    const midR = new THREE.Mesh(new THREE.BoxGeometry(horizontal ? len : 0.06, 0.06, horizontal ? 0.06 : len), pal.darkTimberMat)
    midR.position.set((x0 + x1) * 0.5, 0.86, (z0 + z1) * 0.5)
    azumaya.add(topR, midR)
    const n = 4
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1)
      const bal = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.06), pal.darkTimberMat)
      bal.position.set(horizontal ? x0 + (x1 - x0) * t : x0, 0.82, horizontal ? z0 : z0 + (z1 - z0) * t)
      azumaya.add(bal)
    }
  }
  const azRoof = new THREE.Mesh(new THREE.ConeGeometry(3.25, 1.62, 4), pal.kawaraTileMat)
  azRoof.rotation.y = Math.PI / 4
  azRoof.position.y = 3.78
  azRoof.castShadow = true
  const azRidgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.22), pal.copperPatinaMat)
  azRidgeCap.position.y = 4.58
  const azFinial = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), pal.brassWokMat)
  azFinial.scale.y = 1.4
  azFinial.position.y = 4.8
  azumaya.add(azRoof, azRidgeCap, azFinial)
  for (const [rx, rz, ry] of [[1.55, 1.55, Math.PI / 4], [-1.55, 1.55, -Math.PI / 4], [1.55, -1.55, -Math.PI / 4], [-1.55, -1.55, Math.PI / 4]] as Array<[number, number, number]>) {
    const raf = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.08), pal.darkTimberMat)
    raf.position.set(rx, 3.22, rz)
    raf.rotation.y = ry
    raf.rotation.z = 0.48
    azumaya.add(raf)
  }
  rootGrp.add(azumaya)

  // Pier ramp, pontoon landing & roof with plank strips, beams, bollards and ropes
  const pierRamp = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 2.4), pal.teakPlankMat)
  pierRamp.position.set(-2.0, 1.02, 0.8)
  pierRamp.rotation.z = 0.28
  pierRamp.castShadow = true
  const pontoon = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.36, 7.6), pal.teakPlankMat)
  pontoon.position.set(-5.6, 0.22, 0.8)
  pontoon.castShadow = true
  pontoon.receiveShadow = true
  rootGrp.add(pierRamp, pontoon)
  for (let k = 0; k < 6; k++) {
    const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 2.3), pal.darkTimberMat)
    cleat.position.set(-3.95 + k * 0.66, 0.99 + (k - 2.5) * 0.16, 0.8)
    cleat.rotation.z = 0.28
    rootGrp.add(cleat)
  }
  for (const bz of [-2.75, 4.35]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.12, 0.16), pal.darkTimberMat)
    edge.position.set(-5.6, 0.43, bz)
    rootGrp.add(edge)
  }
  const pierRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.45, 4), pal.kawaraTileMat)
  pierRoof.rotation.y = Math.PI / 4
  pierRoof.scale.set(0.85, 1.0, 1.55)
  pierRoof.position.set(-5.6, 3.65, 0.8)
  pierRoof.castShadow = true
  const pierFinial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), pal.brassWokMat)
  pierFinial.position.set(-5.6, 4.46, 0.8)
  rootGrp.add(pierRoof, pierFinial)
  for (const [px, pz] of [[-7.1, -2.5], [-7.1, 4.1], [-4.1, -2.5], [-4.1, 4.1]] as Array<[number, number]>) {
    const pCol = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.85, 8), pal.darkTimberMat)
    pCol.position.set(px, 1.62, pz)
    pCol.castShadow = true
    const pFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.12, 8), pal.lightGraniteMat)
    pFoot.position.set(px, 0.26, pz)
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.2), pal.darkTimberMat)
    brace.position.set(px, 2.95, pz < 0.8 ? pz + 0.5 : pz - 0.5)
    brace.rotation.x = pz < 0.8 ? -0.55 : 0.55
    rootGrp.add(pCol, pFoot, brace)
  }
  for (const [bx, bz] of [[-6.3, -2.2], [-6.3, 3.8], [-4.8, -2.2], [-4.8, 3.8]] as Array<[number, number]>) {
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.8, 8), pal.darkTimberMat)
    bol.position.set(bx, 0.8, bz)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 5, 8), pal.hempRopeMat)
    ring.rotation.x = Math.PI / 2
    ring.position.set(bx, 0.98, bz)
    rootGrp.add(bol, ring)
  }
  for (const [rx, rz] of [[-6.6, 2.6], [-5.9, 3.3]] as Array<[number, number]>) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.06, 6, 12), pal.hempRopeMat)
    coil.rotation.x = Math.PI / 2
    coil.position.set(rx, 0.46, rz)
    rootGrp.add(coil)
  }

  // Stream bank detail: stone edging, pebbles, reeds, lotus pads and flowers (no koi fish)
  const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x9b9588, roughness: 0.86 })
  const pebbleGeo = new THREE.SphereGeometry(1, 6, 4)
  const pebbles: THREE.Matrix4[] = []
  const dummy = new THREE.Object3D()
  for (let i = 0; i < 96; i++) {
    const z = -14.2 + (i / 95) * 17.2
    const side = i % 2 === 0 ? -1 : 1
    const hw = koiStreamHalfWModel(z)
    const cx = koiStreamCenterXModel(z)
    const d = hw * (0.78 + hash2(i, 3.7) * 0.26)
    const x = cx + side * d
    const y = koiStreamGroundYModel(x, z) + 0.01
    const r = 0.035 + hash2(i, 8.1) * 0.055
    dummy.position.set(x, y, z)
    dummy.rotation.set(hash2(i, 1.1) * 0.6, hash2(i, 4.2) * 6.28, hash2(i, 6.4) * 0.6)
    dummy.scale.set(r, r * 0.55, r * 1.15)
    dummy.updateMatrix()
    pebbles.push(dummy.matrix.clone())
  }
  const pebbleInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbles.length)
  pebbles.forEach((m, i) => pebbleInst.setMatrixAt(i, m))
  pebbleInst.castShadow = false
  pebbleInst.receiveShadow = true
  for (let i = 0; i < 42; i++) {
    const z = -14.4 + (i / 41) * 18.0
    if (Math.abs(z - 0.8) < 1.25) continue
    const side = i % 2 === 0 ? -1 : 1
    const hw = koiStreamHalfWModel(z)
    const cx = koiStreamCenterXModel(z)
    const x = cx + side * (hw + 0.12 + hash2(i, 2.9) * 0.2)
    const y = koiStreamGroundYModel(x, z)
    const r = 0.13 + hash2(i, 5.5) * 0.14
    addRock(x, y + r * 0.15, z, r * 1.25, r * 0.75, r, hash2(i, 7.7) * 6.28, i % 3, i % 4 === 0 ? pal.lightGraniteMat : pal.darkGraniteMat)
  }
  for (let i = 0; i < 28; i++) {
    const z = -14.0 + (i / 27) * 17.0
    if (Math.abs(z - 0.8) < 1.1) continue
    const side = i % 2 === 0 ? -1 : 1
    const hw = koiStreamHalfWModel(z)
    const cx = koiStreamCenterXModel(z)
    const x = cx + side * (hw + 0.24 + hash2(i, 6.1) * 0.55)
    const y = koiStreamGroundYModel(x, z)
    const r = 0.16 + hash2(i, 9.2) * 0.2
    addRock(x, y + r * 0.2, z, r * 1.4, r * 0.8, r, hash2(i, 4.9) * 6.28, i + 1, pal.darkGraniteMat)
  }
  rootGrp.add(pebbleInst)
  // Reeds at the stream edges
  const reedGeo = new THREE.ConeGeometry(0.045, 1, 5)
  const reedInst = new THREE.InstancedMesh(reedGeo, pal.reedMat, 84)
  let reedCount = 0
  for (let i = 0; i < 84; i++) {
    const z = -14.3 + (i / 83) * 17.6
    if (Math.abs(z - 0.8) < 1.3) continue
    const side = i % 2 === 0 ? -1 : 1
    const hw = koiStreamHalfWModel(z)
    const cx = koiStreamCenterXModel(z)
    const x = cx + side * (hw + 0.2 + hash2(i, 4.4) * 0.42)
    const y = koiStreamGroundYModel(x, z)
    const h = 0.62 + hash2(i, 7.3) * 0.72
    dummy.position.set(x, y + h * 0.5, z)
    dummy.rotation.set((hash2(i, 2.2) - 0.5) * 0.25, hash2(i, 1.7) * 6.28, (hash2(i, 5.1) - 0.5) * 0.3)
    dummy.scale.set(1, h, 1)
    dummy.updateMatrix()
    reedInst.setMatrixAt(reedCount++, dummy.matrix)
  }
  reedInst.count = reedCount
  reedInst.castShadow = false
  reedInst.receiveShadow = false
  rootGrp.add(reedInst)
  // Lotus pads / flowers floating at the stream water surface
  const padGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.016, 10)
  const padInst = new THREE.InstancedMesh(padGeo, pal.lotusLeafMat, 34)
  const flowerGeo = new THREE.SphereGeometry(0.07, 8, 5)
  const flowerInst = new THREE.InstancedMesh(flowerGeo, pal.lotusFlowerMat, 8)
  let padCount = 0, flowerCount = 0
  for (let i = 0; i < 34; i++) {
    const z = -13.6 + (i / 33) * 16.8
    if (Math.abs(z - 0.8) < 1.1) continue
    const hw = koiStreamHalfWModel(z)
    const cx = koiStreamCenterXModel(z)
    const side = i % 2 === 0 ? -1 : 1
    const d = hw * (0.3 + hash2(i, 2.6) * 0.45)
    const x = cx + side * d
    const s = 0.65 + hash2(i, 4.4) * 0.65
    dummy.position.set(x, 1.365, z)
    dummy.rotation.set(0, hash2(i, 6.2) * 6.28, 0)
    dummy.scale.set(s, 1, s)
    dummy.updateMatrix()
    padInst.setMatrixAt(padCount++, dummy.matrix)
    if (i % 4 === 0 && flowerCount < 8) {
      dummy.position.set(x + 0.02, 1.42, z + 0.02)
      dummy.rotation.set(0, hash2(i, 8.8) * 6.28, 0)
      dummy.scale.set(1.0, 0.72, 1.0)
      dummy.updateMatrix()
      flowerInst.setMatrixAt(flowerCount++, dummy.matrix)
    }
  }
  padInst.count = padCount
  flowerInst.count = flowerCount
  padInst.castShadow = false
  flowerInst.castShadow = false
  rootGrp.add(padInst, flowerInst)

  rootGrp.updateMatrixWorld(true)
  mergeSubtreeByMaterial(rootGrp, null)
  site.add(rootGrp)

  // Water surface plane (visible only inside the carved stream channel) with animated ripple + sky reflection shader.
  const streamRoot = new THREE.Group()
  streamRoot.name = "l0KoiStream"
  const waterUniforms = { uTime: { value: 0 } }
  l0Anim.waterUniforms.push(waterUniforms.uTime)
  const pondMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: waterUniforms.uTime,
      uDeep: { value: new THREE.Color(0x17342f) },
      uShallow: { value: new THREE.Color(0x4c7f72) },
      uSky: { value: new THREE.Color(0xb8d6de) },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: "uniform float uTime; varying vec3 vW; varying float vWave; void main(){ vec3 p=position; float w=sin(p.x*2.2+uTime*1.6)*0.012+cos(p.z*1.7-uTime*1.2)*0.012; p.y+=w; vWave=w; vec4 wp=modelMatrix*vec4(p,1.0); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }",
    fragmentShader: "uniform float uTime; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky; varying vec3 vW; varying float vWave; void main(){ float r1=sin(vW.x*6.0+uTime*1.9+vW.z*1.4)*0.5+0.5; float r2=sin(vW.z*4.2-uTime*1.3+vW.x*2.1)*0.5+0.5; float ripple=r1*0.6+r2*0.4; vec3 V=normalize(cameraPosition-vW); float fres=pow(1.0-clamp(V.y,0.0,1.0),2.0); vec3 col=mix(uDeep,uShallow,ripple*0.55+0.18); col=mix(col,uSky,clamp(fres*0.55+vWave*2.0,0.0,0.65)); float glint=pow(max(0.0,sin(vW.x*9.0+vW.z*3.0+uTime*0.8)),16.0)*0.35; col+=vec3(glint); gl_FragColor=vec4(col,0.82+fres*0.14); }",
  })
  const pondGeo = new THREE.PlaneGeometry(5.2, 19.8, 14, 28)
  pondGeo.rotateX(-Math.PI / 2)
  pondGeo.translate(4.6, 1.34, -5.4)
  const pondMesh = new THREE.Mesh(pondGeo, pondMat)
  pondMesh.name = "l0StreamWater"
  pondMesh.renderOrder = 2
  streamRoot.add(pondMesh)
  site.add(streamRoot)
  return { bridgeRoot: rootGrp, streamRoot }
}

// --- Update builder 7: garden context, karesansui, paths, fences, trees, backdrop village ---

function buildUpdateGardenContext(site: THREE.Group, pal: Model1Palette): THREE.Group {
  const g = new THREE.Group()
  g.name = "l0GardenVillageContext"

  // Stepping-stone paths: river promenade, main east-west path, north-south spine, annex/shrine spur,
  // stele spur and hall landing.
  const stones: THREE.Matrix4[] = []
  const dummy = new THREE.Object3D()
  const addStone = (x: number, z: number, w: number, d: number): void => {
    dummy.position.set(x, 1.635, z)
    dummy.rotation.set(0, hash2(x * 3.1, z * 1.7) * 0.7, 0)
    dummy.scale.set(w, 0.06, d)
    dummy.updateMatrix()
    stones.push(dummy.matrix.clone())
  }
  for (let mz = -20.5; mz <= 20.5; mz += 1.25) addStone(1.68, mz + (hash2(mz, 1.3) - 0.5) * 0.12, 0.46, 0.4)
  for (let mx = 8.05; mx <= 30.8; mx += 1.08) addStone(mx, 0.8 + (hash2(mx, 2.7) - 0.5) * 0.14, 0.4, 0.46)
  for (let mz = -7.6; mz <= 8.0; mz += 1.08) {
    if (Math.abs(mz - 0.8) < 0.5) continue
    addStone(15.1 + (hash2(mz, 4.1) - 0.5) * 0.12, mz, 0.46, 0.4)
  }
  for (let mx = 8.7; mx <= 24.0; mx += 1.08) {
    if (Math.abs(mx - 15.1) < 0.45) continue
    addStone(mx, -8.4 + (hash2(mx, 5.3) - 0.5) * 0.12, 0.4, 0.46)
  }
  for (let mz = 0.3; mz >= -4.4; mz -= 1.05) addStone(29.55 + (hash2(mz, 6.7) - 0.5) * 0.08, mz, 0.4, 0.44)
  addStone(2.35, 13.8, 0.44, 0.5)
  const stoneInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.55, 1, 7), pal.stonePathMat, stones.length)
  stoneInst.name = "l0SteppingStones"
  stoneInst.userData.role = "steppingStones"
  stones.forEach((m, i) => stoneInst.setMatrixAt(i, m))
  stoneInst.receiveShadow = true
  stoneInst.castShadow = false
  g.add(stoneInst)
  const stonePositions = stones.map((m) => new THREE.Vector3().setFromMatrixPosition(m))

  // Low clipped hedges framing garden rooms (clear of every path and building)
  for (const [hx, hz, hw, hd] of [
    [19.5, 12.2, 6.5, 0.55], [12.0, -6.8, 4.0, 0.55], [30.5, -6.7, 0.55, 3.4],
    [27.2, 9.4, 5.4, 0.55], [20.4, -5.7, 5.8, 0.55],
  ] as Array<[number, number, number, number]>) {
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(hw, 0.58, hd), pal.hedgeMat)
    hedge.name = "l0Hedge"
    hedge.position.set(hx, 1.89, hz)
    hedge.userData.role = "hedge"
    hedge.castShadow = true
    hedge.receiveShadow = true
    g.add(hedge)
  }
  // Bamboo fence segments
  const fenceSegs: Array<[number, number, number, number]> = [
    [3.0, -22.0, 12.0, -22.0], [15.5, 22.6, 31.5, 22.6], [13.0, -21.5, 13.0, -17.5],
  ]
  for (const [x0, z0, x1, z1] of fenceSegs) {
    const fence = new THREE.Group()
    fence.name = "l0Fence"
    fence.userData.role = "fence"
    const len = Math.hypot(x1 - x0, z1 - z0)
    const n = Math.max(2, Math.round(len / 0.72))
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.9, 6), pal.bambooGreenMat)
      post.position.set(px, 2.05, pz)
      post.castShadow = true
      fence.add(post)
    }
    for (const ry of [1.82, 2.28]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, len, 6), pal.bambooGreenMat)
      rail.position.set((x0 + x1) * 0.5, ry, (z0 + z1) * 0.5)
      rail.rotation.z = Math.PI / 2
      if (Math.abs(z1 - z0) > Math.abs(x1 - x0)) rail.rotation.y = Math.PI / 2
      fence.add(rail)
    }
    g.add(fence)
  }

  // Karesansui dry gravel garden north of the main path, east of the pergola
  const ksBed = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.07, 3.0), pal.gravelMat)
  ksBed.name = "l0Karesansui"
  ksBed.position.set(27.4, 1.635, 4.4)
  ksBed.receiveShadow = true
  g.add(ksBed)
  const ksCurb = new THREE.Mesh(new THREE.BoxGeometry(5.04, 0.12, 3.24), pal.darkGraniteMat)
  ksCurb.position.set(27.4, 1.61, 4.4)
  g.add(ksCurb)
  const rockGeo2 = new THREE.SphereGeometry(1, 7, 5)
  {
    const p = rockGeo2.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      p.setXYZ(i, x * (1 + 0.16 * Math.sin(z * 4.3 + x * 2.1)), y * 0.72, z * (1 + 0.14 * Math.cos(x * 3.7 + y * 2.3)))
    }
    rockGeo2.computeVertexNormals()
  }
  for (const [rx, rz, rr] of [[25.6, 3.9, 0.66], [26.4, 5.25, 0.52], [27.8, 4.65, 0.62], [28.85, 3.85, 0.42], [26.15, 3.55, 0.32]] as Array<[number, number, number]>) {
    const rock = new THREE.Mesh(rockGeo2, pal.darkGraniteMat)
    rock.position.set(rx, 1.63 + rr * 0.42, rz)
    rock.scale.set(rr * 1.3, rr * 0.8, rr)
    rock.rotation.y = rx * 1.7
    rock.castShadow = true
    g.add(rock)
  }

  // Low flower beds with stone-edged soil and shared bloom materials
  const flowerMats = [0xe87a8c, 0xf2c84b, 0xd85a4a, 0xf3e3c2].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }))
  const flowerGeo = new THREE.SphereGeometry(0.09, 6, 4)
  for (const [fx, fz] of [[13.2, 5.0], [17.5, 9.9], [23.8, 10.8], [18.0, -6.9], [31.4, -4.4]] as Array<[number, number]>) {
    const bedGroup = new THREE.Group()
    bedGroup.name = "l0FlowerBed"
    bedGroup.userData.role = "flowerBed"
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.10, 0.9), pal.earthMat)
    bed.position.set(fx, 1.67, fz)
    bed.receiveShadow = true
    bedGroup.add(bed)
    for (let k = 0; k < 9; k++) {
      const bloom = new THREE.Mesh(flowerGeo, flowerMats[k % flowerMats.length])
      bloom.position.set(fx - 0.55 + (k % 5) * 0.27, 1.77, fz - 0.2 + Math.floor(k / 5) * 0.36)
      bloom.scale.setScalar(0.8 + (k % 3) * 0.18)
      bedGroup.add(bloom)
    }
    g.add(bedGroup)
  }
  // Garden benches
  for (const [bx, bz, ry] of [[13.3, 2.9, Math.PI / 2], [20.0, 10.6, Math.PI / 2], [28.6, 12.4, 0]] as Array<[number, number, number]>) {
    const bench = new THREE.Group()
    bench.name = "l0Bench"
    bench.position.set(bx, 1.60, bz)
    bench.rotation.y = ry
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.42), pal.teakPlankMat)
    seat.position.y = 0.46
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.42, 0.36), pal.darkTimberMat)
    legL.position.set(-0.52, 0.21, 0)
    const legR = legL.clone()
    legR.position.x = 0.52
    seat.castShadow = true
    bench.add(seat, legL, legR)
    g.add(bench)
  }

  // Layered park trees use the shared shade-tree template (cached geometry/materials per species).
  for (const [tx, tz, sc] of [
    [19.6, 16.8, 1.05], [27.4, 15.4, 0.95], [34.6, 15.6, 0.85],
    [34.4, -15.6, 0.95], [4.2, -20.0, 0.88], [36.0, -1.4, 0.72],
  ] as Array<[number, number, number]>) {
    addBanyanCanopy(g, tx, 1.6, tz, pal.treeMats, 1.25 * sc, "chamchuri")
  }

  // Backdrop village houses (machiya / storehouses) behind the main zone with clear gaps
  const makeGablePrism = (w: number, height: number, thickness: number): THREE.BufferGeometry => {
    const hw = w * 0.5, ht = thickness * 0.5
    const pos = new Float32Array([
      -hw, 0, ht, hw, 0, ht, 0, height, ht,
      -hw, 0, -ht, hw, 0, -ht, 0, height, -ht,
    ])
    const idx = [
      0, 1, 2, 3, 5, 4,
      0, 2, 5, 0, 5, 3,
      1, 4, 5, 1, 5, 2,
      0, 3, 4, 0, 4, 1,
    ]
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(12), 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return geo
  }
  const addBackdropHouse = (x: number, z: number, w: number, d: number, ry: number, twoTier = false): void => {
    const h = new THREE.Group()
    h.name = "l0House"
    h.userData.role = "house"
    h.position.set(x, 1.60, z)
    h.rotation.y = ry
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.9, d + 0.5), pal.singleLateriteMat)
    plinth.position.y = -0.15
    plinth.castShadow = true
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 1.9, d), pal.darkTimberMat)
    body.position.y = 1.25
    body.castShadow = true
    const plaster = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.76, d + 0.05), pal.limeShikkuiMat)
    plaster.position.y = 1.8
    h.add(plinth, body, plaster)
    const roofHalfW = w * 0.62, roofH = 1.35, roofBase = 2.2, roofD = d + 0.9
    const sLen = Math.hypot(roofHalfW, roofH)
    const sAng = Math.atan2(roofH, roofHalfW)
    for (const sgn of [-1, 1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(sLen, 0.12, roofD), pal.kawaraTileMat)
      slope.position.set(sgn * roofHalfW * 0.5, roofBase + roofH * 0.5, 0)
      slope.rotation.z = -sgn * sAng
      slope.castShadow = true
      h.add(slope)
    }
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, roofD + 0.1), pal.kawaraTileMat)
    ridge.position.y = roofBase + roofH + 0.02
    h.add(ridge)
    const gableH = roofH * (w * 0.5) / roofHalfW
    const gableBase = roofH - gableH
    for (const sz of [-1, 1]) {
      const gable = new THREE.Mesh(makeGablePrism(w * 0.98, gableH, 0.1), pal.limeShikkuiMat)
      gable.position.set(0, roofBase + gableBase, sz * (d * 0.5 - 0.02))
      h.add(gable)
    }
    if (twoTier) {
      const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.48, 0.62, d * 0.5), pal.limeShikkuiMat)
      upper.position.y = roofBase + 0.36
      const upHalfW = w * 0.3605, upH = 0.6
      const upLen = Math.hypot(upHalfW, upH)
      const upAng = Math.atan2(upH, upHalfW)
      for (const sgn of [-1, 1]) {
        const slope = new THREE.Mesh(new THREE.BoxGeometry(upLen, 0.1, d * 0.5 + 0.6), pal.kawaraTileMat)
        slope.position.set(sgn * upHalfW * 0.5, roofBase + 0.64 + upH * 0.5, 0)
        slope.rotation.z = -sgn * upAng
        h.add(slope)
      }
      h.add(upper)
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 0.85), pal.darkTimberMat)
    door.position.set(-w * 0.5 - 0.02, 1.05, 0)
    h.add(door)
    for (const pz of [-d * 0.28, d * 0.28]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.62), pal.glassShowcaseMat)
      win.position.set(-w * 0.5 - 0.03, 1.52, pz)
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.68, 0.76), pal.darkTimberMat)
      winFrame.position.set(-w * 0.5 - 0.01, 1.52, pz)
      h.add(winFrame, win)
    }
    g.add(h)
  }
  for (const [hx, hz, hw, hd, ry, tt] of [
    [4.8, 25.6, 4.4, 3.4, 0.06, false], [13.0, 25.6, 4.8, 3.4, -0.05, true],
    [21.6, 25.6, 4.6, 3.4, 0.04, false], [30.2, 25.6, 4.8, 3.4, -0.08, true],
    [5.2, -25.6, 4.4, 3.4, 0.05, true], [13.4, -25.6, 4.8, 3.4, -0.06, false],
    [22.0, -25.6, 4.6, 3.4, 0.07, false], [30.6, -25.6, 4.8, 3.4, -0.04, true],
    [35.9, 8.4, 3.4, 4.4, 0, false], [35.9, -8.0, 3.4, 4.4, 0, true],
  ] as Array<[number, number, number, number, number, boolean]>) addBackdropHouse(hx, hz, hw, hd, ry, tt)

  g.userData.stonePositions = stonePositions
  site.add(g)
  return g
}

// --- New dock links for the updated pontoon/pier and closer moored shuinsen ---

function buildUpdateDockLinks(root: THREE.Object3D, pal: Model1Palette, shipCenterModelX: number): void {
  const links = new THREE.Group()
  links.name = "l0DockLinks"
  root.add(links)
  const shipCenterX = toLocalX(shipCenterModelX)
  const shipCenterZ = toLocalZ(0.6)
  const shipDeckY = WATER_LOCAL_Y + S * 1.9
  const pontoonDeckLocalY = SITE_Y + S * 0.40
  // Cleated boarding gangplank from pontoon outer edge to ship side
  const plankLen = 1.6
  const centerX = (toLocalX(-7.5) + shipCenterX + S * 2.8) * 0.5
  const centerY = (pontoonDeckLocalY + shipDeckY) * 0.5 + 0.05
  const plankZ = shipCenterZ - 0.35
  const slope = Math.atan2(pontoonDeckLocalY - shipDeckY, Math.max(0.25, Math.abs(centerX - toLocalX(-7.5)) + 0.4))
  const board = new THREE.Mesh(new THREE.BoxGeometry(plankLen, 0.055, 0.66), pal.teakPlankMat)
  board.position.set(centerX, centerY, plankZ)
  board.rotation.z = slope
  board.castShadow = true
  links.add(board)
  for (let cx = -0.6; cx <= 0.6; cx += 0.3) {
    const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.6), pal.darkTimberMat)
    cleat.position.set(centerX + cx, centerY + 0.05, plankZ)
    cleat.rotation.z = slope
    links.add(cleat)
  }
  // Catenary mooring hawsers from pontoon bollards to ship bow/stern rails
  const bollardY = SITE_Y + S * (0.8 + 0.35)
  const hawserSpecs: Array<[THREE.Vector3, THREE.Vector3]> = [
    [new THREE.Vector3(toLocalX(-6.3), bollardY, toLocalZ(-2.2)), new THREE.Vector3(shipCenterX + S * 2.2, WATER_LOCAL_Y + S * 2.15, shipCenterZ - S * 8.4)],
    [new THREE.Vector3(toLocalX(-6.3), bollardY, toLocalZ(3.8)), new THREE.Vector3(shipCenterX + S * 2.2, WATER_LOCAL_Y + S * 2.15, shipCenterZ + S * 7.9)],
  ]
  for (const [pDock, pShip] of hawserSpecs) {
    const mid = pDock.clone().lerp(pShip, 0.5)
    mid.y -= 0.35
    const curve = new THREE.CatmullRomCurve3([pDock, mid, pShip])
    const hawser = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.024, 6, false), pal.hempRopeMat)
    hawser.castShadow = true
    links.add(hawser)
  }
}

// --- Entry point ---

export function buildModel1JapaneseVillage(root: THREE.Object3D, parts: PartsMap): void {
  const pal = createModel1Palette()
  // Reset animation registries for a clean rebuild
  l0Anim.chimes = null
  l0Anim.koinobori.length = 0
  l0Anim.waterUniforms.length = 0

  const site = new THREE.Group()
  site.name = "l0Model1Site"
  site.position.set(OFFSET_X, SITE_Y, OFFSET_Z)
  site.scale.setScalar(S)
  root.add(site)

  // Village context: garden, paths, trees, backdrop houses
  const gardenRoot = buildUpdateGardenContext(site, pal)

  // Real open-air stele monument + TJA plaque (stele part) and roofed entrance gate (settlement part)
  const steleRoot = new THREE.Group()
  steleRoot.name = "l0StelePrecinct"
  steleRoot.position.set(26.0, 1.6, -4.2)
  steleRoot.rotation.y = Math.PI / 2
  steleRoot.userData.modern = true
  site.add(steleRoot)
  const gateGrp = buildUpdateMonumentAndGate(site, pal, steleRoot)
  steleRoot.userData.detailHideOn = L0_MODEL1.modernHideOn

  // Yamada statue + furin pergola + koinobori
  const statueRoot = buildUpdateStatueAndFurin(site, pal)
  statueRoot.userData.modern = true
  statueRoot.userData.detailHideOn = L0_MODEL1.modernHideOn

  // Riverside exhibition hall (cutaway 0-6) + main history annex / VR room (cutaway 0-7)
  const hallRoot = buildUpdateHall(site, pal)
  hallRoot.userData.modern = true
  hallRoot.userData.detailHideOn = L0_MODEL1.modernHideOn
  const annexRoot = buildUpdateAnnex(site, pal)
  annexRoot.userData.modern = true
  annexRoot.userData.detailHideOn = L0_MODEL1.modernHideOn

  // Shrine zone: torii row, wooden shrine, chozuya, toro
  const shrineRoot = buildUpdateShrine(site, pal)
  shrineRoot.userData.modern = true
  shrineRoot.userData.detailHideOn = L0_MODEL1.modernHideOn

  // Red bridge, azumaya, bank-edge revetment, pontoon pier, koi stream/water/koi
  const bridgeParts = buildUpdateBridgeRiverfront(site, root, pal)
  bridgeParts.bridgeRoot.userData.modern = true
  bridgeParts.bridgeRoot.userData.detailHideOn = L0_MODEL1.modernHideOn
  bridgeParts.streamRoot.userData.modern = true

  // Detailed red-seal shuinsen moored alongside the pontoon, waterline on live water
  const SHIP_MODEL_X = -10.75
  const ship = new THREE.Group()
  ship.name = "l0Shuinsen"
  const shipPlace = new THREE.Group()
  shipPlace.name = "l0ShuinsenPlacement"
  shipPlace.position.set(toLocalX(SHIP_MODEL_X), WATER_LOCAL_Y, toLocalZ(0.6))
  shipPlace.rotation.y = Math.PI / 2
  shipPlace.scale.setScalar(S)
  root.add(shipPlace)
  shipPlace.add(ship)
  const shipParts = buildHybridGoShuinsen(ship, pal)

  buildUpdateDockLinks(root, pal, SHIP_MODEL_X)
  buildModel1FireLayer(root, pal)

  addPart(parts, "ship", ship)
  addPart(parts, "settlement", gardenRoot, gateGrp)
  addPart(parts, "stele", steleRoot)
  addPart(parts, "statue", statueRoot)
  addPart(parts, "hall", hallRoot)
  addPart(parts, "annex", annexRoot)
  addPart(parts, "shrine", shrineRoot)
  addPart(parts, "bridge", bridgeParts.bridgeRoot)
  updateL0Animations(0, true)
}




