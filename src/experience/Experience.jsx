import { Canvas } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SRGBColorSpace, VideoTexture } from 'three'
import { mahals, site } from '../content/site.js'
import { PhotoViewer } from '../interface/PhotoViewer.jsx'
import { VideoPlayer } from '../interface/VideoPlayer.jsx'
import { ScrollTrigger, useGSAP } from '../lib/gsap.js'
import { EstateScene } from './estate/EstateScene.jsx'
import { parseFrame } from './estate/pictures.js'
import { STILL } from './estate/stillPictures.js'

const TEST_CLIP = `${import.meta.env.BASE_URL}estate/test_clip.mp4`
/** Development pictures can start in another hall: ?still=1&hall=reception */
const FIRST = (STILL && new URLSearchParams(window.location.search).get('hall')) || 'wedding'

const EVENT_VIEWS = [
  ['centre', 'Hall'],
  ['photosL', 'Photos 1 to 5'],
  ['photosR', 'Photos 6 to 10'],
  ['videos', 'Videos'],
  ['entrance', 'Entrance'],
]
const SERVICE_VIEWS = [
  ['centre', 'Hall'],
  ['servicesL', 'Services 1 to 4'],
  ['servicesR', 'Services 5 to 8'],
  ['desk', 'Enquiry desk'],
  ['entrance', 'Entrance'],
]
const fill = (items, length) => Array.from({ length }, (_, i) => items[i] ?? null)

