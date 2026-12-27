import { CanvasTexture, NoColorSpace } from 'three'

/** Until the owner supplies media, an empty place shows a plain picture or play sign. It never shows an invented event picture. */
export function drawPlaceholder(kind, width = 1200, height = 675) {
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
  const y = height / 2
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
    const w = unit * 0.2
    c.strokeRect(width / 2 - w, y - w * 0.7, w * 2, w * 1.4)
    c.beginPath()
    c.moveTo(width / 2 - w, y + w * 0.45)
    c.lineTo(width / 2 - w * 0.35, y - w * 0.1)
    c.lineTo(width / 2 + w * 0.1, y + w * 0.3)
    c.lineTo(width / 2 + w * 0.45, y)
    c.lineTo(width / 2 + w, y + w * 0.45)
    c.stroke()
  }
  return canvas
}

const WIDTH = 1280
const HEIGHT = 711

/** A photo for the LED screen, whole and centred, with a blurred copy filling the sides. */
export function createScreenPicture(item) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const c = canvas.getContext('2d')
  c.drawImage(drawPlaceholder('photo', WIDTH, HEIGHT), 0, 0)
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
