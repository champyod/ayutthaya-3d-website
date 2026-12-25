// Floating landmark place-name billboard (Thai main + English sub) with measured fit.
// Client-only: canvas happens inside the factory, never at module scope.
import * as THREE from 'three'

export type TitleFonts = {
  serifFamily: string
  staticFamily: string
}

export type TitleVisual = {
  materials: THREE.MeshBasicMaterial[]
  baseScale: number
}

export type TitleGroup = THREE.Group & { isTitleGroup: true }

export type TitleLayout = {
  mainSize: number
  subSize: number
  canvasW: number
  canvasH: number
  planeW: number
  planeH: number
}

const TITLE_CANVAS_W = 1024
const TITLE_CANVAS_H = 256
const TITLE_PLANE_H = 6.86
const TITLE_SLICE_COUNT = 7
const TITLE_SLICE_DEPTH = 0.14
const TITLE_MAIN_START = 92
const TITLE_MAIN_MIN = 44
const TITLE_SUB_START = 32
const TITLE_SUB_MIN = 16
const TITLE_FIT_RATIO = 0.92
const TITLE_ALPHA_TEST = 0.36
const TITLE_BASE_SCALE = 1 / 0.98
const TITLE_RENDER_ORDER = 100
const TITLE_TEXT = '#efd08b'
const TITLE_SUB_TEXT = '#f6efe4'
const TITLE_SIDE = '#6e3e22'
const TITLE_FACE_STROKE = 'rgba(26, 16, 10, 0.85)'
const TITLE_SIDE_STROKE = '#2c160c'

const SERIF_STACK = ['"Noto Serif Thai"', '"Thonburi"', 'serif']
const SANS_STACK = ['"IBM Plex Sans Thai Looped"', '"Sarabun"', '"Thonburi"', '"Leelawadee UI"', 'sans-serif']

export function resolveTitleFonts(): TitleFonts {
  const serif = SERIF_STACK.join(', ')
  const sans = SANS_STACK.join(', ')
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { serifFamily: serif, staticFamily: sans }
  }
  const style = getComputedStyle(document.documentElement)
  const serifVar = style.getPropertyValue('--font-noto-serif-thai').trim()
  const sansVar = style.getPropertyValue('--font-ibm-plex-thai-looped').trim()
  return {
    serifFamily: serifVar ? [serifVar, ...SERIF_STACK.slice(1)].join(', ') : serif,
    staticFamily: sansVar ? [sansVar, ...SANS_STACK.slice(1)].join(', ') : sans,
  }
}

function fitLine(ctx: CanvasRenderingContext2D, text: string, weight: number, family: string, start: number, min: number, limit: number): number {
  let size = start
  while (size > min) {
    ctx.font = weight + ' ' + size + 'px ' + family
    if (ctx.measureText(text).width <= limit) break
    size -= 2
  }
  return size
}

export function measureTitleLayout(ctx: CanvasRenderingContext2D, mainText: string, subText: string, fonts: TitleFonts): TitleLayout {
  const target = TITLE_CANVAS_W * TITLE_FIT_RATIO
  let mainSize = fitLine(ctx, mainText, 700, fonts.serifFamily, TITLE_MAIN_START, TITLE_MAIN_MIN, target)
  let subSize = fitLine(ctx, subText, 600, fonts.staticFamily, TITLE_SUB_START, TITLE_SUB_MIN, target)
  const widths = (): number => {
    ctx.font = '700 ' + mainSize + 'px ' + fonts.serifFamily
    const mainW = ctx.measureText(mainText).width
    ctx.font = '600 ' + subSize + 'px ' + fonts.staticFamily
    const subW = ctx.measureText(subText).width
    return Math.max(mainW, subW)
  }
  let widest = widths()
  while (widest > target && (mainSize > TITLE_MAIN_MIN || subSize > TITLE_SUB_MIN)) {
    if (mainSize > TITLE_MAIN_MIN) mainSize -= 2
    if (subSize > TITLE_SUB_MIN) subSize -= 2
    widest = widths()
  }
  const canvasW = Math.max(TITLE_CANVAS_W, Math.ceil(widest / TITLE_FIT_RATIO))
  const planeW = (canvasW / 256) * TITLE_PLANE_H
  return { mainSize, subSize, canvasW, canvasH: TITLE_CANVAS_H, planeW, planeH: TITLE_PLANE_H }
}

