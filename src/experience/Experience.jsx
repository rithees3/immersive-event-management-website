import { Canvas } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SRGBColorSpace, VideoTexture } from 'three'
import { detectQuality, QUALITY } from '../config/quality.js'
import { events } from '../content/site.js'
import { PhotoViewer } from '../interface/PhotoViewer.jsx'
import { VideoPlayer } from '../interface/VideoPlayer.jsx'
import { ScrollTrigger, useGSAP } from '../lib/gsap.js'
import { EstateScene } from './estate/EstateScene.jsx'
import { parseFrame } from './estate/pictures.js'
import { STILL } from './estate/stillPictures.js'

const FRAMES = 10
const TEST_CLIP = `${import.meta.env.BASE_URL}estate/test_clip.mp4`
/** Part of the walk in which the Wedding Mahal can be entered. */
const ENTER_FROM = 0.2
const ENTER_TO = 0.56

const wedding = events.find((e) => e.id === 'wedding')
const media = { photos: wedding.photos, videos: wedding.videos }
const VIEWS = [
  ['centre', 'Hall'],
  ['photosL', 'Photos 1 to 5'],
  ['photosR', 'Photos 6 to 10'],
  ['videos', 'Videos'],
  ['entrance', 'Entrance'],
]

export default function Experience() {
  const page = useRef(null)
  // Shared with the 3D scene every frame, so it is deliberately not React state.
  const [control] = useState(() => ({ progress: 0, canEnter: false }))
  const [level, setLevel] = useState(() => new URLSearchParams(window.location.search).get('level') ?? detectQuality())
  const [loaded, setLoaded] = useState(0)
  const [ready, setReady] = useState(false)
  const [failure, setFailure] = useState(null)
  const [place, setPlace] = useState('path')
  const [view, setView] = useState('centre')
  const [stage, setStage] = useState('gate')
  const [photo, setPhoto] = useState(null)
  const [video, setVideo] = useState(null)
  const [player, setPlayer] = useState(false)
  const [speed, setSpeed] = useState(null)
  const [showSpeed, setShowSpeed] = useState(false)
  const clip = useRef(null)

  const photos = useMemo(() => Array.from({ length: FRAMES }, (_, i) => wedding.photos[i] ?? null), [])
  const videos = useMemo(() => Array.from({ length: FRAMES }, (_, i) => wedding.videos[i] ?? null), [])

  useGSAP(
    () => {
      ScrollTrigger.create({
        trigger: page.current,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: ({ progress }) => {
          control.progress = progress
          control.canEnter = progress > ENTER_FROM && progress < ENTER_TO
          setStage(progress < 0.02 ? 'gate' : progress > 0.97 ? 'services' : control.canEnter ? 'wedding' : 'walk')
        },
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

  const enter = useCallback(() => {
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
      if (kind === 'photo') setPhoto(index)
      else if (kind === 'video') playVideo(index)
      else if (video !== null) setPlayer(true)
    },
    [playVideo, video],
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
        setView('videos')
      } else leave()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [place, photo, player, video, leave, stopVideo])

  const changeLevel = () => {
    stopVideo()
    setPlace('path')
    setReady(false)
    setLoaded(0)
    setLevel((l) => (l === 'high' ? 'low' : 'high'))
  }

  return (
    <main ref={page} className="walk">
      <div className="stage" data-place={place}>
        <Canvas
          key={level}
          flat
          frameloop={STILL ? 'never' : 'always'}
          dpr={Math.min(window.devicePixelRatio, QUALITY[level].dpr)}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          aria-label="A walk through the royal estate"
        >
          <EstateScene
            level={level}
            control={control}
            place={place}
            view={view}
            media={media}
            onProgress={setLoaded}
            onReady={() => setReady(true)}
            onPlace={setPlace}
            onFrame={setSpeed}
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
              <p>Preparing the estate</p>
              <progress value={loaded} max="1" aria-label="Loading" />
            </>
          )}
        </div>
      )}

      {ready && !STILL && place === 'path' && (
        <>
          {stage === 'gate' && <p className="hint">Scroll to open the gate and walk in</p>}
          {stage === 'walk' && <p className="hint hint--quiet">Keep scrolling. Drag to look around</p>}
          {stage === 'wedding' && (
            <button className="enter" type="button" onClick={enter}>
              Enter {wedding.title}
            </button>
          )}
          {stage === 'services' && <p className="hint">Our Services opens in the next stage</p>}
        </>
      )}
      {place === 'opening' && <p className="hint">Opening the hall</p>}

      {place === 'hall' && photo === null && !player && (
        <nav className="hall" aria-label={wedding.title}>
          {video === null ? (
            <>
              {VIEWS.map(([id, label]) => (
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
                  setView('videos')
                }}
              >
                Back to videos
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
              Open photo {i + 1}
              {item ? `: ${item.alt}` : ''}
            </button>
          ))}
          {videos.map((item, i) => (
            <button key={`v${i}`} type="button" onClick={() => playVideo(i)}>
              Play video {i + 1}
              {item ? `: ${item.title}` : ''}
            </button>
          ))}
        </div>
      )}

      {photo !== null && <PhotoViewer photos={photos} index={photo} onMove={setPhoto} onClose={() => setPhoto(null)} />}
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
            setView('videos')
          }
        }}
      />

      {ready && !STILL && (
        <div className="speed">
          <button type="button" aria-expanded={showSpeed} onClick={() => setShowSpeed((s) => !s)}>
            {showSpeed && speed ? `${Math.round(speed.rate)} pictures a second` : 'Speed'}
          </button>
          {showSpeed && (
            <button type="button" onClick={changeLevel}>
              Quality: {QUALITY[level].label}
            </button>
          )}
        </div>
      )}
    </main>
  )
}
