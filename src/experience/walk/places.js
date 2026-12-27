/** The places a visitor can go straight to. `at` is where they stop, `look` what they face.
 * Only the `named` places show their title. The walking test visits all of them. */
export const PLACES = [
  { id: 'stage', title: 'Wedding Stage', at: [0, 40.6], look: [0, 50.4, 2.5], mark: [0, 46.5, 6.7] },
  { id: 'lounge', title: 'Seating Lounge', at: [-16.4, 34.4], look: [-22, 34.4, 1.2], mark: [-21, 34.4, 4.5] },
  { id: 'buffet', title: 'Buffet Dining', at: [18.1, 35.1], look: [23.4, 35.1, 1.3], mark: [20, 35.1, 5.2] },
  { id: 'gallery', title: 'Our Works', named: true, at: [10.75, 47.4], look: [12.6, 53, 2.35], mark: [12.5, 52.8, 4.6] },
  { id: 'services', title: 'Our Services', named: true, at: [-13.35, 49.6], look: [-14.6, 53.4, 1.6], mark: [-14.6, 53.2, 4.1] },
  { id: 'entrance', title: 'Entrance', at: [0, 5.2], look: [0, 14, 2.2], mark: [0, 0, 5.3] },
]
export const placeById = (id) => PLACES.find((p) => p.id === id)

/** Where the visit begins, in front of the closed gate. */
export const START = { at: [0, -7.4], look: [0, 8, 2.1] }
/** The view after the gate has opened. */
export const FIRST_STOP = { at: [0, 4.6], look: [0, 14, 2.3] }
export const STAGE_CENTRE = [0, 50.4, 2.2]

/** The guided tour, once round the garden: place, then what to look at there. */
export const TOUR = [
  [0, 4.6, 0, 14, 2.6],
  [0, 11, 0, 30, 2.4],
  [-1.4, 17, -14, 21, 1.4],
  [-8.6, 18, -17, 22, 1.2],
  [-14.6, 25.4, -21, 31, 1.4],
  [-15.6, 33, -22, 36, 1.4],
  [-15.6, 41, -18, 52, 1.8],
  [-11.6, 46.6, -14.4, 53.4, 1.8],
  [-9.0, 51, -3, 51, 2.2],
  [-7.6, 57.2, 0, 52, 3.2],
  [0, 59.0, 0, 50, 3.6],
  [7.6, 57, 1, 50, 3.0],
  [8.6, 50.4, 0, 49, 2.4],
  [10.6, 46.6, 12.6, 53, 2.4],
  [15.2, 40.4, 22, 38, 1.4],
  [15.4, 32.6, 23, 35, 1.4],
  [14.4, 26, 18, 21, 1.2],
  [7.6, 25, 0, 40, 2.0],
  [1.4, 30, 0, 50, 2.4],
  [0, 36, 0, 50.4, 2.6],
  [0, 41.4, 0, 50.4, 2.5],
]
