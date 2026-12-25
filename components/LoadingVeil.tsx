'use client'

import { useEffect, useState } from 'react'
import { STORY_STRINGS } from '../data/story'
import { isSceneReady, subscribeSceneReady } from '../lib/sceneProbe'

const SAFETY_TIMEOUT_MS = 25000
const VEIL_FADE_MS = 650

type Verdict = 'waiting' | 'ready' | 'fallback'

function readSceneFallback(): boolean {
  if (typeof document === 'undefined') return false
  const viewport = document.getElementById('viewport')
  return viewport?.classList.contains('is-scene-fallback') === true
}

function resolveVerdict(readySignal: boolean, fallback: boolean): Verdict {
  if (readySignal) return 'ready'
  return fallback ? 'fallback' : 'waiting'
}

export function LoadingVeil() {
  const [verdict, setVerdict] = useState<Verdict>('waiting')
  const [mounted, setMounted] = useState(true)

  useEffect(() => {
    let unmountTimer: ReturnType<typeof setTimeout> | undefined
    let safetyTimer: ReturnType<typeof setTimeout> | undefined
    let observer: MutationObserver | undefined
    let settled = false

    const settle = (next: Verdict) => {
      if (settled) return
      settled = true
      if (safetyTimer !== undefined) clearTimeout(safetyTimer)
      observer?.disconnect()
      setVerdict(next)
      unmountTimer = setTimeout(() => setMounted(false), VEIL_FADE_MS)
    }

    const initial = resolveVerdict(isSceneReady(), readSceneFallback())
    if (initial !== 'waiting') settle(initial)
    else safetyTimer = setTimeout(() => settle('fallback'), SAFETY_TIMEOUT_MS)

    const viewport = document.getElementById('viewport')
    if (viewport && typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(() => {
        if (readSceneFallback()) settle('fallback')
      })
      observer.observe(viewport, { attributes: true, attributeFilter: ['class', 'data-scene-fallback'] })
    }

    const unsubscribe = subscribeSceneReady((ready) => {
      settle(resolveVerdict(ready, readSceneFallback()))
    })

    return () => {
      unsubscribe()
      observer?.disconnect()
      if (safetyTimer !== undefined) clearTimeout(safetyTimer)
      if (unmountTimer !== undefined) clearTimeout(unmountTimer)
    }
  }, [])

  if (!mounted) return null

  const done = verdict !== 'waiting'

  return (
    <div
      id="loading-veil"
      role="status"
      aria-live="polite"
      aria-busy={!done}
      data-state={verdict}
      className={(done ? 'is-done ' : '') + 'is-' + verdict}
    >
      <div className="loader-ring" aria-hidden="true" />
      <div className="loader-label">
        {verdict === 'fallback' ? STORY_STRINGS.sceneFallbackTitle : STORY_STRINGS.loadingLabel}
      </div>
    </div>
  )
}
