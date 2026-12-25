'use client'

import { useEffect, type MutableRefObject } from 'react'
import { LANDMARKS } from '../data/landmarks'
import { createThresholdFloatingTitle, disposeFloatingTitles, resolveTitleFonts } from '../scene/titles'
import type { FloatingTitleEntry } from '../scene/cameraRig'
import { useMemo, useState, type ReactElement } from 'react'

export type FloatingTitlesProps = {
  titlesRef?: MutableRefObject<FloatingTitleEntry[]>
}

export function FloatingTitles({ titlesRef }: FloatingTitlesProps): ReactElement {
  const [fontToken, setFontToken] = useState(0)

  useEffect(() => {
    const fontSet = typeof document !== 'undefined' ? document.fonts : undefined
    if (!fontSet || !fontSet.ready) return
    let cancelled = false
    fontSet.ready.then(() => {
      if (cancelled) return
      setFontToken((n) => n + 1)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const entries = useMemo<FloatingTitleEntry[]>(() => {
    const fonts = resolveTitleFonts()
    return LANDMARKS.map((lm, idx) => {
      const grp = createThresholdFloatingTitle(lm.name, lm.englishName, fonts)
      return { grp, landmarkIndex: idx }
    })
  }, [fontToken])

  useEffect(() => {
    if (titlesRef) titlesRef.current = entries
    return () => {
      if (titlesRef) titlesRef.current = []
      disposeFloatingTitles(entries)
    }
  }, [entries, titlesRef])

  return (
    <>
      {entries.map((entry) => (
        <primitive key={entry.landmarkIndex} object={entry.grp} />
      ))}
    </>
  )
}
