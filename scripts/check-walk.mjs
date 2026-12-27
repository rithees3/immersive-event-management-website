// Walks through the garden without a browser and reports any step into an object, any place that
// cannot be reached and any movement that is too fast.
import { readFileSync } from 'node:fs'
import { createGrounds } from '../src/experience/walk/grounds.js'
import { FIRST_STOP, PLACES, START } from '../src/experience/walk/places.js'
import { createWalker } from '../src/experience/walk/walker.js'

const STEP = 1 / 60
const { solids } = JSON.parse(readFileSync(new URL('../public/garden/layout.json', import.meta.url), 'utf8'))
const grounds = createGrounds(solids)
const walker = createWalker(grounds, START)
const problems = []
const { place, view, input } = walker

/** Lets time pass, up to `seconds` or until `done`, and checks every step. */
function run(name, seconds, done = () => false) {
  let time = 0
  let worst = { speed: 0, rise: 0, turn: 0, inside: 0 }
  while (time < seconds && !done()) {
    const before = { ...place, height: view.height, yaw: view.yaw }
    walker.update(STEP)
    time += STEP
    worst = {
      speed: Math.max(worst.speed, Math.hypot(place.x - before.x, place.y - before.y) / STEP),
      rise: Math.max(worst.rise, Math.abs(view.height - before.height) / STEP),
      turn: Math.max(worst.turn, Math.abs(view.yaw - before.yaw) / STEP),
      inside: worst.inside + (grounds.isFree(place.x, place.y, 0.27) ? 0 : 1),
    }
  }
  if (worst.inside) problems.push(`${name}: ${worst.inside} steps inside an object`)
  if (worst.speed > 4.6 || worst.rise > 3 || worst.turn > 1.6) problems.push(`${name}: moved too fast ${JSON.stringify(worst)}`)
  return time
}
function guided(name, target) {
  let arrived = null
  if (!walker.goTo({ ...target, onEnd: (there) => (arrived = there) })) return problems.push(`${name}: no path`)
  run(name, 60, () => arrived !== null)
  const miss = Math.hypot(place.x - target.at[0], place.y - target.at[1])
  if (!arrived || miss > 0.35) problems.push(`${name}: stopped ${miss.toFixed(2)} m away`)
}

input.keys.add('KeyW')
run('closed gate', 6)
input.keys.clear()
if (place.y > -0.5) problems.push('the closed gate lets visitors through')
grounds.openGate()
guided('first walk', FIRST_STOP)

for (const from of PLACES) {
  for (const to of PLACES) {
    if (from === to) continue
    walker.stand(from.at, from.look)
    guided(`${from.title} to ${to.title}`, to)
  }
}

walker.stand(FIRST_STOP.at, FIRST_STOP.look)
let finished = false
walker.startTour(() => (finished = true))
run('guided tour', 240, () => finished)
if (!finished) problems.push('the guided tour does not finish')

walker.stand([0, 40], [0, 50, 2])
input.keys.add('KeyW')
run('up the steps', 6)
input.keys.clear()
if (view.height < 2.2) problems.push('the steps do not lead onto the stage')

let seed = 1
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
for (let i = 0; i < 400; i++) {
  const [x, y] = [random() * 48 - 24, random() * 70 - 9]
  if (!grounds.isFree(x, y)) continue
  walker.stand([x, y], [random() * 40 - 20, random() * 60, 1.6])
  input.keys.add('KeyW')
  if (random() > 0.5) input.keys.add('ShiftLeft')
  run(`random walk ${i}`, 8)
  input.keys.clear()
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log('Walking works: every place, the tour and the random walks stay clear of all objects.')
