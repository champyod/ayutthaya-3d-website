"use client"

import { useSyncExternalStore } from "react"
import { getPartHover, subscribePartHover } from "../lib/partHover"

const VIEWPORT_MARGIN = 12
const TOOLTIP_SAFE_WIDTH = 292
const TOOLTIP_SAFE_HEIGHT = 56

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function PartHoverLayer() {
  const hover = useSyncExternalStore(subscribePartHover, getPartHover, getPartHover)
  const vw = typeof window === "undefined" ? 0 : window.innerWidth
  const vh = typeof window === "undefined" ? 0 : window.innerHeight
  const hasViewport = vw > 0 && vh > 0
  if (!hover.visible || !hasViewport) return null
  const maxLeft = Math.max(VIEWPORT_MARGIN, vw - TOOLTIP_SAFE_WIDTH)
  const maxTop = Math.max(VIEWPORT_MARGIN, vh - TOOLTIP_SAFE_HEIGHT)
  const left = clamp(hover.x + 14, VIEWPORT_MARGIN, maxLeft)
  const top = clamp(hover.y + 16, VIEWPORT_MARGIN, maxTop)
  return (
    <div className="part-hover-label" role="tooltip" style={{ left, top }}>
      {hover.text}
    </div>
  )
}
