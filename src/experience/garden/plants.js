import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  Sphere,
  Vector3,
} from 'three'
import * as shaders from './shaders.js'

const BYTES = 20
/** Flower heads start at this kind number. Lower numbers are leaves and hanging strands. */
const FIRST_FLOWER = 9
const [PEONY, CREAM, HYDRANGEA] = [9, 10, 11]
/** Which flower head a piece has. The card shader makes the same choice, so nothing changes shape. */
function headOf(kind, roll) {
  const second = roll > 127
  if (kind === HYDRANGEA) return 'hydrangea'
  if (kind === PEONY) return second ? 'peonyLoose' : 'peony'
  if (kind === CREAM) return second ? 'peony' : 'rose'
  return second ? 'peonyLoose' : 'rose'
}
const TILE = 13

/** Unpacks plants.bin: place, kind, roll, facing, size, two stored lights and tint for each piece. */
function unpack(buffer) {
  const count = buffer.byteLength / BYTES
  const view = new DataView(buffer)
  const bytes = new Uint8Array(buffer)
  const at = new Int16Array(count * 3)
  const kind = new Uint8Array(count * 4)
  const facing = new Int8Array(count * 3)
  const front = new Uint8Array(count * 3)
  const upper = new Uint8Array(count * 3)
  for (let i = 0; i < count; i++) {
    const o = i * BYTES
    for (let k = 0; k < 3; k++) {
      at[i * 3 + k] = view.getInt16(o + k * 2, true)
      facing[i * 3 + k] = view.getInt8(o + 8 + k)
      front[i * 3 + k] = bytes[o + 12 + k]
      upper[i * 3 + k] = bytes[o + 15 + k]
    }
    kind.set([bytes[o + 6], bytes[o + 7], bytes[o + 11], bytes[o + 18]], i * 4)
  }
  return { count, at, kind, facing, front, upper }
}

const LAYOUT = { aAt: ['at', 3], aKind: ['kind', 4], aFacing: ['facing', 3], aFront: ['front', 3], aUpper: ['upper', 3] }

/** One set of repeated pieces that share a base shape. */
function pieces(base, source, from, to) {
  const geometry = new InstancedBufferGeometry()
  geometry.index = base.index
  for (const name of Object.keys(base.attributes)) geometry.setAttribute(name, base.attributes[name])
  for (const [name, [key, size]] of Object.entries(LAYOUT)) {
    geometry.setAttribute(name, new InstancedBufferAttribute(source[key].slice(from * size, to * size), size, true))
  }
  geometry.instanceCount = to - from
  return geometry
}

function boundsOf(source, from, to) {
  const low = new Vector3(Infinity, Infinity, Infinity)
  const high = new Vector3(-Infinity, -Infinity, -Infinity)
  const p = new Vector3()
  for (let i = from; i < to; i++) {
    p.fromArray(source.at, i * 3).divideScalar(500)
    low.min(p)
    high.max(p)
  }
  return new Sphere(low.clone().add(high).multiplyScalar(0.5), low.distanceTo(high) / 2 + 2)
}

