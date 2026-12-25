// L2 Wat Phanan Choeng — model-3.html port (approved 2026-12-20) with internet-researched factual corrections.
// Coordinates are root-local inside buildWatPhananChoeng (root at 106, 2.35, 24, rotY 0.46).
// Model-3 metres are scaled by 0.55. Model ground top y=1.70 maps to live local GROUND_TOP=0.15 (live L2 terrain pad);
// the Chao Phraya/Pa Sak river front (model x<0) aligns with the live bank edge, the laterite revetment is extended
// below live water, and the pontoon/sala plus the Chinese red-head junk sit on the live water plane (root-local -2.35).
// The 3-mast red-head junk is a clearly labelled interpretative Chinese junk (not a historic exhibit at the temple).
// The chronicle slab is a clearly modern interpretive plaque (verified history only; no registration-date claim).
// The vihara west-front wall + roof shell are split into a tagged cutaway group (detailHideOn on the Buddha cards
// 2-1/2-4 and the vihara interior card 2-5); SceneRoot/cameraRig hide it only on those details.
// No standalone model-3 UI/orbit controls/pins/inspector/sun slider/sky/water/lights/FOCUS_PRESETS. Thai/English only
// except the verified real Chinese signboard inscriptions on the temple/shrine nameboards and the Sam Po Kong board.
import * as THREE from "three"
import { hash2, fbm } from "./noise"
import { mergeSubtreeByMaterial } from "./merge"
import { getTerrainHeight } from "./riverSDF"
import { addBanyanCanopy, type LandmarkMaterials } from "./landmarks"

type PartsMap = Record<string, THREE.Object3D[]>

export const L2_MODEL3 = {
  scale: 0.55,
  root: { x: 106, y: 2.35, z: 24, rotY: 0.46 },
  groundTop: 0.15,
  offsetX: 8.29,
  offsetZ: 0,
  siteY: 0.15 - 0.55 * 1.7,
  waterLocalY: -2.35,
  pierDropModel: (-2.35 - (0.15 - 0.55 * 1.7)) / 0.55,
  pad: { x0: 0.2, x1: 42.5, z0: -29.6, z1: 27.4 },
  shipModel: { x: -14.6, z: -5.8, rotY: Math.PI / 2 - 0.08 },
  cutawayDetailKey: "2-1,2-4,2-5",
  partIds: ["vihara", "buddha", "forecourt", "stele", "history", "shrine", "ship", "compound", "riverfront"],
} as const

const S = L2_MODEL3.scale
const SITE_Y = L2_MODEL3.siteY
const OFFSET_X = L2_MODEL3.offsetX
const OFFSET_Z = L2_MODEL3.offsetZ
const WATER_LOCAL_Y = L2_MODEL3.waterLocalY
const PIER_DROP_MODEL = L2_MODEL3.pierDropModel
const ROOT_Y = L2_MODEL3.root.y
const COS_R = Math.cos(L2_MODEL3.root.rotY)
const SIN_R = Math.sin(L2_MODEL3.root.rotY)

function toLocalX(mx: number): number { return OFFSET_X + S * mx }
function toLocalZ(mz: number): number { return OFFSET_Z + S * mz }
function toLocalY(my: number): number { return SITE_Y + S * my }
function localToSiteModelY(ly: number): number { return (ly - SITE_Y) / S }

function l2GroundY(lx: number, lz: number): number {
  const wx = L2_MODEL3.root.x + lx * COS_R + lz * SIN_R
  const wz = L2_MODEL3.root.z - lx * SIN_R + lz * COS_R
  return getTerrainHeight(wx, wz) - ROOT_Y
}

function l2TerrainMin(x0: number, x1: number, z0: number, z1: number, step = 1.6): number {
  let m = Infinity
  for (let x = x0; x <= x1 + 1e-6; x += step) {
    for (let z = z0; z <= z1 + 1e-6; z += step) m = Math.min(m, l2GroundY(Math.min(x, x1), Math.min(z, z1)))
  }
  return m
}

function addPart(parts: PartsMap, id: string, ...objects: THREE.Object3D[]): void {
  const list = parts[id] ?? []
  for (const obj of objects) list.push(obj)
  parts[id] = list
}

function ctx2d(canvas: HTMLCanvasElement): any {
  return canvas.getContext("2d")
}

function require2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("2D canvas context unavailable")
  return ctx
}

