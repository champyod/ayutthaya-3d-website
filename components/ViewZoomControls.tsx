"use client"

import type { KeyboardEvent } from "react"
import { zoomActiveView } from "../scene/cameraRig"

const ZOOM_STEP = 1.25

export function ViewZoomControls() {
  const onButtonKeyDown = (event: KeyboardEvent<HTMLButtonElement>, factor: number) => {
    if (event.key === " " || event.key === "Spacebar") {
      event.preventDefault()
      event.stopPropagation()
      zoomActiveView(factor)
    }
  }

  return (
    <div className="view-zoom-controls" role="group" aria-label="ซูมมุมมองสามมิติ / 3D view zoom">
      <button
        type="button"
        className="view-zoom-button"
        aria-label="ซูมเข้า / Zoom in"
        title="ซูมเข้า / Zoom in"
        onClick={() => zoomActiveView(1 / ZOOM_STEP)}
        onKeyDown={(event) => onButtonKeyDown(event, 1 / ZOOM_STEP)}
      >
        <span aria-hidden="true">+</span>
      </button>
      <button
        type="button"
        className="view-zoom-button"
        aria-label="ซูมออก / Zoom out"
        title="ซูมออก / Zoom out"
        onClick={() => zoomActiveView(ZOOM_STEP)}
        onKeyDown={(event) => onButtonKeyDown(event, ZOOM_STEP)}
      >
        <span aria-hidden="true">−</span>
      </button>
    </div>
  )
}
