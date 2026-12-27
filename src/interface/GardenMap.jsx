import { useEffect, useRef } from 'react'
import { PLACES } from '../experience/walk/places.js'
import { Icon } from './Icon.jsx'

// Drawn in metres. The map's y axis points down, so garden y is turned over.
const flip = (y) => -y

/** A small plan of the garden with the visitor on it. Each marked place can be pressed. */
export function GardenMap({ control, large, onToggle, onGo, active }) {
  const visitor = useRef(null)

  useEffect(() => {
    const onMove = (x, y, yaw) => {
      visitor.current?.setAttribute('transform', `translate(${x.toFixed(2)} ${flip(y).toFixed(2)}) rotate(${((yaw * 180) / Math.PI).toFixed(1)})`)
    }
    Object.assign(control, { onMove })
    return () => {
      Object.assign(control, { onMove: null })
    }
  }, [control])

  return (
    <aside className="map" data-large={large || undefined} aria-label="Garden map">
      <div className="map__plan">
        <svg viewBox="-27 -63.5 54 75" role="img" aria-label="Plan of the garden with your position">
          <rect className="map__garden" x="-26" y="-62.6" width="52" height="62.6" rx="2" />
          <path className="map__paving" d="M-14 10V0H-2.75V-15.5H-24.5V-57.8Q-24.5 -61 -21.3 -61H21.3Q24.5 -61 24.5 -57.8V-15.5H2.75V0H14V10Z" />
          <ellipse className="map__lawn" cx="0" cy="-31" rx="14" ry="13" />
          <circle className="map__stage" cx="0" cy="-50.4" r="6.6" />
          <rect className="map__roof" x="-23.8" y="-43" width="5.6" height="17.2" rx="0.4" />
          <rect className="map__roof" x="16.7" y="-45.9" width="7.3" height="21.6" rx="0.4" />
          <rect className="map__roof" x="-2.6" y="-1.6" width="5.2" height="3.2" rx="0.4" transform="translate(-14.6 -53.4) rotate(-18)" />
          <rect className="map__screen" x="-3" y="-0.4" width="6" height="0.8" transform="translate(12.6 -53) rotate(18)" />
          <path className="map__gate" d="M-28 0H-3.1M3.1 0H28" />
          <g ref={visitor}>
            <path className="map__sight" d="M0 0L-5 -9A10.3 10.3 0 0 1 5 -9Z" />
            <circle className="map__you" r={large ? 1.5 : 2.6} />
          </g>
        </svg>
        {PLACES.map(({ id, title, named, mark }) => (
          <button
            key={id}
            type="button"
            className="map__place"
            aria-pressed={active === id}
            style={{ left: `${((mark[0] + 27) / 54) * 100}%`, top: `${((flip(mark[1]) + 63.5) / 75) * 100}%` }}
            onClick={() => onGo(id)}
            aria-label={`Walk to ${title}`}
          >
            {named && <span>{title}</span>}
          </button>
        ))}
      </div>
      <button type="button" className="map__size" onClick={onToggle} aria-expanded={large} aria-label="Larger map">
        <Icon name={large ? 'smaller' : 'larger'} />
      </button>
    </aside>
  )
}
