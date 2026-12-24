import { CanvasTexture, NoColorSpace } from 'three'

/** Frame names in the hall look like Photo_03 or Video_10. */
export const parseFrame = (name) => {
  const [kind, number] = name.split('_')
  return { kind: kind.toLowerCase(), index: Number(number ?? 1) - 1 }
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
  const video = kind !== 'photo'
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
  c.fillText(kind === 'cinema' ? 'Choose a video' : `${video ? 'Video' : 'Photo'} ${index + 1}`, width / 2, height * (video ? 0.72 : 0.66))
  c.font = `${unit * 0.05}px Georgia, serif`
  c.fillText(kind === 'cinema' ? 'It plays here' : `Your ${video ? 'video' : 'photo'} goes here`, width / 2, height * (video ? 0.82 : 0.73))
  return canvas
}

function placeholderTexture(name) {
  const { kind, index } = parseFrame(name)
  const wide = kind !== 'photo'
  const texture = new CanvasTexture(wide ? drawPlaceholder(kind, index, 1024, 576) : drawPlaceholder(kind, index, 576, 768))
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
  const texture = placeholderTexture(name)
  const { kind, index } = parseFrame(name)
  const item = kind === 'photo' ? photos[index] : kind === 'video' ? videos[index] : null
  const source = kind === 'photo' ? item?.src : item?.poster
  if (source) {
    const image = new Image()
    image.onload = () => {
      const canvas = texture.image
      const context = canvas.getContext('2d')
      drawCover(context, image, canvas.width, canvas.height)
      if (kind === 'video') drawPlayMark(context, canvas.width, canvas.height)
      texture.needsUpdate = true
    }
    image.src = source
  }
  return texture
}
