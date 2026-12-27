import { useEffect, useRef } from 'react'
import { drawPlaceholder } from '../experience/garden/pictures.js'

const drawn = {}
/** The picture that marks an empty frame, drawn the first time it is opened. */
const emptyFrame = (i) => (drawn[i] ??= drawPlaceholder('photo', i).toDataURL('image/jpeg', 0.88))

/** Full-screen photo viewer: buttons, arrow keys, swipe and Escape. */
export function PhotoViewer({ photos, index, onMove, onClose }) {
  const dialog = useRef(null)
  const swipe = useRef(null)
  const item = photos[index]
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
      aria-label={`Photo ${index + 1} of ${photos.length}`}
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
        <img src={item?.src ?? emptyFrame(index)} alt={item?.alt ?? `Empty place ${index + 1}, waiting for a photo`} draggable="false" />
        <figcaption>{item ? [item.title, item.caption].filter(Boolean).join('. ') : 'Your photo goes here'}</figcaption>
      </figure>
      <div className="viewer__bar">
        {photos.length > 1 && (
          <>
            <button type="button" onClick={() => go(-1)}>
              Previous
            </button>
            <span>
              {index + 1} / {photos.length}
            </span>
            <button type="button" onClick={() => go(1)}>
              Next
            </button>
          </>
        )}
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  )
}
