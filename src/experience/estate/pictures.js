import { CanvasTexture, NoColorSpace } from 'three'

/** Frame names look like Photo_03 or Video_10, and in Our Services Display_03, Name_03 or Screen. */
export const parseFrame = (name) => {
  const [kind, number] = name.split('_')
  return { kind: kind.toLowerCase(), index: Number(number ?? 1) - 1 }
}

const NOTES = {
  photo: 'Your photo goes here',
  video: 'Your video goes here',
  cinema: 'It plays here',
  display: 'Your service goes here',
  screen: 'It plays here',
}
const title = (kind, index) =>
  ({ cinema: 'Choose a video', screen: 'Your company film', display: `Service ${index + 1}` })[kind] ??
  `${kind === 'video' ? 'Video' : 'Photo'} ${index + 1}`

/** The dark plate under an alcove, with the name of its service in gold. */
function drawPlate(text) {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 128
  const c = canvas.getContext('2d')
  c.fillStyle = '#1b0f0c'
  c.fillRect(0, 0, 768, 128)
  c.strokeStyle = c.fillStyle = '#f3dcae'
  c.lineWidth = 3
  c.strokeRect(9, 9, 750, 110)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '58px Georgia, serif'
  c.fillText(text, 384, 68, 700)
  return canvas
}

/**
 * Until the owner supplies media, every frame says what will hang there. It never shows an
 * invented event picture.
 */
export function drawPlaceholder(kind, index, width = 780, height = 1040) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')
  const video = kind !== 'photo' && kind !== 'display'
  const fill = c.createRadialGradient(width / 2, height * 0.42, 10, width / 2, height / 2, Math.max(width, height) * 0.75)
  const [inner, outer] = video ? ['#5a2a2b', '#24100f'] : ['#f0e4cf', '#c9b38f']
  fill.addColorStop(0, inner)
  fill.addColorStop(1, outer)
  c.fillStyle = fill
  c.fillRect(0, 0, width, height)
  const ink = video ? '#f3dcae' : '#5b3a22'
  c.strokeStyle = ink
  c.fillStyle = ink
  c.lineWidth = 3
  const edge = Math.min(width, height) * 0.055
  c.strokeRect(edge, edge, width - edge * 2, height - edge * 2)
  c.textAlign = 'center'
  const unit = Math.min(width, height)
  if (video) {
    const r = unit * 0.13
    const y = height * 0.42
    c.beginPath()
    c.arc(width / 2, y, r, 0, Math.PI * 2)
    c.stroke()
    c.beginPath()
    c.moveTo(width / 2 - r * 0.32, y - r * 0.5)
    c.lineTo(width / 2 - r * 0.32, y + r * 0.5)
    c.lineTo(width / 2 + r * 0.55, y)
    c.fill()
  } else {
    c.font = `${unit * 0.34}px Georgia, serif`
    c.fillText(String(index + 1), width / 2, height * 0.5)
  }
  c.font = `${unit * 0.085}px Georgia, serif`
  c.fillText(title(kind, index), width / 2, height * (video ? 0.72 : 0.66))
  c.font = `${unit * 0.05}px Georgia, serif`
  c.fillText(NOTES[kind], width / 2, height * (video ? 0.82 : 0.73))
  return canvas
}

const SIZES = { photo: [576, 768], display: [768, 960] }

function firstPicture(kind, index, item) {
  const canvas = kind === 'name' ? drawPlate(item?.title ?? title('display', index)) : drawPlaceholder(kind, index, ...(SIZES[kind] ?? [1024, 576]))
  const texture = new CanvasTexture(canvas)
  // The picture shader writes screen colours directly, so no conversion is wanted here.
  texture.colorSpace = NoColorSpace
  texture.anisotropy = 4
  return texture
}

/** Fills the canvas without stretching, as a print cut to its frame. */
function drawCover(context, image, width, height) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
  const w = image.naturalWidth * scale
  const h = image.naturalHeight * scale
  context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
}

function drawPlayMark(c, width, height) {
  const r = height * 0.13
  const x = width / 2
  const y = height / 2
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fillStyle = 'rgb(29 15 18 / 0.6)'
  c.fill()
  c.lineWidth = 4
  c.strokeStyle = c.fillStyle = '#f3dcae'
  c.stroke()
  c.beginPath()
  c.moveTo(x - r * 0.32, y - r * 0.5)
  c.lineTo(x - r * 0.32, y + r * 0.5)
  c.lineTo(x + r * 0.55, y)
  c.fill()
}

/** Makes the picture for a frame: the owner's photo or video cover, or the placeholder. */
export const createPictures = ({ photos, videos }) => (name) => {
  const { kind, index } = parseFrame(name)
  const item = ['photo', 'display', 'name'].includes(kind) ? photos[index] : kind === 'cinema' ? null : videos[index]
  const texture = firstPicture(kind, index, item)
  const source = kind === 'name' ? null : kind === 'photo' || kind === 'display' ? item?.src : item?.poster
  if (source) {
    const image = new Image()
    image.onload = () => {
      const canvas = texture.image
      const context = canvas.getContext('2d')
      drawCover(context, image, canvas.width, canvas.height)
      if (kind === 'video' || kind === 'screen') drawPlayMark(context, canvas.width, canvas.height)
      texture.needsUpdate = true
    }
    image.src = source
  }
  return texture
}
