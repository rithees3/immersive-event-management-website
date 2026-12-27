import {
  Data3DTexture,
  DataArrayTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  LoadingManager,
  RepeatWrapping,
  RGBAFormat,
  RGFormat,
  SRGBColorSpace,
  TextureLoader,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export const GARDEN = `${import.meta.env.BASE_URL}garden/`

const manager = new LoadingManager()
const textures = new TextureLoader(manager)
const models = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)

/** Some preview hosts only serve text and pictures, so `scripts/build-preview.mjs` stores the models as text. */
const AS_TEXT = import.meta.env.VITE_MODELS_AS_TEXT === 'true'

export async function loadBytes(name) {
  const response = await fetch(GARDEN + (AS_TEXT ? `${name}.json` : name))
  if (!response.ok) throw new Error(`${name}: ${response.status}`)
  if (!AS_TEXT) return response.arrayBuffer()
  const text = atob(await response.json())
  const bytes = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i)
  return bytes.buffer
}

export const loadModel = async (name) => models.parseAsync(await loadBytes(`${name}.glb`), GARDEN)

export async function loadTexture(name, { srgb = false, repeat = false, upright = false } = {}) {
  const texture = await textures.loadAsync(GARDEN + name)
  if (srgb) texture.colorSpace = SRGBColorSpace
  if (upright) texture.flipY = false
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 4
  return texture
}

async function pixels(name, size) {
  const image = await textures.loadAsync(GARDEN + name).then((t) => t.image)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, size, size)
  return context.getImageData(0, 0, size, size).data
}

/** The photographed layers, in the order of the layer numbers in surfaces.js. */
const LAYERS = ['paving', 'limestone', 'oak', 'linen', 'jute', 'bark', 'wicker']

function layered(data, size, format) {
  const texture = new DataArrayTexture(data, size, size, LAYERS.length)
  texture.format = format
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.anisotropy = 4
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

/** Colour with roughness in alpha, and the slope of the surface, for every layer. */
export async function loadStone({ small }) {
  const size = small ? 512 : 1024
  const area = size * size
  const colour = new Uint8Array(area * 4 * LAYERS.length)
  const slope = new Uint8Array(area * 2 * LAYERS.length)
  await Promise.all(
    LAYERS.map(async (name, layer) => {
      const [photo, relief] = await Promise.all([pixels(`${name}.webp`, size), pixels(`${name}_relief.webp`, size)])
      const c = area * 4 * layer
      const s = area * 2 * layer
      colour.set(photo, c)
      for (let i = 0; i < area; i++) {
        colour[c + i * 4 + 3] = relief[i * 4 + 2]
        slope[s + i * 2] = relief[i * 4]
        slope[s + i * 2 + 1] = relief[i * 4 + 1]
      }
    }),
  )
  const stone = layered(colour, size, RGBAFormat)
  stone.colorSpace = SRGBColorSpace
  return { stone, relief: layered(slope, size, RGFormat) }
}

/** Blender's own colour response, sampled at 33 steps per channel. */
export async function loadColourResponse() {
  const buffer = await loadBytes('response.bin')
  const source = new Uint16Array(buffer)
  const size = 33
  const data = new Uint16Array(size ** 3 * 4)
  const one = DataUtils.toHalfFloat(1)
  for (let i = 0; i < size ** 3; i++) {
    for (let k = 0; k < 3; k++) data[i * 4 + k] = DataUtils.toHalfFloat(source[i * 3 + k] / 65535)
    data[i * 4 + 3] = one
  }
  const texture = new Data3DTexture(data, size, size, size)
  texture.format = RGBAFormat
  texture.type = HalfFloatType
  texture.minFilter = texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

