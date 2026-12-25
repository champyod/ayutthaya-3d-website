'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { STOPS } from '../data/stops'

const STOP_COUNT = STOPS.length
const LAST_STOP = STOP_COUNT - 1
const MAGNETIC_SETTLE_MS = 30
const SNAP_MIN_DISTANCE = 0.035
const SNAP_MAX_DISTANCE = 0.42
const SNAP_MAX_DURATION_MS = 320
const SNAP_DECAY_RATE = 10.5
const KEYBOARD_ANIM_MS = 300
const KEYBOARD_ARRIVE_TOLERANCE_PX = 1
const INPUT_HOLD_MS = 180
const MAX_FRAME_SECONDS = 0.05
const KEYBOARD_MIN_ANIM_MS = 120

// Opening boarding stages (stop 0 overview -> 1 landing -> 2 gangplank -> 3 aboard): a fast scroll into
// the opening lands on each boarding stop in order instead of skipping straight to aboard/riverstart.
const OPENING_STAGE_LAST = 3
const OPENING_STAGE_MS = 1200
const OPENING_STAGE_HOLD_MS = 900

// Opening sequence stops 0..3 (overview, landing, gangplank, aboard).
function isOpeningStop(stopIdx: number): boolean {
  if (stopIdx < 0 || stopIdx > OPENING_STAGE_LAST) return false
  const stop = STOPS[stopIdx]
  if (!stop) return false
  return stop.type === 'overview' || stop.type === 'landing' || stop.type === 'gangplank' || stop.type === 'aboard'
}

const NEXT_KEYS = new Set(['ArrowDown', 'ArrowRight', 'PageDown', ' '])
const PREV_KEYS = new Set(['ArrowUp', 'ArrowLeft', 'PageUp'])

export type StoryScrollState = {
  progress: number
  stopIndex: number
  jumpToStop: (stopIdx: number) => void
}

const StoryScrollContext = createContext<StoryScrollState | null>(null)

export function maxScrollTop(): number {
  return Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
}

export function readRawScrollProgress(): number {
  return Math.max(0, Math.min(1, window.scrollY / maxScrollTop()))
}

export function stopIndexForProgress(progress: number): number {
  return Math.round(progress * LAST_STOP)
}

function topForStop(stopIdx: number): number {
  return (stopIdx / LAST_STOP) * maxScrollTop()
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return target.isContentEditable || target.closest('[contenteditable="true"]') !== null
}

function stopStepForKey(e: KeyboardEvent): { stop: number } | { delta: number } | null {
  if (NEXT_KEYS.has(e.key) || e.code === 'Space') return { delta: 1 }
  if (PREV_KEYS.has(e.key)) return { delta: -1 }
  if (e.key === 'Home') return { stop: 0 }
  if (e.key === 'End') return { stop: LAST_STOP }
  return null
}

function easeOutCubic(t: number): number {
  const p = 1 - t
  return 1 - p * p * p
}

