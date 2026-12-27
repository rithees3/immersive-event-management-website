// Where visitors can walk: floor heights, obstacles and paths. Distances are in metres, x to the
// right of the gate and y from the gate towards the stage.

const BODY = 0.3
const STAGE = { x: 0, y: 50.4, radius: 6.6, height: 0.76, steps: [[7.72, 0.19], [7.34, 0.38], [6.96, 0.57]], halfAngle: 32 }
/** Largest rise a visitor can step up or down. */
const STEP_UP = 0.24
const CELL = 0.25
const AREA = { x: -25, y: -10, width: 200, height: 288 }

/** Height of the floor at a place. */
export function floorAt(x, y) {
  const dx = x - STAGE.x
  const dy = y - STAGE.y
  const r = Math.hypot(dx, dy)
  if (r <= STAGE.radius) return STAGE.height
  if (r > STAGE.steps[0][0]) return 0
  const angle = Math.abs((Math.atan2(dx, -dy) * 180) / Math.PI)
  if (angle > STAGE.halfAngle) return 0
  let height = 0
  for (const [radius, top] of STAGE.steps) if (r <= radius) height = top
  return height
}

/** Paving and lawn. Flower beds and hedges lie outside it. */
function onGround(x, y) {
  if (y < 0) return y > -9.4 && Math.abs(x) < 13.4 && (y < -1.9 || Math.abs(x) < 2.9)
  if (y < 15.8) return Math.abs(x) < 2.45
  if (Math.abs(x) > 24.1 || y > 60.6) return false
  const cx = Math.abs(x) - 21.3
  const cy = y - 57.8
  return !(cx > 0 && cy > 0 && Math.hypot(cx, cy) > 2.8)
}

