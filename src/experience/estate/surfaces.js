import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three'

// Every solid surface on the estate. The values match the Blender materials, and the order
// matches the material number stored in the models, so both must change together.
// layer: photographed texture (0 marble, 1 sandstone, 2 teak, none when null).
const stone = (layer, scale, tint, saturation, value, rough, dirt) => ({
  layer,
  scale,
  tint: tint.map((c) => c * value),
  saturation,
  rough,
  dirt,
})
const plain = (tint, rough, extra) => ({ tint, rough: [rough, rough], ...extra })
const light = (tint, glow, strength) => plain(tint, 0.5, { glow, strength })
const hallColours = (border, pattern, silk, carpet, velvet) => [
  plain(border, 0.09),
  plain(pattern, 0.1),
  plain(silk, 0.62),
  plain(carpet, 0.85),
  plain(velvet, 0.8),
]

const SURFACES = [
  /* stone       */ stone(0, 2.6, [1, 0.93, 0.81], 0.5, 1.5, [0.35, 0.62], 0.72),
  /* floor       */ stone(0, 3.2, [0.78, 0.72, 0.66], 0.35, 1.15, [0.1, 0.38], 0.6),
  /* carve       */ stone(1, 2.2, [1, 0.945, 0.84], 0.42, 1.55, [0.38, 0.62], 0.8),
  /* inlay       */ plain([0.02, 0.33, 0.36], 0.18),
  /* strip       */ light([1, 0.6, 0.25], [1, 0.5, 0.17], 9),
  /* gold        */ plain([0.83, 0.53, 0.19], 0.26, { metal: 1, dirt: 0.66 }),
  /* glow        */ light([0.5, 0.25, 0.08], [1, 0.5, 0.17], 1.45),
  /* jali        */ stone(1, 2.2, [1, 0.96, 0.88], 0.32, 1.6, [0.4, 0.6], 0.5),
  /* dome        */ stone(1, 3.1, [1, 0.965, 0.9], 0.3, 1.65, [0.28, 0.5], 0.65),
  /* sign        */ plain([0.012, 0.009, 0.008], 0.22),
  /* lamp        */ light([1, 0.7, 0.4], [1, 0.55, 0.2], 14),
  /* teak        */ stone(2, 1.3, [0.33, 0.145, 0.085], 1.05, 0.95, [0.28, 0.5], 0.8),
  /* teakc       */ stone(2, 1.3, [0.46, 0.205, 0.11], 1.05, 1, [0.28, 0.5], 0.8),
  /* warm        */ plain([0.72, 0.52, 0.33], 0.75),
  /* rose        */ plain([0.55, 0.13, 0.16], 0.2),
  /* water       */ plain([0.02, 0.05, 0.06], 0.05),
  /* spray       */ plain([0.95, 0.95, 1], 0.1),
  /* lotus pad   */ plain([0.025, 0.1, 0.02], 0.35),
  /* lotus petal */ plain([0.82, 0.36, 0.5], 0.45),
  /* marigold    */ plain([0.9, 0.3, 0.01], 0.75),
  /* paving      */ stone(0, 4.2, [0.5, 0.45, 0.42], 0.35, 0.95, [0.07, 0.33], 0),
  /* mfloor      */ stone(0, 3, [1, 0.95, 0.88], 0.28, 1.45, [0.05, 0.16], 0),
  /* umber       */ plain([0.04, 0.016, 0.008], 0.09),
  /* sienna      */ plain([0.3, 0.13, 0.06], 0.1),
  /* mfloor2     */ stone(0, 3, [1, 0.97, 0.93], 0.2, 1.7, [0.05, 0.14], 0),
  /* dark        */ plain([0.02, 0.015, 0.01], 0.5),
  /* lampsoft    */ light([1, 0.7, 0.4], [1, 0.55, 0.2], 5),
  /* sign text   */ light([0.95, 0.66, 0.27], [1, 0.66, 0.26], 0.45),
  /* petal       */ plain([0.75, 0.05, 0.1], 0.7),
  /* silk        */ plain([0.07, 0.02, 0.013], 0.62),
  /* plaster     */ stone(1, 3, [1, 0.94, 0.83], 0.32, 1.5, [0.5, 0.7], 0.45),
  /* candle      */ light([0.9, 0.84, 0.7], [1, 0.7, 0.4], 0.6),
  /* flame       */ light([1, 0.7, 0.35], [1, 0.6, 0.24], 40),
  /* crystal     */ plain([0.75, 0.72, 0.68], 0.06, { metal: 0.55 }),
  /* carpet      */ plain([0.28, 0.012, 0.02], 0.85),
  /* velvet      */ plain([0.16, 0.01, 0.03], 0.8),
  /* blush       */ plain([0.8, 0.42, 0.36], 0.7),
  /* ivory       */ plain([0.85, 0.78, 0.66], 0.7),
  /* bark        */ plain([0.14, 0.1, 0.07], 0.85),
  /* sun         */ plain([0.88, 0.52, 0.03], 0.7),
  /* coral       */ plain([0.8, 0.16, 0.06], 0.7),
  // Each hall's own colours, always in this order: floor border, floor pattern, wall silk, carpet, velvet
  /* engagement */ ...hallColours([0.15, 0.03, 0.042], [0.52, 0.21, 0.19], [0.27, 0.09, 0.105], [0.3, 0.045, 0.075], [0.36, 0.11, 0.12]),
  /* reception  */ ...hallColours([0.095, 0.052, 0.022], [0.46, 0.31, 0.15], [0.12, 0.072, 0.034], [0.17, 0.085, 0.03], [0.36, 0.25, 0.13]),
  /* corporate  */ ...hallColours([0.014, 0.015, 0.02], [0.12, 0.13, 0.16], [0.022, 0.027, 0.042], [0.018, 0.026, 0.055], [0.022, 0.03, 0.06]),
  /* birthday   */ ...hallColours([0.006, 0.1, 0.115], [0.03, 0.33, 0.34], [0.008, 0.085, 0.098], [0.006, 0.1, 0.12], [0.008, 0.12, 0.135]),
  /* social     */ ...hallColours([0.17, 0.04, 0.016], [0.62, 0.24, 0.075], [0.19, 0.04, 0.017], [0.32, 0.06, 0.02], [0.42, 0.11, 0.04]),
  /* engagement petals */ plain([0.62, 0.12, 0.2], 0.7),
  /* services silk     */ plain([0.05, 0.016, 0.012], 0.62),
  /* leaves            */ plain([0.05, 0.13, 0.03], 0.6),
]

/** One small texture holds the whole table, so a building needs a single draw call. */
export function createSurfaceTable() {
  const width = 128
  const data = new Float32Array(width * 4 * 4)
  SURFACES.forEach((s, i) => {
    const row = (y, values) => data.set(values, (y * width + i) * 4)
    row(0, [...s.tint, s.saturation ?? 1])
    row(1, [s.layer ?? -1, 1 / (s.scale ?? 1), ...s.rough])
    row(2, [s.metal ?? 0, s.dirt ?? 0, 0, 0])
    row(3, [...(s.glow ?? [0, 0, 0]).map((c) => c * (s.strength ?? 0)), 0])
  })
  const table = new DataTexture(data, width, 4, RGBAFormat, FloatType)
  table.minFilter = table.magFilter = NearestFilter
  table.needsUpdate = true
  return table
}
