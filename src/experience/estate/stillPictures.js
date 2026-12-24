import { Quaternion, Vector3 } from 'three'
import { createWalkIn } from './cameraRig.js'
import { createPictures } from './pictures.js'

/** Development only: open the page with ?still=1 to draw single pictures on request. */
export const STILL = import.meta.env.DEV && new URLSearchParams(window.location.search).has('still')

/** show(0.4) draws a point on the walk, show('look 0.17 0.9') turns the view there, show('walk 0.6') the way in, show('videos') a hall view. */
export function installStills({ control, estate, journey, media, advance, gl }) {
  let frame = 0
  const draw = () => advance((frame += 1 / 60))
  window.__estate = {
    ready: true,
    async show(what) {
      Object.assign(control, { still: true, progress: Number(what) || 0, pose: null, doors: 0, inside: 0, clock: 3.2 })
      if (Number.isNaN(Number(what))) {
        const [name, t, turn] = what.split(' ')
        if (name !== 'look') await estate.loadHall(createPictures(media))
        if (name === 'look') {
          const at = journey(Number(t))
          at.turn.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Number(turn)))
          Object.assign(control, { progress: Number(t), pose: () => at })
        } else if (name === 'walk') {
          const from = 0.36
          const at = createWalkIn(estate.layout.wedding, journey(from)).at(Number(t))
          Object.assign(control, { progress: from, pose: () => at, doors: at.doors, inside: at.inside })
        } else Object.assign(control, { progress: 0.36, pose: (views) => views[name], doors: 1, inside: 1 })
      }
      draw()
      draw()
      gl.getContext().finish()
    },
    info: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles }),
  }
}
