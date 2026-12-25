import { STOPS } from './stops'
import { LANDMARKS } from './landmarks'
import type { Landmark } from '../lib/types'

export type BoardingStopType = 'landing' | 'gangplank' | 'aboard'
export type FinaleStopType = 'dock' | 'disembark' | 'ending' | 'finale'
export type OpeningContextType = BoardingStopType | 'overview' | 'riverstart'

export type StopCaption = {
  th: string
  en: string
}

export type BoardingCopy = StopCaption & {
  cue?: string
}

export const OPENING_COPY: Record<BoardingStopType, BoardingCopy> = {
  landing: {
    th: 'เรือจอดอยู่ริมท่าน้ำปลายทางนี้ ก้าวขึ้นไปด้วยกันก่อน',
    en: 'The boat waits at the landing. Step aboard and set out together.',
    cue: 'เลื่อนลงเพื่อเดินลงบันไดขึ้นเรือ',
  },
  gangplank: {
    th: 'ก้าวตามบันไดลงจากท่าไปยังดาดฟ้าเรือ',
    en: 'Follow the gangplank from the pier down onto the deck.',
  },
  aboard: {
    th: 'เรือค่อย ๆ ถอยออกจากท่า แล้วเริ่มออกเดินทาง',
    en: 'The boat backs away from the pier and begins the journey.',
  },
}

export const FINALE_COPY: Record<FinaleStopType, StopCaption> = {
  dock: {
    th: 'เรือเทียบจอดที่ท่าน้ำหน้าวัดไชยวัฒนาราม ยามอาทิตย์อัสดง',
    en: 'The boat moors at the Wat Chai landing in the fading light.',
  },
  disembark: {
    th: 'ก้าวลงจากเรือสู่ท่าน้ำอีกครั้ง แล้วหันกลับไปมองพระปรางค์',
    en: 'Step off the boat and look back toward the prang.',
  },
  ending: {
    th: 'ยืนบนท่าน้ำ มองพระปรางค์วัดไชยวัฒนารามท่ามกลางแสงโพล้เพล้',
    en: 'Stand on the landing as the river stills beside Wat Chai.',
  },
  finale: {
    th: 'มุมมองสุดท้ายจากเบื้องสูง เห็นทั้งวัดและสายน้ำที่พาเรามา',
    en: 'A final look from above: the temple and the river that carried us.',
  },
}

const OPENING_LABEL: StopCaption = { th: 'จุดเริ่มต้นการเดินทาง', en: 'The journey begins' }
const FINALE_LABEL: StopCaption = { th: 'บทส่งท้าย', en: 'The finale' }

export type JourneyOpening = {
  isOpening: true
  isFinale: false
  stopType: OpeningContextType
  caption: BoardingCopy | null
  label: StopCaption
  landmark: null
  cue?: string
}

export type JourneyFinale = {
  isOpening: false
  isFinale: true
  stopType: FinaleStopType
  caption: StopCaption
  label: StopCaption
  landmark: Landmark | null
}

export type JourneyNone = {
  isOpening: false
  isFinale: false
  stopType: null
  caption: null
  label: null
  landmark: null
}

export type JourneyContext = JourneyOpening | JourneyFinale | JourneyNone

const NONE: JourneyNone = { isOpening: false, isFinale: false, stopType: null, caption: null, label: null, landmark: null }

export function isBoardingType(type: string): type is BoardingStopType {
  return type === 'landing' || type === 'gangplank' || type === 'aboard'
}

export function isFinaleType(type: string): type is FinaleStopType {
  return type === 'dock' || type === 'disembark' || type === 'ending' || type === 'finale'
}

export function isOpeningContextType(type: string): type is OpeningContextType {
  return isBoardingType(type) || type === 'overview' || type === 'riverstart'
}

export function watChaiLandmark(): Landmark | null {
  for (let index = LANDMARKS.length - 1; index >= 0; index--) {
    if (LANDMARKS[index].id === 'wat-chaiwatthanaram') return LANDMARKS[index]
  }
  return LANDMARKS[LANDMARKS.length - 1] ?? null
}

export function journeyContextForStop(stopIndex: number): JourneyContext {
  const stop = STOPS[Math.max(0, Math.min(STOPS.length - 1, stopIndex))]
  if (!stop) return NONE
  if (isOpeningContextType(stop.type)) {
    const boarding = isBoardingType(stop.type) ? OPENING_COPY[stop.type] : null
    return {
      isOpening: true,
      isFinale: false,
      stopType: stop.type,
      caption: boarding,
      label: OPENING_LABEL,
      landmark: null,
      ...(boarding?.cue ? { cue: boarding.cue } : {}),
    }
  }
  if (isFinaleType(stop.type)) {
    return {
      isOpening: false,
      isFinale: true,
      stopType: stop.type,
      caption: FINALE_COPY[stop.type],
      label: FINALE_LABEL,
      landmark: watChaiLandmark(),
    }
  }
  return NONE
}