export function StoryScrollProvider({ children }: { children: React.ReactNode }) {
  const [progress, setProgress] = useState(0)
  const [stopIndex, setStopIndex] = useState(0)
  const stopIndexRef = useRef(0)

  const isAutoSnappingRef = useRef(false)
  const magneticTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const autoRafRef = useRef<number | null>(null)
  const kbTargetRef = useRef<number | null>(null)
  const kbRafRef = useRef<number | null>(null)
  const programmaticRef = useRef(false)
  const lastScrollYRef = useRef(0)
  const lastScrollTimeRef = useRef(0)
  const velocityRef = useRef(0)
  const inputActiveRef = useRef(false)
  const releaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const scrollToStopRef = useRef<(stopIdx: number, durationMs?: number) => void>(() => {})
  // Opening stage player state: current stage stop, whether a stage glide is running, and the pending
  // glide of the opening sequence. null when idle (normal scroll behaviour).
  const openingRef = useRef<{ stage: number; timer: ReturnType<typeof setTimeout> | null; playing: boolean }>({ stage: 0, timer: null, playing: false })

  const cancelAutoSnap = useCallback(() => {
    if (autoRafRef.current !== null) {
      cancelAnimationFrame(autoRafRef.current)
      autoRafRef.current = null
    }
    isAutoSnappingRef.current = false
    programmaticRef.current = false
  }, [])

  const cancelKbMotion = useCallback(() => {
    if (kbRafRef.current !== null) {
      cancelAnimationFrame(kbRafRef.current)
      kbRafRef.current = null
    }
    programmaticRef.current = false
  }, [])

  const clearMagneticTimer = useCallback(() => {
    if (magneticTimerRef.current !== null) {
      clearTimeout(magneticTimerRef.current)
      magneticTimerRef.current = null
    }
  }, [])

  const clearKbTarget = useCallback(() => {
    kbTargetRef.current = null
    cancelKbMotion()
  }, [cancelKbMotion])

  const cancelMotion = useCallback(() => {
    clearMagneticTimer()
    cancelAutoSnap()
    cancelKbMotion()
  }, [cancelAutoSnap, cancelKbMotion, clearMagneticTimer])

  const scrollToStop = useCallback(
    (stopIdx: number, durationMs = KEYBOARD_ANIM_MS) => {
      const clamped = Math.max(0, Math.min(LAST_STOP, Math.round(stopIdx)))
      const target = topForStop(clamped)
      clearMagneticTimer()
      cancelAutoSnap()
      cancelKbMotion()
      if (prefersReducedMotion() || durationMs <= 0) {
        window.scrollTo(0, target)
        return
      }
      const start = window.scrollY
      const delta = target - start
      if (Math.abs(delta) <= 0.5) return
      const startTime = performance.now()
      const duration = durationMs > KEYBOARD_ANIM_MS
        ? durationMs
        : Math.max(
          KEYBOARD_MIN_ANIM_MS,
          Math.min(KEYBOARD_ANIM_MS, KEYBOARD_ANIM_MS * Math.min(1, Math.sqrt(Math.abs(delta) / maxScrollTop()) + 0.35)),
        )
      kbTargetRef.current = clamped
      programmaticRef.current = true
      openingRef.current.stage = clamped
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / duration)
        window.scrollTo(0, start + delta * easeOutCubic(t))
        if (t >= 1) {
          window.scrollTo(0, target)
          kbRafRef.current = null
          programmaticRef.current = false
          return
        }
        kbRafRef.current = requestAnimationFrame(step)
      }
      kbRafRef.current = requestAnimationFrame(step)
    },
    [cancelAutoSnap, cancelKbMotion, clearMagneticTimer],
  )
  scrollToStopRef.current = scrollToStop

  const scrollToKeyboardTarget = useCallback(
    (stopIdx: number) => {
      const clamped = Math.max(0, Math.min(LAST_STOP, stopIdx))
      scrollToStop(clamped, KEYBOARD_ANIM_MS)
    },
    [scrollToStop],
  )

  const cancelOpeningPlayer = useCallback(() => {
    const opener = openingRef.current
    opener.playing = false
    if (opener.timer !== null) {
      clearTimeout(opener.timer)
      opener.timer = null
    }
  }, [])

  const jumpToStop = useCallback(
    (stopIdx: number) => {
      clearKbTarget()
      cancelOpeningPlayer()
      scrollToStopRef.current(stopIdx)
    },
    [clearKbTarget, cancelOpeningPlayer],
  )

  // Opening stage player: glides to each boarding stop in turn (easeOutCubic over OPENING_STAGE_MS),
  // holds it for OPENING_STAGE_HOLD_MS, then steps to the next one up to aboard.
  const playOpeningStage = useCallback(
    (stage: number, animate: boolean) => {
      const opener = openingRef.current
      if (opener.timer !== null) clearTimeout(opener.timer)
      opener.timer = null
      const clamped = Math.max(0, Math.min(OPENING_STAGE_LAST, Math.round(stage)))
      opener.stage = clamped
      scrollToStopRef.current(clamped, animate ? OPENING_STAGE_MS : 0)
      if (clamped >= OPENING_STAGE_LAST || prefersReducedMotion()) {
        opener.playing = false
        return
      }
      opener.playing = true
      opener.timer = setTimeout(() => {
        opener.timer = null
        if (!opener.playing) return
        const next = Math.min(OPENING_STAGE_LAST, opener.stage + 1)
        if (next > opener.stage) playOpeningStageRef.current(next, true)
        else opener.playing = false
      }, OPENING_STAGE_MS + OPENING_STAGE_HOLD_MS)
    },
    [],
  )
  const playOpeningStageRef = useRef(playOpeningStage)
  playOpeningStageRef.current = playOpeningStage

  // Fast scroll out of the opening: play the boarding stages in order instead of skipping them.
  const ensureOpeningStages = useCallback(
    (fromStage: number) => {
      cancelMotion()
      playOpeningStage(fromStage, true)
    },
    [cancelMotion, playOpeningStage],
  )

  const startAutoSnap = useCallback(
    (nearestStop: number) => {
      const target = topForStop(nearestStop)
      const start = window.scrollY
      const travel = target - start
      const distance = Math.abs(travel)
      if (distance <= 0.5) return
      if (prefersReducedMotion()) {
        window.scrollTo(0, target)
        return
      }
      const dir = Math.sign(travel)
      const entrySpeed = Math.abs(velocityRef.current)
      const velocity = dir * Math.min(Math.max(entrySpeed * 0.65, 220), Math.max(distance * 7, 1))
      const startTime = performance.now()
      let lastTime = startTime
      isAutoSnappingRef.current = true
      programmaticRef.current = true
      const step = (now: number) => {
        const elapsed = Math.max(0, now - startTime) / 1000
        const left = target - window.scrollY
        const decayed = velocity * Math.exp(-SNAP_DECAY_RATE * elapsed)
        const dt = Math.min(MAX_FRAME_SECONDS, Math.max(0.001, (now - lastTime) / 1000))
        const frame = decayed * dt
        if (
          Math.abs(left) <= 0.5 ||
          Math.sign(frame) !== Math.sign(left) ||
          Math.abs(frame) >= Math.abs(left) ||
          elapsed * 1000 >= SNAP_MAX_DURATION_MS
        ) {
          window.scrollTo(0, target)
          autoRafRef.current = null
          isAutoSnappingRef.current = false
          programmaticRef.current = false
          return
        }
        lastTime = now
        const nextY = window.scrollY + frame
        const overshot = (dir > 0 && nextY > target) || (dir < 0 && nextY < target)
        window.scrollTo(0, overshot ? target : nextY)
        if (overshot) {
          autoRafRef.current = null
          isAutoSnappingRef.current = false
          programmaticRef.current = false
          return
        }
        autoRafRef.current = requestAnimationFrame(step)
      }
      autoRafRef.current = requestAnimationFrame(step)
    },
    [],
  )

  useEffect(() => {
    const onScroll = () => {
      const now = performance.now()
      const y = window.scrollY
      const raw = readRawScrollProgress()
      setProgress(raw)
      const nextIndex = stopIndexForProgress(raw)
      if (nextIndex !== stopIndexRef.current) {
        stopIndexRef.current = nextIndex
        setStopIndex(nextIndex)
      }
      const opener = openingRef.current
      if (!programmaticRef.current) {
        if (opener.playing) {
          // A boarding stage is playing: hold the scroll at the current stage until it completes.
          if (nextIndex !== opener.stage) {
            window.scrollTo(0, topForStop(opener.stage))
            return
          }
        } else if (!prefersReducedMotion() && isOpeningStop(opener.stage) && nextIndex > opener.stage) {
          // Leaving the opening or scrolling forward inside it: the stage player walks the boarding
          // stops in order, landing back on this stage first (eased glide + hold each).
          if (opener.stage >= OPENING_STAGE_LAST - 1) {
            cancelMotion()
            opener.stage = opener.stage + 1
            scrollToStopRef.current(opener.stage, OPENING_STAGE_MS)
            return
          }
          ensureOpeningStages(opener.stage)
          return
        } else {
          opener.stage = nextIndex
        }
        const dt = (now - lastScrollTimeRef.current) / 1000
        if (dt > 0.002 && dt < 0.2) {
          velocityRef.current = velocityRef.current * 0.35 + ((y - lastScrollYRef.current) / dt) * 0.65
        }
      }
      lastScrollYRef.current = y
      lastScrollTimeRef.current = now
      const pending = kbTargetRef.current
      if (pending !== null && Math.abs(y - topForStop(pending)) <= KEYBOARD_ARRIVE_TOLERANCE_PX) {
        kbTargetRef.current = null
      }
      if (isAutoSnappingRef.current || kbRafRef.current !== null) return
      if (!inputActiveRef.current) return
      clearMagneticTimer()
      magneticTimerRef.current = setTimeout(() => {
        magneticTimerRef.current = null
        if (isAutoSnappingRef.current || kbRafRef.current !== null || !inputActiveRef.current) return
        const exactStop = readRawScrollProgress() * LAST_STOP
        const nearestStop = Math.round(exactStop)
        const distInStop = Math.abs(exactStop - nearestStop)
        if (distInStop > SNAP_MIN_DISTANCE && distInStop < SNAP_MAX_DISTANCE) {
          startAutoSnap(nearestStop)
        }
      }, MAGNETIC_SETTLE_MS)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      clearMagneticTimer()
      cancelAutoSnap()
      cancelKbMotion()
      openingRef.current.playing = false
      if (openingRef.current.timer !== null) {
        clearTimeout(openingRef.current.timer)
        openingRef.current.timer = null
      }
    }
  }, [cancelAutoSnap, cancelKbMotion, clearMagneticTimer, startAutoSnap, ensureOpeningStages])

  useEffect(() => {
    const settleInput = () => {
      inputActiveRef.current = false
      clearMagneticTimer()
    }
    const beginUserScroll = () => {
      inputActiveRef.current = true
      cancelMotion()
      openingRef.current.playing = false
      openingRef.current.stage = stopIndexForProgress(readRawScrollProgress())
    }
    const holdInput = () => {
      inputActiveRef.current = true
      if (releaseTimerRef.current !== null) clearTimeout(releaseTimerRef.current)
      releaseTimerRef.current = setTimeout(settleInput, INPUT_HOLD_MS)
    }
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      beginUserScroll()
      holdInput()
    }
    const onTouchStart = () => {
      beginUserScroll()
    }
    const onTouchEnd = () => {
      holdInput()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
      if (isEditableTarget(e.target)) return
      if (document.querySelector('dialog[open]') !== null) {
        const spaceOnControl =
          (e.key === ' ' || e.code === 'Space') &&
          e.target instanceof Element &&
          e.target.closest('button, a, [role="button"]') !== null
        if (stopStepForKey(e) !== null && !spaceOnControl) e.preventDefault()
        return
      }
      const step = stopStepForKey(e)
      if (step === null) return
      e.preventDefault()
      inputActiveRef.current = false
      cancelMotion()
      const opener = openingRef.current
      if (opener.playing) return
      const base = kbTargetRef.current ?? stopIndexForProgress(readRawScrollProgress())
      const next = 'stop' in step ? step.stop : base + step.delta
      if (isOpeningStop(base) && next > base && 'delta' in step && next <= LAST_STOP && opener.stage < OPENING_STAGE_LAST) {
        // Keyboard step inside the opening: walk the boarding stages in order.
        scrollToStopRef.current(Math.min(OPENING_STAGE_LAST, opener.stage + 1), OPENING_STAGE_MS)
        return
      }
      scrollToKeyboardTarget(next)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onTouchEnd, { passive: true })
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
      if (releaseTimerRef.current !== null) clearTimeout(releaseTimerRef.current)
    }
  }, [cancelMotion, clearMagneticTimer, scrollToKeyboardTarget])

  const value = useMemo<StoryScrollState>(
    () => ({ progress, stopIndex, jumpToStop }),
    [progress, stopIndex, jumpToStop],
  )

  return <StoryScrollContext.Provider value={value}>{children}</StoryScrollContext.Provider>
}

export function useStoryScroll(): StoryScrollState {
  const ctx = useContext(StoryScrollContext)
  if (!ctx) throw new Error('useStoryScroll must be used inside StoryScrollProvider')
  return ctx
}