export function createThresholdFloatingTitle(thaiText: string, englishText: string, fonts: TitleFonts): TitleGroup {
  const faceC = document.createElement('canvas')
  const sideC = document.createElement('canvas')
  const fCtx = faceC.getContext('2d')
  const sCtx = sideC.getContext('2d')
  if (!fCtx || !sCtx) throw new Error('createThresholdFloatingTitle: 2D canvas context unavailable')

  const layout = measureTitleLayout(fCtx, thaiText, englishText, fonts)
  const cw = layout.canvasW
  const ch = layout.canvasH
  faceC.width = sideC.width = cw
  faceC.height = sideC.height = ch

  const mainY = ch * 0.42
  const subY = ch * 0.78

  const drawFace = (ctx: CanvasRenderingContext2D, fill: string | CanvasGradient): void => {
    ctx.clearRect(0, 0, cw, ch)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.font = '700 ' + layout.mainSize + 'px ' + fonts.serifFamily
    ctx.lineWidth = Math.max(4, layout.mainSize * 0.09)
    ctx.strokeStyle = TITLE_FACE_STROKE
    ctx.strokeText(thaiText, cw / 2, mainY)
    ctx.fillStyle = fill
    ctx.fillText(thaiText, cw / 2, mainY)
    ctx.font = '600 ' + layout.subSize + 'px ' + fonts.staticFamily
    ctx.lineWidth = Math.max(3, layout.subSize * 0.12)
    ctx.strokeStyle = TITLE_FACE_STROKE
    ctx.strokeText(englishText, cw / 2, subY)
    ctx.fillStyle = TITLE_SUB_TEXT
    ctx.fillText(englishText, cw / 2, subY)
  }

  const goldGrad = fCtx.createLinearGradient(0, mainY - layout.mainSize * 0.6, 0, mainY + layout.mainSize * 0.6)
  goldGrad.addColorStop(0, '#fff7e6')
  goldGrad.addColorStop(0.55, TITLE_TEXT)
  goldGrad.addColorStop(1, '#c99344')
  drawFace(fCtx, goldGrad)

  sCtx.clearRect(0, 0, cw, ch)
  sCtx.textAlign = 'center'
  sCtx.textBaseline = 'middle'
  sCtx.font = '700 ' + layout.mainSize + 'px ' + fonts.serifFamily
  sCtx.fillStyle = TITLE_SIDE
  sCtx.strokeStyle = TITLE_SIDE_STROKE
  sCtx.lineWidth = 4
  sCtx.fillText(thaiText, cw / 2, mainY)
  sCtx.font = '600 ' + layout.subSize + 'px ' + fonts.staticFamily
  sCtx.fillText(englishText, cw / 2, subY)

  const faceTex = new THREE.CanvasTexture(faceC)
  faceTex.colorSpace = THREE.SRGBColorSpace
  const sideTex = new THREE.CanvasTexture(sideC)
  sideTex.colorSpace = THREE.SRGBColorSpace

  const grp = new THREE.Group() as TitleGroup
  grp.isTitleGroup = true
  grp.name = 'thresholdTitle'
  grp.scale.setScalar(TITLE_BASE_SCALE)
  const materials: THREE.MeshBasicMaterial[] = []
  for (let i = 0; i < TITLE_SLICE_COUNT; i++) {
    const isFront = i === TITLE_SLICE_COUNT - 1
    const mat = new THREE.MeshBasicMaterial({
      map: isFront ? faceTex : sideTex,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      alphaTest: TITLE_ALPHA_TEST,
      side: THREE.DoubleSide,
    })
    materials.push(mat)
    const slice = new THREE.Mesh(new THREE.PlaneGeometry(layout.planeW, layout.planeH), mat)
    slice.name = isFront ? 'thresholdTitleFace' : 'thresholdTitleSide'
    slice.position.z = (i - TITLE_SLICE_COUNT * 0.5) * TITLE_SLICE_DEPTH
    slice.renderOrder = TITLE_RENDER_ORDER + i
    grp.add(slice)
  }
  const visual: TitleVisual = { materials, baseScale: TITLE_BASE_SCALE }
  grp.userData.titleVisual = visual
  grp.userData.titleLayout = layout
  grp.visible = false
  return grp
}

export function isTitleGroup(group: THREE.Object3D): group is TitleGroup {
  return (group as Partial<TitleGroup>).isTitleGroup === true
}

export type TitleMetrics = {
  planeW: number
  planeH: number
  baseScale: number
}

export function getTitleMetrics(group: THREE.Object3D): TitleMetrics | null {
  const layout = group.userData.titleLayout as TitleLayout | undefined
  const visual = group.userData.titleVisual as TitleVisual | undefined
  if (!layout || !visual) return null
  return { planeW: layout.planeW, planeH: layout.planeH, baseScale: visual.baseScale }
}

export function setTitleOpacity(group: THREE.Object3D, opacity: number): void {
  const visual = group.userData.titleVisual as TitleVisual | undefined
  if (!visual) return
  for (const mat of visual.materials) mat.opacity = opacity
}

export function setTitleScale(group: THREE.Object3D, scale: number): void {
  const visual = group.userData.titleVisual as TitleVisual | undefined
  if (!visual) return
  group.scale.setScalar(scale * visual.baseScale)
}

export function disposeFloatingTitles(entries: { grp: THREE.Object3D }[]): void {
  for (const entry of entries) disposeTitleGroup(entry.grp)
}

export function disposeTitleGroup(group: THREE.Object3D): void {
  const textures = new Set<THREE.Texture>()
  const materials = new Set<THREE.Material>()
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return
    obj.geometry.dispose()
    const mat = obj.material
    if (Array.isArray(mat)) mat.forEach((m) => materials.add(m))
    else materials.add(mat)
  })
  for (const mat of materials) {
    if (mat instanceof THREE.MeshBasicMaterial && mat.map) textures.add(mat.map)
    mat.dispose()
  }
  for (const tex of textures) tex.dispose()
  delete group.userData.titleVisual
  delete group.userData.titleLayout
}
