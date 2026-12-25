'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { STORY_STRINGS } from '../data/story'
import type { DetailPhoto } from '../lib/types'

type Props = {
  photo: DetailPhoto | null
  onClose: () => void
}

export function PhotoViewer({ photo, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const onCloseRef = useRef(onClose)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const handleClose = () => onCloseRef.current()
    dialog.addEventListener('close', handleClose)
    return () => {
      dialog.removeEventListener('close', handleClose)
      if (dialog.open) dialog.close()
    }
  }, [mounted])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (photo && !dialog.open) dialog.showModal()
    if (!photo && dialog.open) dialog.close()
  }, [photo, mounted])

  if (!mounted) return null

  const hasTitle = Boolean(photo?.title)

  return createPortal(
    <dialog
      ref={dialogRef}
      className="photo-viewer"
      aria-labelledby={hasTitle ? 'photo-viewer-title' : undefined}
      aria-label={hasTitle ? undefined : STORY_STRINGS.photoStackAriaLabel}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          dialogRef.current?.close()
          onCloseRef.current()
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          dialogRef.current?.close()
          onCloseRef.current()
        }
      }}
    >
      {photo && (
        <div className="photo-viewer-inner">
          <img
            className="photo-viewer-img"
            src={photo.src}
            alt={photo.title ?? ''}
            loading="lazy"
            decoding="async"
          />
          <div className="photo-viewer-caption">
            {photo.title && (
              <p id="photo-viewer-title" className="photo-viewer-title">
                {photo.title}
              </p>
            )}
            <p className="photo-viewer-credit">{photo.credit}</p>
          </div>
          <button
            type="button"
            className="photo-viewer-close"
            aria-label={STORY_STRINGS.photoViewerCloseAriaLabel}
            onClick={() => {
              dialogRef.current?.close()
              onCloseRef.current()
            }}
          >
            {'×'}
          </button>
        </div>
      )}
    </dialog>,
    document.body,
  )
}
