// Client-only procedural PBR texture factories (canvas-backed). Ported from the reference build section 2.
// No module-level document/window access: every canvas is created when a factory is called from useMemo.
import * as THREE from 'three'
import { hash2 } from './noise'

export type BrickMaps = {
  map: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
}

export type LateriteMaps = {
  map: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
}

export type StuccoReliefMaps = { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }
export type StuccoAgedMaps = { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }
export type GoldLeafMaps = { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture }
export type LacquerGoldMaps = { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture }
export type GraniteOysterMaps = { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }

function require2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas context unavailable')
  return ctx
}

function makeCanvas(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  return { canvas, ctx: require2d(canvas) }
}

function setupTexture(canvas: HTMLCanvasElement, isColor: boolean, anisotropy = 8): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  if (isColor) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = anisotropy
  return t
}

function wrapIndex(n: number, period: number): number {
  return ((n % period) + period) % period
}

function latticeHash(x: number, y: number): number {
  let n = Math.imul(x + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(y + 0x7f4a7c15, 0xc2b2ae35)
  n ^= n >>> 15
  n = Math.imul(n, 0x2c1b3c6d)
  n ^= n >>> 12
  n = Math.imul(n, 0x297a2d39)
  n ^= n >>> 15
  return (n >>> 0) / 4294967295
}

function periodicNoise(x: number, y: number, px: number, py: number): number {
  const xi = Math.floor(x), yi = Math.floor(y)
  const xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const x0 = wrapIndex(xi, px), x1 = wrapIndex(xi + 1, px)
  const y0 = wrapIndex(yi, py), y1 = wrapIndex(yi + 1, py)
  const a = latticeHash(x0, y0)
  const b = latticeHash(x1, y0)
  const c = latticeHash(x0, y1)
  const d = latticeHash(x1, y1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

function tileFbm(u: number, v: number, period: number, octaves: number): number {
  let val = 0, amp = 0.5, p = period
  for (let i = 0; i < octaves; i++) {
    val += amp * periodicNoise(u * p, v * p, p, p)
    p *= 2
    amp *= 0.5
  }
  return val
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n)
}

function drawStreak(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  rgba: string,
  endAlpha = 0,
): void {
  const g = ctx.createLinearGradient(0, y, 0, y + height)
  g.addColorStop(0, rgba)
  g.addColorStop(1, rgba.replace(/[\d.]+\)$/, `${endAlpha})`))
  ctx.fillStyle = g
  ctx.fillRect(x, y, width, height)
}

function drawJaggedCrack(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  length: number,
  seed: number,
  style: string,
  lineWidth: number,
  size: number,
): void {
  let x = startX, y = startY
  let angle = (hash2(seed, 1.3) - 0.5) * 0.9 + (hash2(seed, 4.7) > 0.5 ? 0.2 : 2.6)
  ctx.strokeStyle = style
  ctx.lineWidth = lineWidth
  ctx.beginPath()
  ctx.moveTo(x, y)
  const steps = Math.max(4, Math.floor(length / 5))
  for (let i = 0; i < steps; i++) {
    const n = hash2(seed * 7.1 + i * 2.3, 9.4 + i)
    angle += (n - 0.5) * 0.85
    x += Math.cos(angle) * 5
    y += Math.sin(angle) * 5
    if (x < 2) x += size - 4
    if (x > size - 2) x -= size - 4
    if (y < 2) y += size - 4
    if (y > size - 2) y -= size - 4
    ctx.lineTo(x, y)
  }
  ctx.stroke()
}

export function createAyutthayaBrickMaps(): BrickMaps {
  const W = 512, H = 512
  const diff = makeCanvas(W)
  const bump = makeCanvas(W)
  const rough = makeCanvas(256)
  const dCtx = diff.ctx
  const bCtx = bump.ctx
  const rCtx = rough.ctx

  dCtx.fillStyle = '#7d6f5d'
  dCtx.fillRect(0, 0, W, H)
  bCtx.fillStyle = '#303030'
  bCtx.fillRect(0, 0, W, H)
  rCtx.fillStyle = '#f2f2f2'
  rCtx.fillRect(0, 0, 256, 256)

  const mortar = '#7d6f5d'
  const rows = 32
  const rowH = H / rows
  for (let row = 0; row < rows; row++) {
    const isHeaderRow = row % 4 === 0
    const cols = isHeaderRow ? 14 : 8
    const colW = W / cols
    const offset = (row % 2) * (colW * 0.48)

    for (let col = -1; col <= cols; col++) {
      const bx = col * colW + offset
      const by = row * rowH
      const seed = hash2(col + row * 19.3, row * 7.1)
      const kilnDark = seed > 0.86 ? -26 : seed < 0.07 ? 16 : 0
      const r = Math.min(225, Math.max(95, 166 + (seed - 0.5) * 52 + kilnDark))
      const g = Math.min(145, Math.max(48, 82 + (seed - 0.5) * 32 + kilnDark * 0.6))
      const b = Math.min(110, Math.max(36, 56 + (seed - 0.5) * 24 + kilnDark * 0.4))

      const padX = 2.2, padY = 1.9
      const x = bx + padX, y = by + padY, w = colW - padX * 2, h = rowH - padY * 2
      dCtx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`
      dCtx.fillRect(x, y, w, h)

      const bVal = Math.floor(178 + seed * 62)
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`
      bCtx.fillRect(x, y, w, h)

      const rVal = Math.floor(190 + (1 - seed) * 48)
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`
      rCtx.fillRect(x * 0.5, y * 0.5, w * 0.5, h * 0.5)

      const chipSeed = hash2(seed * 13.7, row * 3.3)
      if (chipSeed > 0.68) {
        const corner = Math.floor(hash2(seed * 5.1, row * 2.7) * 4)
        const cx = corner % 2 === 0 ? x : x + w
        const cy = corner < 2 ? y : y + h
        const cr = 1.4 + chipSeed * 2.6
        dCtx.fillStyle = mortar
        dCtx.beginPath(); dCtx.arc(cx, cy, cr, 0, Math.PI * 2); dCtx.fill()
        bCtx.fillStyle = '#5c5c5c'
        bCtx.beginPath(); bCtx.arc(cx, cy, cr, 0, Math.PI * 2); bCtx.fill()
      }
    }
  }

  for (let i = 0; i < 1100; i++) {
    const px = hash2(i, 1.7) * W
    const py = hash2(i, 9.3) * H
    const rad = 3 + hash2(i, 4.2) * 18
    const kind = hash2(i, 12.4)
    const isMoss = kind > 0.74
    const isLime = kind < 0.14
    dCtx.fillStyle = isMoss ? 'rgba(46,54,34,0.15)' : isLime ? 'rgba(214,204,186,0.10)' : 'rgba(32,22,18,0.11)'
    dCtx.beginPath()
    dCtx.arc(px, py, rad, 0, Math.PI * 2)
    dCtx.fill()

    if (!isLime) {
      bCtx.fillStyle = 'rgba(90,90,90,0.13)'
      bCtx.beginPath()
      bCtx.arc(px, py, rad * 0.7, 0, Math.PI * 2)
      bCtx.fill()
      rCtx.fillStyle = isMoss ? 'rgba(255,255,255,0.18)' : 'rgba(120,120,120,0.12)'
      rCtx.beginPath()
      rCtx.arc(px * 0.5, py * 0.5, rad * 0.35, 0, Math.PI * 2)
      rCtx.fill()
    }
  }

  for (let i = 0; i < 2600; i++) {
    const px = hash2(i, 21.3) * W
    const py = hash2(i, 27.9) * H
    const light = hash2(i, 33.1) > 0.5
    dCtx.fillStyle = light ? 'rgba(226,198,166,0.12)' : 'rgba(28,20,16,0.16)'
    const s = 0.8 + hash2(i, 41.2) * 1.4
    dCtx.fillRect(px, py, s, s)
  }

  for (let i = 0; i < 48; i++) {
    const x = hash2(i, 51.3) * W
    const y = hash2(i, 55.9) * H * 0.6
    const w = 4 + hash2(i, 61.7) * 12
    const h = 70 + hash2(i, 66.1) * 210
    const mossy = hash2(i, 71.3) > 0.55
    drawStreak(dCtx, x, y, w, h, mossy ? 'rgba(54,62,42,0.20)' : 'rgba(44,34,26,0.18)', 0)
    drawStreak(bCtx, x, y, w * 0.8, h, 'rgba(70,70,70,0.10)', 0)
  }

  const map = setupTexture(diff.canvas, true, 8)
  const bumpMap = setupTexture(bump.canvas, false, 8)
  const roughnessMap = setupTexture(rough.canvas, false, 4)
  return { map, bumpMap, roughnessMap }
}

export function createLateriteMaps(): LateriteMaps {
  const S = 512
  const diff = makeCanvas(S)
  const bump = makeCanvas(256)
  const rough = makeCanvas(128)
  const dCtx = diff.ctx
  const bCtx = bump.ctx
  const rCtx = rough.ctx

  const img = dCtx.createImageData(S, S)
  for (let py = 0; py < S; py++) {
    const v = py / S
    for (let px = 0; px < S; px++) {
      const u = px / S
      const n = tileFbm(u, v, 4, 3)
      const n2 = tileFbm(u + 0.37, v + 0.11, 8, 2)
      let r = 122 + (n - 0.5) * 74 + (n2 - 0.5) * 26
      let g = 63 + (n - 0.5) * 36 + (n2 - 0.5) * 15
      let b = 44 + (n - 0.5) * 24
      if (n2 > 0.63) {
        const t = (n2 - 0.63) * 2.2
        r += (112 - r) * t
        g += (102 - g) * t
        b += (90 - b) * t
      }
      if (n < 0.38) {
        const t = (0.38 - n) * 2.4
        r += (58 - r) * t
        g += (72 - g) * t
        b += (42 - b) * t
      }
      const idx = (py * S + px) * 4
      img.data[idx] = clampByte(r)
      img.data[idx + 1] = clampByte(g)
      img.data[idx + 2] = clampByte(b)
      img.data[idx + 3] = 255
    }
  }
  dCtx.putImageData(img, 0, 0)

  const jointRows = 8
  const rowH = S / jointRows
  dCtx.strokeStyle = 'rgba(48,27,20,0.72)'
  dCtx.lineWidth = 3
  for (let row = 0; row <= jointRows; row++) {
    const y = row * rowH
    dCtx.beginPath(); dCtx.moveTo(0, y); dCtx.lineTo(S, y); dCtx.stroke()
    const off = (row % 2) * 64
    for (let x = off; x <= S; x += 128) {
      dCtx.beginPath(); dCtx.moveTo(x, y); dCtx.lineTo(x, y + rowH); dCtx.stroke()
    }
  }

  bCtx.fillStyle = '#b6b6b6'
  bCtx.fillRect(0, 0, 256, 256)
  const rImg = rCtx.createImageData(128, 128)
  for (let py = 0; py < 128; py++) {
    const v = py / 128
    for (let px = 0; px < 128; px++) {
      const u = px / 128
      const n = tileFbm(u, v, 4, 3)
      const dry = n > 0.65 ? 30 : n < 0.4 ? -38 : 0
      const val = clampByte(212 + (n - 0.5) * 44 + dry)
      const idx = (py * 128 + px) * 4
      rImg.data[idx] = val
      rImg.data[idx + 1] = val
      rImg.data[idx + 2] = val
      rImg.data[idx + 3] = 255
    }
  }
  rCtx.putImageData(rImg, 0, 0)
  const bRows = 8
  const bRowH = 256 / bRows
  bCtx.strokeStyle = '#3c3c3c'
  bCtx.lineWidth = 3
  for (let row = 0; row <= bRows; row++) {
    const y = row * bRowH
    bCtx.beginPath(); bCtx.moveTo(0, y); bCtx.lineTo(256, y); bCtx.stroke()
    const off = (row % 2) * 32
    for (let x = off; x <= 256; x += 64) {
      bCtx.beginPath(); bCtx.moveTo(x, y); bCtx.lineTo(x, y + bRowH); bCtx.stroke()
    }
  }
  rCtx.strokeStyle = 'rgba(250,250,250,0.85)'
  rCtx.lineWidth = 2
  const rRowH = 128 / 8
  for (let row = 0; row <= 8; row++) {
    const y = row * rRowH
    rCtx.beginPath(); rCtx.moveTo(0, y); rCtx.lineTo(128, y); rCtx.stroke()
    const off = (row % 2) * 16
    for (let x = off; x <= 128; x += 32) {
      rCtx.beginPath(); rCtx.moveTo(x, y); rCtx.lineTo(x, y + rRowH); rCtx.stroke()
    }
  }

  for (let i = 0; i < 3200; i++) {
    const x = hash2(i, 3.1) * S
    const y = hash2(i, 8.7) * S
    const r = 0.8 + hash2(i, 5.5) * 3.4
    const deep = i % 3 === 0
    dCtx.fillStyle = deep ? 'rgba(30,16,12,0.78)' : 'rgba(158,82,50,0.38)'
    dCtx.beginPath(); dCtx.arc(x, y, r, 0, Math.PI * 2); dCtx.fill()
    if (deep) {
      dCtx.strokeStyle = 'rgba(190,120,78,0.25)'
      dCtx.lineWidth = 0.8
      dCtx.beginPath(); dCtx.arc(x, y, r + 0.7, 0, Math.PI * 2); dCtx.stroke()
    }
    bCtx.fillStyle = deep ? 'rgba(26,26,26,0.72)' : 'rgba(214,214,214,0.35)'
    bCtx.beginPath(); bCtx.arc(x * 0.5, y * 0.5, Math.max(0.7, r * 0.5), 0, Math.PI * 2); bCtx.fill()
  }

  for (let i = 0; i < 26; i++) {
    const x = hash2(i, 91.3) * S
    const y = hash2(i, 95.1) * S
    const rx = 3 + hash2(i, 101.7) * 5
    const ry = 2 + hash2(i, 107.9) * 4
    dCtx.fillStyle = 'rgba(26,14,10,0.55)'
    dCtx.beginPath(); dCtx.ellipse(x, y, rx, ry, hash2(i, 113.3) * Math.PI, 0, Math.PI * 2); dCtx.fill()
    bCtx.fillStyle = 'rgba(36,36,36,0.45)'
    bCtx.beginPath(); bCtx.ellipse(x * 0.5, y * 0.5, rx * 0.5, ry * 0.5, 0, 0, Math.PI * 2); bCtx.fill()
    rCtx.fillStyle = 'rgba(255,255,255,0.8)'
    rCtx.beginPath(); rCtx.ellipse(x * 0.25, y * 0.25, Math.max(0.6, rx * 0.25), Math.max(0.6, ry * 0.25), 0, 0, Math.PI * 2); rCtx.fill()
  }

  for (let i = 0; i < 900; i++) {
    const x = hash2(i, 181.3) * 128
    const y = hash2(i, 187.9) * 128
    const rad = 0.5 + hash2(i, 191.1) * 1.3
    rCtx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(176,176,176,0.6)'
    rCtx.beginPath(); rCtx.arc(x, y, rad, 0, Math.PI * 2); rCtx.fill()
  }

  for (let i = 0; i < 24; i++) {
    const x = hash2(i, 131.7) * S
    const y = hash2(i, 137.3) * S * 0.7
    const w = 6 + hash2(i, 141.1) * 16
    const h = 60 + hash2(i, 147.9) * 150
    drawStreak(dCtx, x, y, w, h, hash2(i, 151.3) > 0.5 ? 'rgba(50,64,40,0.18)' : 'rgba(40,26,20,0.16)', 0)
  }

  const map = setupTexture(diff.canvas, true, 8)
  const bumpMap = setupTexture(bump.canvas, false, 8)
  const roughnessMap = setupTexture(rough.canvas, false, 4)
  return { map, bumpMap, roughnessMap }
}

export function createTeakTexture(): THREE.CanvasTexture {
  const S = 512
  const { canvas, ctx } = makeCanvas(S)
  const img = ctx.createImageData(S, S)
  for (let py = 0; py < S; py++) {
    const v = py / S
    for (let px = 0; px < S; px++) {
      const u = px / S
      const warp = periodicNoise(u * 2, v * 4, 2, 4)
      const g1 = periodicNoise(u * 2, v * 22 + warp * 2.4, 2, 22)
      const g2 = periodicNoise(u * 4, v * 46 + warp * 3.1, 4, 46)
      const g3 = periodicNoise(u * 6, v * 96, 6, 96)
      const grain = g1 * 0.55 + g2 * 0.3 + g3 * 0.15
      const idx = (py * S + px) * 4
      img.data[idx] = clampByte(62 + grain * 92)
      img.data[idx + 1] = clampByte(38 + grain * 56)
      img.data[idx + 2] = clampByte(22 + grain * 34)
      img.data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)

  ctx.strokeStyle = 'rgba(28,15,8,0.65)'
  for (let i = 0; i < 900; i++) {
    const x = hash2(i, 11.3) * S
    const y = hash2(i, 17.9) * S
    const len = 8 + hash2(i, 23.1) * 42
    ctx.lineWidth = 0.6 + hash2(i, 29.7) * 0.7
    ctx.globalAlpha = 0.25 + hash2(i, 31.1) * 0.35
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + (hash2(i, 37.3) - 0.5) * 2); ctx.stroke()
  }
  ctx.globalAlpha = 1

  const planks = 8
  const plankH = S / planks
  for (let p = 0; p <= planks; p++) {
    const y = p * plankH
    ctx.strokeStyle = 'rgba(22,12,7,0.75)'
    ctx.lineWidth = 3
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke()
    ctx.strokeStyle = 'rgba(190,128,76,0.16)'
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(0, y + 3); ctx.lineTo(S, y + 3); ctx.stroke()
  }

  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH
    const seamX = hash2(p, 43.7) * S
    ctx.strokeStyle = 'rgba(22,12,7,0.6)'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(seamX, y0); ctx.lineTo(seamX, y0 + plankH); ctx.stroke()

    for (let k = 0; k < 3; k++) {
      const px = hash2(p * 7.3 + k, 47.1) * S
      const py = y0 + 8 + k * (plankH - 16) / 2
      ctx.fillStyle = 'rgba(26,15,8,0.82)'
      ctx.beginPath(); ctx.arc(px, py, 2.4, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = 'rgba(188,132,82,0.5)'
      ctx.beginPath(); ctx.arc(px - 0.8, py - 0.8, 1.1, 0, Math.PI * 2); ctx.fill()
    }
  }

  for (let i = 0; i < 54; i++) {
    const x = hash2(i, 53.7) * S
    const y = hash2(i, 59.3) * S
    const rx = 14 + hash2(i, 61.9) * 46
    const ry = 2 + hash2(i, 67.1) * 6
    const wear = hash2(i, 71.7) > 0.42
    ctx.fillStyle = wear ? 'rgba(214,166,116,0.09)' : 'rgba(26,16,9,0.12)'
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill()
  }

  return setupTexture(canvas, true, 8)
}

export function createSailTexture(tint = '#dfd0b4'): THREE.CanvasTexture {
  const S = 256
  const { canvas, ctx } = makeCanvas(S)
  ctx.fillStyle = tint
  ctx.fillRect(0, 0, S, S)

  for (let y = 0; y < S; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(88,64,40,0.10)' : 'rgba(255,250,240,0.08)'
    ctx.fillRect(0, y, S, 1.5)
  }
  for (let x = 0; x < S; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? 'rgba(74,52,32,0.06)' : 'rgba(255,248,236,0.05)'
    ctx.fillRect(x, 0, 1.2, S)
  }

  for (let x = 64; x < S; x += 64) {
    ctx.strokeStyle = 'rgba(74,54,34,0.42)'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke()
    ctx.strokeStyle = 'rgba(60,44,28,0.4)'
    ctx.lineWidth = 1
    ctx.setLineDash([4, 4])
    for (const dx of [-5, 5]) {
      ctx.beginPath(); ctx.moveTo(x + dx, 0); ctx.lineTo(x + dx, S); ctx.stroke()
    }
    ctx.setLineDash([])
  }
  for (let y = 64; y < S; y += 64) {
    ctx.strokeStyle = 'rgba(74,54,34,0.28)'
    ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke()
  }

  for (let i = 0; i < 42; i++) {
    const x = hash2(i, 5.1) * S
    const y = hash2(i, 9.7) * S
    const rx = 8 + hash2(i, 13.3) * 30
    const ry = 5 + hash2(i, 17.9) * 20
    const kind = hash2(i, 21.1)
    ctx.fillStyle = kind > 0.66 ? 'rgba(64,74,44,0.14)' : kind > 0.33 ? 'rgba(84,62,38,0.13)' : 'rgba(255,244,224,0.11)'
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, hash2(i, 23.7) * Math.PI, 0, Math.PI * 2); ctx.fill()
  }

  for (let i = 0; i < 20; i++) {
    const x = hash2(i, 29.3) * S
    const y = hash2(i, 31.7) * S * 0.5
    const w = 3 + hash2(i, 37.1) * 10
    const h = 40 + hash2(i, 41.3) * 120
    drawStreak(ctx, x, y, w, h, 'rgba(66,50,32,0.16)', 0)
  }

  for (let i = 0; i < 4; i++) {
    const x = 20 + hash2(i, 43.1) * (S - 70)
    const y = 16 + hash2(i, 47.3) * (S - 60)
    const w = 22 + hash2(i, 53.7) * 24
    const h = 18 + hash2(i, 59.1) * 22
    ctx.fillStyle = 'rgba(255,246,228,0.10)'
    ctx.fillRect(x, y, w, h)
    ctx.strokeStyle = 'rgba(66,48,30,0.38)'
    ctx.lineWidth = 1
    ctx.setLineDash([3, 3])
    ctx.strokeRect(x, y, w, h)
    ctx.setLineDash([])
  }

  ctx.strokeStyle = 'rgba(72,54,34,0.30)'
  ctx.lineWidth = 3
  ctx.strokeRect(1.5, 1.5, S - 3, S - 3)

  const t = setupTexture(canvas, true, 8)
  t.repeat.set(1, 1)
  return t
}

export function createStuccoReliefMaps(): StuccoReliefMaps {
  const S = 512
  const diff = makeCanvas(S)
  const bump = makeCanvas(S)
  const dCtx = diff.ctx
  const bCtx = bump.ctx

  dCtx.fillStyle = '#ebe0cf'
  dCtx.fillRect(0, 0, S, S)
  bCtx.fillStyle = '#787878'
  bCtx.fillRect(0, 0, S, S)

  const img = dCtx.createImageData(S, S)
  for (let py = 0; py < S; py++) {
    const v = py / S
    for (let px = 0; px < S; px++) {
      const u = px / S
      const n = tileFbm(u, v, 4, 2)
      const idx = (py * S + px) * 4
      const shade = (n - 0.5) * 18
      img.data[idx] = clampByte(235 + shade)
      img.data[idx + 1] = clampByte(224 + shade)
      img.data[idx + 2] = clampByte(207 + shade)
      img.data[idx + 3] = 255
    }
  }
  dCtx.putImageData(img, 0, 0)

  const drawLotusBand = (yCenter: number, bandH: number, invert = false) => {
    const petals = 16
    const pw = S / petals
    for (let i = 0; i < petals; i++) {
      const cx = (i + 0.5) * pw
      const chipped = hash2(i + yCenter, 3.7) > 0.86
      dCtx.fillStyle = '#f5ede0'
      bCtx.fillStyle = '#e8e8e8'
      dCtx.beginPath()
      bCtx.beginPath()
      if (!invert) {
        dCtx.moveTo(cx - pw * 0.46, yCenter + bandH * 0.48)
        dCtx.quadraticCurveTo(cx, yCenter - bandH * 0.62, cx + pw * 0.46, yCenter + bandH * 0.48)
        bCtx.moveTo(cx - pw * 0.46, yCenter + bandH * 0.48)
        bCtx.quadraticCurveTo(cx, yCenter - bandH * 0.62, cx + pw * 0.46, yCenter + bandH * 0.48)
      } else {
        dCtx.moveTo(cx - pw * 0.46, yCenter - bandH * 0.48)
        dCtx.quadraticCurveTo(cx, yCenter + bandH * 0.62, cx + pw * 0.46, yCenter - bandH * 0.48)
        bCtx.moveTo(cx - pw * 0.46, yCenter - bandH * 0.48)
        bCtx.quadraticCurveTo(cx, yCenter + bandH * 0.62, cx + pw * 0.46, yCenter - bandH * 0.48)
      }
      dCtx.closePath(); dCtx.fill()
      bCtx.closePath(); bCtx.fill()

      dCtx.strokeStyle = chipped ? 'rgba(120,96,72,0.5)' : 'rgba(92, 74, 56, 0.46)'
      dCtx.lineWidth = 2
      dCtx.stroke()
      bCtx.strokeStyle = chipped ? '#565656' : '#2e2e2e'
      bCtx.lineWidth = 3
      bCtx.stroke()

      const tipY = invert ? yCenter + bandH * 0.5 : yCenter - bandH * 0.5
      dCtx.strokeStyle = 'rgba(110,88,64,0.28)'
      dCtx.lineWidth = 1.2
      dCtx.beginPath(); dCtx.moveTo(cx, tipY); dCtx.lineTo(cx, yCenter); dCtx.stroke()
      bCtx.strokeStyle = 'rgba(120,120,120,0.5)'
      bCtx.lineWidth = 2
      bCtx.beginPath(); bCtx.moveTo(cx, tipY); bCtx.lineTo(cx, yCenter); bCtx.stroke()
    }
  }

  drawLotusBand(96, 54, false)
  drawLotusBand(416, 54, true)

  const bosses = 8
  const step = S / bosses
  for (let i = 0; i < bosses; i++) {
    const cx = (i + 0.5) * step
    const cy = 256
    const r = step * 0.34
    dCtx.fillStyle = '#f7efe2'
    bCtx.fillStyle = '#f2f2f2'
    dCtx.beginPath()
    dCtx.moveTo(cx, cy - r)
    dCtx.lineTo(cx + r, cy)
    dCtx.lineTo(cx, cy + r)
    dCtx.lineTo(cx - r, cy)
    dCtx.closePath()
    dCtx.fill()

    bCtx.beginPath()
    bCtx.moveTo(cx, cy - r)
    bCtx.lineTo(cx + r, cy)
    bCtx.lineTo(cx, cy + r)
    bCtx.lineTo(cx - r, cy)
    bCtx.closePath()
    bCtx.fill()

    dCtx.strokeStyle = 'rgba(86, 66, 48, 0.5)'
    dCtx.lineWidth = 2.2
    dCtx.stroke()

    bCtx.fillStyle = '#ffffff'
    bCtx.beginPath()
    bCtx.arc(cx, cy, r * 0.28, 0, Math.PI * 2)
    bCtx.fill()
    bCtx.fillStyle = '#c8c8c8'
    bCtx.beginPath()
    bCtx.arc(cx, cy, r * 0.56, 0, Math.PI * 2)
    bCtx.lineWidth = 3
    bCtx.strokeStyle = '#b4b4b4'
    bCtx.stroke()
  }

  for (let i = 0; i < 24; i++) {
    const x = hash2(i, 131.1) * S
    const y = hash2(i, 137.9) * S * 0.35
    const w = 4 + hash2(i, 139.3) * 14
    const h = 60 + hash2(i, 143.7) * 180
    drawStreak(dCtx, x, y, w, h, 'rgba(68,70,54,0.15)', 0)
  }

  for (let i = 0; i < 900; i++) {
    const x = hash2(i, 6.1) * S
    const y = hash2(i, 2.9) * S
    const rad = 2 + hash2(i, 8.4) * 12
    const flake = hash2(i, 15.2) > 0.88
    dCtx.fillStyle = flake ? 'rgba(164, 92, 64, 0.24)' : 'rgba(58, 52, 42, 0.08)'
    dCtx.beginPath(); dCtx.arc(x, y, rad, 0, Math.PI * 2); dCtx.fill()
    if (flake) {
      dCtx.strokeStyle = 'rgba(80,55,40,0.35)'
      dCtx.lineWidth = 1
      dCtx.beginPath(); dCtx.arc(x, y, rad, 0, Math.PI * 2); dCtx.stroke()
      bCtx.fillStyle = 'rgba(45, 45, 45, 0.4)'
      bCtx.beginPath(); bCtx.arc(x, y, rad * 0.8, 0, Math.PI * 2); bCtx.fill()
    }
  }

  for (let i = 0; i < 18; i++) {
    const x = hash2(i, 151.7) * S
    const y = hash2(i, 157.3) * S
    drawJaggedCrack(dCtx, x, y, 60 + hash2(i, 163.1) * 110, i + 17, 'rgba(58,46,34,0.55)', 1.2, S)
    drawJaggedCrack(bCtx, x, y, 60 + hash2(i, 163.1) * 110, i + 17, 'rgba(38,38,38,0.75)', 1.8, S)
  }

  for (let i = 0; i < 1400; i++) {
    const x = hash2(i, 173.3) * S
    const y = hash2(i, 179.1) * S
    dCtx.fillStyle = 'rgba(90,78,62,0.12)'
    dCtx.fillRect(x, y, 1.2, 1.2)
    bCtx.fillStyle = 'rgba(60,60,60,0.22)'
    bCtx.fillRect(x, y, 1.6, 1.6)
  }

  const map = setupTexture(diff.canvas, true, 8)
  const bumpMap = setupTexture(bump.canvas, false, 8)
  return { map, bumpMap }
}

export function createStuccoAgedMaps(): StuccoAgedMaps {
  const S = 512
  const diff = makeCanvas(S)
  const bump = makeCanvas(256)
  const dCtx = diff.ctx
  const bCtx = bump.ctx
  bCtx.fillStyle = '#8c8c8c'
  bCtx.fillRect(0, 0, 256, 256)

  const img = dCtx.createImageData(S, S)
  for (let py = 0; py < S; py++) {
    const v = py / S
    for (let px = 0; px < S; px++) {
      const u = px / S
      const n = tileFbm(u, v, 4, 3)
      const n2 = tileFbm(u + 0.23, v + 0.41, 8, 2)
      const shade = (n - 0.5) * 34 + (n2 - 0.5) * 12
      const idx = (py * S + px) * 4
      img.data[idx] = clampByte(230 + shade)
      img.data[idx + 1] = clampByte(219 + shade * 0.95)
      img.data[idx + 2] = clampByte(200 + shade * 0.85)
      img.data[idx + 3] = 255
    }
  }
  dCtx.putImageData(img, 0, 0)

  for (let i = 0; i < 42; i++) {
    const x = hash2(i, 7.3) * S
    const y = hash2(i, 11.1) * S * 0.4
    const w = 5 + hash2(i, 13.9) * 18
    const h = 80 + hash2(i, 17.3) * 230
    const kind = hash2(i, 19.7)
    drawStreak(
      dCtx,
      x,
      y,
      w,
      h,
      kind > 0.68 ? 'rgba(96,104,76,0.20)' : kind > 0.34 ? 'rgba(84,72,58,0.18)' : 'rgba(246,238,224,0.14)',
      0,
    )
  }

  for (let i = 0; i < 16; i++) {
    const x = hash2(i, 23.1) * S
    const y = hash2(i, 29.3) * S
    const rx = 8 + hash2(i, 31.7) * 20
    const ry = 7 + hash2(i, 37.9) * 18
    dCtx.fillStyle = 'rgba(164, 104, 74, 0.42)'
    dCtx.beginPath(); dCtx.ellipse(x, y, rx, ry, hash2(i, 41.3) * Math.PI, 0, Math.PI * 2); dCtx.fill()
    dCtx.strokeStyle = 'rgba(68,48,34,0.45)'
    dCtx.lineWidth = 1.4
    dCtx.stroke()
    dCtx.fillStyle = 'rgba(92, 62, 46, 0.35)'
    dCtx.beginPath(); dCtx.ellipse(x + rx * 0.18, y + ry * 0.12, rx * 0.55, ry * 0.5, 0, 0, Math.PI * 2); dCtx.fill()
    bCtx.fillStyle = 'rgba(46,46,46,0.62)'
    bCtx.beginPath(); bCtx.ellipse(x * 0.5, y * 0.5, rx * 0.5, ry * 0.5, 0, 0, Math.PI * 2); bCtx.fill()
  }

  for (let i = 0; i < 22; i++) {
    const x = hash2(i, 43.7) * S
    const y = hash2(i, 47.1) * S
    const len = 60 + hash2(i, 53.3) * 150
    drawJaggedCrack(dCtx, x, y, len, i + 43, 'rgba(56,46,36,0.55)', 1.1, S)
    drawJaggedCrack(bCtx, x * 0.5, y * 0.5, len * 0.5, i + 43, 'rgba(38,38,38,0.8)', 1.1, 256)
  }

  for (let i = 0; i < 520; i++) {
    const x = hash2(i, 59.1) * S
    const y = hash2(i, 61.7) * S
    const rx = 1.5 + hash2(i, 67.3) * 4
    dCtx.fillStyle = 'rgba(150,98,70,0.35)'
    dCtx.beginPath(); dCtx.ellipse(x, y, rx, rx * (0.6 + hash2(i, 71.9) * 0.7), 0, 0, Math.PI * 2); dCtx.fill()
    bCtx.fillStyle = 'rgba(66,66,66,0.55)'
    bCtx.beginPath(); bCtx.arc(x * 0.5, y * 0.5, Math.max(0.7, rx * 0.45), 0, Math.PI * 2); bCtx.fill()
  }

  for (let i = 0; i < 1800; i++) {
    const x = hash2(i, 73.3) * S
    const y = hash2(i, 79.9) * S
    dCtx.fillStyle = hash2(i, 83.1) > 0.5 ? 'rgba(104,88,68,0.14)' : 'rgba(250,244,232,0.12)'
    dCtx.fillRect(x, y, 1.3, 1.3)
    bCtx.fillStyle = 'rgba(70,70,70,0.25)'
    bCtx.fillRect(x * 0.5, y * 0.5, 1, 1)
  }

  bCtx.fillStyle = 'rgba(140,140,140,0.18)'
  for (let i = 0; i < 600; i++) {
    const x = hash2(i, 91.3) * 256
    const y = hash2(i, 97.7) * 256
    bCtx.fillRect(x, y, 2, 2)
  }
  bCtx.fillStyle = 'rgba(60,60,60,0.16)'
  for (let i = 0; i < 500; i++) {
    const x = hash2(i, 101.3) * 256
    const y = hash2(i, 107.7) * 256
    bCtx.fillRect(x, y, 2, 2)
  }

  const map = setupTexture(diff.canvas, true, 8)
  const bumpMap = setupTexture(bump.canvas, false, 8)
  return { map, bumpMap }
}

export function createStJosephPlasterTexture(): THREE.CanvasTexture {
  const S = 512
  const { canvas, ctx } = makeCanvas(S)
  const img = ctx.createImageData(S, S)
  for (let py = 0; py < S; py++) {
    const v = py / S
    for (let px = 0; px < S; px++) {
      const u = px / S
      const n = tileFbm(u, v, 4, 3)
      const n2 = tileFbm(u + 0.31, v + 0.17, 8, 2)
      const shade = (n - 0.5) * 30 + (n2 - 0.5) * 12
      const idx = (py * S + px) * 4
      img.data[idx] = clampByte(228 + shade)
      img.data[idx + 1] = clampByte(185 + shade * 0.85)
      img.data[idx + 2] = clampByte(88 + shade * 0.55)
      img.data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)

  for (let i = 0; i < 26; i++) {
    const x = hash2(i, 5.3) * S
    const y = hash2(i, 7.9) * S * 0.4
    const w = 4 + hash2(i, 11.1) * 14
    const h = 60 + hash2(i, 13.7) * 170
    drawStreak(ctx, x, y, w, h, 'rgba(150,110,50,0.18)', 0)
  }
  for (let i = 0; i < 1100; i++) {
    const x = hash2(i, 17.9) * S
    const y = hash2(i, 19.3) * S
    ctx.fillStyle = hash2(i, 23.7) > 0.5 ? 'rgba(250,232,170,0.12)' : 'rgba(140,104,40,0.10)'
    ctx.fillRect(x, y, 1.2, 1.2)
  }
  for (let i = 0; i < 16; i++) {
    const x = hash2(i, 29.1) * S
    const y = hash2(i, 31.3) * S
    drawJaggedCrack(ctx, x, y, 50 + hash2(i, 37.7) * 110, i + 101, 'rgba(112,84,38,0.5)', 1, S)
  }
  for (let i = 0; i < 12; i++) {
    const x = hash2(i, 41.3) * S
    const y = hash2(i, 43.7) * S
    const rx = 8 + hash2(i, 47.1) * 22
    const ry = 5 + hash2(i, 53.9) * 16
    ctx.fillStyle = 'rgba(250,238,204,0.28)'
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, hash2(i, 59.3) * Math.PI, 0, Math.PI * 2); ctx.fill()
  }

  const trim = '#f4ede1'
  const shadow = 'rgba(128,104,54,0.35)'
  const bandV = 34
  const bandH = 22
  ctx.fillStyle = trim
  ctx.fillRect(0, 0, S, bandV)
  ctx.fillRect(0, S - bandV, S, bandV)
  ctx.fillRect(0, 0, bandH, S)
  ctx.fillRect(S - bandH, 0, bandH, S)
  ctx.fillStyle = shadow
  ctx.fillRect(0, bandV, S, 2)
  ctx.fillRect(0, S - bandV - 2, S, 2)
  ctx.fillRect(bandH, 0, 2, S)
  ctx.fillRect(S - bandH - 2, 0, 2, S)
  const trimGrain: Array<[number, number]> = [];
  for (let i = 0; i < 420; i++) trimGrain.push([hash2(i, 61.7) * S, hash2(i, 67.3) * S])
  for (let i = 0; i < trimGrain.length; i++) {
    const [x, y] = trimGrain[i]
    const onTrim = y < bandV || y > S - bandV || x < bandH || x > S - bandH
    if (!onTrim) continue
    ctx.fillStyle = hash2(i, 71.1) > 0.5 ? 'rgba(210,198,174,0.28)' : 'rgba(255,252,244,0.35)'
    ctx.fillRect(x, y, 2, 2)
  }
  for (let i = 0; i < 14; i++) {
    const along = hash2(i, 73.9) * S
    const onTop = hash2(i, 79.3) > 0.5
    const y = onTop ? bandV - 2 : S - bandV
    drawStreak(ctx, along, y, 3 + hash2(i, 83.1) * 6, 14 + hash2(i, 89.7) * 26, 'rgba(126,104,60,0.20)', 0)
  }

  return setupTexture(canvas, true, 8)
}

export function createRoofTileTexture(): THREE.CanvasTexture {
  const S = 512
  const { canvas, ctx } = makeCanvas(S)
  ctx.fillStyle = '#c8bca8'
  ctx.fillRect(0, 0, S, S)

  const rows = 8
  const cols = 8
  const rowH = S / rows
  const colW = S / cols
  for (let row = 0; row < rows; row++) {
    const off = (row % 2) * (colW * 0.5)
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + off
      const y = row * rowH
      const seed = hash2(col * 3.1 + row * 17.3, row * 5.7)
      const lum = 0.86 + (seed - 0.5) * 0.16
      const g = ctx.createLinearGradient(x, 0, x + colW, 0)
      g.addColorStop(0, `rgb(${clampByte(196 * lum)},${clampByte(186 * lum)},${clampByte(168 * lum)})`)
      g.addColorStop(0.5, `rgb(${clampByte(242 * lum)},${clampByte(234 * lum)},${clampByte(221 * lum)})`)
      g.addColorStop(1, `rgb(${clampByte(196 * lum)},${clampByte(186 * lum)},${clampByte(168 * lum)})`)
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(x + 1, y)
      ctx.lineTo(x + colW - 1, y)
      ctx.lineTo(x + colW - 1, y + rowH - 8)
      ctx.quadraticCurveTo(x + colW * 0.5, y + rowH + 3, x + 1, y + rowH - 8)
      ctx.closePath()
      ctx.fill()

      ctx.strokeStyle = 'rgba(92,76,58,0.5)'
      ctx.lineWidth = 1.5
      ctx.stroke()

      const gOverlap = ctx.createLinearGradient(0, y, 0, y + 12)
      gOverlap.addColorStop(0, 'rgba(60,46,32,0.42)')
      gOverlap.addColorStop(1, 'rgba(60,46,32,0)')
      ctx.fillStyle = gOverlap
      ctx.fillRect(x + 1, y, colW - 2, 12)

      if (hash2(seed * 9.1, row * 3.3) > 0.86) {
        const cx = x + colW * (0.2 + hash2(seed * 4.7, 2.1) * 0.6)
        ctx.fillStyle = 'rgba(84,66,50,0.5)'
        ctx.beginPath()
        ctx.ellipse(cx, y + rowH - 10, 4 + seed * 5, 3 + seed * 3, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  for (let i = 0; i < 32; i++) {
    const x = hash2(i, 7.1) * S
    const y = hash2(i, 11.3) * S * 0.4
    const w = 4 + hash2(i, 13.7) * 10
    const h = 70 + hash2(i, 17.9) * 200
    drawStreak(ctx, x, y, w, h, hash2(i, 19.1) > 0.55 ? 'rgba(56,60,42,0.20)' : 'rgba(52,38,28,0.17)', 0)
  }

  for (let i = 0; i < 500; i++) {
    const x = hash2(i, 23.3) * S
    const y = hash2(i, 29.7) * S
    const r = 1 + hash2(i, 31.1) * 3.4
    const lichen = hash2(i, 37.3) > 0.55
    ctx.fillStyle = lichen ? 'rgba(176,170,138,0.20)' : 'rgba(64,58,44,0.18)'
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  }

  for (let i = 0; i < 150; i++) {
    const x = hash2(i, 41.3) * S
    const y = hash2(i, 43.9) * S
    ctx.fillStyle = 'rgba(255,252,242,0.14)'
    ctx.beginPath(); ctx.ellipse(x, y, 2 + hash2(i, 47.7) * 5, 1 + hash2(i, 53.1) * 2, 0, 0, Math.PI * 2); ctx.fill()
  }

  return setupTexture(canvas, true, 8)
}

export function createGoldLeafMaps(): GoldLeafMaps {
  const S = 512
  const diff = makeCanvas(S)
  const rough = makeCanvas(128)
  const dCtx = diff.ctx
  const rCtx = rough.ctx

  const img = dCtx.createImageData(S, S)
  for (let py = 0; py < S; py++) {
    const v = py / S
    for (let px = 0; px < S; px++) {
      const u = px / S
      const n = tileFbm(u, v, 4, 3)
      const n2 = tileFbm(u + 0.19, v + 0.43, 8, 2)
      const shade = (n - 0.5) * 46 + (n2 - 0.5) * 18
      const idx = (py * S + px) * 4
      img.data[idx] = clampByte(238 + shade)
      img.data[idx + 1] = clampByte(190 + shade * 0.8)
      img.data[idx + 2] = clampByte(82 + shade * 0.45)
      img.data[idx + 3] = 255
    }
  }
  dCtx.putImageData(img, 0, 0)

  const leaf = S / 8
  dCtx.strokeStyle = 'rgba(150,105,30,0.42)'
  dCtx.lineWidth = 1.4
  for (let i = 0; i <= 8; i++) {
    const p = i * leaf
    dCtx.beginPath(); dCtx.moveTo(p, 0); dCtx.lineTo(p, S); dCtx.stroke()
    dCtx.beginPath(); dCtx.moveTo(0, p); dCtx.lineTo(S, p); dCtx.stroke()
    dCtx.strokeStyle = 'rgba(255,228,150,0.22)'
    dCtx.lineWidth = 1
    dCtx.beginPath(); dCtx.moveTo(p + 1.5, 0); dCtx.lineTo(p + 1.5, S); dCtx.stroke()
    dCtx.strokeStyle = 'rgba(150,105,30,0.42)'
    dCtx.lineWidth = 1.4
  }

  for (let i = 0; i < 90; i++) {
    const cx = hash2(i, 7.3) * S
    const cy = hash2(i, 11.9) * S
    for (let k = 0; k < 4; k++) {
      const x0 = cx + (hash2(i * 4 + k, 13.1) - 0.5) * 26
      const y0 = cy + (hash2(i * 4 + k, 17.7) - 0.5) * 26
      drawJaggedCrack(dCtx, x0, y0, 10 + hash2(i * 4 + k, 19.3) * 26, i * 4 + k + 201, 'rgba(118,82,28,0.5)', 0.8, S)
    }
  }

  for (let i = 0; i < 46; i++) {
    const x = hash2(i, 23.7) * S
    const y = hash2(i, 29.3) * S
    const rx = 2 + hash2(i, 31.7) * 7
    const ry = 1.5 + hash2(i, 37.1) * 5
    dCtx.fillStyle = 'rgba(92,48,26,0.5)'
    dCtx.beginPath(); dCtx.ellipse(x, y, rx, ry, hash2(i, 41.3) * Math.PI, 0, Math.PI * 2); dCtx.fill()
    dCtx.strokeStyle = 'rgba(176,112,42,0.4)'
    dCtx.lineWidth = 1
    dCtx.stroke()
  }

  for (let i = 0; i < 20; i++) {
    const x = hash2(i, 47.3) * S
    const y = hash2(i, 53.9) * S * 0.4
    drawStreak(dCtx, x, y, 4 + hash2(i, 59.1) * 10, 60 + hash2(i, 61.7) * 160, 'rgba(126,88,28,0.16)', 0)
  }

  rCtx.fillStyle = 'rgb(66,66,66)'
  rCtx.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 80; i++) {
    const x = hash2(i, 67.1) * 128
    const y = hash2(i, 71.3) * 128
    const r = 2 + hash2(i, 73.9) * 9
    rCtx.fillStyle = hash2(i, 79.3) > 0.5 ? 'rgba(120,120,120,0.55)' : 'rgba(170,170,170,0.5)'
    rCtx.beginPath(); rCtx.arc(x, y, r, 0, Math.PI * 2); rCtx.fill()
  }
  rCtx.strokeStyle = 'rgba(190,190,190,0.6)'
  rCtx.lineWidth = 1
  for (let i = 1; i < 8; i++) {
    const p = (i * 128) / 8
    rCtx.beginPath(); rCtx.moveTo(p, 0); rCtx.lineTo(p, 128); rCtx.stroke()
    rCtx.beginPath(); rCtx.moveTo(0, p); rCtx.lineTo(128, p); rCtx.stroke()
  }

  const map = setupTexture(diff.canvas, true, 8)
  const roughnessMap = setupTexture(rough.canvas, false, 4)
  return { map, roughnessMap }
}

export function createBronzePatinaTexture(): THREE.CanvasTexture {
  const S = 512
  const { canvas, ctx } = makeCanvas(S)
  const img = ctx.createImageData(S, S)
  for (let py = 0; py < S; py++) {
    const v = py / S
    for (let px = 0; px < S; px++) {
      const u = px / S
      const n = tileFbm(u, v, 4, 3)
      const n2 = tileFbm(u + 0.29, v + 0.13, 8, 2)
      let r = 74 + (n - 0.5) * 36 + (n2 - 0.5) * 14
      let g = 66 + (n - 0.5) * 30 + (n2 - 0.5) * 12
      let b = 52 + (n - 0.5) * 24
      if (n > 0.62) {
        const t = (n - 0.62) * 3.2
        r += (82 - r) * t
        g += (114 - g) * t
        b += (96 - b) * t
      }
      if (n2 > 0.68) {
        const t = (n2 - 0.68) * 3
        r += (120 - r) * t
        g += (100 - g) * t
        b += (66 - b) * t
      }
      if (n2 < 0.3) {
        const t = (0.3 - n2) * 2.6
        r += (48 - r) * t
        g += (40 - g) * t
        b += (30 - b) * t
      }
      const idx = (py * S + px) * 4
      img.data[idx] = clampByte(r)
      img.data[idx + 1] = clampByte(g)
      img.data[idx + 2] = clampByte(b)
      img.data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)

  for (let i = 0; i < 26; i++) {
    const x = hash2(i, 5.9) * S
    const y = hash2(i, 9.1) * S * 0.4
    const w = 3 + hash2(i, 11.7) * 9
    const h = 50 + hash2(i, 13.3) * 150
    drawStreak(ctx, x, y, w, h, i % 2 === 0 ? 'rgba(70,106,88,0.22)' : 'rgba(38,32,26,0.18)', 0)
  }
  for (let i = 0; i < 800; i++) {
    const x = hash2(i, 17.3) * S
    const y = hash2(i, 19.9) * S
    const r = 0.8 + hash2(i, 23.1) * 2.6
    ctx.fillStyle = hash2(i, 29.7) > 0.5 ? 'rgba(102,132,106,0.22)' : 'rgba(36,28,22,0.25)'
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  }
  for (let i = 0; i < 90; i++) {
    const x = hash2(i, 31.3) * S
    const y = hash2(i, 37.9) * S
    const angle = hash2(i, 41.1) * Math.PI
    const len = 6 + hash2(i, 43.7) * 22
    ctx.strokeStyle = 'rgba(160,138,94,0.20)'
    ctx.lineWidth = 0.8
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len); ctx.stroke()
  }

  return setupTexture(canvas, true, 8)
}

export function createRopeTexture(): THREE.CanvasTexture {
  const S = 256
  const { canvas, ctx } = makeCanvas(S)
  ctx.fillStyle = '#b89d74'
  ctx.fillRect(0, 0, S, S)

  const shift = S * 0.5
  for (let i = -S; i < S * 2; i += 16) {
    ctx.strokeStyle = 'rgba(74,58,38,0.5)'
    ctx.lineWidth = 4
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + shift, S); ctx.stroke()
    ctx.strokeStyle = 'rgba(244,226,186,0.34)'
    ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.moveTo(i + 5, 0); ctx.lineTo(i + shift + 5, S); ctx.stroke()
  }
  for (let i = -S; i < S * 2; i += 4) {
    ctx.strokeStyle = i % 8 === 0 ? 'rgba(70,54,34,0.16)' : 'rgba(240,222,184,0.14)'
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + shift, S); ctx.stroke()
  }
  for (let i = 0; i < 260; i++) {
    const x = hash2(i, 3.7) * S
    const y = hash2(i, 7.9) * S
    const len = 5 + hash2(i, 11.3) * 12
    ctx.strokeStyle = hash2(i, 13.1) > 0.5 ? 'rgba(86,68,44,0.3)' : 'rgba(236,218,178,0.24)'
    ctx.lineWidth = 0.8
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len * 0.45, y + len); ctx.stroke()
  }
  for (let i = 0; i < 14; i++) {
    const x = hash2(i, 17.7) * S
    const y = hash2(i, 19.3) * S
    ctx.fillStyle = 'rgba(70,56,36,0.16)'
    ctx.beginPath(); ctx.arc(x, y, 6 + hash2(i, 23.1) * 14, 0, Math.PI * 2); ctx.fill()
  }

  return setupTexture(canvas, true, 8)
}

export function createGraniteOysterMaps(): GraniteOysterMaps {
  const S = 512
  const diff = makeCanvas(S)
  const bump = makeCanvas(256)
  const dCtx = diff.ctx
  const bCtx = bump.ctx

  const img = dCtx.createImageData(S, S)
  for (let py = 0; py < S; py++) {
    const v = py / S
    for (let px = 0; px < S; px++) {
      const u = px / S
      const n = tileFbm(u, v, 4, 3)
      const grain = hash2(px * 0.71, py * 1.13)
      const grain2 = hash2(px * 0.37 + 7.1, py * 0.53 + 3.3)
      let shade = (n - 0.5) * 30
      if (grain < 0.09) shade -= 30
      else if (grain > 0.93) shade += 26
      if (grain2 > 0.9) shade -= 18
      let r = 132 + shade + (grain2 > 0.95 ? 18 : 0)
      let g = 127 + shade * 0.95
      let b = 118 + shade * 0.85
      const idx = (py * S + px) * 4
      img.data[idx] = clampByte(r)
      img.data[idx + 1] = clampByte(g)
      img.data[idx + 2] = clampByte(b)
      img.data[idx + 3] = 255
    }
  }
  dCtx.putImageData(img, 0, 0)

  for (let row = 0; row <= 4; row++) {
    const y = row * (S / 4)
    dCtx.strokeStyle = 'rgba(48,44,38,0.55)'
    dCtx.lineWidth = 3
    dCtx.beginPath(); dCtx.moveTo(0, y); dCtx.lineTo(S, y); dCtx.stroke()
    dCtx.strokeStyle = 'rgba(206,200,186,0.28)'
    dCtx.lineWidth = 1.5
    dCtx.beginPath(); dCtx.moveTo(0, y + 3); dCtx.lineTo(S, y + 3); dCtx.stroke()
    const off = (row % 2) * 96
    for (let x = off; x <= S; x += 192) {
      dCtx.strokeStyle = 'rgba(48,44,38,0.5)'
      dCtx.lineWidth = 2.5
      dCtx.beginPath(); dCtx.moveTo(x, y); dCtx.lineTo(x, y + S / 4); dCtx.stroke()
    }
  }

  bCtx.fillStyle = '#9c9c9c'
  bCtx.fillRect(0, 0, 256, 256)
  bCtx.strokeStyle = '#3a3a3a'
  bCtx.lineWidth = 3
  for (let row = 0; row <= 4; row++) {
    const y = row * 64
    bCtx.beginPath(); bCtx.moveTo(0, y); bCtx.lineTo(256, y); bCtx.stroke()
    const off = (row % 2) * 48
    for (let x = off; x <= 256; x += 96) {
      bCtx.beginPath(); bCtx.moveTo(x, y); bCtx.lineTo(x, y + 64); bCtx.stroke()
    }
  }

  for (let c = 0; c < 34; c++) {
    const cx = hash2(c, 3.1) * S
    const cy = hash2(c, 7.7) * S
    const count = 3 + Math.floor(hash2(c, 11.3) * 6)
    for (let k = 0; k < count; k++) {
      const x = cx + (hash2(c * 9 + k, 13.7) - 0.5) * 46
      const y = cy + (hash2(c * 9 + k, 17.1) - 0.5) * 34
      const rx = 2.4 + hash2(c * 9 + k, 19.9) * 5.4
      const ry = 1.8 + hash2(c * 9 + k, 23.3) * 3.8
      const rot = hash2(c * 9 + k, 29.7) * Math.PI
      dCtx.fillStyle = 'rgba(46,40,34,0.72)'
      dCtx.beginPath(); dCtx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); dCtx.fill()
      dCtx.strokeStyle = 'rgba(206,198,178,0.38)'
      dCtx.lineWidth = 1.1
      dCtx.stroke()
      dCtx.fillStyle = 'rgba(80,70,58,0.5)'
      dCtx.beginPath(); dCtx.ellipse(x - rx * 0.2, y - ry * 0.25, rx * 0.45, ry * 0.4, rot, 0, Math.PI * 2); dCtx.fill()
      bCtx.fillStyle = 'rgba(38,38,38,0.78)'
      bCtx.beginPath(); bCtx.ellipse(x * 0.5, y * 0.5, rx * 0.5, ry * 0.5, rot, 0, Math.PI * 2); bCtx.fill()
    }
  }

  for (let i = 0; i < 1100; i++) {
    const x = hash2(i, 31.3) * S
    const y = hash2(i, 37.9) * S
    const r = 0.7 + hash2(i, 41.1) * 1.8
    dCtx.fillStyle = i % 3 === 0 ? 'rgba(38,34,28,0.45)' : 'rgba(190,184,168,0.3)'
    dCtx.beginPath(); dCtx.arc(x, y, r, 0, Math.PI * 2); dCtx.fill()
    bCtx.fillStyle = 'rgba(60,60,60,0.4)'
    bCtx.beginPath(); bCtx.arc(x * 0.5, y * 0.5, Math.max(0.6, r * 0.5), 0, Math.PI * 2); bCtx.fill()
  }

  for (let i = 0; i < 20; i++) {
    const x = hash2(i, 43.1) * S
    const y = hash2(i, 47.3) * S * 0.5
    drawStreak(dCtx, x, y, 5 + hash2(i, 53.7) * 12, 50 + hash2(i, 59.3) * 120, i % 2 === 0 ? 'rgba(56,66,46,0.16)' : 'rgba(44,40,34,0.16)', 0)
  }

  const map = setupTexture(diff.canvas, true, 8)
  const bumpMap = setupTexture(bump.canvas, false, 8)
  return { map, bumpMap }
}

export function createBlackLacquerGoldMaps(): LacquerGoldMaps {
  const S = 512
  const diff = makeCanvas(S)
  const rough = makeCanvas(128)
  const dCtx = diff.ctx
  const rCtx = rough.ctx

  const img = dCtx.createImageData(S, S)
  const rImg = rCtx.createImageData(128, 128)
  for (let py = 0; py < S; py++) {
    const v = py / S
    for (let px = 0; px < S; px++) {
      const u = px / S
      const n = tileFbm(u, v, 4, 3)
      const n2 = tileFbm(u + 0.41, v + 0.27, 8, 2)
      const idx = (py * S + px) * 4
      const gold = n > 0.62 && n2 > 0.38
      if (gold) {
        const t = Math.min(1, (n - 0.6) * 5)
        img.data[idx] = clampByte(34 + t * 188)
        img.data[idx + 1] = clampByte(26 + t * 144)
        img.data[idx + 2] = clampByte(20 + t * 58)
      } else {
        const shade = (n2 - 0.5) * 16
        img.data[idx] = clampByte(30 + shade)
        img.data[idx + 1] = clampByte(23 + shade * 0.9)
        img.data[idx + 2] = clampByte(18 + shade * 0.8)
      }
      img.data[idx + 3] = 255
    }
  }
  dCtx.putImageData(img, 0, 0)

  for (let i = 0; i < 70; i++) {
    const x = hash2(i, 5.3) * S
    const y = hash2(i, 9.7) * S
    drawJaggedCrack(dCtx, x, y, 20 + hash2(i, 13.1) * 70, i + 301, 'rgba(8,6,4,0.65)', 1, S)
  }
  for (let i = 0; i < 30; i++) {
    const x = hash2(i, 17.3) * S
    const y = hash2(i, 19.9) * S
    const rx = 4 + hash2(i, 23.7) * 16
    const ry = 3 + hash2(i, 29.1) * 10
    dCtx.fillStyle = 'rgba(196,188,164,0.18)'
    dCtx.beginPath(); dCtx.ellipse(x, y, rx, ry, hash2(i, 31.3) * Math.PI, 0, Math.PI * 2); dCtx.fill()
  }
  for (let i = 0; i < 90; i++) {
    const x = hash2(i, 37.9) * S
    const y = hash2(i, 41.3) * S
    const rx = 1.5 + hash2(i, 43.7) * 5
    const ry = 1 + hash2(i, 47.1) * 3
    dCtx.fillStyle = 'rgba(214,170,74,0.55)'
    dCtx.beginPath(); dCtx.ellipse(x, y, rx, ry, hash2(i, 53.3) * Math.PI, 0, Math.PI * 2); dCtx.fill()
  }

  for (let py = 0; py < 128; py++) {
    const v = py / 128
    for (let px = 0; px < 128; px++) {
      const u = px / 128
      const n = tileFbm(u, v, 4, 3)
      const n2 = tileFbm(u + 0.41, v + 0.27, 8, 2)
      const gold = n > 0.62 && n2 > 0.38
      const idx = (py * 128 + px) * 4
      const worn = n2 > 0.78 ? 1 : 0
      const val = worn ? 176 : gold ? 74 : 96
      rImg.data[idx] = val
      rImg.data[idx + 1] = val
      rImg.data[idx + 2] = val
      rImg.data[idx + 3] = 255
    }
  }
  rCtx.putImageData(rImg, 0, 0)

  const map = setupTexture(diff.canvas, true, 8)
  const roughnessMap = setupTexture(rough.canvas, false, 4)
  return { map, roughnessMap }
}

export function makeBrickMaterial(
  brickTex: BrickMaps,
  repeatX = 3,
  repeatY = 3,
  tint = 0xd8886c,
): THREE.MeshStandardMaterial {
  const m = brickTex.map.clone()
  const b = brickTex.bumpMap.clone()
  const r = brickTex.roughnessMap.clone()
  m.needsUpdate = b.needsUpdate = r.needsUpdate = true
  m.repeat.set(repeatX, repeatY)
  b.repeat.set(repeatX, repeatY)
  r.repeat.set(repeatX, repeatY)
  return new THREE.MeshStandardMaterial({
    color: tint,
    map: m,
    bumpMap: b,
    bumpScale: 0.16,
    roughnessMap: r,
    roughness: 0.9,
    metalness: 0.03,
  })
}