export default function Experience() {
  const page = useRef(null)
  // Shared with the 3D scene every frame, so it is deliberately not React state.
  const [control] = useState(() => ({ progress: 0, open: [] }))
  const [loaded, setLoaded] = useState(0)
  const [ready, setReady] = useState(false)
  const [failure, setFailure] = useState(null)
  const [place, setPlace] = useState('path')
  const [view, setView] = useState('centre')
  const [stage, setStage] = useState('gate')
  const [id, setId] = useState(FIRST)
  /** The Mahals beside the visitor, whose doors can be opened from here. */
  const [open, setOpen] = useState([])
  const [closed, setClosed] = useState(false)
  const [photo, setPhoto] = useState(null)
  const [video, setVideo] = useState(null)
  const [player, setPlayer] = useState(false)
  const clip = useRef(null)

  const mahal = mahals.find((m) => m.id === id)
  const services = id === 'services'
  const photos = useMemo(() => fill(mahal.photos, mahal.frames.photos), [mahal])
  const videos = useMemo(() => fill(mahal.videos, mahal.frames.videos), [mahal])
  const videoView = services ? 'centre' : 'videos'

  const measure = useCallback(
    (progress) => {
      Object.assign(control, { progress })
      const halls = control.estate?.layout.halls ?? {}
      const near = mahals.filter(({ id }) => halls[id] && progress >= halls[id].enter[0] && progress < halls[id].enter[1] + (id === 'services'))
      Object.assign(control, { open: near.map((m) => m.id) })
      setOpen((before) => (before.length === near.length && before.every((m, i) => m === near[i]) ? before : near))
      setStage(progress < 0.02 ? 'gate' : 'walk')
    },
    [control],
  )

  useGSAP(
    () => {
      ScrollTrigger.create({
        trigger: page.current,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: ({ progress }) => measure(progress),
      })
    },
    { scope: page },
  )

  // The page stays where it is while a visitor is inside
  useEffect(() => {
    const keep = place !== 'path'
    document.documentElement.classList.toggle('is-held', keep)
    return () => document.documentElement.classList.remove('is-held')
  }, [place])

  const enter = useCallback((next) => {
    setId(next)
    setClosed(false)
    setView('centre')
    setPlace('opening')
  }, [])
  const stopVideo = useCallback(() => {
    clip.current?.pause()
    control.estate?.setVideo(null)
    setVideo(null)
    setPlayer(false)
  }, [control])
  const leave = useCallback(() => {
    stopVideo()
    setPhoto(null)
    setPlace('leaving')
  }, [stopVideo])

  const playVideo = useCallback((index) => {
    const el = clip.current
    el.src = videos[index]?.src ?? TEST_CLIP
    el.muted = false
    el.play().catch(() => {
      // Some browsers only allow a silent start.
      el.muted = true
      return el.play().catch(() => {})
    })
    const texture = new VideoTexture(el)
    texture.colorSpace = SRGBColorSpace
    control.estate?.setVideo(texture)
    setVideo(index)
    setView('cinema')
    if (window.matchMedia('(max-width: 700px)').matches) setPlayer(true)
  }, [control, videos])

  const pick = useCallback(
    (name) => {
      const { kind, index } = parseFrame(name)
      if (['photo', 'display', 'name'].includes(kind)) setPhoto(index)
      else if (kind === 'video' || (kind === 'screen' && videos[0] && video === null)) playVideo(index)
      else if (video !== null) setPlayer(true)
    },
    [playVideo, video, videos],
  )
  useEffect(() => {
    Object.assign(control, { pick, enter })
  }, [control, pick, enter])

  useEffect(() => {
    if (place !== 'hall' || photo !== null || player) return undefined
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (video !== null) {
        stopVideo()
        setView(videoView)
      } else leave()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [place, photo, player, video, videoView, leave, stopVideo])

  return (
    <main ref={page} className="walk">
      <div className="stage" data-place={place}>
        <Canvas
          flat
          frameloop={STILL ? 'never' : 'always'}
          dpr={1}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          aria-label="A walk through the royal estate"
        >
          <EstateScene
            control={control}
            place={place}
            inside={id}
            view={view}
            media={mahal}
            onProgress={setLoaded}
            onReady={() => {
              setReady(true)
              measure(control.progress)
            }}
            onHallError={(error) => {
              console.error(error)
              setClosed(true)
              setPlace('path')
            }}
            onPlace={setPlace}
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
            <p>The estate could not load. Reload the page to try again.</p>
          ) : (
            <>
              <p className="veil__name">{site.name}</p>
              <progress value={loaded} max="1" aria-label="Loading" />
            </>
          )}
        </div>
      )}

      {ready && !STILL && place === 'path' && (
        <>
          {stage === 'gate' && <p className="hint">Scroll to open the gate and walk in</p>}
          {closed && <p className="hint hint--above">This hall could not open. Check your connection and try again.</p>}
          {stage === 'walk' && open.length === 0 && <p className="hint hint--quiet">Keep scrolling. Drag to look around</p>}
          {open.length > 0 && (
            <nav className="doors" aria-label="Mahals beside you">
              {open.map((m) => (
                <button key={m.id} className="enter" type="button" onClick={() => enter(m.id)}>
                  Enter {m.title}
                </button>
              ))}
            </nav>
          )}
        </>
      )}
      {place === 'opening' && <p className="hint">Opening the hall</p>}

      {place === 'hall' && photo === null && !player && (
        <nav className="hall" aria-label={mahal.title}>
          {video === null ? (
            <>
              {(services ? SERVICE_VIEWS : EVENT_VIEWS).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>
                  {label}
                </button>
              ))}
              <button type="button" className="hall__leave" onClick={leave}>
                Leave the hall
              </button>
            </>
          ) : (
            <>
              <span>{videos[video]?.title ?? `Video ${video + 1} (test clip)`}</span>
              <button type="button" onClick={() => setPlayer(true)}>
                Full screen
              </button>
              <button
                type="button"
                className="hall__leave"
                onClick={() => {
                  stopVideo()
                  setView(videoView)
                }}
              >
                {services ? 'Back to the hall' : 'Back to videos'}
              </button>
            </>
          )}
        </nav>
      )}

      {/* Keyboard and screen reader route to every frame in the hall */}
      {place === 'hall' && (
        <div className="frames">
          {photos.map((item, i) => (
            <button key={`p${i}`} type="button" onClick={() => setPhoto(i)}>
              Open {services ? 'service' : 'photo'} {i + 1}
              {item ? `: ${item.title ?? item.alt}` : ''}
            </button>
          ))}
          {(services ? videos.filter(Boolean) : videos).map((item, i) => (
            <button key={`v${i}`} type="button" onClick={() => playVideo(i)}>
              Play video {i + 1}
              {item ? `: ${item.title}` : ''}
            </button>
          ))}
        </div>
      )}

      {photo !== null && <PhotoViewer kind={services ? 'display' : 'photo'} photos={photos} index={photo} onMove={setPhoto} onClose={() => setPhoto(null)} />}
      <VideoPlayer
        media={clip}
        open={player}
        index={video ?? 0}
        videos={videos}
        onMove={playVideo}
        onClose={() => {
          setPlayer(false)
          if (window.matchMedia('(max-width: 700px)').matches) {
            stopVideo()
            setView(videoView)
          }
        }}
      />
    </main>
  )
}
