import { BufferAttribute, ExtrudeGeometry, Group, MathUtils, Mesh, Path, PlaneGeometry, Shape, Vector2 } from 'three'
import * as shaders from './shaders.js'

/** Metres: the width of the logo and the middle of it, just in front of the closed gate. */
const WIDTH = 2.75
const PLACE = [0, -0.62, 2.42]
/** Where the wings join the figure, in the units of the outlines. */
const JOINT = { left: [-0.054, 0.176], right: [0.054, 0.176] }

const { clamp, degToRad, lerp } = MathUtils
const part = (time, from, length) => clamp((time - from) / length, 0, 1)
const settle = (t) => 1 - (1 - t) ** 3
/** Goes a little too far and comes back. */
const spring = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2

const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The client's logo in solid gold. The figure turns into view, the wings unfold, the letters rise one
 * by one, and then the wings move gently. When the gate opens the logo flies up and away.
 */
export function createLogo({ pieces }, material) {
  const group = new Group()
  group.position.set(...PLACE)
  const shown = { value: 0 }
  const gold = material(shaders.logoVertex, shaders.logoFragment, { uShown: shown }, { transparent: true })
  const shade = new Mesh(
    new PlaneGeometry(WIDTH * 1.75, WIDTH * 1.35),
    material(shaders.pictureVertex, shaders.logoShadeFragment, { uShown: shown }, { transparent: true, depthWrite: false }),
  )
  shade.rotation.x = Math.PI / 2
  shade.position.y = 0.22
  shade.renderOrder = 5
  group.add(shade)

  const points = (list, [x, y]) => list.map(([a, b]) => new Vector2((a - x) * WIDTH, (b - y) * WIDTH))
  const parts = pieces.map(({ name, shapes }, order) => {
    const xs = shapes.flatMap((s) => s.outline.map((p) => p[0]))
    const ys = shapes.flatMap((s) => s.outline.map((p) => p[1]))
    const home = JOINT[name] ?? [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
    const outlines = shapes.map(({ outline, holes }) => {
      const shape = new Shape(points(outline, home))
      shape.holes = holes.map((hole) => new Path(points(hole, home)))
      return shape
    })
    const fine = name.startsWith('line')
    const letter = name.startsWith('name')
    const bevel = fine ? 0.003 : letter ? 0.005 : 0.009
    const geometry = new ExtrudeGeometry(outlines, {
      depth: fine ? 0.02 : 0.034,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 3,
      curveSegments: 1,
    })
    geometry.rotateX(Math.PI / 2)
    const at = geometry.attributes.position
    const rest = new Float32Array(at.count * 3)
    for (let i = 0; i < at.count; i++) rest.set([at.getX(i) + home[0] * WIDTH, at.getZ(i) + home[1] * WIDTH, 0], i * 3)
    geometry.setAttribute('aHome', new BufferAttribute(rest, 3))
    const mesh = new Mesh(geometry, gold)
    mesh.renderOrder = 6
    mesh.position.set(home[0] * WIDTH, 0, home[1] * WIDTH)
    mesh.userData = { name, order, z: home[1] * WIDTH }
    group.add(mesh)
    return mesh
  })

  let clock = 0
  let leaving = 0

  const pose = () => {
    const t = calm ? 99 : clock
    const flap = calm ? 0 : Math.sin(clock * 1.25) * 7 * part(t, 2.4, 1.5) + Math.sin(leaving * 15) * 26 * part(leaving, 0, 0.3)
    for (const mesh of parts) {
      const { name, order, z } = mesh.userData
      if (name === 'left' || name === 'right') {
        const side = name === 'left' ? -1 : 1
        const open = spring(part(t, 0.7, 1.5))
        mesh.rotation.set(0, side * degToRad(lerp(62, 0, open)), side * degToRad(lerp(78, 0, open) + flap))
        mesh.scale.setScalar(Math.max(0.001, settle(part(t, 0.5, 0.7))))
      } else if (name === 'body') {
        const seen = settle(part(t, 0.1, 1.3))
        mesh.rotation.z = degToRad(lerp(-150, 0, seen))
        mesh.scale.setScalar(Math.max(0.001, seen))
      } else {
        const rise = spring(part(t, 1.2 + order * 0.055, 0.7))
        mesh.rotation.x = degToRad(lerp(85, 0, rise))
        mesh.position.z = z - (1 - rise) * 0.22
        mesh.scale.setScalar(Math.max(0.001, Math.min(1, rise)))
      }
    }
    const away = leaving * leaving
    group.position.z = PLACE[2] + (calm ? 0 : Math.sin(clock * 0.8) * 0.012) + away * 2.6
    group.position.y = PLACE[1] - leaving * 0.7
    shown.value = part(t, 0, 0.6) * (1 - part(leaving, 0.45, 0.75))
    group.visible = shown.value > 0
  }
  pose()

  return {
    group,
    /** `gate` is 0 while the gate is closed and goes to 1 as it opens. */
    update(step, gate) {
      clock += Math.min(step, 0.05)
      leaving = gate > 0 ? Math.min(1.25, leaving + Math.min(step, 0.05) * 0.85) : 0
      if (group.visible || gate === 0) pose()
    },
    /** Development pictures show the logo at rest, or gone once the gate is open. */
    settleAt(gate) {
      clock = 5
      leaving = gate > 0 ? 1.25 : 0
      pose()
    },
  }
}
