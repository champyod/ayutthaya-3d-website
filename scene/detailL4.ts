// Hero Slice 4 (L4 Portuguese Quarter / St Joseph): full replacement builder.
// Drop-in for landmarks.ts buildPortugueseAndStJoseph (same root transform, name, parts map and lanterns list).
// Registers parts ruins / church / tower (tower = shared tower group inside the church group) before the
// part-box snapshot and merge pass. The modern white shelter + boardwalk sit in an always-visible modern layer
// group (userData.modern/dynamic, no detailState gating) so they never pop in or out. No Thai copy/data/CSS;
// 17th c. timber church state and 1767 siege are out of scope.
import * as THREE from "three"
import type { ArchitectureMaterials } from "./architecture"
import { hash2 } from "./noise"
import { getTerrainHeight } from "./riverSDF"
import { addBanyanCanopy, addPalmTree, type LandmarkMaterials } from "./landmarks"

type PartsMap = Record<string, THREE.Object3D[]>

export type L4Materials = ArchitectureMaterials & {
  stJosephYellow?: THREE.MeshStandardMaterial
  graniteOysterMat?: THREE.MeshStandardMaterial
  hollandaTerracotta?: THREE.MeshStandardMaterial
}

// Scene scale S = 0.55 units per metre (church 42.74x23.11x29.25 m -> 23.5x12.7x16.09;
// San Pedro 50x40 m -> 27.5x22). Tower keeps its live x/z (-0.2, 8.5) on the nave axis and now
// faces the river (+X) so the arrival/focus cameras see the triple-arched facade.
export const L4_LAYOUT = {
  scale: 0.55,
  ruins: { cx: -11, cz: -16.5, halfX: 11, halfZ: 13.75, wallT: 0.42, baseH: 0.42, floorY: 0.06, forecourtY: 0.4 },
  // towerX: the tower's back face is flush with the facade plane (towerX = facadeX + towerHalfWidth 1.35),
  // so the tower stands in front of the nave and its roof instead of piercing the front 1.3 units of the nave.
  church: { z: 8.5, facadeX: -0.25, towerHalfWidth: 1.35, towerX: 1.27, towerZ: 8.5, length: 23.5, width: 12.7, height: 16.09, plinthH: 0.55 },
  modernDetailState: "L4-0",
} as const

const R = L4_LAYOUT.ruins
const C = L4_LAYOUT.church

function addPart(parts: PartsMap, id: string, ...objects: THREE.Object3D[]): void {
  const list = parts[id] ?? []
  for (const obj of objects) list.push(obj)
  parts[id] = list
}

const tmpObj = new THREE.Object3D()

function M(
  p: [number, number, number],
  s: [number, number, number] = [1, 1, 1],
  r: [number, number, number] = [0, 0, 0],
): THREE.Matrix4 {
  tmpObj.position.set(p[0], p[1], p[2])
  tmpObj.rotation.set(r[0], r[1], r[2])
  tmpObj.scale.set(s[0], s[1], s[2])
  tmpObj.updateMatrix()
  return tmpObj.matrix.clone()
}

function makeInstanced(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  matrices: THREE.Matrix4[],
  castShadow = false,
  receiveShadow = false,
): THREE.InstancedMesh {
  const inst = new THREE.InstancedMesh(geo, mat, Math.max(1, matrices.length))
  for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i])
  inst.count = matrices.length
  inst.castShadow = castShadow
  inst.receiveShadow = receiveShadow
  inst.instanceMatrix.needsUpdate = true
  inst.computeBoundingBox()
  inst.computeBoundingSphere()
  return inst
}

function addBox(
  parent: THREE.Object3D,
  mat: THREE.Material,
  w: number, h: number, d: number,
  x: number, y: number, z: number,
  cast = false, receive = false,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  m.castShadow = cast
  m.receiveShadow = receive
  parent.add(m)
  return m
}

function addCyl(
  parent: THREE.Object3D,
  mat: THREE.Material,
  rTop: number, rBot: number, h: number, seg: number,
  x: number, y: number, z: number,
  cast = false,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat)
  m.position.set(x, y, z)
  m.castShadow = cast
  m.receiveShadow = true
  parent.add(m)
  return m
}

function addCone(
  parent: THREE.Object3D,
  mat: THREE.Material,
  r: number, h: number, seg: number,
  x: number, y: number, z: number,
  ry = 0, cast = false,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat)
  m.position.set(x, y, z)
  m.rotation.y = ry
  m.castShadow = cast
  parent.add(m)
  return m
}

function addSphere(
  parent: THREE.Object3D,
  mat: THREE.Material,
  x: number, y: number, z: number,
  sx: number, sy: number, sz: number,
  cast = false,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), mat)
  m.position.set(x, y, z)
  m.scale.set(sx, sy, sz)
  m.castShadow = cast
  parent.add(m)
  return m
}

function addArchRing(
  parent: THREE.Object3D, mat: THREE.Material, radius: number, tube: number,
  x: number, y: number, z: number, face: "x" | "z" | "nz",
): THREE.Mesh {
  const g = new THREE.TorusGeometry(radius, tube, 6, 16, Math.PI)
  if (face === "x") g.rotateY(Math.PI / 2)
  if (face === "nz") g.rotateY(Math.PI)
  const m = new THREE.Mesh(g, mat)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}

function addDisc(
  parent: THREE.Object3D, mat: THREE.Material, radius: number,
  x: number, y: number, z: number, face: "x" | "z" | "nz", half = false,
): THREE.Mesh {
  const g = half ? new THREE.CircleGeometry(radius, 14, 0, Math.PI) : new THREE.CircleGeometry(radius, 14)
  if (face === "x") g.rotateY(Math.PI / 2)
  if (face === "nz") g.rotateY(Math.PI)
  const m = new THREE.Mesh(g, mat)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}

function addRing(
  parent: THREE.Object3D, mat: THREE.Material, radius: number, tube: number,
  x: number, y: number, z: number, face: "x" | "z" | "nz",
): THREE.Mesh {
  const g = new THREE.TorusGeometry(radius, tube, 6, 18)
  if (face === "x") g.rotateY(Math.PI / 2)
  if (face === "nz") g.rotateY(Math.PI)
  const m = new THREE.Mesh(g, mat)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}

// --- L4 church procedural texture atlas (cached once per session) -------------------------------
// Ochre / white plaster, clay roof tiles, door timber, leaded glass, ashlar stone, floor tiles and
// bench timber are drawn onto canvases once and reused by the church materials.

type L4Maps = { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap?: THREE.CanvasTexture }

let l4TextureCache: {
  ochre: L4Maps
  trim: L4Maps
  roof: L4Maps
  door: L4Maps
  glass: L4Maps
  stone: L4Maps
  floor: L4Maps
  bench: L4Maps
} | null = null

function l4Canvas(size: number): { c: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const c = document.createElement("canvas")
  c.width = size
  c.height = size
  const ctx = c.getContext("2d")
  if (!ctx) throw new Error("2D canvas context unavailable")
  return { c, ctx }
}

