import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three'

/**
 * Every solid surface in the garden. The order matches the material number stored in the models,
 * so new surfaces go at the end.
 * layer: photographed texture (see LAYERS in loadAssets.js), none when left out.
 * scale: metres covered by one photograph. colour: the surface's own average colour.
 * sat: how much of the photograph's own colour is kept. rough: smoothest and roughest value.
 * dirt: how much corners darken. along: wood grain that runs along a beam instead of upright.
 * metal, glow: as named.
 */
export const SURFACES = [
  { name: 'stone', layer: 1, scale: 1.7, colour: [0.68, 0.605, 0.5], sat: 0.6, rough: [0.45, 0.8], dirt: 0.6 },
  { name: 'carve', layer: 1, scale: 1.4, colour: [0.72, 0.645, 0.54], sat: 0.6, rough: [0.45, 0.8], dirt: 0.75 },
  { name: 'jali', layer: 1, scale: 1.4, colour: [0.72, 0.65, 0.55], sat: 0.6, rough: [0.45, 0.75], dirt: 0.5 },
  { name: 'plaster', layer: 1, scale: 2.0, colour: [0.62, 0.55, 0.45], sat: 0.6, rough: [0.55, 0.85], dirt: 0.5 },
  { name: 'paving', layer: 0, scale: 3.3, colour: [0.25, 0.217, 0.203], sat: 0.35, rough: [0.16, 0.5], dirt: 0 },
  { name: 'mfloor2', layer: 0, scale: 3.0, colour: [0.62, 0.55, 0.465], sat: 0.35, rough: [0.08, 0.3], dirt: 0 },
  { name: 'soil', layer: 5, scale: 0.9, colour: [0.045, 0.034, 0.022], rough: [0.95, 0.95] },
  { name: 'strip', colour: [1, 0.7, 0.4], rough: [0.5, 0.5], glow: [1, 0.5, 0.17], strength: 5 },
  { name: 'lamp', colour: [1, 0.75, 0.5], rough: [0.5, 0.5], glow: [1, 0.62, 0.3], strength: 14 },
  { name: 'lampglass', colour: [1, 0.75, 0.5], rough: [0.5, 0.5], glow: [1, 0.56, 0.22], strength: 3.6 },
  { name: 'candle', colour: [0.92, 0.85, 0.72], rough: [0.5, 0.5], glow: [1, 0.68, 0.36], strength: 0.9 },
  { name: 'flame', colour: [1, 0.75, 0.4], rough: [0.5, 0.5], glow: [1, 0.64, 0.28], strength: 36 },
  { name: 'warm', layer: 1, scale: 1.2, colour: [0.72, 0.5, 0.32], rough: [0.6, 0.8] },
  { name: 'gold', layer: 1, scale: 0.5, colour: [0.8, 0.54, 0.24], sat: 0, rough: [0.16, 0.42], dirt: 0.6, metal: 1 },
  { name: 'gilt', layer: 1, scale: 0.5, colour: [0.74, 0.55, 0.31], sat: 0, rough: [0.24, 0.5], dirt: 0.6, metal: 0.85 },
  { name: 'brass', layer: 1, scale: 0.35, colour: [0.5, 0.35, 0.18], sat: 0, rough: [0.2, 0.55], dirt: 0.7, metal: 0.9 },
  { name: 'bronze', layer: 1, scale: 0.6, colour: [0.35, 0.25, 0.15], sat: 0, rough: [0.28, 0.6], dirt: 0.7, metal: 0.7 },
  { name: 'bronzedark', layer: 1, scale: 0.6, colour: [0.17, 0.11, 0.065], sat: 0, rough: [0.4, 0.65], dirt: 0.6, metal: 0.5 },
  { name: 'steel', layer: 1, scale: 0.5, colour: [0.72, 0.62, 0.48], sat: 0, rough: [0.08, 0.24], dirt: 0.4, metal: 1 },
  { name: 'dark', colour: [0.03, 0.025, 0.022], rough: [0.4, 0.4] },
  { name: 'sign', colour: [0.055, 0.022, 0.02], rough: [0.25, 0.25] },
  { name: 'sign_text', colour: [0.95, 0.7, 0.35], rough: [0.3, 0.3], glow: [1, 0.68, 0.3], strength: 0.7 },
  { name: 'voile', layer: 3, scale: 0.32, colour: [0.84, 0.775, 0.68], sat: 0, rough: [0.85, 0.95] },
  { name: 'linen', layer: 3, scale: 0.42, colour: [0.7, 0.635, 0.54], sat: 0.15, rough: [0.85, 0.95], dirt: 0.55 },
  { name: 'blushcloth', layer: 3, scale: 0.36, colour: [0.68, 0.34, 0.34], sat: 0, rough: [0.85, 0.95], dirt: 0.55 },
  { name: 'cloth', layer: 3, scale: 0.5, colour: [0.76, 0.71, 0.63], sat: 0.1, rough: [0.8, 0.9], dirt: 0.5 },
  { name: 'rug', layer: 4, scale: 0.42, colour: [0.35, 0.29, 0.222], sat: 0.4, rough: [0.95, 0.95], dirt: 0.5 },
  { name: 'rattan', layer: 6, scale: 0.62, colour: [0.27, 0.2, 0.138], sat: 0.35, rough: [0.4, 0.7], dirt: 0.75 },
  { name: 'rattanwrap', layer: 6, scale: 0.5, colour: [0.38, 0.29, 0.2], sat: 0.5, rough: [0.45, 0.75], dirt: 0.6 },
  { name: 'cane', layer: 2, scale: 0.22, colour: [0.28, 0.19, 0.115], sat: 0.45, rough: [0.3, 0.55], dirt: 0.7 },
  { name: 'canedark', colour: [0.1, 0.05, 0.022], rough: [0.7, 0.7] },
  { name: 'whitewood', layer: 2, scale: 0.9, along: 1, colour: [0.68, 0.615, 0.52], sat: 0.2, rough: [0.5, 0.75], dirt: 0.55 },
  { name: 'oak', layer: 2, scale: 0.8, along: 1, colour: [0.25, 0.18, 0.12], sat: 0.35, rough: [0.4, 0.65], dirt: 0.6 },
  { name: 'oakdark', layer: 2, scale: 0.8, along: 1, colour: [0.105, 0.073, 0.047], sat: 0.4, rough: [0.45, 0.7], dirt: 0.5 },
  { name: 'marblepanel', layer: 1, scale: 1.6, colour: [0.68, 0.61, 0.515], sat: 0.5, rough: [0.12, 0.35], dirt: 0.4 },
  { name: 'marbletop', layer: 1, scale: 0.8, colour: [0.4, 0.3, 0.215], sat: 0.6, rough: [0.06, 0.22], dirt: 0.3 },
  { name: 'glaze', colour: [0.82, 0.76, 0.68], rough: [0.12, 0.12], dirt: 0.4 },
  { name: 'crystal', colour: [0.78, 0.74, 0.68], rough: [0.05, 0.05], metal: 0.5 },
  { name: 'bark', layer: 5, scale: 0.8, colour: [0.135, 0.1, 0.072], sat: 0.9, rough: [0.85, 0.95], dirt: 0.6 },
  { name: 'fruitred', colour: [0.55, 0.05, 0.04], rough: [0.25, 0.25] },
  { name: 'fruitgold', colour: [0.85, 0.42, 0.06], rough: [0.4, 0.4] },
  { name: 'fruitgreen', colour: [0.3, 0.42, 0.07], rough: [0.35, 0.35] },
  { name: 'foliage', colour: [0.026, 0.04, 0.012], rough: [0.9, 0.9] },
  { name: 'oakpost', layer: 2, scale: 0.8, colour: [0.25, 0.18, 0.12], sat: 0.35, rough: [0.4, 0.65], dirt: 0.6 },
  { name: 'whitepost', layer: 2, scale: 0.9, colour: [0.68, 0.615, 0.52], sat: 0.2, rough: [0.5, 0.75], dirt: 0.55 },
  { name: 'edging', layer: 1, scale: 1.2, colour: [0.33, 0.28, 0.235], sat: 0.6, rough: [0.45, 0.8], dirt: 0.5 },
]

/** Average brightness of each photographed layer, so `colour` is the surface's real colour. */
const LAYER_VALUE = [0.5, 0.5, 0.5, 0.5, 0.4, 0.4, 0.4]

export const surfaceNumber = (name) => SURFACES.findIndex((s) => s.name === name)

/** One small texture holds the whole table, so an area needs a single draw call. */
export function createSurfaceTable() {
  const width = 128
  const data = new Float32Array(width * 4 * 4)
  SURFACES.forEach((s, i) => {
    const row = (y, values) => data.set(values, (y * width + i) * 4)
    row(0, [...s.colour.map((c) => c / (LAYER_VALUE[s.layer] ?? 1)), s.sat ?? 1])
    row(1, [s.layer ?? -1, 1 / (s.scale ?? 1), ...s.rough])
    row(2, [s.metal ?? 0, s.dirt ?? 0, s.along ?? 0, 0])
    row(3, [...(s.glow ?? [0, 0, 0]).map((c) => c * (s.strength ?? 0)), 0])
  })
  const table = new DataTexture(data, width, 4, RGBAFormat, FloatType)
  table.minFilter = table.magFilter = NearestFilter
  table.needsUpdate = true
  return table
}
