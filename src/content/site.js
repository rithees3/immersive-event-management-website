// All business content lives here, so it can be replaced without touching 3D code.
// Everything is a placeholder until the real content arrives. `null` means "not
// supplied yet": the interface must hide that item, never show an invented value.
export const site = {
  name: 'Angelin Wedding Planner',
  logo: null,
  contact: { whatsapp: null, phone: null, email: null },
}

// Order along the pathway. Each event gets its own Mahal, with room for 10 photos and 10
// videos. Item 1 fills frame 01, item 2 fills frame 02, and so on. Shapes:
//   photo: { src, alt, caption }
//   video: { src, poster, title }
// The repository is public, so client photos and videos are listed in `media.js`, which Git
// ignores, and stored in `public/media/`. Without that file every frame shows its placeholder.
const media = Object.values(import.meta.glob('./media.js', { eager: true, import: 'media' }))[0] ?? {}
const atBase = (item) => ({
  ...item,
  src: import.meta.env.BASE_URL + item.src,
  ...(item.poster && { poster: import.meta.env.BASE_URL + item.poster }),
})

const list = [
  { id: 'engagement', title: 'Engagement', photos: [], videos: [] },
  { id: 'reception', title: 'Reception', photos: [], videos: [] },
  { id: 'wedding', title: 'Wedding Functions', photos: [], videos: [] },
  { id: 'corporate', title: 'Corporate Events', photos: [], videos: [] },
  { id: 'birthday', title: 'Birthday Functions', photos: [], videos: [] },
  { id: 'social', title: 'Social Celebrations', photos: [], videos: [] },
]

export const events = list.map((event) => ({
  ...event,
  photos: [...event.photos, ...(media[event.id]?.photos ?? [])].map(atBase),
  videos: [...event.videos, ...(media[event.id]?.videos ?? [])].map(atBase),
}))
