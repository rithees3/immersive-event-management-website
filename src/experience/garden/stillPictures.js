/** Development only: open the page with ?still=1 to draw single pictures on request. */
export const STILL = import.meta.env.DEV && new URLSearchParams(window.location.search).has('still')

/** Which of the drawing steps in pace.js to use, 0 to 4. */
const STEP = new URLSearchParams(window.location.search).get('step')

/** show([x, y, height], [x, y, z], { gate, lens }) draws the garden from one place towards another. */
export function installStills({ control, garden, speed, advance, gl }) {
  let frame = 0
  window.__garden = {
    ready: true,
    control,
    async show(at, look, { gate = 1, lens } = {}) {
      await garden.detail.loadAll()
      if (STEP !== null) speed.index = Number(STEP)
      Object.assign(control, { still: true, clock: 3.2, gate, lens })
      control.walker.stand(at, look)
      advance((frame += 1 / 60))
      advance((frame += 1 / 60))
      const c = gl.getContext()
      c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, new Uint8Array(4))
    },
    info: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles }),
  }
}
