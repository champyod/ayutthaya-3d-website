'use client'

import { useEffect } from 'react'
import { STOPS } from '../data/stops'
import { installSceneProbe, setProbeJump } from '../lib/sceneProbe'

export function SceneProbeBridge() {
  useEffect(() => {
    installSceneProbe()
    setProbeJump((stopIdx: number) => {
      const clamped = Math.max(0, Math.min(STOPS.length - 1, Math.round(stopIdx)))
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      window.scrollTo({ top: (clamped / (STOPS.length - 1)) * maxScroll, behavior: 'auto' })
    })
  }, [])

  return null
}
