import { Canvas } from '@react-three/fiber'
import { useCallback, useEffect, useRef, useState } from 'react'
import { SRGBColorSpace, VideoTexture } from 'three'
import { gallery, services, site } from '../content/site.js'
import { Gallery } from '../interface/Gallery.jsx'
import { GardenMap } from '../interface/GardenMap.jsx'
import { Joystick } from '../interface/Joystick.jsx'
import { PhotoViewer } from '../interface/PhotoViewer.jsx'
import { ServicesCard } from '../interface/ServicesCard.jsx'
import { VideoPlayer } from '../interface/VideoPlayer.jsx'
import { GardenScene } from './GardenScene.jsx'
import { createScreenPicture } from './garden/pictures.js'
import { STILL } from './garden/stillPictures.js'
import { FIRST_STOP, placeById, PLACES, STAGE_CENTRE } from './walk/places.js'

const TEST_CLIP = `${import.meta.env.BASE_URL}garden/test_clip.mp4`
/** Until media is supplied, the gallery shows a few empty places. */
const orEmpty = (items, count) => (items.length ? items : Array.from({ length: count }, () => null))
const photos = orEmpty(gallery.photos, 6)
const videos = orEmpty(gallery.videos, 3)
const LED = placeById('gallery').look
const touch = window.matchMedia('(pointer: coarse)').matches

