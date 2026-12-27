import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'
import { floorAt } from './grounds.js'
import { TOUR } from './places.js'

const EYE = 1.62
const WALK = 2.5
const RUN = 4.4
/** Fastest turn on a guided walk, in radians a second. */
const TURN = 1.25
const LOOK_UP = 1.35
const LOOK_DOWN = -1.05

const angleTo = (from, to) => Math.atan2(to[0] - from.x, to[1] - from.y)
const tiltTo = (from, to, eye) => Math.atan2(to[2] - eye, Math.max(0.5, Math.hypot(to[0] - from.x, to[1] - from.y)))
/** The short way round from one heading to another. */
const turnBy = (from, to) => MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI
const smooth = (rate, delta) => 1 - Math.exp(-rate * delta)

const tourPath = new CatmullRomCurve3(TOUR.map(([x, y]) => new Vector3(x, y, 0)), false, 'centripetal')
const tourLook = new CatmullRomCurve3(TOUR.map(([, , x, y, z]) => new Vector3(x, y, z)), false, 'centripetal')
const tourLength = tourPath.getLength()

/**
 * The visitor: where they stand, where they look, and how they walk there. Every change goes
 * through a speed that builds up and dies away, so the view never jumps.
 */
export function createWalker(grounds, start) {
  const place = { x: start.at[0], y: start.at[1] }
  const speed = { x: 0, y: 0 }
  const input = { keys: new Set(), stick: { x: 0, y: 0 }, wheel: 0, turn: 0 }
  const view = { yaw: angleTo(place, start.look), pitch: tiltTo(place, start.look, EYE), height: floorAt(place.x, place.y) + EYE }
  /** Where the view is heading. The real view follows it softly. */
  const aim = { yaw: view.yaw, pitch: view.pitch }
  let route = null
  let tour = null
  let settle = null
  let sway = 0
  let guide = 0
  const spot = new Vector3()
  const seen = new Vector3()

  const lookTowards = (target, rate, delta) => {
    const turn = turnBy(aim.yaw, angleTo(place, target))
    // Builds up from the last turning speed and never spins faster than a person would.
    const wanted = MathUtils.clamp(turn * rate, -TURN, TURN)
    guide += (wanted - guide) * smooth(5, delta)
    aim.yaw += guide * delta
    aim.pitch += (tiltTo(place, target, view.height) - aim.pitch) * smooth(rate, delta)
  }

  const stop = () => {
    const ended = route?.onEnd
    route = null
    tour = null
    settle = null
    ended?.(false)
  }

  /** Walks a path of corners, looking ahead and slowing down at the end. */
  const followRoute = (delta) => {
    const { points, look } = route
    let next = points[route.index]
    while (route.index < points.length - 1 && Math.hypot(next.x - place.x, next.y - place.y) < 0.55) next = points[++route.index]
    const dx = next.x - place.x
    const dy = next.y - place.y
    const d = Math.hypot(dx, dy)
    let left = d
    for (let i = route.index; i < points.length - 1; i++) left += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y)
    // Someone who cannot get closer has arrived.
    route.stuck = Math.hypot(speed.x, speed.y) < 0.15 && route.time > 1.5 ? route.stuck + delta : 0
    route.time += delta
    if (left < 0.12 || route.stuck > 0.8) {
      const { onEnd } = route
      settle = look && { look, time: 0 }
      route = null
      onEnd?.(true)
      return { x: 0, y: 0 }
    }
    const wanted = Math.min(route.pace, 0.35 + left * 1.25)
    if (look && left < 4.5) lookTowards(look, 1.7, delta)
    else if (!route.free && left > 1) lookTowards([place.x + (dx / d) * 6, place.y + (dy / d) * 6, view.height - 0.25], 1.9, delta)
    return { x: (dx / d) * wanted, y: (dy / d) * wanted }
  }

  const followTour = (delta) => {
    tour.pace += ((tour.paused ? 0 : 1.25) - tour.pace) * smooth(1.2, delta)
    tour.t = Math.min(1, tour.t + (tour.pace * delta) / tourLength)
    tourPath.getPointAt(tour.t, spot)
    // The looking point uses the same place on the route, not the same distance.
    tourLook.getPoint(tourPath.getUtoTmapping(tour.t), seen)
    lookTowards(seen.toArray(), 1.5, delta)
    const dx = spot.x - place.x
    const dy = spot.y - place.y
    if (tour.t >= 1 && Math.hypot(dx, dy) < 0.2) {
      const { onEnd } = tour
      tour = null
      onEnd?.()
    }
    const near = Math.min(3, 1.7 / Math.max(0.01, Math.hypot(dx, dy)))
    return { x: dx * near, y: dy * near }
  }

  return {
    place,
    view,
    input,
    get touring() {
      return tour !== null
    },
    get busy() {
      return route !== null || tour !== null
    },
    get moving() {
      return Math.hypot(speed.x, speed.y)
    },
    stop,
    /** Turns the view by a drag or the mouse. */
    look(yaw, pitch) {
      settle = null
      aim.yaw += yaw
      aim.pitch = MathUtils.clamp(aim.pitch + pitch, LOOK_DOWN, LOOK_UP)
    },
    /** Softly faces a point without walking. */
    face(target) {
      settle = { look: target, time: 0 }
    },
    /** Walks to a place round everything in between. False when it cannot be reached. */
    goTo({ at, look = null, free = false, onEnd = null }) {
      stop()
      const points = grounds.path(place, { x: at[0], y: at[1] })
      if (!points) return false
      const length = points.reduce((sum, p, i) => sum + (i ? Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) : 0), 0)
      route = { points, look, free, onEnd, index: Math.min(1, points.length - 1), stuck: 0, time: 0, pace: MathUtils.clamp(length / 9, WALK, RUN) }
      return true
    },
    /** Joins the guided tour at its nearest point. */
    startTour(onEnd) {
      stop()
      let best = { t: 0, d: Infinity }
      for (let i = 0; i <= 200; i++) {
        tourPath.getPointAt(i / 200, spot)
        const d = Math.hypot(spot.x - place.x, spot.y - place.y) + (i / 200) * 6
        if (d < best.d) best = { t: i / 200, d }
      }
      if (best.t > 0.93) best = { t: 0 }
      tourPath.getPointAt(best.t, spot)
      const begin = () => {
        tour = { t: best.t, pace: 0, paused: false, onEnd }
      }
      if (Math.hypot(spot.x - place.x, spot.y - place.y) < 0.4) begin()
      else if (!this.goTo({ at: [spot.x, spot.y], onEnd: (arrived) => arrived && begin() })) begin()
    },
    update(delta) {
      const { keys, stick } = input
      const has = (...names) => names.some((n) => keys.has(n))
      const ahead = (has('KeyW', 'ArrowUp') ? 1 : 0) - (has('KeyS', 'ArrowDown') ? 1 : 0) + stick.y
      const aside = (has('KeyD') ? 1 : 0) - (has('KeyA') ? 1 : 0) + stick.x
      const turn = (has('ArrowRight', 'KeyE') ? 1 : 0) - (has('ArrowLeft', 'KeyQ') ? 1 : 0)
      const byHand = ahead !== 0 || aside !== 0 || Math.abs(input.wheel) > 0.05
      if (byHand && (route || tour)) stop()
      if (turn || byHand) settle = null

      let wanted = { x: 0, y: 0 }
      let grip = 5.5
      if (route) wanted = followRoute(delta)
      else if (tour) {
        wanted = followTour(delta)
        grip = 9
      } else {
        const strength = Math.min(1, Math.hypot(ahead, aside))
        const fast = has('ShiftLeft', 'ShiftRight') ? RUN : WALK
        const n = Math.hypot(ahead, aside) || 1
        const f = (ahead / n) * strength * fast + input.wheel
        const s = (aside / n) * strength * fast
        wanted = { x: Math.sin(view.yaw) * f + Math.cos(view.yaw) * s, y: Math.cos(view.yaw) * f - Math.sin(view.yaw) * s }
      }
      input.wheel *= Math.exp(-delta * 2.6)
      if (Math.abs(input.wheel) < 0.02) input.wheel = 0
      input.turn += (turn * 1.5 - input.turn) * smooth(7, delta)
      aim.yaw += input.turn * delta

      if (!settle && !route && !tour) guide = 0
      if (settle) {
        lookTowards(settle.look, 2.2, delta)
        settle.time += delta
        if (settle.time > 4.5) settle = null
      }

      speed.x += (wanted.x - speed.x) * smooth(grip, delta)
      speed.y += (wanted.y - speed.y) * smooth(grip, delta)
      // Small steps, so nobody passes through a thin railing in one slow frame.
      const parts = Math.max(1, Math.ceil((Math.hypot(speed.x, speed.y) * delta) / 0.08))
      const before = { x: place.x, y: place.y }
      for (let i = 0; i < parts; i++) Object.assign(place, grounds.move(place, (speed.x * delta) / parts, (speed.y * delta) / parts))
      if (delta > 0) {
        const real = { x: (place.x - before.x) / delta, y: (place.y - before.y) / delta }
        // Walking against a wall loses its speed, so letting go does not slide on.
        if (Math.hypot(real.x, real.y) < Math.hypot(speed.x, speed.y) * 0.98) Object.assign(speed, real)
      }

      view.yaw += (aim.yaw - view.yaw) * smooth(13, delta)
      view.pitch += (aim.pitch - view.pitch) * smooth(13, delta)
      const pace = Math.hypot(speed.x, speed.y)
      sway += pace * delta
      const step = Math.sin(sway * 4.4) * 0.011 * Math.min(1, pace / WALK)
      view.height += (floorAt(place.x, place.y) + EYE + step - view.height) * smooth(6, delta)
    },
    /** Development pictures: stand somewhere at once. */
    stand(at, look) {
      stop()
      Object.assign(place, { x: at[0], y: at[1] })
      Object.assign(speed, { x: 0, y: 0 })
      view.height = at[2] ?? floorAt(place.x, place.y) + EYE
      view.yaw = aim.yaw = angleTo(place, look)
      view.pitch = aim.pitch = tiltTo(place, look, view.height)
    },
  }
}
