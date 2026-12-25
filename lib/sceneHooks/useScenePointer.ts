// Scene pointer handlers: hover raycast (rAF-throttled), click-to-jump part hit, drag rotate, right-drag pan,
// double-click / Escape reset. Mirrors the original SceneRoot listener wiring exactly.
import { useEffect, type MutableRefObject } from "react"
import * as THREE from "three"
import { clearPartHover, setPartHover } from "../partHover"
import {
  panViewByPixels,
  resetRigViewState,
  rotateViewControls,
  setRigPointer,
  setViewControls,
  type RigState,
  type ViewControls,
} from "../../scene/cameraRig"
import { raycastPartHit, type PartHoverIndex } from "./useSceneHover"

const CLICK_MOVE_PX = 5

export type ScenePointerContext = {
  rigRef: MutableRefObject<RigState>
  viewRef: MutableRefObject<ViewControls>
  cameraRef: MutableRefObject<THREE.PerspectiveCamera | null>
  hoverClearRef: MutableRefObject<() => void>
  reducedMotionRef: MutableRefObject<boolean>
  deterministicRef: MutableRefObject<boolean>
  hoverIndex: PartHoverIndex
  jumpToStop: (stopIndex: number) => void
}

export function useScenePointer(gl: THREE.WebGLRenderer, context: ScenePointerContext): void {
  const { rigRef, viewRef, cameraRef, hoverClearRef, hoverIndex, jumpToStop } = context

  useEffect(() => {
    const canvas = gl.domElement
    setViewControls(viewRef.current)
    const raycaster = new THREE.Raycaster()
    const drag = { button: -1, pointerId: -1, lastX: 0, lastY: 0, downX: 0, downY: 0 }
    const hover = { x: 0, y: 0, raf: 0 }
    const hideHover = () => {
      if (hover.raf !== 0) {
        cancelAnimationFrame(hover.raf)
        hover.raf = 0
      }
      canvas.style.cursor = ""
      clearPartHover()
    }
    hoverClearRef.current = hideHover
    const scheduleHoverRaycast = (clientX: number, clientY: number) => {
      hover.x = clientX
      hover.y = clientY
      if (hover.raf !== 0) return
      hover.raf = requestAnimationFrame(() => {
        hover.raf = 0
        if (drag.button !== -1) return
        const camera = cameraRef.current
        if (!camera) {
          hideHover()
          return
        }
        const hit = raycastPartHit(hoverIndex, camera, canvas, hover.x, hover.y, raycaster)
        if (hit) {
          canvas.style.cursor = "pointer"
          setPartHover({ visible: true, x: hover.x, y: hover.y, text: hit.title })
        } else {
          canvas.style.cursor = ""
          clearPartHover()
        }
      })
    }
    const resetView = () => {
      resetRigViewState(rigRef.current, viewRef.current)
      hideHover()
    }
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "touch") return
      if (event.button !== 0 && event.button !== 2) return
      drag.button = event.button
      drag.pointerId = event.pointerId
      drag.lastX = event.clientX
      drag.lastY = event.clientY
      drag.downX = event.clientX
      drag.downY = event.clientY
      hideHover()
      try { canvas.setPointerCapture(event.pointerId) } catch { /* capture is best effort */ }
      if (event.button === 2) event.preventDefault()
    }
    const onPointerMove = (event: PointerEvent) => {
      if (drag.button === -1 || event.pointerType === "touch" || event.pointerId !== drag.pointerId) return
      const dx = event.clientX - drag.lastX
      const dy = event.clientY - drag.lastY
      drag.lastX = event.clientX
      drag.lastY = event.clientY
      if (dx === 0 && dy === 0) return
      if (drag.button === 0) {
        rotateViewControls(viewRef.current, dx, dy)
        return
      }
      panViewByPixels(rigRef.current, viewRef.current, dx, dy)
    }
    const onPointerUp = (event: PointerEvent) => {
      const wasActive = event.pointerId === drag.pointerId && drag.button !== -1
      const button = drag.button
      const downX = drag.downX
      const downY = drag.downY
      if (event.pointerId === drag.pointerId) {
        drag.pointerId = -1
        drag.button = -1
      }
      try { canvas.releasePointerCapture(event.pointerId) } catch { /* capture is best effort */ }
      if (
        wasActive &&
        event.type === "pointerup" &&
        button === 0 &&
        event.button === 0 &&
        event.pointerType === "mouse"
      ) {
        const moved = Math.hypot(event.clientX - downX, event.clientY - downY)
        if (moved < CLICK_MOVE_PX) {
          const camera = cameraRef.current
          if (camera) {
            const hit = raycastPartHit(hoverIndex, camera, canvas, event.clientX, event.clientY, raycaster)
            if (hit) {
              hideHover()
              jumpToStop(hit.cardStop)
            }
          }
        }
      }
    }
    const onCanvasPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || drag.button !== -1) return
      scheduleHoverRaycast(event.clientX, event.clientY)
    }
    const onCanvasPointerLeave = () => {
      hideHover()
    }
    const onScrollOrWheel = () => {
      hideHover()
    }
    const onWindowBlur = () => {
      hideHover()
    }
    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault()
    }
    const onDoubleClick = (event: MouseEvent) => {
      event.preventDefault()
      resetView()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") resetView()
    }
    canvas.addEventListener("pointerdown", onPointerDown)
    canvas.addEventListener("pointermove", onCanvasPointerMove, { passive: true })
    canvas.addEventListener("pointerleave", onCanvasPointerLeave)
    window.addEventListener("pointermove", onPointerMove, { passive: true })
    window.addEventListener("pointerup", onPointerUp)
    window.addEventListener("pointercancel", onPointerUp)
    window.addEventListener("scroll", onScrollOrWheel, { passive: true })
    window.addEventListener("wheel", onScrollOrWheel, { passive: true })
    window.addEventListener("blur", onWindowBlur)
    canvas.addEventListener("contextmenu", onContextMenu)
    canvas.addEventListener("dblclick", onDoubleClick)
    window.addEventListener("keydown", onKeyDown)
    return () => {
      setViewControls(null)
      hideHover()
      hoverClearRef.current = () => {}
      canvas.removeEventListener("pointerdown", onPointerDown)
      canvas.removeEventListener("pointermove", onCanvasPointerMove)
      canvas.removeEventListener("pointerleave", onCanvasPointerLeave)
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("pointerup", onPointerUp)
      window.removeEventListener("pointercancel", onPointerUp)
      window.removeEventListener("scroll", onScrollOrWheel)
      window.removeEventListener("wheel", onScrollOrWheel)
      window.removeEventListener("blur", onWindowBlur)
      canvas.removeEventListener("contextmenu", onContextMenu)
      canvas.removeEventListener("dblclick", onDoubleClick)
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [gl, hoverIndex, jumpToStop, cameraRef, hoverClearRef, rigRef, viewRef])

  useEffect(() => {
    if (typeof window === "undefined") return
    const onPointerMove = (event: PointerEvent) => {
      if (!context.reducedMotionRef.current && !context.deterministicRef.current) {
        setRigPointer(rigRef.current, event.clientX, event.clientY)
      }
    }
    window.addEventListener("pointermove", onPointerMove, { passive: true })
    return () => window.removeEventListener("pointermove", onPointerMove)
  }, [context.deterministicRef, context.reducedMotionRef, rigRef])
}
