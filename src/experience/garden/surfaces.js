import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three'

/**
 * Every solid surface in the garden. The order matches the material number stored in the models,
 * so new surfaces go at the end.
 * layer: photographed texture (0 marble, 1 sandstone, 2 teak, 3 linen, none when left out).
 * scale: metres covered by one photograph. sat: how much of the photograph's own colour is kept.
 * rough: smoothest and roughest value. dirt: how much corners darken. metal, glow: as named.
 */
const SURFACES = [
  { name: 'stone', layer: 0, scale: 2.6, tint: [1.5, 1.36, 1.15], sat: 0.35, rough: [0.35, 0.6], dirt: 0.55 },
  { name: 'carve', layer: 1, scale: 2.2, tint: [1.55, 1.42, 1.22], sat: 0.35, rough: [0.4, 0.62], dirt: 0.7 },
  { name: 'jali', layer: 1, scale: 2.2, tint: [1.6, 1.48, 1.28], sat: 0.3, rough: [0.4, 0.6], dirt: 0.45 },
  { name: 'plaster', layer: 1, scale: 3.0, tint: [1.4, 1.27, 1.08], sat: 0.3, rough: [0.5, 0.7], dirt: 0.4 },
  { name: 'paving', layer: 0, scale: 4.2, tint: [0.74, 0.655, 0.6], sat: 0.35, rough: [0.12, 0.36], dirt: 0 },
  { name: 'mfloor2', layer: 0, scale: 3.0, tint: [1.55, 1.42, 1.26], sat: 0.25, rough: [0.06, 0.16], dirt: 0 },
  { name: 'soil', tint: [0.035, 0.028, 0.018], rough: [0.95, 0.95] },
  { name: 'strip', tint: [1, 0.7, 0.4], rough: [0.5, 0.5], glow: [1, 0.6, 0.26], strength: 9 },
  { name: 'lamp', tint: [1, 0.75, 0.5], rough: [0.5, 0.5], glow: [1, 0.62, 0.3], strength: 14 },
  { name: 'lampglass', tint: [1, 0.75, 0.5], rough: [0.5, 0.5], glow: [1, 0.56, 0.22], strength: 3.6 },
  { name: 'candle', tint: [0.92, 0.85, 0.72], rough: [0.5, 0.5], glow: [1, 0.68, 0.36], strength: 0.9 },
  { name: 'flame', tint: [1, 0.75, 0.4], rough: [0.5, 0.5], glow: [1, 0.64, 0.28], strength: 36 },
  { name: 'warm', tint: [0.85, 0.6, 0.38], rough: [0.7, 0.7] },
  { name: 'gold', tint: [0.83, 0.55, 0.22], rough: [0.22, 0.22], dirt: 0.5, metal: 1 },
  { name: 'gilt', tint: [0.8, 0.6, 0.33], rough: [0.34, 0.34], dirt: 0.4, metal: 0.85 },
  { name: 'brass', tint: [0.52, 0.37, 0.19], rough: [0.3, 0.3], dirt: 0.5, metal: 0.9 },
  { name: 'bronze', tint: [0.35, 0.262, 0.165], rough: [0.36, 0.36], dirt: 0.5, metal: 0.7 },
  { name: 'bronzedark', tint: [0.19, 0.12, 0.065], rough: [0.45, 0.45], dirt: 0.5, metal: 0.5 },
  { name: 'steel', tint: [0.8, 0.66, 0.48], rough: [0.12, 0.12], dirt: 0.3, metal: 1 },
  { name: 'dark', tint: [0.03, 0.025, 0.022], rough: [0.4, 0.4] },
  { name: 'sign', tint: [0.055, 0.022, 0.02], rough: [0.25, 0.25] },
  { name: 'sign_text', tint: [0.95, 0.7, 0.35], rough: [0.3, 0.3], glow: [1, 0.68, 0.3], strength: 0.7 },
  { name: 'voile', tint: [0.93, 0.86, 0.76], rough: [0.9, 0.9] },
  { name: 'linen', layer: 3, scale: 0.7, tint: [1.12, 1.02, 0.9], sat: 0.6, rough: [0.85, 0.95], dirt: 0.45 },
  { name: 'blushcloth', layer: 3, scale: 0.5, tint: [1.05, 0.56, 0.55], sat: 0.4, rough: [0.85, 0.95], dirt: 0.45 },
  { name: 'cloth', layer: 3, scale: 0.9, tint: [1.18, 1.1, 1.0], sat: 0.5, rough: [0.8, 0.9], dirt: 0.4 },
  { name: 'rug', layer: 3, scale: 0.35, tint: [0.72, 0.55, 0.38], sat: 1.0, rough: [0.95, 0.95], dirt: 0 },
  { name: 'rattan', tint: [0.44, 0.28, 0.15], rough: [0.5, 0.5], dirt: 0.7 },
  { name: 'rattanwrap', tint: [0.62, 0.44, 0.27], rough: [0.6, 0.6], dirt: 0.5 },
  { name: 'cane', tint: [0.38, 0.235, 0.125], rough: [0.38, 0.38], dirt: 0.6 },
  { name: 'canedark', tint: [0.1, 0.05, 0.022], rough: [0.7, 0.7] },
  { name: 'whitewood', layer: 2, scale: 1.6, tint: [1.9, 1.75, 1.55], sat: 0.12, rough: [0.5, 0.7], dirt: 0.45 },
  { name: 'oak', layer: 2, scale: 1.4, tint: [0.66, 0.49, 0.34], sat: 0.3, rough: [0.45, 0.65], dirt: 0.6 },
  { name: 'oakdark', layer: 2, scale: 1.4, tint: [0.3, 0.19, 0.11], sat: 0.5, rough: [0.5, 0.7], dirt: 0.5 },
  { name: 'marblepanel', layer: 0, scale: 1.9, tint: [1.55, 1.44, 1.3], sat: 0.3, rough: [0.12, 0.25], dirt: 0.3 },
  { name: 'marbletop', layer: 0, scale: 1.6, tint: [0.62, 0.46, 0.33], sat: 0.5, rough: [0.08, 0.2], dirt: 0.2 },
  { name: 'glaze', tint: [0.88, 0.82, 0.74], rough: [0.12, 0.12], dirt: 0.3 },
  { name: 'crystal', tint: [0.78, 0.74, 0.68], rough: [0.05, 0.05], metal: 0.5 },
  { name: 'bark', layer: 2, scale: 0.8, tint: [0.36, 0.265, 0.19], sat: 0.45, rough: [0.85, 0.95], dirt: 0.7 },
  { name: 'fruitred', tint: [0.55, 0.05, 0.04], rough: [0.25, 0.25] },
  { name: 'fruitgold', tint: [0.85, 0.42, 0.06], rough: [0.4, 0.4] },
  { name: 'fruitgreen', tint: [0.3, 0.42, 0.07], rough: [0.35, 0.35] },
  { name: 'foliage', tint: [0.045, 0.075, 0.02], rough: [0.9, 0.9] },
]

export const surfaceNumber = (name) => SURFACES.findIndex((s) => s.name === name)

/** One small texture holds the whole table, so an area needs a single draw call. */
export function createSurfaceTable() {
  const width = 128
  const data = new Float32Array(width * 4 * 4)
  SURFACES.forEach((s, i) => {
    const row = (y, values) => data.set(values, (y * width + i) * 4)
    row(0, [...s.tint, s.sat ?? 1])
    row(1, [s.layer ?? -1, 1 / (s.scale ?? 1), ...s.rough])
    row(2, [s.metal ?? 0, s.dirt ?? 0, 0, 0])
    row(3, [...(s.glow ?? [0, 0, 0]).map((c) => c * (s.strength ?? 0)), 0])
  })
  const table = new DataTexture(data, width, 4, RGBAFormat, FloatType)
  table.minFilter = table.magFilter = NearestFilter
  table.needsUpdate = true
  return table
}
