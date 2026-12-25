import {
  AddEquation,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  Group,
  HalfFloatType,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Matrix4,
  Mesh,
  OneFactor,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Points,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  Vector4,
  WebGLRenderTarget,
} from 'three'
import { createDetail } from './detail.js'
import { loadColourResponse, loadModel, loadStone, loadTexture, ESTATE } from './loadAssets.js'
import * as shaders from './shaders.js'
import { createSurfaceTable } from './surfaces.js'

const MAHALS = ['engagement', 'reception', 'wedding', 'corporate', 'birthday', 'social', 'services']
const POOLS = [-9.85, 9.85]
/** Layer 1 is what polished floors and water reflect. */
const REFLECTED = 1

/**
 * Builds the estate and returns the few controls the page needs. Everything sits in one group
 * that turns Blender's axes (z up) into Three.js axes (y up).
 */
export async function createEstate({ onProgress }) {
  // The walk starts with the far versions. Nearer ones follow in the background.
  const first = ['gate_lo', 'gate_far', 'ground', 'plants', ...MAHALS.map((m) => `${m}_far`)]
  let done = 0
  const total = first.length + 11
  const track = (promise) =>
    promise.then((value) => {
      onProgress(++done / total)
      return value
    })

  const [layout, stone, response, ground, plantMap, lawnMap, beltSide, beltBack, clouds, garden, forecourt, ...files] =
    await Promise.all(
      [
        fetch(`${ESTATE}scene.json`).then((r) => r.json()),
        loadStone(),
        loadColourResponse(),
        loadTexture('ground_light.jpg'),
        loadTexture('plants.webp', { srgb: true, upright: true }),
        loadTexture('lawn.jpg', { srgb: true, repeat: true }),
        loadTexture('belt_side.webp'),
        loadTexture('belt_back.webp'),
        loadTexture('clouds.jpg'),
        loadTexture('around_garden.jpg'),
        loadTexture('around_gate.jpg'),
        ...first.map(loadModel),
      ].map(track),
    )
  for (const map of [clouds, garden, forecourt]) map.wrapS = RepeatWrapping
  const model = Object.fromEntries(first.map((name, i) => [name, files[i].scene]))

  const mirror = new WebGLRenderTarget(16, 16, {
    type: HalfFloatType,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
  })
  // One set of shared values. Changing one here changes it for every material.
  const shared = {
    uLut: { value: response },
    uExposure: { value: 1 },
    uLinear: { value: 0 },
    uEye: { value: new Vector3() },
    uTime: { value: 0 },
    uPixel: { value: 1000 },
    uTable: { value: createSurfaceTable() },
    uStone: { value: stone },
    uGround: { value: ground },
    uEnv: { value: forecourt },
    uMirror: { value: mirror.texture },
    uTextureMatrix: { value: new Matrix4() },
    uMirrorOn: { value: 0 },
    uMirrorHeight: { value: 0 },
  }
  const material = (vertexShader, fragmentShader, uniforms = {}, options = {}) =>
    new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...shared, ...uniforms }, ...options })

  const scene = new Group()
  scene.rotation.x = -Math.PI / 2
  scene.updateMatrix()
  const place = (group, matrix) => {
    group.matrixAutoUpdate = false
    group.matrix.copy(matrix)
    return group
  }
  const matrixOf = (rows) => new Matrix4().set(...rows.flat())

  /** Turns one stored model into a mesh, keeping its own hinge when it is a door. */
  const solid = (node, options = {}) => {
    const local = new Matrix4().compose(node.position, node.quaternion, node.scale)
    const mesh = new Mesh(
      node.geometry,
      material(shaders.solidVertex, shaders.solidFragment, { uLocal: { value: local }, ...(options.around && { uEnv: { value: options.around } }) }, {
        side: DoubleSide,
        vertexColors: true,
        defines: options.ground ? { GROUND: 1 } : {},
      }),
    )
    place(mesh, local)
    mesh.name = node.name
    if (options.ground) mesh.renderOrder = 0.2
    const hinge = new Group()
    hinge.add(mesh)
    const holder = place(new Group(), node.userData.m ? matrixOf(node.userData.m) : new Matrix4())
    holder.add(hinge)
    holder.userData.hinge = hinge
    return holder
  }
  const detail = createDetail({ loadModel, reflected: REFLECTED })
  const meshesIn = (root) => {
    const list = []
    root.traverse((o) => o.isMesh && list.push(o))
    return list
  }
  /** One building in up to three versions. The hinges of every version are collected.
   * `around` is what a hall's polished floor and gold reflect, also while seen from outside. */
  const building = (parent, name, from, around = null) => {
    const doors = { L: [], R: [] }
    const group = new Group()
    parent.add(group)
    const add = (version, root) => {
      const holder = new Group()
      for (const node of meshesIn(root)) {
        if (node.name === 'Path_Lantern') continue
        const built = solid(node, { around })
        holder.add(built)
        const door = /Door_([LR])$/.exec(node.name)
        if (!door) continue
        const hinge = built.userData.hinge
        hinge.rotation.copy(doors[door[1]][0]?.rotation ?? hinge.rotation)
        doors[door[1]].push(hinge)
      }
      group.add(holder)
      scene.updateMatrixWorld(true)
      return holder
    }
    detail.add(name, add, from, around !== null)
    return { group, doors }
  }

  // Gate, wall and pools
  const { doors: gateDoors } = building(scene, 'gate', { lo: model.gate_lo, far: model.gate_far })

  // Lantern posts: two versions of one model, repeated. The nearest posts use the finer one.
  const lanternSet = (root) => {
    const node = meshesIn(root).find((n) => n.name === 'Path_Lantern')
    const local = new Matrix4().compose(node.position, node.quaternion, node.scale)
    const set = new InstancedMesh(
      node.geometry,
      material(shaders.solidVertex, shaders.solidFragment, { uLocal: { value: local } }, { side: DoubleSide, vertexColors: true }),
      layout.lanterns.length,
    )
    set.userData.at = layout.lanterns.map(([x, y, turn]) => new Matrix4().makeRotationZ(turn).setPosition(x, y, 0).multiply(local))
    set.userData.at.forEach((at, i) => set.setMatrixAt(i, at))
    set.frustumCulled = false
    scene.add(set)
    return set
  }
  const nearPosts = lanternSet(model.gate_lo)
  const farPosts = lanternSet(model.gate_far)
  const mirrorPosts = lanternSet(model.gate_far)
  mirrorPosts.layers.set(REFLECTED)
  const sortedAt = new Vector3(Infinity, 0, 0)
  const sortPosts = (eye) => {
    if (sortedAt.distanceToSquared(eye) < 1) return
    sortedAt.copy(eye)
    nearPosts.count = farPosts.count = 0
    layout.lanterns.forEach(([x, y], i) => {
      const set = Math.hypot(x - eye.x, y - eye.y) < 14 ? nearPosts : farPosts
      set.setMatrixAt(set.count++, set.userData.at[i])
    })
    nearPosts.instanceMatrix.needsUpdate = farPosts.instanceMatrix.needsUpdate = true
  }

  // Everything the closed gate hides
  const inner = new Group()
  scene.add(inner)
  const doorsOf = Object.fromEntries(MAHALS.map((name) => [name, building(inner, name, { far: model[`${name}_far`] }).doors]))

  // Paving, lawn, plants
  for (const node of meshesIn(model.ground)) scene.add(solid(node, { ground: true }))
  const flat = (width, height, x, y, z, mat) => {
    const mesh = new Mesh(new PlaneGeometry(width, height), mat)
    mesh.position.set(x, y, z)
    scene.add(mesh)
    return mesh
  }
  const lawn = flat(96, 178, 0, 87, -0.15, material(shaders.pictureVertex, shaders.lawnFragment, { uMap: { value: lawnMap } }))
  lawn.renderOrder = 0.3
  for (const node of meshesIn(model.plants)) {
    if (node.name !== 'PLANTS') {
      const built = solid(node)
      built.traverse((o) => o.layers.enable(REFLECTED))
      scene.add(built)
      continue
    }
    const plants = new Mesh(
      node.geometry,
      material(shaders.plantVertex, shaders.plantFragment, { uMap: { value: plantMap } }, {
        side: DoubleSide,
        vertexColors: true,
        alphaToCoverage: true,
      }),
    )
    plants.position.copy(node.position)
    plants.scale.copy(node.scale)
    plants.renderOrder = 0.1
    plants.layers.enable(REFLECTED)
    scene.add(plants)
  }

  // The tree belt around the garden, drawn in Blender from the same trees
  const belt = (map, width, x, y, turn, side = 1) => {
    const mesh = flat(width, 21, x, y, 9.5, material(shaders.pictureVertex, shaders.beltFragment, { uMap: { value: map } }, {
      side: DoubleSide,
      transparent: true,
    }))
    mesh.rotation.set(Math.PI / 2, turn, 0)
    mesh.scale.x = side
    mesh.renderOrder = 1
    mesh.layers.enable(REFLECTED)
  }
  belt(beltSide, 168, -46.6, 80, Math.PI / 2)
  belt(beltSide, 168, 46.6, 80, -Math.PI / 2, -1)
  // Mirrored copies carry on beside and behind the gate, for visitors who look back
  belt(beltSide, 168, -46.6, -88, Math.PI / 2, -1)
  belt(beltSide, 168, 46.6, -88, -Math.PI / 2)
  belt(beltBack, 100, 0, 163, 0)

  // Sky
  const sky = new Mesh(
    new SphereGeometry(10, 48, 24),
    material(shaders.skyVertex, shaders.skyFragment, { uClouds: { value: clouds } }, { side: BackSide, depthWrite: false }),
  )
  sky.frustumCulled = false
  // Last of the solid things, so only the open sky is painted
  sky.renderOrder = 0.5
  sky.layers.enable(REFLECTED)

  // Pools and fountains
  const water = material(shaders.waterVertex, shaders.waterFragment)
  for (const x of POOLS) flat(9.9, 13.6, x, 11, 0.1, water)
  const spray = new Points(sprayGeometry(1), material(shaders.sprayVertex, shaders.sprayFragment, {}, {
    transparent: true,
    depthWrite: false,
  }))
  spray.renderOrder = 3
  spray.frustumCulled = false
  scene.add(spray)

  const halo = new Points(haloGeometry(layout), material(shaders.haloVertex, shaders.haloFragment, {}, {
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
  }))
  halo.renderOrder = 4
  halo.frustumCulled = false
  scene.add(halo)

  // ---- a hall arrives when a visitor asks for it. Only the last one is kept, to save memory.
  let hall = null
  const pictures = []
  const dropHall = () => {
    if (!hall) return
    scene.remove(hall.group)
    detail.remove(`${hall.id}_hall`)
    hall.around.dispose()
    hall.group.traverse((o) => {
      o.geometry?.dispose()
      o.material?.uniforms.uMap?.value?.dispose()
      o.material?.dispose()
    })
    pictures.length = 0
    hall = null
  }
  const loadHall = async (id, makePicture) => {
    if (hall?.id === id) return
    const [lo, far, around] = await Promise.all([
      loadModel(`${id}_hall_lo`),
      loadModel(`${id}_hall_far`),
      loadTexture(`around_${id}.jpg`),
    ])
    dropHall()
    around.wrapS = RepeatWrapping
    const group = new Group()
    group.visible = false
    scene.add(group)
    building(group, `${id}_hall`, { lo: lo.scene, far: far.scene }, around)
    for (const [name, f] of Object.entries(layout.halls[id].frames)) {
      const picture = new Mesh(
        new PlaneGeometry(f.w, f.h),
        material(shaders.pictureVertex, shaders.pictureFragment, { uMap: { value: makePicture(name) }, uBright: { value: 0.86 } }),
      )
      const x = new Vector3(...f.x)
      const z = new Vector3(...f.z)
      const facing = new Vector3().crossVectors(x, z)
      place(picture, new Matrix4().makeBasis(x, z, facing).setPosition(new Vector3(...f.c).addScaledVector(facing, 0.012)))
      picture.name = name
      picture.layers.enable(REFLECTED)
      pictures.push(picture)
      group.add(picture)
    }
    scene.updateMatrixWorld(true)
    hall = { id, group, around }
  }

  // ---- reflections: the scene is drawn once more, upside down, below the floor
  const mirrorCamera = new PerspectiveCamera()
  mirrorCamera.matrixAutoUpdate = false
  mirrorCamera.matrixWorldAutoUpdate = false
  mirrorCamera.layers.set(REFLECTED)
  const flip = new Matrix4()
  const clip = new Vector4()
  const corner = new Vector4()
  const floorPlane = new Plane()
  const black = new Color(0x000000)

  function drawMirror(gl, world, camera, height, size) {
    if (mirror.width !== size.x || mirror.height !== size.y) mirror.setSize(size.x, size.y)
    // Mirroring the camera twice (once up-down, once left-right) keeps triangles facing the right way.
    flip.set(1, 0, 0, 0, 0, -1, 0, 2 * height, 0, 0, 1, 0, 0, 0, 0, 1)
    mirrorCamera.matrixWorld.copy(flip).multiply(camera.matrixWorld).multiply(new Matrix4().makeScale(1, -1, 1))
    mirrorCamera.matrixWorldInverse.copy(mirrorCamera.matrixWorld).invert()
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix)
    mirrorCamera.projectionMatrix.elements[9] *= -1
    shared.uTextureMatrix.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(mirrorCamera.projectionMatrix)
      .multiply(mirrorCamera.matrixWorldInverse)
    // Cut away everything below the floor by moving the near plane onto it.
    floorPlane.set(new Vector3(0, 1, 0), -height - 0.02).applyMatrix4(mirrorCamera.matrixWorldInverse)
    clip.set(floorPlane.normal.x, floorPlane.normal.y, floorPlane.normal.z, floorPlane.constant)
    const p = mirrorCamera.projectionMatrix
    corner.set((Math.sign(clip.x) + p.elements[8]) / p.elements[0], (Math.sign(clip.y) + p.elements[9]) / p.elements[5], -1, (1 + p.elements[10]) / p.elements[14])
    clip.multiplyScalar(2 / clip.dot(corner))
    p.elements[2] = clip.x
    p.elements[6] = clip.y
    p.elements[10] = clip.z + 1
    p.elements[14] = clip.w
    mirrorCamera.projectionMatrixInverse.copy(p).invert()

    const eye = shared.uEye.value.clone()
    shared.uEye.value.z = 2 * height - eye.z
    shared.uLinear.value = 1
    shared.uMirrorOn.value = 0
    shared.uMirror.value = null
    gl.setRenderTarget(mirror)
    gl.setClearColor(black, 1)
    gl.clear()
    gl.render(world, mirrorCamera)
    gl.setRenderTarget(null)
    shared.uMirror.value = mirror.texture
    shared.uLinear.value = 0
    shared.uEye.value.copy(eye)
  }

  const world = new Group()
  world.add(sky, scene)
  world.matrixAutoUpdate = false
  scene.updateMatrixWorld(true)

  const turn = (pair, left, right) => {
    for (const hinge of pair.L) hinge.rotation.z = MathUtils.degToRad(left)
    for (const hinge of pair.R) hinge.rotation.z = MathUtils.degToRad(right)
  }
  const ease = (x) => MathUtils.smootherstep(x, 0, 1)

  return {
    world,
    layout,
    pictures,
    shared,
    loadHall,
    detail,
    /** 0 closed, 1 open. The estate behind stays undrawn until the doors move. */
    setGate(amount) {
      turn(gateDoors, 96 * ease((amount - 0.06) / 0.94), -96 * ease(amount / 0.95))
      inner.visible = amount > 0.004
    },
    setDoors(id, amount) {
      turn(doorsOf[id], 95 * ease((amount - 0.08) / 0.92), -95 * ease(amount / 0.94))
      if (hall?.id === id) hall.group.visible = amount > 0.004
    },
    /** inside: 0 garden, 1 hall. Changes the surroundings, brightness and mirror height. */
    update({ time, eye, inside, mirrorLevel }) {
      shared.uTime.value = time
      shared.uEye.value.set(eye.x, -eye.z, eye.y)
      shared.uExposure.value = 2 ** (-0.32 * inside)
      shared.uEnv.value = inside > 0.5 && hall ? hall.around : eye.z > -1 ? forecourt : garden
      shared.uMirrorHeight.value = mirrorLevel
      sky.position.copy(eye)
      detail.update(shared.uEye.value, inside > 0.5)
      sortPosts(shared.uEye.value)
    },
    drawMirror,
    mirrorOn(on) {
      shared.uMirrorOn.value = on ? 1 : 0
    },
    setVideo(texture) {
      const screen = pictures.find((p) => p.name === 'Cinema' || p.name === 'Screen')
      if (!screen) return
      screen.userData.still ??= screen.material.uniforms.uMap.value
      screen.material.uniforms.uMap.value = texture ?? screen.userData.still
    },
    dispose() {
      mirror.dispose()
      world.traverse((o) => {
        o.geometry?.dispose()
        o.material?.dispose()
      })
    },
  }
}

