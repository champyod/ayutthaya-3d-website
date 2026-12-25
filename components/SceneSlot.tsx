'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { STORY_STRINGS } from '../data/story'
import { SceneErrorBoundary } from './SceneErrorBoundary'

// SceneCanvas pulls in three.js, @react-three/fiber and the whole scene; loading it client-only on demand keeps
// all of that out of the first bundle so the UI and LoadingVeil paint before the 3D chunk arrives.
const SceneCanvas = dynamic(() => import('./SceneCanvas').then((mod) => mod.SceneCanvas), {
  ssr: false,
  loading: () => null,
})

type SceneFallbackKind = 'fallback' | 'context-lost'

function SceneFallbackPanel() {
  return (
    <div id="scene-fallback" role="status" aria-live="polite">
      <div className="scene-fallback-title">{STORY_STRINGS.sceneFallbackTitle}</div>
      <p className="scene-fallback-body">{STORY_STRINGS.sceneFallbackBody}</p>
    </div>
  )
}

export function SceneSlot() {
  const [fallbackKind, setFallbackKind] = useState<SceneFallbackKind | null>(null)

  useEffect(() => {
    const viewport = document.getElementById('viewport')
    const canvas = viewport?.querySelector('canvas')
    if (!viewport || !canvas) return
    const onLost = (event: Event) => {
      event.preventDefault()
      viewport.dataset.sceneFallback = 'context-lost'
      viewport.classList.add('is-scene-fallback')
      setFallbackKind('context-lost')
    }
    canvas.addEventListener('webglcontextlost', onLost)
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost)
    }
  }, [fallbackKind])

  useEffect(() => {
    const viewport = document.getElementById('viewport')
    if (!viewport) return
    if (fallbackKind === null) {
      delete viewport.dataset.sceneFallback
      viewport.classList.remove('is-scene-fallback')
      return
    }
    viewport.dataset.sceneFallback = fallbackKind
    viewport.classList.add('is-scene-fallback')
  }, [fallbackKind])

  return (
    <div id="viewport" aria-hidden="true" className={fallbackKind !== null ? 'is-scene-fallback' : undefined} data-scene-fallback={fallbackKind ?? undefined}>
      <SceneErrorBoundary fallback={<SceneFallbackPanel />} onError={() => setFallbackKind('fallback')}>
        {fallbackKind === null ? <SceneCanvas /> : null}
      </SceneErrorBoundary>
      {fallbackKind === null ? null : <SceneFallbackPanel />}
    </div>
  )
}
