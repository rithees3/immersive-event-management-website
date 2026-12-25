import { useEffect, useRef } from 'react'
import { drawPlaceholder } from '../experience/estate/pictures.js'

const drawn = {}
/** The picture that marks an empty frame, drawn the first time it is opened. */
const emptyFrame = (kind, i) => (drawn[kind + i] ??= drawPlaceholder(kind, i, 900, 1200).toDataURL('image/jpeg', 0.88))

/** Full-screen photo viewer: buttons, arrow keys, swipe and Escape. */
export function PhotoViewer({ kind = 'photo', photos, index, onMove, onClose }) {
  const dialog = useRef(null)
  const swipe = useRef(null)
  const item = photos[index]
  const word = kind === 'display' ? 'service' : 'photo'
  const go = (by) => onMove((index + by + photos.length) % photos.length)

  useEffect(() => {
    const el = dialog.current
    el.showModal()
    return () => el.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="viewer"
      aria-label={`${word === 'photo' ? 'Photo' : 'Service'} ${index + 1} of ${photos.length}`}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(1)
        if (e.key === 'ArrowLeft') go(-1)
      }}
      onPointerDown={(e) => {
        swipe.current = e.clientX
      }}
      onPointerUp={(e) => {
        const moved = swipe.current === null ? 0 : e.clientX - swipe.current
        swipe.current = null
        if (Math.abs(moved) > 50) go(moved < 0 ? 1 : -1)
        else if (e.target === dialog.current) onClose()
      }}
    >
      <figure key={index}>
        <img src={item?.src ?? emptyFrame(kind, index)} alt={item?.alt ?? `Empty frame ${index + 1}, waiting for a ${word}`} draggable="false" />
        <figcaption>{item ? [item.title, item.caption].filter(Boolean).join('. ') : `Empty frame. Your ${word} goes here`}</figcaption>
      </figure>
      <div className="viewer__bar">
        <button type="button" onClick={() => go(-1)}>
          Previous
        </button>
        <span>
          {index + 1} / {photos.length}
        </span>
        <button type="button" onClick={() => go(1)}>
          Next
        </button>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  )
}
