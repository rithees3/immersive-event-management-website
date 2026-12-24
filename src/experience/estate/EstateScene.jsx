/* oxlint-disable react/immutability -- the camera and scene change every frame, outside React state */
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Euler, MathUtils, Quaternion, Raycaster, Vector2, Vector3 } from 'three'
import { gsap } from '../../lib/gsap.js'
import { applyLens, blendPose, createJourney, createView, createWalkIn, toWorld } from './cameraRig.js'
import { createEstate } from './createEstate.js'
import { createPictures } from './pictures.js'
import { installStills, STILL } from './stillPictures.js'

const raycaster = new Raycaster()
const wantsCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const size = new Vector2()

/**
 * Draws the estate and moves the camera. `control` is a plain object shared with the page:
 * the page writes scroll progress and pointer movement into it, and reads the speed back.
 */
export function EstateScene({ level, control, place, view, media, onProgress, onReady, onPlace, onFrame, onError }) {
  const { gl, camera, setDpr, advance } = useThree()
  const [estate, setEstate] = useState(null)
  const rig = useRef({ progress: 0, walk: null, step: { t: 0 }, look: new Vector2(), from: null, blend: { t: 1 }, last: null })
  const callbacks = useRef({})
  useEffect(() => {
    callbacks.current = { onProgress, onReady, onPlace, onFrame, onError }
  })

  useEffect(() => {
    let live = true
    let built = null
    createEstate({ level, onProgress: (p) => live && callbacks.current.onProgress(p) })
      .then((result) => {
        built = result
        if (!live) return built.dispose()
        setEstate(result)
        callbacks.current.onReady()
      })
      .catch((error) => live && callbacks.current.onError(error))
    return () => {
      live = false
      built?.dispose()
    }
  }, [level])

  const journey = useMemo(() => estate && createJourney(estate.layout.journey), [estate])
  const views = useMemo(
    () => estate && Object.fromEntries(Object.entries(estate.layout.wedding.views).map(([k, v]) => [k, createView(v)])),
    [estate],
  )

  // Walking in and out of the Wedding Mahal
  useEffect(() => {
    if (!estate) return undefined
    const r = rig.current
    if (place === 'opening') {
      let live = true
      estate
        .loadHall(createPictures(media))
        .then(() => live && callbacks.current.onPlace('entering'))
        .catch((error) => live && callbacks.current.onError(error))
      return () => {
        live = false
      }
    }
    if (place !== 'entering' && place !== 'leaving') return undefined
    const quick = wantsCalm()
    if (place === 'entering') {
      r.walk = createWalkIn(estate.layout.wedding, journey(r.progress))
      r.step.t = 0
    } else {
      r.from = r.last
      r.blend.t = 0
      gsap.to(r.blend, { t: 1, duration: quick ? 0 : 1.6, ease: 'power2.inOut' })
    }
    const tween = gsap.to(r.step, {
      t: place === 'entering' ? 1 : 0,
      duration: quick ? 0.01 : MathUtils.clamp(r.walk.length / 5.2, 7, 14),
      ease: 'power1.inOut',
      onComplete: () => {
        if (place === 'leaving') r.walk = null
        r.look.set(0, 0)
        callbacks.current.onPlace(place === 'entering' ? 'hall' : 'path')
      },
    })
    return () => tween.kill()
  }, [estate, place, journey, media])

  // Moving between the views inside the hall
  useEffect(() => {
    const r = rig.current
    if (!estate || place !== 'hall' || !r.last) return undefined
    r.from = r.last
    r.blend.t = 0
    const tween = gsap.to(r.blend, { t: 1, duration: wantsCalm() ? 0.01 : 1.9, ease: 'power2.inOut' })
    gsap.to(r.look, { x: 0, y: 0, duration: wantsCalm() ? 0.01 : 1.2 })
    return () => tween.kill()
  }, [estate, place, view])

  // Drag to look around, click a frame or the Mahal
  useEffect(() => {
    if (!estate) return undefined
    const el = gl.domElement
    const weddingFront = toWorld(estate.layout.wedding.front)
    let down = null
    const point = (e) => {
      const box = el.getBoundingClientRect()
      return new Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2)
    }
    const frameAt = (e) => {
      raycaster.setFromCamera(point(e), camera)
      return raycaster.intersectObjects(estate.pictures, false)[0]?.object.name
    }
    const start = (e) => {
      down = { x: e.clientX, y: e.clientY, look: rig.current.look.clone(), moved: false }
    }
    const move = (e) => {
      if (!down) {
        if (e.pointerType === 'mouse' && place === 'hall') el.style.cursor = frameAt(e) ? 'pointer' : 'grab'
        return
      }
      const dx = e.clientX - down.x
      const dy = e.clientY - down.y
      if (Math.hypot(dx, dy) > 6) down.moved = true
      const range = place === 'hall' ? [Math.PI, 0.5] : [0.6, 0.16]
      const speed = 2.4 / el.clientHeight
      rig.current.look.set(
        MathUtils.clamp(down.look.x + dx * speed, -range[0], range[0]),
        place === 'hall' || e.pointerType === 'mouse' ? MathUtils.clamp(down.look.y + dy * speed, -range[1], range[1]) : 0,
      )
    }
    const end = (e) => {
      const click = down && !down.moved
      down = null
      if (!click) return
      if (place === 'hall') {
        const name = frameAt(e)
        if (name) control.pick?.(name)
      } else if (place === 'path' && control.canEnter) {
        const at = weddingFront.clone().project(camera)
        const p = point(e)
        if (at.z < 1 && Math.abs(at.x - p.x) < 0.2 && Math.abs(at.y - p.y) < 0.35) control.enter?.()
      }
    }
    const cancel = () => {
      down = null
    }
    el.addEventListener('pointerdown', start)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', cancel)
    return () => {
      el.style.cursor = ''
      el.removeEventListener('pointerdown', start)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [estate, gl, camera, place, control])

  // Lower the sharpness when a device cannot keep up, and raise it again when it can
  const speed = useRef({ frames: 0, since: 0, dpr: gl.getPixelRatio(), hold: 0 })

  useFrame((state, delta) => {
    if (!estate) return
    const r = rig.current
    const now = control.clock ?? state.clock.elapsedTime

    // Before drawing, because a change of sharpness clears the picture
    const s = speed.current
    s.frames++
    if (now - s.since > 1) {
      const rate = s.frames / (now - s.since)
      callbacks.current.onFrame({ rate })
      if (!control.still && document.visibilityState === 'visible') {
        const most = Math.min(window.devicePixelRatio, level === 'high' ? 1.75 : 1.5)
        s.hold = rate < 40 ? s.hold - 1 : rate > 57 ? s.hold + 0.34 : 0
        const next = MathUtils.clamp(s.hold <= -2 ? s.dpr * 0.85 : s.hold >= 3 ? s.dpr * 1.1 : s.dpr, Math.min(0.6, most), most)
        if (next !== s.dpr) {
          s.dpr = next
          s.hold = 0
          setDpr(next)
        }
      }
      s.frames = 0
      s.since = now
    }

    const step = control.still ? 1 : 1 - Math.exp(-delta * 4.5)
    r.progress += ((control.progress ?? 0) - r.progress) * step
    if (Math.abs(control.progress - r.progress) < 1e-5) r.progress = control.progress

    let pose = journey(r.progress)
    const walked = pose
    let doors = 0
    let inside = 0
    if (r.walk) {
      const at = r.walk.at(r.step.t)
      doors = at.doors
      inside = at.inside
      pose = place === 'hall' ? { ...views[view], doors, inside } : at
      if (place === 'hall' || (place === 'leaving' && r.blend.t < 1)) pose = r.from ? blendPose(r.from, pose, r.blend.t) : pose
    }
    if (control.pose) pose = control.pose(views, r, estate) ?? pose
    r.last = pose

    if (place === 'path') r.look.multiplyScalar(Math.exp(-delta * (Math.abs(control.progress - r.progress) > 0.002 ? 1.6 : 0)))
    camera.position.copy(pose.position)
    camera.quaternion
      .copy(pose.turn)
      .premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), r.look.x))
      .multiply(new Quaternion().setFromEuler(new Euler(r.look.y, 0, 0)))
    camera.near = inside > 0 ? 0.05 : 0.15
    camera.far = 900
    applyLens(camera, pose.lens, pose.shift)
    camera.updateMatrixWorld()

    const time = walked.time
    estate.setGate(MathUtils.clamp((time - 4) / 88, 0, 1))
    estate.setWeddingDoors(control.doors ?? doors)
    const inHall = control.inside ?? inside
    const mirrorLevel = inHall > 0.5 ? estate.layout.wedding.floor : 0
    estate.update({ time: now, eye: camera.position, inside: inHall, mirrorLevel })
    gl.getDrawingBufferSize(size)
    estate.shared.uPixel.value = size.y * camera.projectionMatrix.elements[5] * 0.5

    gl.info.autoReset = false
    gl.info.reset()
    if (level === 'high' || inHall > 0.5) {
      const share = level === 'high' ? 0.5 : 0.35
      size.multiplyScalar(share).round()
      estate.drawMirror(gl, estate.world, camera, mirrorLevel, size)
      estate.mirrorOn(true)
    } else {
      estate.mirrorOn(false)
    }
    gl.render(estate.world, camera)
  }, 1)

  useEffect(() => {
    if (!estate) return
    control.estate = estate
    if (STILL) installStills({ control, estate, journey, media, advance, gl })
  }, [estate, control, journey, media, advance, gl])

  return null
}
