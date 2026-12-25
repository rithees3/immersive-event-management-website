import { CatmullRomCurve3, MathUtils, Matrix4, Quaternion, Vector3 } from 'three'

/** Blender (z up) to Three.js (y up). */
export const toWorld = ([x, y, z]) => new Vector3(x, z, -y)

const UP = new Vector3(0, 1, 0)
const facing = (from, to) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, to, UP))

/** Lens in millimetres on a 36 mm frame, as in Blender, kept usable on tall phone screens. */
export function applyLens(camera, lens, shift) {
  const wide = 18 / lens
  const half = Math.min(wide / Math.max(camera.aspect, 0.95), 0.8)
  camera.fov = MathUtils.radToDeg(Math.atan(half)) * 2
  camera.updateProjectionMatrix()
  // Looking up without tilting keeps the Mahal walls upright.
  camera.projectionMatrix.elements[9] += 2 * shift * Math.min(camera.aspect, 16 / 9)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}

/** The walk from the gate to Our Services. Times are the frames of the Blender journey. */
export function createJourney(keys) {
  const points = keys.map(([time, at, aim, lens, shift]) => {
    const position = toWorld(at)
    return { time, position, turn: facing(position, toWorld(aim)), lens, shift }
  })
  const last = points.at(-1).time
  // Speed at each key, limited so the camera never swings past a position.
  const slope = points.map((p, i) => {
    if (i === 0 || i === points.length - 1) return 0
    const before = (points[i - 1].position.z - p.position.z) / (p.time - points[i - 1].time)
    const after = (p.position.z - points[i + 1].position.z) / (points[i + 1].time - p.time)
    return (2 * before * after) / (before + after || 1)
  })
  return (progress) => {
    const time = MathUtils.clamp(progress, 0, 1) * last
    const i = Math.max(1, points.findIndex((p) => p.time >= time))
    const a = points[i - 1]
    const b = points[i]
    const span = b.time - a.time
    const t = (time - a.time) / span
    const t2 = t * t
    const t3 = t2 * t
    const position = a.position.clone().lerp(b.position, t)
    position.z =
      (2 * t3 - 3 * t2 + 1) * a.position.z -
      (t3 - 2 * t2 + t) * span * slope[i - 1] +
      (3 * t2 - 2 * t3) * b.position.z -
      (t3 - t2) * span * slope[i]
    const smooth = t2 * (3 - 2 * t)
    return {
      time,
      position,
      turn: a.turn.clone().slerp(b.turn, smooth),
      lens: MathUtils.lerp(a.lens, b.lens, smooth),
      shift: MathUtils.lerp(a.shift, b.shift, smooth),
    }
  }
}

/** The walk from wherever the visitor stands, along the side path and into a hall. */
export function createWalkIn(hall, start) {
  const path = hall.path.map(toWorld)
  // Leave the central path level with the side path, or cut across if already further on.
  const lead = start.position.z > path[0].z + 4 ? [new Vector3(start.position.x * 0.5 + Math.sign(path[0].x) * 0.9, 1.85, path[0].z + 3.4)] : []
  const curve = new CatmullRomCurve3([start.position.clone(), ...lead, ...path], false, 'centripetal')
  const front = toWorld(hall.front)
  const aim = toWorld(hall.aim)
  const door = toWorld(hall.door)
  const length = curve.getLength()
  return {
    length,
    at(t) {
      const position = curve.getPointAt(MathUtils.clamp(t, 0, 1))
      const gone = t * length
      const left = length - gone
      const target = front.clone().lerp(aim, MathUtils.smoothstep(-left, -17, -6))
      const turn = start.turn.clone().slerp(facing(position, target), MathUtils.smoothstep(gone, 0, Math.min(14, length * 0.4)))
      const flatDistance = Math.hypot(position.x - door.x, position.z - door.z)
      const passed = left < 4
      return {
        position,
        turn,
        lens: MathUtils.lerp(start.lens, hall.views.centre[2], MathUtils.smoothstep(t, 0.3, 1)),
        shift: MathUtils.lerp(start.shift, 0, MathUtils.smoothstep(-left, -14, -4)),
        doors: passed ? 1 : MathUtils.smoothstep(-flatDistance, -11.5, -3.4),
        inside: MathUtils.smoothstep(-left, -5, -2),
      }
    },
  }
}

export function createView([from, to, lens]) {
  const position = toWorld(from)
  return { position, turn: facing(position, toWorld(to)), lens, shift: 0 }
}

export const blendPose = (a, b, t) => ({
  position: a.position.clone().lerp(b.position, t),
  turn: a.turn.clone().slerp(b.turn, t),
  lens: MathUtils.lerp(a.lens, b.lens, t),
  shift: MathUtils.lerp(a.shift, b.shift, t),
})