function l4Tex(c: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function l4NoiseFill(ctx: CanvasRenderingContext2D, size: number, rgb: [number, number, number], count: number, alpha: number): void {
  for (let i = 0; i < count; i++) {
    const x = hash2(i, 1.7) * size
    const y = hash2(i, 4.1) * size
    const r = 0.6 + hash2(i, 8.3) * 2.4
    const k = hash2(i, 3.3)
    const a = alpha * (0.3 + k * 0.7)
    ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a.toFixed(3)})`
    ctx.fillRect(x, y, r, r)
  }
}

function createL4Textures() {
  if (l4TextureCache) return l4TextureCache
  // -- ochre plaster (256): warm yellow ochre with trowel mottling, rain streaks and grime --
  const ochre = (() => {
    const S = 256
    const { c, ctx } = l4Canvas(S)
    const { c: cb, ctx: b } = l4Canvas(S)
    ctx.fillStyle = "#d9a544"
    ctx.fillRect(0, 0, S, S)
    b.fillStyle = "#9a9a9a"
    b.fillRect(0, 0, S, S)
    // broad trowel patches
    for (let i = 0; i < 160; i++) {
      const x = hash2(i, 2.1) * S
      const y = hash2(i, 6.7) * S
      const w = 14 + hash2(i, 9.9) * 54
      const h = 6 + hash2(i, 1.3) * 22
      const warm = hash2(i, 5.5) > 0.5
      ctx.fillStyle = warm ? "rgba(236, 184, 86, 0.16)" : "rgba(166, 108, 38, 0.14)"
      ctx.fillRect(x - w / 2, y - h / 2, w, h)
      b.fillStyle = warm ? "rgba(196, 196, 196, 0.2)" : "rgba(120, 120, 120, 0.2)"
      b.fillRect(x - w / 2, y - h / 2, w, h)
    }
    l4NoiseFill(ctx, S, [255, 232, 178], 1800, 0.10)
    l4NoiseFill(ctx, S, [92, 56, 16], 1400, 0.12)
    l4NoiseFill(b, S, [255, 255, 255], 1400, 0.14)
    l4NoiseFill(b, S, [40, 40, 40], 1400, 0.18)
    // vertical rain streaks from the top
    for (let i = 0; i < 26; i++) {
      const x = hash2(i, 12.1) * S
      const len = 30 + hash2(i, 4.4) * 110
      const w = 1.5 + hash2(i, 7.7) * 3.5
      const g = ctx.createLinearGradient(0, 0, 0, len)
      g.addColorStop(0, "rgba(96, 62, 26, 0.22)")
      g.addColorStop(1, "rgba(96, 62, 26, 0)")
      ctx.fillStyle = g
      ctx.fillRect(x, 0, w, len)
    }
    // fine hairline cracks
    ctx.strokeStyle = "rgba(70, 44, 18, 0.35)"
    ctx.lineWidth = 0.7
    for (let i = 0; i < 14; i++) {
      let x = hash2(i, 15.3) * S
      let y = hash2(i, 17.9) * S
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (let k = 0; k < 6; k++) {
        x += (hash2(i * 7 + k, 3.1) - 0.5) * 18
        y += 5 + hash2(i * 7 + k, 8.8) * 10
        ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    // grime at the base
    const gb = ctx.createLinearGradient(0, S * 0.78, 0, S)
    gb.addColorStop(0, "rgba(80, 48, 18, 0)")
    gb.addColorStop(1, "rgba(80, 48, 18, 0.30)")
    ctx.fillStyle = gb
    ctx.fillRect(0, S * 0.78, S, S * 0.22)
    return { map: l4Tex(c, true), bumpMap: l4Tex(cb, false) }
  })()

  // -- white trim stucco (128): cream with faint mottling and pitting --
  const trim = (() => {
    const S = 128
    const { c, ctx } = l4Canvas(S)
    const { c: cb, ctx: b } = l4Canvas(S)
    ctx.fillStyle = "#f2ead9"
    ctx.fillRect(0, 0, S, S)
    b.fillStyle = "#909090"
    b.fillRect(0, 0, S, S)
    l4NoiseFill(ctx, S, [208, 196, 172], 900, 0.14)
    l4NoiseFill(ctx, S, [255, 255, 250], 700, 0.20)
    l4NoiseFill(b, S, [255, 255, 255], 700, 0.2)
    l4NoiseFill(b, S, [30, 30, 30], 700, 0.22)
    return { map: l4Tex(c, true), bumpMap: l4Tex(cb, false) }
  })()

  // -- clay roof tiles (256): horizontal courses of half-round tiles with vertical ribs --
  const roof = (() => {
    const S = 256
    const { c, ctx } = l4Canvas(S)
    const { c: cb, ctx: b } = l4Canvas(S)
    ctx.fillStyle = "#a5452c"
    ctx.fillRect(0, 0, S, S)
    b.fillStyle = "#8c8c8c"
    b.fillRect(0, 0, S, S)
    const rows = 8
    const cols = 8
    const rh = S / rows
    const cw = S / cols
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const x = k * cw
        const y = r * rh
        const tone = hash2(r * 13.1 + k, 4.9)
        const rr = 128 + tone * 46
        const gg = 58 + tone * 22
        const bb = 38 + tone * 18
        ctx.fillStyle = `rgb(${Math.round(rr)}, ${Math.round(gg)}, ${Math.round(bb)})`
        ctx.fillRect(x, y, cw, rh)
        // light ridge down the tile centre + darker trough at the edges
        const g = ctx.createLinearGradient(x, 0, x + cw, 0)
        g.addColorStop(0, "rgba(40, 14, 8, 0.45)")
        g.addColorStop(0.5, "rgba(255, 190, 150, 0.22)")
        g.addColorStop(1, "rgba(40, 14, 8, 0.45)")
        ctx.fillStyle = g
        ctx.fillRect(x, y, cw, rh)
        // lap shadow under the lower edge of each course
        ctx.fillStyle = "rgba(30, 10, 6, 0.45)"
        ctx.fillRect(x, y + rh - 5, cw, 5)
        // bump: rib profile
        const bg = b.createLinearGradient(x, 0, x + cw, 0)
        bg.addColorStop(0, "#3c3c3c")
        bg.addColorStop(0.5, "#f2f2f2")
        bg.addColorStop(1, "#3c3c3c")
        b.fillStyle = bg
        b.fillRect(x, y, cw, rh)
        b.fillStyle = "#1a1a1a"
        b.fillRect(x, y + rh - 5, cw, 5)
      }
    }
    // moss/weather stains
    l4NoiseFill(ctx, S, [70, 90, 54], 140, 0.14)
    l4NoiseFill(ctx, S, [30, 16, 10], 160, 0.16)
    return { map: l4Tex(c, true), bumpMap: l4Tex(cb, false) }
  })()

  // -- dark timber door (256): vertical planks, iron strap hinges, studs --
  const door = (() => {
    const S = 256
    const { c, ctx } = l4Canvas(S)
    const { c: cb, ctx: b } = l4Canvas(S)
    ctx.fillStyle = "#4b2b17"
    ctx.fillRect(0, 0, S, S)
    b.fillStyle = "#8a8a8a"
    b.fillRect(0, 0, S, S)
    const planks = 5
    const pw = S / planks
    for (let p = 0; p < planks; p++) {
      const x = p * pw
      const tone = 0.82 + hash2(p, 6.3) * 0.3
      ctx.fillStyle = `rgb(${Math.round(84 * tone)}, ${Math.round(48 * tone)}, ${Math.round(26 * tone)})`
      ctx.fillRect(x, 0, pw, S)
      // grain
      for (let g = 0; g < 26; g++) {
        const gx = x + hash2(p * 31 + g, 2.2) * pw
        const gy = hash2(p * 31 + g, 7.7) * S
        ctx.strokeStyle = hash2(p * 31 + g, 4.4) > 0.5 ? "rgba(120, 76, 40, 0.35)" : "rgba(30, 14, 6, 0.35)"
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(gx, gy)
        ctx.lineTo(gx + (hash2(g, 9.1) - 0.5) * 3, gy + 18 + hash2(g, 5.5) * 30)
        ctx.stroke()
      }
      // plank seam
      ctx.fillStyle = "rgba(12, 6, 3, 0.7)"
      ctx.fillRect(x, 0, 2, S)
      b.fillStyle = "#262626"
      b.fillRect(x, 0, 2, S)
    }
    // two iron strap hinges + stud rows
    for (const hy of [S * 0.2, S * 0.8]) {
      ctx.fillStyle = "#2a2622"
      ctx.fillRect(S * 0.07, hy - 7, S * 0.86, 14)
      b.fillStyle = "#f0f0f0"
      b.fillRect(S * 0.07, hy - 7, S * 0.86, 14)
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = "#5c554c"
        ctx.beginPath()
        ctx.arc(S * 0.11 + i * (S * 0.78 / 8), hy, 3, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    // central door seam + ring handle
    ctx.fillStyle = "rgba(8, 4, 2, 0.8)"
    ctx.fillRect(S / 2 - 2, 0, 4, S)
    b.fillStyle = "#1c1c1c"
    b.fillRect(S / 2 - 2, 0, 4, S)
    ctx.strokeStyle = "#7c6a3e"
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(S * 0.4, S * 0.5, 10, 0, Math.PI * 2)
    ctx.stroke()
    return { map: l4Tex(c, true), bumpMap: l4Tex(cb, false) }
  })()

  // -- leaded / coloured glass (128): diamond leading with deep blue + amber panes --
  const glass = (() => {
    const S = 128
    const { c, ctx } = l4Canvas(S)
    ctx.fillStyle = "#14120e"
    ctx.fillRect(0, 0, S, S)
    const cell = 16
    for (let gy = -1; gy * cell < S + cell; gy++) {
      for (let gx = -1; gx * cell < S + cell; gx++) {
        const cx = gx * cell + cell * 0.5 + (gy % 2 === 0 ? 0 : cell * 0.5)
        const cy = gy * cell * 0.75
        const k = hash2(gx * 7.1 + gy * 3.3, 2.7)
        const r = k > 0.62 ? 168 : 18 + k * 26
        const g = k > 0.62 ? 108 : 46 + k * 30
        const b = k > 0.62 ? 44 : 86 + k * 44
        ctx.fillStyle = `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, 0.9)`
        ctx.beginPath()
        ctx.moveTo(cx, cy - cell * 0.55)
        ctx.lineTo(cx + cell * 0.5, cy)
        ctx.lineTo(cx, cy + cell * 0.55)
        ctx.lineTo(cx - cell * 0.5, cy)
        ctx.closePath()
        ctx.fill()
      }
    }
    ctx.strokeStyle = "#0a0908"
    ctx.lineWidth = 2
    for (let gy = -1; gy * cell < S + cell; gy++) {
      for (let gx = -1; gx * cell < S + cell; gx++) {
        const cx = gx * cell + cell * 0.5 + (gy % 2 === 0 ? 0 : cell * 0.5)
        const cy = gy * cell * 0.75
        ctx.beginPath()
        ctx.moveTo(cx, cy - cell * 0.55)
        ctx.lineTo(cx + cell * 0.5, cy)
        ctx.lineTo(cx, cy + cell * 0.55)
        ctx.lineTo(cx - cell * 0.5, cy)
        ctx.closePath()
        ctx.stroke()
      }
    }
    return { map: l4Tex(c, true), bumpMap: l4Tex(c, false) }
  })()

  // -- weathered ashlar stone (256): grey blocks with joints and lichen --
  const stone = (() => {
    const S = 256
    const { c, ctx } = l4Canvas(S)
    const { c: cb, ctx: b } = l4Canvas(S)
    ctx.fillStyle = "#9a9488"
    ctx.fillRect(0, 0, S, S)
    b.fillStyle = "#909090"
    b.fillRect(0, 0, S, S)
    const rows = 6
    const rh = S / rows
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * 34
      for (let x = -off; x < S; x += 68) {
        const tone = 0.86 + hash2(r * 9.1 + x, 3.2) * 0.28
        ctx.fillStyle = `rgb(${Math.round(150 * tone)}, ${Math.round(144 * tone)}, ${Math.round(132 * tone)})`
        ctx.fillRect(x + 1, r * rh + 1, 66, rh - 2)
        ctx.fillStyle = "rgba(58, 52, 44, 0.55)"
        ctx.fillRect(x, r * rh, 2, rh)
        b.fillStyle = "#333333"
        b.fillRect(x, r * rh, 2, rh)
        b.fillStyle = `rgb(${Math.round(140 + tone * 30)}, ${Math.round(140 + tone * 30)}, ${Math.round(140 + tone * 30)})`
        b.fillRect(x + 1, r * rh + 1, 66, rh - 2)
      }
      ctx.fillStyle = "rgba(58, 52, 44, 0.55)"
      ctx.fillRect(0, r * rh, S, 2)
      b.fillStyle = "#333333"
      b.fillRect(0, r * rh, S, 2)
    }
    l4NoiseFill(ctx, S, [70, 78, 58], 180, 0.16)
    l4NoiseFill(ctx, S, [200, 196, 184], 500, 0.12)
    return { map: l4Tex(c, true), bumpMap: l4Tex(cb, false) }
  })()

  // -- terracotta floor tiles (256): two-tone square tiles with joints --
  const floor = (() => {
    const S = 256
    const { c, ctx } = l4Canvas(S)
    const { c: cb, ctx: b } = l4Canvas(S)
    ctx.fillStyle = "#3a2a20"
    ctx.fillRect(0, 0, S, S)
    b.fillStyle = "#505050"
    b.fillRect(0, 0, S, S)
    const n = 4
    const ts = S / n
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const k = hash2(i * 3.3 + j * 11.1, 5.5)
        const checker = (i + j) % 2 === 0
        const rr = checker ? 188 + k * 22 : 152 + k * 20
        const gg = checker ? 108 + k * 16 : 96 + k * 14
        const bb = checker ? 66 + k * 12 : 66 + k * 12
        ctx.fillStyle = `rgb(${Math.round(rr)}, ${Math.round(gg)}, ${Math.round(bb)})`
        ctx.fillRect(i * ts + 2, j * ts + 2, ts - 4, ts - 4)
        b.fillStyle = "#c8c8c8"
        b.fillRect(i * ts + 2, j * ts + 2, ts - 4, ts - 4)
      }
    }
    l4NoiseFill(ctx, S, [40, 30, 22], 420, 0.14)
    l4NoiseFill(ctx, S, [230, 190, 150], 420, 0.10)
    return { map: l4Tex(c, true), bumpMap: l4Tex(cb, false) }
  })()

  // -- bench timber (128): warm teak slats with grain --
  const bench = (() => {
    const S = 128
    const { c, ctx } = l4Canvas(S)
    ctx.fillStyle = "#8c5b33"
    ctx.fillRect(0, 0, S, S)
    for (let i = 0; i < 60; i++) {
      const y = hash2(i, 3.9) * S
      ctx.strokeStyle = hash2(i, 6.6) > 0.5 ? "rgba(120, 80, 44, 0.4)" : "rgba(48, 28, 12, 0.35)"
      ctx.lineWidth = 1 + hash2(i, 2.1) * 1.2
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.bezierCurveTo(S * 0.3, y + (hash2(i, 8.8) - 0.5) * 8, S * 0.7, y + (hash2(i, 5.2) - 0.5) * 8, S, y)
      ctx.stroke()
    }
    return { map: l4Tex(c, true), bumpMap: l4Tex(c, false) }
  })()

  l4TextureCache = { ochre, trim, roof, door, glass, stone, floor, bench }
  return l4TextureCache
}

// World-scaled UV box: BoxGeometry UVs are remapped to world units (u = face width, v = face height)
// so the tiling textures keep a consistent texel density across walls, roofs and plinths of any size.
function addBoxUV(
  parent: THREE.Object3D,
  mat: THREE.Material,
  w: number, h: number, d: number,
  x: number, y: number, z: number,
  cast = false, receive = false,
  uvScale = 1,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d)
  const uv = geo.attributes.uv as THREE.BufferAttribute
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (4 vertices each).
  const faceDims: Array<[number, number]> = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  for (let f = 0; f < 6; f++) {
    const [fw, fh] = faceDims[f]
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k
      uv.setXY(i, uv.getX(i) * fw * uvScale, uv.getY(i) * fh * uvScale)
    }
  }
  uv.needsUpdate = true
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  m.castShadow = cast
  m.receiveShadow = receive
  parent.add(m)
  return m
}

type GableRoofOpts = {
  axis: "x" | "z"
  cx: number
  cz: number
  len: number
  halfSpan: number
  eaveY: number
  ridgeY: number
  overhang?: number
}

type RoofCollect = { ribs: THREE.Matrix4[] }

function addGableRoof(
  group: THREE.Group,
  roofMat: THREE.Material,
  ridgeMat: THREE.Material,
  fasciaMat: THREE.Material,
  o: GableRoofOpts,
  col: RoofCollect,
): void {
  const overhang = o.overhang ?? 0.28
  const run = o.halfSpan + overhang
  const rise = o.ridgeY - o.eaveY
  const slopeLen = Math.hypot(run, rise)
  const angle = Math.atan2(rise, run)
  const midY = (o.ridgeY + o.eaveY) / 2
  for (const s of [-1, 1]) {
    if (o.axis === "x") {
      const slab = addBoxUV(group, roofMat, o.len, 0.12, slopeLen, o.cx, midY, o.cz + s * run * 0.5, true, false, 0.75)
      slab.rotation.x = s > 0 ? angle : -angle
      addBox(group, fasciaMat, o.len, 0.1, 0.1, o.cx, o.eaveY - 0.06, o.cz + s * run, false)
      for (let x = -o.len / 2 + 0.3; x <= o.len / 2 - 0.2; x += 0.42) {
        col.ribs.push(M(
          [o.cx + x, midY + Math.cos(angle) * 0.085, o.cz + s * (run * 0.5 + Math.sin(angle) * 0.085)],
          [0.055, 0.07, slopeLen],
          [s > 0 ? angle : -angle, 0, 0],
        ))
      }
    } else {
      const slab = addBoxUV(group, roofMat, slopeLen, 0.12, o.len, o.cx + s * run * 0.5, midY, o.cz, true, false, 0.75)
      slab.rotation.z = s > 0 ? -angle : angle
      addBox(group, fasciaMat, 0.1, 0.1, o.len, o.cx + s * run, o.eaveY - 0.06, o.cz, false)
      for (let z = -o.len / 2 + 0.3; z <= o.len / 2 - 0.2; z += 0.42) {
        col.ribs.push(M(
          [o.cx + s * (run * 0.5 + Math.sin(angle) * 0.085), midY + Math.cos(angle) * 0.085, o.cz + z],
          [slopeLen, 0.07, 0.055],
          [0, 0, s > 0 ? -angle : angle],
        ))
      }
    }
  }
  if (o.axis === "x") addBox(group, ridgeMat, o.len + 0.08, 0.13, 0.22, o.cx, o.ridgeY + 0.06, o.cz, false)
  else addBox(group, ridgeMat, 0.22, 0.13, o.len + 0.08, o.cx, o.ridgeY + 0.06, o.cz, false)
}

type L4Palette = {
  yellow: THREE.Material
  white: THREE.Material
  roof: THREE.Material
  roofGrey: THREE.MeshStandardMaterial
  roofRib: THREE.MeshStandardMaterial
  maroon: THREE.MeshStandardMaterial
  doorBrown: THREE.MeshStandardMaterial
  darkRecess: THREE.MeshStandardMaterial
  darkMat: THREE.MeshStandardMaterial
  louverWood: THREE.MeshStandardMaterial
  paleOchre: THREE.MeshStandardMaterial
  terracotta: THREE.Material
  soilDark: THREE.MeshStandardMaterial
  soilMid: THREE.MeshStandardMaterial
  soilPale: THREE.MeshStandardMaterial
  clayNatural: THREE.MeshStandardMaterial
  bone: THREE.MeshStandardMaterial
  ivory: THREE.MeshStandardMaterial
  bronze: THREE.MeshStandardMaterial
  silver: THREE.MeshStandardMaterial
  greyStone: THREE.MeshStandardMaterial
  whiteMetal: THREE.MeshStandardMaterial
  whitePost: THREE.MeshStandardMaterial
  railWood: THREE.MeshStandardMaterial
  deckWood: THREE.Material
  globe: THREE.MeshStandardMaterial
  flagYellow: THREE.MeshStandardMaterial
  flagWhite: THREE.MeshStandardMaterial
  flagRed: THREE.MeshStandardMaterial
  flagBlue: THREE.MeshStandardMaterial
  leafDark: THREE.MeshStandardMaterial
  floorTile: THREE.MeshStandardMaterial
  benchWood: THREE.MeshStandardMaterial
  iron: THREE.MeshStandardMaterial
}

function createL4Palette(mats: L4Materials): L4Palette {
  const std = (color: number, roughness: number, metalness = 0, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })
  // Cached procedural L4 church maps (created once; the shared materials from materials.ts stay untouched).
  const tx = createL4Textures()
  const ochreMat = std(0xffffff, 0.8, 0, { map: tx.ochre.map, bumpMap: tx.ochre.bumpMap, bumpScale: 0.035 })
  const trimMat = std(0xffffff, 0.78, 0, { map: tx.trim.map, bumpMap: tx.trim.bumpMap, bumpScale: 0.02 })
  const roofMat = std(0xffffff, 0.72, 0.06, { map: tx.roof.map, bumpMap: tx.roof.bumpMap, bumpScale: 0.08 })
  const doorMat = std(0xffffff, 0.68, 0.04, { map: tx.door.map, bumpMap: tx.door.bumpMap, bumpScale: 0.04 })
  const glassMat = std(0xffffff, 0.45, 0.12, { map: tx.glass.map, bumpMap: tx.glass.bumpMap, bumpScale: 0.02, emissive: 0x1a1610, emissiveIntensity: 0.25 })
  const stoneMat = std(0xffffff, 0.88, 0.02, { map: tx.stone.map, bumpMap: tx.stone.bumpMap, bumpScale: 0.05 })
  const floorMat = std(0xffffff, 0.86, 0.02, { map: tx.floor.map, bumpMap: tx.floor.bumpMap, bumpScale: 0.04 })
  const benchMat = std(0xffffff, 0.8, 0.02, { map: tx.bench.map, bumpMap: tx.bench.bumpMap, bumpScale: 0.03 })
  return {
    yellow: ochreMat,
    white: trimMat,
    roof: roofMat,
    roofGrey: std(0x6c5d55, 0.82),
    roofRib: std(0x7c4a38, 0.84),
    maroon: stoneMat,
    doorBrown: doorMat,
    darkRecess: glassMat,
    darkMat: std(0x24160e, 0.95),
    floorTile: floorMat,
    benchWood: benchMat,
    iron: std(0x2b2a28, 0.52, 0.72),
    louverWood: std(0x9a6a3c, 0.82),
    paleOchre: std(0xf0dfb8, 0.8),
    terracotta: mats.hollandaTerracotta ?? std(0xb5563a, 0.82),
    soilDark: std(0x5a4634, 1),
    soilMid: std(0x8a6c4c, 1),
    soilPale: std(0xb59a72, 1),
    clayNatural: std(0x7d715e, 1),
    bone: std(0xd9cdb6, 0.95),
    ivory: std(0xe8dfc8, 0.8),
    bronze: std(0x7b5a2a, 0.5, 0.65),
    silver: std(0x9a9a94, 0.42, 0.7),
    greyStone: std(0x9b958a, 0.88),
    whiteMetal: std(0xe9e7e0, 0.55, 0.05),
    whitePost: std(0xf2efe7, 0.7),
    railWood: std(0x7a3f2a, 0.8),
    deckWood: mats.teakMat,
    globe: std(0xfff4d8, 0.35, 0, { emissive: 0xffe6b0, emissiveIntensity: 0.35 }),
    flagYellow: std(0xf0c24a, 0.8),
    flagWhite: std(0xf2efe6, 0.82),
    flagRed: std(0xb8322a, 0.82),
    flagBlue: std(0x28386a, 0.82),
    leafDark: std(0x2f4a22, 0.88),
  }
}

type WallSeg = { x1: number; z1: number; x2: number; z2: number; top: number; thick: number }

function addRuinsWall(group: THREE.Group, mats: L4Materials, segs: WallSeg[]): void {
  const granite = mats.graniteOysterMat ?? mats.sharedLateriteMat
  for (const s of segs) {
    const alongX = Math.abs(s.x2 - s.x1) >= Math.abs(s.z2 - s.z1)
    const len = alongX ? Math.abs(s.x2 - s.x1) : Math.abs(s.z2 - s.z1)
    if (len < 0.08) continue
    const cx = (s.x1 + s.x2) / 2
    const cz = (s.z1 + s.z2) / 2
    const baseH = Math.min(R.baseH, s.top - 0.12)
    addBox(group, granite, alongX ? len + 0.04 : s.thick + 0.06, baseH, alongX ? s.thick + 0.06 : len + 0.04, cx, baseH / 2, cz, false, true)
    const bh = Math.max(0.1, s.top - baseH)
    addBox(group, mats.sharedBrickMat, alongX ? len : s.thick, bh, alongX ? s.thick : len, cx, baseH + bh / 2, cz, true, true)
  }
}

function buildRuins(root: THREE.Group, parts: PartsMap, mats: L4Materials, pal: L4Palette): void {
  const group = new THREE.Group()
  group.name = "l4SanPedroRuins"
  // lifted 0.22 so the floor slab and wall bases clear the highest pad-terrain undulation at the far SW corner
  group.position.set(R.cx, 0.22, R.cz)
  root.add(group)

  const HX = R.halfX
  const HZ = R.halfZ
  const T = R.wallT
  const granite = mats.graniteOysterMat ?? mats.sharedLateriteMat
  const brick = mats.sharedBrickMat

  // Earth floor inside the plan + footprint apron (thick slab hides terrain undulation under the ruins)
  addBox(group, pal.soilMid, HX * 2 + 0.7, 0.52, HZ * 2 + 0.5, 0, -0.21, 0, false, true)

  // --- Walls: 3-aisle rectangular plan (22 x 27.5 scene = 40 x 50 m), east entry at +Z ---
  const walls: WallSeg[] = []
  for (let side = 0; side < 2; side++) {
    const x = side === 0 ? -HX : HX
    const cuts = [-HZ, -HZ * 0.5, 0, HZ * 0.5, HZ]
    for (let i = 0; i < 4; i++) {
      walls.push({ x1: x, z1: cuts[i], x2: x, z2: cuts[i + 1], top: 0.84 + hash2(side * 7.3 + i, 2.1) * 0.2, thick: T })
    }
  }
  // West (altar) end wall at -Z
  {
    const cuts = [-HX, -HX * 0.5, 0, HX * 0.5, HX]
    for (let i = 0; i < 4; i++) {
      walls.push({ x1: cuts[i], z1: -HZ, x2: cuts[i + 1], z2: -HZ, top: 0.82 + hash2(i, 6.4) * 0.2, thick: T })
    }
  }
  // East (entry) end wall at +Z with 3 doorways (main centre + 2 side doors)
  {
    const eastSegs: Array<[number, number]> = [[-HX, -7.05], [-5.95, -0.7], [0.7, 5.95], [7.05, HX]]
    for (let i = 0; i < eastSegs.length; i++) {
      const [a, b] = eastSegs[i]
      walls.push({ x1: a, z1: HZ, x2: b, z2: HZ, top: 0.88 + hash2(i, 9.1) * 0.14, thick: T })
    }
  }
  // SW annex rooms (priest rooms) at the back-left corner
  walls.push({ x1: -8.8, z1: -HZ, x2: -8.8, z2: -10.9, top: 0.8, thick: 0.34 })
  walls.push({ x1: -HX, z1: -10.9, x2: -9.9, z2: -10.9, top: 0.78, thick: 0.34 })
  walls.push({ x1: -9.2, z1: -10.9, x2: -6.8, z2: -10.9, top: 0.78, thick: 0.34 })
  addRuinsWall(group, mats, walls)

  // Interior arcade lines: low sill walls + pier bases (two lines at x = +-3.67)
  const arcadeX = 3.67
  for (const sgn of [-1, 1]) {
    const ax = sgn * arcadeX
    addBox(group, granite, 0.42, 0.2, HZ * 2 - 1.5, ax, 0.1, 0, false, true)
    addBox(group, brick, 0.32, 0.24, HZ * 2 - 1.5, ax, 0.32, 0, true, true)
  }
  const pierZ = [-11.6, -8.2, -4.8, -1.4, 2.0, 5.4, 8.8, 12.2]
  for (const sgn of [-1, 1]) {
    for (const pz of pierZ) {
      addBox(group, granite, 0.62, R.baseH, 0.68, sgn * arcadeX, R.baseH / 2, pz, false, true)
      addBox(group, brick, 0.52, 0.62, 0.58, sgn * arcadeX, R.baseH + 0.31, pz, true, true)
    }
  }

  // Door thresholds + east entry stair (main door) and side-door steps
  addBox(group, granite, 1.55, 0.1, 0.5, 0, 0.11, HZ, false, true)
  addBox(group, granite, 1.1, 0.09, 0.42, -6.5, 0.1, HZ, false, true)
  addBox(group, granite, 1.1, 0.09, 0.42, 6.5, 0.1, HZ, false, true)
  for (let s = 0; s < 3; s++) {
    addBox(group, granite, 2.5 - s * 0.12, 0.09, 0.38, 0, 0.32 - s * 0.1, HZ + 0.28 + s * 0.36, false, true)
  }
  for (const dz of [-6.5, 6.5]) {
    for (let s = 0; s < 2; s++) {
      addBox(group, granite, 1.35 - s * 0.1, 0.08, 0.32, dz, 0.2 - s * 0.08, HZ + 0.24 + s * 0.3, false, true)
    }
  }
  for (let s = 0; s < 3; s++) {
    addBox(group, granite, 1.45, 0.08, 0.32, 0, 0.3 - s * 0.09, HZ - 0.3 - s * 0.3, false, true)
  }

  // Bema / sanctuary platform at the west end
  addBox(group, mats.sharedBrickWideMat, HX * 2 - 0.3, 0.14, 2.5, 0, 0.13, -HZ + 1.55, false, true)

  // Engaged pilasters on inner wall faces (granite base + brick shaft)
  const pilGranite: THREE.Matrix4[] = []
  const pilBrick: THREE.Matrix4[] = []
  const pilZ = [-11.2, -7.5, -3.8, -0.1, 3.6, 7.3, 11.0]
  for (const sgn of [-1, 1]) {
    const px = sgn * (HX - T * 0.5 - 0.09)
    for (const pz of pilZ) {
      pilGranite.push(M([px, R.baseH / 2, pz], [0.2, R.baseH, 0.62]))
      pilBrick.push(M([px, R.baseH + 0.27, pz], [0.18, 0.54, 0.52]))
    }
  }
  for (const sgn of [-1, 1]) {
    const pz = sgn * (HZ - T * 0.5 - 0.09)
    for (const px of [-8.7, -4.6, 4.6, 8.7]) {
      if (sgn > 0 && Math.abs(px) === 4.6) continue
      pilGranite.push(M([px, R.baseH / 2, pz], [0.62, R.baseH, 0.2]))
      pilBrick.push(M([px, R.baseH + 0.27, pz], [0.52, 0.54, 0.18]))
    }
  }
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), granite, pilGranite, false, true))
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), brick, pilBrick, true, true))

  // Granite base relief blocks (5-7 courses look, oyster-shell texture)
  const graniteBlocks: THREE.Matrix4[] = []
  for (const s of walls) {
    const alongX = Math.abs(s.x2 - s.x1) >= Math.abs(s.z2 - s.z1)
    const len = alongX ? Math.abs(s.x2 - s.x1) : Math.abs(s.z2 - s.z1)
    const steps = Math.max(1, Math.floor(len / 0.62))
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps - 0.5
      const h = hash2(i * 3.1 + s.x1, s.z1)
      const cx = (s.x1 + s.x2) / 2 + (alongX ? t * len : 0)
      const cz = (s.z1 + s.z2) / 2 + (alongX ? 0 : t * len)
      for (let course = 0; course < 3; course++) {
        if (hash2(i + course * 7.7, s.z2 + 1.3) < 0.28) continue
        const off = (hash2(i + course, 4.4) - 0.5) * 0.05
        graniteBlocks.push(M(
          [cx + (alongX ? 0 : off), 0.09 + course * 0.13, cz + (alongX ? off : 0)],
          [alongX ? 0.5 : s.thick + 0.1, 0.12, alongX ? s.thick + 0.1 : 0.5],
          [0, (h - 0.5) * 0.04, 0],
        ))
      }
    }
  }
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), granite, graniteBlocks, false, true))

  // Loose brick courses on wall tops + fallen bricks
  const looseBricks: THREE.Matrix4[] = []
  for (let i = 0; i < 150; i++) {
    const s = walls[i % walls.length]
    const alongX = Math.abs(s.x2 - s.x1) >= Math.abs(s.z2 - s.z1)
    const t = hash2(i, 2.7)
    const cx = s.x1 + (s.x2 - s.x1) * t
    const cz = s.z1 + (s.z2 - s.z1) * t
    looseBricks.push(M(
      [cx + (alongX ? 0 : (hash2(i, 5.1) - 0.5) * 0.06), s.top + 0.03 + hash2(i, 9.3) * 0.07, cz + (alongX ? (hash2(i, 5.1) - 0.5) * 0.06 : 0)],
      [alongX ? 0.26 : 0.13, 0.075, alongX ? 0.13 : 0.26],
      [0, (hash2(i, 6.8) - 0.5) * 0.18, (hash2(i, 8.2) - 0.5) * 0.06],
    ))
  }
  for (let i = 0; i < 42; i++) {
    const a = hash2(i, 3.3) * Math.PI * 2
    const rad = 2.5 + hash2(i, 7.4) * 8.5
    const px = Math.cos(a) * rad
    const pz = Math.sin(a) * rad * 0.75
    if (Math.abs(px) > HX - 0.8) continue
    looseBricks.push(M(
      [px, 0.09 + hash2(i, 1.1) * 0.05, pz],
      [0.26, 0.075, 0.13],
      [(hash2(i, 4.2) - 0.5) * 0.2, hash2(i, 6.1) * Math.PI, (hash2(i, 8.7) - 0.5) * 0.15],
    ))
  }
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), brick, looseBricks, false, true))

  // Terracotta floor tiles in 3 sizes with random losses exposing earth
  const tiles: THREE.Matrix4[] = []
  const tileSizes = [0.54, 0.45, 0.6]
  for (let iz = 0; iz < 43; iz++) {
    for (let ix = 0; ix < 34; ix++) {
      const x = -HX + 0.75 + ix * 0.615
      const z = -HZ + 0.75 + iz * 0.615
      if (x > HX - 0.6 || z < -HZ + 0.6) continue
      const r = hash2(ix * 1.7 + iz * 31.3, 5.2)
      if (r < 0.42) continue
      const ts = tileSizes[Math.floor(hash2(ix + iz * 3, 2.4) * 3) % 3]
      tiles.push(M(
        [x + (hash2(ix, iz) - 0.5) * 0.05, 0.072, z + (hash2(iz, ix) - 0.5) * 0.05],
        [ts, 0.045, ts * (0.9 + hash2(ix * 2.1, iz * 1.3) * 0.2)],
        [0, (hash2(ix + 5, iz + 2) - 0.5) * 0.07, 0],
      ))
    }
  }
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.terracotta, tiles, false, true))

  // Fallen terracotta roof tiles (unglazed barge-tile hints) in two collapse heaps
  const roofTiles: THREE.Matrix4[] = []
  for (let i = 0; i < 76; i++) {
    const heap = i % 2
    const cx = heap === 0 ? 7.2 : -6.6
    const cz = heap === 0 ? 5.6 : 10.4
    roofTiles.push(M(
      [cx + (hash2(i, 4.3) - 0.5) * 3.4, 0.1 + hash2(i, 8.8) * 0.16, cz + (hash2(i, 1.9) - 0.5) * 2.6],
      [0.36, 0.035, 0.23],
      [(hash2(i, 2.2) - 0.5) * 0.5, hash2(i, 6.6) * Math.PI, (hash2(i, 9.9) - 0.5) * 0.5],
    ))
  }
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.terracotta, roofTiles, false, true))

  // --- Altars (3) + 2 lower tables ---
  const bemaTop = 0.2
  const addAltar = (ax: number, az: number, sw: number, sd: number, sh: number): void => {
    addBox(group, granite, sw, 0.32 * sh, sd, ax, bemaTop + 0.16 * sh, az, true, true)
    addBox(group, brick, sw * 0.84, 0.3 * sh, sd * 0.8, ax, bemaTop + 0.47 * sh, az, true, true)
    addBox(group, pal.white, sw * 0.96, 0.09, sd * 0.92, ax, bemaTop + 0.665 * sh, az, true, true)
    addBox(group, mats.stuccoAgedMat, sw * 0.8, 0.55 * sh, 0.1, ax, bemaTop + 0.8 * sh, az - 0.42 * sd, false, true)
  }
  addAltar(0, -HZ + 1.35, 1.35, 0.78, 1.0)
  addAltar(-7.33, -HZ + 1.35, 1.05, 0.64, 0.85)
  addAltar(7.33, -HZ + 1.35, 1.05, 0.64, 0.85)
  for (const sgn of [-1, 1]) {
    addBox(group, granite, 0.62, 0.34, 0.42, sgn * 3.67, 0.17, -10.6, true, true)
    addBox(group, pal.white, 0.66, 0.08, 0.46, sgn * 3.67, 0.38, -10.6, true, true)
  }

  // --- Front cemetery forecourt (+Z of the east entry): brick grave frames, burial rows, cutaway pit ---
  const fcZ0 = HZ + 0.2
  const fcZ1 = HZ + 4.4
  const fcTop = R.forecourtY
  const fcBot = -0.55
  const pitX0 = 5.3, pitX1 = 9.7, pitZ0 = 15.9, pitZ1 = fcZ1 - 0.15
  const block = (x0: number, x1: number, z0: number, z1: number, mat: THREE.Material): void => {
    addBox(group, mat, x1 - x0, fcTop - fcBot, z1 - z0, (x0 + x1) / 2, (fcTop + fcBot) / 2, (z0 + z1) / 2, false, true)
  }
  block(-HX, pitX0, fcZ0, fcZ1, pal.soilMid)
  block(pitX1, HX, fcZ0, fcZ1, pal.soilMid)
  block(pitX0, pitX1, fcZ0, pitZ0, pal.soilMid)
  block(pitX0, pitX1, pitZ1, fcZ1, pal.soilMid)
  // Topsoil cap + brick kerb
  addBox(group, pal.soilDark, pitX0 + HX - 0.12, 0.045, fcZ1 - fcZ0 - 0.2, (-HX + pitX0) / 2, fcTop + 0.02, (fcZ0 + fcZ1) / 2, false, true)
  addBox(group, pal.soilDark, HX - pitX1 - 0.12, 0.045, fcZ1 - fcZ0 - 0.2, (pitX1 + HX) / 2, fcTop + 0.02, (fcZ0 + fcZ1) / 2, false, true)
  addBox(group, pal.soilDark, pitX1 - pitX0 - 0.2, 0.045, pitZ0 - fcZ0 - 0.15, (pitX0 + pitX1) / 2, fcTop + 0.02, (fcZ0 + pitZ0) / 2, false, true)
  const kerbMat = mats.sharedBrickWideMat
  addBox(group, kerbMat, 0.16, 0.14, fcZ1 - fcZ0, -HX + 0.08, fcTop + 0.07, (fcZ0 + fcZ1) / 2)
  addBox(group, kerbMat, 0.16, 0.14, fcZ1 - fcZ0, HX - 0.08, fcTop + 0.07, (fcZ0 + fcZ1) / 2)
  addBox(group, kerbMat, HX * 2, 0.14, 0.16, 0, fcTop + 0.07, fcZ1 - 0.08)
  addBox(group, kerbMat, HX * 2, 0.14, 0.16, 0, fcTop + 0.07, fcZ0 + 0.08)

  // Stratigraphic layers on the outer +Z and +X faces + inside the cutaway pit
  const strata: Array<[number, number, THREE.Material]> = [
    [0.05, 0.2, pal.clayNatural],
    [0.2, 0.1, pal.soilPale],
    [0.3, 0.1, pal.soilDark],
  ]
  for (const [y0, h, mat] of strata) {
    addBox(group, mat, HX * 2 + 0.02, h, 0.04, 0, y0 + h / 2, fcZ1 + 0.015, false, true)
    addBox(group, mat, 0.04, h, fcZ1 - fcZ0, HX + 0.015, y0 + h / 2, (fcZ0 + fcZ1) / 2, false, true)
    addBox(group, mat, pitX1 - pitX0, h, 0.04, (pitX0 + pitX1) / 2, y0 + h / 2, pitZ0 + 0.02, false, true)
    addBox(group, mat, 0.04, h, pitZ1 - pitZ0, pitX0 + 0.02, y0 + h / 2, (pitZ0 + pitZ1) / 2, false, true)
    addBox(group, mat, 0.04, h, pitZ1 - pitZ0, pitX1 - 0.02, y0 + h / 2, (pitZ0 + pitZ1) / 2, false, true)
  }
  addBox(group, pal.soilMid, pitX1 - pitX0 - 0.08, 0.08, pitZ1 - pitZ0 - 0.08, (pitX0 + pitX1) / 2, 0.07, (pitZ0 + pitZ1) / 2, false, true)
  addBox(group, kerbMat, 0.14, 0.12, pitZ1 - pitZ0, pitX0, fcTop + 0.06, (pitZ0 + pitZ1) / 2)
  addBox(group, kerbMat, 0.14, 0.12, pitZ1 - pitZ0, pitX1, fcTop + 0.06, (pitZ0 + pitZ1) / 2)
  addBox(group, kerbMat, pitX1 - pitX0, 0.12, 0.14, (pitX0 + pitX1) / 2, fcTop + 0.06, pitZ0)
  addBox(group, kerbMat, pitX1 - pitX0, 0.12, 0.14, (pitX0 + pitX1) / 2, fcTop + 0.06, pitZ1)

  // --- Respectful in-situ burials (instanced simplified forms; no gore, no spotlights, no IDs) ---
  const skullM: THREE.Matrix4[] = []
  const boneM: THREE.Matrix4[] = []
  const looseBoneM: THREE.Matrix4[] = []
  const skullGeo = new THREE.SphereGeometry(1, 7, 5)
  const boneGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 5)
  boneGeo.rotateX(Math.PI / 2)
  const rotXZ = (dx: number, dz: number, ry: number): [number, number] => [
    dx * Math.cos(ry) + dz * Math.sin(ry),
    -dx * Math.sin(ry) + dz * Math.cos(ry),
  ]
  const pushSkeleton = (
    cx: number, cy: number, cz: number, ry: number,
    targetBones: THREE.Matrix4[], withSkull = true,
  ): void => {
    if (withSkull) {
      const [sx, sz] = rotXZ(0, -0.46, ry)
      skullM.push(M([cx + sx, cy + 0.04, cz + sz], [0.085, 0.075, 0.1], [0, ry, 0]))
    }
    const spec: Array<[number, number, number, number, number]> = [
      [0.02, 0, -0.08, 0.34, 0.0],
      [-0.13, 0, -0.16, 0.3, 0.16],
      [0.13, 0, -0.16, 0.3, -0.16],
      [-0.07, 0, 0.22, 0.44, 0.05],
      [0.07, 0, 0.22, 0.44, -0.05],
    ]
    for (const [dx, , oz, len, tilt] of spec) {
      const [bx, bz] = rotXZ(dx, oz, ry)
      targetBones.push(M([cx + bx, cy + 0.025, cz + bz], [1, 1, len], [0, ry + tilt, 0]))
    }
  }

  // Inner zone: orderly rows, heads west (-Z) toward the altar
  const rowZ = 14.55
  for (let i = 0; i < 14; i++) {
    const x = -9.7 + i * 1.49 + (hash2(i, 3.3) - 0.5) * 0.12
    pushSkeleton(x, fcTop + 0.02, rowZ + (hash2(i, 5.1) - 0.5) * 0.08, (hash2(i, 7.7) - 0.5) * 0.07, boneM)
  }
  // Middle zone: brick-framed higher-status plots (10 frames + headstones + skeletons)
  const frameBrickM: THREE.Matrix4[] = []
  const headStoneM: THREE.Matrix4[] = []
  const frameZ = 16.02
  for (let i = 0; i < 10; i++) {
    const x = -9.9 + i * 2.2
    frameBrickM.push(M([x - 0.62, fcTop + 0.06, frameZ], [0.11, 0.1, 0.86]))
    frameBrickM.push(M([x + 0.62, fcTop + 0.06, frameZ], [0.11, 0.1, 0.86]))
    frameBrickM.push(M([x, fcTop + 0.06, frameZ - 0.38], [1.35, 0.1, 0.11]))
    frameBrickM.push(M([x, fcTop + 0.06, frameZ + 0.38], [1.35, 0.1, 0.11]))
    headStoneM.push(M([x, fcTop + 0.17, frameZ - 0.47], [0.42, 0.26, 0.09], [0, 0, (hash2(i, 2.9) - 0.5) * 0.12]))
    pushSkeleton(x, fcTop + 0.045, frameZ, 0.02 * (hash2(i, 4.4) - 0.5), boneM)
  }
  // Outer zone: overlapping / re-cut bones (excludes the cutaway pit)
  for (let i = 0; i < 60; i++) {
    const inRight = i % 5 === 0
    const x = inRight ? 9.95 + hash2(i, 3.1) * 0.7 : -10.3 + hash2(i, 3.1) * 15.0
    const z = 16.5 + hash2(i, 7.9) * 1.5
    const ry = (hash2(i, 5.5) - 0.5) * 3.0
    if (i % 3 === 0) {
      pushSkeleton(x, fcTop + 0.02, z, ry, looseBoneM, i % 2 === 0)
    } else {
      const [bx, bz] = rotXZ((hash2(i, 9.1) - 0.5) * 0.2, 0, ry)
      looseBoneM.push(M([x + bx, fcTop + 0.03, z + bz], [1, 1, 0.3 + hash2(i, 1.7) * 0.25], [0, ry, 0]))
    }
  }
  // Two in-situ skeletons inside the cutaway pit (burial layer, below topsoil)
  pushSkeleton(6.4, 0.14, 17.0, 0.04, boneM)
  pushSkeleton(8.5, 0.14, 16.75, -0.05, boneM)
  // Embedded bones in the exposed +Z section face
  for (let i = 0; i < 10; i++) {
    const x = -9.5 + hash2(i, 2.4) * 19
    looseBoneM.push(M([x, 0.12 + hash2(i, 6.1) * 0.18, fcZ1 + 0.05], [1, 1, 0.26 + hash2(i, 4.2) * 0.14], [0.1, (hash2(i, 8.3) - 0.5) * 1.2, 0.6]))
  }

  group.add(makeInstanced(skullGeo, pal.bone, skullM, false, true))
  group.add(makeInstanced(boneGeo, pal.bone, boneM, false, true))
  group.add(makeInstanced(boneGeo, pal.bone, looseBoneM, false, true))
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), brick, frameBrickM, false, true))
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.greyStone, headStoneM, false, true))

  // --- Small finds: crosses, rosary beads, cowrie shells, coin hints ---
  const crossV: THREE.Matrix4[] = []
  const crossH: THREE.Matrix4[] = []
  const addCross = (x: number, y: number, z: number, ry: number, s = 1): void => {
    crossV.push(M([x, y + 0.11 * s, z], [0.032 * s, 0.22 * s, 0.032 * s], [0, ry, 0]))
    crossH.push(M([x, y + 0.145 * s, z], [0.12 * s, 0.032 * s, 0.032 * s], [0, ry, 0]))
  }
  addCross(-5.5, fcTop + 0.13, frameZ - 0.47, 0.1, 0.9)
  addCross(1.1, fcTop + 0.13, frameZ - 0.47, -0.06, 0.9)
  addCross(7.7, fcTop + 0.13, frameZ - 0.47, 0.04, 0.9)
  addCross(6.4, 0.36, 17.0, 0.5, 0.85)
  addCross(-3.1, fcTop + 0.05, rowZ + 0.12, 0.2, 0.8)
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.ivory, crossV, false))
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.ivory, crossH, false))

  const beadM: THREE.Matrix4[] = []
  const rosary = (cx: number, cz: number, cy: number): void => {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2
      beadM.push(M([cx + Math.cos(a) * 0.085, cy, cz + Math.sin(a) * 0.085], [0.023, 0.023, 0.023]))
    }
  }
  rosary(-8.2, rowZ + 0.1, fcTop + 0.045)
  rosary(4.7, frameZ + 0.1, fcTop + 0.09)
  rosary(8.5, 16.8, 0.2)
  group.add(makeInstanced(new THREE.SphereGeometry(1, 6, 5), pal.bronze, beadM, false))

  const cowrieM: THREE.Matrix4[] = []
  for (const [x, z, y] of [[-6.8, rowZ - 0.15, fcTop + 0.05], [2.9, rowZ + 0.1, fcTop + 0.05], [-1.2, frameZ + 0.22, fcTop + 0.06], [6.0, 16.4, 0.2], [9.0, 17.2, 0.16]]) {
    cowrieM.push(M([x, y, z], [0.06, 0.032, 0.04], [0, hash2(x, z) * 3, 0]))
  }
  group.add(makeInstanced(new THREE.SphereGeometry(1, 6, 4), pal.ivory, cowrieM, false))

  const coinBronzeM: THREE.Matrix4[] = []
  const coinSilverM: THREE.Matrix4[] = []
  for (let i = 0; i < 8; i++) {
    const x = -9.0 + i * 2.55 + (hash2(i, 2.8) - 0.5) * 0.3
    const z = i % 2 === 0 ? rowZ + 0.2 : frameZ + 0.24
    const m = M([x, fcTop + 0.04, z], [0.048, 0.012, 0.048], [0.1, hash2(i, 6.2) * 3, 0.05])
    if (i % 3 === 0) coinSilverM.push(m)
    else coinBronzeM.push(m)
  }
  coinBronzeM.push(M([6.9, 0.13, 17.25], [0.048, 0.012, 0.048], [0.1, 0.5, 0.05]))
  const coinGeo = new THREE.CylinderGeometry(1, 1, 1, 10)
  group.add(makeInstanced(coinGeo, pal.bronze, coinBronzeM, false))
  group.add(makeInstanced(coinGeo, pal.silver, coinSilverM, false))

  // --- Modern layer (white shelter + boardwalk): always visible from arrival/overview through all L4 stops ---
  const modern = new THREE.Group()
  modern.name = "l4ModernLayer"
  modern.userData.modern = true
  modern.userData.dynamic = true
  const postM: THREE.Matrix4[] = []
  for (const px of [-9.7, -5.4, -1.1, 3.2]) {
    for (const pz of [-9.2, -3.8]) {
      // bottom -0.4 embedded in the floor slab, top 2.6 meets the beams
      postM.push(M([px, 1.1, pz], [0.14, 3.0, 0.14]))
    }
  }
  modern.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.whitePost, postM, true, true))
  addBox(modern, pal.whitePost, 13.7, 0.16, 0.16, -3.0, 2.67, -9.2, true)
  addBox(modern, pal.whitePost, 13.7, 0.16, 0.16, -3.0, 2.67, -3.8, true)
  const shCx = -3.0
  const shRun = 3.0 + 0.25
  const shRise = 0.4
  const shAngle = Math.atan2(shRise, shRun)
  const shLen = Math.hypot(shRun, shRise)
  for (const s of [-1, 1]) {
    const slab = addBox(modern, pal.whiteMetal, 14.4, 0.08, shLen, shCx, 2.72 + shRise * 0.5, -6.5 + s * shRun * 0.5, true)
    slab.rotation.x = s > 0 ? shAngle : -shAngle
  }
  addBox(modern, pal.whitePost, 14.4, 0.12, 0.16, shCx, 3.02, -6.5, true)
  const deckBw = 1.3
  const deckZ0 = -6.9
  const deckZ1 = 17.7
  const deckLen = deckZ1 - deckZ0
  addBox(modern, pal.deckWood, deckBw, 0.1, deckLen, 0, 0.57, (deckZ0 + deckZ1) / 2, true, true)
  const seams: THREE.Matrix4[] = []
  for (let z = deckZ0 + 0.5; z < deckZ1; z += 0.62) {
    seams.push(M([0, 0.625, z], [deckBw, 0.012, 0.03]))
  }
  modern.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), mats.darkTimberMat, seams, false))
  // trestle support legs down into the floor / forecourt so the deck is not floating
  const legM: THREE.Matrix4[] = []
  for (const lx of [-0.46, 0.46]) {
    for (let z = deckZ0 + 0.3; z <= deckZ1 - 0.4; z += 2.3) {
      legM.push(M([lx, 0.235, z], [0.12, 0.62, 0.12]))
    }
  }
  modern.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.railWood, legM, true, true))
  const railPostM: THREE.Matrix4[] = []
  for (const sx of [-0.6, 0.6]) {
    for (let z = deckZ0 + 0.3; z <= deckZ1 - 0.2; z += 1.55) {
      railPostM.push(M([sx, 0.62 + 0.42, z], [0.09, 0.84, 0.09]))
    }
  }
  modern.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.railWood, railPostM, true))
  for (const sx of [-0.6, 0.6]) {
    addBox(modern, pal.railWood, 0.07, 0.07, deckLen, sx, 1.45, (deckZ0 + deckZ1) / 2, false)
    addBox(modern, pal.railWood, 0.05, 0.05, deckLen, sx, 1.06, (deckZ0 + deckZ1) / 2, false)
  }
  // entry step from the forecourt (top 0.40) up to the deck (top 0.62); bottom sits on the forecourt
  addBox(modern, pal.deckWood, deckBw, 0.14, 0.3, 0, 0.47, deckZ1 + 0.15, false, true)
  modern.traverse((o) => {
    o.userData.dynamic = true
  })
  group.add(modern)

  addPart(parts, "ruins", group)
}

type TowerFace = { nx: number; nz: number; ry: number }
const TOWER_FACES: TowerFace[] = [
  { nx: 1, nz: 0, ry: Math.PI / 2 },
  { nx: -1, nz: 0, ry: -Math.PI / 2 },
  { nx: 0, nz: 1, ry: 0 },
  { nx: 0, nz: -1, ry: Math.PI },
]

// Local face frame: +Z outward, X tangent, Y up.
function faceM(
  face: TowerFace, tx: number, tz: number, d: number, u: number, y: number,
  s: [number, number, number], r: [number, number, number] = [0, 0, 0],
): THREE.Matrix4 {
  const rootM = new THREE.Object3D()
  rootM.position.set(tx + face.nx * d, 0, tz + face.nz * d)
  rootM.rotation.y = face.ry
  rootM.updateMatrix()
  const child = new THREE.Object3D()
  child.position.set(u, y, 0)
  child.scale.set(s[0], s[1], s[2])
  child.rotation.set(r[0], r[1], r[2])
  child.updateMatrix()
  return rootM.matrix.clone().multiply(child.matrix)
}

// Present-day 1883 tower: central on the nave axis at live x/z (-0.2, 8.5), 3 diminishing square stages,
// paired mid louvers + oculus, single top louver, white medallions/roundels, dentil cornices, octagonal
// lantern + dome, spire + cross, 4 corner pinnacles. Every mesh is an InstancedMesh so the shared tower
// group survives the church subtree merge untouched.
function buildTower(pal: L4Palette): THREE.Group {
  const g = new THREE.Group()
  g.name = "l4Tower"
  g.userData.dynamic = true
  const tx = C.towerX
  const tz = C.towerZ
  const yellow = pal.yellow
  const white = pal.white
  const dark = pal.darkMat

  const yellowM: THREE.Matrix4[] = []
  const whiteM: THREE.Matrix4[] = []
  const darkM: THREE.Matrix4[] = []
  const louverM: THREE.Matrix4[] = []
  const doorM: THREE.Matrix4[] = []
  const crossM: THREE.Matrix4[] = []
  const ringFullM: THREE.Matrix4[] = []
  const ringHalfM: THREE.Matrix4[] = []
  const discPaleM: THREE.Matrix4[] = []
  const discDarkM: THREE.Matrix4[] = []
  const discDarkHalfM: THREE.Matrix4[] = []
  const whiteSphereM: THREE.Matrix4[] = []
  const domeM: THREE.Matrix4[] = []
  const coneRoofM: THREE.Matrix4[] = []
  const coneWhiteM: THREE.Matrix4[] = []
  const colYellowM: THREE.Matrix4[] = []
  const octYellowM: THREE.Matrix4[] = []
  const octWhiteM: THREE.Matrix4[] = []
  const front = TOWER_FACES[0]

  // --- Base shaft (0..6.3) with white corner pilasters, cornice band and central portal ---
  // The four big shafts are individual world-UV boxes so the ochre plaster tiles correctly per face.
  addBoxUV(g, yellow, 2.7, 6.3, 2.7, tx, 3.15, tz, true, true, 0.32)
  for (const face of TOWER_FACES) {
    for (const sgn of [-1, 1]) {
      whiteM.push(faceM(face, tx, tz, 1.35 + 0.035, sgn * 1.17, 3.3, [0.2, 5.4, 0.09]))
      whiteM.push(faceM(face, tx, tz, 1.35 + 0.06, sgn * 1.17, 6.0, [0.28, 0.14, 0.14]))
    }
  }
  whiteM.push(M([tx, 4.36, tz], [2.88, 0.16, 2.88]))
  for (const face of TOWER_FACES) {
    if (face.nx === 1) {
      ringFullM.push(faceM(face, tx, tz, 1.35 + 0.07, 0, 5.3, [0.27, 0.27, 1]))
      discPaleM.push(faceM(face, tx, tz, 1.35 + 0.05, 0, 5.3, [0.21, 0.21, 1]))
    } else if (face.nx === -1) {
      continue
    } else {
      ringFullM.push(faceM(face, tx, tz, 1.35 + 0.07, 0, 2.7, [0.34, 0.34, 1]))
      discPaleM.push(faceM(face, tx, tz, 1.35 + 0.05, 0, 2.7, [0.27, 0.27, 1]))
    }
  }
  for (const sz of [-1, 1]) {
    const czp = tz + sz * 1.04
    colYellowM.push(M([tx + 1.42, 2.22, czp], [0.16, 3.1, 0.16]))
    whiteM.push(M([tx + 1.42, 0.3, czp], [0.46, 0.5, 0.46]))
    whiteM.push(M([tx + 1.42, 0.6, czp], [0.44, 0.14, 0.44]))
    whiteM.push(M([tx + 1.42, 0.7, czp], [0.36, 0.1, 0.36]))
    whiteM.push(M([tx + 1.42, 3.82, czp], [0.42, 0.13, 0.42]))
    whiteM.push(M([tx + 1.42, 3.93, czp], [0.46, 0.14, 0.46]))
    whiteM.push(M([tx + 1.42, 4.03, czp], [0.54, 0.1, 0.54]))
  }
  darkM.push(faceM(front, tx, tz, 1.35 + 0.012, 0, 1.78, [1.52, 2.46, 0.05]))
  discDarkHalfM.push(faceM(front, tx, tz, 1.35 + 0.03, 0, 3.0, [0.76, 0.76, 1]))
  ringHalfM.push(faceM(front, tx, tz, 1.35 + 0.09, 0, 3.0, [0.94, 0.94, 1]))
  for (const su of [-1, 1]) {
    whiteM.push(faceM(front, tx, tz, 1.35 + 0.07, su * 0.98, 1.78, [0.15, 2.5, 0.14]))
    whiteM.push(faceM(front, tx, tz, 1.35 + 0.055, su * 1.16, 0.62, [0.34, 0.2, 0.2]))
  }
  doorM.push(M([tx + 1.4, 1.64, tz], [0.06, 2.2, 1.22]))
  for (const su of [-0.21, 0.21]) {
    darkM.push(M([tx + 1.44, 1.64, tz + su], [0.02, 1.9, 0.05]))
  }
  // Framed devotional plaque above the main door (the real facade has a framed icon over the portal).
  whiteM.push(M([tx + 1.4, 3.62, tz], [0.06, 0.5, 0.42]))
  darkM.push(M([tx + 1.44, 3.62, tz], [0.03, 0.4, 0.32]))
  whiteM.push(M([tx + 1.4, 4.16, tz], [0.34, 0.22, 2.7]))
  whiteM.push(M([tx + 1.44, 4.3, tz], [0.4, 0.1, 2.86]))
  for (const su of [-0.84, -0.42, 0, 0.42, 0.84]) {
    whiteM.push(M([tx + 1.42, 4.08, tz + su], [0.14, 0.15, 0.12]))
  }

  // Cornice 0 (6.3..6.62)
  whiteM.push(M([tx, 6.46, tz], [3.0, 0.32, 3.0]))
  for (const face of TOWER_FACES) {
    for (let u = -1.26; u <= 1.27; u += 0.24) {
      whiteM.push(faceM(face, tx, tz, 1.37, u, 6.24, [0.12, 0.15, 0.1]))
    }
  }

  // --- Stage 1 (6.62..8.75, w 2.7): medallion stage ---
  addBoxUV(g, yellow, 2.7, 2.13, 2.7, tx, 7.685, tz, true, true, 0.32)
  ringFullM.push(faceM(front, tx, tz, 1.35 + 0.08, 0, 7.7, [0.5, 0.5, 1]))
  discPaleM.push(faceM(front, tx, tz, 1.35 + 0.045, 0, 7.7, [0.43, 0.43, 1]))
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2
    whiteSphereM.push(faceM(front, tx, tz, 1.35 + 0.085, Math.cos(a) * 0.64, 7.7 + Math.sin(a) * 0.64, [0.075, 0.075, 0.075]))
  }
  // abstract low-relief centre (medallion subject UNKNOWN)
  whiteSphereM.push(faceM(front, tx, tz, 1.35 + 0.075, -0.12, 7.74, [0.1, 0.14, 0.05]))
  whiteSphereM.push(faceM(front, tx, tz, 1.35 + 0.075, 0.12, 7.74, [0.1, 0.14, 0.05]))
  whiteSphereM.push(faceM(front, tx, tz, 1.35 + 0.08, 0, 7.58, [0.085, 0.1, 0.05]))
  for (const face of TOWER_FACES) {
    if (face.nx === 1) {
      for (const su of [-0.96, 0.96]) {
        ringFullM.push(faceM(face, tx, tz, 1.35 + 0.07, su, 7.0, [0.15, 0.15, 1]))
        discPaleM.push(faceM(face, tx, tz, 1.35 + 0.05, su, 7.0, [0.11, 0.11, 1]))
      }
    } else if (face.nx !== -1) {
      ringFullM.push(faceM(face, tx, tz, 1.35 + 0.07, 0, 7.7, [0.22, 0.22, 1]))
      discPaleM.push(faceM(face, tx, tz, 1.35 + 0.05, 0, 7.7, [0.17, 0.17, 1]))
    }
  }
  // Cornice 1 (8.75..9.02)
  whiteM.push(M([tx, 8.885, tz], [2.95, 0.27, 2.95]))
  for (const face of TOWER_FACES) {
    for (let u = -1.2; u <= 1.21; u += 0.24) {
      whiteM.push(faceM(face, tx, tz, 1.4, u, 8.68, [0.11, 0.14, 0.1]))
    }
  }

  // --- Stage 2 (9.02..11.32, w 2.42): paired louvered arches + oculus on all faces ---
  addBoxUV(g, yellow, 2.42, 2.3, 2.42, tx, 10.17, tz, true, true, 0.32)
  for (const face of TOWER_FACES) {
    const d = 1.21
    for (const su of [-1, 1]) {
      const u = su * 0.45
      darkM.push(faceM(face, tx, tz, d + 0.012, u, 9.93, [0.44, 1.34, 0.05]))
      discDarkHalfM.push(faceM(face, tx, tz, d + 0.03, u, 10.6, [0.22, 0.22, 1]))
      ringHalfM.push(faceM(face, tx, tz, d + 0.08, u, 10.6, [0.29, 0.29, 1]))
      for (const sj of [-1, 1]) {
        whiteM.push(faceM(face, tx, tz, d + 0.07, u + sj * 0.25, 9.93, [0.07, 1.42, 0.08]))
      }
      for (let k = 0; k < 7; k++) {
        louverM.push(faceM(face, tx, tz, d + 0.065, u, 9.35 + k * 0.185, [0.36, 0.045, 0.045]))
      }
    }
    ringFullM.push(faceM(face, tx, tz, d + 0.07, 0, 10.97, [0.16, 0.16, 1]))
    discDarkM.push(faceM(face, tx, tz, d + 0.035, 0, 10.97, [0.12, 0.12, 1]))
  }
  // Cornice 2 (11.32..11.56)
  whiteM.push(M([tx, 11.44, tz], [2.64, 0.24, 2.64]))
  for (const face of TOWER_FACES) {
    for (let u = -1.04; u <= 1.05; u += 0.24) {
      whiteM.push(faceM(face, tx, tz, 1.25, u, 11.24, [0.1, 0.13, 0.1]))
    }
  }

  // --- Stage 3 (11.56..13.18, w 2.08): single louvered arch + flanking roundels ---
  addBoxUV(g, yellow, 2.08, 1.62, 2.08, tx, 12.37, tz, true, true, 0.32)
  for (const face of TOWER_FACES) {
    const d = 1.04
    darkM.push(faceM(face, tx, tz, d + 0.012, 0, 12.3, [0.46, 1.06, 0.05]))
    discDarkHalfM.push(faceM(face, tx, tz, d + 0.03, 0, 12.83, [0.23, 0.23, 1]))
    ringHalfM.push(faceM(face, tx, tz, d + 0.08, 0, 12.83, [0.3, 0.3, 1]))
    for (const sj of [-1, 1]) {
      whiteM.push(faceM(face, tx, tz, d + 0.07, sj * 0.26, 12.3, [0.07, 1.14, 0.08]))
    }
    for (let k = 0; k < 7; k++) {
      louverM.push(faceM(face, tx, tz, d + 0.065, 0, 11.84 + k * 0.14, [0.37, 0.045, 0.045]))
    }
    for (const su of [-1, 1]) {
      ringFullM.push(faceM(face, tx, tz, d + 0.07, su * 0.64, 12.35, [0.17, 0.17, 1]))
      discPaleM.push(faceM(face, tx, tz, d + 0.035, su * 0.64, 12.35, [0.125, 0.125, 1]))
    }
  }
  // Cornice 3 (13.18..13.45)
  whiteM.push(M([tx, 13.315, tz], [2.34, 0.27, 2.34]))
  for (const face of TOWER_FACES) {
    for (let u = -0.9; u <= 0.91; u += 0.24) {
      whiteM.push(faceM(face, tx, tz, 1.07, u, 13.1, [0.1, 0.13, 0.1]))
    }
  }

  // --- Four corner pinnacles with crosses ---
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = tx + sx * 0.98
      const pz = tz + sz * 0.98
      yellowM.push(M([px, 13.62, pz], [0.32, 0.34, 0.32]))
      yellowM.push(M([px, 14.0, pz], [0.2, 0.52, 0.2]))
      whiteM.push(M([px, 14.27, pz], [0.26, 0.08, 0.26]))
      coneWhiteM.push(M([px, 14.44, pz], [0.17, 0.34, 0.17]))
      crossM.push(M([px, 14.72, pz], [0.035, 0.26, 0.035]))
      crossM.push(M([px, 14.75, pz], [0.16, 0.035, 0.035]))
    }
  }

  // --- Octagonal lantern, dome, cupola, spire + cross (total top 16.09) ---
  octYellowM.push(M([tx, 13.665, tz], [0.8, 0.43, 0.8]))
  octWhiteM.push(M([tx, 13.93, tz], [0.9, 0.1, 0.9]))
  domeM.push(M([tx, 13.98, tz], [0.78, 0.6, 0.78]))
  octWhiteM.push(M([tx, 14.7, tz], [0.32, 0.24, 0.32]))
  whiteSphereM.push(M([tx, 14.84, tz], [0.3, 0.2, 0.3]))
  coneRoofM.push(M([tx, 15.31, tz], [0.23, 0.62, 0.23]))
  crossM.push(M([tx, 15.85, tz], [0.045, 0.48, 0.045]))
  crossM.push(M([tx, 15.93, tz], [0.28, 0.045, 0.045]))

  const unitBox = new THREE.BoxGeometry(1, 1, 1)
  const ringFullGeo = new THREE.TorusGeometry(1, 0.14, 6, 18)
  const ringHalfGeo = new THREE.TorusGeometry(1, 0.145, 6, 14, Math.PI)
  const discGeo = new THREE.CircleGeometry(1, 14)
  const halfDiscGeo = new THREE.CircleGeometry(1, 14, 0, Math.PI)
  const sphereGeo = new THREE.SphereGeometry(1, 10, 8)
  const domeGeo = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)
  const coneGeo = new THREE.ConeGeometry(1, 1, 8)
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10)
  const octGeo = new THREE.CylinderGeometry(1, 1, 1, 8)

  g.add(makeInstanced(unitBox, yellow, yellowM, true, true))
  g.add(makeInstanced(unitBox, white, whiteM, false))
  g.add(makeInstanced(unitBox, dark, darkM, false))
  g.add(makeInstanced(unitBox, pal.louverWood, louverM, false))
  g.add(makeInstanced(unitBox, pal.doorBrown, doorM, false))
  g.add(makeInstanced(unitBox, white, crossM, false))
  g.add(makeInstanced(ringFullGeo, white, ringFullM, false))
  g.add(makeInstanced(ringHalfGeo, white, ringHalfM, false))
  g.add(makeInstanced(discGeo, pal.paleOchre, discPaleM, false))
  g.add(makeInstanced(discGeo, dark, discDarkM, false))
  g.add(makeInstanced(halfDiscGeo, dark, discDarkHalfM, false))
  g.add(makeInstanced(sphereGeo, white, whiteSphereM, false))
  g.add(makeInstanced(domeGeo, yellow, domeM, true))
  g.add(makeInstanced(coneGeo, pal.roof, coneRoofM, true))
  g.add(makeInstanced(coneGeo, white, coneWhiteM, false))
  g.add(makeInstanced(cylGeo, yellow, colYellowM, true))
  g.add(makeInstanced(octGeo, yellow, octYellowM, false))
  g.add(makeInstanced(octGeo, white, octWhiteM, false))
  g.traverse((o) => { o.userData.dynamic = true })
  return g
}

function buildChurch(root: THREE.Group, parts: PartsMap, mats: L4Materials, pal: L4Palette): void {
  const group = new THREE.Group()
  group.name = "l4StJosephChurch"
  root.add(group)

  const yellow = pal.yellow
  const white = pal.white
  const roof = pal.roof
  const zC = C.z
  const xF = C.facadeX
  const plinthH = C.plinthH
  const zN0 = 5.45, zN1 = 11.55
  const zA0 = 2.4, zA1 = 14.6
  const xTr0 = -10.9, xTr1 = -15.1
  const xCh1 = -19.6
  const apseR = 2.4
  const naveTop = 8.4, aisleTop = 5.9, chancelTop = 7.4
  const tz = C.towerZ
  const tw = C.towerHalfWidth
  const tz0 = tz - tw, tz1 = tz + tw
  // Outer envelope of the forward tower bay (incl. its cornice/ring overhangs) in z: no facade trim,
  // plinth strip, dentil or entablature may enter this band.
  const te0 = tz - 1.54, te1 = tz + 1.54
  const ridgeCol: RoofCollect = { ribs: [] }

  // --- Latin cross massing ---
  addBoxUV(group, yellow, xF - xTr0, naveTop, zN1 - zN0, (xF + xTr0) / 2, naveTop / 2, zC, true, true, 0.32)
  addBoxUV(group, yellow, xF - xTr0, aisleTop, zN0 - zA0, (xF + xTr0) / 2, aisleTop / 2, (zA0 + zN0) / 2, true, true, 0.32)
  addBoxUV(group, yellow, xF - xTr0, aisleTop, zA1 - zN1, (xF + xTr0) / 2, aisleTop / 2, (zN1 + zA1) / 2, true, true, 0.32)
  addBoxUV(group, yellow, xTr0 - xTr1, naveTop, 13.6, (xTr0 + xTr1) / 2, naveTop / 2, zC, true, true, 0.32)
  addBoxUV(group, yellow, xTr1 - xCh1, chancelTop, 6.4, (xTr1 + xCh1) / 2, chancelTop / 2, zC, true, true, 0.32)
  {
    const apseGeo = new THREE.CylinderGeometry(apseR, apseR, 7.0, 12, 1, false, Math.PI, Math.PI)
    const apse = new THREE.Mesh(apseGeo, yellow)
    apse.position.set(xCh1, 3.5, zC)
    apse.castShadow = true
    apse.receiveShadow = true
    group.add(apse)
  }

  // --- Maroon plinth around the whole church ---
  const plinth = (w: number, d: number, x: number, z: number): void => {
    addBox(group, pal.maroon, w, 0.56, d, x, 0.28, z, false, true)
  }
  plinth(xF - xTr0 + 0.12, 0.12, (xF + xTr0) / 2, zA0 - 0.04)
  plinth(xF - xTr0 + 0.12, 0.12, (xF + xTr0) / 2, zA1 + 0.04)
  // Front plinth runs stop at the tower envelope (te0 / te1) so the forward tower bay is unobstructed.
  plinth(0.12, te0 - zA0, xF + 0.03, (zA0 + te0) / 2)
  plinth(0.12, zA1 - te1, xF + 0.03, (te1 + zA1) / 2)
  plinth(xTr0 - xTr1 + 0.12, 0.12, (xTr0 + xTr1) / 2, 1.66)
  plinth(xTr0 - xTr1 + 0.12, 0.12, (xTr0 + xTr1) / 2, 15.34)
  plinth(0.12, 13.7, xTr0 + 0.05, zC)
  plinth(0.12, 13.7, xTr1 - 0.05, zC)
  plinth(xTr1 - xCh1, 0.12, (xTr1 + xCh1) / 2, 5.26)
  plinth(xTr1 - xCh1, 0.12, (xTr1 + xCh1) / 2, 11.74)
  {
    const apsePl = new THREE.Mesh(new THREE.CylinderGeometry(apseR + 0.06, apseR + 0.06, 0.56, 12, 1, false, Math.PI, Math.PI), pal.maroon)
    apsePl.position.set(xCh1, 0.28, zC)
    group.add(apsePl)
  }

  // --- White cornice bands, pilasters, gable scrollwork ---
  addBox(group, white, xF - xTr0 + 0.2, 0.22, 0.2, (xF + xTr0) / 2, aisleTop + 0.06, zA0 - 0.05)
  addBox(group, white, xF - xTr0 + 0.2, 0.22, 0.2, (xF + xTr0) / 2, aisleTop + 0.06, zA1 + 0.05)
  // Facade cornice and base band stop at the tower edges (no geometry runs through the forward tower bay).
  addBox(group, white, 0.22, 0.24, te0 - zA0, xF + 0.02, 6.02, (zA0 + te0) / 2)
  addBox(group, white, 0.22, 0.24, zA1 - te1, xF + 0.02, 6.02, (te1 + zA1) / 2)
  addBox(group, white, 0.16, 0.1, te0 - zA0, xF + 0.04, plinthH + 0.04, (zA0 + te0) / 2)
  addBox(group, white, 0.16, 0.1, zA1 - te1, xF + 0.04, plinthH + 0.04, (te1 + zA1) / 2)
  addBox(group, white, xTr0 - xF - 0.4, 0.2, 0.18, (xTr0 + 0.22 + xF) / 2, naveTop + 0.05, zN0 - 0.06)
  addBox(group, white, xTr0 - xF - 0.4, 0.2, 0.18, (xTr0 + 0.22 + xF) / 2, naveTop + 0.05, zN1 + 0.06)
  addBox(group, white, xTr0 - xTr1 + 0.2, 0.2, 0.2, (xTr0 + xTr1) / 2, naveTop + 0.05, 1.66)
  addBox(group, white, xTr0 - xTr1 + 0.2, 0.2, 0.2, (xTr0 + xTr1) / 2, naveTop + 0.05, 15.34)
  addBox(group, white, 0.2, 0.2, 13.8, xTr0 + 0.04, naveTop + 0.05, zC)
  addBox(group, white, 0.2, 0.2, 13.8, xTr1 - 0.04, naveTop + 0.05, zC)
  addBox(group, white, xTr1 - xCh1, 0.2, 0.2, (xTr1 + xCh1) / 2, chancelTop + 0.05, 5.26)
  addBox(group, white, xTr1 - xCh1, 0.2, 0.2, (xTr1 + xCh1) / 2, chancelTop + 0.05, 11.74)
  {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(apseR + 0.06, apseR + 0.06, 0.16, 12, 1, false, Math.PI, Math.PI), white)
    ring.position.set(xCh1, chancelTop + 0.06, zC)
    group.add(ring)
  }

  // White pilaster strips on aisle outer walls + facade corners
  for (const side of [-1, 1]) {
    const zFace = side < 0 ? zA0 - 0.04 : zA1 + 0.04
    for (const px of [-1.0, -3.3, -5.6, -7.9, -10.2]) {
      addBox(group, white, 0.28, 5.3, 0.12, px, 0.55 + 2.65, zFace, false)
      addBox(group, white, 0.36, 0.14, 0.16, px, 5.86, zFace, false)
      addBox(group, white, 0.34, 0.14, 0.16, px, 0.62, zFace, false)
    }
  }
  for (const pz of [2.58, 14.42]) {
    addBox(group, white, 0.26, 5.65, 0.3, xF + 0.03, 0.55 + 2.82, pz, false)
    addBox(group, white, 0.32, 0.16, 0.38, xF + 0.03, 6.12, pz, false)
  }
  // Facade pilasters flanking the tower bay: their caps clear the tower envelope (te0 / te1).
  for (const pz of [6.78, 10.22]) {
    addBox(group, white, 0.2, 5.65, 0.22, xF + 0.03, 0.55 + 2.82, pz, false)
    addBox(group, white, 0.26, 0.14, 0.3, xF + 0.03, 6.12, pz, false)
  }

  // Facade gable scrollwork (white volutes flanking the tower base). The inner volutes sit just outside
  // the tower edges (tz0 / tz1) so their torus radius (0.26) clears the forward tower bay.
  for (const sz of [-1, 1]) {
    for (const dz of [2.0, 2.6]) {
      const yy = 6.95 + (dz > 2.2 ? 0.28 : 0)
      const volute = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.06, 5, 10, Math.PI * 1.45), white)
      volute.rotation.y = Math.PI / 2
      volute.rotation.z = sz > 0 ? 0.4 : Math.PI - 0.4
      volute.position.set(xF + 0.02, yy, zC + sz * dz)
      group.add(volute)
      addSphere(group, white, xF + 0.02, yy, zC + sz * (dz + 0.24), 0.075, 0.075, 0.075)
    }
  }

  // Dentil batches (white) under the cornices
  const dentilM: THREE.Matrix4[] = []
  for (let z = 2.62; z <= 6.9; z += 0.3) dentilM.push(M([xF + 0.11, 5.84, z], [0.1, 0.13, 0.12]))
  for (let z = 10.12; z <= 14.4; z += 0.3) dentilM.push(M([xF + 0.11, 5.84, z], [0.1, 0.13, 0.12]))
  for (const side of [-1, 1]) {
    const zf = side < 0 ? zA0 - 0.12 : zA1 + 0.12
    for (let x = -10.6; x <= -0.6; x += 0.32) dentilM.push(M([x, 5.82, zf], [0.12, 0.13, 0.1]))
  }
  for (let z = 1.9; z <= 15.1; z += 0.32) {
    dentilM.push(M([(xTr0 + xTr1) / 2, 8.33, 1.56], [0.12, 0.13, 0.1]))
    dentilM.push(M([(xTr0 + xTr1) / 2, 8.33, 15.44], [0.12, 0.13, 0.1]))
  }
  for (let x = -15.0; x <= -11.0; x += 0.32) {
    dentilM.push(M([x, 7.33, 5.16], [0.12, 0.13, 0.1]))
    dentilM.push(M([x, 7.33, 11.84], [0.12, 0.13, 0.1]))
  }
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), white, dentilM, false))

  // --- Blind circular oculus sunburst rings on the facade side bays ---
  for (const oz of [4.35, 12.65]) {
    addDisc(group, pal.paleOchre, 0.37, xF + 0.02, 4.75, oz, "x")
    addRing(group, white, 0.43, 0.075, xF + 0.05, 4.75, oz, "x")
    addRing(group, white, 0.2, 0.04, xF + 0.04, 4.75, oz, "x")
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2
      const spoke = addBox(group, white, 0.035, 0.055, 0.26, xF + 0.035, 4.75 - Math.sin(a) * 0.3, oz + Math.cos(a) * 0.3)
      spoke.rotation.x = a
    }
  }

  // --- Nave / aisle windows (dark arched glazing with white frames) ---
  for (const side of [-1, 1]) {
    const zWall = side < 0 ? zA0 : zA1
    const face = side < 0 ? "nz" : "z"
    const out = side < 0 ? -0.03 : 0.03
    for (const wx of [-1.95, -4.25, -6.55, -8.85]) {
      addBox(group, pal.darkRecess, 0.56, 1.4, 0.05, wx, 3.35, zWall + out, false)
      addDisc(group, pal.darkRecess, 0.28, wx, 4.05, zWall + out * 1.1, face, true)
      addArchRing(group, white, 0.33, 0.07, wx, 4.05, zWall + out * 1.35, face)
      addBox(group, white, 0.07, 1.55, 0.1, wx - 0.33, 3.35, zWall + out * 1.2, false)
      addBox(group, white, 0.07, 1.55, 0.1, wx + 0.33, 3.35, zWall + out * 1.2, false)
      addBox(group, white, 0.86, 0.1, 0.14, wx, 4.4, zWall + out * 1.2, false)
      addBox(group, white, 0.86, 0.1, 0.14, wx, 2.58, zWall + out * 1.2, false)
      addBox(group, white, 0.05, 1.35, 0.07, wx, 3.35, zWall + out * 1.4, false)
    }
    const zNave = side < 0 ? zN0 : zN1
    const faceN = side < 0 ? "nz" : "z"
    for (const wx of [-2.4, -4.9, -7.4, -9.5]) {
      addDisc(group, pal.paleOchre, 0.16, wx, 7.55, zNave + out * 0.9, faceN)
      addRing(group, white, 0.2, 0.05, wx, 7.55, zNave + out * 1.2, faceN)
    }
  }

  // --- Blind arched wall niches on the transept end walls (shallow recess with a pale statue hint) ---
  for (const tzSide of [-1, 1]) {
    const zFace = tzSide < 0 ? 1.7 : 15.3
    const face: "z" | "nz" = tzSide < 0 ? "nz" : "z"
    const out = tzSide < 0 ? -0.03 : 0.03
    for (const nx of [-13.6, -12.0]) {
      addBox(group, pal.paleOchre, 0.52, 1.25, 0.04, nx, 5.0, zFace + out * 0.6, false)
      addDisc(group, pal.paleOchre, 0.26, nx, 5.63, zFace + out * 0.7, face, true)
      addArchRing(group, white, 0.3, 0.055, nx, 5.63, zFace + out * 1.1, face)
      addBox(group, white, 0.06, 1.36, 0.09, nx - 0.29, 5.0, zFace + out * 1.0, false)
      addBox(group, white, 0.06, 1.36, 0.09, nx + 0.29, 5.0, zFace + out * 1.0, false)
      addBox(group, white, 0.7, 0.09, 0.12, nx, 4.31, zFace + out * 1.0, false)
      addCyl(group, white, 0.09, 0.13, 0.9, 8, nx, 4.87, zFace + out * 1.2)
      addSphere(group, white, nx, 5.45, zFace + out * 1.25, 0.08, 0.09, 0.08)
    }
  }

  // --- Triple-arched portico: side portals, round engaged columns, square pilasters, entablature ---
  const roundColumn = (cx: number, cz: number): void => {
    addBox(group, white, 0.46, 0.5, 0.46, cx, 0.3, cz, true, true)
    addCyl(group, yellow, 0.13, 0.155, 3.1, 10, cx, 2.22, cz, true)
    addBox(group, white, 0.44, 0.14, 0.44, cx, 0.6, cz, false, true)
    addCyl(group, white, 0.2, 0.2, 0.1, 10, cx, 0.7, cz)
    addCyl(group, white, 0.21, 0.16, 0.13, 10, cx, 3.82, cz)
    addBox(group, white, 0.46, 0.14, 0.46, cx, 3.93, cz, false)
    addBox(group, white, 0.54, 0.1, 0.54, cx, 4.03, cz, false)
  }
  // Side portal bays centred slightly inward of the aisle mid-points so their entablatures clear the tower.
  for (const zc of [4.72, 12.28]) {
    addBox(group, pal.darkMat, 0.05, 2.35, 1.55, xF + 0.03, 1.725, zc)
    addDisc(group, pal.darkMat, 0.775, xF + 0.045, 2.9, zc, "x", true)
    addArchRing(group, white, 0.92, 0.085, xF + 0.07, 2.9, zc, "x")
    addBox(group, white, 0.12, 2.4, 0.15, xF + 0.06, 1.72, zc - 0.94)
    addBox(group, white, 0.12, 2.4, 0.15, xF + 0.06, 1.72, zc + 0.94)
    addBox(group, pal.doorBrown, 0.07, 2.15, 1.12, xF + 0.07, 1.62, zc, false)
    for (const dz of [-0.26, 0.26]) addBox(group, pal.maroon, 0.02, 1.9, 0.05, xF + 0.11, 1.62, zc + dz)
    for (let k = 0; k < 3; k++) {
      const sh = 0.42 - k * 0.14
      addBox(group, white, 0.32, sh, 1.95, xF + 0.24 + k * 0.3, 0.05 + sh / 2, zc, false, true)
    }
    roundColumn(xF + 0.34, zc - 1.12)
    roundColumn(xF + 0.34, zc + 1.12)
    addBox(group, white, 0.34, 0.28, 4.3, xF + 0.34, 4.14, zc)
    addBox(group, white, 0.42, 0.1, 4.42, xF + 0.36, 4.32, zc)
    for (let dz = -1.9; dz <= 1.91; dz += 0.37) {
      addBox(group, white, 0.14, 0.14, 0.16, xF + 0.34, 3.98, zc + dz)
    }
  }

  // --- Facade + transept pinnacles ---
  const addPinnacle = (px: number, pz: number, baseY: number, s: number, withCross: boolean): void => {
    addBox(group, yellow, 0.24 * s, 0.9 * s, 0.24 * s, px, baseY + 0.45 * s, pz, true)
    addBox(group, white, 0.3 * s, 0.09 * s, 0.3 * s, px, baseY + 0.92 * s, pz)
    addCone(group, white, 0.19 * s, 0.42 * s, 4, px, baseY + 1.17 * s, pz, Math.PI / 4)
    if (withCross) {
      addBox(group, white, 0.04 * s, 0.3 * s, 0.04 * s, px, baseY + 1.52 * s, pz)
      addBox(group, white, 0.16 * s, 0.04 * s, 0.04 * s, px, baseY + 1.56 * s, pz)
    }
  }
  // white copings over the tall facade strips flanking the tower base
  addBox(group, white, 0.3, 0.16, 1.51, xF - 0.04, 8.44, (5.45 + te0) / 2)
  addBox(group, white, 0.3, 0.16, 1.51, xF - 0.04, 8.44, (te1 + 11.55) / 2)
  for (const pz of [2.75, 14.25]) addPinnacle(-0.5, pz, 6.14, 1.0, true)
  for (const pz of [6.2, 10.8]) addPinnacle(-0.5, pz, 8.44, 0.85, true)
  for (const [px, pz] of [[-11.1, 1.85], [-14.9, 1.85], [-11.1, 15.15], [-14.9, 15.15]]) {
    addPinnacle(px, pz, 8.5, 0.85, false)
  }

  // --- Roofs: red-grey ribbed tiles, grey-brown ridges, white fascia ---
  addGableRoof(group, roof, pal.roofGrey, white, {
    axis: "x", cx: (xTr0 + xF) / 2 - 0.025, cz: zC, len: xF - xTr0 + 0.05, halfSpan: 3.05, eaveY: 8.2, ridgeY: 11.1, overhang: 0.28,
  }, ridgeCol)
  addGableRoof(group, roof, pal.roofGrey, white, {
    axis: "z", cx: (xTr0 + xTr1) / 2, cz: zC, len: 13.8, halfSpan: 2.1, eaveY: 8.2, ridgeY: 10.6, overhang: 0.26,
  }, ridgeCol)
  addGableRoof(group, roof, pal.roofGrey, white, {
    axis: "x", cx: (xTr1 + xCh1) / 2, cz: zC, len: xTr1 - xCh1 + 0.5, halfSpan: 3.2, eaveY: 7.2, ridgeY: 9.7, overhang: 0.26,
  }, ridgeCol)
  addCone(group, roof, 2.7, 2.6, 12, xCh1 - 0.1, 8.3, zC, 0, true)
  for (const side of [-1, 1]) {
    const outerZ = side < 0 ? zA0 : zA1
    const innerZ = side < 0 ? zN0 : zN1
    const eaveZ = outerZ + side * 0.28
    const run = Math.abs(innerZ - eaveZ)
    const rise = 1.75
    const eaveY = 5.72
    const topY = eaveY + rise
    const slopeLen = Math.hypot(run, rise)
    const ang = Math.atan2(rise, run)
    const midZ = (eaveZ + innerZ) / 2
    const midY = (eaveY + topY) / 2
    const slab = addBoxUV(group, roof, xF - xTr0 + 0.3, 0.1, slopeLen, (xF + xTr0) / 2, midY, midZ, true, false, 0.75)
    slab.rotation.x = side > 0 ? ang : -ang
    addBox(group, white, xF - xTr0 + 0.3, 0.09, 0.09, (xF + xTr0) / 2, eaveY - 0.05, eaveZ)
    for (let x = xTr0 + 0.5; x <= xF - 0.4; x += 0.42) {
      ridgeCol.ribs.push(M(
        [x, midY + Math.cos(ang) * 0.075, midZ + side * Math.sin(ang) * 0.075],
        [0.055, 0.06, slopeLen],
        [side > 0 ? ang : -ang, 0, 0],
      ))
    }
  }
  group.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.roofRib, ridgeCol.ribs, false))

  // --- Transept gable walls, raking cornices, apex crosses ---
  for (const gz of [1.7, 15.3]) {
    const shape = new THREE.Shape()
    shape.moveTo(-2.1, 0)
    shape.lineTo(2.1, 0)
    shape.lineTo(0, 2.45)
    shape.closePath()
    const gGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: false })
    const gable = new THREE.Mesh(gGeo, yellow)
    gable.position.set((xTr0 + xTr1) / 2, 8.2, gz < 9 ? gz - 0.13 : gz - 0.11)
    gable.castShadow = true
    group.add(gable)
    const ang = Math.atan2(2.45, 2.1)
    const gFace = gz < 9 ? gz - 0.13 : gz + 0.13
    for (const s of [-1, 1]) {
      const rc = addBox(group, white, 3.3, 0.16, 0.26, (xTr0 + xTr1) / 2 + s * 1.05, 8.2 + 1.225 + 0.08, gFace)
      rc.rotation.z = s > 0 ? ang : -ang
    }
    const ccz = gFace + (gz < 9 ? -0.02 : 0.02)
    addBox(group, white, 0.07, 0.72, 0.07, (xTr0 + xTr1) / 2, 11.01, ccz)
    addBox(group, white, 0.36, 0.07, 0.07, (xTr0 + xTr1) / 2, 11.13, ccz)
  }

  // Central portal steps in front of the forward tower bay (base front face = towerX + towerHalfWidth),
  // filling the 0.28 strip between the tower base and the terrace edge (two treads of 0.14).
  const towerFront = C.towerX + C.towerHalfWidth
  for (let k = 0; k < 2; k++) {
    const sh = 0.28 - k * 0.14
    addBox(group, white, 0.14, sh, 1.56, towerFront + 0.07 + k * 0.14, 0.05 + sh / 2, tz, false, true)
  }

  // --- Shared tower group (also registered as part "tower") ---
  const towerGroup = buildTower(pal)
  group.add(towerGroup)

  addPart(parts, "church", group)
  addPart(parts, "tower", towerGroup)
}

function buildSite(root: THREE.Group, mats: L4Materials, pal: L4Palette): void {
  const site = new THREE.Group()
  site.name = "l4Site"
  root.add(site)
  const granite = mats.graniteOysterMat ?? mats.sharedLateriteMat
  const white = pal.white

  // --- River terrace in front of the church + river steps ---
  addBox(site, granite, 3.6, 2.72, 13.3, 1.05, -1.33, 8.5, false, true)
  // Terrace top: terracotta paving with white kerb strips (matching the real tiled forecourt).
  addBoxUV(site, pal.floorTile, 3.7, 0.1, 13.4, 1.05, 0.0, 8.5, false, true, 0.55)
  addBox(site, white, 3.7, 0.06, 0.16, 1.05, 0.05, 1.85, false, true)
  addBox(site, white, 3.7, 0.06, 0.16, 1.05, 0.05, 15.15, false, true)
  for (let k = 0; k < 7; k++) {
    const top = 0.05 - (k + 1) * 0.34
    addBox(site, white, 0.3, 0.34, 4.6, 2.85 + 0.15 + k * 0.28, top - 0.17, 8.5, false, true)
  }
  addBox(site, granite, 2.3, 2.75, 0.24, 3.6, -1.33, 6.08, false, true)
  addBox(site, granite, 2.3, 2.75, 0.24, 3.6, -1.33, 10.92, false, true)

  // White balustrade along the terrace edge (gap at the river steps)
  const balPostM: THREE.Matrix4[] = []
  for (const [z0, z1] of [[2.05, 6.0], [11.0, 14.95]]) {
    for (let z = z0; z <= z1 + 0.001; z += 0.55) balPostM.push(M([2.7, 0.47, z], [0.075, 0.84, 0.075]))
    addBox(site, white, 0.1, 0.09, z1 - z0 + 0.2, 2.7, 0.92, (z0 + z1) / 2)
    addBox(site, white, 0.08, 0.07, z1 - z0 + 0.2, 2.7, 0.6, (z0 + z1) / 2)
  }
  for (const zr of [2.0, 15.0]) {
    for (let x = -0.5; x <= 2.65; x += 0.55) balPostM.push(M([x, 0.47, zr], [0.075, 0.84, 0.075]))
    addBox(site, white, 3.4, 0.09, 0.1, 1.05, 0.92, zr)
    addBox(site, white, 3.4, 0.07, 0.08, 1.05, 0.6, zr)
  }
  site.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), white, balPostM, false))

  // Globe lamps on the terrace edge
  const lampPostM: THREE.Matrix4[] = []
  const lampCollarM: THREE.Matrix4[] = []
  const lampGlobeM: THREE.Matrix4[] = []
  for (const lz of [2.3, 5.75, 11.25, 14.75]) {
    lampPostM.push(M([2.55, 0.95, lz], [0.06, 1.8, 0.06]))
    lampCollarM.push(M([2.55, 1.92, lz], [0.14, 0.08, 0.14]))
    lampGlobeM.push(M([2.55, 2.08, lz], [0.17, 0.17, 0.17]))
  }
  site.add(makeInstanced(new THREE.CylinderGeometry(1, 1, 1, 8), pal.whitePost, lampPostM, false))
  site.add(makeInstanced(new THREE.CylinderGeometry(1, 1, 1, 8), pal.whitePost, lampCollarM, false))
  site.add(makeInstanced(new THREE.SphereGeometry(1, 10, 8), pal.globe, lampGlobeM, false))

  // Flagpoles (Thai tricolor + yellow/white banner, plain geometry)
  for (const [px, pz] of [[2.3, 4.9], [2.3, 12.1]]) {
    addCyl(site, pal.whitePost, 0.035, 0.045, 4.9, 8, px, 2.5, pz, false)
    addCone(site, pal.whitePost, 0.16, 0.3, 8, px, 0.2, pz)
  }
  {
    const stripeH = [0.11, 0.11, 0.16, 0.11, 0.11]
    const stripeMat = [pal.flagRed, pal.flagWhite, pal.flagBlue, pal.flagWhite, pal.flagRed]
    let yTop = 5.15
    for (let i = 0; i < 5; i++) {
      const h = stripeH[i]
      addBox(site, stripeMat[i], 0.015, h, 0.85, 2.32, yTop - h / 2, 5.37, false)
      yTop -= h
    }
    addBox(site, pal.flagYellow, 0.015, 0.3, 0.85, 2.32, 5.0, 12.57, false)
    addBox(site, pal.flagWhite, 0.015, 0.3, 0.85, 2.32, 4.7, 12.57, false)
  }

  // Yard cross: weathered stone plinth (world-UV ashlar) carrying a wrought-iron cross (north garden).
  {
    const yx = -2.8, yz = 16.6
    addBoxUV(site, pal.maroon, 1.25, 0.34, 1.25, yx, 0.17, yz, true, true, 1.2)
    addBoxUV(site, pal.maroon, 0.92, 0.28, 0.92, yx, 0.48, yz, true, true, 1.2)
    addBoxUV(site, pal.maroon, 0.34, 0.46, 0.34, yx, 0.85, yz, true, true, 1.2)
    addBox(site, pal.iron, 0.13, 2.3, 0.13, yx, 2.23, yz, true)
    addBox(site, pal.iron, 1.25, 0.13, 0.13, yx, 2.66, yz, true)
    // iron ring/rosette where the arms meet + a small stone cap
    addRing(site, pal.iron, 0.16, 0.035, yx, 2.66, yz + 0.075, "z")
    addBoxUV(site, pal.maroon, 0.42, 0.09, 0.42, yx, 1.12, yz, false, true, 1.2)
  }

  // Two teak-and-stone benches on the north lawn facing the church (garden seating).
  const addBench = (bx: number, bz: number, ry: number): void => {
    const g = new THREE.Group()
    g.position.set(bx, 0, bz)
    g.rotation.y = ry
    // stone legs
    for (const sx of [-0.62, 0.62]) {
      addBoxUV(g, pal.maroon, 0.22, 0.42, 0.46, sx, 0.21, 0, true, true, 1.4)
    }
    // seat slats (bench timber)
    for (let k = 0; k < 3; k++) {
      addBox(g, pal.benchWood, 1.72, 0.055, 0.135, 0, 0.45, -0.14 + k * 0.145, true, true)
    }
    // backrest: two uprights + two slats
    for (const sx of [-0.66, 0.66]) {
      addBox(g, pal.benchWood, 0.09, 0.62, 0.09, sx, 0.74, 0.23, true)
    }
    for (let k = 0; k < 2; k++) {
      const bk = addBox(g, pal.benchWood, 1.72, 0.16, 0.055, 0, 0.68 + k * 0.24, 0.23, true)
      bk.rotation.x = -0.12
    }
    site.add(g)
  }
  addBench(-10.2, 15.55, Math.PI)
  addBench(-14.2, 15.55, Math.PI)

  // Reading lectern near the main entrance (stone pillar + sloped timber desk top).
  {
    const lx = 2.25, lz = 6.4
    addBoxUV(site, pal.maroon, 0.34, 0.9, 0.34, lx, 0.45, lz, true, true, 1.4)
    const desk = addBox(site, pal.benchWood, 0.62, 0.05, 0.46, lx, 0.98, lz, true)
    desk.rotation.x = 0.5
    const book = addBox(site, white, 0.46, 0.035, 0.32, lx, 1.0, lz, false)
    book.rotation.x = 0.5
  }

  // Seminary range (white corridor building, red-tile roof + awning + gabled chapel end)
  {
    const semX0 = -18.4, semX1 = -5.6, semZ0 = 17.4, semZ1 = 20.4
    const semCx = (semX0 + semX1) / 2
    const semCz = (semZ0 + semZ1) / 2
    addBox(site, pal.maroon, semX1 - semX0 + 0.14, 0.5, semZ1 - semZ0 + 0.14, semCx, 0.25, semCz, false, true)
    addBox(site, white, semX1 - semX0, 2.6, semZ1 - semZ0, semCx, 1.8, semCz, true, true)
    const semRib: RoofCollect = { ribs: [] }
    addGableRoof(site, pal.roof, pal.roofGrey, white, {
      axis: "x", cx: semCx, cz: semCz, len: semX1 - semX0 + 0.4, halfSpan: (semZ1 - semZ0) / 2, eaveY: 3.1, ridgeY: 4.35, overhang: 0.26,
    }, semRib)
    site.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.roofRib, semRib.ribs, false))
    const awX0 = semX0 + 1.3, awX1 = semX1 - 0.3
    const awning = addBox(site, pal.roof, awX1 - awX0, 0.08, 1.15, (awX0 + awX1) / 2, 2.42, semZ0 - 0.5, true)
    awning.rotation.x = -0.32
    const awPostM: THREE.Matrix4[] = []
    for (let x = awX0 + 0.15; x <= awX1 - 0.1; x += 2.2) awPostM.push(M([x, 1.2, semZ0 - 0.95], [0.12, 2.4, 0.12]))
    site.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.whitePost, awPostM, true, true))
    for (let i = 0; i < 6; i++) {
      const wx = semX0 + 1.25 + i * 2.05
      addBox(site, pal.darkRecess, 0.95, 1.25, 0.05, wx, 1.75, semZ0 - 0.03, false)
      addBox(site, white, 0.1, 1.4, 0.09, wx - 0.53, 1.75, semZ0 - 0.04)
      addBox(site, white, 0.1, 1.4, 0.09, wx + 0.53, 1.75, semZ0 - 0.04)
      addBox(site, white, 1.2, 0.1, 0.09, wx, 2.44, semZ0 - 0.04)
      addBox(site, white, 1.2, 0.1, 0.09, wx, 1.06, semZ0 - 0.04)
    }
    // gabled chapel bay at the west end with cross
    const chX = semX0 - 0.15
    const chZ = semCz - 0.35
    addBox(site, white, 2.3, 3.2, 3.7, chX, 1.6, chZ, true, true)
    const chRib: RoofCollect = { ribs: [] }
    addGableRoof(site, pal.roof, pal.roofGrey, white, {
      axis: "z", cx: chX, cz: chZ, len: 4.0, halfSpan: 1.15, eaveY: 3.2, ridgeY: 4.35, overhang: 0.22,
    }, chRib)
    site.add(makeInstanced(new THREE.BoxGeometry(1, 1, 1), pal.roofRib, chRib.ribs, false))
    addBox(site, pal.darkRecess, 0.75, 1.9, 0.05, chX, 1.55, chZ - 1.87, false)
    addBox(site, white, 0.07, 0.62, 0.07, chX, 4.65, chZ - 1.95, true)
    addBox(site, white, 0.32, 0.07, 0.07, chX, 4.78, chZ - 1.95, true)
  }

  // Garden beds + canopy trees + palms
  addBox(site, pal.soilDark, 4.6, 0.08, 1.2, -4.2, 0.04, 15.55, false, true)
  addBox(site, pal.leafDark, 4.4, 0.34, 0.42, -4.2, 0.21, 15.2)
  // The coconut palm formerly at (1.5, 0, -6.8) was removed: it stood inside the San Pedro white shelter
  // footprint and blocked the St Joseph church tower/facade and shelter from L4 arrival/zoomfit views.
  addPalmTree(site, -21.2, 0, -2.5, mats as LandmarkMaterials, 9.8, "coconut")
  addPalmTree(site, -20.8, 0, 14.2, mats as LandmarkMaterials, 9.0, "coconut")
  addPalmTree(site, -2.3, 0, 19.6, mats as LandmarkMaterials, 8.6, "coconut")
  addBanyanCanopy(site, -21.4, 0, 19.2, mats as LandmarkMaterials, 0.75, "tamarind")
}

export function buildPortugueseAndStJosephL4(mats: L4Materials, lanterns: THREE.PointLight[]): THREE.Group {
  const parts: PartsMap = {}
  const root = new THREE.Group()
  root.name = "portugueseStJoseph"
  root.userData.parts = parts
  root.position.set(-80, getTerrainHeight(-80, 46), 46)
  root.rotation.y = Math.PI * 0.52

  const pal = createL4Palette(mats)
  buildRuins(root, parts, mats, pal)
  buildChurch(root, parts, mats, pal)
  buildSite(root, mats, pal)

  const churchGlow = new THREE.PointLight(0xffb469, 0, 34)
  churchGlow.position.set(1.8, 5.2, 8.5)
  root.add(churchGlow)
  lanterns.push(churchGlow)

  return root
}
