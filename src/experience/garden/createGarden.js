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
import { GARDEN, loadBytes, loadColourResponse, loadModel, loadStone, loadTexture } from './loadAssets.js'
import { createLogo } from './logo.js'
import { createGrass, createPlants } from './plants.js'
import * as shaders from './shaders.js'
import { createSurfaceTable } from './surfaces.js'

/** Parts of the garden, each stored in three versions: hi, lo and far. */
const AREAS = ['gate', 'wall', 'arch', 'stage', 'screen', 'pergola', 'dining', 'lounge_left', 'lounge_right', 'services', 'trees']
/** Layer 1 is what the polished paving and the stage floor reflect. */
const REFLECTED = 1
/** How far the gate stands open, in degrees. The models are stored in this position. */
const GATE_OPEN = 84

/**
 * Builds the garden venue and returns the few controls the page needs. Everything sits in one
 * group that turns Blender's axes (z up) into Three.js axes (y up).
 */
export async function createGarden({ onProgress, small = false, logo = null }) {
  // The visit starts with the far versions. Nearer ones follow in the background.
  const first = ['ground', 'gate_lo', ...AREAS.map((name) => `${name}_far`)]
  let done = 0
  const total = first.length + 12
  const track = (promise) =>
    promise.then((value) => {
      onProgress(++done / total)
      return value
    })

  const [layout, { stone, relief }, response, ground, plantMap, plantRelief, lawnMap, skyMap, around, plantList, blooms, outlines, ...files] = await Promise.all(
    [
      fetch(`${GARDEN}layout.json`).then((r) => r.json()),
      loadStone({ small }),
      loadColourResponse(),
      loadTexture('ground_light.jpg'),
      loadTexture(small ? 'plants_small.webp' : 'plants.webp', { srgb: true }),
      loadTexture('plants_relief.webp'),
      loadTexture('lawn.jpg', { srgb: true, repeat: true }),
      loadTexture('sky.jpg'),
      loadTexture('around.jpg'),
      loadBytes('plants.bin'),
      fetch(`${GARDEN}blooms.json`).then((r) => r.json()),
      // The garden also opens without the client's logo.
      logo ? fetch(logo).then((r) => r.json()).catch(() => null) : null,
      ...first.map(loadModel),
    ].map((item) => track(Promise.resolve(item))),
  )
  for (const map of [skyMap, around]) map.wrapS = RepeatWrapping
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
    uRelief: { value: relief },
    uLeafRelief: { value: plantRelief },
    uGround: { value: ground },
    uEnv: { value: around },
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
  const place = (object, matrix) => {
    object.matrixAutoUpdate = false
    object.matrix.copy(matrix)
    return object
  }
  const matrixOf = (rows) => new Matrix4().set(...rows.flat())

  /** Turns one stored model into a mesh, keeping its own hinge when it is a gate leaf. */
  const solid = (node, isGround = false) => {
    const local = new Matrix4().compose(node.position, node.quaternion, node.scale)
    const mesh = new Mesh(
      node.geometry,
      material(shaders.solidVertex, shaders.solidFragment, { uLocal: { value: local } }, {
        side: DoubleSide,
        vertexColors: true,
        defines: isGround ? { GROUND: 1 } : {},
      }),
    )
    place(mesh, local)
    mesh.name = node.name
    if (isGround) mesh.renderOrder = 0.2
    const hinge = new Group()
    hinge.add(mesh)
    const holder = place(new Group(), node.userData.m ? matrixOf(node.userData.m) : new Matrix4())
    holder.add(hinge)
    holder.userData.hinge = hinge
    return holder
  }
  const meshesIn = (root) => {
    const list = []
    root.traverse((o) => o.isMesh && list.push(o))
    return list
  }

  const detail = createDetail({ loadModel, reflected: REFLECTED })
  const gate = { L: [], R: [] }
  for (const name of AREAS) {
    const add = (version, root) => {
      const holder = new Group()
      for (const node of meshesIn(root)) {
        const built = solid(node)
        holder.add(built)
        const leaf = /Door_([LR])$/.exec(node.name)
        if (!leaf) continue
        const { hinge } = built.userData
        hinge.rotation.copy(gate[leaf[1]][0]?.rotation ?? hinge.rotation)
        gate[leaf[1]].push(hinge)
      }
      scene.add(holder)
      scene.updateMatrixWorld(true)
      return holder
    }
    detail.add(name, add, { ...(name === 'gate' && { lo: model.gate_lo }), far: model[`${name}_far`] })
  }

  // Paving, lawn, grass, plants
  for (const node of meshesIn(model.ground)) scene.add(solid(node, true))
  const lawn = new Mesh(new PlaneGeometry(28.4, 26.4), material(shaders.pictureVertex, shaders.lawnFragment, { uMap: { value: lawnMap } }))
  lawn.position.set(0, 31, 0.012)
  lawn.renderOrder = 0.15
  scene.add(lawn)
  const grass = createGrass({ material, map: lawnMap })
  scene.add(grass.mesh)
  const plants = createPlants({ buffer: plantList, blooms, map: plantMap, material, reflected: REFLECTED })
  scene.add(...plants.meshes)

  // The LED screen
  const screen = new Mesh(
    new PlaneGeometry(5.4, 3),
    material(shaders.pictureVertex, shaders.screenFragment, { uMap: { value: null }, uShow: { value: 0 } }),
  )
  place(
    screen,
    matrixOf(layout.screen).multiply(new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, -0.106, 2.6)),
  )
  screen.layers.enable(REFLECTED)
  scene.add(screen)

  const sky = new Mesh(
    new SphereGeometry(10, 48, 24),
    material(shaders.skyVertex, shaders.skyFragment, { uSky: { value: skyMap } }, { side: BackSide, depthWrite: false }),
  )
  sky.frustumCulled = false
  // Last of the solid things, so only the open sky is painted
  sky.renderOrder = 0.5
  sky.layers.enable(REFLECTED)

  const halo = new Points(haloGeometry(layout.glows), material(shaders.haloVertex, shaders.haloFragment, {}, {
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

  const emblem = outlines && createLogo(outlines, material)
  if (emblem) scene.add(emblem.group)

  // ---- reflections: the scene is drawn once more, upside down, below the floor
  const mirrorCamera = new PerspectiveCamera()
  mirrorCamera.matrixAutoUpdate = false
  mirrorCamera.matrixWorldAutoUpdate = false
  mirrorCamera.layers.set(REFLECTED)
  const flip = new Matrix4()
  const turnOver = new Matrix4().makeScale(1, -1, 1)
  const clip = new Vector4()
  const corner = new Vector4()
  const floorPlane = new Plane()
  const up = new Vector3(0, 1, 0)
  const horizon = new Color(0x000000)
  const keptEye = new Vector3()

  function drawMirror(gl, world, camera, height, size) {
    if (mirror.width !== size.x || mirror.height !== size.y) mirror.setSize(size.x, size.y)
    // Mirroring the camera twice (once up-down, once left-right) keeps triangles facing the right way.
    flip.set(1, 0, 0, 0, 0, -1, 0, 2 * height, 0, 0, 1, 0, 0, 0, 0, 1)
    mirrorCamera.matrixWorld.copy(flip).multiply(camera.matrixWorld).multiply(turnOver)
    mirrorCamera.matrixWorldInverse.copy(mirrorCamera.matrixWorld).invert()
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix)
    mirrorCamera.projectionMatrix.elements[9] *= -1
    shared.uTextureMatrix.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(mirrorCamera.projectionMatrix)
      .multiply(mirrorCamera.matrixWorldInverse)
    // Cut away everything below the floor by moving the near plane onto it.
    floorPlane.set(up, -height - 0.02).applyMatrix4(mirrorCamera.matrixWorldInverse)
    clip.set(floorPlane.normal.x, floorPlane.normal.y, floorPlane.normal.z, floorPlane.constant)
    const p = mirrorCamera.projectionMatrix
    corner.set((Math.sign(clip.x) + p.elements[8]) / p.elements[0], (Math.sign(clip.y) + p.elements[9]) / p.elements[5], -1, (1 + p.elements[10]) / p.elements[14])
    clip.multiplyScalar(2 / clip.dot(corner))
    p.elements[2] = clip.x
    p.elements[6] = clip.y
    p.elements[10] = clip.z + 1
    p.elements[14] = clip.w
    mirrorCamera.projectionMatrixInverse.copy(p).invert()

    keptEye.copy(shared.uEye.value)
    shared.uEye.value.z = 2 * height - keptEye.z
    shared.uLinear.value = 1
    shared.uMirrorOn.value = 0
    shared.uMirror.value = null
    gl.setRenderTarget(mirror)
    gl.setClearColor(horizon, 1)
    gl.clear()
    gl.render(world, mirrorCamera)
    gl.setRenderTarget(null)
    shared.uMirror.value = mirror.texture
    shared.uLinear.value = 0
    shared.uEye.value.copy(keptEye)
  }

  const world = new Group()
  world.add(sky, scene)
  world.matrixAutoUpdate = false
  scene.updateMatrixWorld(true)

  return {
    world,
    layout,
    screen,
    shared,
    detail,
    emblem,
    /** 0 closed, 1 open */
    setGate(amount) {
      const left = GATE_OPEN * (1 - MathUtils.smootherstep(amount, 0, 1))
      for (const hinge of gate.L) hinge.rotation.z = -MathUtils.degToRad(left)
      for (const hinge of gate.R) hinge.rotation.z = MathUtils.degToRad(left)
    },
    update({ time, eye, mirrorLevel, limits }) {
      shared.uTime.value = time
      shared.uEye.value.set(eye.x, -eye.z, eye.y)
      shared.uMirrorHeight.value = mirrorLevel
      sky.position.copy(eye)
      detail.update(shared.uEye.value)
      plants.update(shared.uEye.value, limits)
      grass.update(shared.uEye.value, limits.grass)
    },
    drawMirror,
    mirrorOn(on) {
      shared.uMirrorOn.value = on ? 1 : 0
    },
    /** Puts a picture or video on the LED screen. `null` brings back the silk waves. */
    show(texture) {
      const { uMap, uShow } = screen.material.uniforms
      uMap.value = texture
      uShow.value = texture ? 1 : 0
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

function haloGeometry(points) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points.flatMap(([x, y, z]) => [x, y, z])), 3))
  geometry.setAttribute('aSize', new BufferAttribute(new Float32Array(points.map((p) => p[3])), 1))
  return geometry
}
