// Probe API scaffolding: window.__SCENE_READY__ and window.__sceneProbe(stopIndex?)
import { STOPS } from '../data/stops'

export type SceneProbeError = { at: number; message: string }

export type SceneTitleProbe = {
  visible: boolean
  landmarkIndex: number
  opacity: number
  scale: number
  distanceAhead: number
}

export type SceneProbeResult = {
  stopIndex: number
  stopType: string
  landmarkIndex?: number
  detailIndex?: number
  camera: { pos: [number, number, number]; look: [number, number, number] }
  smoothStop: number
  boatVisible: boolean
  title: SceneTitleProbe
  dom: {
    cardVisible: boolean
    cardLeaving: boolean
    stackVisible: boolean
    stackLeaving: boolean
    hudVisible: boolean
    whisperVisible: boolean
    lightboxOpen: boolean
  }
  sceneState: 'ok' | 'fallback' | 'context-lost'
  errors: SceneProbeError[]
}

export type ProbeSource = {
  stopIndex: number
  smoothStop?: number
  cameraPos: [number, number, number]
  cameraLook: [number, number, number]
  boatVisible: boolean
  title?: SceneTitleProbe
  lightboxOpen: boolean
  sceneState: 'ok' | 'fallback' | 'context-lost'
}

function readSceneState(): 'ok' | 'fallback' | 'context-lost' {
  if (typeof document === 'undefined') return 'ok'
  const viewport = document.getElementById('viewport')
  if (!viewport?.classList.contains('is-scene-fallback')) return 'ok'
  return viewport.dataset.sceneFallback === 'context-lost' ? 'context-lost' : 'fallback'
}

declare global {
  interface Window {
    __SCENE_READY__?: boolean
    __sceneProbe?: (index?: number) => SceneProbeResult
    __sceneProbeSource?: () => ProbeSource
    __sceneProbeErrors?: SceneProbeError[]
    __sceneJumpToStop?: (stopIndex: number) => void
    __sceneStats?: () => SceneRenderStats | null
    __sceneReady?: boolean
  }
}

export type SceneRenderStats = {
  calls: number
  triangles: number
  points: number
  lines: number
  geometries: number
  textures: number
  frames: number
  programs: number
  fps?: number
}

export type SceneRenderer = {
  info: {
    render: { calls: number; triangles: number; points: number; lines: number }
    memory: { geometries: number; textures: number }
    programs?: unknown[] | null
  }
}

const FPS_WINDOW_MS = 500
let registeredRenderer: SceneRenderer | null = null
let sceneFrameCount = 0
let fpsWindowStart = 0
let fpsWindowFrames = 0
let lastFps: number | null = null

export function registerSceneRenderer(renderer: SceneRenderer | null): void {
  registeredRenderer = renderer
}

export function recordSceneFrame(): void {
  sceneFrameCount += 1
  const now = performance.now()
  if (fpsWindowStart === 0) {
    fpsWindowStart = now
    fpsWindowFrames = 0
  }
  fpsWindowFrames += 1
  const elapsedMs = now - fpsWindowStart
  if (elapsedMs >= FPS_WINDOW_MS) {
    lastFps = Math.round((fpsWindowFrames * 1000 / elapsedMs) * 10) / 10
    fpsWindowStart = now
    fpsWindowFrames = 0
  }
}

function readSceneStats(): SceneRenderStats | null {
  const renderer = registeredRenderer
  if (!renderer) return null
  const stats: SceneRenderStats = {
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    points: renderer.info.render.points,
    lines: renderer.info.render.lines,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    frames: sceneFrameCount,
    programs: Array.isArray(renderer.info.programs) ? renderer.info.programs.length : 0,
  }
  if (lastFps !== null) stats.fps = lastFps
  return stats
}

const probeErrors: SceneProbeError[] = []

export function recordSceneError(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error)
  probeErrors.push({ at: Date.now(), message })
  if (probeErrors.length > 64) probeErrors.shift()
}

type SceneReadyListener = (ready: boolean) => void

const sceneReadyListeners = new Set<SceneReadyListener>()
let sceneReadyState = false

export function isSceneReady(): boolean {
  if (typeof window !== 'undefined' && typeof window.__SCENE_READY__ === 'boolean') return window.__SCENE_READY__
  return sceneReadyState
}

export function subscribeSceneReady(listener: SceneReadyListener): () => void {
  sceneReadyListeners.add(listener)
  return () => {
    sceneReadyListeners.delete(listener)
  }
}

export function markSceneReady(ready = true): void {
  sceneReadyState = ready
  if (typeof window !== 'undefined') {
    window.__SCENE_READY__ = ready
    window.__sceneReady = ready
  }
  for (const listener of Array.from(sceneReadyListeners)) listener(ready)
}

