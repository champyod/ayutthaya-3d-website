import { STOPS } from '../data/stops'

export function ScrollTrack() {
  return (
    <div
      id="scroll-track"
      aria-hidden="true"
      style={{ height: `${STOPS.length * 80}vh` }}
      className="relative z-[5] w-full pointer-events-none"
    />
  )
}
