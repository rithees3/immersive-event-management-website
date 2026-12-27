/** Line pictures for the buttons. The page shows no words apart from the two place names. */
const SHAPES = {
  walk: 'M12 20V5M5 12l7-7 7 7',
  tour: 'M8 5.5v13l10.5-6.5z',
  stop: 'M8 6v12M16 6v12',
  reset: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4',
  entrance: 'M4 21V11a8 8 0 0 1 16 0v10M12 3v18M4 21h16M9.5 13v2M14.5 13v2',
  mouse: 'M12 3a5.5 5.5 0 0 0-5.5 5.5v7a5.5 5.5 0 0 0 11 0v-7A5.5 5.5 0 0 0 12 3zM12 7v3.5',
  larger: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
  smaller: 'M20 10h-6V4M14 10l7-7M4 14h6v6M10 14l-7 7',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  picture: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5v.01',
}

export function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={SHAPES[name]} />
    </svg>
  )
}
