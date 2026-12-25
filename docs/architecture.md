# Architecture

One continuous 3D scene sits behind normal web content. Scrolling moves the camera.

## What exists now

| Path | Purpose |
|---|---|
| `src/App.jsx` | Loads the 3D code separately from the page |
| `src/experience/` | The page around the 3D canvas, and `estate/` with everything inside it |
| `src/interface/` | Photo viewer and video player |
| `public/estate/` | Models, stored light and pictures for the website |
| `src/content/site.js` | Business content, the list of Mahals and the services. Missing content stays empty |
| `src/lib/gsap.js` | The only place GSAP plugins are registered |
| `scripts/build-preview.mjs` | Builds the private preview page |
| `scripts/check-skills.mjs` | Checks that the recorded skills are present |

## How the full site will fit together

- **Journey:** one GSAP timeline, driven by ScrollTrigger, sets a single progress value.
  The camera reads it every frame and follows a path. React does not re-render on scroll.
- **Entering a Mahal:** the button of a Mahal beside the visitor pauses the scroll, opens the doors and plays a
  separate camera move inside. Leaving returns to the same point on the path.
- **Loading:** the walk starts with the far versions of the Mahals. Nearer versions load in the
  background, and an interior loads only when someone enters it.
- **Galleries and enquiry form:** normal HTML over the canvas, so text stays sharp and
  works with keyboards and screen readers.
- **Models:** made in Blender, see [blender-workflow.md](blender-workflow.md). Optimised
  `.glb` files are in `public/estate/`, in three
  versions: `_hi`, `_lo` and `_far`. Large Blender source files
  stay out of Git, because GitHub rejects files over 100 MB.

## How the estate is drawn

- Cycles calculates the evening light at every corner of every model. The square root of the
  light, divided by 8, is the vertex colour, and its alpha holds the dirt in the creases.
- One shader draws all stone, wood and metal. A surface table gives each its colour, shine and
  photograph, so a whole Mahal needs only a few draw calls.
- `response.bin` is Blender's own colour response, so the pictures match the approved renders.
- Polished floors and pools draw the scene a second time from below.
- `scene.json` holds each hall's path, door, views, frames and the part of the walk from which it
  can be entered, under `halls`. `estate/createEstate.js` keeps one hall in memory at a time.
- In development, `?still=1&hall=reception` stops the drawing loop and
  `window.__estate.show('videos')` draws one view of that hall for checking.

## Speed

There is one quality, High, and no switch for visitors (owner's decision, 24 December 2026).

- `estate/detail.js` shows each building in the version its distance needs. Reflections always
  use the far version, and a reflection is kept until the camera moves.
- `estate/pace.js` counts pictures a second and quietly adjusts sharpness, reflection size and
  the distances for finer models, so slower devices stay smooth.
- Reading the stone photographs is the largest cost of a picture. Only the paving uses the
  slower, sharper way of reading.
- In development, `?still=1&step=0` to `step=4` draws with one fixed step of `pace.js`.

## Client photos and videos

The repository is public, so client media stays out of Git. `src/content/media.js` lists it and
`public/media/` holds the files. Both are ignored by Git. The working copy is in the project
files, in `integration/estate/media/`. Without it, every frame shows its placeholder.

## Third-party assets

| Asset | Source | Licence |
|---|---|---|
| `marble_01`, `sandstone_blocks_04`, `teak_veneer` stone and wood photographs | [Poly Haven](https://polyhaven.com/textures) | CC0 |
| `belfast_sunset_puresky` sky, used for the clouds and reflections | [Poly Haven](https://polyhaven.com/hdris) | CC0 |

All models and plants are made for this project.

## Version note

Three.js is fixed at 0.187.0. `postprocessing` 6.39.6 does not accept 0.188 yet.
The Three.js skills are written for 0.188, so check an API exists in 0.187 before using it.
A `THREE.Clock` deprecation warning in the browser console comes from React Three Fiber.
