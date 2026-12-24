// What each class of device is asked to render. "high" loads the closer models and draws
// full reflections. Sharpness adjusts itself while the page runs, see EstateScene.jsx.
export const QUALITY = {
  high: { label: 'High', dpr: 1.5 },
  low: { label: 'Light', dpr: 1.25 },
}

export function detectQuality() {
  const touchFirst = window.matchMedia('(pointer: coarse)').matches
  const fewCores = (navigator.hardwareConcurrency ?? 4) <= 4
  return touchFirst || fewCores ? 'low' : 'high'
}
