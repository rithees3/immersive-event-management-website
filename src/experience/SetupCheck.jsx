import { Environment } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing'
import sunset from '@pmndrs/assets/hdri/sunset.exr.js'
import { ToneMappingMode } from 'postprocessing'
import { Suspense, useRef, useState } from 'react'
import { MathUtils } from 'three'
import { detectQuality, QUALITY } from '../config/quality.js'
import { gsap, useGSAP } from '../lib/gsap.js'

/**
 * Temporary page that proves the toolchain works: image-based lighting, physical
 * materials, post-processing and a scroll-driven camera. It is not website design
 * and is deleted when the first approved scene replaces it.
 */
export default function SetupCheck() {
  const page = useRef(null)
  const readout = useRef(null)
  const journey = useRef({ progress: 0 })
  const [tier] = useState(detectQuality)
  const [ready, setReady] = useState(false)
  const quality = QUALITY[tier]

  useGSAP(
    () => {
      gsap.to(journey.current, {
        progress: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: page.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
        },
        onUpdate: () => {
          readout.current.textContent = `${Math.round(journey.current.progress * 100)}%`
        },
      })
    },
    { scope: page },
  )

  return (
    <main ref={page} className="check">
      <div className="check__stage">
        <Canvas
          dpr={quality.dpr}
          camera={{ position: [0, 0.4, 7], fov: 35 }}
          gl={{ antialias: !quality.effects }}
          flat={quality.effects}
        >
          <CameraRig journey={journey} />
          <Suspense fallback={null}>
            <Environment files={sunset} background backgroundBlurriness={0.35} />
            <MaterialSamples onReady={() => setReady(true)} />
          </Suspense>
          {quality.effects && (
            <EffectComposer multisampling={quality.multisampling}>
              <Bloom intensity={0.35} luminanceThreshold={1} mipmapBlur />
              <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            </EffectComposer>
          )}
        </Canvas>
      </div>
      <section className="check__panel">
        <h1>Development setup check</h1>
        <p>This is a test page, not website design. Scroll to move the camera.</p>
        <dl>
          <dt>3D scene</dt>
          <dd data-testid="scene">{ready ? 'Rendering' : 'Loading'}</dd>
          <dt>Scroll camera</dt>
          <dd ref={readout} data-testid="scroll">
            0%
          </dd>
          <dt>Quality level</dt>
          <dd data-testid="quality">{tier}</dd>
        </dl>
      </section>
    </main>
  )
}

function CameraRig({ journey }) {
  useFrame(({ camera }, delta) => {
    const angle = (journey.current.progress - 0.5) * 1.2
    camera.position.x = MathUtils.damp(camera.position.x, Math.sin(angle) * 7, 4, delta)
    camera.position.z = MathUtils.damp(camera.position.z, Math.cos(angle) * 7, 4, delta)
    camera.lookAt(0, 0, 0)
  })
  return null
}

// Calibration spheres: polished stone, matte stone and gold under the same light.
const SAMPLES = [
  { x: -2.1, color: '#efe9df', roughness: 0.18, metalness: 0, clearcoat: 0.6 },
  { x: 0, color: '#b9785a', roughness: 0.85, metalness: 0, clearcoat: 0 },
  { x: 2.1, color: '#d9a441', roughness: 0.22, metalness: 1, clearcoat: 0 },
]

function MaterialSamples({ onReady }) {
  const reported = useRef(false)
  useFrame(() => {
    if (reported.current) return
    reported.current = true
    onReady()
  })

  return SAMPLES.map(({ x, ...material }) => (
    <mesh key={x} position-x={x}>
      <sphereGeometry args={[0.85, 96, 64]} />
      <meshPhysicalMaterial {...material} />
    </mesh>
  ))
}