function haloGeometry(layout) {
  const points = [...layout.glows, ...layout.lanterns.map(([x, y]) => [x, y, 0.62, 1.15])]
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points.flatMap(([x, y, z]) => [x, y, z])), 3))
  geometry.setAttribute('aSize', new BufferAttribute(new Float32Array(points.map((p) => p[3])), 1))
  return geometry
}

/** Drops for both fountains: a ring of 16 jets, the overflowing bowl and a centre plume. */
function sprayGeometry(density) {
  const start = []
  const thrown = []
  const life = []
  const random = mulberry(5)
  const drop = (p, v, seconds) => {
    start.push(...p)
    thrown.push(...v)
    life.push(seconds, random())
  }
  const spread = (amount) => (random() - 0.5) * 2 * amount
  for (const cx of POOLS) {
    const cy = 11
    for (let jet = 0; jet < 16; jet++) {
      const a = ((jet + 0.5) / 16) * Math.PI * 2
      for (let i = 0; i < 130 * density; i++) {
        drop(
          [cx + 2.75 * Math.cos(a), cy + 2.75 * Math.sin(a), 0.14],
          [-1.25 * Math.cos(a) + spread(0.05), -1.25 * Math.sin(a) + spread(0.05), 3.4 + spread(0.16), 0.42],
          1.25,
        )
      }
    }
    for (let i = 0; i < 1300 * density; i++) {
      const a = (Math.floor(random() * 20) / 20) * Math.PI * 2 + spread(0.03)
      drop([cx + 0.9 * Math.cos(a), cy + 0.9 * Math.sin(a), 1.56], [0.38 * Math.cos(a), 0.38 * Math.sin(a), 1.3, -1.06], 0.7)
    }
    for (let i = 0; i < 420 * density; i++) {
      const a = random() * Math.PI * 2
      const r = random() * 0.32
      drop([cx, cy, 1.54], [r * Math.cos(a), r * Math.sin(a), 5.4 + spread(0.5), 0], 1.15)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(start), 3))
  geometry.setAttribute('aThrow', new BufferAttribute(new Float32Array(thrown), 4))
  geometry.setAttribute('aLife', new BufferAttribute(new Float32Array(life), 2))
  return geometry
}

function mulberry(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
