// What each class of device is asked to render. The numbers are starting points
// from docs/visual-quality-plan.md, to be tuned on real devices.
export const QUALITY = {
  high: { dpr: [1, 2], effects: true, multisampling: 4 },
  low: { dpr: [1, 1.5], effects: false, multisampling: 0 },
}

export function detectQuality() {
  const touchFirst = window.matchMedia('(pointer: coarse)').matches
  const fewCores = (navigator.hardwareConcurrency ?? 4) <= 4
  return touchFirst || fewCores ? 'low' : 'high'
}
