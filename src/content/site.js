// All business content lives here, so it can be replaced without touching 3D code.
// Everything is a placeholder until the real content arrives. `null` means "not
// supplied yet": the interface must hide that item, never show an invented value.
const client = Object.values(import.meta.glob('./media.js', { eager: true }))[0] ?? {}
const { brand = {}, media = {} } = client

export const site = {
  name: 'Angelin Wedding Planner',
  logo: brand.logo ? import.meta.env.BASE_URL + brand.logo : null,
  contact: { whatsapp: null, phone: null, email: null },
}

// The gallery holds all photos and videos and shows them on the LED screen. Shapes:
//   photo: { src, alt, title, caption }
//   video: { src, poster, title }
// The repository is public, so client photos and videos are listed in `media.js`, which Git
// ignores, and stored in `public/media/`. That file may group them in any way:
//   export const media = { wedding: { photos: [], videos: [] }, ... }
//   export const brand = { logo: 'media/brand/logo.json' }   outlines of the logo, or left out
const atBase = (item) => ({
  ...item,
  src: import.meta.env.BASE_URL + item.src,
  ...(item.poster && { poster: import.meta.env.BASE_URL + item.poster }),
})
const all = (kind) => Object.values(media).flatMap((group) => (group[kind] ?? []).map(atBase))

export const gallery = { photos: all('photos'), videos: all('videos') }

// Our Services: { title, text } for each service the owner supplies.
export const services = []
