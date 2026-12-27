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

async function pixels(name) {
  const image = await textures.loadAsync(GARDEN + name).then((t) => t.image)
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, image.width, image.height)
}

/** Marble, sandstone, teak and linen in one array. Colour in RGB, roughness in alpha. */
export async function loadStone() {
  const [rough, ...colours] = await Promise.all(
    ['rough.jpg', 'marble.jpg', 'sandstone.jpg', 'teak.jpg', 'linen.jpg'].map(pixels),
  )
  const { width, height } = rough
  const data = new Uint8Array(width * height * 4 * colours.length)
  colours.forEach((colour, layer) => {
    const start = width * height * 4 * layer
    data.set(colour.data, start)
    for (let i = 0; i < width * height; i++) data[start + i * 4 + 3] = layer < 3 ? rough.data[i * 4 + layer] : colour.data[i * 4 + 1]
  })
  const texture = new DataArrayTexture(data, width, height, colours.length)
  texture.format = RGBAFormat
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.anisotropy = 4
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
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

