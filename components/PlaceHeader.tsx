'use client'

import type { Landmark } from '../lib/types'

type Props = {
  landmark: Landmark | null
  visible: boolean
}

export function PlaceHeader({ landmark, visible }: Props) {
  const shown = visible && landmark !== null
  return (
    <header
      id="place-header"
      aria-label={landmark?.name ?? ''}
      aria-hidden={!shown}
      data-visible={shown ? 'true' : 'false'}
      className={'place-header' + (shown ? ' is-visible' : '')}
    >
      <div className="place-header-inner">
        <h2 className="place-header-name" lang="th">{landmark?.name ?? ''}</h2>
        <p className="place-header-en" lang="en">{landmark?.englishName ?? ''}</p>
      </div>
    </header>
  )
}