export function buildModel3WatPhananChoeng(root: THREE.Object3D, parts: PartsMap): void {
  const site = new THREE.Group()
  site.name = "l2Model3Site"
  site.position.set(OFFSET_X, SITE_Y, OFFSET_Z)
  site.scale.setScalar(S)
  root.add(site)
  const shipPlace = new THREE.Group()
  shipPlace.name = "l2Model3JunkPlacement"
  shipPlace.position.set(toLocalX(L2_MODEL3.shipModel.x), WATER_LOCAL_Y, toLocalZ(L2_MODEL3.shipModel.z))
  shipPlace.rotation.y = L2_MODEL3.shipModel.rotY
  shipPlace.scale.setScalar(S)
  root.add(shipPlace)
  const pierDrop = new THREE.Group()
  pierDrop.name = "l2Model3PierDrop"
  pierDrop.position.y = PIER_DROP_MODEL
  site.add(pierDrop)
  const sceneAdd = (...objs: THREE.Object3D[]): void => { for (const o of objs) site.add(o) }
  const registerInspectable = (_spec: unknown): void => {}
  const cutawayShellObjects: Array<{ grp: THREE.Group; baseY: number; liftY: number }> = []
  const billowingJunkMeshes: unknown[] = []
  const swayingChineseLanterns: unknown[] = []

function createSingleBrickGrainMaps() {
  const S = 256;
  const diffC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  diffC.width = bumpC.width = S;
  diffC.height = bumpC.height = S;
  const dCtx = ctx2d(diffC);
  const bCtx = ctx2d(bumpC);
  dCtx.fillStyle = '#bb6647';
  dCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, S, S);
  for (let i = 0; i < 1800; i++) {
    const x = hash2(i, 1.3) * S;
    const y = hash2(i, 7.9) * S;
    const w = 2 + hash2(i, 3.4) * 7;
    const h = 1 + hash2(i, 5.1) * 2.5;
    const dark = hash2(i, 9.2) > 0.45;
    dCtx.fillStyle = dark ? 'rgba(68, 30, 18, 0.24)' : 'rgba(222, 140, 100, 0.22)';
    dCtx.fillRect(x, y, w, h);
    bCtx.fillStyle = dark ? 'rgba(35, 35, 35, 0.42)' : 'rgba(215, 215, 215, 0.30)';
    bCtx.fillRect(x, y, w, h);
  }
  const map = new THREE.CanvasTexture(diffC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}
function createLateriteGrainMaps() {
  const S = 256;
  const diffC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  diffC.width = bumpC.width = S;
  diffC.height = bumpC.height = S;
  const dCtx = ctx2d(diffC);
  const bCtx = ctx2d(bumpC);
  dCtx.fillStyle = '#7d3f2b';
  dCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#b4b4b4';
  bCtx.fillRect(0, 0, S, S);
  for (let i = 0; i < 1900; i++) {
    const x = hash2(i, 2.1) * S;
    const y = hash2(i, 6.7) * S;
    const r = 1.2 + hash2(i, 4.8) * 4.4;
    const cavity = i % 2 === 0;
    dCtx.fillStyle = cavity ? 'rgba(34, 15, 10, 0.62)' : 'rgba(158, 84, 52, 0.36)';
    dCtx.beginPath(); dCtx.arc(x, y, r, 0, Math.PI * 2); dCtx.fill();
    bCtx.fillStyle = cavity ? 'rgba(18, 18, 18, 0.78)' : 'rgba(235, 235, 235, 0.35)';
    bCtx.beginPath(); bCtx.arc(x, y, r, 0, Math.PI * 2); bCtx.fill();
  }
  const map = new THREE.CanvasTexture(diffC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}
function createSmoothBurnishedGoldMaps() {
  const S = 512;
  const diffC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  diffC.width = roughC.width = S;
  diffC.height = roughC.height = S;
  const dCtx = ctx2d(diffC);
  const rCtx = ctx2d(roughC);
  dCtx.fillStyle = '#f6c854';
  dCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#363636';
  rCtx.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    const x = hash2(i, 3.1) * S;
    const y = hash2(i, 8.7) * S;
    const rad = 14 + hash2(i, 5.2) * 32;
    const warm = hash2(i, 9.4) > 0.5;
    dCtx.fillStyle = warm ? 'rgba(255, 224, 128, 0.05)' : 'rgba(232, 174, 54, 0.05)';
    dCtx.beginPath(); dCtx.arc(x, y, rad, 0, Math.PI * 2); dCtx.fill();
    const rv = warm ? 48 : 62;
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.08)`;
    rCtx.beginPath(); dCtx.arc(x, y, rad, 0, Math.PI * 2); rCtx.fill();
  }
  const map = new THREE.CanvasTexture(diffC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, roughnessMap };
}
function createSaffronBrocadeMaps() {
  const S = 512;
  const diffC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  diffC.width = bumpC.width = S;
  diffC.height = bumpC.height = S;
  const dCtx = ctx2d(diffC);
  const bCtx = ctx2d(bumpC);
  dCtx.fillStyle = '#eb8414';
  dCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 2) {
    const pleat = Math.sin((y / S) * Math.PI * 22);
    dCtx.fillStyle = pleat > 0
      ? `rgba(255, 198, 76, ${(pleat * 0.16).toFixed(3)})`
      : `rgba(168, 62, 6, ${(-pleat * 0.18).toFixed(3)})`;
    dCtx.fillRect(0, y, S, 2);
    const bv = (128 + pleat * 48) | 0;
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, S, 2);
  }
  const map = new THREE.CanvasTexture(diffC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 3);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 3);
  return { map, bumpMap };
}
function createCrimsonGoldPillarMaps() {
  const S = 512;
  const diffC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  diffC.width = roughC.width = S;
  diffC.height = roughC.height = S;
  const dCtx = ctx2d(diffC);
  const rCtx = ctx2d(roughC);
  dCtx.fillStyle = '#782219';
  dCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#a8a8a8';
  rCtx.fillRect(0, 0, S, S);
  for (let i = 0; i < 1400; i++) {
    const x = hash2(i, 2.7) * S;
    const y = hash2(i, 6.1) * S;
    const rad = 4 + hash2(i, 9.3) * 18;
    dCtx.fillStyle = i % 2 === 0 ? 'rgba(148, 58, 38, 0.08)' : 'rgba(56, 16, 10, 0.09)';
    dCtx.beginPath(); dCtx.arc(x, y, rad, 0, Math.PI * 2); dCtx.fill();
  }
  const stepX = 64, stepY = 85.333;
  for (let row = -1; row <= 7; row++) {
    for (let col = -1; col <= 9; col++) {
      const cx = col * stepX + (row % 2 === 0 ? 0 : stepX * 0.5);
      const cy = row * stepY;
      for (const [ctx, colStr, lw] of [[dCtx, 'rgba(234, 186, 96, 0.78)', 1.8], [rCtx, '#484848', 2.0]]) {
        ctx.strokeStyle = colStr;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(cx, cy - stepY * 0.48);
        ctx.bezierCurveTo(cx + stepX * 0.38, cy - stepY * 0.18, cx + stepX * 0.44, cy + stepY * 0.18, cx, cy + stepY * 0.48);
        ctx.bezierCurveTo(cx - stepX * 0.44, cy + stepY * 0.18, cx - stepX * 0.38, cy - stepY * 0.18, cx, cy - stepY * 0.48);
        ctx.stroke();
      }
      dCtx.fillStyle = 'rgba(242, 198, 108, 0.82)';
      dCtx.strokeStyle = '#5a160f';
      dCtx.lineWidth = 1.1;
      dCtx.beginPath();
      dCtx.moveTo(cx, cy - 20);
      dCtx.quadraticCurveTo(cx + 13, cy - 4, cx + 9, cy + 10);
      dCtx.quadraticCurveTo(cx, cy + 18, cx, cy + 18);
      dCtx.quadraticCurveTo(cx, cy + 18, cx - 9, cy + 10);
      dCtx.quadraticCurveTo(cx - 13, cy - 4, cx, cy - 20);
      dCtx.fill();
      dCtx.stroke();
      dCtx.fillStyle = '#9c2c1e';
      dCtx.beginPath();
      dCtx.moveTo(cx, cy - 10);
      dCtx.quadraticCurveTo(cx + 5, cy, cx, cy + 9);
      dCtx.quadraticCurveTo(cx - 5, cy, cx, cy - 10);
      dCtx.fill();
      dCtx.fillStyle = 'rgba(246, 212, 132, 0.88)';
      dCtx.fillRect(cx - 6, cy + 12, 12, 2.5);
    }
  }
  const map = new THREE.CanvasTexture(diffC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.5, 5.5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2.5, 5.5);
  return { map, roughnessMap };
}
function create84000VotiveNichesMaps() {
  const S = 1024;
  const diffC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const emisC = document.createElement('canvas');
  diffC.width = bumpC.width = emisC.width = S;
  diffC.height = bumpC.height = emisC.height = S;
  const dCtx = ctx2d(diffC);
  const bCtx = ctx2d(bumpC);
  const eCtx = ctx2d(emisC);
  dCtx.fillStyle = '#dfd3be';
  dCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#dcdcdc';
  bCtx.fillRect(0, 0, S, S);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, S, S);
  const cols = 24, rows = 20;
  const cw = S / cols, ch = S / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw + cw * 0.5;
      const y = r * ch + ch * 0.5;
      const nw = cw * 0.68, nh = ch * 0.74;
      const drawArch = (ctx: any, fill: any) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(x - nw * 0.5, y + nh * 0.46);
        ctx.lineTo(x - nw * 0.5, y - nh * 0.08);
        ctx.quadraticCurveTo(x - nw * 0.45, y - nh * 0.44, x, y - nh * 0.50);
        ctx.quadraticCurveTo(x + nw * 0.45, y - nh * 0.44, x + nw * 0.5, y - nh * 0.08);
        ctx.lineTo(x + nw * 0.5, y + nh * 0.46);
        ctx.closePath();
        ctx.fill();
      };
      drawArch(dCtx, '#5c1812');
      drawArch(bCtx, '#161616');
      dCtx.fillStyle = '#f2c456';
      bCtx.fillStyle = '#a8a8a8';
      eCtx.fillStyle = '#4d330c';
      for (const ctx of [dCtx, bCtx, eCtx]) {
        ctx.fillRect(x - nw * 0.30, y + nh * 0.24, nw * 0.60, nh * 0.14);
        ctx.beginPath();
        ctx.moveTo(x - nw * 0.24, y + nh * 0.26);
        ctx.lineTo(x, y - nh * 0.10);
        ctx.lineTo(x + nw * 0.24, y + nh * 0.26);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y - nh * 0.17, nw * 0.11, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const setup = (c: any, srgb: any) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 3);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return {
    map: setup(diffC, true),
    bumpMap: setup(bumpC, false),
    emissiveMap: setup(emisC, true)
  };
}
function createRealWaterfrontSignMaps() {
  const W = 2048, H = 512;
  const diffC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  diffC.width = bumpC.width = W;
  diffC.height = bumpC.height = H;
  const dCtx = ctx2d(diffC);
  const bCtx = ctx2d(bumpC);
  dCtx.fillStyle = '#6e1410';
  dCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#343434';
  bCtx.fillRect(0, 0, W, H);
  for (const [pad, lw] of [[24, 16], [52, 6]]) {
    dCtx.strokeStyle = '#f5ca64';
    dCtx.lineWidth = lw;
    dCtx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
    bCtx.strokeStyle = '#f0f0f0';
    bCtx.lineWidth = lw + 4;
    bCtx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
  }
  for (const [cx, cy] of [[52, 52], [W - 52, 52], [52, H - 52], [W - 52, H - 52]]) {
    dCtx.fillStyle = '#ffd978';
    dCtx.beginPath(); dCtx.arc(cx, cy, 26, 0, Math.PI * 2); dCtx.fill();
    bCtx.fillStyle = '#ffffff';
    bCtx.beginPath(); bCtx.arc(cx, cy, 28, 0, Math.PI * 2); bCtx.fill();
  }
  const drawRaisedGoldText = (txt: any, y: any, fontStr: any, col = '#ffe088') => {
    dCtx.font = bCtx.font = fontStr;
    dCtx.textAlign = bCtx.textAlign = 'center';
    dCtx.textBaseline = bCtx.textBaseline = 'middle';
    dCtx.fillStyle = 'rgba(18, 4, 2, 0.85)';
    dCtx.fillText(txt, W * 0.5 + 4, y + 5);
    dCtx.fillStyle = col;
    dCtx.fillText(txt, W * 0.5, y);
    bCtx.strokeStyle = '#b0b0b0';
    bCtx.lineWidth = 8;
    bCtx.strokeText(txt, W * 0.5, y);
    bCtx.fillStyle = '#ffffff';
    bCtx.fillText(txt, W * 0.5, y);
  };
  drawRaisedGoldText('วัดพนัญเชิงวรวิหาร', H * 0.43, '700 148px "Noto Serif Thai", "Thonburi", serif', '#ffe394');
  drawRaisedGoldText('พระอารามหลวง จังหวัดพระนครศรีอยุธยา (WAT PHANAN CHOENG WORAWIHAN)', H * 0.79, '600 44px "Sarabun", sans-serif', '#f3ce7a');
  const map = new THREE.CanvasTexture(diffC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.anisotropy = 8;
  return { map, bumpMap };
}
function createMarbleChronicleSteleMaps() {
  const W = 1024, H = 1536;
  const diffC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  diffC.width = bumpC.width = roughC.width = W;
  diffC.height = bumpC.height = roughC.height = H;
  const dCtx = ctx2d(diffC);
  const bCtx = ctx2d(bumpC);
  const rCtx = ctx2d(roughC);
  dCtx.fillStyle = '#e8e4dc';
  dCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#dedede';
  bCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#484848';
  rCtx.fillRect(0, 0, W, H);
  dCtx.strokeStyle = 'rgba(130, 134, 140, 0.16)';
  for (let v = 0; v < 26; v++) {
    dCtx.lineWidth = 2 + hash2(v, 3.3) * 8;
    dCtx.beginPath();
    let vx = hash2(v, 1.1) * W;
    let vy = 0;
    dCtx.moveTo(vx, vy);
    for (let s = 1; s <= 8; s++) {
      vx += (hash2(v, s * 2.7) - 0.42) * 140;
      vy = (s / 8) * H;
      dCtx.lineTo(vx, vy);
    }
    dCtx.stroke();
  }
  const grooveRect = (x: any, y: any, w: any, h: any, lw: any) => {
    dCtx.strokeStyle = '#9e782a';
    dCtx.lineWidth = lw;
    dCtx.strokeRect(x, y, w, h);
    bCtx.strokeStyle = '#121212';
    bCtx.lineWidth = lw + 6;
    bCtx.strokeRect(x, y, w, h);
    rCtx.strokeStyle = '#dcdcdc';
    rCtx.lineWidth = lw + 4;
    rCtx.strokeRect(x, y, w, h);
  };
  grooveRect(48, 52, W - 96, H - 104, 8);
  grooveRect(68, 72, W - 136, H - 144, 3);
  const cx = W * 0.5;
  const chisel = (text: any, y: any, fontStr: any, col = '#6b4d12') => {
    dCtx.font = bCtx.font = rCtx.font = fontStr;
    dCtx.textAlign = bCtx.textAlign = 'center';
    dCtx.textBaseline = bCtx.textBaseline = 'middle';
    bCtx.strokeStyle = '#606060';
    bCtx.lineWidth = 12;
    bCtx.strokeText(text, cx, y);
    bCtx.fillStyle = '#0a0a0a';
    bCtx.fillText(text, cx, y);
    dCtx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    dCtx.fillText(text, cx + 2, y + 2);
    dCtx.fillStyle = col;
    dCtx.fillText(text, cx, y);
    rCtx.fillStyle = '#dcdcdc';
    rCtx.fillText(text, cx, y);
  };
  chisel('วัดพนัญเชิงวรวิหาร', 175, '700 66px "Noto Serif Thai", serif', '#7a5410');
  chisel('พระอารามหลวงชั้นโท ชนิดวรวิหาร', 252, '600 36px "Noto Serif Thai", serif', '#5a4318');
  dCtx.fillStyle = '#9e782a';
  dCtx.fillRect(140, 315, W - 280, 4);
  bCtx.fillStyle = '#141414';
  bCtx.fillRect(138, 312, W - 276, 10);
  chisel('พระราชพงศาวดารกรุงเก่า ฉบับหลวงประเสริฐอักษรนิติ์:', 392, '600 31px "Sarabun", sans-serif', '#332c22');
  chisel('“จุลศักราช ๖๘๖ ชวดศก (พ.ศ. ๑๘๖๗)', 458, '700 38px "Noto Serif Thai", serif', '#7a1f16');
  chisel('แรกสถาปนาพระพุทธเจ้าพแนงเชิง”', 524, '700 40px "Noto Serif Thai", serif', '#7a1f16');
  chisel('(ก่อนสถาปนากรุงศรีอยุธยา ๒๖ ปี)', 590, '500 31px "Sarabun", sans-serif', '#463d30');
  chisel('ราว พ.ศ. ๒๓๙๔–๒๓๙๗ พระบาทสมเด็จพระจอมเกล้าเจ้าอยู่หัว (รัชกาลที่ ๔)', 695, '500 30px "Sarabun", sans-serif', '#2d271f');
  chisel('โปรดเกล้าฯ บูรณะทั้งพระองค์ และพระราชทานนามว่า', 755, '500 30px "Sarabun", sans-serif', '#2d271f');
  chisel('“พระพุทธไตรรัตนนายก”', 832, '700 50px "Noto Serif Thai", serif', '#7a5410');
  chisel('ชาวไทยและชาวจีนเคารพในนาม “หลวงพ่อโต, ซำปอกง”', 912, '600 31px "Sarabun", sans-serif', '#3b3226');
  chisel('ปางมารวิชัย ศิลปะอู่ทองตอนปลาย หน้าตัก ๑๔.๒๐ ม. สูง ๑๙.๒๐ ม.', 976, '500 30px "Sarabun", sans-serif', '#3b3226');
  dCtx.fillStyle = '#9e782a';
  dCtx.fillRect(180, 1052, W - 360, 4);
  bCtx.fillStyle = '#141414';
  bCtx.fillRect(178, 1049, W - 356, 10);
  chisel('แผ่นป้ายอธิบายประวัติสมัยใหม่ (ไม่ใช่ศิลาจารึกโบราณ)', 1135, '500 28px "Sarabun", sans-serif', '#463d30');
  chisel('ประกอบด้วย พระวิหารหลวง, พระอุโบสถ, พระวิหารเขียน', 1200, '500 29px "Sarabun", sans-serif', '#3b3226');
  chisel('และ ศาลเจ้าแม่สร้อยดอกหมาก ณ น้ำสบแม่น้ำเจ้าพระยา–ป่าสัก', 1262, '500 29px "Sarabun", sans-serif', '#3b3226');
  chisel('WAT PHANAN CHOENG WORAWIHAN, CONSECRATED 1324 CE', 1375, '700 25px "Sarabun", sans-serif', '#7a5410');
  chisel('MODERN INTERPRETIVE PLAQUE, WAT PHANAN CHOENG', 1425, '600 22px "Sarabun", sans-serif', '#5c4e38');
  const setup = (c: any, srgb: any) => {
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return {
    map: setup(diffC, true),
    bumpMap: setup(bumpC, false),
    roughnessMap: setup(roughC, false)
  };
}
function createTempleNameboardMaps(topTxt: any, subTxt: any, bgHex = '#75140e') {
  const W = 1024, H = 384;
  const diffC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  diffC.width = bumpC.width = W;
  diffC.height = bumpC.height = H;
  const dCtx = ctx2d(diffC);
  const bCtx = ctx2d(bumpC);
  dCtx.fillStyle = bgHex;
  dCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(0, 0, W, H);
  for (const [p, lw] of [[18, 14], [38, 5]]) {
    dCtx.strokeStyle = '#f5c85c';
    dCtx.lineWidth = lw;
    dCtx.strokeRect(p, p, W - p * 2, H - p * 2);
    bCtx.strokeStyle = '#ededed';
    bCtx.lineWidth = lw + 4;
    dCtx.strokeRect(p, p, W - p * 2, H - p * 2);
  }
  for (const [txt, y, fnt] of [[topTxt, H * 0.43, '700 108px "Noto Serif SC", "Noto Serif Thai", serif'], [subTxt, H * 0.79, '600 42px "Noto Serif Thai", "Sarabun", serif']]) {
    dCtx.font = bCtx.font = fnt;
    dCtx.textAlign = bCtx.textAlign = 'center';
    dCtx.textBaseline = bCtx.textBaseline = 'middle';
    dCtx.fillStyle = 'rgba(15,3,2,0.8)';
    dCtx.fillText(txt, W * 0.5 + 3, y + 4);
    dCtx.fillStyle = '#ffe082';
    dCtx.fillText(txt, W * 0.5, y);
    bCtx.fillStyle = '#ffffff';
    bCtx.fillText(txt, W * 0.5, y);
  }
  const map = new THREE.CanvasTexture(diffC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.anisotropy = 8;
  return { map, bumpMap };
}
function createCarvedKanKhotDoorMaps() {
  const W = 512, H = 1024;
  const diffC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  diffC.width = bumpC.width = W;
  diffC.height = bumpC.height = H;
  const dCtx = ctx2d(diffC);
  const bCtx = ctx2d(bumpC);
  dCtx.fillStyle = '#5c140f';
  dCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#282828';
  bCtx.fillRect(0, 0, W, H);
  for (const [pad, lw] of [[22, 12], [44, 5]]) {
    dCtx.strokeStyle = '#f0bf52';
    dCtx.lineWidth = lw;
    dCtx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
    bCtx.strokeStyle = '#d8d8d8';
    bCtx.lineWidth = lw + 4;
    bCtx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
  }
  dCtx.strokeStyle = '#eab649';
  bCtx.strokeStyle = '#e6e6e6';
  for (let tier = 0; tier < 7; tier++) {
    const cy = 140 + tier * 122;
    for (const sgn of [-1, 1]) {
      for (const ctx of [dCtx, bCtx]) {
        ctx.lineWidth = ctx === bCtx ? 11 : 7;
        ctx.beginPath();
        ctx.moveTo(W * 0.5, cy + 48);
        ctx.bezierCurveTo(W * 0.5 + sgn * 145, cy + 40, W * 0.5 + sgn * 175, cy - 42, W * 0.5 + sgn * 72, cy - 48);
        ctx.bezierCurveTo(W * 0.5 + sgn * 18, cy - 48, W * 0.5 + sgn * 28, cy + 8, W * 0.5 + sgn * 76, cy + 4);
        ctx.stroke();
      }
      dCtx.fillStyle = '#ffd978';
      dCtx.beginPath(); dCtx.arc(W * 0.5 + sgn * 76, cy - 4, 16, 0, Math.PI * 2); dCtx.fill();
      bCtx.fillStyle = '#ffffff';
      bCtx.beginPath(); bCtx.arc(W * 0.5 + sgn * 76, cy - 4, 18, 0, Math.PI * 2); bCtx.fill();
    }
  }
  const my = H * 0.50;
  for (const [ctx, fill, stroke] of [[dCtx, '#781912', '#ffd670'], [bCtx, '#525252', '#f4f4f4']]) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(W * 0.5, my - 155);
    ctx.quadraticCurveTo(W * 0.84, my - 40, W * 0.5, my + 155);
    ctx.quadraticCurveTo(W * 0.16, my - 40, W * 0.5, my - 155);
    ctx.fill();
    ctx.stroke();
  }
  for (const [ctx, col] of [[dCtx, '#ffda75'], [bCtx, '#ffffff']]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(W * 0.5, my - 118);
    ctx.lineTo(W * 0.5 + 28, my - 58);
    ctx.lineTo(W * 0.5 - 28, my - 58);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath(); ctx.arc(W * 0.5, my - 42, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(W * 0.5 - 42, my - 14, 84, 72);
    ctx.fillRect(W * 0.5 - 28, my + 58, 56, 56);
  }
  const map = new THREE.CanvasTexture(diffC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.anisotropy = 8;
  return { map, bumpMap };
}
function createWoodMaps(baseHex = '#664127') {
  const S = 512;
  const diffC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  diffC.width = bumpC.width = S;
  diffC.height = bumpC.height = S;
  const dCtx = ctx2d(diffC);
  const bCtx = ctx2d(bumpC);
  dCtx.fillStyle = baseHex;
  dCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 2) {
    const n = fbm(y * 0.07, 2.1, 4);
    dCtx.fillStyle = n > 0.5 ? 'rgba(255,220,180,0.07)' : 'rgba(20,10,5,0.15)';
    dCtx.fillRect(0, y, S, 2);
    const bv = (110 + n * 55) | 0;
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, S, 2);
  }
  const map = new THREE.CanvasTexture(diffC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}
function createSailClothMap(tint = '#c95c38') {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = ctx2d(c);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(65, 32, 18, 0.12)' : 'rgba(255, 235, 210, 0.07)';
    ctx.fillRect(0, y, S, 1.5);
  }
  for (let x = 0; x < S; x += 28) {
    ctx.strokeStyle = 'rgba(72, 38, 20, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const brickGrain = createSingleBrickGrainMaps();
const lateriteGrain = createLateriteGrainMaps();
const smoothGoldMaps = createSmoothBurnishedGoldMaps();
const saffronBrocadeMaps = createSaffronBrocadeMaps();
const crimsonPillarMaps = createCrimsonGoldPillarMaps();
const votiveWallMaps = create84000VotiveNichesMaps();
const waterfrontSignMaps = createRealWaterfrontSignMaps();
const marbleSteleMaps = createMarbleChronicleSteleMaps();
const samPoBoardMaps = createTempleNameboardMaps('公 佛 寶 三', 'พระวิหารพระพุทธไตรรัตนนายก (หลวงพ่อโต)');
const soiDokMakBoardMaps = createTempleNameboardMaps('ศาลเจ้าแม่สร้อยดอกหมาก', '水尾聖娘 珠生娘娘 (จูแซเนีย)');
const carvedDoorMaps = createCarvedKanKhotDoorMaps();
const teakMaps = createWoodMaps('#684328');
const darkCedarMaps = createWoodMaps('#3e2717');
const junkCrimsonSailMap = createSailClothMap('#c65634');
const junkOchreSailMap = createSailClothMap('#d89c52');
const mortarMat = new THREE.MeshStandardMaterial({ color: 0x78695a, roughness: 0.96 });
const singleBrickMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  map: brickGrain.map,
  bumpMap: brickGrain.bumpMap,
  bumpScale: 0.018,
  roughness: 0.88
});
const singleLateriteMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  map: lateriteGrain.map,
  bumpMap: lateriteGrain.bumpMap,
  bumpScale: 0.032,
  roughness: 0.95
});
const luangPhoGoldSkinMat = new THREE.MeshStandardMaterial({
  color: 0xffd65e,
  map: smoothGoldMaps.map,
  roughnessMap: smoothGoldMaps.roughnessMap,
  roughness: 0.26,
  metalness: 0.62,
  emissive: new THREE.Color(0x3a2404),
  emissiveIntensity: 0.16
});
const hairCurlGoldMat = new THREE.MeshStandardMaterial({
  color: 0xb8821e,
  roughness: 0.38,
  metalness: 0.65,
  emissive: new THREE.Color(0x241503),
  emissiveIntensity: 0.10
});
const saffronRobeMat = new THREE.MeshStandardMaterial({
  color: 0xf5921b,
  map: saffronBrocadeMaps.map,
  bumpMap: saffronBrocadeMaps.bumpMap,
  bumpScale: 0.018,
  roughness: 0.46,
  metalness: 0.16,
  emissive: new THREE.Color(0x361802),
  emissiveIntensity: 0.14
});
const whiteLimeStuccoMat = new THREE.MeshStandardMaterial({
  color: 0xf4eee2,
  bumpMap: brickGrain.bumpMap,
  bumpScale: 0.004,
  roughness: 0.78
});
const crimsonGoldPillarMat = new THREE.MeshStandardMaterial({
  map: crimsonPillarMaps.map,
  roughnessMap: crimsonPillarMaps.roughnessMap,
  roughness: 0.48,
  metalness: 0.25
});
const votive84000Mat = new THREE.MeshStandardMaterial({
  map: votiveWallMaps.map,
  bumpMap: votiveWallMaps.bumpMap,
  bumpScale: 0.036,
  emissive: new THREE.Color(0xffb84d),
  emissiveMap: votiveWallMaps.emissiveMap,
  emissiveIntensity: 0.52,
  roughness: 0.65,
  metalness: 0.22
});
const waterfrontSignMat = new THREE.MeshStandardMaterial({
  map: waterfrontSignMaps.map,
  bumpMap: waterfrontSignMaps.bumpMap,
  bumpScale: 0.025,
  roughness: 0.36,
  metalness: 0.45
});
const marbleSteleFrontMat = new THREE.MeshStandardMaterial({
  map: marbleSteleMaps.map,
  bumpMap: marbleSteleMaps.bumpMap,
  bumpScale: 0.024,
  roughnessMap: marbleSteleMaps.roughnessMap,
  roughness: 0.46,
  metalness: 0.06
});
const marbleSideMat = new THREE.MeshStandardMaterial({
  color: 0xdedad0,
  roughness: 0.44,
  metalness: 0.05
});
const samPoBoardMat = new THREE.MeshStandardMaterial({
  map: samPoBoardMaps.map,
  bumpMap: samPoBoardMaps.bumpMap,
  bumpScale: 0.022,
  roughness: 0.35,
  metalness: 0.48
});
const soiDokMakBoardMat = new THREE.MeshStandardMaterial({
  map: soiDokMakBoardMaps.map,
  bumpMap: soiDokMakBoardMaps.bumpMap,
  bumpScale: 0.022,
  roughness: 0.35,
  metalness: 0.48
});
const carvedKanKhotDoorMat = new THREE.MeshStandardMaterial({
  map: carvedDoorMaps.map,
  bumpMap: carvedDoorMaps.bumpMap,
  bumpScale: 0.038,
  roughness: 0.36,
  metalness: 0.46
});
const nakPinkGoldMat = new THREE.MeshStandardMaterial({
  color: 0xe49578,
  roughness: 0.26,
  metalness: 0.88
});
const stoneDressedMat = new THREE.MeshStandardMaterial({
  color: 0x8e8a80,
  bumpMap: lateriteGrain.bumpMap,
  bumpScale: 0.008,
  roughness: 0.68
});
const teakPlankMat = new THREE.MeshStandardMaterial({
  map: teakMaps.map,
  bumpMap: teakMaps.bumpMap,
  bumpScale: 0.016,
  roughness: 0.78
});
const darkTimberMat = new THREE.MeshStandardMaterial({
  map: darkCedarMaps.map,
  bumpMap: darkCedarMaps.bumpMap,
  bumpScale: 0.016,
  roughness: 0.82
});
const crimsonLacquerMat = new THREE.MeshStandardMaterial({
  color: 0x9c2219,
  roughness: 0.40,
  metalness: 0.14
});
const roofTerracottaTileMat = new THREE.MeshStandardMaterial({
  color: 0xb54b28,
  roughness: 0.58,
  metalness: 0.08
});
const roofImperialGreenMat = new THREE.MeshStandardMaterial({
  color: 0x1f6848,
  roughness: 0.34,
  metalness: 0.18
});
const roofImperialGoldMat = new THREE.MeshStandardMaterial({
  color: 0xd99b2e,
  roughness: 0.36,
  metalness: 0.32
});
const bronzeDarkMat = new THREE.MeshStandardMaterial({
  color: 0x70542c,
  roughness: 0.34,
  metalness: 0.84
});
const ironForgedMat = new THREE.MeshStandardMaterial({
  color: 0x242322,
  bumpMap: lateriteGrain.bumpMap,
  bumpScale: 0.014,
  roughness: 0.52,
  metalness: 0.80
});
const hempRopeMat = new THREE.MeshStandardMaterial({
  color: 0xbda175,
  roughness: 0.92
});

function createInterlockingMasonryRing(opts: any): any {
  const { width, depth, courses, brickLen = 0.34, brickH = 0.080, brickThick = 0.17, joint = 0.012, isLaterite = false } = opts;
  const grp = new THREE.Group();
  const totalH = courses * (brickH + joint);
  const mortarCore = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.028, totalH - 0.01, depth - 0.028),
    mortarMat
  );
  mortarCore.position.y = totalH * 0.5;
  mortarCore.receiveShadow = true;
  grp.add(mortarCore);
  const perim = 2 * (width + depth);
  const maxBricks = Math.ceil((perim / (brickLen * 0.68)) * courses) + courses * 8;
  const inst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    isLaterite ? singleLateriteMat : singleBrickMat,
    maxBricks
  );
  inst.castShadow = true;
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  let idx = 0;
  const addUnit = (cx: any, cy: any, cz: any, sx: any, sy: any, sz: any, seed: any) => {
    if (idx >= maxBricks) return;
    dummy.position.set(cx, cy, cz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    inst.setMatrixAt(idx, dummy.matrix);
    const v = 0.85 + hash2(seed, 5.5) * 0.26;
    tmpColor.setRGB(v, v * 0.90, v * 0.86);
    inst.setColorAt(idx, tmpColor);
    idx++;
  };
  const halfW = width * 0.5, halfD = depth * 0.5;
  for (let c = 0; c < courses; c++) {
    const y = c * (brickH + joint) + brickH * 0.5;
    const even = c % 2 === 0;
    const nsSpan = even ? width : width - 2 * (brickThick + joint);
    const ewSpan = even ? depth - 2 * (brickThick + joint) : depth;
    const nsCount = Math.max(2, Math.round(nsSpan / (brickLen + joint)));
    const nsUnit = nsSpan / nsCount;
    for (const zSgn of [-1, 1]) {
      const cz = zSgn * (halfD - brickThick * 0.5);
      for (let i = 0; i < nsCount; i++) {
        addUnit(-nsSpan * 0.5 + (i + 0.5) * nsUnit, y, cz, nsUnit - joint, brickH, brickThick, idx + c);
      }
    }
    const ewCount = Math.max(2, Math.round(ewSpan / (brickLen + joint)));
    const ewUnit = ewSpan / ewCount;
    for (const xSgn of [-1, 1]) {
      const cx = xSgn * (halfW - brickThick * 0.5);
      for (let i = 0; i < ewCount; i++) {
        addUnit(cx, y, -ewSpan * 0.5 + (i + 0.5) * ewUnit, brickThick, brickH, ewUnit - joint, idx * 1.7 + c);
      }
    }
  }
  inst.count = idx;
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  grp.add(inst);
  grp.userData.totalHeight = totalH;
  return grp;
}
function createBoatHullCurvedPlinth(widthX: any, lengthZ: any, heightY: any, sagAmount = 0.28, mat = whiteLimeStuccoMat) {
  const geo = new THREE.BoxGeometry(widthX, heightY, lengthZ, 24, 6, 20);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const uX = x / (widthX * 0.5);
    const uZ = z / (lengthZ * 0.5);
    const curveLift = (uX * uX * 0.75 + uZ * uZ * 0.25) * sagAmount;
    const vY = y / (heightY * 0.5);
    const waistPinch = (1.0 - Math.abs(vY)) * 0.16;
    pos.setX(i, x - Math.sign(x) * waistPinch);
    pos.setZ(i, z - Math.sign(z) * waistPinch);
    if (y > -heightY * 0.45) {
      pos.setY(i, y + curveLift);
    }
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function createRopeOrBeam(pA: any, pB: any, r = 0.06, mat = darkTimberMat) {
  const d = pB.clone().sub(pA);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), mat);
  m.position.copy(pA).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
function buildPhotoAccurateLuangPhoTho() {
  const colossus = new THREE.Group();
  colossus.position.set(27.6, 3.05, 4.0);
  colossus.rotation.y = -Math.PI / 2;
  const throneH = 3.20;
  const chukchi1 = createBoatHullCurvedPlinth(15.8, 10.4, 1.35, 0.20, crimsonLacquerMat);
  chukchi1.position.y = 0.675;
  const chukchi2 = createBoatHullCurvedPlinth(15.1, 9.8, 0.95, 0.18, luangPhoGoldSkinMat);
  chukchi2.position.y = 1.80;
  const chukchi3 = createBoatHullCurvedPlinth(14.6, 9.2, 0.95, 0.16, luangPhoGoldSkinMat);
  chukchi3.position.y = 2.725;
  colossus.add(chukchi1, chukchi2, chukchi3);
  const petalGeo = new THREE.ConeGeometry(0.28, 0.66, 6);
  petalGeo.scale(1.15, 1.0, 0.42);
  const petalInst = new THREE.InstancedMesh(petalGeo, luangPhoGoldSkinMat, 120);
  const pDummy = new THREE.Object3D();
  let pIdx = 0;
  for (let ix = -14; ix <= 14; ix++) {
    const px = ix * 0.49;
    const lift = Math.pow(px / 7.3, 2) * 0.15;
    pDummy.position.set(px, 2.92 + lift, 4.65);
    pDummy.rotation.set(0.16, 0, 0);
    pDummy.updateMatrix();
    petalInst.setMatrixAt(pIdx++, pDummy.matrix);
    pDummy.position.set(px, 2.18 + lift, 4.72);
    pDummy.rotation.set(Math.PI - 0.16, 0, 0);
    pDummy.updateMatrix();
    petalInst.setMatrixAt(pIdx++, pDummy.matrix);
  }
  for (const sgn of [-1, 1]) {
    for (let iz = -8; iz <= 8; iz++) {
      pDummy.position.set(sgn * 7.32, 2.92, iz * 0.52);
      pDummy.rotation.set(0, 0, -sgn * 0.16);
      pDummy.updateMatrix();
      petalInst.setMatrixAt(pIdx++, pDummy.matrix);
    }
  }
  petalInst.count = pIdx;
  petalInst.computeBoundingSphere();
  colossus.add(petalInst);
  for (let vx = -4.8; vx <= 4.8; vx += 1.6) {
    if (Math.abs(vx) < 0.5) continue;
    const vPed = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.28, 10), crimsonLacquerMat);
    vPed.position.set(vx, 1.48, 5.05);
    const vBody = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.82, 12), luangPhoGoldSkinMat);
    vBody.position.set(vx, 2.02, 5.05);
    const vHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), luangPhoGoldSkinMat);
    vHead.position.set(vx, 2.52, 5.05);
    colossus.add(vPed, vBody, vHead);
  }
  const seatY = throneH;
  const sculptureGrp = new THREE.Group();
  const lapCushion = new THREE.Mesh(new THREE.CylinderGeometry(6.85, 7.10, 1.35, 36), luangPhoGoldSkinMat);
  lapCushion.scale.set(1.0, 1.0, 0.44);
  lapCushion.position.set(0, seatY + 0.68, 1.15);
  lapCushion.castShadow = true;
  sculptureGrp.add(lapCushion);
  for (const sgn of [-1, 1]) {
    const kneeDome = new THREE.Mesh(new THREE.SphereGeometry(1.32, 24, 18), luangPhoGoldSkinMat);
    kneeDome.scale.set(1.22, 0.78, 1.12);
    kneeDome.position.set(sgn * 5.85, seatY + 0.88, 1.85);
    kneeDome.castShadow = true;
    sculptureGrp.add(kneeDome);
  }
  const leftShin = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(6.15, seatY + 0.82, 1.95),
      new THREE.Vector3(3.4,  seatY + 0.72, 2.68),
      new THREE.Vector3(-0.4, seatY + 0.68, 2.58)
    ]), 24, 0.84, 16, false),
    luangPhoGoldSkinMat
  );
  leftShin.scale.set(1.0, 0.76, 1.0);
  const rightShin = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-6.15, seatY + 0.86, 1.95),
      new THREE.Vector3(-3.3,  seatY + 0.98, 2.82),
      new THREE.Vector3(0.65,  seatY + 1.14, 2.68)
    ]), 24, 0.84, 16, false),
    luangPhoGoldSkinMat
  );
  rightShin.scale.set(1.0, 0.76, 1.0);
  sculptureGrp.add(leftShin, rightShin);
  const rFoot = new THREE.Mesh(new THREE.SphereGeometry(0.66, 18, 14), luangPhoGoldSkinMat);
  rFoot.scale.set(1.08, 0.30, 0.56);
  rFoot.position.set(1.32, seatY + 1.18, 2.62);
  rFoot.rotation.set(0, -0.18, 0.12);
  sculptureGrp.add(rFoot);
  for (let t = 0; t < 5; t++) {
    const tLen = 0.28 - t * 0.02;
    const tRad = 0.062 - t * 0.004;
    const toe = new THREE.Mesh(new THREE.CylinderGeometry(tRad * 0.82, tRad, tLen, 10), luangPhoGoldSkinMat);
    toe.rotation.z = -Math.PI / 2 + 0.12;
    toe.position.set(1.98, seatY + 1.24, 2.38 + t * 0.11);
    sculptureGrp.add(toe);
  }
  const evalTorsoDims = (v: any) => {
    if (v < 0.28) {
      const k = v / 0.28;
      return [
        THREE.MathUtils.lerp(3.35, 2.32, Math.sin(k * Math.PI * 0.5)),
        THREE.MathUtils.lerp(2.05, 1.54, Math.sin(k * Math.PI * 0.5))
      ];
    } else if (v < 0.85) {
      const k = (v - 0.28) / 0.57;
      return [
        THREE.MathUtils.lerp(2.32, 3.82, Math.pow(k, 0.76)),
        THREE.MathUtils.lerp(1.54, 1.98, Math.sin(k * Math.PI * 0.65))
      ];
    } else {
      const k = (v - 0.85) / 0.15;
      return [
        THREE.MathUtils.lerp(3.82, 1.08, k * k),
        THREE.MathUtils.lerp(1.98, 1.00, k * k)
      ];
    }
  };
  const buildTorsoShell = (scaleExpand: any, mat: any, isRobeOverlay = false) => {
    const rings = 32, segs = 48;
    const verts = [], uvs = [], indices = [];
    for (let ir = 0; ir <= rings; ir++) {
      const vRaw = ir / rings;
      for (let is = 0; is <= segs; is++) {
        const u = is / segs;
        const ang = u * Math.PI * 2;
        const sinA = Math.sin(ang);
        const cosA = Math.cos(ang);
        const diagHemV = 0.66 + 0.30 * Math.tanh(sinA * 1.65);
        const v = isRobeOverlay ? vRaw * diagHemV : vRaw;
        const y = seatY + 0.92 + v * 7.98;
        const [halfW, halfD] = evalTorsoDims(v);
        let chestBulge = 0;
        if (cosA > 0 && v > 0.40 && v < 0.84) {
          const pv = Math.sin(((v - 0.40) / 0.44) * Math.PI);
          const split = Math.pow(Math.sin(Math.abs(sinA) * Math.PI * 0.85), 1.15);
          chestBulge = pv * split * 0.25 * cosA;
        }
        const pleat = isRobeOverlay ? Math.sin(v * 26.0 - sinA * 5.0) * 0.018 : 0;
        const vx = sinA * (halfW * scaleExpand + pleat);
        const vz = (cosA * halfD + chestBulge) * scaleExpand + cosA * pleat + v * 0.12;
        verts.push(vx, y, vz);
        uvs.push(u * 3, v * 3);
      }
    }
    for (let ir = 0; ir < rings; ir++) {
      for (let is = 0; is < segs; is++) {
        const a = ir * (segs + 1) + is;
        const b = a + (segs + 1);
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };
  sculptureGrp.add(buildTorsoShell(1.0, luangPhoGoldSkinMat, false));
  sculptureGrp.add(buildTorsoShell(1.028, saffronRobeMat, true));
  const hemPts = [];
  for (let is = 0; is <= 48; is++) {
    const ang = (is / 48) * Math.PI * 2;
    const sinA = Math.sin(ang), cosA = Math.cos(ang);
    const v = 0.66 + 0.30 * Math.tanh(sinA * 1.65);
    const [hw, hd] = evalTorsoDims(v);
    const cb = (cosA > 0 && v > 0.40 && v < 0.84)
      ? Math.sin(((v - 0.40) / 0.44) * Math.PI) * Math.pow(Math.sin(Math.abs(sinA) * Math.PI * 0.85), 1.15) * 0.25 * cosA
      : 0;
    hemPts.push(new THREE.Vector3(sinA * hw * 1.032, seatY + 0.92 + v * 7.98, (cosA * hd + cb) * 1.032 + v * 0.12));
  }
  sculptureGrp.add(new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hemPts, true), 56, 0.055, 8, true),
    luangPhoGoldSkinMat
  ));
  const sanghatiCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.82, seatY + 8.85, 0.15),
    new THREE.Vector3(1.94, seatY + 8.05, 1.62),
    new THREE.Vector3(1.70, seatY + 6.35, 2.08),
    new THREE.Vector3(1.54, seatY + 4.35, 1.94)
  ]);
  const sanghatiBand = new THREE.Mesh(new THREE.TubeGeometry(sanghatiCurve, 24, 0.46, 10, false), luangPhoGoldSkinMat);
  sanghatiBand.scale.set(1.25, 1.0, 0.15);
  const sanghatiHem = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.16, 0.14), luangPhoGoldSkinMat);
  sanghatiHem.position.set(1.54, seatY + 4.28, 1.98);
  sculptureGrp.add(sanghatiBand, sanghatiHem);
  for (const offX of [1.4, 2.2]) {
    const streamer = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(offX, seatY + 8.1, 1.65),
        new THREE.Vector3(offX * 1.15, seatY + 4.2, 2.65),
        new THREE.Vector3(offX * 1.35, 1.35, 5.95)
      ]), 24, 0.16, 8, false),
      saffronRobeMat
    );
    streamer.scale.set(1.6, 1.0, 0.18);
    colossus.add(streamer);
  }
  const handsInspectGrp = new THREE.Group();
  const rDeltoid = new THREE.Mesh(new THREE.SphereGeometry(0.98, 20, 16), luangPhoGoldSkinMat);
  rDeltoid.scale.set(0.95, 1.18, 0.92);
  rDeltoid.position.set(-3.45, seatY + 7.75, 0.22);
  handsInspectGrp.add(rDeltoid);
  const rightArmMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.45, seatY + 7.75, 0.22),
      new THREE.Vector3(-4.42, seatY + 5.10, 0.68),
      new THREE.Vector3(-5.38, seatY + 2.82, 1.70),
      new THREE.Vector3(-5.86, seatY + 1.72, 2.40)
    ]), 28, 0.70, 16, false),
    luangPhoGoldSkinMat
  );
  rightArmMesh.castShadow = true;
  handsInspectGrp.add(rightArmMesh);
  const rHandGrp = new THREE.Group();
  rHandGrp.position.set(-5.92, seatY + 1.52, 2.58);
  rHandGrp.rotation.set(0.18, -0.22, -0.08);
  const rWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.44, 0.24, 16), luangPhoGoldSkinMat);
  rWrist.position.set(0, 0.06, -0.02);
  const rPalm = new THREE.Mesh(new THREE.SphereGeometry(0.52, 18, 14), luangPhoGoldSkinMat);
  rPalm.scale.set(0.92, 0.82, 0.28);
  rPalm.position.set(0, -0.24, 0.01);
  const rThumbMount = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), luangPhoGoldSkinMat);
  rThumbMount.scale.set(0.95, 1.15, 0.55);
  rThumbMount.position.set(0.38, -0.18, 0.05);
  rHandGrp.add(rWrist, rPalm, rThumbMount);
  for (const f of [
    { ox:  0.32, len: 0.88, rad: 0.084 },
    { ox:  0.11, len: 0.94, rad: 0.088 },
    { ox: -0.11, len: 0.90, rad: 0.084 },
    { ox: -0.31, len: 0.78, rad: 0.075 }
  ]) {
    const fCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(f.ox, -0.54, 0.02),
      new THREE.Vector3(f.ox, -0.54 - f.len * 0.55, 0.05),
      new THREE.Vector3(f.ox, -0.54 - f.len, 0.12)
    ]);
    const finger = new THREE.Mesh(new THREE.TubeGeometry(fCurve, 12, f.rad, 10, false), luangPhoGoldSkinMat);
    const fTip = new THREE.Mesh(new THREE.SphereGeometry(f.rad * 0.92, 8, 8), luangPhoGoldSkinMat);
    fTip.position.set(f.ox, -0.54 - f.len, 0.12);
    const nail = new THREE.Mesh(new THREE.BoxGeometry(f.rad * 1.12, f.rad * 1.4, 0.016), whiteLimeStuccoMat);
    nail.position.set(f.ox, -0.50 - f.len, 0.12 + f.rad * 0.85);
    nail.rotation.x = -0.18;
    rHandGrp.add(finger, fTip, nail);
  }
  const rThumbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.42, -0.18, 0.06),
    new THREE.Vector3(0.55, -0.48, 0.10),
    new THREE.Vector3(0.51, -0.80, 0.14)
  ]);
  const rThumb = new THREE.Mesh(new THREE.TubeGeometry(rThumbCurve, 10, 0.095, 10, false), luangPhoGoldSkinMat);
  const rThumbTip = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 8), luangPhoGoldSkinMat);
  rThumbTip.position.set(0.51, -0.80, 0.14);
  rHandGrp.add(rThumb, rThumbTip);
  handsInspectGrp.add(rHandGrp);
  const lDeltoid = new THREE.Mesh(new THREE.SphereGeometry(1.02, 20, 16), saffronRobeMat);
  lDeltoid.scale.set(0.96, 1.18, 0.94);
  lDeltoid.position.set(3.45, seatY + 7.75, 0.22);
  const leftUpperArm = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(3.45, seatY + 7.75, 0.22),
      new THREE.Vector3(4.18, seatY + 4.95, 0.70),
      new THREE.Vector3(2.85, seatY + 2.55, 1.75)
    ]), 20, 0.72, 16, false),
    saffronRobeMat
  );
  const leftForeArm = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.85, seatY + 2.55, 1.75),
      new THREE.Vector3(1.65, seatY + 1.78, 2.22),
      new THREE.Vector3(0.45, seatY + 1.52, 2.38)
    ]), 14, 0.66, 14, false),
    luangPhoGoldSkinMat
  );
  handsInspectGrp.add(lDeltoid, leftUpperArm, leftForeArm);
  const lHandGrp = new THREE.Group();
  lHandGrp.position.set(0.05, seatY + 1.48, 2.46);
  const lPalm = new THREE.Mesh(new THREE.SphereGeometry(0.54, 18, 14), luangPhoGoldSkinMat);
  lPalm.scale.set(0.94, 0.24, 0.76);
  lHandGrp.add(lPalm);
  for (let fi = 0; fi < 4; fi++) {
    const fz = -0.26 + fi * 0.175;
    const fLen = 0.86 - Math.abs(fi - 1.2) * 0.06;
    const lFingCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.40, 0.0, fz),
      new THREE.Vector3(-0.40 - fLen * 0.55, 0.04, fz),
      new THREE.Vector3(-0.40 - fLen, 0.13, fz)
    ]);
    const lf = new THREE.Mesh(new THREE.TubeGeometry(lFingCurve, 10, 0.078, 8, false), luangPhoGoldSkinMat);
    const lTip = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 8), luangPhoGoldSkinMat);
    lTip.position.set(-0.40 - fLen, 0.13, fz);
    lHandGrp.add(lf, lTip);
  }
  const lThumb = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.12, 0.07, 0.36),
    new THREE.Vector3(-0.52, 0.13, 0.43),
    new THREE.Vector3(-0.80, 0.15, 0.32)
  ]);
  lHandGrp.add(new THREE.Mesh(new THREE.TubeGeometry(lThumb, 10, 0.086, 8, false), luangPhoGoldSkinMat));
  handsInspectGrp.add(lHandGrp);
  sculptureGrp.add(handsInspectGrp);
  const headGrp = new THREE.Group();
  const neckBaseY = seatY + 8.82;
  const neckCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.12, 0.96, 28), luangPhoGoldSkinMat);
  neckCyl.position.set(0, neckBaseY + 0.45, 0.22);
  headGrp.add(neckCyl);
  for (let nf = 0; nf < 3; nf++) {
    const fold = new THREE.Mesh(new THREE.TorusGeometry(1.03 - nf * 0.03, 0.038, 8, 28), luangPhoGoldSkinMat);
    fold.rotation.x = Math.PI / 2 + 0.05;
    fold.position.set(0, neckBaseY + 0.22 + nf * 0.20, 0.22);
    headGrp.add(fold);
  }
  const headCY = neckBaseY + 2.22;
  const headCZ = 0.28;
  {
    const uSegs = 64, vSegs = 52;
    const hVerts = [], hUVs = [], hIndices = [];
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      const phi = v * Math.PI;
      const cosP = -Math.cos(phi);
      const sinP = Math.sin(phi);
      for (let iu = 0; iu <= uSegs; iu++) {
        const u = iu / uSegs;
        const theta = (u - 0.5) * Math.PI * 2;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);
        const jawFullness = cosP < 0 ? (1.0 + 0.13 * Math.pow(Math.sin(phi), 2)) : 1.0;
        const rx = 1.36 * jawFullness;
        const ry = 1.68;
        const rz = 1.45;
        let x = sinP * sinT * rx;
        let y = cosP * ry;
        let z = sinP * cosT * rz;
        if (cosT > 0.15) {
          const faceMask = THREE.MathUtils.smoothstep(cosT, 0.15, 0.72);
          const ax = Math.abs(x);
          const chinBell = Math.exp(-Math.pow((y - (-1.34)) / 0.25, 2)) * Math.exp(-Math.pow(ax / 0.44, 2));
          z += chinBell * 0.12 * faceMask;
          const eyeCenterX = 0.48;
          const eyeDistX = (ax - eyeCenterX) / 0.28;
          if (Math.abs(eyeDistX) < 1.25) {
            const horizEyeMask = Math.exp(-Math.pow(eyeDistX, 2));
            const upperLidRidge = Math.exp(-Math.pow((y - 0.085) / 0.052, 2)) * horizEyeMask;
            const eyeSlitRecess = Math.exp(-Math.pow((y - (-0.02)) / 0.048, 2)) * horizEyeMask;
            z += (upperLidRidge * 0.065 - eyeSlitRecess * 0.135) * faceMask;
          }
          const browCurveY = 0.27 + Math.sin(Math.min(1, ax / 0.84) * Math.PI) * 0.085;
          const browBell = Math.exp(-Math.pow((y - browCurveY) / 0.062, 2)) *
                           (ax < 0.90 ? 1.0 - Math.pow(ax / 0.94, 4) : 0);
          z += browBell * 0.095 * faceMask;
          if (y > -0.58 && y < 0.30) {
            const noseT = (0.30 - y) / 0.88;
            const noseW = 0.105 + Math.pow(noseT, 1.75) * 0.145;
            const noseH = (0.075 + Math.pow(noseT, 0.92) * 0.255) * Math.sin(Math.min(1, (y + 0.62) / 0.14) * Math.PI * 0.5);
            const noseProfile = Math.exp(-Math.pow(ax / noseW, 2));
            const alar = Math.exp(-Math.pow((y - (-0.49)) / 0.07, 2)) * Math.exp(-Math.pow((ax - 0.16) / 0.07, 2)) * 0.055;
            z += (noseProfile * noseH + alar) * faceMask;
          }
          const smileLift = Math.pow(ax / 0.48, 2) * 0.068;
          const upperLipY = -0.78 + smileLift;
          const lowerLipY = -0.90 + smileLift * 0.85;
          const mouthMask = ax < 0.50 ? Math.cos((ax / 0.50) * Math.PI * 0.5) : 0;
          const upperLip = Math.exp(-Math.pow((y - upperLipY) / 0.052, 2)) * mouthMask;
          const lowerLip = Math.exp(-Math.pow((y - lowerLipY) / 0.060, 2)) * mouthMask;
          const lipGroove = Math.exp(-Math.pow((y - (upperLipY - 0.058)) / 0.020, 2)) * mouthMask;
          z += (upperLip * 0.108 + lowerLip * 0.102 - lipGroove * 0.055) * faceMask;
          const cheek = Math.exp(-Math.pow((y - (-0.34)) / 0.38, 2)) *
                        Math.exp(-Math.pow((ax - 0.58) / 0.36, 2));
          z += cheek * 0.082 * faceMask;
        }
        const hairlineY = 0.78 - (cosT > 0 ? (1 - cosT) * 0.12 : 0.28);
        const raiBand = Math.exp(-Math.pow((y - hairlineY) / 0.038, 2));
        const radScale = 1.0 + raiBand * 0.034;
        hVerts.push(x * radScale, headCY + y, headCZ + z * radScale);
        hUVs.push(u * 3, v * 3);
      }
    }
    for (let iv = 0; iv < vSegs; iv++) {
      for (let iu = 0; iu < uSegs; iu++) {
        const a = iv * (uSegs + 1) + iu;
        const b = a + (uSegs + 1);
        hIndices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const headGeo = new THREE.BufferGeometry();
    headGeo.setAttribute('position', new THREE.Float32BufferAttribute(hVerts, 3));
    headGeo.setAttribute('uv', new THREE.Float32BufferAttribute(hUVs, 2));
    headGeo.setIndex(hIndices);
    headGeo.computeVertexNormals();
    const headMesh = new THREE.Mesh(headGeo, luangPhoGoldSkinMat);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    headGrp.add(headMesh);
  }
  const unalomMat = new THREE.MeshStandardMaterial({ color: 0xfff8e2, roughness: 0.18, metalness: 0.55 });
  const unalomRing = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.016, 8, 20), unalomMat);
  unalomRing.position.set(0, headCY + 0.41, headCZ + 1.44);
  const unalomGem = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), unalomMat);
  unalomGem.position.set(0, headCY + 0.41, headCZ + 1.455);
  headGrp.add(unalomRing, unalomGem);
  const pearlEyeMat = new THREE.MeshStandardMaterial({ color: 0xfbf7ed, roughness: 0.14, metalness: 0.04 });
  const blackPupilMat = new THREE.MeshStandardMaterial({ color: 0x100d0b, roughness: 0.06, metalness: 0.28 });
  for (const sgn of [-1, 1]) {
    const ex = sgn * 0.47;
    const ey = headCY - 0.018;
    const ez = headCZ + 1.248;
    const eyeAssembly = new THREE.Group();
    eyeAssembly.position.set(ex, ey, ez);
    eyeAssembly.rotation.y = sgn * 0.34;
    eyeAssembly.rotation.z = -sgn * 0.05;
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), pearlEyeMat);
    sclera.scale.set(1.26, 0.36, 0.34);
    eyeAssembly.add(sclera);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.092, 16, 12), blackPupilMat);
    pupil.scale.set(0.95, 0.82, 0.38);
    pupil.position.set(-sgn * 0.02, -0.016, 0.068);
    eyeAssembly.add(pupil);
    const upperLidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.31, -0.01, 0.02),
      new THREE.Vector3(-0.14,  0.075, 0.075),
      new THREE.Vector3( 0.14,  0.070, 0.072),
      new THREE.Vector3( 0.31, -0.02, 0.015)
    ]);
    const upperLidRim = new THREE.Mesh(new THREE.TubeGeometry(upperLidCurve, 18, 0.032, 8, false), luangPhoGoldSkinMat);
    const lowerLidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.29, -0.015, 0.02),
      new THREE.Vector3( 0.0,  -0.068, 0.068),
      new THREE.Vector3( 0.29, -0.022, 0.015)
    ]);
    const lowerLidRim = new THREE.Mesh(new THREE.TubeGeometry(lowerLidCurve, 16, 0.019, 8, false), hairCurlGoldMat);
    eyeAssembly.add(upperLidRim, lowerLidRim);
    headGrp.add(eyeAssembly);
  }
  for (const sgn of [-1, 1]) {
    const earOuter = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(sgn * 1.34, headCY + 0.36, headCZ - 0.05),
        new THREE.Vector3(sgn * 1.48, headCY - 0.15, headCZ - 0.02),
        new THREE.Vector3(sgn * 1.40, headCY - 0.92, headCZ + 0.04),
        new THREE.Vector3(sgn * 1.50, headCY - 1.58, headCZ + 0.10)
      ]), 18, 0.105, 8, false),
      luangPhoGoldSkinMat
    );
    const earInner = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(sgn * 1.25, headCY + 0.28, headCZ + 0.02),
        new THREE.Vector3(sgn * 1.31, headCY - 0.85, headCZ + 0.06),
        new THREE.Vector3(sgn * 1.46, headCY - 1.54, headCZ + 0.10)
      ]), 14, 0.068, 8, false),
      luangPhoGoldSkinMat
    );
    headGrp.add(earOuter, earInner);
  }
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(1.37, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.44),
    hairCurlGoldMat
  );
  hairCap.scale.set(1.0, 1.23, 1.06);
  hairCap.position.set(0, headCY + 0.02, headCZ);
  headGrp.add(hairCap);
  const ushnisha = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.70, 0.76, 24), hairCurlGoldMat);
  ushnisha.position.set(0, headCY + 1.84, headCZ - 0.04);
  headGrp.add(ushnisha);
  const curlGeo = new THREE.ConeGeometry(0.086, 0.16, 7);
  const curlInst = new THREE.InstancedMesh(curlGeo, luangPhoGoldSkinMat, 500);
  const cDummy = new THREE.Object3D();
  const upV = new THREE.Vector3(0, 1, 0);
  const nDir = new THREE.Vector3();
  let cIdx = 0;
  for (let row = 0; row < 13; row++) {
    const vFrac = row / 12;
    const yLoc = 0.82 + vFrac * 0.84;
    const ringR = Math.sqrt(Math.max(0.08, 1.0 - Math.pow(yLoc / 1.72, 2)));
    const count = Math.max(12, Math.round(42 * ringR));
    for (let k = 0; k < count && cIdx < 420; k++) {
      const ang = (k / count) * Math.PI * 2 + (row % 2) * (Math.PI / count);
      const cx = Math.sin(ang) * ringR * 1.37;
      const cz = Math.cos(ang) * ringR * 1.46;
      nDir.set(cx, yLoc, cz).normalize();
      cDummy.position.set(cx, headCY + yLoc, headCZ + cz);
      cDummy.quaternion.setFromUnitVectors(upV, nDir);
      cDummy.updateMatrix();
      curlInst.setMatrixAt(cIdx++, cDummy.matrix);
    }
  }
  for (let ur = 0; ur < 5; ur++) {
    const uy = headCY + 1.54 + ur * 0.14;
    const uRad = 0.68 - ur * 0.05;
    for (let uk = 0; uk < 16 && cIdx < 500; uk++) {
      const ua = (uk / 16) * Math.PI * 2 + ur * 0.2;
      nDir.set(Math.sin(ua), 0.35, Math.cos(ua)).normalize();
      cDummy.position.set(Math.sin(ua) * uRad, uy, headCZ - 0.04 + Math.cos(ua) * uRad);
      cDummy.quaternion.setFromUnitVectors(upV, nDir);
      cDummy.updateMatrix();
      curlInst.setMatrixAt(cIdx++, cDummy.matrix);
    }
  }
  curlInst.count = cIdx;
  curlInst.computeBoundingSphere();
  headGrp.add(curlInst);
  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.065, 8, 20), luangPhoGoldSkinMat);
  crownRing.rotation.x = Math.PI / 2;
  crownRing.position.set(0, headCY + 2.20, headCZ - 0.04);
  headGrp.add(crownRing);
  const flameShape = new THREE.Shape();
  flameShape.moveTo(0, 0);
  flameShape.bezierCurveTo(0.42, 0.35, 0.46, 0.95, 0.22, 1.55);
  flameShape.bezierCurveTo(0.34, 1.72, 0.16, 2.25, 0, 2.76);
  flameShape.bezierCurveTo(-0.16, 2.25, -0.34, 1.72, -0.22, 1.55);
  flameShape.bezierCurveTo(-0.46, 0.95, -0.42, 0.35, 0, 0);
  const flameGeo = new THREE.ExtrudeGeometry(flameShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3
  });
  flameGeo.translate(0, 0, -0.09);
  const flameFinial = new THREE.Mesh(flameGeo, luangPhoGoldSkinMat);
  flameFinial.position.set(0, headCY + 2.20, headCZ - 0.04);
  flameFinial.castShadow = true;
  headGrp.add(flameFinial);
  sculptureGrp.add(headGrp);
  colossus.add(sculptureGrp);
  for (const sgn of [-1, 1]) {
    const disc = new THREE.Group();
    disc.position.set(sgn * 6.45, 0.0, 5.95);
    disc.rotation.y = -sgn * 0.42;
    const dPed = createBoatHullCurvedPlinth(1.65, 1.45, 0.58, 0.06, crimsonLacquerMat);
    dPed.position.y = 0.29;
    const dKnees = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 10), luangPhoGoldSkinMat);
    dKnees.scale.set(0.92, 0.48, 1.15);
    dKnees.position.y = 0.78;
    const dTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.38, 14), saffronRobeMat);
    dTorso.position.y = 1.52;
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), luangPhoGoldSkinMat);
    dHead.scale.y = 1.16;
    dHead.position.y = 2.45;
    const anjali = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.38, 8), luangPhoGoldSkinMat);
    anjali.rotation.x = 0.35;
    anjali.position.set(0, 1.72, 0.36);
    disc.add(dPed, dKnees, dTorso, dHead, anjali);
    colossus.add(disc);
    const chatraPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 9.8, 10), luangPhoGoldSkinMat);
    chatraPole.position.set(sgn * 7.9, 4.9, 4.8);
    colossus.add(chatraPole);
    for (let ct = 0; ct < 7; ct++) {
      const cr = 1.05 * Math.pow(0.84, ct);
      const tier = new THREE.Mesh(new THREE.ConeGeometry(cr, 0.28, 16, 1, true), luangPhoGoldSkinMat);
      tier.position.set(sgn * 7.9, 6.4 + ct * 0.48, 4.8);
      colossus.add(tier);
    }
  }
  const altarGrp = new THREE.Group();
  altarGrp.position.set(0, 0, 6.75);
  const aBase = createBoatHullCurvedPlinth(5.8, 2.2, 1.05, 0.08, crimsonLacquerMat);
  aBase.position.y = 0.525;
  const aTop = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.16, 1.9), luangPhoGoldSkinMat);
  aTop.position.y = 1.12;
  altarGrp.add(aBase, aTop);
  const candleFlameMat = new THREE.MeshStandardMaterial({ color: 0xfff0a8, emissive: 0xffa424, emissiveIntensity: 2.2 });
  const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.46, 14), luangPhoGoldSkinMat);
  urn.position.set(0, 1.42, 0.25);
  altarGrp.add(urn);
  for (const cx of [-2.1, -1.2, 1.2, 2.1]) {
    const phan = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 10), luangPhoGoldSkinMat);
    phan.position.set(cx, 1.50, -0.25);
    altarGrp.add(phan);
  }
  for (const cx of [-1.65, 1.65]) {
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.55, 10), luangPhoGoldSkinMat);
    holder.position.set(cx, 1.46, 0.35);
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.52, 8), saffronRobeMat);
    wax.position.set(cx, 1.98, 0.35);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 8), candleFlameMat);
    flame.position.set(cx, 2.32, 0.35);
    altarGrp.add(holder, wax, flame);
  }
  colossus.add(altarGrp);
  sceneAdd(colossus);
  return colossus;
}
const colossus = buildPhotoAccurateLuangPhoTho();
function buildRoyalViharaHall() {
  const vihara = new THREE.Group();
  vihara.position.set(25.0, 1.70, 4.0);
  const hallL = 26.8, hallW = 19.6, plinthH = 1.35, wallH = 15.8;
  const brickSubRing = createInterlockingMasonryRing({
    width: hallL + 2.6, depth: hallW + 2.6, courses: 5,
    brickLen: 0.36, brickH: 0.082, brickThick: 0.18, joint: 0.012, isLaterite: false
  });
  vihara.add(brickSubRing);
  const sampaoPlinth = createBoatHullCurvedPlinth(hallL + 1.8, hallW + 1.8, plinthH, 0.28, whiteLimeStuccoMat);
  sampaoPlinth.position.y = plinthH * 0.5 + 0.35;
  vihara.add(sampaoPlinth);
  for (let s = 0; s < 7; s++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 7.6), stoneDressedMat);
    st.position.set(-hallL * 0.5 - 1.15 - (6 - s) * 0.38, 0.10 + s * 0.19, 0);
    st.receiveShadow = true;
    vihara.add(st);
  }
  const floorY = 1.35;
  const floorSlab = new THREE.Mesh(
    new THREE.BoxGeometry(hallL + 1.2, 0.12, hallW + 1.2),
    new THREE.MeshStandardMaterial({ color: 0x8b4c39, roughness: 0.52 })
  );
  floorSlab.position.y = floorY - 0.05;
  floorSlab.receiveShadow = true;
  vihara.add(floorSlab);
  const columnsGrp = new THREE.Group();
  const addExteriorSquarePillar = (cx: any, cz: any, colH: any, w = 0.78) => {
    const g = new THREE.Group();
    g.position.set(cx, floorY, cz);
    const pBase = new THREE.Mesh(new THREE.BoxGeometry(w * 1.28, 0.52, w * 1.28), whiteLimeStuccoMat);
    pBase.position.y = 0.26;
    const pShaft = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.66, w * 0.74, colH - 1.35, 4), whiteLimeStuccoMat);
    pShaft.rotation.y = Math.PI / 4;
    pShaft.position.y = (colH - 0.25) * 0.5;
    pShaft.castShadow = true;
    pShaft.receiveShadow = true;
    g.add(pBase, pShaft);
    for (let t = 0; t < 3; t++) {
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(w * (1.02 + t * 0.14), 0.26, w * (1.02 + t * 0.14)),
        t === 1 ? luangPhoGoldSkinMat : whiteLimeStuccoMat
      );
      cap.position.y = colH - 0.80 + t * 0.26;
      g.add(cap);
    }
    columnsGrp.add(g);
  };
  const addInteriorLotusColumn = (cx: any, cz: any, colH: any, rad = 0.62) => {
    const g = new THREE.Group();
    g.position.set(cx, floorY, cz);
    const base1 = new THREE.Mesh(new THREE.BoxGeometry(rad * 2.5, 0.34, rad * 2.5), whiteLimeStuccoMat);
    base1.position.y = 0.17;
    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.15, rad * 1.32, 0.36, 16), luangPhoGoldSkinMat);
    base2.position.y = 0.52;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.86, rad, colH - 1.85, 24), crimsonGoldPillarMat);
    shaft.position.y = 0.70 + (colH - 1.85) * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    g.add(base1, base2, shaft);
    const capY = colH - 1.12;
    const neckRing = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.90, 0.06, 8, 20), luangPhoGoldSkinMat);
    neckRing.rotation.x = Math.PI / 2;
    neckRing.position.y = capY;
    g.add(neckRing);
    for (let tier = 0; tier < 3; tier++) {
      const tr = rad * (0.94 + tier * 0.15);
      const ty = capY + 0.18 + tier * 0.28;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(tr * 1.04, tr * 0.88, 0.26, 16), whiteLimeStuccoMat);
      core.position.y = ty;
      g.add(core);
      const petals = 12;
      for (let p = 0; p < petals; p++) {
        const pa = (p / petals) * Math.PI * 2 + tier * 0.26;
        const pet = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.30, 5), tier === 1 ? luangPhoGoldSkinMat : whiteLimeStuccoMat);
        pet.scale.set(1.0, 1.0, 0.45);
        pet.position.set(Math.cos(pa) * tr, ty + 0.02, Math.sin(pa) * tr);
        pet.rotation.y = -pa + Math.PI / 2;
        pet.rotation.x = 0.22;
        g.add(pet);
      }
    }
    const abacus = new THREE.Mesh(new THREE.BoxGeometry(rad * 2.55, 0.20, rad * 2.55), crimsonLacquerMat);
    abacus.position.y = colH - 0.10;
    g.add(abacus);
    columnsGrp.add(g);
  };
  for (const pz of [-7.8, -4.4, -2.3, 2.3, 4.4, 7.8]) {
    addExteriorSquarePillar(-hallL * 0.5 - 0.25, pz, wallH - 0.6, 0.76);
  }
  for (const px of [-8.8, -3.6, 1.6, 6.8, 11.8]) {
    addExteriorSquarePillar(px, -hallW * 0.5 - 1.05, wallH - 1.35, 0.68);
  }
  for (const px of [-9.4, -4.6, 0.2]) {
    for (const pz of [-7.15, 7.15]) {
      addInteriorLotusColumn(px, pz, wallH + 1.4, 0.60);
    }
  }
  vihara.add(columnsGrp);
  const votiveWallsGrp = new THREE.Group();
  const wallThick = 0.85;
  const eastWall = new THREE.Mesh(
    new THREE.BoxGeometry(wallThick, wallH, hallW),
    [whiteLimeStuccoMat, votive84000Mat, whiteLimeStuccoMat, whiteLimeStuccoMat, whiteLimeStuccoMat, whiteLimeStuccoMat]
  );
  eastWall.position.set(hallL * 0.5 - wallThick * 0.5, floorY + wallH * 0.5, 0);
  eastWall.castShadow = true;
  const northWall = new THREE.Mesh(
    new THREE.BoxGeometry(hallL - 2.2, wallH, wallThick),
    [whiteLimeStuccoMat, whiteLimeStuccoMat, whiteLimeStuccoMat, whiteLimeStuccoMat, votive84000Mat, whiteLimeStuccoMat]
  );
  northWall.position.set(1.1, floorY + wallH * 0.5, -hallW * 0.5 + wallThick * 0.5);
  northWall.castShadow = true;
  votiveWallsGrp.add(eastWall, northWall);
  const nicheFrameInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.10, 0.56, 0.44), crimsonLacquerMat, 320);
  const miniInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.12, 0.32, 8), luangPhoGoldSkinMat, 320);
  const miniHeadInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), luangPhoGoldSkinMat, 320);
  const mDummy = new THREE.Object3D();
  let mIdx = 0;
  for (let r = 0; r < 7; r++) {
    const my = floorY + 3.6 + r * 0.82;
    for (let c = 0; c < 23 && mIdx < 320; c++) {
      const mz = -8.8 + c * 0.80;
      const nx = hallL * 0.5 - wallThick - 0.03;
      mDummy.position.set(nx, my, mz);
      mDummy.rotation.set(0, 0, 0);
      mDummy.updateMatrix();
      nicheFrameInst.setMatrixAt(mIdx, mDummy.matrix);
      mDummy.position.set(nx - 0.04, my - 0.04, mz);
      mDummy.updateMatrix();
      miniInst.setMatrixAt(mIdx, mDummy.matrix);
      mDummy.position.set(nx - 0.04, my + 0.14, mz);
      mDummy.updateMatrix();
      miniHeadInst.setMatrixAt(mIdx++, mDummy.matrix);
    }
    for (let c = 0; c < 22 && mIdx < 320; c++) {
      const mx = -5.2 + c * 0.80;
      const nz = -hallW * 0.5 + wallThick + 0.03;
      mDummy.position.set(mx, my, nz);
      mDummy.rotation.set(0, Math.PI / 2, 0);
      mDummy.updateMatrix();
      nicheFrameInst.setMatrixAt(mIdx, mDummy.matrix);
      mDummy.position.set(mx, my - 0.04, nz + 0.04);
      mDummy.rotation.set(0, 0, 0);
      mDummy.updateMatrix();
      miniInst.setMatrixAt(mIdx, mDummy.matrix);
      mDummy.position.set(mx, my + 0.14, nz + 0.04);
      mDummy.updateMatrix();
      miniHeadInst.setMatrixAt(mIdx++, mDummy.matrix);
    }
  }
  nicheFrameInst.count = miniInst.count = miniHeadInst.count = mIdx;
  nicheFrameInst.computeBoundingSphere();
  miniInst.computeBoundingSphere();
  miniHeadInst.computeBoundingSphere();
  votiveWallsGrp.add(nicheFrameInst, miniInst, miniHeadInst);
  vihara.add(votiveWallsGrp);
  const cutawayFrontSouthGrp = new THREE.Group();
  const southWall = new THREE.Mesh(
    new THREE.BoxGeometry(hallL - 2.2, wallH, wallThick),
    [whiteLimeStuccoMat, whiteLimeStuccoMat, whiteLimeStuccoMat, whiteLimeStuccoMat, whiteLimeStuccoMat, votive84000Mat]
  );
  southWall.position.set(1.1, floorY + wallH * 0.5, hallW * 0.5 - wallThick * 0.5);
  southWall.castShadow = true;
  cutawayFrontSouthGrp.add(southWall);
  const westShape = new THREE.Shape();
  westShape.moveTo(-hallW * 0.5, 0);
  westShape.lineTo(hallW * 0.5, 0);
  westShape.lineTo(hallW * 0.5, wallH);
  westShape.lineTo(-hallW * 0.5, wallH);
  westShape.closePath();
  for (const [hx, hw, hh] of [[0, 4.2, 11.6], [-6.0, 2.1, 6.8], [6.0, 2.1, 6.8]]) {
    const pHole = new THREE.Path();
    pHole.moveTo(hx - hw * 0.5, 0);
    pHole.lineTo(hx + hw * 0.5, 0);
    pHole.lineTo(hx + hw * 0.5, hh);
    pHole.lineTo(hx - hw * 0.5, hh);
    pHole.closePath();
    westShape.holes.push(pHole);
  }
  const westGeo = new THREE.ExtrudeGeometry(westShape, { depth: wallThick, bevelEnabled: false });
  westGeo.rotateY(-Math.PI / 2);
  const westWall = new THREE.Mesh(westGeo, whiteLimeStuccoMat);
  westWall.position.set(-hallL * 0.5 + 2.2, floorY, 0);
  westWall.castShadow = true;
  cutawayFrontSouthGrp.add(westWall);
  for (const sgn of [-1, 1]) {
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.16, 11.2, 2.04), carvedKanKhotDoorMat);
    doorLeaf.position.set(-hallL * 0.5 + 1.32, floorY + 5.6, sgn * 2.86);
    doorLeaf.rotation.y = -sgn * 0.96;
    doorLeaf.castShadow = true;
    if (sgn === 1) {
      const okLao = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 11.35, 8), luangPhoGoldSkinMat);
      okLao.position.set(-0.09, 0, -1.02);
      doorLeaf.add(okLao);
    }
    cutawayFrontSouthGrp.add(doorLeaf);
  }
  const samPoBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 1.65, 4.65),
    [crimsonLacquerMat, samPoBoardMat, crimsonLacquerMat, crimsonLacquerMat, crimsonLacquerMat, crimsonLacquerMat]
  );
  samPoBoard.position.set(-hallL * 0.5 + 1.18, floorY + 12.75, 0);
  samPoBoard.rotation.z = 0.08;
  cutawayFrontSouthGrp.add(samPoBoard);
  vihara.add(cutawayFrontSouthGrp);
  cutawayShellObjects.push({ grp: cutawayFrontSouthGrp, baseY: 0, liftY: 19.5 });
  const maTangMaiGrp = new THREE.Group();
  const eaveY = floorY + wallH;
  const peakH = 8.4;
  for (let tx = -11.2; tx <= 11.2; tx += 4.48) {
    const mainTie = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, hallW - 0.6), darkTimberMat);
    mainTie.position.set(tx, eaveY + 0.15, 0);
    const tier1Tie = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, hallW * 0.58), darkTimberMat);
    tier1Tie.position.set(tx, eaveY + peakH * 0.38, 0);
    const tier2Tie = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, hallW * 0.28), darkTimberMat);
    tier2Tie.position.set(tx, eaveY + peakH * 0.70, 0);
    const king = new THREE.Mesh(new THREE.BoxGeometry(0.26, peakH * 0.96, 0.26), darkTimberMat);
    king.position.set(tx, eaveY + peakH * 0.48, 0);
    maTangMaiGrp.add(mainTie, tier1Tie, tier2Tie, king);
    for (const sgn of [-1, 1]) {
      const strut1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, peakH * 0.36, 0.24), darkTimberMat);
      strut1.position.set(tx, eaveY + peakH * 0.19, sgn * hallW * 0.26);
      const strut2 = new THREE.Mesh(new THREE.BoxGeometry(0.20, peakH * 0.32, 0.20), darkTimberMat);
      strut2.position.set(tx, eaveY + peakH * 0.54, sgn * hallW * 0.12);
      const rafter = createRopeOrBeam(
        new THREE.Vector3(tx, eaveY, sgn * hallW * 0.50),
        new THREE.Vector3(tx, eaveY + peakH, 0),
        0.12,
        darkTimberMat
      );
      maTangMaiGrp.add(strut1, strut2, rafter);
    }
  }
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(hallL + 2.4, 0.34, 0.28), darkTimberMat);
  ridgeBeam.position.set(0, eaveY + peakH, 0);
  maTangMaiGrp.add(ridgeBeam);
  vihara.add(maTangMaiGrp);
  const roofShell = new THREE.Group();
  const addAkhanRongTier = (spanX: any, spanZ: any, baseH: any, riseH: any) => {
    const slopeL = Math.hypot(spanZ * 0.5, riseH);
    const slopeA = Math.atan2(riseH, spanZ * 0.5);
    for (const sgn of [-1, 1]) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.16, slopeL), roofTerracottaTileMat);
      slab.position.set(0, baseH + riseH * 0.5, sgn * spanZ * 0.25);
      slab.rotation.x = sgn * slopeA;
      slab.castShadow = true;
      roofShell.add(slab);
    }
    const pedShape = new THREE.Shape();
    pedShape.moveTo(-spanZ * 0.48, 0);
    pedShape.lineTo(0, riseH * 0.94);
    pedShape.lineTo(spanZ * 0.48, 0);
    pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 0.22, bevelEnabled: false });
    pedGeo.rotateY(Math.PI / 2);
    for (const xSgn of [-1, 1]) {
      const tympanum = new THREE.Mesh(pedGeo, luangPhoGoldSkinMat);
      tympanum.position.set(xSgn * (spanX * 0.5 - 0.18), baseH, 0);
      roofShell.add(tympanum);
      for (const zSgn of [-1, 1]) {
        const panLom = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, slopeL + 0.35), whiteLimeStuccoMat);
        panLom.position.set(xSgn * spanX * 0.5, baseH + riseH * 0.5 + 0.14, zSgn * spanZ * 0.25);
        panLom.rotation.x = zSgn * slopeA;
        roofShell.add(panLom);
      }
    }
    const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(spanX + 0.4, 0.34, 0.36), whiteLimeStuccoMat);
    ridgeCap.position.set(0, baseH + riseH + 0.16, 0);
    roofShell.add(ridgeCap);
  };
  addAkhanRongTier(hallL + 2.2, hallW + 3.0, eaveY - 1.35, 6.2);
  addAkhanRongTier(hallL - 2.6, hallW * 0.72, eaveY + 2.85, 5.8);
  vihara.add(roofShell);
  cutawayShellObjects.push({ grp: roofShell, baseY: 0, liftY: 14.5 });
  sceneAdd(vihara);
  return vihara;
}
const vihara = buildRoyalViharaHall();
function createForecourtPlasterMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const S = 512
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  diffC.width = bumpC.width = S
  diffC.height = bumpC.height = S
  const dCtx = ctx2d(diffC)
  const bCtx = ctx2d(bumpC)
  dCtx.fillStyle = "#e7ddc6"
  dCtx.fillRect(0, 0, S, S)
  bCtx.fillStyle = "#888888"
  bCtx.fillRect(0, 0, S, S)
  for (let i = 0; i < 90; i++) {
    const x = hash2(i, 1.3) * S
    const y = hash2(i, 4.9) * S
    const r = 18 + hash2(i, 8.1) * 58
    dCtx.fillStyle = i % 3 === 0 ? "rgba(146, 132, 104, 0.10)" : i % 3 === 1 ? "rgba(255, 251, 238, 0.14)" : "rgba(118, 106, 82, 0.08)"
    dCtx.beginPath(); dCtx.arc(x, y, r, 0, Math.PI * 2); dCtx.fill()
    bCtx.fillStyle = "rgba(60, 60, 60, 0.10)"
    bCtx.beginPath(); bCtx.arc(x, y, r * 0.6, 0, Math.PI * 2); bCtx.fill()
  }
  for (let v = 0; v < 34; v++) {
    const x = hash2(v, 2.7) * S
    const w = 3 + hash2(v, 6.1) * 9
    const top = hash2(v, 9.4) * S * 0.45
    const len = S * (0.25 + hash2(v, 3.2) * 0.65)
    const g = dCtx.createLinearGradient(0, top, 0, top + len)
    g.addColorStop(0, "rgba(96, 104, 78, 0.22)")
    g.addColorStop(0.6, "rgba(112, 116, 86, 0.10)")
    g.addColorStop(1, "rgba(112, 116, 86, 0)")
    dCtx.fillStyle = g
    dCtx.fillRect(x, top, w, len)
  }
  for (let c = 0; c < 16; c++) {
    let cx = hash2(c, 5.5) * S
    let cy = hash2(c, 7.7) * S
    dCtx.strokeStyle = "rgba(98, 86, 66, 0.34)"
    dCtx.lineWidth = 1.1
    bCtx.strokeStyle = "rgba(28, 28, 28, 0.55)"
    bCtx.lineWidth = 2
    dCtx.beginPath(); bCtx.beginPath()
    dCtx.moveTo(cx, cy); bCtx.moveTo(cx, cy)
    for (let s = 0; s < 5; s++) {
      cx += (hash2(c + s, 3.9) - 0.5) * 46
      cy += 14 + hash2(c + s, 8.8) * 26
      dCtx.lineTo(cx, cy); bCtx.lineTo(cx, cy)
    }
    dCtx.stroke(); bCtx.stroke()
  }
  for (let p = 0; p < 5; p++) {
    const px = hash2(p, 2.2) * S * 0.8
    const py = hash2(p, 6.6) * S * 0.8
    dCtx.fillStyle = "rgba(206, 194, 168, 0.42)"
    dCtx.fillRect(px, py, 44 + hash2(p, 1.9) * 40, 26 + hash2(p, 7.1) * 22)
  }
  const map = new THREE.CanvasTexture(diffC)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  map.repeat.set(2.4, 1.6)
  const bumpMap = new THREE.CanvasTexture(bumpC)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  return { map, bumpMap }
}

function createKawaraRoofMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const S = 512
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  diffC.width = bumpC.width = S
  diffC.height = bumpC.height = S
  const dCtx = ctx2d(diffC)
  const bCtx = ctx2d(bumpC)
  dCtx.fillStyle = "#8e3f24"
  dCtx.fillRect(0, 0, S, S)
  bCtx.fillStyle = "#4a4a4a"
  bCtx.fillRect(0, 0, S, S)
  const cols = 12
  const colW = S / cols
  for (let c = 0; c < cols; c++) {
    const x = c * colW
    const g = dCtx.createLinearGradient(x, 0, x + colW, 0)
    g.addColorStop(0, "#6f2e19")
    g.addColorStop(0.28, "#b05a34")
    g.addColorStop(0.55, "#c06a3e")
    g.addColorStop(0.82, "#8f4326")
    g.addColorStop(1, "#5e2614")
    dCtx.fillStyle = g
    dCtx.fillRect(x, 0, colW, S)
    const bg = bCtx.createLinearGradient(x, 0, x + colW, 0)
    bg.addColorStop(0, "#1c1c1c")
    bg.addColorStop(0.45, "#e0e0e0")
    bg.addColorStop(1, "#1c1c1c")
    bCtx.fillStyle = bg
    bCtx.fillRect(x, 0, colW, S)
  }
  const rows = 14
  const rowH = S / rows
  for (let r = 0; r < rows; r++) {
    const y = r * rowH
    dCtx.fillStyle = "rgba(40, 14, 8, 0.55)"
    dCtx.fillRect(0, y, S, 3)
    dCtx.fillStyle = "rgba(255, 196, 140, 0.16)"
    dCtx.fillRect(0, y + 3, S, 2)
    bCtx.fillStyle = "#101010"
    bCtx.fillRect(0, y, S, 4)
  }
  for (let i = 0; i < 70; i++) {
    const x = hash2(i, 2.1) * S
    const y = hash2(i, 5.8) * S
    dCtx.fillStyle = i % 2 === 0 ? "rgba(72, 96, 58, 0.16)" : "rgba(38, 20, 12, 0.14)"
    dCtx.beginPath(); dCtx.arc(x, y, 3 + hash2(i, 7.3) * 9, 0, Math.PI * 2); dCtx.fill()
  }
  const map = new THREE.CanvasTexture(diffC)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  map.repeat.set(5.2, 2.4)
  const bumpMap = new THREE.CanvasTexture(bumpC)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.repeat.set(5.2, 2.4)
  return { map, bumpMap }
}

function createForecourtPavingMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const S = 512
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  diffC.width = bumpC.width = S
  diffC.height = bumpC.height = S
  const dCtx = ctx2d(diffC)
  const bCtx = ctx2d(bumpC)
  dCtx.fillStyle = "#4f4638"
  dCtx.fillRect(0, 0, S, S)
  bCtx.fillStyle = "#222222"
  bCtx.fillRect(0, 0, S, S)
  const rows = 8
  const rowH = S / rows
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 42
    for (let c = -1; c < 7; c++) {
      const sx = c * 84 + offset + 3
      const sy = r * rowH + 3
      const tone = hash2(r * 9.1 + c, 3.3)
      const base = 108 + tone * 34
      dCtx.fillStyle = "rgb(" + Math.round(base + 12) + "," + Math.round(base + 4) + "," + Math.round(base - 8) + ")"
      dCtx.fillRect(sx, sy, 78, rowH - 6)
      bCtx.fillStyle = "#" + (150 + Math.round(tone * 70)).toString(16).padStart(2, "0").repeat(3)
      bCtx.fillRect(sx, sy, 78, rowH - 6)
      for (let k = 0; k < 6; k++) {
        const ex = sx + hash2(r * 7 + c + k, 1.7) * 74
        const ey = sy + hash2(r * 5 + c + k, 6.4) * (rowH - 10)
        dCtx.fillStyle = k % 2 === 0 ? "rgba(60, 76, 48, 0.16)" : "rgba(220, 208, 184, 0.12)"
        dCtx.beginPath(); dCtx.arc(ex, ey, 2 + hash2(k + c, 2.8) * 5, 0, Math.PI * 2); dCtx.fill()
      }
    }
  }
  const map = new THREE.CanvasTexture(diffC)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  map.repeat.set(6, 4)
  const bumpMap = new THREE.CanvasTexture(bumpC)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.repeat.set(6, 4)
  return { map, bumpMap }
}

function createCofferCeilingMaps(): { map: THREE.CanvasTexture } {
  const S = 256
  const c = document.createElement("canvas")
  c.width = c.height = S
  const ctx = ctx2d(c)
  ctx.fillStyle = "#5b1410"
  ctx.fillRect(0, 0, S, S)
  ctx.strokeStyle = "#e8b857"
  ctx.lineWidth = 5
  ctx.strokeRect(6, 6, S - 12, S - 12)
  ctx.lineWidth = 2
  ctx.strokeRect(18, 18, S - 36, S - 36)
  for (const [cx, cy] of [[64, 64], [192, 64], [64, 192], [192, 192]]) {
    ctx.fillStyle = "#8f2419"
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = "#f0c467"
    ctx.lineWidth = 4
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.stroke()
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2
      ctx.beginPath()
      ctx.ellipse(cx + Math.cos(a) * 13, cy + Math.sin(a) * 13, 9, 4, a, 0, Math.PI * 2)
      ctx.fillStyle = "rgba(244, 200, 108, 0.9)"
      ctx.fill()
    }
    ctx.fillStyle = "#ffe08a"
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill()
  }
  const map = new THREE.CanvasTexture(c)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.repeat.set(3, 2.2)
  return { map }
}

function createLatticeWindowMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const S = 256
  const diffC = document.createElement("canvas")
  const bumpC = document.createElement("canvas")
  diffC.width = bumpC.width = S
  diffC.height = bumpC.height = S
  const dCtx = ctx2d(diffC)
  const bCtx = ctx2d(bumpC)
  dCtx.fillStyle = "#3f120d"
  dCtx.fillRect(0, 0, S, S)
  bCtx.fillStyle = "#2a2a2a"
  bCtx.fillRect(0, 0, S, S)
  for (const [ctx, col, lw] of [[dCtx, "#d9a63e", 7], [bCtx, "#dcdcdc", 9]] as Array<[any, string, number]>) {
    ctx.strokeStyle = col
    ctx.lineWidth = lw
    ctx.strokeRect(8, 8, S - 16, S - 16)
    ctx.lineWidth = lw * 0.55
    for (let k = -S; k < S * 2; k += 32) {
      ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + S, S); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(k + S, 0); ctx.lineTo(k, S); ctx.stroke()
    }
  }
  dCtx.fillStyle = "#7a1a12"
  dCtx.beginPath(); dCtx.arc(S * 0.5, S * 0.5, 30, 0, Math.PI * 2); dCtx.fill()
  dCtx.strokeStyle = "#f5cb66"
  dCtx.lineWidth = 5
  dCtx.beginPath(); dCtx.arc(S * 0.5, S * 0.5, 24, 0, Math.PI * 2); dCtx.stroke()
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2
    dCtx.beginPath()
    dCtx.ellipse(S * 0.5 + Math.cos(a) * 11, S * 0.5 + Math.sin(a) * 11, 8, 3.5, a, 0, Math.PI * 2)
    dCtx.fillStyle = "#ffd978"
    dCtx.fill()
  }
  const map = new THREE.CanvasTexture(diffC)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const bumpMap = new THREE.CanvasTexture(bumpC)
  return { map, bumpMap }
}

function createHallMuralMaps(kind: "ubosot" | "wihan"): { map: THREE.CanvasTexture } {
  const W = 1024, H = 384
  const c = document.createElement("canvas")
  c.width = W
  c.height = H
  const ctx = ctx2d(c)
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  if (kind === "ubosot") {
    bg.addColorStop(0, "#5d140f")
    bg.addColorStop(0.55, "#8c2b18")
    bg.addColorStop(1, "#b56a2c")
  } else {
    bg.addColorStop(0, "#173f47")
    bg.addColorStop(0.5, "#2c6a63")
    bg.addColorStop(1, "#c08a3a")
  }
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  for (const [pad, lw] of [[10, 8], [24, 3]]) {
    ctx.strokeStyle = "#f1c260"
    ctx.lineWidth = lw
    ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2)
  }
  if (kind === "ubosot") {
    for (let p = 0; p < 4; p++) {
      const px = 40 + p * 252
      ctx.strokeStyle = "rgba(243, 205, 126, 0.85)"
      ctx.lineWidth = 4
      ctx.strokeRect(px, 42, 204, H - 84)
      ctx.fillStyle = "rgba(44, 12, 8, 0.50)"
      ctx.fillRect(px + 8, 50, 188, H - 100)
      const cx = px + 102
      ctx.fillStyle = "#f3c768"
      ctx.beginPath(); ctx.arc(cx, 126, 24, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = "#ffe39a"
      ctx.beginPath(); ctx.arc(cx, 122, 14, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = "#e7a94a"
      ctx.beginPath(); ctx.moveTo(cx, 168); ctx.lineTo(cx + 46, 268); ctx.lineTo(cx - 46, 268); ctx.closePath(); ctx.fill()
      ctx.fillStyle = "rgba(56, 18, 12, 0.75)"
      for (let f = 0; f < 5; f++) {
        const fx = cx - 88 + f * 44
        ctx.beginPath(); ctx.ellipse(fx, 300 + (f % 2) * 8, 13, 30, 0, 0, Math.PI * 2); ctx.fill()
        ctx.beginPath(); ctx.arc(fx, 262 + (f % 2) * 6, 8, 0, Math.PI * 2); ctx.fill()
      }
      for (let k = 0; k < 6; k++) {
        ctx.strokeStyle = "rgba(247, 214, 140, 0.68)"
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(px + 22, 66 + k * 10)
        ctx.quadraticCurveTo(px + 70, 54 + k * 10, px + 102, 68 + k * 10)
        ctx.quadraticCurveTo(px + 136, 54 + k * 10, px + 182, 66 + k * 10)
        ctx.stroke()
      }
    }
  } else {
    for (let p = 0; p < 4; p++) {
      const px = 40 + p * 252
      ctx.strokeStyle = "rgba(244, 208, 130, 0.85)"
      ctx.lineWidth = 4
      ctx.strokeRect(px, 42, 204, H - 84)
      ctx.fillStyle = "rgba(18, 50, 54, 0.42)"
      ctx.fillRect(px + 8, 50, 188, H - 100)
      const cx = px + 102
      ctx.fillStyle = "rgba(247, 224, 170, 0.86)"
      for (let k = 0; k < 5; k++) {
        ctx.beginPath()
        ctx.ellipse(px + 34 + k * 34, 84 + (k % 2) * 16, 26, 12, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = "#a5281b"
      ctx.beginPath()
      ctx.moveTo(cx - 58, 238)
      ctx.quadraticCurveTo(cx - 20, 218, cx + 28, 226)
      ctx.lineTo(cx + 58, 214)
      ctx.lineTo(cx + 44, 244)
      ctx.quadraticCurveTo(cx - 12, 262, cx - 58, 252)
      ctx.closePath(); ctx.fill()
      ctx.fillStyle = "#f1c463"
      ctx.fillRect(cx - 16, 186, 5, 52)
      ctx.fillRect(cx + 4, 178, 5, 60)
      ctx.fillStyle = "rgba(236, 198, 118, 0.92)"
      ctx.beginPath(); ctx.moveTo(cx - 16, 186); ctx.lineTo(cx + 30, 168); ctx.lineTo(cx + 20, 206); ctx.closePath(); ctx.fill()
      ctx.fillStyle = "#8f2419"
      ctx.beginPath(); ctx.moveTo(cx - 34, 208); ctx.lineTo(cx + 26, 208); ctx.lineTo(cx + 16, 192); ctx.lineTo(cx - 24, 192); ctx.closePath(); ctx.fill()
      ctx.fillStyle = "rgba(255, 228, 158, 0.9)"
      for (let k = 0; k < 3; k++) {
        ctx.beginPath(); ctx.arc(px + 54 + k * 52, 290, 10, 0, Math.PI * 2); ctx.fill()
        ctx.fillRect(px + 48 + k * 52, 298, 12, 38)
      }
      ctx.strokeStyle = "rgba(243, 214, 142, 0.7)"
      ctx.lineWidth = 3
      for (let k = 0; k < 3; k++) {
        ctx.beginPath()
        ctx.moveTo(px + 26, 128 + k * 12)
        ctx.bezierCurveTo(px + 78, 110 + k * 12, px + 126, 146 + k * 12, px + 178, 126 + k * 12)
        ctx.stroke()
      }
    }
  }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return { map }
}

function buildAuthenticForecourtAndRealSigns() {
  const fcPlasterMaps = createForecourtPlasterMaps()
  const fcPlasterMat = new THREE.MeshStandardMaterial({ map: fcPlasterMaps.map, bumpMap: fcPlasterMaps.bumpMap, bumpScale: 0.028, roughness: 0.86 })
  const fcKawaraMaps = createKawaraRoofMaps()
  const fcKawaraMat = new THREE.MeshStandardMaterial({ map: fcKawaraMaps.map, bumpMap: fcKawaraMaps.bumpMap, bumpScale: 0.05, roughness: 0.60, metalness: 0.05 })
  const fcKawaraRowMat = new THREE.MeshStandardMaterial({ color: 0xb05630, bumpMap: fcKawaraMaps.bumpMap, bumpScale: 0.04, roughness: 0.55, metalness: 0.06 })
  const fcRidgeMat = new THREE.MeshStandardMaterial({ color: 0x7a3720, bumpMap: fcKawaraMaps.bumpMap, bumpScale: 0.035, roughness: 0.52, metalness: 0.10 })
  const fcOnigawaraMat = new THREE.MeshStandardMaterial({ color: 0x3c3836, roughness: 0.48, metalness: 0.22 })
  const fcPavingMaps = createForecourtPavingMaps()
  const fcPavingMat = new THREE.MeshStandardMaterial({ map: fcPavingMaps.map, bumpMap: fcPavingMaps.bumpMap, bumpScale: 0.02, roughness: 0.88 })
  const fcCeilingMat = new THREE.MeshStandardMaterial({ map: createCofferCeilingMaps().map, roughness: 0.62, metalness: 0.10, side: THREE.DoubleSide })
  const fcWindowMaps = createLatticeWindowMaps()
  const fcWindowMat = new THREE.MeshStandardMaterial({ map: fcWindowMaps.map, bumpMap: fcWindowMaps.bumpMap, bumpScale: 0.02, roughness: 0.42, metalness: 0.28 })
  const fcMuralUbosotMat = new THREE.MeshStandardMaterial({ map: createHallMuralMaps("ubosot").map, roughness: 0.72 })
  const fcMuralWihanMat = new THREE.MeshStandardMaterial({ map: createHallMuralMaps("wihan").map, roughness: 0.72 })
  const fcAlloyBuddhaMat = new THREE.MeshStandardMaterial({ color: 0xd8a05e, roughness: 0.28, metalness: 0.72, emissive: new THREE.Color(0x2e1c08), emissiveIntensity: 0.15 })
  const fcSemaMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b2, bumpMap: lateriteGrain.bumpMap, bumpScale: 0.012, roughness: 0.72 })
  const addFcMesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    parent.add(m)
    return m
  }
  const addFcFinial = (parent: THREE.Object3D, x: number, y: number, z: number, sgn: number, alongX: boolean): void => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.15, 1.15, 7), luangPhoGoldSkinMat)
    stem.position.set(x, y + 0.42, z)
    if (alongX) stem.rotation.z = sgn * 0.50
    else stem.rotation.x = -sgn * 0.50
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.36, 7), luangPhoGoldSkinMat)
    tip.position.set(alongX ? x + sgn * 0.32 : x, y + 0.90, alongX ? z : z + sgn * 0.32)
    if (alongX) tip.rotation.z = sgn * 1.05
    else tip.rotation.x = -sgn * 1.05
    parent.add(stem, tip)
  }
  const signGrp = new THREE.Group();
  signGrp.position.set(1.65, 1.70, 9.2);
  addFcMesh(signGrp, new THREE.BoxGeometry(1.92, 0.16, 10.15), stoneDressedMat, 0, 0.08, 0);
  const signBase = createInterlockingMasonryRing({
    width: 1.45, depth: 9.8, courses: 7,
    brickLen: 0.34, brickH: 0.08, brickThick: 0.18, joint: 0.012, isLaterite: false
  });
  signBase.position.y = 0.16;
  signGrp.add(signBase);
  const baseTopY = signBase.userData.totalHeight + 0.16;
  const stuccoSocle = createBoatHullCurvedPlinth(1.32, 9.5, 0.45, 0.06, fcPlasterMat);
  stuccoSocle.position.y = baseTopY + 0.22;
  signGrp.add(stuccoSocle);
  addFcMesh(signGrp, new THREE.BoxGeometry(1.40, 0.08, 9.56), luangPhoGoldSkinMat, 0, baseTopY + 0.46, 0);
  for (const sz of [-4.45, 4.45]) {
    addFcMesh(signGrp, new THREE.BoxGeometry(0.86, 0.24, 0.86), stoneDressedMat, 0, baseTopY + 0.12, sz);
    addFcMesh(signGrp, new THREE.BoxGeometry(0.62, 0.12, 0.62), luangPhoGoldSkinMat, 0, baseTopY + 0.30, sz);
    const pil = addFcMesh(signGrp, new THREE.BoxGeometry(0.58, 3.05, 0.58), fcPlasterMat, 0, baseTopY + 1.90, sz);
    pil.name = "l2SignPilaster";
    addFcMesh(signGrp, new THREE.BoxGeometry(0.62, 0.14, 0.62), crimsonLacquerMat, 0, baseTopY + 3.30, sz);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.88, 4), luangPhoGoldSkinMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(0, baseTopY + 3.78, sz);
    cap.castShadow = true;
    signGrp.add(cap);
    addFcMesh(signGrp, new THREE.BoxGeometry(0.12, 0.16, 0.12), luangPhoGoldSkinMat, 0, baseTopY + 4.20, sz);
  }
  for (const sz of [-1.55, 1.55]) {
    addFcMesh(signGrp, new THREE.BoxGeometry(0.30, 3.05, 0.34), crimsonLacquerMat, 0.42, baseTopY + 1.90, sz);
    addFcMesh(signGrp, new THREE.BoxGeometry(0.36, 0.12, 0.40), luangPhoGoldSkinMat, 0.42, baseTopY + 3.40, sz);
  }
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 2.15, 8.35),
    [waterfrontSignMat, waterfrontSignMat, crimsonLacquerMat, crimsonLacquerMat, crimsonLacquerMat, crimsonLacquerMat]
  );
  signBoard.position.set(0, baseTopY + 2.06, 0);
  signBoard.castShadow = true;
  signGrp.add(signBoard);
  for (const dy of [-1.14, 1.14]) addFcMesh(signGrp, new THREE.BoxGeometry(0.36, 0.13, 8.62), luangPhoGoldSkinMat, 0, baseTopY + 2.06 + dy, 0);
  for (const sz of [-4.22, 4.22]) addFcMesh(signGrp, new THREE.BoxGeometry(0.36, 2.36, 0.14), luangPhoGoldSkinMat, 0, baseTopY + 2.06, sz);
  for (const sz of [-4.06, 4.06]) {
    for (const dy of [-0.96, 0.96]) {
      const ros = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 6), luangPhoGoldSkinMat);
      ros.position.set(-0.19, baseTopY + 2.06 + dy, sz);
      ros.scale.x = 0.55;
      signGrp.add(ros);
    }
  }
  const signEaveY = baseTopY + 3.36;
  const signRise = 0.52;
  const signHalfSpan = 0.88;
  const signSlopeL = Math.hypot(signHalfSpan, signRise);
  const signSlopeA = Math.atan2(signRise, signHalfSpan);
  for (const sgn of [-1, 1]) {
    const eaves = addFcMesh(signGrp, new THREE.BoxGeometry(signSlopeL + 0.12, 0.12, 9.55), fcKawaraMat, sgn * signHalfSpan * 0.5, signEaveY + signRise * 0.5, 0);
    eaves.rotation.z = -sgn * signSlopeA;
    addFcMesh(signGrp, new THREE.BoxGeometry(0.12, 0.20, 9.62), crimsonLacquerMat, sgn * (signHalfSpan + 0.04), signEaveY - 0.02, 0);
  }
  const signRidgeY = signEaveY + signRise + 0.06;
  addFcMesh(signGrp, new THREE.BoxGeometry(0.30, 0.26, 9.72), fcRidgeMat, 0, signRidgeY, 0);
  addFcMesh(signGrp, new THREE.BoxGeometry(0.16, 0.10, 9.76), luangPhoGoldSkinMat, 0, signRidgeY + 0.16, 0);
  for (const sz of [-4.78, 4.78]) {
    addFcMesh(signGrp, new THREE.BoxGeometry(0.42, 0.36, 0.20), fcOnigawaraMat, 0, signRidgeY + 0.04, sz);
    addFcFinial(signGrp, 0, signRidgeY + 0.10, sz + Math.sign(sz) * 0.06, Math.sign(sz), false);
  }
  const signCrest = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.86, 8), luangPhoGoldSkinMat);
  signCrest.position.set(0, signRidgeY + 0.55, 0);
  signGrp.add(signCrest);
  const signCrestBase = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 8), luangPhoGoldSkinMat);
  signCrestBase.position.set(0, signRidgeY + 0.22, 0);
  signGrp.add(signCrestBase);
  for (const sz of [-4.66, 4.66]) {
    const gShape = new THREE.Shape();
    gShape.moveTo(-signHalfSpan, 0);
    gShape.lineTo(signHalfSpan, 0);
    gShape.lineTo(0, signRise * 0.86);
    gShape.closePath();
    const gGeo = new THREE.ExtrudeGeometry(gShape, { depth: 0.12, bevelEnabled: false });
    gGeo.translate(0, 0, -0.06);
    const gMesh = addFcMesh(signGrp, gGeo, crimsonLacquerMat, 0, signEaveY + 0.02, sz);
    const gLeaf = addFcMesh(signGrp, new THREE.SphereGeometry(0.16, 8, 6), luangPhoGoldSkinMat, 0, signEaveY + signRise * 0.40, sz + Math.sign(sz) * 0.08);
    gLeaf.scale.set(1.0, 1.5, 0.4);
    gMesh.castShadow = true;
  }
  sceneAdd(signGrp);
  const buildSeatedBuddha = (width: number, height: number, mat: THREE.Material): THREE.Group => {
    const g = new THREE.Group()
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh => {
      const mesh = new THREE.Mesh(geo, m)
      mesh.position.set(x, y, z)
      mesh.rotation.set(rx, ry, rz)
      mesh.castShadow = true
      g.add(mesh)
      return mesh
    }
    add(new THREE.CylinderGeometry(width * 0.48, width * 0.52, height * 0.10, 18), mat, 0, height * 0.05, 0)
    const legs = add(new THREE.SphereGeometry(0.5, 16, 10), mat, 0, height * 0.20, 0)
    legs.scale.set(width * 1.02, height * 0.24, width * 0.66)
    const lap = add(new THREE.CylinderGeometry(width * 0.44, width * 0.46, height * 0.09, 16), mat, 0, height * 0.155, 0)
    lap.scale.z = 0.62
    const torso = add(new THREE.SphereGeometry(0.5, 16, 12), mat, 0, height * 0.50, 0)
    torso.scale.set(width * 0.58, height * 0.46, width * 0.34)
    const shoulder = add(new THREE.CylinderGeometry(width * 0.30, width * 0.36, height * 0.16, 12), mat, 0, height * 0.68, 0)
    shoulder.scale.z = 0.55
    const sash = add(new THREE.BoxGeometry(width * 0.10, height * 0.40, width * 0.025), hairCurlGoldMat, width * 0.07, height * 0.52, width * 0.175, 0, 0, 0.42)
    sash.castShadow = false
    const head = add(new THREE.SphereGeometry(height * 0.086, 16, 12), mat, 0, height * 0.815, 0)
    head.scale.set(0.95, 1.06, 0.95)
    const hair = add(new THREE.SphereGeometry(height * 0.090, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairCurlGoldMat, 0, height * 0.822, 0)
    hair.scale.set(0.98, 1.04, 0.98)
    add(new THREE.ConeGeometry(height * 0.030, height * 0.095, 10), hairCurlGoldMat, 0, height * 0.925, 0)
    for (const sgn of [-1, 1]) {
      const ear = add(new THREE.SphereGeometry(height * 0.024, 8, 8), mat, sgn * height * 0.080, height * 0.80, 0)
      ear.scale.set(0.55, 1.9, 0.6)
      add(new THREE.CylinderGeometry(width * 0.075, width * 0.10, height * 0.34, 8), mat, sgn * width * 0.30, height * 0.52, width * 0.06, 0, 0, sgn * 0.20)
      add(new THREE.SphereGeometry(width * 0.085, 10, 8), mat, sgn * width * 0.34, height * 0.35, width * 0.24)
    }
    add(new THREE.CylinderGeometry(width * 0.07, width * 0.075, height * 0.30, 8), mat, width * 0.34, height * 0.24, width * 0.28, 1.05, 0, 0)
    add(new THREE.BoxGeometry(width * 0.17, height * 0.035, width * 0.12), mat, width * 0.33, height * 0.185, width * 0.44)
    add(new THREE.CylinderGeometry(width * 0.065, width * 0.07, height * 0.20, 8), mat, -width * 0.12, height * 0.24, width * 0.22, 0.9, 0, 0.35)
    add(new THREE.SphereGeometry(width * 0.075, 10, 8), mat, 0, height * 0.32, width * 0.34)
    return g
  }
  const addFcColumn = (parent: THREE.Object3D, x: number, y0: number, z: number, rad: number, h: number): void => {
    addFcMesh(parent, new THREE.BoxGeometry(rad * 2.5, 0.18, rad * 2.5), whiteLimeStuccoMat, x, y0 + 0.09, z)
    addFcMesh(parent, new THREE.CylinderGeometry(rad * 1.12, rad * 1.30, 0.24, 14), luangPhoGoldSkinMat, x, y0 + 0.30, z)
    addFcMesh(parent, new THREE.CylinderGeometry(rad * 0.88, rad, h - 0.70, 16), crimsonGoldPillarMat, x, y0 + 0.42 + (h - 0.70) * 0.5, z)
    addFcMesh(parent, new THREE.TorusGeometry(rad * 0.92, 0.045, 6, 16), luangPhoGoldSkinMat, x, y0 + h - 0.34, z).rotation.x = Math.PI / 2
    addFcMesh(parent, new THREE.CylinderGeometry(rad * 1.35, rad * 0.95, 0.22, 14), whiteLimeStuccoMat, x, y0 + h - 0.20, z)
    addFcMesh(parent, new THREE.BoxGeometry(rad * 2.6, 0.12, rad * 2.6), crimsonLacquerMat, x, y0 + h - 0.04, z)
  }
  const buildForecourtHall = (hx: number, hz: number, lenX: number, widZ: number, kind: "ubosot" | "wihan"): THREE.Group => {
    const hall = new THREE.Group()
    hall.name = kind === "ubosot" ? "l2Model3Ubosot" : "l2Model3WihanKhian"
    hall.position.set(hx, 1.70, hz)
    const wallH = kind === "ubosot" ? 4.3 : 3.9
    const rise = kind === "ubosot" ? 2.95 : 2.65
    const doorW = kind === "ubosot" ? 2.35 : 2.0
    const doorH = kind === "ubosot" ? 3.0 : 2.75
    const ovX = 0.95
    const ovZ = 1.15
    const wallThick = 0.34
    const ring = createInterlockingMasonryRing({
      width: lenX + 1.9, depth: widZ + 1.9, courses: 5,
      brickLen: 0.36, brickH: 0.085, brickThick: 0.18, joint: 0.012, isLaterite: kind === "wihan"
    })
    hall.add(ring)
    const lowerPlinth = createBoatHullCurvedPlinth(lenX + 1.75, widZ + 1.75, 0.26, 0.06, fcPlasterMat)
    lowerPlinth.position.y = 0.64
    hall.add(lowerPlinth)
    const upperPlinth = createBoatHullCurvedPlinth(lenX + 1.10, widZ + 1.10, 0.34, 0.08, fcPlasterMat)
    upperPlinth.position.y = 0.94
    hall.add(upperPlinth)
    const floorY = 1.11
    for (const sgn of [-1, 1]) {
      addFcMesh(hall, new THREE.BoxGeometry(lenX + 1.78, 0.07, 0.14), stoneDressedMat, 0, 0.56, sgn * (widZ * 0.5 + 0.82))
      addFcMesh(hall, new THREE.BoxGeometry(0.14, 0.07, widZ + 1.78), stoneDressedMat, sgn * (lenX * 0.5 + 0.82), 0.56, 0)
      addFcMesh(hall, new THREE.BoxGeometry(lenX + 1.12, 0.06, 0.10), luangPhoGoldSkinMat, 0, 0.80, sgn * (widZ * 0.5 + 0.52))
    }
    addFcMesh(hall, new THREE.BoxGeometry(0.34, 0.17, 3.1), fcPlasterMat, -(lenX * 0.5 + 0.72), 0.855, 0)
    addFcMesh(hall, new THREE.BoxGeometry(0.12, 0.06, 3.2), stoneDressedMat, -(lenX * 0.5 + 0.88), 0.94, 0)
    const wallY = floorY + wallH * 0.5
    const wallLen = lenX - 0.28
    addFcMesh(hall, new THREE.BoxGeometry(wallLen, wallH, wallThick), fcPlasterMat, 0, wallY, widZ * 0.5 - wallThick * 0.5)
    addFcMesh(hall, new THREE.BoxGeometry(wallLen, wallH, wallThick), fcPlasterMat, 0, wallY, -(widZ * 0.5 - wallThick * 0.5))
    addFcMesh(hall, new THREE.BoxGeometry(wallThick, wallH, widZ), fcPlasterMat, lenX * 0.5 - wallThick * 0.5, wallY, 0)
    const frontSegW = (widZ - doorW) * 0.5
    for (const sgn of [-1, 1]) {
      addFcMesh(hall, new THREE.BoxGeometry(wallThick, wallH, frontSegW), fcPlasterMat, -(lenX * 0.5 - wallThick * 0.5), wallY, sgn * (doorW * 0.5 + frontSegW * 0.5))
      addFcMesh(hall, new THREE.BoxGeometry(0.12, 0.42, widZ), stoneDressedMat, sgn * (lenX * 0.5 + 0.04), floorY + 0.21, 0)
      addFcMesh(hall, new THREE.BoxGeometry(lenX + 0.06, 0.42, 0.12), stoneDressedMat, 0, floorY + 0.21, sgn * (widZ * 0.5 + 0.04))
    }
    addFcMesh(hall, new THREE.BoxGeometry(wallThick, wallH - doorH, doorW), fcPlasterMat, -(lenX * 0.5 - wallThick * 0.5), floorY + doorH + (wallH - doorH) * 0.5, 0)
    for (const sgn of [-1, 1]) {
      addFcMesh(hall, new THREE.BoxGeometry(0.26, wallH, 0.26), crimsonLacquerMat, sgn * (lenX * 0.5 - 0.08), wallY, widZ * 0.5 - 0.08)
      addFcMesh(hall, new THREE.BoxGeometry(0.26, wallH, 0.26), crimsonLacquerMat, sgn * (lenX * 0.5 - 0.08), wallY, -(widZ * 0.5 - 0.08))
      addFcMesh(hall, new THREE.BoxGeometry(0.20, 0.10, widZ), luangPhoGoldSkinMat, sgn * (lenX * 0.5 + 0.06), floorY + wallH - 0.25, 0)
    }
    const pilX = kind === "ubosot" ? [-1.8, 1.8] : [0]
    for (const sgn of [-1, 1]) {
      for (const px of pilX) {
        addFcMesh(hall, new THREE.BoxGeometry(0.24, wallH, 0.12), crimsonLacquerMat, px, wallY, sgn * (widZ * 0.5 + 0.04))
        addFcMesh(hall, new THREE.BoxGeometry(0.30, 0.16, 0.16), luangPhoGoldSkinMat, px, floorY + 0.36, sgn * (widZ * 0.5 + 0.05))
        addFcMesh(hall, new THREE.BoxGeometry(0.30, 0.16, 0.16), luangPhoGoldSkinMat, px, floorY + wallH - 0.42, sgn * (widZ * 0.5 + 0.05))
      }
    }
    const winXs = kind === "ubosot" ? [-3.7, 0, 3.7] : [-2.75, 2.75]
    for (const sgn of [-1, 1]) {
      for (const wx of winXs) {
        const wz = sgn * (widZ * 0.5 + 0.02)
        addFcMesh(hall, new THREE.BoxGeometry(1.24, 0.14, 0.16), whiteLimeStuccoMat, wx, floorY + 3.22, wz)
        addFcMesh(hall, new THREE.BoxGeometry(1.24, 0.14, 0.16), whiteLimeStuccoMat, wx, floorY + 1.48, wz)
        addFcMesh(hall, new THREE.BoxGeometry(0.14, 1.88, 0.16), whiteLimeStuccoMat, wx - 0.60, floorY + 2.35, wz)
        addFcMesh(hall, new THREE.BoxGeometry(0.14, 1.88, 0.16), whiteLimeStuccoMat, wx + 0.60, floorY + 2.35, wz)
        addFcMesh(hall, new THREE.BoxGeometry(1.46, 0.12, 0.24), stoneDressedMat, wx, floorY + 1.37, wz)
        addFcMesh(hall, new THREE.BoxGeometry(1.36, 0.10, 0.18), luangPhoGoldSkinMat, wx, floorY + 3.35, wz)
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.68), fcWindowMat)
        pane.position.set(wx, floorY + 2.35, sgn * (widZ * 0.5 + 0.09))
        pane.rotation.y = sgn > 0 ? 0 : Math.PI
        hall.add(pane)
      }
    }
    const rearPane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5), fcWindowMat)
    rearPane.position.set(lenX * 0.5 + 0.10, floorY + 2.5, 0)
    rearPane.rotation.y = Math.PI / 2
    hall.add(rearPane)
    addFcMesh(hall, new THREE.BoxGeometry(0.12, 1.66, 1.26), whiteLimeStuccoMat, lenX * 0.5 + 0.02, floorY + 2.5, 0).material = whiteLimeStuccoMat
    for (const dy of [-0.82, 0.82]) addFcMesh(hall, new THREE.BoxGeometry(0.10, 0.14, 1.38), luangPhoGoldSkinMat, lenX * 0.5 + 0.055, floorY + 2.5 + dy, 0)
    for (const dz of [-0.66, 0.66]) addFcMesh(hall, new THREE.BoxGeometry(0.10, 1.78, 0.12), luangPhoGoldSkinMat, lenX * 0.5 + 0.055, floorY + 2.5, dz)
    const muralMat = kind === "ubosot" ? fcMuralUbosotMat : fcMuralWihanMat
    const frontPanelZ = doorW * 0.5 + frontSegW * 0.5
    for (const sgn of [-1, 1]) {
      const frontPanel = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(2.2, frontSegW + 0.5), 2.3), muralMat)
      frontPanel.position.set(-(lenX * 0.5 + 0.03), floorY + 2.45, sgn * frontPanelZ)
      frontPanel.rotation.y = -Math.PI / 2
      hall.add(frontPanel)
      const fpW = Math.min(2.2, frontSegW + 0.5)
      for (const dy of [-1.25, 1.25]) addFcMesh(hall, new THREE.BoxGeometry(0.07, 0.10, fpW + 0.18), luangPhoGoldSkinMat, -(lenX * 0.5 + 0.02), floorY + 2.45 + dy, sgn * frontPanelZ)
      for (const dz of [-fpW * 0.5 - 0.09, fpW * 0.5 + 0.09]) addFcMesh(hall, new THREE.BoxGeometry(0.07, 2.6, 0.10), luangPhoGoldSkinMat, -(lenX * 0.5 + 0.02), floorY + 2.45, sgn * frontPanelZ + dz)
      const inner = new THREE.Mesh(new THREE.PlaneGeometry(lenX - 2.6, 2.35), muralMat)
      inner.position.set(0, floorY + 2.6, sgn * (widZ * 0.5 - wallThick - 0.02))
      inner.rotation.y = sgn > 0 ? Math.PI : 0
      hall.add(inner)
      addFcMesh(hall, new THREE.BoxGeometry(lenX - 2.4, 0.08, 0.06), luangPhoGoldSkinMat, 0, floorY + 3.82, sgn * (widZ * 0.5 - wallThick - 0.04))
    }
    const backMural = new THREE.Mesh(new THREE.PlaneGeometry(widZ - 1.7, 2.4), muralMat)
    backMural.position.set(lenX * 0.5 - wallThick - 0.015, floorY + wallH - 1.6, 0)
    backMural.rotation.y = -Math.PI / 2
    hall.add(backMural)
    addFcMesh(hall, new THREE.BoxGeometry(0.10, 0.10, doorW + 0.5), luangPhoGoldSkinMat, -(lenX * 0.5 + 0.05), floorY + doorH + 0.06, 0)
    for (const sgn of [-1, 1]) {
      addFcMesh(hall, new THREE.BoxGeometry(0.12, doorH + 0.12, 0.14), luangPhoGoldSkinMat, -(lenX * 0.5 + 0.05), floorY + doorH * 0.5, sgn * (doorW * 0.5 + 0.04))
      addFcMesh(hall, new THREE.BoxGeometry(0.10, doorH + 0.2, 0.22), crimsonLacquerMat, -(lenX * 0.5 + 0.02), floorY + doorH * 0.5, sgn * (doorW * 0.5 + 0.18))
    }
    addFcMesh(hall, new THREE.BoxGeometry(0.52, 0.09, doorW + 0.1), stoneDressedMat, -(lenX * 0.5 + 0.16), floorY - 0.04, 0)
    const leafW = doorW * 0.5 - 0.05
    for (const sgn of [-1, 1]) {
      const pivot = new THREE.Group()
      pivot.position.set(-(lenX * 0.5 - 0.20), floorY + (doorH - 0.10) * 0.5, sgn * (doorW * 0.5 - 0.04))
      pivot.rotation.y = -sgn * 1.12
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(0.10, doorH - 0.10, leafW),
        [carvedKanKhotDoorMat, carvedKanKhotDoorMat, crimsonLacquerMat, crimsonLacquerMat, crimsonLacquerMat, crimsonLacquerMat]
      )
      leaf.position.set(0, 0, -sgn * leafW * 0.5)
      leaf.castShadow = true
      pivot.add(leaf)
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 12), luangPhoGoldSkinMat)
      ring.position.set(-0.07, -0.1, -sgn * leafW * 0.72)
      ring.rotation.y = Math.PI / 2
      pivot.add(ring)
      hall.add(pivot)
    }
    for (const sgn of [-1, 1]) addFcColumn(hall, -(lenX * 0.5 + 0.26), floorY, sgn * (doorW * 0.5 + 0.50), 0.22, wallH - 0.30)
    const floor = addFcMesh(hall, new THREE.BoxGeometry(lenX - 0.78, 0.05, widZ - 0.78), fcPavingMat, 0, floorY - 0.015, 0)
    floor.receiveShadow = true
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(lenX - 0.8, widZ - 0.8), fcCeilingMat)
    ceil.position.set(0, floorY + wallH - 0.14, 0)
    ceil.rotation.x = Math.PI / 2
    hall.add(ceil)
    const colXs = kind === "ubosot" ? [-lenX * 0.16, lenX * 0.16] : [-lenX * 0.15, lenX * 0.15]
    const colR = kind === "ubosot" ? 0.22 : 0.19
    for (const cx of colXs) for (const sgn of [-1, 1]) addFcColumn(hall, cx, floorY, sgn * (widZ * 0.5 - 0.95), colR, wallH - 0.22)
    if (kind === "ubosot") {
      const altar = addFcMesh(hall, new THREE.BoxGeometry(1.9, 0.72, widZ - 2.7), crimsonLacquerMat, lenX * 0.5 - 1.35, floorY + 0.36, 0)
      altar.receiveShadow = true
      addFcMesh(hall, new THREE.BoxGeometry(2.02, 0.07, widZ - 2.58), luangPhoGoldSkinMat, lenX * 0.5 - 1.35, floorY + 0.755, 0)
      addFcMesh(hall, new THREE.BoxGeometry(1.98, 0.10, widZ - 2.6), stoneDressedMat, lenX * 0.5 - 1.35, floorY + 0.06, 0)
      const trio = [
        { z: -2.0, w: 1.45, h: 1.90, mat: luangPhoGoldSkinMat },
        { z: 0.0, w: 1.82, h: 2.56, mat: luangPhoGoldSkinMat },
        { z: 2.0, w: 1.70, h: 2.28, mat: fcAlloyBuddhaMat },
      ]
      for (const b of trio) {
        const img = buildSeatedBuddha(b.w, b.h, b.mat)
        img.position.set(lenX * 0.5 - 1.35, floorY + 0.79, b.z)
        hall.add(img)
      }
      for (const oz of [-1.0, 1.0]) {
        addFcMesh(hall, new THREE.CylinderGeometry(0.09, 0.14, 0.50, 8), luangPhoGoldSkinMat, lenX * 0.5 - 2.55, floorY + 0.25, oz)
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 8), saffronRobeMat)
        flame.position.set(lenX * 0.5 - 2.55, floorY + 0.64, oz)
        hall.add(flame)
      }
      addFcMesh(hall, new THREE.CylinderGeometry(0.24, 0.19, 0.34, 12), bronzeDarkMat, lenX * 0.5 - 2.55, floorY + 0.17, 0)
      const leafShape = new THREE.Shape()
      leafShape.moveTo(0, 0)
      leafShape.bezierCurveTo(0.20, 0.22, 0.23, 0.60, 0.12, 0.90)
      leafShape.bezierCurveTo(0.08, 1.02, 0.04, 1.10, 0, 1.18)
      leafShape.bezierCurveTo(-0.04, 1.10, -0.08, 1.02, -0.12, 0.90)
      leafShape.bezierCurveTo(-0.23, 0.60, -0.20, 0.22, 0, 0)
      const semaGeo = new THREE.ExtrudeGeometry(leafShape, { depth: 0.10, bevelEnabled: false })
      semaGeo.translate(0, 0, -0.05)
      const semaXs = [-lenX * 0.44, -lenX * 0.15, lenX * 0.15, lenX * 0.44]
      for (const sgn of [-1, 1]) {
        for (const sx of semaXs) {
          const sz = sgn * (widZ * 0.5 + 0.32)
          addFcMesh(hall, new THREE.BoxGeometry(0.42, 0.26, 0.42), whiteLimeStuccoMat, sx, floorY + 0.13, sz)
          addFcMesh(hall, new THREE.CylinderGeometry(0.14, 0.18, 0.10, 10), luangPhoGoldSkinMat, sx, floorY + 0.31, sz)
          const sema = addFcMesh(hall, semaGeo, fcSemaMat, sx, floorY + 0.36, sz)
          sema.castShadow = true
        }
      }
      addFcMesh(hall, new THREE.CylinderGeometry(0.26, 0.22, 0.16, 10), luangPhoGoldSkinMat, lenX * 0.5 - 2.9, floorY + 0.08, 0)
      for (const sgn of [-1, 1]) {
        const disc = addFcMesh(hall, new THREE.CylinderGeometry(0.11, 0.11, 0.02, 14), luangPhoGoldSkinMat, lenX * 0.5 - 2.9, floorY + 0.47, sgn * 0.18)
        disc.rotation.z = sgn * 0.5
      }
    } else {
      const altar = addFcMesh(hall, new THREE.BoxGeometry(1.55, 0.55, 3.1), crimsonLacquerMat, lenX * 0.5 - 1.15, floorY + 0.275, 0)
      altar.receiveShadow = true
      addFcMesh(hall, new THREE.BoxGeometry(1.66, 0.06, 3.2), luangPhoGoldSkinMat, lenX * 0.5 - 1.15, floorY + 0.58, 0)
      const main = buildSeatedBuddha(2.05, 2.75, luangPhoGoldSkinMat)
      main.position.set(lenX * 0.5 - 1.15, floorY + 0.61, 0)
      hall.add(main)
      for (const sgn of [-1, 1]) {
        const att = buildSeatedBuddha(0.72, 0.98, fcAlloyBuddhaMat)
        att.position.set(lenX * 0.5 - 1.05, floorY + 0.61, sgn * 1.22)
        hall.add(att)
        addFcMesh(hall, new THREE.CylinderGeometry(0.08, 0.12, 0.42, 8), luangPhoGoldSkinMat, lenX * 0.5 - 2.15, floorY + 0.21, sgn * 0.85)
      }
    }
    const wallTop = floorY + wallH
    const eaveY = wallTop - 0.10
    const halfSpanZ = widZ * 0.5 + ovZ
    const slopeRise = rise + 0.10
    const slopeL = Math.hypot(halfSpanZ, slopeRise)
    const slopeA = Math.atan2(slopeRise, halfSpanZ)
    const ridgeY = wallTop + rise
    for (const sgn of [-1, 1]) {
      const slab = addFcMesh(hall, new THREE.BoxGeometry(lenX + ovX * 2, 0.15, slopeL + 0.06), fcKawaraMat, 0, eaveY + slopeRise * 0.5, sgn * halfSpanZ * 0.5)
      slab.rotation.x = sgn * slopeA
      addFcMesh(hall, new THREE.BoxGeometry(lenX + ovX * 2 + 0.06, 0.20, 0.11), crimsonLacquerMat, 0, eaveY - 0.02, sgn * (widZ * 0.5 + ovZ))
      addFcMesh(hall, new THREE.BoxGeometry(lenX + ovX * 2, 0.05, 0.05), luangPhoGoldSkinMat, 0, eaveY + 0.10, sgn * (widZ * 0.5 + ovZ + 0.01))
    }
    const rowGeo = new THREE.CylinderGeometry(0.075, 0.075, 1, 6, 1, false, 0, Math.PI)
    rowGeo.rotateX(Math.PI / 2)
    const rowCount = Math.floor((lenX + ovX * 2 - 0.5) / 0.46)
    const rows = new THREE.InstancedMesh(rowGeo, fcKawaraRowMat, rowCount * 2)
    const rDummy = new THREE.Object3D()
    let rIdx = 0
    for (const sgn of [-1, 1]) {
      for (let k = 0; k < rowCount; k++) {
        const rx = -(lenX + ovX * 2) * 0.5 + 0.42 + k * 0.46
        rDummy.position.set(rx, eaveY + slopeRise * 0.5 + 0.085 * Math.cos(slopeA), sgn * halfSpanZ * 0.5 + sgn * 0.085 * Math.sin(slopeA))
        rDummy.rotation.set(sgn * slopeA, 0, 0)
        rDummy.scale.set(1.15, 1, slopeL - 0.18)
        rDummy.updateMatrix()
        rows.setMatrixAt(rIdx++, rDummy.matrix)
      }
    }
    rows.count = rIdx
    rows.castShadow = true
    rows.computeBoundingSphere()
    hall.add(rows)
    const rafGeo = new THREE.BoxGeometry(0.12, 0.15, ovZ + 0.62)
    const rafCount = Math.floor((lenX + ovX * 2 - 0.6) / 0.5)
    const rafters = new THREE.InstancedMesh(rafGeo, darkTimberMat, rafCount * 2)
    const fDummy = new THREE.Object3D()
    let fIdx = 0
    for (const sgn of [-1, 1]) {
      for (let k = 0; k < rafCount; k++) {
        const rx = -(lenX + ovX * 2 - 0.6) * 0.5 + 0.15 + k * 0.5
        fDummy.position.set(rx, wallTop - 0.26, sgn * (widZ * 0.5 + ovZ * 0.5 - 0.02))
        fDummy.rotation.set(0, 0, 0)
        fDummy.scale.set(1, 1, 1)
        fDummy.updateMatrix()
        rafters.setMatrixAt(fIdx++, fDummy.matrix)
      }
    }
    rafters.count = fIdx
    rafters.castShadow = true
    rafters.computeBoundingSphere()
    hall.add(rafters)
    addFcMesh(hall, new THREE.BoxGeometry(lenX + ovX * 2 + 0.28, 0.28, 0.34), fcRidgeMat, 0, ridgeY, 0)
    addFcMesh(hall, new THREE.BoxGeometry(lenX + ovX * 2 + 0.32, 0.09, 0.14), luangPhoGoldSkinMat, 0, ridgeY + 0.18, 0)
    for (const sgn of [-1, 1]) {
      const gx = sgn * (lenX * 0.5 + ovX + 0.06)
      addFcMesh(hall, new THREE.BoxGeometry(0.22, 0.50, 0.50), fcOnigawaraMat, gx, ridgeY + 0.06, 0)
      addFcFinial(hall, gx + sgn * 0.06, ridgeY + 0.14, 0, sgn, true)
      for (const sgnZ of [-1, 1]) {
        const bb = addFcMesh(hall, new THREE.BoxGeometry(0.14, 0.30, slopeL + 0.16), crimsonLacquerMat, sgn * (lenX * 0.5 + ovX - 0.03), eaveY + slopeRise * 0.5 + 0.10, sgnZ * halfSpanZ * 0.5)
        bb.rotation.x = sgnZ * slopeA
      }
    }
    const gShape = new THREE.Shape()
    gShape.moveTo(-widZ * 0.5, 0)
    gShape.lineTo(widZ * 0.5, 0)
    gShape.lineTo(0, rise * 0.9)
    gShape.closePath()
    const gGeo = new THREE.ExtrudeGeometry(gShape, { depth: 0.16, bevelEnabled: false })
    gGeo.rotateY(Math.PI / 2)
    for (const sgn of [-1, 1]) {
      const gx = sgn * (lenX * 0.5 - 0.06)
      const tympanum = addFcMesh(hall, gGeo, crimsonLacquerMat, gx, wallTop - 0.02, 0)
      tympanum.castShadow = true
      const emblem = addFcMesh(hall, new THREE.SphereGeometry(0.24, 10, 8), luangPhoGoldSkinMat, gx + sgn * 0.13, wallTop + rise * 0.38, 0)
      emblem.scale.set(0.35, 1.55, 1.0)
      addFcMesh(hall, new THREE.ConeGeometry(0.16, 0.42, 8), luangPhoGoldSkinMat, gx + sgn * 0.13, wallTop + rise * 0.62, 0).scale.set(0.5, 1, 1)
    }
    const boardMaps = createTempleNameboardMaps(kind === "ubosot" ? "พระอุโบสถ" : "พระวิหารเขียน", "วัดพนัญเชิงวรวิหาร")
    const boardMat = new THREE.MeshStandardMaterial({ map: boardMaps.map, bumpMap: boardMaps.bumpMap, bumpScale: 0.02, roughness: 0.4, metalness: 0.4 })
    const boardY = kind === "ubosot" ? floorY + doorH + 0.72 : floorY + doorH + 0.60
    const boardH = kind === "ubosot" ? 0.92 : 0.84
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, boardH, 3.35),
      [crimsonLacquerMat, boardMat, crimsonLacquerMat, crimsonLacquerMat, crimsonLacquerMat, crimsonLacquerMat]
    )
    board.position.set(-(lenX * 0.5 + 0.12), boardY, 0)
    board.castShadow = true
    hall.add(board)
    for (const dy of [-boardH * 0.5 - 0.06, boardH * 0.5 + 0.06]) addFcMesh(hall, new THREE.BoxGeometry(0.16, 0.10, 3.56), luangPhoGoldSkinMat, -(lenX * 0.5 + 0.13), boardY + dy, 0)
    for (const dz of [-1.73, 1.73]) addFcMesh(hall, new THREE.BoxGeometry(0.16, boardH + 0.22, 0.10), luangPhoGoldSkinMat, -(lenX * 0.5 + 0.13), boardY, dz)
    sceneAdd(hall)
    return hall
  };
  const ubosotHall = buildForecourtHall(9.6, 21.4, 12.4, 7.2, "ubosot");
  const viharaKhianHall = buildForecourtHall(10.6, -12.7, 11.0, 6.2, "wihan");
  const steleRoot = new THREE.Group();
  steleRoot.position.set(3.8, 1.70, 8.6);
  steleRoot.rotation.y = -Math.PI / 2;
  const st1 = createInterlockingMasonryRing({
    width: 2.6, depth: 1.7, courses: 2,
    brickLen: 0.46, brickH: 0.15, brickThick: 0.23, joint: 0.012, isLaterite: true
  });
  steleRoot.add(st1);
  const sh1 = st1.userData.totalHeight;
  const st2 = createInterlockingMasonryRing({
    width: 2.05, depth: 1.2, courses: 5,
    brickLen: 0.32, brickH: 0.076, brickThick: 0.16, joint: 0.011, isLaterite: false
  });
  st2.position.y = sh1;
  steleRoot.add(st2);
  const sh2 = sh1 + st2.userData.totalHeight;
  const lotusSocle = createBoatHullCurvedPlinth(1.75, 0.72, 0.30, 0.05, whiteLimeStuccoMat);
  lotusSocle.position.y = sh2 + 0.15;
  steleRoot.add(lotusSocle);
  const marbleSlab = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 2.15, 0.24),
    [marbleSideMat, marbleSideMat, marbleSideMat, marbleSideMat, marbleSteleFrontMat, marbleSteleFrontMat]
  );
  const slabBaseY = sh2 + 0.30;
  marbleSlab.position.y = slabBaseY + 1.075;
  marbleSlab.castShadow = true;
  marbleSlab.receiveShadow = true;
  steleRoot.add(marbleSlab);
  const capCornice1 = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.09, 0.34), marbleSideMat);
  capCornice1.position.y = slabBaseY + 2.15 + 0.045;
  const capGoldBand = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.05, 0.30), luangPhoGoldSkinMat);
  capGoldBand.position.y = slabBaseY + 2.15 + 0.115;
  const archCapShape = new THREE.Shape();
  archCapShape.moveTo(-0.70, 0);
  archCapShape.quadraticCurveTo(-0.34, 0.10, 0, 0.36);
  archCapShape.quadraticCurveTo(0.34, 0.10, 0.70, 0);
  archCapShape.closePath();
  const archCapGeo = new THREE.ExtrudeGeometry(archCapShape, { depth: 0.26, bevelEnabled: false });
  archCapGeo.translate(0, 0, -0.13);
  const archCapMesh = new THREE.Mesh(archCapGeo, marbleSideMat);
  archCapMesh.position.y = slabBaseY + 2.15 + 0.14;
  const goldTrimCrest = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), luangPhoGoldSkinMat);
  goldTrimCrest.scale.set(1.0, 1.45, 0.85);
  goldTrimCrest.position.y = slabBaseY + 2.15 + 0.53;
  steleRoot.add(capCornice1, capGoldBand, archCapMesh, goldTrimCrest);
  sceneAdd(steleRoot);
  const censer = new THREE.Group();
  censer.position.set(6.2, 1.70, 4.0);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 1.05, 18), bronzeDarkMat);
  bowl.position.y = 1.12;
  bowl.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.09, 10, 24), luangPhoGoldSkinMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.64;
  censer.add(bowl, rim);
  for (let l = 0; l < 3; l++) {
    const a = (l / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.85, 10), bronzeDarkMat);
    leg.position.set(Math.cos(a) * 0.62, 0.42, Math.sin(a) * 0.62);
    censer.add(leg);
  }
  for (let k = 0; k < 18; k++) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.72, 5), crimsonLacquerMat);
    stick.position.set((hash2(k, 1.2) - 0.5) * 0.9, 1.82, (hash2(k, 4.7) - 0.5) * 0.9);
    censer.add(stick);
  }
  sceneAdd(censer);
  return { signGrp, ubosotHall, viharaKhianHall, steleRoot, censer };
}
const forecourtRef = buildAuthenticForecourtAndRealSigns();
function buildSoiDokMakTwoStoryShrine() {
  const shrine = new THREE.Group();
  shrine.position.set(9.6, 1.70, -23.5);
  const sD = 8.4, sW = 9.8, f1H = 3.85, f2H = 3.35;
  const plinth = createInterlockingMasonryRing({
    width: sD + 1.4, depth: sW + 1.4, courses: 6,
    brickLen: 0.34, brickH: 0.08, brickThick: 0.18, joint: 0.011, isLaterite: false
  });
  shrine.add(plinth);
  const baseH = plinth.userData.totalHeight;
  const topSlab = new THREE.Mesh(new THREE.BoxGeometry(sD + 1.5, 0.12, sW + 1.5), stoneDressedMat);
  topSlab.position.y = baseH + 0.06;
  shrine.add(topSlab);
  const y0 = baseH + 0.12;
  const b1Shape = new THREE.Shape();
  b1Shape.moveTo(-sW * 0.46, 0);
  b1Shape.lineTo(sW * 0.46, 0);
  b1Shape.lineTo(sW * 0.46, f1H);
  b1Shape.lineTo(-sW * 0.46, f1H);
  b1Shape.closePath();
  const gHole = new THREE.Path();
  gHole.moveTo(-1.15, 0);
  gHole.lineTo(1.15, 0);
  gHole.lineTo(1.15, 2.75);
  gHole.lineTo(-1.15, 2.75);
  gHole.closePath();
  b1Shape.holes.push(gHole);
  const b1Geo = new THREE.ExtrudeGeometry(b1Shape, { depth: sD - 1.6, bevelEnabled: false });
  b1Geo.rotateY(Math.PI / 2);
  const body1 = new THREE.Mesh(b1Geo, whiteLimeStuccoMat);
  body1.position.set(-sD * 0.5 + 1.6, y0, 0);
  body1.castShadow = true;
  shrine.add(body1);
  const gAltar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.95, 2.6), crimsonLacquerMat);
  gAltar.position.set(1.2, y0 + 0.48, 0);
  const gBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.35, 12), luangPhoGoldSkinMat);
  gBody.position.set(1.2, y0 + 1.62, 0);
  const gHead = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), luangPhoGoldSkinMat);
  gHead.position.set(1.2, y0 + 2.45, 0);
  const gAureole = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.08, 8, 24), luangPhoGoldSkinMat);
  gAureole.rotation.y = Math.PI / 2;
  gAureole.position.set(1.32, y0 + 1.85, 0);
  shrine.add(gAltar, gBody, gHead, gAureole);
  for (const sgn of [-1, 1]) {
    const sDoor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.70, 1.10), carvedKanKhotDoorMat);
    sDoor.position.set(-sD * 0.5 + 1.54, y0 + 1.35, sgn * 1.55);
    sDoor.rotation.y = -sgn * 0.92;
    shrine.add(sDoor);
  }
  for (const wz of [-4.6, 4.6]) {
    const cWall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.15, 0.28), whiteLimeStuccoMat);
    cWall.position.set(-sD * 0.5 - 1.9, y0 + 1.07, wz);
    const cCap = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.18, 0.42), roofImperialGreenMat);
    cCap.position.set(-sD * 0.5 - 1.9, y0 + 2.22, wz);
    shrine.add(cWall, cCap);
  }
  for (const gz of [-1.95, 1.95]) {
    const gPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 3.35, 12), crimsonLacquerMat);
    gPillar.position.set(-sD * 0.5 - 3.7, y0 + 1.68, gz);
    shrine.add(gPillar);
  }
  const gateRoof = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.22, 4.9), roofImperialGreenMat);
  gateRoof.position.set(-sD * 0.5 - 3.7, y0 + 3.45, 0);
  const gateSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.88, 3.1),
    [crimsonLacquerMat, soiDokMakBoardMat, crimsonLacquerMat, crimsonLacquerMat, crimsonLacquerMat, crimsonLacquerMat]
  );
  gateSign.position.set(-sD * 0.5 - 3.85, y0 + 2.88, 0);
  shrine.add(gateRoof, gateSign);
  for (const wz of [-2.85, 2.85]) {
    const moonRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.09, 10, 24), crimsonLacquerMat);
    moonRing.rotation.y = Math.PI / 2;
    moonRing.position.set(-sD * 0.5 + 1.56, y0 + 2.05, wz);
    shrine.add(moonRing);
    for (let b = -2; b <= 2; b++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.22, 6), luangPhoGoldSkinMat);
      bar.position.set(-sD * 0.5 + 1.56, y0 + 2.05, wz + b * 0.20);
      shrine.add(bar);
    }
  }
  for (const cz of [-3.9, -1.55, 1.55, 3.9]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, f1H, 14), crimsonLacquerMat);
    col.position.set(-sD * 0.5 + 0.15, y0 + f1H * 0.5, cz);
    col.castShadow = true;
    shrine.add(col);
    const dPts = [];
    for (let s = 0; s <= 28; s++) {
      const t = s / 28, a = t * Math.PI * 5.0;
      dPts.push(new THREE.Vector3(-sD * 0.5 + 0.15 + Math.cos(a) * 0.29, y0 + 0.45 + t * (f1H - 0.95), cz + Math.sin(a) * 0.29));
    }
    shrine.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(dPts), 36, 0.055, 7, false), luangPhoGoldSkinMat));
  }
  const innerPlaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.92, 2.75),
    [crimsonLacquerMat, soiDokMakBoardMat, crimsonLacquerMat, crimsonLacquerMat, crimsonLacquerMat, crimsonLacquerMat]
  );
  innerPlaque.position.set(-sD * 0.5 + 0.02, y0 + f1H - 0.58, 0);
  shrine.add(innerPlaque);
  const anchorGrp = new THREE.Group();
  anchorGrp.position.set(-sD * 0.5 - 0.35, y0 + 0.15, -2.65);
  anchorGrp.rotation.set(0, 0.35, -0.22);
  const aShank = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.072, 1.72, 8), ironForgedMat);
  aShank.position.y = 0.86;
  const aRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 8, 16), ironForgedMat);
  aRing.position.y = 1.82;
  const aArms = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.058, 8, 16, Math.PI), ironForgedMat);
  aArms.rotation.z = Math.PI;
  aArms.position.y = 0.58;
  anchorGrp.add(aShank, aRing, aArms);
  shrine.add(anchorGrp);
  const buildSwallowtailRoof = (wX: any, wZ: any, yBase: any, riseH: any, hasTwinDragons = false) => {
    const rGrp = new THREE.Group();
    const halfZ = wZ * 0.5;
    const slopeLen = Math.hypot(wX * 0.54, riseH);
    const slopeAng = Math.atan2(riseH, wX * 0.54);
    for (const xSgn of [-1, 1]) {
      const rGeo = new THREE.BoxGeometry(slopeLen, 0.14, wZ, 12, 1, 20);
      const rp = rGeo.attributes.position;
      for (let i = 0; i < rp.count; i++) {
        const uZ = Math.abs(rp.getZ(i)) / halfZ;
        rp.setY(i, rp.getY(i) + Math.pow(uZ, 2.8) * 0.68);
      }
      rGeo.computeVertexNormals();
      const rSlope = new THREE.Mesh(rGeo, roofImperialGreenMat);
      rSlope.position.set(xSgn * wX * 0.25, yBase + riseH * 0.5, 0);
      rSlope.rotation.z = -xSgn * slopeAng;
      rSlope.castShadow = true;
      rGrp.add(rSlope);
    }
    const ridgePts = [];
    for (let i = -8; i <= 8; i++) {
      const u = i / 8;
      ridgePts.push(new THREE.Vector3(0, yBase + riseH + 0.16 + Math.pow(Math.abs(u), 2.8) * 0.86, u * halfZ * 1.04));
    }
    rGrp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ridgePts), 24, 0.14, 8, false), roofImperialGoldMat));
    if (hasTwinDragons) {
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), luangPhoGoldSkinMat);
      pearl.position.set(0, yBase + riseH + 0.56, 0);
      rGrp.add(pearl);
      for (const zSgn of [-1, 1]) {
        const drPts = [
          new THREE.Vector3(0, yBase + riseH + 0.34, zSgn * 0.65),
          new THREE.Vector3(0, yBase + riseH + 0.68, zSgn * 1.45),
          new THREE.Vector3(0, yBase + riseH + 0.38, zSgn * 2.35),
          new THREE.Vector3(0, yBase + riseH + 0.62, zSgn * 3.15)
        ];
        rGrp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(drPts), 20, 0.095, 8, false), luangPhoGoldSkinMat));
      }
    }
    return rGrp;
  };
  shrine.add(buildSwallowtailRoof(sD + 1.8, sW + 1.6, y0 + f1H - 0.25, 1.35, false));
  const y2 = y0 + f1H + 0.65;
  const b2Shape = new THREE.Shape();
  b2Shape.moveTo(-sW * 0.39, 0);
  b2Shape.lineTo(sW * 0.39, 0);
  b2Shape.lineTo(sW * 0.39, f2H);
  b2Shape.lineTo(-sW * 0.39, f2H);
  b2Shape.closePath();
  const uHole = new THREE.Path();
  uHole.moveTo(-0.95, 0);
  uHole.lineTo(0.95, 0);
  uHole.lineTo(0.95, 2.35);
  uHole.lineTo(-0.95, 2.35);
  uHole.closePath();
  b2Shape.holes.push(uHole);
  const b2Geo = new THREE.ExtrudeGeometry(b2Shape, { depth: sD * 0.72, bevelEnabled: false });
  b2Geo.rotateY(Math.PI / 2);
  const body2 = new THREE.Mesh(b2Geo, crimsonLacquerMat);
  body2.position.set(-sD * 0.31, y2, 0);
  body2.castShadow = true;
  shrine.add(body2);
  const pAltar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.82, 1.9), luangPhoGoldSkinMat);
  pAltar.position.set(0.85, y2 + 0.41, 0);
  const pRobe = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.32, 1.18, 12), saffronRobeMat);
  pRobe.position.set(0.85, y2 + 1.38, 0);
  const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), whiteLimeStuccoMat);
  pHead.position.set(0.85, y2 + 2.12, 0);
  const pCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.18, 10), luangPhoGoldSkinMat);
  pCrown.position.set(0.85, y2 + 2.32, 0);
  shrine.add(pAltar, pRobe, pHead, pCrown);
  const balRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, sW * 0.84), roofImperialGreenMat);
  balRail.position.set(-sD * 0.38, y2 + 0.42, 0);
  shrine.add(balRail);
  for (const cz of [-2.9, -1.0, 1.0, 2.9]) {
    const uCol = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, f2H, 12), crimsonLacquerMat);
    uCol.position.set(-sD * 0.36, y2 + f2H * 0.5, cz);
    shrine.add(uCol);
  }
  shrine.add(buildSwallowtailRoof(sD * 0.90, sW * 0.92, y2 + f2H - 0.15, 2.15, true));
  const lanternSilkMat = new THREE.MeshStandardMaterial({
    color: 0xe02c1e, emissive: 0xc82214, emissiveIntensity: 0.65, roughness: 0.45
  });
  for (const lz of [-3.2, -0.95, 0.95, 3.2]) {
    const lPiv = new THREE.Group();
    lPiv.position.set(-sD * 0.5 - 0.35, y0 + f1H - 0.18, lz);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), lanternSilkMat);
    globe.scale.y = 1.25;
    globe.position.y = -0.45;
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.08, 10), luangPhoGoldSkinMat);
    capTop.position.y = -0.10;
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.32, 8), luangPhoGoldSkinMat);
    tassel.position.y = -0.92;
    lPiv.add(globe, capTop, tassel);
    shrine.add(lPiv);
    swayingChineseLanterns.push({ grp: lPiv, phase: lz });
  }
  sceneAdd(shrine);
  return shrine;
}
const shrine = buildSoiDokMakTwoStoryShrine();
function buildWaterfrontAndMasterpieceRedHeadJunk() {
  const wf = new THREE.Group();
  const latWall = createInterlockingMasonryRing({
    width: 1.5, depth: 58.0, courses: 5,
    brickLen: 0.52, brickH: 0.19, brickThick: 0.28, joint: 0.015, isLaterite: true
  });
  latWall.position.set(0.35, -0.45, 0);
  wf.add(latWall);
  const brickWall = createInterlockingMasonryRing({
    width: 1.36, depth: 57.8, courses: 13,
    brickLen: 0.36, brickH: 0.078, brickThick: 0.18, joint: 0.012, isLaterite: false
  });
  brickWall.position.set(0.38, -0.45 + latWall.userData.totalHeight, 0);
  wf.add(brickWall);
  const topY = -0.45 + latWall.userData.totalHeight + brickWall.userData.totalHeight;
  const coping = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.12, 58.1), whiteLimeStuccoMat);
  coping.position.set(0.38, topY + 0.06, 0);
  coping.receiveShadow = true;
  wf.add(coping);
  for (let s = 0; s < 6; s++) {
    const ghatStep = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 6.8), stoneDressedMat);
    ghatStep.position.set(-0.35 - s * 0.44, topY - s * 0.22, 4.0);
    ghatStep.receiveShadow = true;
    wf.add(ghatStep);
  }
  const pontoon = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.38, 9.2), teakPlankMat);
  pontoon.position.set(-5.6, 0.24, 4.0);
  pontoon.castShadow = true;
  pontoon.receiveShadow = true;
  pierDrop.add(pontoon);
  for (const sgn of [-1, 1]) {
    const sSlope = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.12, 8.8), roofTerracottaTileMat);
    sSlope.position.set(-5.6 + sgn * 1.18, 4.08, 4.0);
    sSlope.rotation.z = -sgn * 0.58;
    sSlope.castShadow = true;
    pierDrop.add(sSlope);
  }
  const sRidge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.20, 9.1), luangPhoGoldSkinMat);
  sRidge.position.set(-5.6, 4.86, 4.0);
  pierDrop.add(sRidge);
  for (const [px, pz] of [[-7.3, 0.3], [-7.3, 7.7], [-3.9, 0.3], [-3.9, 7.7]]) {
    const pCol = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.15, 10), crimsonLacquerMat);
    pCol.position.set(px, 1.78, pz);
    pierDrop.add(pCol);
  }
  sceneAdd(wf);
  const ship = new THREE.Group();
  const hullL = 21.4;
  const beam = 5.6;
  const stCount = 32, prCount = 20;
  const verts = [], uvs = [], cols = [], indices = [];
  const cTeak = new THREE.Color(0x784c2d);
  const cRedBow = new THREE.Color(0xb2241a);
  const cWhiteBand = new THREE.Color(0xf0eadc);
  const cBlackWale = new THREE.Color(0x23211f);
  const cCrimsonStern = new THREE.Color(0x8e1d15);
  const tmpC = new THREE.Color();
  function junkSection(u: any, v: any) {
    const x = (u - 0.5) * hullL;
    const bowTap = u > 0.56 ? 0.42 + 0.58 * Math.cos(((u - 0.56) / 0.44) * (Math.PI * 0.46)) : 1.0;
    const sternTap = u < 0.32 ? 0.68 + 0.32 * Math.sin((u / 0.32) * (Math.PI * 0.5)) : 1.0;
    const halfB = (beam * 0.5) * bowTap * sternTap;
    const sternRise = Math.pow(Math.max(0, 0.44 - u) / 0.44, 1.75) * 2.15;
    const bowRise = Math.pow(Math.max(0, u - 0.56) / 0.44, 1.55) * 1.48;
    const sheerY = 1.92 + sternRise + bowRise;
    const keelY = -1.38 + Math.pow(Math.max(0, u - 0.78) / 0.22, 1.65) * 1.25;
    const side = v < 0.5 ? -1 : 1;
    const s = Math.abs(v - 0.5) * 2.0;
    const flare = u > 0.68 && s > 0.65 ? 1.0 + (u - 0.68) * (s - 0.65) * 0.85 : 1.0;
    const wCurve = Math.sin(s * (Math.PI * 0.5)) * flare;
    return {
      x,
      y: keelY + Math.pow(s, 0.84) * (sheerY - keelY),
      z: side * halfB * wCurve,
      s,
      u,
      sheerY
    };
  }
  for (let iu = 0; iu <= stCount; iu++) {
    const u = iu / stCount;
    for (let iv = 0; iv <= prCount; iv++) {
      const v = iv / prCount;
      const p = junkSection(u, v);
      verts.push(p.x, p.y, p.z);
      uvs.push(u * 6, v * 4);
      if (u > 0.72 && p.s > 0.48) {
        tmpC.copy(cRedBow);
      } else if (u < 0.24 && p.s > 0.56) {
        tmpC.copy(cCrimsonStern);
      } else if (p.s > 0.86) {
        tmpC.copy(cWhiteBand);
      } else if (p.s > 0.73) {
        tmpC.copy(cBlackWale);
      } else {
        tmpC.copy(cTeak);
      }
      cols.push(tmpC.r, tmpC.g, tmpC.b);
    }
  }
  for (let iu = 0; iu < stCount; iu++) {
    for (let iv = 0; iv < prCount; iv++) {
      const a = iu * (prCount + 1) + iv;
      const b = a + (prCount + 1);
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hullGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  hullGeo.setIndex(indices);
  hullGeo.computeVertexNormals();
  const hullMesh = new THREE.Mesh(
    hullGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      bumpMap: teakMaps.bumpMap,
      bumpScale: 0.022,
      roughness: 0.72,
      side: THREE.DoubleSide
    })
  );
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  ship.add(hullMesh);
  for (const side of [-1, 1]) {
    for (const sf of [0.56, 0.74, 0.96]) {
      const pts = [];
      for (let iu = 0; iu <= 26; iu++) {
        const p = junkSection(iu / 26, 0.5 + side * 0.5 * sf);
        pts.push(new THREE.Vector3(p.x, p.y, p.z + side * 0.032));
      }
      const wale = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, sf > 0.9 ? 0.072 : 0.055, 6, false),
        sf > 0.9 ? luangPhoGoldSkinMat : darkTimberMat
      );
      wale.castShadow = true;
      ship.add(wale);
    }
  }
  for (const side of [-1, 1]) {
    const pBow = junkSection(0.86, 0.5 + side * 0.39);
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(pBow.x, pBow.y, pBow.z + side * 0.03);
    eyeGrp.rotation.y = side * 0.32;
    const goldRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 8, 20), luangPhoGoldSkinMat);
    goldRim.scale.set(1.35, 0.85, 1.0);
    const sclera = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.05, 18), whiteLimeStuccoMat);
    sclera.rotation.x = Math.PI / 2;
    sclera.scale.set(1.35, 1.0, 0.85);
    const pupil = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.07, 16), ironForgedMat);
    pupil.rotation.x = Math.PI / 2;
    pupil.position.set(0.06, -0.02, side * 0.015);
    eyeGrp.add(goldRim, sclera, pupil);
    ship.add(eyeGrp);
  }
  const pBowEnd = junkSection(1.0, 1.0);
  const bowTransom = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.25, Math.abs(pBowEnd.z) * 1.92), crimsonLacquerMat);
  bowTransom.position.set(hullL * 0.495, 2.35, 0);
  bowTransom.rotation.z = -0.28;
  ship.add(bowTransom);
  const sternTransom = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.85, 3.55), crimsonLacquerMat);
  sternTransom.position.set(-hullL * 0.49, 2.25, 0);
  const sternGoldDragonPanel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.05, 3.42), luangPhoGoldSkinMat);
  sternGoldDragonPanel.position.set(-hullL * 0.495, 3.85, 0);
  ship.add(sternTransom, sternGoldDragonPanel);
  const rudderGrp = new THREE.Group();
  rudderGrp.position.set(-hullL * 0.525, 0.45, 0);
  rudderGrp.rotation.z = -0.12;
  const rStock = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.4, 10), darkTimberMat);
  rStock.position.set(0.35, 0.8, 0);
  const rBlade = new THREE.Mesh(new THREE.BoxGeometry(1.35, 3.5, 0.12), darkTimberMat);
  rBlade.position.set(-0.25, -0.15, 0);
  rudderGrp.add(rStock, rBlade);
  ship.add(rudderGrp);
  const deckShape = new THREE.Shape();
  for (let iu = 0; iu <= 26; iu++) {
    const p = junkSection(iu / 26, 0.88);
    if (iu === 0) deckShape.moveTo(p.x, p.z);
    else deckShape.lineTo(p.x, p.z);
  }
  for (let iu = 26; iu >= 0; iu--) {
    const p = junkSection(iu / 26, 0.12);
    deckShape.lineTo(p.x, p.z);
  }
  deckShape.closePath();
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.10, bevelEnabled: false });
  deckGeo.rotateX(Math.PI / 2);
  const mainDeck = new THREE.Mesh(deckGeo, teakPlankMat);
  mainDeck.position.set(0, 1.92, 0);
  mainDeck.receiveShadow = true;
  ship.add(mainDeck);
  for (const hx of [-1.8, 2.2]) {
    const coaming = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 1.85), darkTimberMat);
    coaming.position.set(hx, 2.04, 0);
    ship.add(coaming);
    for (let sx = -0.9; sx <= 0.9; sx += 0.22) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.72), teakPlankMat);
      bar.position.set(hx + sx, 2.18, 0);
      ship.add(bar);
    }
  }
  const jarGlazeMat = new THREE.MeshStandardMaterial({ color: 0x4d2d1c, roughness: 0.30, metalness: 0.12 });
  for (const [jx, jz] of [[0.2, -1.65], [0.7, -1.60], [0.2, 1.65], [-3.8, 1.55]]) {
    const jar = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), jarGlazeMat);
    jar.scale.y = 1.28;
    jar.position.set(jx, 2.18, jz);
    ship.add(jar);
  }
  const windlass = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 10), darkTimberMat);
  windlass.rotation.x = Math.PI / 2;
  windlass.position.set(7.6, 2.55, 0);
  ship.add(windlass);
  for (const sgn of [-1, 1]) {
    const cathead = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.15), darkTimberMat);
    cathead.position.set(8.6, 2.95, sgn * 1.55);
    const aShank = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.45, 8), ironForgedMat);
    aShank.position.set(8.6, 1.85, sgn * 2.02);
    const aFluke = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.045, 8, 14, Math.PI), ironForgedMat);
    aFluke.rotation.z = Math.PI;
    aFluke.position.set(8.6, 1.42, sgn * 2.02);
    ship.add(cathead, aShank, aFluke);
  }
  const sternCastle = new THREE.Group();
  const cabin1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.68, 3.45), teakPlankMat);
  cabin1.position.set(-6.8, 2.75, 0);
  cabin1.castShadow = true;
  const cabin2 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.45, 2.85), crimsonLacquerMat);
  cabin2.position.set(-7.6, 4.30, 0);
  cabin2.castShadow = true;
  sternCastle.add(cabin1, cabin2);
  const scRoof = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.14, 3.35), roofImperialGreenMat);
  scRoof.position.set(-7.6, 5.10, 0);
  const scRidge = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.18, 0.18), luangPhoGoldSkinMat);
  scRidge.position.set(-7.6, 5.24, 0);
  sternCastle.add(scRoof, scRidge);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.07, 0.08), luangPhoGoldSkinMat);
    rail.position.set(-7.5, 3.92, side * 1.66);
    sternCastle.add(rail);
    for (let bx = -9.4; bx <= -5.5; bx += 0.38) {
      const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.45, 6), crimsonLacquerMat);
      bal.position.set(bx, 3.68, side * 1.66);
      sternCastle.add(bal);
    }
    const sLantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xe83222, emissive: 0xc82214, emissiveIntensity: 1.1, roughness: 0.4 })
    );
    sLantern.scale.y = 1.28;
    sLantern.position.set(-9.75, 4.65, side * 1.25);
    sternCastle.add(sLantern);
  }
  ship.add(sternCastle);
  const rigGrp = new THREE.Group();
  function buildJunkMastAndRig(p: any): any {
    const { mx, deckY, mastH, rakeZ = 0, hullHalfW, shroudPairs, sailW, sailH, battens, sailTex } = p;
    const mGrp = new THREE.Group();
    mGrp.position.set(mx, deckY, 0);
    mGrp.rotation.z = rakeZ;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.21, mastH, 14), darkTimberMat);
    mast.position.y = mastH * 0.5;
    mast.castShadow = true;
    mGrp.add(mast);
    for (let wy = 1.1; wy < mastH * 0.85; wy += 1.5) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.20 - (wy / mastH) * 0.07, 0.20 - (wy / mastH) * 0.07, 0.065, 12), ironForgedMat);
      band.position.y = wy;
      mGrp.add(band);
    }
    const topY = mastH * 0.84;
    for (const side of [-1, 1]) {
      const sTop = new THREE.Vector3(0, topY, side * 0.14);
      const bots = [];
      for (let s = 0; s < shroudPairs; s++) {
        const sx = (s - (shroudPairs - 1) * 0.5) * 0.56;
        const sz = side * (hullHalfW + 0.16);
        for (const dy of [0.22, 0.46]) {
          const de = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 10), darkTimberMat);
          de.rotation.z = Math.PI / 2;
          de.position.set(sx, dy, sz);
          mGrp.add(de);
        }
        const bp = new THREE.Vector3(sx, 0.48, sz);
        bots.push(bp);
        mGrp.add(createRopeOrBeam(bp, sTop, 0.016, hempRopeMat));
      }
      for (let r = 1; r < 14; r++) {
        const f = r / 14;
        const p0 = bots[0].clone().lerp(sTop, f);
        const p1 = bots[bots.length - 1].clone().lerp(sTop, f);
        if (p0.distanceTo(p1) > 0.12) mGrp.add(createRopeOrBeam(p0, p1, 0.008, hempRopeMat));
      }
    }
    const sGrp = new THREE.Group();
    sGrp.position.set(0.20, mastH * 0.49, 0.22);
    sGrp.rotation.y = 0.26;
    const segX = 16, segY = 18;
    const sGeo = new THREE.PlaneGeometry(sailW, sailH, segX, segY);
    const sPos = sGeo.attributes.position;
    const baseZ = new Float32Array(sPos.count);
    for (let i = 0; i < sPos.count; i++) {
      const u = sPos.getX(i) / sailW + 0.5;
      const v = sPos.getY(i) / sailH + 0.5;
      const topCurve = v > 0.58 ? Math.cos(((v - 0.58) / 0.42) * 0.85) : 1.0;
      sPos.setX(i, sPos.getX(i) * topCurve);
      const scallop = Math.abs(Math.sin(v * (battens - 1) * Math.PI)) * 0.068;
      const belly = Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.92) * (sailW * 0.19) + scallop;
      sPos.setZ(i, belly);
      baseZ[i] = belly;
    }
    sGeo.computeVertexNormals();
    const sailMesh = new THREE.Mesh(
      sGeo,
      new THREE.MeshStandardMaterial({ map: sailTex, side: THREE.DoubleSide, roughness: 0.85 })
    );
    sailMesh.castShadow = true;
    sGrp.add(sailMesh);
    billowingJunkMeshes.push({ geo: sGeo, baseZ, amp: 0.05 });
    const euphroePos = new THREE.Vector3(-sailW * 0.66, -sailH * 0.22, 0.25);
    const euphroeBlock = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.32, 0.08), darkTimberMat);
    euphroeBlock.position.copy(euphroePos);
    sGrp.add(euphroeBlock);
    for (let b = 0; b < battens; b++) {
      const v = b / (battens - 1);
      const yL = (v - 0.5) * sailH;
      const topCurve = v > 0.58 ? Math.cos(((v - 0.58) / 0.42) * 0.85) : 1.0;
      const bw = sailW * topCurve * 1.05;
      const zMid = Math.sin(v * Math.PI * 0.92) * (sailW * 0.13);
      const bPts = [
        new THREE.Vector3(-bw * 0.5, yL, 0.04),
        new THREE.Vector3(0, yL, zMid + 0.04),
        new THREE.Vector3(bw * 0.5, yL, 0.04)
      ];
      const batten = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bPts), 12, b === 0 || b === battens - 1 ? 0.048 : 0.030, 6, false),
        teakPlankMat
      );
      sGrp.add(batten);
      sGrp.add(createRopeOrBeam(bPts[0], euphroePos, 0.0085, hempRopeMat));
    }
    sGrp.add(createRopeOrBeam(euphroePos, new THREE.Vector3(-sailW * 0.88, -sailH * 0.62, -0.7), 0.016, hempRopeMat));
    const pennant = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.36), crimsonLacquerMat);
    pennant.position.set(-1.1, mastH + 0.12, 0);
    mGrp.add(pennant, sGrp);
    return mGrp;
  }
  rigGrp.add(buildJunkMastAndRig({
    mx: 0.4, deckY: 1.92, mastH: 14.8, rakeZ: 0.02, hullHalfW: 2.65,
    shroudPairs: 5, sailW: 6.8, sailH: 8.6, battens: 8, sailTex: junkCrimsonSailMap
  }));
  rigGrp.add(buildJunkMastAndRig({
    mx: 6.4, deckY: 2.15, mastH: 11.2, rakeZ: -0.14, hullHalfW: 2.05,
    shroudPairs: 4, sailW: 4.8, sailH: 6.0, battens: 7, sailTex: junkCrimsonSailMap
  }));
  rigGrp.add(buildJunkMastAndRig({
    mx: -6.8, deckY: 3.55, mastH: 8.2, rakeZ: 0.08, hullHalfW: 1.68,
    shroudPairs: 3, sailW: 3.6, sailH: 4.5, battens: 6, sailTex: junkOchreSailMap
  }));
  ship.add(rigGrp);
  shipPlace.add(ship);

  return { ship, wf };
}
const junkBuild = buildWaterfrontAndMasterpieceRedHeadJunk();
  const ship = junkBuild.ship;
  const wf = junkBuild.wf;
{
  const treeMats = { darkTimberMat } as unknown as LandmarkMaterials;
  addBanyanCanopy(site, 23.1, 1.70, 24.9, treeMats, 0.30, "banyan");
  addBanyanCanopy(site, 38.6, 1.70, 19.4, treeMats, 0.38, "banyan");
  addBanyanCanopy(site, 17.8, 1.70, -26.2, treeMats, 0.36, "banyan");
}
  // ===== Researched real-site additions: pad skirt, lower ghat steps, 3 Chinese shrines, fish pier, monastery context =====
  const padX0 = 0.2
  const padX1 = 42.5
  const padZ0 = -29.6
  const padZ1 = 27.4
  const padW = padX1 - padX0
  const padD = padZ1 - padZ0
  const padCx = (padX0 + padX1) * 0.5
  const padCz = (padZ0 + padZ1) * 0.5
  const minLocal = l2TerrainMin(toLocalX(padX0), toLocalX(padX1), toLocalZ(padZ0), toLocalZ(padZ1), 1.6) - 0.55
  const bottomModelY = localToSiteModelY(minLocal)
  const earthMat = new THREE.MeshStandardMaterial({ color: 0x5a4531, roughness: 0.96 })
  const earthTopMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 })
  const leafAddMat = new THREE.MeshStandardMaterial({ color: 0x3d5c2a, roughness: 0.88 })
  const flowerPinkMat = new THREE.MeshStandardMaterial({ color: 0xd85a8a, roughness: 0.7 })
  const flowerGoldMat = new THREE.MeshStandardMaterial({ color: 0xe6b34a, roughness: 0.7 })
  const checkerBlackMat = new THREE.MeshStandardMaterial({ color: 0x1c1b1a, roughness: 0.5 })
  const checkerWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.55 })
  const glassAddMat = new THREE.MeshStandardMaterial({ color: 0x9fc4cf, roughness: 0.16, metalness: 0.28, transparent: true, opacity: 0.55 })
  const additionsRoot = new THREE.Group()
  additionsRoot.name = "l2Model3SiteAdditions"
  site.add(additionsRoot)
  const extraParts = new THREE.Group()
  extraParts.name = "l2Model3Monastery"
  additionsRoot.add(extraParts)
  const riverAdditions = new THREE.Group()
  riverAdditions.name = "l2Model3RiverfrontAdditions"
  additionsRoot.add(riverAdditions)

  const addBox = (parent: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, cast = true, receive = true): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
    m.position.set(x, y, z)
    m.castShadow = cast
    m.receiveShadow = receive
    parent.add(m)
    return m
  }

  const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(padW, 1.62 - bottomModelY, padD), earthMat)
  baseSlab.position.set(padCx, (1.62 + bottomModelY) * 0.5, padCz)
  baseSlab.receiveShadow = true
  additionsRoot.add(baseSlab)
  const rimT = 0.42
  const skirtH = 1.7 - 1.62
  const skirtY = 1.62 + skirtH * 0.5
  addBox(additionsRoot, earthMat, padW, skirtH, rimT, padCx, skirtY, padZ0 + rimT * 0.5, false, true)
  addBox(additionsRoot, earthMat, padW, skirtH, rimT, padCx, skirtY, padZ1 - rimT * 0.5, false, true)
  addBox(additionsRoot, earthMat, rimT, skirtH, padD, padX1 - rimT * 0.5, skirtY, padCz, false, true)
  addBox(additionsRoot, earthMat, rimT, skirtH, padD, padX0 + rimT * 0.5, skirtY, padCz, false, true)

  const surfGeo = new THREE.PlaneGeometry(padW, padD, 44, 62)
  surfGeo.rotateX(-Math.PI / 2)
  const sPos = surfGeo.attributes.position
  const sCol = new Float32Array(sPos.count * 3)
  const cStone = new THREE.Color(0xa99a84)
  const cBrick = new THREE.Color(0x9b6e55)
  const cLawn = new THREE.Color(0x4b6234)
  const tmpCol = new THREE.Color()
  for (let i = 0; i < sPos.count; i++) {
    const sx = sPos.getX(i) + padCx
    const sz = sPos.getZ(i) + padCz
    sPos.setX(i, sx)
    sPos.setZ(i, sz)
    sPos.setY(i, 1.7)
    const n = fbm(sx * 0.35, sz * 0.35, 3)
    if (sx > 0.2 && sx < 41.5 && sz > -28.5 && sz < 26.5) tmpCol.copy(cStone).lerp(cBrick, n * 0.4)
    else tmpCol.copy(cLawn).lerp(cStone, n * 0.22)
    sCol[i * 3] = tmpCol.r
    sCol[i * 3 + 1] = tmpCol.g
    sCol[i * 3 + 2] = tmpCol.b
  }
  surfGeo.setAttribute("color", new THREE.BufferAttribute(sCol, 3))
  surfGeo.computeVertexNormals()
  const surfMesh = new THREE.Mesh(surfGeo, earthTopMat)
  surfMesh.receiveShadow = true
  additionsRoot.add(surfMesh)

  const kerbPts: Array<[number, number, number, number]> = []
  for (let kx = padX0 + 1.0; kx <= padX1 - 0.6; kx += 1.3) {
    kerbPts.push([kx, 1.74, padZ0 + 0.2, 1.06])
    kerbPts.push([kx, 1.74, padZ1 - 0.2, 1.06])
  }
  for (let kz = padZ0 + 0.9; kz <= padZ1 - 0.8; kz += 1.3) {
    kerbPts.push([padX1 - 0.2, 1.74, kz, 0.34])
  }
  const kerbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), stoneDressedMat, kerbPts.length)
  const kDummy = new THREE.Object3D()
  kerbPts.forEach(([kx, ky, kz, ksize], ki) => {
    const alongX = Math.abs(kx - (padX1 - 0.2)) > 0.01
    kDummy.position.set(kx, ky, kz)
    kDummy.scale.set(alongX ? ksize : 0.34, 0.22, alongX ? 0.34 : ksize)
    kDummy.updateMatrix()
    kerbInst.setMatrixAt(ki, kDummy.matrix)
  })
  kerbInst.count = kerbPts.length
  kerbInst.receiveShadow = true
  additionsRoot.add(kerbInst)

  // Paved approach lanes and parking apron
  addBox(extraParts, stoneDressedMat, 4.2, 0.05, 6.2, 40.2, 1.735, 4.0, false, true)
  addBox(extraParts, stoneDressedMat, 19.0, 0.05, 2.4, 32.2, 1.735, -10.6, false, true)
  addBox(extraParts, stoneDressedMat, 2.4, 0.05, 11.5, 19.4, 1.735, 21.9, false, true)
  addBox(extraParts, stoneDressedMat, 15.5, 0.05, 5.4, 33.2, 1.735, 23.8, false, true)

  // Detailed forecourt paving, lamps, benches and planters around the sign, ubosot and wihan khian
  const fcPaveMaps = createForecourtPavingMaps()
  fcPaveMaps.map.repeat.set(3.4, 2.0)
  fcPaveMaps.bumpMap.repeat.set(3.4, 2.0)
  const fcPaveMat = new THREE.MeshStandardMaterial({ map: fcPaveMaps.map, bumpMap: fcPaveMaps.bumpMap, bumpScale: 0.018, roughness: 0.88 })
  addBox(extraParts, fcPaveMat, 14.5, 0.05, 3.2, 9.75, 1.745, 14.9, false, true)
  addBox(extraParts, fcPaveMat, 6.9, 0.05, 3.2, 4.6, 1.745, 4.0, false, true)
  addBox(extraParts, fcPaveMat, 2.6, 0.05, 10.9, 2.1, 1.745, 11.15, false, true)
  addBox(extraParts, fcPaveMat, 1.9, 0.05, 9.6, 3.9, 1.745, -12.7, false, true)
  const lampGlowMat = new THREE.MeshStandardMaterial({ color: 0xffd88a, emissive: 0xffb24a, emissiveIntensity: 0.85, roughness: 0.42 })
  const addForecourtLamp = (lx: number, lz: number): void => {
    addBox(extraParts, stoneDressedMat, 0.46, 0.22, 0.46, lx, 1.81, lz, true, true)
    addBox(extraParts, luangPhoGoldSkinMat, 0.36, 0.08, 0.36, lx, 1.96, lz, true, true)
    addBox(extraParts, teakPlankMat, 0.14, 1.85, 0.14, lx, 2.92, lz, true, true)
    addBox(extraParts, crimsonLacquerMat, 0.46, 0.10, 0.46, lx, 3.86, lz, true, true)
    addBox(extraParts, lampGlowMat, 0.34, 0.42, 0.34, lx, 4.12, lz, false, false)
    for (const sgn of [-1, 1]) {
      addBox(extraParts, crimsonLacquerMat, 0.05, 0.50, 0.05, lx + sgn * 0.20, 4.12, lz + 0.20, false, false)
      addBox(extraParts, crimsonLacquerMat, 0.05, 0.50, 0.05, lx + sgn * 0.20, 4.12, lz - 0.20, false, false)
    }
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.36, 4), crimsonLacquerMat)
    cap.rotation.y = Math.PI / 4
    cap.position.set(lx, 4.52, lz)
    cap.castShadow = true
    extraParts.add(cap)
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), luangPhoGoldSkinMat)
    knob.position.set(lx, 4.74, lz)
    extraParts.add(knob)
  }
  addForecourtLamp(3.6, 16.2)
  addForecourtLamp(3.4, 13.3)
  addForecourtLamp(4.1, -7.3)
  addForecourtLamp(17.6, 15.9)
  for (const [bx, bz] of [[4.9, 15.35], [2.6, -14.8]] as Array<[number, number]>) {
    addBox(extraParts, stoneDressedMat, 0.16, 0.42, 0.52, bx - 0.62, 1.98, bz, true, false)
    addBox(extraParts, stoneDressedMat, 0.16, 0.42, 0.52, bx + 0.62, 1.98, bz, true, false)
    for (let sl = 0; sl < 3; sl++) addBox(extraParts, teakPlankMat, 1.62, 0.06, 0.16, bx, 2.22, bz - 0.20 + sl * 0.20, true, true)
    addBox(extraParts, teakPlankMat, 1.62, 0.06, 0.14, bx, 2.52, bz - 0.26, true, true)
    addBox(extraParts, teakPlankMat, 1.62, 0.06, 0.14, bx, 2.72, bz - 0.30, true, true)
  }
  const addPlanter = (px: number, pz: number, sc = 1): void => {
    addBox(extraParts, stoneDressedMat, 0.72 * sc, 0.34 * sc, 0.72 * sc, px, 1.87, pz, true, true)
    addBox(extraParts, new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 1 }), 0.60 * sc, 0.10 * sc, 0.60 * sc, px, 2.08 * (sc === 1 ? 1 : 0.9), pz, false, true)
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.30 * sc, 0), leafAddMat)
    bush.position.set(px, 2.32 * (sc === 1 ? 1 : 0.92), pz)
    bush.scale.y = 0.82
    bush.castShadow = true
    extraParts.add(bush)
    for (let f = 0; f < 4; f++) {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.075 * sc, 6, 5), f % 2 === 0 ? flowerPinkMat : flowerGoldMat)
      const a = (f / 4) * Math.PI * 2 + 0.4
      fl.position.set(px + Math.cos(a) * 0.19 * sc, 2.44 * (sc === 1 ? 1 : 0.92), pz + Math.sin(a) * 0.19 * sc)
      extraParts.add(fl)
    }
  }
  addPlanter(1.3, 17.8, 1.0)
  addPlanter(1.3, 25.2, 1.0)
  addPlanter(3.25, 4.0, 0.85)
  addPlanter(3.7, -7.6, 0.85)
  addPlanter(13.6, 16.05, 0.8)

  // East boundary wall with entrance gate + north/south boundary walls
  const wallZMid = 1.7 + 0.9
  addBox(extraParts, whiteLimeStuccoMat, 0.5, 1.8, 29.5, 42.2, wallZMid, -14.25, true, true)
  addBox(extraParts, whiteLimeStuccoMat, 0.5, 1.8, 19.5, 42.2, wallZMid, 17.25, true, true)
  addBox(extraParts, roofTerracottaTileMat, 0.72, 0.14, 29.7, 42.2, 1.7 + 1.86, -14.25, true, true)
  addBox(extraParts, roofTerracottaTileMat, 0.72, 0.14, 19.7, 42.2, 1.7 + 1.86, 17.25, true, true)
  for (const gz of [0.35, 7.65]) {
    addBox(extraParts, stoneDressedMat, 1.0, 0.5, 1.0, 42.2, 1.95, gz, true, true)
    addBox(extraParts, whiteLimeStuccoMat, 0.78, 2.6, 0.78, 42.2, 3.5, gz, true, true)
    addBox(extraParts, luangPhoGoldSkinMat, 0.95, 0.24, 0.95, 42.2, 4.92, gz, true, true)
  }
  const gateSignMaps = createTempleNameboardMaps('วัดพนัญเชิงวรวิหาร', 'พระอารามหลวง ยินดีต้อนรับ')
  const gateSignMat = new THREE.MeshStandardMaterial({ map: gateSignMaps.map, bumpMap: gateSignMaps.bumpMap, bumpScale: 0.02, roughness: 0.4, metalness: 0.35 })
  const gateSign = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.0, 5.8), [gateSignMat, crimsonLacquerMat, crimsonLacquerMat, crimsonLacquerMat, crimsonLacquerMat, crimsonLacquerMat])
  gateSign.position.set(42.2, 5.45, 4.0)
  gateSign.castShadow = true
  extraParts.add(gateSign)
  addBox(extraParts, whiteLimeStuccoMat, 26.0, 1.8, 0.44, 29.0, wallZMid, -29.25, true, true)
  addBox(extraParts, roofTerracottaTileMat, 26.2, 0.14, 0.66, 29.0, 1.7 + 1.86, -29.25, true, true)
  addBox(extraParts, whiteLimeStuccoMat, 30.0, 1.8, 0.44, 27.0, wallZMid, 27.05, true, true)
  addBox(extraParts, roofTerracottaTileMat, 30.2, 0.14, 0.66, 27.0, 1.7 + 1.86, 27.05, true, true)

  // Lower ghat flight continuing the model-3 steps down to the live water surface
  const ghatGeo = new THREE.BoxGeometry(1, 1, 1)
  const ghatM: THREE.Matrix4[] = []
  for (let gs = 6; gs <= 21; gs++) {
    const gm = new THREE.Object3D()
    gm.position.set(-0.35 - gs * 0.44, 1.745 - gs * 0.22, 4.0)
    gm.scale.set(0.46, 0.22, 6.8)
    gm.updateMatrix()
    ghatM.push(gm.matrix.clone())
  }
  const ghatInst = new THREE.InstancedMesh(ghatGeo, stoneDressedMat, ghatM.length)
  ghatM.forEach((m, i) => ghatInst.setMatrixAt(i, m))
  ghatInst.count = ghatM.length
  ghatInst.receiveShadow = true
  riverAdditions.add(ghatInst)

  // Three colourful riverside Chinese shrines (Thai-Chinese devotional layer along the riverfront)
  const buildRiverShrine = (mz: number, bodyMat: THREE.Material, roofMat: THREE.Material, roofRidgeMat: THREE.Material): THREE.Group => {
    const g = new THREE.Group()
    g.position.set(2.35, 1.7, mz)
    addBox(g, stoneDressedMat, 2.0, 0.32, 1.8, 0, 0.16, 0, true, true)
    addBox(g, bodyMat, 1.4, 1.5, 1.25, 0, 1.07, 0, true, true)
    addBox(g, darkTimberMat, 0.07, 1.05, 0.72, -0.71, 0.98, 0, false, false)
    const sBody = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.56, 10), luangPhoGoldSkinMat)
    sBody.position.set(-0.82, 1.32, 0)
    const sHead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), luangPhoGoldSkinMat)
    sHead.position.set(-0.82, 1.68, 0)
    g.add(sBody, sHead)
    for (const sgn of [-1, 1]) {
      const slope = addBox(g, roofMat, 0.92, 0.09, 1.75, sgn * 0.42, 2.2, 0, true, true)
      slope.rotation.z = -sgn * 0.46
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 6), luangPhoGoldSkinMat)
      tip.position.set(sgn * 0.82, 2.52, sgn * 0.86)
      tip.rotation.z = -sgn * 0.5
      g.add(tip)
    }
    addBox(g, roofRidgeMat, 0.2, 0.16, 1.86, 0, 2.72, 0, true, true)
    for (const lz of [-0.78, 0.78]) {
      const lg = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe02c1e, emissive: 0xc82214, emissiveIntensity: 0.65, roughness: 0.45 }))
      lg.scale.y = 1.25
      lg.position.set(-0.86, 1.86, lz)
      g.add(lg)
    }
    return g
  }
  riverAdditions.add(buildRiverShrine(-11.6, crimsonLacquerMat, roofImperialGreenMat, roofImperialGoldMat))
  riverAdditions.add(buildRiverShrine(-8.9, new THREE.MeshStandardMaterial({ color: 0xc78a2c, roughness: 0.55, metalness: 0.2 }), roofTerracottaTileMat, luangPhoGoldSkinMat))
  riverAdditions.add(buildRiverShrine(-6.2, new THREE.MeshStandardMaterial({ color: 0x8f241a, roughness: 0.55 }), roofImperialGreenMat, roofImperialGoldMat))

  // Fish-feeding pier on the live water plane (north of the shrine, along the revetment)
  const fishPier = new THREE.Group()
  fishPier.name = "l2Model3FishPier"
  fishPier.position.y = PIER_DROP_MODEL
  addBox(fishPier, teakPlankMat, 5.4, 0.16, 2.3, -2.9, 0.62, -25.2, true, true)
  for (const px of [-5.2, -3.4, -1.6, -0.45]) {
    for (const pz of [-26.1, -24.3]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.2, 8), darkTimberMat)
      pile.position.set(px, -0.95, pz)
      pile.castShadow = true
      fishPier.add(pile)
    }
  }
  for (const rz of [-26.22, -24.18]) {
    addBox(fishPier, darkTimberMat, 5.2, 0.07, 0.07, -2.9, 1.32, rz, false, false)
    for (const px of [-5.3, -4.0, -2.7, -1.4]) {
      addBox(fishPier, darkTimberMat, 0.08, 0.78, 0.08, px, 0.98, rz, true, false)
    }
  }
  addBox(fishPier, stoneDressedMat, 0.9, 0.2, 2.3, -0.05, 0.72, -25.2, true, true)
  site.add(fishPier)

  // Monastery context in the north-east yard: kuti, school, open sala/gallery, garden, parking, ticket booth, incense stalls
  const buildGableHall = (cx: number, cz: number, w: number, d: number, wallH: number, rise: number, bodyMat: THREE.Material, roofMat: THREE.Material, windows: number, doorSide: -1 | 1 = -1): THREE.Group => {
    const g = new THREE.Group()
    g.position.set(cx, 1.7, cz)
    addBox(g, whiteLimeStuccoMat, w + 0.5, 0.5, d + 0.5, 0, 0.25, 0, true, true)
    addBox(g, bodyMat, w, wallH, d, 0, 0.5 + wallH * 0.5, 0, true, true)
    const slopeL = Math.hypot(d * 0.56, rise)
    const slopeA = Math.atan2(rise, d * 0.56)
    for (const sgn of [-1, 1]) {
      const slab = addBox(g, roofMat, w + 0.8, 0.12, slopeL, 0, 0.5 + wallH + rise * 0.5, sgn * d * 0.26, true, true)
      slab.rotation.x = sgn * slopeA
    }
    addBox(g, whiteLimeStuccoMat, w + 1.0, 0.18, 0.24, 0, 0.5 + wallH + rise + 0.05, 0, true, true)
    addBox(g, darkTimberMat, 0.08, Math.min(2.2, wallH * 0.8), 1.1, doorSide * (w * 0.5 + 0.02), 0.55 + Math.min(2.2, wallH * 0.8) * 0.5, 0, false, false)
    const winInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.95, 0.78), glassAddMat, Math.max(1, windows * 2))
    const wDummy = new THREE.Object3D()
    let wi = 0
    for (let k = 0; k < windows; k++) {
      const wx = -w * 0.5 + (k + 0.75) / (windows + 0.5) * w
      for (const sgn of [-1, 1]) {
        wDummy.position.set(wx, 0.55 + wallH * 0.56, sgn * (d * 0.5 + 0.02))
        wDummy.updateMatrix()
        if (wi < winInst.count) winInst.setMatrixAt(wi++, wDummy.matrix)
      }
    }
    winInst.count = wi
    winInst.computeBoundingSphere()
    g.add(winInst)
    return g
  }
  const kutiBody = new THREE.MeshStandardMaterial({ color: 0xefe6d2, roughness: 0.82 })
  extraParts.add(buildGableHall(28.8, -26.0, 5.4, 3.9, 2.5, 1.5, kutiBody, roofTerracottaTileMat, 3))
  extraParts.add(buildGableHall(35.4, -26.0, 5.4, 3.9, 2.5, 1.5, kutiBody, roofTerracottaTileMat, 3))
  extraParts.add(buildGableHall(34.0, -17.2, 12.8, 5.0, 3.3, 2.0, kutiBody, roofTerracottaTileMat, 6, 1))
  const addKutiVeranda = (cx: number, cz: number, w: number, d: number): void => {
    for (const sgn of [-1, 1]) {
      addBox(extraParts, darkTimberMat, 0.14, 0.9, 0.14, cx - w * 0.5 + 0.4, 1.7 + 0.45, cz + sgn * (d * 0.5 + 1.0), true, false)
      addBox(extraParts, darkTimberMat, 0.14, 0.9, 0.14, cx + w * 0.5 - 0.4, 1.7 + 0.45, cz + sgn * (d * 0.5 + 1.0), true, false)
    }
  }
  addKutiVeranda(28.8, -26.0, 5.4, 3.9)
  addKutiVeranda(35.4, -26.0, 5.4, 3.9)

  const sala = new THREE.Group()
  sala.position.set(20.6, 1.7, -20.2)
  sala.name = "l2Model3Sala"
  addBox(sala, stoneDressedMat, 4.6, 0.4, 4.6, 0, 0.2, 0, true, true)
  for (const px of [-1.75, 0, 1.75]) {
    for (const pz of [-1.75, 0, 1.75]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 2.7, 10), crimsonLacquerMat)
      post.position.set(px, 1.75, pz)
      post.castShadow = true
      sala.add(post)
    }
  }
  for (const sgn of [-1, 1]) {
    const slab = addBox(sala, roofTerracottaTileMat, 4.6, 0.12, Math.hypot(2.6, 1.7), 0, 3.15 + 0.85, sgn * 1.3, true, true)
    slab.rotation.x = sgn * Math.atan2(1.7, 2.6)
  }
  addBox(sala, whiteLimeStuccoMat, 4.8, 0.18, 0.24, 0, 4.82, 0, true, true)
  addBox(sala, teakPlankMat, 3.4, 0.14, 3.4, 0, 0.47, 0, true, true)
  extraParts.add(sala)

  // Garden beds and flower bushes
  addBox(extraParts, new THREE.MeshStandardMaterial({ color: 0x5a4634, roughness: 1 }), 13.0, 0.1, 2.2, 32.0, 1.75, -13.6, false, true)
  addBox(extraParts, leafAddMat, 12.6, 0.4, 0.7, 32.0, 1.92, -13.6, false, false)
  addBox(extraParts, new THREE.MeshStandardMaterial({ color: 0x5a4634, roughness: 1 }), 4.2, 0.1, 6.4, 20.25, 1.75, -12.0, false, true)
  addBox(extraParts, leafAddMat, 0.8, 0.42, 6.0, 20.25, 1.92, -12.0, false, false)
  const bushM: THREE.Matrix4[] = []
  const pinkM: THREE.Matrix4[] = []
  const goldM: THREE.Matrix4[] = []
  for (let b = 0; b < 26; b++) {
    const bx = 26.2 + (b % 13) * 0.95
    const bz = b < 13 ? -13.6 + (hash2(b, 1.7) - 0.5) * 0.5 : -12.0 + (hash2(b, 2.9) - 0.5) * 1.2
    const px2 = b < 13 ? bx : 20.25 + (hash2(b, 4.4) - 0.5) * 1.3
    const pz2 = b < 13 ? bz : -14.6 + ((b - 13) / 12) * 5.2
    const bd = new THREE.Object3D()
    bd.position.set(px2, 2.08 + hash2(b, 5.1) * 0.12, pz2)
    const bs = 0.42 + hash2(b, 6.2) * 0.22
    bd.scale.set(bs, bs * 0.72, bs)
    bd.updateMatrix()
    bushM.push(bd.matrix.clone())
    const fl = new THREE.Object3D()
    fl.position.set(px2 + (hash2(b, 7.3) - 0.5) * 0.3, 2.34 + hash2(b, 8.1) * 0.14, pz2 + (hash2(b, 9.4) - 0.5) * 0.3)
    fl.updateMatrix()
    if (b % 2 === 0) pinkM.push(fl.matrix.clone())
    else goldM.push(fl.matrix.clone())
  }
  const bushes = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), leafAddMat, bushM.length)
  bushM.forEach((m, i) => bushes.setMatrixAt(i, m))
  bushes.count = bushM.length
  bushes.castShadow = true
  extraParts.add(bushes)
  const flowersP = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 6, 5), flowerPinkMat, pinkM.length)
  pinkM.forEach((m, i) => flowersP.setMatrixAt(i, m))
  flowersP.count = pinkM.length
  extraParts.add(flowersP)
  const flowersG = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 6, 5), flowerGoldMat, goldM.length)
  goldM.forEach((m, i) => flowersG.setMatrixAt(i, m))
  flowersG.count = goldM.length
  extraParts.add(flowersG)

  // Parking minibuses + ticket booth + two incense stalls
  const vanMat = new THREE.MeshStandardMaterial({ color: 0xece9e1, roughness: 0.5, metalness: 0.1 })
  for (const [vx, vz] of [[28.8, 23.8], [35.2, 23.8]] as Array<[number, number]>) {
    addBox(extraParts, vanMat, 5.4, 1.7, 2.0, vx, 1.7 + 1.15, vz, true, true)
    addBox(extraParts, glassAddMat, 4.6, 0.62, 2.06, vx, 1.7 + 1.55, vz, false, false)
    for (const wx of [vx - 1.7, vx + 1.7]) {
      for (const wz of [vz - 1.02, vz + 1.02]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 10), darkTimberMat)
        wheel.rotation.x = Math.PI / 2
        wheel.position.set(wx, 1.7 + 0.36, wz)
        extraParts.add(wheel)
      }
    }
  }
  const booth = new THREE.Group()
  booth.position.set(19.6, 1.7, 21.2)
  addBox(booth, whiteLimeStuccoMat, 2.4, 2.3, 2.1, 0, 1.15, 0, true, true)
  addBox(booth, darkTimberMat, 0.08, 1.1, 1.2, -1.22, 1.45, 0, false, false)
  const boothRoof = addBox(booth, roofTerracottaTileMat, 3.1, 0.14, 2.7, 0, 2.42, 0, true, true)
  boothRoof.rotation.z = 0.05
  extraParts.add(booth)
  for (const [sx, sz, mat] of [[5.9, 10.6, crimsonLacquerMat], [5.6, 14.2, roofImperialGreenMat]] as Array<[number, number, THREE.Material]>) {
    const stall = new THREE.Group()
    stall.position.set(sx, 1.7, sz)
    addBox(stall, teakPlankMat, 1.7, 0.8, 1.25, 0, 0.4, 0, true, true)
    for (const sgn of [-1, 1]) {
      const aw = addBox(stall, mat, 2.1, 0.08, 1.7, 0, 2.05, sgn * 0.55, true, true)
      aw.rotation.x = sgn * 0.5
    }
    addBox(stall, whiteLimeStuccoMat, 2.15, 0.1, 0.14, 0, 2.36, 0, true, true)
    for (const px of [-0.75, 0.75]) {
      for (const pz of [-0.55, 0.55]) addBox(stall, darkTimberMat, 0.09, 2.0, 0.09, px, 1.0, pz, true, false)
    }
    for (let g = 0; g < 4; g++) {
      addBox(stall, g % 2 === 0 ? luangPhoGoldSkinMat : saffronRobeMat, 0.26, 0.24, 0.26, -0.55 + g * 0.36, 0.93, 0.2, false, false)
    }
    extraParts.add(stall)
  }

  // Compound trees (tamarind in the monastery yard, banyan at the outer gate)
  const compoundTreeMats = { darkTimberMat } as unknown as LandmarkMaterials
  addBanyanCanopy(extraParts, 31.8, 1.7, -21.3, compoundTreeMats, 0.36, "tamarind")
  addBanyanCanopy(extraParts, 20.25, 1.7, -12.4, compoundTreeMats, 0.35, "tamarind")
  addBanyanCanopy(extraParts, 32.0, 1.7, -12.9, compoundTreeMats, 0.33, "tamarind")
  addBanyanCanopy(extraParts, 39.7, 1.7, 25.0, compoundTreeMats, 0.24, "tamarind")
  addBanyanCanopy(extraParts, 39.4, 1.7, -12.8, compoundTreeMats, 0.22, "banyan")

  // ===== Vihara interior upgrades: checkered floor, gold Bodhi-leaf fan, murals, hall nameboards =====
  const checkerGeo = new THREE.BoxGeometry(1, 1, 1)
  const tilePitch = 0.9
  const tileNx = 28
  const tileNz = 20
  const blackM: THREE.Matrix4[] = []
  const whiteM: THREE.Matrix4[] = []
  const tDummy = new THREE.Object3D()
  for (let ix = 0; ix < tileNx; ix++) {
    for (let iz = 0; iz < tileNz; iz++) {
      tDummy.position.set(-(tileNx - 1) * tilePitch * 0.5 + ix * tilePitch, 1.375, -(tileNz - 1) * tilePitch * 0.5 + iz * tilePitch)
      tDummy.scale.set(tilePitch * 0.94, 0.03, tilePitch * 0.94)
      tDummy.updateMatrix()
      if ((ix + iz) % 2 === 0) blackM.push(tDummy.matrix.clone())
      else whiteM.push(tDummy.matrix.clone())
    }
  }
  const checkerBlack = new THREE.InstancedMesh(checkerGeo, checkerBlackMat, blackM.length)
  const checkerWhite = new THREE.InstancedMesh(checkerGeo, checkerWhiteMat, whiteM.length)
  blackM.forEach((m, i) => checkerBlack.setMatrixAt(i, m))
  whiteM.forEach((m, i) => checkerWhite.setMatrixAt(i, m))
  checkerBlack.count = blackM.length
  checkerWhite.count = whiteM.length
  checkerBlack.receiveShadow = true
  checkerWhite.receiveShadow = true
  vihara.add(checkerBlack, checkerWhite)

  const fanGrp = new THREE.Group()
  fanGrp.name = "l2Model3BodhiFan"
  const fanPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 11.3, 10), luangPhoGoldSkinMat)
  fanPole.position.set(-1.5, 1.35 + 5.65, 0)
  fanGrp.add(fanPole)
  const fanBase = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 0.3, 12), luangPhoGoldSkinMat)
  fanBase.position.set(-1.5, 1.5, 0)
  fanGrp.add(fanBase)
  const leafShape = new THREE.Shape()
  leafShape.moveTo(0, 0)
  leafShape.bezierCurveTo(0.55, 0.5, 0.62, 1.5, 0.34, 2.5)
  leafShape.bezierCurveTo(0.26, 2.85, 0.1, 3.15, 0, 3.45)
  leafShape.bezierCurveTo(-0.1, 3.15, -0.26, 2.85, -0.34, 2.5)
  leafShape.bezierCurveTo(-0.62, 1.5, -0.55, 0.5, 0, 0)
  const leafGeo = new THREE.ExtrudeGeometry(leafShape, { depth: 0.08, bevelEnabled: false })
  leafGeo.translate(0, 0, -0.04)
  const fanLeaf = new THREE.Mesh(leafGeo, luangPhoGoldSkinMat)
  fanLeaf.rotation.y = -Math.PI / 2
  fanLeaf.position.set(-1.53, 7.1, 0)
  fanLeaf.castShadow = true
  fanGrp.add(fanLeaf)
  const fanFinial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), luangPhoGoldSkinMat)
  fanFinial.position.set(-1.5, 12.78, 0)
  fanGrp.add(fanFinial)
  vihara.add(fanGrp)

  // Forecourt hall murals and nameboards are built inside buildForecourtHall.

  // Mooring hawsers in root-local coordinates between the lowered pontoon and the junk on live water
  const hawserMat = hempRopeMat
  const hawPairs: Array<[THREE.Vector3, THREE.Vector3]> = [
    [new THREE.Vector3(toLocalX(-4.6), toLocalY(0.85 + PIER_DROP_MODEL), toLocalZ(0.4)),
      new THREE.Vector3(toLocalX(L2_MODEL3.shipModel.x) + 1.4, WATER_LOCAL_Y + S * 2.1, toLocalZ(L2_MODEL3.shipModel.z) - S * 5.2)],
    [new THREE.Vector3(toLocalX(-4.6), toLocalY(0.85 + PIER_DROP_MODEL), toLocalZ(7.6)),
      new THREE.Vector3(toLocalX(L2_MODEL3.shipModel.x) - 1.2, WATER_LOCAL_Y + S * 2.2, toLocalZ(L2_MODEL3.shipModel.z) + S * 6.4)],
  ]
  for (const [pA, pB] of hawPairs) {
    const mid = pA.clone().lerp(pB, 0.5)
    mid.y -= 0.55
    const haw = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([pA, mid, pB]), 16, 0.026, 6, false), hawserMat)
    root.add(haw)
  }

  // ===== Cutaway tagging, self-merge of protected part groups, parts registration =====
  for (const c of cutawayShellObjects) {
    mergeSubtreeByMaterial(c.grp, null)
    c.grp.userData.detailHideOn = L2_MODEL3.cutawayDetailKey
  }
  mergeSubtreeByMaterial(colossus, null)
  mergeSubtreeByMaterial(vihara, null)
  mergeSubtreeByMaterial(forecourtRef.signGrp, null)
  mergeSubtreeByMaterial(forecourtRef.ubosotHall, null)
  mergeSubtreeByMaterial(forecourtRef.viharaKhianHall, null)
  mergeSubtreeByMaterial(forecourtRef.steleRoot, null)
  mergeSubtreeByMaterial(forecourtRef.censer, null)
  mergeSubtreeByMaterial(shrine, null)
  mergeSubtreeByMaterial(ship, null)
  mergeSubtreeByMaterial(wf, null)
  mergeSubtreeByMaterial(extraParts, null)
  mergeSubtreeByMaterial(riverAdditions, null)

  addPart(parts, "vihara", vihara)
  addPart(parts, "buddha", colossus)
  addPart(parts, "forecourt", forecourtRef.signGrp, forecourtRef.ubosotHall, forecourtRef.viharaKhianHall)
  addPart(parts, "stele", forecourtRef.steleRoot, forecourtRef.censer)
  addPart(parts, "history", forecourtRef.steleRoot, forecourtRef.censer)
  addPart(parts, "shrine", shrine)
  addPart(parts, "ship", ship)
  addPart(parts, "compound", extraParts)
  addPart(parts, "riverfront", riverAdditions, fishPier)
}
