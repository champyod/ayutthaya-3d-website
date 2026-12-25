export type Vec3 = [number, number, number]

export type Photo = {
  src: string
  title: string
  credit: string
  accent: string
}

export type Landmark = {
  id: string
  name: string
  englishName: string
  pos: Vec3
  titlePos: Vec3
  titleRotY: number
  sideFlip: boolean
  photos: Photo[]
}

export type StopType =
  | 'landing'
  | 'gangplank'
  | 'aboard'
  | 'overview'
  | 'riverstart'
  | 'sail'
  | 'arrival'
  | 'zoomfit'
  | 'focus'
  | 'card'
  | 'image'
  | 'dock'
  | 'disembark'
  | 'ending'
  | 'finale'

type StopBase = {
  type: StopType
  boatU: number
  boatYawOffset?: number
  camPos?: Vec3
  lookAt?: Vec3
  whisper?: string
}

export type BoardingStop = StopBase & { type: 'landing' | 'gangplank' | 'aboard'; camPos: Vec3; lookAt: Vec3 }
export type OverviewStop = StopBase & { type: 'overview'; camPos: Vec3; lookAt: Vec3 }
export type RiverStartStop = StopBase & { type: 'riverstart'; camPos: Vec3; lookAt: Vec3 }
export type DockStop = StopBase & { type: 'dock' | 'disembark' | 'ending'; camPos: Vec3; lookAt: Vec3 }
export type FinaleStop = StopBase & { type: 'finale'; camPos: Vec3; lookAt: Vec3 }

type LandmarkStopBase = StopBase & {
  type: 'sail' | 'arrival' | 'zoomfit' | 'focus' | 'card' | 'image'
  landmarkIndex: number
  detailIndex?: number
}

export type SailStop = LandmarkStopBase & { type: 'sail'; whisper?: string }
export type ArrivalStop = LandmarkStopBase & { type: 'arrival' }
export type ZoomFitStop = LandmarkStopBase & { type: 'zoomfit' }
export type FocusStop = LandmarkStopBase & { type: 'focus'; detailIndex: number }
export type CardStop = LandmarkStopBase & { type: 'card'; detailIndex: number }
export type ImageStop = LandmarkStopBase & { type: 'image'; detailIndex: number }

export type Stop =
  | BoardingStop
  | OverviewStop
  | RiverStartStop
  | SailStop
  | ArrivalStop
  | ZoomFitStop
  | FocusStop
  | CardStop
  | ImageStop
  | DockStop
  | FinaleStop

export type StoryStrings = {
  docTitle: string
  loadingLabel: string
  introTitle: string
  introSub: string
  photoStackAriaLabel: string
  photoViewerOpenAriaLabel: string
  photoViewerCloseAriaLabel: string
  sceneFallbackTitle: string
  sceneFallbackBody: string
}

export type DetailPhoto = {
  src: string
  credit: string
  title?: string
}
