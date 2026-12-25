'use client'

import { useEffect, useState } from 'react'
import { STORY_STRINGS } from '../data/story'
import { useStoryScroll } from '../lib/storyScroll'

const CUE_CALM_AFTER_MS = 5000

export function IntroOverlay() {
  const { stopIndex } = useStoryScroll()
  const isHidden = stopIndex !== 0
  const [calm, setCalm] = useState(false)

  useEffect(() => {
    if (isHidden || calm) return
    const timer = window.setTimeout(() => setCalm(true), CUE_CALM_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [isHidden, calm])

  return (
    <header
      id="intro-overlay"
      aria-hidden={isHidden}
      style={isHidden ? { display: 'none' } : undefined}
      className={'intro-overlay pointer-events-none fixed inset-0 z-14 flex flex-col items-center justify-end px-6 text-center ' + (
        isHidden ? 'is-hidden' : ''
      )}
    >
      <h1 className="intro-title text-[clamp(28px,4.6vw,52px)]">
        {STORY_STRINGS.introTitle}
      </h1>
      <p className="intro-sub select-text">
        {STORY_STRINGS.introSub}
      </p>
      <p className={'intro-scroll-cue' + (calm ? ' is-calm' : '')} aria-hidden="true">
        <svg className="intro-scroll-cue-chevron" viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" focusable="false">
          <path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </p>
    </header>
  )
}
