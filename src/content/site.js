// All business content lives here, so it can be replaced without touching 3D code.
// Everything is a placeholder until the real content arrives. `null` means "not
// supplied yet": the interface must hide that item, never show an invented value.
export const site = {
  name: null,
  logo: null,
  contact: { whatsapp: null, phone: null, email: null },
}

// Order along the pathway. Each event gets its own Mahal, with room for 10 photos and 10
// videos. Item 1 fills frame 01, item 2 fills frame 02, and so on. Shapes:
//   photo: { src, alt, caption }
//   video: { src, poster, title }
export const events = [
  { id: 'engagement', title: 'Engagement', photos: [], videos: [] },
  { id: 'reception', title: 'Reception', photos: [], videos: [] },
  { id: 'wedding', title: 'Wedding Functions', photos: [], videos: [] },
  { id: 'corporate', title: 'Corporate Events', photos: [], videos: [] },
  { id: 'birthday', title: 'Birthday Functions', photos: [], videos: [] },
  { id: 'social', title: 'Social Celebrations', photos: [], videos: [] },
]
