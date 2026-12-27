import { useEffect, useRef } from 'react'

/**
 * One video element serves both the LED screen in the garden and this full-screen player,
 * so opening the player carries on from the same moment.
 */
export function VideoPlayer({ media, open, index, videos, onMove, onClose }) {
  const dialog = useRef(null)
  const item = videos[index]

  useEffect(() => {
    const el = dialog.current
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  return (
    <dialog
      ref={dialog}
      className="viewer viewer--video"
      aria-label={`Video ${index + 1} of ${videos.length}`}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <figure>
        <video ref={media} controls playsInline loop crossOrigin="anonymous" poster={item?.poster} />
        <figcaption>{item?.title ?? 'Test clip. Your video goes here'}</figcaption>
      </figure>
      <div className="viewer__bar">
        {videos.length > 1 && (
          <>
            <button type="button" onClick={() => onMove((index + videos.length - 1) % videos.length)}>
              Previous
            </button>
            <span>
              {index + 1} / {videos.length}
            </span>
            <button type="button" onClick={() => onMove((index + 1) % videos.length)}>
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