export default function Experience() {
  // Shared with the 3D scene every frame, so it is deliberately not React state.
  const [control] = useState(() => ({ labels: {} }))
  const [loaded, setLoaded] = useState(0)
  const [ready, setReady] = useState(false)
  const [failure, setFailure] = useState(null)
  const [begun, setBegun] = useState(STILL)
  const [mode, setMode] = useState('free')
  /** The place being walked to or stood at. */
  const [active, setActive] = useState(null)
  const [arrived, setArrived] = useState(null)
  const [bigMap, setBigMap] = useState(false)
  const [help, setHelp] = useState(false)
  const [mouseLook, setMouseLook] = useState(false)
  /** What the LED screen shows: { kind, index }, or null for the silk waves. */
  const [shown, setShown] = useState(null)
  const [viewer, setViewer] = useState(false)
  const [player, setPlayer] = useState(false)
  const clip = useRef(null)
  const page = useRef(null)

  const startTour = useCallback(() => {
    setMode('tour')
    setActive(null)
    setArrived(null)
    control.walker.startTour(() => setMode('free'))
  }, [control])

  const go = useCallback(
    (id) => {
      const place = placeById(id)
      setMode('free')
      setBigMap(false)
      setActive(id)
      setArrived(null)
      control.walker.goTo({
        ...place,
        onEnd: (there) => {
          setActive((now) => (now === id && !there ? null : now))
          if (there) setArrived(id)
        },
      })
    },
    [control],
  )

  const begin = (tour) => {
    setBegun(true)
    setHelp(!tour)
    control.openGate()
    // The doors need a moment before anyone can walk through.
    window.setTimeout(() => {
      if (tour) startTour()
      else control.walker.goTo(FIRST_STOP)
    }, 2700)
  }

  // Walking by hand ends the tour and closes what belongs to a place.
  useEffect(() => {
    if (!begun || !ready) return undefined
    const timer = window.setInterval(() => {
      const { walker } = control
      // The video on the LED screen gets quieter further away.
      const away = Math.hypot(walker.place.x - LED[0], walker.place.y - LED[1])
      if (clip.current && !player) clip.current.volume = Math.min(1, Math.max(0, (32 - away) / 22))
      if (mode === 'tour' && !walker.busy) setMode('free')
      if (arrived) {
        const [x, y] = placeById(arrived).at
        if (Math.hypot(walker.place.x - x, walker.place.y - y) > 2.6) {
          setArrived(null)
          setActive(null)
        }
      }
      if (help && walker.moving > 1 && !walker.busy) setHelp(false)
    }, 250)
    return () => window.clearInterval(timer)
  }, [begun, ready, control, mode, arrived, help, player])

  // ---- the LED screen
  const show = useCallback(
    (kind, index) => {
      const el = clip.current
      if (kind === 'video') {
        el.src = videos[index]?.src ?? TEST_CLIP
        el.muted = false
        el.play().catch(() => {
          // Some browsers only allow a silent start.
          el.muted = true
          return el.play().catch(() => {})
        })
        const texture = new VideoTexture(el)
        texture.colorSpace = SRGBColorSpace
        control.garden.show(texture)
      } else {
        el.pause()
        control.garden.show(createScreenPicture(photos[index], index))
      }
      setShown({ kind, index })
    },
    [control],
  )
  const clearScreen = useCallback(() => {
    clip.current?.pause()
    control.garden?.show(null)
    setShown(null)
  }, [control])

  // Mouse look keeps the pointer in the middle until Escape is pressed.
  useEffect(() => {
    const changed = () => setMouseLook(Boolean(document.pointerLockElement))
    document.addEventListener('pointerlockchange', changed)
    return () => document.removeEventListener('pointerlockchange', changed)
  }, [])
  const lockMouse = () => {
    const canvas = page.current.querySelector('canvas')
    try {
      canvas.requestPointerLock()?.catch?.(() => {})
    } catch {
      // Dragging still works where the browser does not allow this.
    }
  }

  const walking = ready && begun && !STILL
  return (
    <main ref={page} className="garden">
      <div className="garden__view">
        <Canvas flat frameloop={STILL ? 'never' : 'always'} dpr={1} gl={{ antialias: true, powerPreference: 'high-performance' }} aria-label="The wedding garden in 3D">
          <GardenScene
            control={control}
            held={!begun || viewer || player}
            onProgress={setLoaded}
            onReady={() => setReady(true)}
            onScreen={() => (arrived === 'gallery' && shown ? (shown.kind === 'photo' ? setViewer(true) : setPlayer(true)) : go('gallery'))}
            onError={(error) => {
              console.error(error)
              setFailure(error.message)
            }}
          />
        </Canvas>
      </div>

      {!ready && (
        <div className="veil" role="status">
          {failure ? (
            <p>The garden could not load. Check your connection, then reload the page.</p>
          ) : (
            <>
              <p className="name">{site.name}</p>
              <progress value={loaded} max="1" aria-label="Loading the garden" />
            </>
          )}
        </div>
      )}

      {ready && !begun && (
        <section className="welcome">
          <h1 className="name">{site.name}</h1>
          <p>Walk through our wedding garden at sunset.</p>
          <div className="welcome__ways">
            <button type="button" className="button--main" onClick={() => begin(false)}>
              Enter the garden
            </button>
            <button type="button" onClick={() => begin(true)}>
              Take the guided tour
            </button>
          </div>
        </section>
      )}

      {/* Names that float over each place in the garden */}
      <nav className="labels" aria-label="Places in the garden" hidden={!walking || undefined}>
        {PLACES.map(({ id, title }) => (
          <button
            key={id}
            type="button"
            ref={(el) => {
              control.labels[id] = el
            }}
            onClick={() => go(id)}
          >
            {title}
          </button>
        ))}
      </nav>

      {walking && (
        <>
          <GardenMap control={control} large={bigMap} onToggle={() => setBigMap((v) => !v)} onGo={go} active={active} />

          <div className="tools">
            <div className="switch" role="group" aria-label="How to see the garden">
              <button
                type="button"
                aria-pressed={mode === 'free'}
                onClick={() => {
                  control.walker.stop()
                  setMode('free')
                }}
              >
                Walk freely
              </button>
              <button type="button" aria-pressed={mode === 'tour'} onClick={startTour}>
                Guided tour
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                control.walker.stop()
                setMode('free')
                control.walker.face(STAGE_CENTRE)
              }}
            >
              Reset view
            </button>
            <button type="button" onClick={() => go('entrance')}>
              Back to the entrance
            </button>
            {!touch && (
              <button type="button" aria-pressed={mouseLook} onClick={lockMouse}>
                Look with the mouse
              </button>
            )}
          </div>

          {touch && <Joystick control={control} />}

          {help && mode === 'free' && !arrived && !bigMap && (
            <p className="hint">
              {touch
                ? 'Drag to look around. Tap where you want to walk, or use the joystick.'
                : 'Drag to look around. Click where you want to walk, scroll to move, or use W A S D and the arrow keys.'}
            </p>
          )}
          {mouseLook && <p className="hint">Move the mouse to look. Press Escape to get the pointer back.</p>}

          {arrived === 'gallery' && (
            <Gallery
              photos={photos}
              videos={videos}
              shown={shown}
              onShow={show}
              onOpen={() => (shown.kind === 'photo' ? setViewer(true) : setPlayer(true))}
              onClear={clearScreen}
            />
          )}
          {arrived === 'services' && <ServicesCard services={services} contact={site.contact} onClose={() => setArrived(null)} />}
        </>
      )}

      {viewer && shown && (
        <PhotoViewer photos={photos} index={shown.index} onMove={(index) => show('photo', index)} onClose={() => setViewer(false)} />
      )}
      <VideoPlayer media={clip} open={player} index={shown?.kind === 'video' ? shown.index : 0} videos={videos} onMove={(index) => show('video', index)} onClose={() => setPlayer(false)} />
    </main>
  )
}
