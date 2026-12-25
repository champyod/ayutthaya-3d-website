'use client'

import { STOPS } from '../data/stops'
import { useStoryScroll } from '../lib/storyScroll'
import { journeyContextForStop, type StopCaption } from '../data/journeyCopy'

type WhisperCopy = StopCaption & { cue?: string }

function whisperCopyForStop(stopIndex: number): WhisperCopy | null {
  const context = journeyContextForStop(stopIndex)
  if (context.isOpening) return context.caption
  if (context.isFinale) return context.caption
  const stop = STOPS[Math.max(0, Math.min(STOPS.length - 1, stopIndex))]
  if (stop.type === 'sail' && stop.whisper) {
    return { th: stop.whisper, en: '' }
  }
  return null
}

export function SailingWhisper() {
  const { stopIndex } = useStoryScroll()
  const copy = whisperCopyForStop(stopIndex)

  return (
    <div
      id="sailing-whisper"
      aria-live="polite"
      className={'sailing-whisper' + (copy ? ' is-visible' : '') + (copy?.cue ? ' is-cue' : '')}
    >
      <span aria-hidden="true" className="sailing-whisper-rule" />
      <span className="sailing-whisper-text" lang="th">{copy?.th ?? ''}</span>
      {copy?.en ? <span className="sailing-whisper-en" lang="en">{copy.en}</span> : null}
      {copy?.cue ? (
        <span className="sailing-scroll-cue" lang="th">
          <span aria-hidden="true" className="sailing-scroll-cue-icon" />
          {copy.cue}
        </span>
      ) : null}
      <span aria-hidden="true" className="sailing-whisper-rule" />
    </div>
  )
}