function defaultSource(stopIndex: number): ProbeSource {
  const stop = STOPS[Math.max(0, Math.min(STOPS.length - 1, stopIndex))]
  return {
    stopIndex,
    cameraPos: [...(stop.camPos ?? [142, 4.3, 212])] as [number, number, number],
    cameraLook: [...(stop.lookAt ?? [146, 5.2, 162])] as [number, number, number],
    smoothStop: stopIndex,
    boatVisible: stop.type === 'landing' || stop.type === 'gangplank' || stop.type === 'aboard' || stop.type === 'overview' || stop.type === 'riverstart' || stop.type === 'sail' || stop.type === 'arrival' || stop.type === 'zoomfit' || stop.type === 'dock' || stop.type === 'disembark' || stop.type === 'ending' || stop.type === 'finale',
    title: { visible: false, landmarkIndex: -1, opacity: 0, scale: 1, distanceAhead: 0 },
    lightboxOpen: false,
    sceneState: 'ok',
  }
}

function readDomState() {
  if (typeof document === 'undefined') {
    return { cardVisible: false, cardLeaving: false, stackVisible: false, stackLeaving: false, hudVisible: false, whisperVisible: false, lightboxOpen: false }
  }
  const band = document.getElementById('museum-band')
  const detail = document.querySelector('#museum-band .museum-detail[aria-live="polite"]')
  const plates = document.querySelector('#museum-band .museum-plates:not(.is-leaving)')
  const leavingDetail = document.querySelector('#museum-band .museum-detail.is-leaving')
  const leavingPlates = document.querySelector('#museum-band .museum-plates.is-leaving')
  const whisper = document.getElementById('sailing-whisper')
  return {
    cardVisible: detail !== null,
    cardLeaving: leavingDetail !== null,
    stackVisible: plates !== null,
    stackLeaving: leavingPlates !== null,
    hudVisible: band !== null && band.classList.contains('is-visible'),
    whisperVisible: whisper?.classList.contains('is-visible') ?? false,
    lightboxOpen: false,
  }
}

export function probeScene(index?: number): SceneProbeResult {
  if (typeof window === 'undefined') {
    throw new Error('probeScene requires a browser window')
  }
  if (typeof index === 'number' && Number.isFinite(index)) {
    const clamped = Math.max(0, Math.min(STOPS.length - 1, Math.round(index)))
    if (window.__sceneJumpToStop) {
      window.__sceneJumpToStop(clamped)
    } else {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      window.scrollTo({ top: (clamped / (STOPS.length - 1)) * maxScroll, behavior: 'auto' })
    }
  }
  const stopIdx = typeof index === 'number' && Number.isFinite(index)
    ? Math.max(0, Math.min(STOPS.length - 1, Math.round(index)))
    : (document.getElementById('scroll-track') ? Math.round((window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight)) * (STOPS.length - 1)) : 0)
  const stop = STOPS[stopIdx]
  const source = window.__sceneProbeSource ? window.__sceneProbeSource() : defaultSource(stopIdx)
  const dom = readDomState()
  const errors = probeErrors.slice()
  if (window.__sceneProbeErrors && window.__sceneProbeErrors !== probeErrors) {
    for (const e of window.__sceneProbeErrors) errors.push(e)
  }
  const stopLm = (stop as { landmarkIndex?: number }).landmarkIndex
  const stopDetail = (stop as { detailIndex?: number }).detailIndex
  return {
    stopIndex: stopIdx,
    stopType: stop.type,
    ...(stopLm !== undefined ? { landmarkIndex: stopLm } : {}),
    ...(stopDetail !== undefined ? { detailIndex: stopDetail } : {}),
    camera: { pos: source.cameraPos, look: source.cameraLook },
    smoothStop: source.smoothStop ?? stopIdx,
    boatVisible: source.boatVisible,
    title: source.title ?? { visible: false, landmarkIndex: -1, opacity: 0, scale: 1, distanceAhead: 0 },
    dom,
    sceneState: readSceneState(),
    errors,
  }
}

export function installSceneProbe(): void {
  if (typeof window === 'undefined') return
  window.__sceneProbeErrors = probeErrors
  window.__sceneProbe = (index?: number) => probeScene(index)
  window.__sceneProbeSource = () => defaultSource(0)
  installRendererProbe()
}

export function setProbeSource(source: () => ProbeSource): void {
  if (typeof window === 'undefined') return
  window.__sceneProbeSource = source
}

export function setProbeJump(jump: (stopIndex: number) => void): void {
  if (typeof window === 'undefined') return
  window.__sceneJumpToStop = jump
}

export function installRendererProbe(): void {
  window.__sceneStats = readSceneStats
}
