import { CanvasTexture, NoColorSpace } from 'three'

const NOTES = { photo: 'Your photo goes here', video: 'Your video goes here' }

/** Until the owner supplies media, an empty place says what will go there. It never shows an invented event picture. */
export function drawPlaceholder(kind, index, width = 1200, height = 675) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')
  const fill = c.createLinearGradient(0, 0, width, height)
  fill.addColorStop(0, '#f3dcd2')
  fill.addColorStop(1, '#c98f8c')
  c.fillStyle = fill
  c.fillRect(0, 0, width, height)
  c.strokeStyle = c.fillStyle = '#4a2226'
  c.lineWidth = 3
  const unit = Math.min(width, height)
  c.strokeRect(unit * 0.06, unit * 0.06, width - unit * 0.12, height - unit * 0.12)
  c.textAlign = 'center'
  const y = height * 0.36
  if (kind === 'video') {
    const r = unit * 0.12
    c.beginPath()
    c.arc(width / 2, y, r, 0, Math.PI * 2)
    c.stroke()
    c.beginPath()
    c.moveTo(width / 2 - r * 0.32, y - r * 0.5)
    c.lineTo(width / 2 - r * 0.32, y + r * 0.5)
    c.lineTo(width / 2 + r * 0.55, y)
    c.fill()
  } else {
    c.font = `${unit * 0.26}px Georgia, serif`
    c.fillText(String(index + 1), width / 2, y + unit * 0.09)
  }
  c.font = `${unit * 0.095}px Georgia, serif`
  c.fillText(`${kind === 'video' ? 'Video' : 'Photo'} ${index + 1}`, width / 2, height * 0.68)
  c.font = `${unit * 0.06}px Georgia, serif`
  c.fillText(NOTES[kind], width / 2, height * 0.79)
  return canvas
}

const WIDTH = 1280
const HEIGHT = 711

/** A photo for the LED screen, whole and centred, with a blurred copy filling the sides. */
export function createScreenPicture(item, index) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const c = canvas.getContext('2d')
  c.drawImage(drawPlaceholder('photo', index, WIDTH, HEIGHT), 0, 0)
  const texture = new CanvasTexture(canvas)
  // The screen shader writes screen colours directly, so no conversion is wanted here.
  texture.colorSpace = NoColorSpace
  texture.anisotropy = 4
  if (item) {
    const image = new Image()
    image.onload = () => {
      const draw = (scale) => {
        const w = image.naturalWidth * scale
        const h = image.naturalHeight * scale
        c.drawImage(image, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h)
      }
      c.filter = 'blur(28px) brightness(0.6)'
      draw(Math.max(WIDTH / image.naturalWidth, HEIGHT / image.naturalHeight) * 1.1)
      c.filter = 'none'
      draw(Math.min(WIDTH / image.naturalWidth, HEIGHT / image.naturalHeight))
      texture.needsUpdate = true
    }
    image.src = item.src
  }
  return texture
}
