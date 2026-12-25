import { Quaternion, Vector3 } from 'three'
import { createWalkIn } from './cameraRig.js'
import { createPictures } from './pictures.js'

/** Development only: open the page with ?still=1 to draw single pictures on request. */
export const STILL = import.meta.env.DEV && new URLSearchParams(window.location.search).has('still')

/** Which of the drawing steps in pace.js to use, 0 to 4. */
const STEP = new URLSearchParams(window.location.search).get('step')

/** show(0.4) draws a point on the walk, show('look 0.17 0.9') turns the view there, show('walk 0.6') the way in, show('videos') a hall view. Add &hall=reception to the address for another Mahal. */
export function installStills({ control, estate, journey, hallId, media, speed, advance, gl }) {
  let frame = 0
  const draw = () => advance((frame += 1 / 60))
  window.__estate = {
    ready: true,
    async show(what) {
      await estate.detail.loadAll()
      if (STEP !== null) speed.index = Number(STEP)
      Object.assign(control, { still: true, progress: Number(what) || 0, pose: null, doors: 0, inside: 0, clock: 3.2 })
      if (Number.isNaN(Number(what))) {
        const [name, t, turn] = what.split(' ')
        const from = estate.layout.halls[hallId].enter[0] + 0.05
        if (name !== 'look') await estate.loadHall(hallId, createPictures(media))
        if (name === 'look') {
          const at = journey(Number(t))
          at.turn.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Number(turn)))
          Object.assign(control, { progress: Number(t), pose: () => at })
        } else if (name === 'walk') {
          const at = createWalkIn(estate.layout.halls[hallId], journey(from)).at(Number(t))
          Object.assign(control, { progress: from, pose: () => at, doors: at.doors, inside: at.inside })
        } else Object.assign(control, { progress: from, pose: (views) => views[name], doors: 1, inside: 1 })
      }
      draw()
      draw()
      const c = gl.getContext()
      c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, new Uint8Array(4))
    },
    info: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles }),
  }
}