/** A flower head from its stored points: x, y, z, how pale the petal is there and how open the fold. */
function bloomGeometry({ points, faces }) {
  const count = points.length / 5
  const position = new Float32Array(count * 3)
  const shade = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    position.set([points[i * 5] / 1000, points[i * 5 + 1] / 1000, points[i * 5 + 2] / 1000], i * 3)
    shade.set([points[i * 5 + 3] / 1000, points[i * 5 + 4] / 1000], i * 2)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('aShade', new BufferAttribute(shade, 2))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

/**
 * All leaves and flowers. Leaves are grouped by place, so what is behind the visitor is not
 * drawn. The nearest flowers have real petals, the others are pictures of the same flowers.
 */
export function createPlants({ buffer, blooms, map, material, reflected }) {
  const source = unpack(buffer)
  const group = []
  const options = { side: DoubleSide, alphaToCoverage: true }
  const card = new PlaneGeometry(2, 2, 2, 2)
  const leaves = material(shaders.cardVertex, shaders.cardFragment, { uMap: { value: map }, uGrow: { value: 1 } }, options)
  const sparse = material(shaders.cardVertex, shaders.cardFragment, { uMap: { value: map }, uGrow: { value: 1.5 } }, options)
  const add = (geometry, mat, sphere, layer) => {
    geometry.boundingSphere = sphere
    const mesh = new Mesh(geometry, mat)
    mesh.layers.set(layer)
    mesh.renderOrder = 0.1
    group.push(mesh)
    return mesh
  }

  const tileOf = (i) => `${Math.floor(source.at[i * 3] / 500 / TILE)} ${Math.floor(source.at[i * 3 + 1] / 500 / TILE)}`
  let flowers = 0
  while (flowers < source.count && source.kind[flowers * 4] < FIRST_FLOWER) flowers++
  const tiles = []
  for (let from = 0; from < flowers; ) {
    const tile = tileOf(from)
    let to = from + 1
    while (to < flowers && tileOf(to) === tile) to++
    const sphere = boundsOf(source, from, to)
    const mesh = add(pieces(card, source, from, to), leaves, sphere, 0)
    // Reflections use fewer and larger leaves.
    const mirrored = pieces(card, source, from, from + Math.ceil((to - from) * 0.4))
    add(mirrored, sparse, sphere, reflected)
    tiles.push({ mesh, count: to - from })
    from = to
  }

  // ---- flowers
  const all = new Sphere(new Vector3(0, 25, 3), 60)
  const list = Array.from({ length: source.count - flowers }, (_, k) => {
    const i = flowers + k
    return { i, x: source.at[i * 3] / 500, y: source.at[i * 3 + 1] / 500, z: source.at[i * 3 + 2] / 500, size: source.kind[i * 4 + 2] / 90, head: headOf(source.kind[i * 4], source.kind[i * 4 + 1]), d: 0 }
  })
  const room = (base, most) => {
    const geometry = pieces(base, source, flowers, flowers + most)
    for (const name of Object.keys(LAYOUT)) geometry.attributes[name].setUsage(DynamicDrawUsage)
    geometry.instanceCount = 0
    return geometry
  }
  const MOST = 200
  const petals = material(shaders.bloomVertex, shaders.bloomFragment, {}, { side: DoubleSide })
  const far = add(room(card, list.length), leaves, all, 0)
  const heads = Object.entries(blooms).map(([name, shape]) => [name, add(room(bloomGeometry(shape), Math.min(MOST, list.length)), petals, all, 0)])
  add(pieces(card, source, flowers, source.count), leaves, all, reflected)

  const write = (mesh, items) => {
    const g = mesh.geometry
    for (const [name, [key, size]] of Object.entries(LAYOUT)) {
      const { array } = g.attributes[name]
      items.forEach(({ i }, k) => {
        for (let c = 0; c < size; c++) array[k * size + c] = source[key][i * size + c]
      })
      g.attributes[name].needsUpdate = true
    }
    g.instanceCount = items.length
    mesh.visible = items.length > 0
  }
  const sortedAt = new Vector3(Infinity, 0, 0)
  let sortedFor = -1

  return {
    meshes: group,
    /** `petals` is how many flower heads may have real petals, `leaves` the share of leaves drawn. */
    update(eye, limits) {
      for (const { mesh, count } of tiles) mesh.geometry.instanceCount = Math.ceil(count * limits.leaves)
      leaves.uniforms.uGrow.value = 1 / Math.sqrt(limits.leaves)
      if (sortedFor === limits.petals && sortedAt.distanceToSquared(eye) < 0.5) return
      sortedAt.copy(eye)
      sortedFor = limits.petals
      for (const f of list) f.d = Math.hypot(f.x - eye.x, f.y - eye.y, f.z - eye.z) / Math.max(f.size, 0.12)
      list.sort((a, b) => a.d - b.d)
      const near = list.slice(0, Math.min(limits.petals, MOST)).filter((f) => f.d < 24)
      for (const [name, mesh] of heads) write(mesh, near.filter((f) => f.head === name))
      write(far, list.slice(near.length))
    },
  }
}

/** Grass blades for the patch of lawn around the visitor. */
export function createGrass({ material, map, blades = 80000 }) {
  const geometry = new InstancedBufferGeometry()
  const w = 0.0034
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-w, 0, 0, w, 0, 0, -w * 0.7, 0.55, 0, w * 0.7, 0.55, 0, 0, 1, 0]), 3))
  geometry.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4])
  const seeds = new Float32Array(blades * 3)
  let a = 7
  const random = () => (a = (a * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < seeds.length; i++) seeds[i] = random()
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 3))
  geometry.instanceCount = blades
  const mesh = new Mesh(geometry, material(shaders.grassVertex, shaders.grassFragment, { uPatch: { value: 8 }, uMap: { value: map } }, { side: DoubleSide }))
  mesh.frustumCulled = false
  return {
    mesh,
    update(eye, share) {
      const edge = Math.hypot(eye.x / 14, (eye.y - 31) / 13)
      mesh.visible = share > 0 && edge < 1.35
      geometry.instanceCount = Math.floor(blades * share)
    },
  }
}
