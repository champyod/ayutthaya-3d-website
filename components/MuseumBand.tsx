'use client'

import type { Detail } from '../data/details'
import type { DetailPhoto, Landmark } from '../lib/types'
import { STORY_STRINGS } from '../data/story'
import { useEffect, useState } from 'react'
import { PhotoViewer } from './PhotoViewer'

export type BandState = 'hidden' | 'compact' | 'card' | 'image' | 'leaving'

type Props = {
  landmark: Landmark | null
  detail: Detail | null
  state: BandState
  detailKey: string
  leavingKind: 'card' | 'image' | null
}

const NB_PATTERN = /[๐-๙0-9][๐-๙0-9.,]*\s*(?:[–-]\s*[๐-๙0-9][๐-๙0-9.,]*|×\s*[๐-๙0-9][๐-๙0-9.,]*)/g

function noBreak(text: string, keyPrefix: string) {
  const nodes: React.ReactNode[] = []
  let last = 0
  let m: RegExpExecArray | null
  NB_PATTERN.lastIndex = 0
  while ((m = NB_PATTERN.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index))
    nodes.push(
      <span className="nb" key={keyPrefix + '-' + m.index}>
        {m[0]}
      </span>,
    )
    last = m.index + m[0].length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

function HighlightedBody({ detail }: { detail: Detail }) {
  const body = detail.body
  const phrase = detail.highlightPhrase
  const idx = phrase.length > 0 ? body.indexOf(phrase) : -1
  if (idx < 0) return <>{noBreak(body, 'nb')}</>
  return (
    <>
      {noBreak(body.slice(0, idx), 'pre')}
      <mark className="museum-highlight">{noBreak(phrase, 'hl')}</mark>
      {noBreak(body.slice(idx + phrase.length), 'post')}
    </>
  )
}

function PhotoPlates({ photos, detailKey, leaving, pending = false, onOpen }: { photos: DetailPhoto[]; detailKey: string; leaving: boolean; pending?: boolean; onOpen: (photo: DetailPhoto) => void }) {
  if (photos.length === 0) return null
  return (
    <div
      className={'museum-plates' + (leaving ? ' is-leaving' : '') + (pending ? ' is-pending' : '')}
      data-count={photos.length}
      role="group"
      aria-label={STORY_STRINGS.photoStackAriaLabel}
      aria-hidden={leaving || pending ? true : undefined}
    >
      {photos.map((photo, idx) => (
        <figure
          key={detailKey + '-' + photo.src}
          className="museum-plate"
          style={{ '--plate-delay': idx * 90 + 'ms' } as React.CSSProperties}
        >
          <button
            type="button"
            className="museum-plate-trigger"
            aria-label={
              photo.title
                ? STORY_STRINGS.photoViewerOpenAriaLabel + ': ' + photo.title
                : STORY_STRINGS.photoViewerOpenAriaLabel
            }
            onClick={() => onOpen(photo)}
            tabIndex={leaving || pending ? -1 : undefined}
          >
            <img src={photo.src} alt={photo.title ?? ''} draggable={false} loading="lazy" />
          </button>
          <figcaption>{photo.credit}</figcaption>
        </figure>
      ))}
    </div>
  )
}

function DetailBlock({ detail, leaving }: { detail: Detail; leaving: boolean }) {
  return (
    <article className={'museum-detail' + (leaving ? ' is-leaving' : '')} aria-live={leaving ? 'off' : 'polite'} aria-hidden={leaving ? true : undefined}>
      <h3 className="museum-detail-title">{detail.title}</h3>
      <p className="museum-detail-body">
        <HighlightedBody detail={detail} />
      </p>
    </article>
  )
}

export function MuseumBand({ landmark, detail, state, detailKey, leavingKind }: Props) {
  const visible = (state === 'card' || state === 'image') && landmark !== null
  const leaving = state === 'leaving'
  const showLiveDetail = state === 'card' || state === 'image'
  const showLivePhotos = state === 'image'
  const [viewerPhoto, setViewerPhoto] = useState<DetailPhoto | null>(null)
  useEffect(() => {
    if (state !== 'image' || leaving || !detail) setViewerPhoto(null)
  }, [state, leaving, detail, detailKey])

  return (
    <section
      id="museum-band"
      aria-label={landmark?.name ?? ''}
      data-state={state}
      data-leaving={leaving && leavingKind ? leavingKind : undefined}
      aria-hidden={!visible}
      className={'museum-band' + (visible ? ' is-visible' : '')}
    >
      <div className="museum-band-inner">
        <div className="museum-band-text">
          <div className="museum-detail-slot">
            {detail && showLiveDetail ? <DetailBlock detail={detail} leaving={false} /> : null}
            {leaving && leavingKind === 'card' && detail ? <DetailBlock detail={detail} leaving={true} /> : null}
          </div>
        </div>
        <div className="museum-photos-slot">
          {detail && showLiveDetail && detail.photos.length > 0 ? (
            <PhotoPlates photos={detail.photos} detailKey={detailKey} leaving={false} pending={!showLivePhotos} onOpen={(photo) => setViewerPhoto({ ...photo })} />
          ) : null}
          {leaving && leavingKind === 'image' && detail && detail.photos.length > 0 ? (
            <PhotoPlates photos={detail.photos} detailKey={'leaving-' + detailKey} leaving={true} onOpen={() => {}} />
          ) : null}
        </div>
      </div>
      <PhotoViewer photo={viewerPhoto} onClose={() => setViewerPhoto(null)} />
    </section>
  )
}