export function createGrounds(shapes) {
  const solids = shapes.map((s) => {
    if (s[0] === 'c') return { x: s[1], y: s[2], r: s[3], reach: s[3] }
    const [, x, y, hx, hy, degrees] = s
    const a = (degrees * Math.PI) / 180
    return { x, y, hx, hy, cos: Math.cos(a), sin: Math.sin(a), reach: Math.hypot(hx, hy) }
  })
  /** The closed gate, until its doors have swung open. */
  const gate = { x: 0, y: 0, hx: 3, hy: 0.35, cos: 1, sin: 0, reach: 3.1, active: true }

  /** How far a place is from one obstacle, and which way leads out of it. */
  const away = (s, x, y) => {
    const dx = x - s.x
    const dy = y - s.y
    if (s.r !== undefined) {
      const d = Math.hypot(dx, dy) || 1e-6
      return { gap: d - s.r, nx: dx / d, ny: dy / d }
    }
    const u = dx * s.cos + dy * s.sin
    const v = dy * s.cos - dx * s.sin
    const ox = Math.abs(u) - s.hx
    const oy = Math.abs(v) - s.hy
    let nu
    let nv
    let gap
    if (ox > 0 && oy > 0) {
      gap = Math.hypot(ox, oy)
      nu = (Math.sign(u) * ox) / gap
      nv = (Math.sign(v) * oy) / gap
    } else {
      gap = Math.max(ox, oy)
      nu = ox > oy ? Math.sign(u) || 1 : 0
      nv = ox > oy ? 0 : Math.sign(v) || 1
    }
    return { gap, nx: nu * s.cos - nv * s.sin, ny: nu * s.sin + nv * s.cos }
  }
  const near = (x, y, reach, visit) => {
    for (const s of solids) if (Math.abs(x - s.x) < s.reach + reach && Math.abs(y - s.y) < s.reach + reach) visit(s)
    if (gate.active && Math.abs(y) < 1.5) visit(gate)
  }

  const isFree = (x, y, room = BODY) => {
    if (!onGround(x, y)) return false
    let free = true
    near(x, y, room, (s) => {
      if (free && away(s, x, y).gap < room) free = false
    })
    return free
  }

  /**
   * Moves by a small amount. Obstacles push the visitor out sideways, so walking into a sofa
   * slides along it instead of stopping dead.
   */
  const move = (from, dx, dy) => {
    const tryTo = (mx, my) => {
      const p = { x: from.x + mx, y: from.y + my }
      for (let round = 0; round < 3; round++) {
        near(p.x, p.y, BODY, (s) => {
          const { gap, nx, ny } = away(s, p.x, p.y)
          if (gap < BODY) {
            p.x += nx * (BODY - gap)
            p.y += ny * (BODY - gap)
          }
        })
      }
      const rise = Math.abs(floorAt(p.x, p.y) - floorAt(from.x, from.y))
      return onGround(p.x, p.y) && rise <= STEP_UP && isFree(p.x, p.y, BODY - 0.02) ? p : null
    }
    return tryTo(dx, dy) ?? tryTo(dx, 0) ?? tryTo(0, dy) ?? from
  }

  // ---- paths over a grid
  const cellOf = (x, y) => [Math.floor((x - AREA.x) / CELL), Math.floor((y - AREA.y) / CELL)]
  const centreOf = (i, j) => ({ x: AREA.x + (i + 0.5) * CELL, y: AREA.y + (j + 0.5) * CELL })
  const build = () => {
    const free = new Uint8Array(AREA.width * AREA.height)
    const floor = new Float32Array(free.length)
    const wasActive = gate.active
    gate.active = false
    for (let j = 0; j < AREA.height; j++) {
      for (let i = 0; i < AREA.width; i++) {
        const { x, y } = centreOf(i, j)
        const k = j * AREA.width + i
        // 0 blocked, 1 tight, 2 wide enough for a straight walk, 3 open
        free[k] = [0.06, 0.14, 0.3].findIndex((room) => !isFree(x, y, BODY + room))
        if (free[k] === 255) free[k] = 3
        floor[k] = floorAt(x, y)
      }
    }
    gate.active = wasActive
    return { free, floor }
  }

  const grid = build()

  const nearestFree = (x, y) => {
    const [i, j] = cellOf(x, y)
    let best = null
    for (let ring = 0; ring < 48; ring++) {
      for (let b = -ring; b <= ring; b++) {
        for (let a = -ring; a <= ring; a++) {
          if (Math.max(Math.abs(a), Math.abs(b)) !== ring) continue
          const u = i + a
          const v = j + b
          if (u < 0 || v < 0 || u >= AREA.width || v >= AREA.height || !grid.free[v * AREA.width + u]) continue
          const c = centreOf(u, v)
          const d = Math.hypot(c.x - x, c.y - y)
          if (!best || d < best.d) best = { ...c, d, k: v * AREA.width + u }
        }
      }
      if (best) return best
    }
    return null
  }

  const clearLine = (a, b) => {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.15)
    let last = null
    for (let s = 1; s <= steps; s++) {
      const x = a.x + ((b.x - a.x) * s) / steps
      const y = a.y + ((b.y - a.y) * s) / steps
      const [i, j] = cellOf(x, y)
      const height = grid.floor[j * AREA.width + i]
      if (grid.free[j * AREA.width + i] < 2 || Math.abs(height - (last ?? height)) > STEP_UP) return false
      last = height
    }
    return true
  }

  /** A walkable path between two places, or null when there is none. */
  const path = (from, to) => {
    const start = nearestFree(from.x, from.y)
    const end = nearestFree(to.x, to.y)
    if (!start || !end) return null
    const { free, floor } = grid
    const cost = new Float64Array(free.length).fill(Infinity)
    const parent = new Int32Array(free.length).fill(-1)
    const heap = [[0, start.k]]
    const push = (item) => {
      let n = heap.push(item) - 1
      while (n > 0) {
        const up = (n - 1) >> 1
        if (heap[up][0] <= heap[n][0]) break
        ;[heap[up], heap[n]] = [heap[n], heap[up]]
        n = up
      }
    }
    const pop = () => {
      const top = heap[0]
      const last = heap.pop()
      if (heap.length) {
        heap[0] = last
        for (let n = 0; ; ) {
          const l = n * 2 + 1
          let m = n
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l
          if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1
          if (m === n) break
          ;[heap[m], heap[n]] = [heap[n], heap[m]]
          n = m
        }
      }
      return top[1]
    }
    cost[start.k] = 0
    const w = AREA.width
    const ex = end.k % w
    const ey = Math.floor(end.k / w)
    while (heap.length) {
      const k = pop()
      if (k === end.k) break
      const i = k % w
      const j = Math.floor(k / w)
      for (let b = -1; b <= 1; b++) {
        for (let a = -1; a <= 1; a++) {
          const u = i + a
          const v = j + b
          if ((!a && !b) || u < 0 || v < 0 || u >= w || v >= AREA.height) continue
          const n = v * w + u
          if (!free[n] || Math.abs(floor[n] - floor[k]) > STEP_UP) continue
          if (a && b && (!free[j * w + u] || !free[v * w + i])) continue
          const next = cost[k] + Math.hypot(a, b) * (free[n] === 3 ? 1 : 2.4)
          if (next >= cost[n]) continue
          cost[n] = next
          parent[n] = k
          push([next + Math.hypot(ex - u, ey - v), n])
        }
      }
    }
    if (cost[end.k] === Infinity) return null
    const points = []
    for (let k = end.k; k !== -1; k = parent[k]) points.unshift(centreOf(k % w, Math.floor(k / w)))
    // Straighten: keep only the corners a visitor needs.
    const out = [{ x: from.x, y: from.y }]
    for (let i = 0; i < points.length - 1; ) {
      let far = i + 1
      for (let n = Math.min(points.length - 1, i + 160); n > i; n -= n - i > 12 ? 3 : 1) {
        if (clearLine(points[i], points[n])) {
          far = n
          break
        }
      }
      out.push(points[far])
      i = far
    }
    if (isFree(to.x, to.y, BODY + 0.05) && clearLine(out.at(-1), to)) out.push({ x: to.x, y: to.y })
    return out
  }

  /** Where a line of sight from the eye first meets the floor. */
  const floorHit = (eye, direction) => {
    for (let t = 0.4; t < 60; t += 0.08) {
      const x = eye.x + direction.x * t
      const y = eye.y + direction.y * t
      if (eye.z + direction.z * t <= floorAt(x, y)) return { x, y, distance: t }
    }
    return null
  }

  return {
    move,
    path,
    isFree,
    nearestFree,
    floorHit,
    openGate() {
      gate.active = false
    },
  }
}
