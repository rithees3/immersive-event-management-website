import { useMemo } from 'react'
import { drawPlaceholder } from '../experience/garden/pictures.js'

/** The strip of photos and videos under the LED screen. Choosing one shows it on the screen. */
export function Gallery({ photos, videos, shown, onShow, onOpen, onClear }) {
  const items = useMemo(
    () =>
      [...photos.map((item, index) => ({ kind: 'photo', index, item, cover: item?.src })), ...videos.map((item, index) => ({ kind: 'video', index, item, cover: item?.poster }))]
        // Places still waiting for a photo or video come last.
        .sort((a, b) => Boolean(b.item) - Boolean(a.item))
        .map((entry) => ({ ...entry, cover: entry.cover ?? drawPlaceholder(entry.kind, entry.index, 320, 180).toDataURL('image/jpeg', 0.85) })),
    [photos, videos],
  )

  return (
    <section className="gallery" aria-label="Photos and videos">
      <ul>
        {items.map(({ kind, index, item, cover }) => {
          const name = `${kind === 'video' ? 'Video' : 'Photo'} ${index + 1}`
          return (
            <li key={name}>
              <button type="button" aria-pressed={shown?.kind === kind && shown.index === index} onClick={() => onShow(kind, index)}>
                <img src={cover} alt="" loading="lazy" draggable="false" />
                <span>{item?.title ?? name}</span>
              </button>
            </li>
          )
        })}
      </ul>
      {shown && (
        <div className="gallery__bar">
          <button type="button" className="button--main" onClick={onOpen}>
            Full screen
          </button>
          <button type="button" onClick={onClear}>
            Clear the screen
          </button>
        </div>
      )}
    </section>
  )
}
