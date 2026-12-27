import { MathUtils } from 'three'

/**
 * What each step of drawing asks for. `pixels` limits the size of the picture, `limits` are the
 * distances in metres for the finest and middle models, the share of leaves and grass drawn and
 * the number of flowers with real petals. `mirror` is the reflection size.
 */
const STEPS = [
  { pixels: 0.62e6, limits: { hi: 0, lo: 9, leaves: 0.5, petals: 14, grass: 0 }, mirror: 0.25 },
  { pixels: 0.95e6, limits: { hi: 0, lo: 14, leaves: 0.65, petals: 26, grass: 0.15 }, mirror: 0.3 },
  { pixels: 1.45e6, limits: { hi: 3, lo: 20, leaves: 0.8, petals: 50, grass: 0.35 }, mirror: 0.35 },
  { pixels: 2.1e6, limits: { hi: 6, lo: 28, leaves: 1, petals: 90, grass: 0.7 }, mirror: 0.4 },
  { pixels: 3.2e6, limits: { hi: 10, lo: 40, leaves: 1, petals: 150, grass: 1 }, mirror: 0.5 },
]
const SLOW = 38
const FAST = 56

function firstStep(gl) {
  const context = gl.getContext()
  const info = context.getExtension('WEBGL_debug_renderer_info')
  const name = info ? String(context.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
  if (/swiftshader|basic render|llvmpipe/i.test(name)) return 0
  if (/intel|mali|adreno|powervr|vega \d|radeon\(tm\) graphics/i.test(name)) return 1
  return window.matchMedia('(pointer: coarse)').matches ? 1 : 3
}

export function createPace(gl) {
  return {
    index: firstStep(gl),
    ceiling: STEPS.length - 1,
    frames: 0,
    since: null,
    good: 0,
    get step() {
      return STEPS[this.index]
    },
    sharpness({ width, height }) {
      const fits = Math.sqrt(this.step.pixels / (width * height))
      return MathUtils.clamp(Math.min(fits, window.devicePixelRatio), 0.5, 1.75)
    },
  }
}

/** Counts pictures and settles on the highest step the device keeps smooth. */
export function pace(s, now, whenIdle) {
  if (document.visibilityState !== 'visible' || s.since === null || now - s.since > 3) {
    Object.assign(s, { frames: 0, since: now })
    return
  }
  s.frames++
  const time = now - s.since
  if (time < 1) return
  const rate = s.frames / time
  Object.assign(s, { frames: 0, since: now })
  // Loading a model can hold up one second, so that second is not judged.
  if (s.loaded) {
    s.loaded = false
    return
  }
  if (rate < SLOW) {
    s.good = 0
    s.slow = (s.slow ?? 0) + 1
    if (s.index > 0 && (s.slow > 1 || rate < 20)) {
      // Never climb back to a step that was too slow.
      s.ceiling = s.index - 1
      s.index -= rate < 20 && s.index > 1 ? 2 : 1
      s.slow = 0
    }
  } else {
    s.slow = 0
    s.good = rate > FAST ? s.good + 1 : 0
    if (s.good >= 4 && s.index < s.ceiling) {
      s.index++
      s.good = 0
    }
  }
  s.loaded = whenIdle()
}
