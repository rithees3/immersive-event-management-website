/* oxlint-disable react/immutability -- the camera and scene change every frame, outside React state */
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import { MathUtils, Raycaster, Vector2, Vector3 } from 'three'
import { site } from '../content/site.js'
import { createGarden } from './garden/createGarden.js'
import { createPace, pace } from './garden/pace.js'
import { installStills, STILL } from './garden/stillPictures.js'
import { createGrounds, floorAt } from './walk/grounds.js'
import { PLACES, START } from './walk/places.js'
import { createWalker } from './walk/walker.js'

const WALK_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'])
/** Milliseconds a finger rests before the visitor walks ahead. */
const HOLD = 350
const raycaster = new Raycaster()
const size = new Vector2()
const point = new Vector3()

/** Sees about 62 degrees upwards on a wide screen, and enough of the garden on a tall one. */
const lensFor = (aspect) => (aspect > 1 ? 60 : MathUtils.clamp(2 * MathUtils.radToDeg(Math.atan(Math.tan(MathUtils.degToRad(27)) / aspect)), 60, 76))

/**
 * Draws the garden and moves the visitor through it. `control` is a plain object shared with the
 * page: the page calls its walker, and the scene reports the visitor's place back.
 */
export function GardenScene({ control, held, onProgress, onReady, onError, onScreen, onTourEnd }) {
  const { gl, camera, setDpr, advance } = useThree()
  const [garden, setGarden] = useState(null)
  const gate = useRef({ open: 0, wanted: 0 })
  const callbacks = useRef({})
  useEffect(() => {
    callbacks.current = { onProgress, onReady, onError, onScreen, onTourEnd, held }
  })

  useEffect(() => {
    let live = true
    let built = null
    createGarden({
      onProgress: (p) => live && callbacks.current.onProgress(p),
      small: window.matchMedia('(pointer: coarse)').matches,
      logo: site.logo,
    })
      .then((result) => {
        built = result
        if (!live) return built.dispose()
        setGarden(result)
      })
      .catch((error) => live && callbacks.current.onError(error))
    return () => {
      live = false
      built?.dispose()
    }
  }, [])

  useEffect(() => {
    if (!garden) return
    const grounds = createGrounds(garden.layout.solids)
    Object.assign(control, {
      garden,
      grounds,
      walker: createWalker(grounds, START),
      openGate() {
        gate.current.wanted = 1
      },
    })
    callbacks.current.onReady()
  }, [garden, control])

  // Looking and walking with the mouse, keys and touch
  useEffect(() => {
    if (!garden) return undefined
    const el = gl.domElement
    const pointers = new Map()
    let pinch = 0
    const { walker, grounds } = control
    const free = () => !callbacks.current.held
    const at = (e) => {
      const box = el.getBoundingClientRect()
      return new Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2)
    }
    const press = (e) => {
      if (!free()) return
      const p = document.pointerLockElement === el ? new Vector2() : at(e)
      raycaster.setFromCamera(p, camera)
      const { origin, direction } = raycaster.ray
      const eye = { x: origin.x, y: -origin.z, z: origin.y }
      const hit = grounds.floorHit(eye, { x: direction.x, y: -direction.z, z: direction.y })
      const screenHit = raycaster.intersectObject(garden.screen, false)[0]
      if (screenHit && (!hit || screenHit.distance < hit.distance)) return callbacks.current.onScreen()
      if (hit && hit.distance < 45) return walker.goTo({ at: [hit.x, hit.y], free: true })
      // A press on the sky, a tree or a wall walks that way.
      const flat = Math.hypot(direction.x, direction.z)
      if (flat > 0.2) walker.goTo({ at: [eye.x + (direction.x / flat) * 9, eye.y - (direction.z / flat) * 9], free: true })
    }
    // A drag may also begin on one of the floating names. Only a press without a drag chooses it.
    const onLabel = (e) => Boolean(e.target.closest?.('.labels'))
    let dragged = false
    // A finger held still walks ahead until it lifts, and steers by moving.
    let hold = 0
    const endHold = () => {
      clearTimeout(hold)
      walker.input.ahead = false
    }
    const down = (e) => {
      if (e.button > 0 || (e.target !== el && !onLabel(e))) return
      dragged = false
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false, time: e.timeStamp, label: onLabel(e) })
      endHold()
      if (e.pointerType === 'touch' && pointers.size === 1 && !onLabel(e)) {
        hold = setTimeout(() => {
          if (!free()) return
          walker.stop()
          walker.input.ahead = true
          pointers.get(e.pointerId).moved = true
        }, HOLD)
      }
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]
        pinch = Math.hypot(a.x - b.x, a.y - b.y)
      }
    }
    const move = (e) => {
      if (document.pointerLockElement === el) {
        if (free()) walker.look(e.movementX * 0.0021, -e.movementY * 0.0021)
        return
      }
      const p = pointers.get(e.pointerId)
      if (!p) return
      const dx = e.clientX - p.x
      const dy = e.clientY - p.y
      Object.assign(p, { x: e.clientX, y: e.clientY })
      if (!p.moved && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 7) return
      if (!walker.input.ahead) clearTimeout(hold)
      p.moved = true
      dragged = true
      if (!free()) return
      if (pointers.size === 2) {
        // Two fingers apart or together: step forward or back.
        const [a, b] = [...pointers.values()]
        const now = Math.hypot(a.x - b.x, a.y - b.y)
        walker.input.wheel = MathUtils.clamp(walker.input.wheel + (now - pinch) * 0.02, -3, 3)
        pinch = now
        return
      }
      const turn = (e.pointerType === 'touch' ? 3.1 : 2.4) / el.clientHeight
      walker.look(-dx * turn, dy * turn)
    }
    const up = (e) => {
      const p = pointers.get(e.pointerId)
      pointers.delete(e.pointerId)
      endHold()
      if (p && !p.moved && !p.label && e.type === 'pointerup' && (e.pointerType === 'touch' || e.timeStamp - p.time < 500)) press(e)
    }
    const click = (e) => {
      if (dragged && onLabel(e)) e.stopPropagation()
      dragged = false
    }
    const wheel = (e) => {
      if (e.target !== el && !onLabel(e)) return
      e.preventDefault()
      if (!free()) return
      const by = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY
      walker.input.wheel = MathUtils.clamp(walker.input.wheel - by * 0.011, -3.4, 3.4)
    }
    const typing = (e) => e.ctrlKey || e.metaKey || e.altKey || !free()
    const keyDown = (e) => {
      if (!WALK_KEYS.has(e.code) || typing(e)) return
      walker.input.keys.add(e.code)
      if (e.code.startsWith('Arrow')) e.preventDefault()
    }
    const keyUp = (e) => walker.input.keys.delete(e.code)
    const letGo = () => {
      walker.input.keys.clear()
      endHold()
      pointers.clear()
    }
    // Holding a finger down must not open the browser's own menu.
    const menu = (e) => e.preventDefault()
    el.addEventListener('contextmenu', menu)
    window.addEventListener('pointerdown', down)
    window.addEventListener('click', click, true)
    window.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', letGo)
    return () => {
      letGo()
      el.removeEventListener('contextmenu', menu)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('click', click, true)
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', letGo)
    }
  }, [garden, gl, camera, control])

  // Lower the sharpness when a device cannot keep up, and raise it again when it can
  const speed = useRef(null)
  speed.current ??= createPace(gl)
  const mirrored = useRef([])

  useFrame((state, delta) => {
    if (!garden || !control.walker) return
    const { walker } = control
    const now = control.clock ?? state.clock.elapsedTime

    // Before drawing, because a change of sharpness clears the picture
    const s = speed.current
    if (!control.still) {
      pace(s, now, () => garden.detail.loadMore())
      const sharpness = s.sharpness(state.size)
      if (Math.abs(sharpness - gl.getPixelRatio()) > 0.01) setDpr(sharpness)
    }
    const { limits } = s.step
    Object.assign(garden.detail.limits, limits)

    // A long pause, such as a hidden tab, must not turn into one long step.
    if (!control.still) walker.update(Math.min(delta, 0.1))
    const g = gate.current
    if (control.gate !== undefined) g.open = control.gate
    else if (g.open !== g.wanted) {
      g.open = MathUtils.clamp(g.open + (delta / 3.6) * Math.sign(g.wanted - g.open), 0, 1)
      if (g.open > 0.72) control.grounds.openGate()
    }
    garden.setGate(g.open)
    if (control.still) garden.emblem?.settleAt(g.open)
    else garden.emblem?.update(delta, g.wanted)

    const { place, view } = walker
    camera.position.set(place.x, view.height, -place.y)
    camera.rotation.set(view.pitch, -view.yaw, 0, 'YXZ')
    camera.near = 0.08
    camera.far = 260
    camera.fov = control.lens ?? lensFor(state.size.width / state.size.height)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()

    const mirrorLevel = floorAt(place.x, place.y) > 0.7 ? 0.76 : 0
    garden.update({ time: now, eye: camera.position, mirrorLevel, limits })
    gl.getDrawingBufferSize(size)
    garden.shared.uPixel.value = size.y * camera.projectionMatrix.elements[5] * 0.5

    gl.info.autoReset = false
    gl.info.reset()
    // A reflection stays correct until the camera or something it shows moves.
    size.multiplyScalar(s.step.mirror).round()
    const seen = [...camera.matrixWorld.elements, camera.projectionMatrix.elements[5], size.x, size.y, garden.detail.changes, g.open, mirrorLevel]
    if (seen.some((value, i) => value !== mirrored.current[i])) {
      mirrored.current = seen
      garden.drawMirror(gl, garden.world, camera, mirrorLevel, size)
    }
    garden.mirrorOn(true)
    gl.render(garden.world, camera)

    // Tell the page where the visitor is, and where each place shows in the picture.
    control.onMove?.(place.x, place.y, view.yaw)
    for (const { id, mark, at } of PLACES) {
      const label = control.labels?.[id]
      if (!label) continue
      point.set(mark[0], mark[2], -mark[1]).project(camera)
      const away = Math.hypot(at[0] - place.x, at[1] - place.y)
      const shown = point.z < 1 && Math.abs(point.x) < 1.05 && Math.abs(point.y) < 1 && away > 6 && away < 62
      label.style.opacity = shown ? MathUtils.clamp((62 - away) / 4, 0, 1) * MathUtils.clamp((away - 6) / 2, 0, 1) : 0
      label.style.visibility = shown ? 'visible' : 'hidden'
      if (shown) label.style.transform = `translate(-50%, -100%) translate(${MathUtils.clamp((point.x * 0.5 + 0.5) * state.size.width, 56, state.size.width - 56).toFixed(1)}px, ${((0.5 - point.y * 0.5) * state.size.height).toFixed(1)}px)`
    }
  }, 1)

  useEffect(() => {
    if (garden && STILL) installStills({ control, garden, speed: speed.current, advance, gl })
  }, [garden, control, advance, gl])

  return null
}
