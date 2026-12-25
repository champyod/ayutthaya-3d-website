'use client'

import { useStoryScroll } from '../lib/storyScroll'
import { STOPS } from '../data/stops'
import { DETAILS } from '../data/details'
import { LANDMARKS } from '../data/landmarks'
import { journeyContextForStop } from '../data/journeyCopy'
import { MuseumBand, type BandState } from './MuseumBand'
import { PlaceHeader } from './PlaceHeader'

function landmarkIndexOf(stop: (typeof STOPS)[number]): number | null {
  return stop.type === 'sail' || stop.type === 'arrival' || stop.type === 'zoomfit' || stop.type === 'focus' || stop.type === 'card' || stop.type === 'image'
    ? stop.landmarkIndex
    : null
}

function detailIndexOf(stop: (typeof STOPS)[number]): number | null {
  return stop.type === 'focus' || stop.type === 'card' || stop.type === 'image' ? stop.detailIndex : null
}

type LeavingInfo = { kind: 'card' | 'image'; landmark: number; detailIndex: number }

function leavingFromPrev(prev: (typeof STOPS)[number] | undefined, cur: (typeof STOPS)[number]): LeavingInfo | null {
  if (!prev || cur.type !== 'focus') return null
  if (prev.type !== 'card' && prev.type !== 'image') return null
  const prevLm = landmarkIndexOf(prev)
  const curLm = landmarkIndexOf(cur)
  if (prevLm === null || prevLm !== curLm) return null
  return { kind: prev.type, landmark: prevLm, detailIndex: detailIndexOf(prev) ?? 0 }
}

function bandStateForStop(type: (typeof STOPS)[number]['type']): BandState {
  if (type === 'zoomfit' || type === 'focus') return 'compact'
  if (type === 'card') return 'card'
  if (type === 'image') return 'image'
  return 'hidden'
}

export function StoryStage() {
  const { stopIndex } = useStoryScroll()
  const stop = STOPS[Math.max(0, Math.min(STOPS.length - 1, stopIndex))]
  const prev = STOPS[Math.max(0, stopIndex - 1)]
  const context = journeyContextForStop(stopIndex)

  const lmIdx = landmarkIndexOf(stop)
  const detailIdx = detailIndexOf(stop)
  const stageLandmark = context.isFinale ? context.landmark : lmIdx !== null ? LANDMARKS[lmIdx] ?? null : null
  const detail = lmIdx !== null && detailIdx !== null ? DETAILS[lmIdx]?.[detailIdx] ?? null : null
  const detailKey = lmIdx !== null && detailIdx !== null ? lmIdx + '-' + detailIdx : ''

  const leaving = leavingFromPrev(prev, stop)
  const leavingDetail = leaving ? DETAILS[leaving.landmark]?.[leaving.detailIndex] ?? null : null

  const state = bandStateForStop(stop.type)
  const bandDetail = state === 'hidden' && leaving ? leavingDetail : detail
  const bandState: BandState = leaving ? 'leaving' : state
  const placeVisible = (state !== 'hidden' || context.isFinale) && stageLandmark !== null

  return (
    <main id="story-stage" className="pointer-events-none fixed inset-0 z-12">
      <PlaceHeader landmark={stageLandmark} visible={placeVisible} />
      <MuseumBand
        landmark={stageLandmark}
        detail={bandDetail}
        state={bandState}
        detailKey={detailKey}
        leavingKind={leaving ? leaving.kind : null}
      />
    </main>
  )
}
