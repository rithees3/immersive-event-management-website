# Architecture

A 3D garden fills the page and the visitor walks through it. Buttons and galleries are
normal HTML on top.

| Path | Purpose |
|---|---|
| `index.html` | Shows a picture of the entrance until the live garden has drawn |
| `src/App.jsx` | Loads the 3D code separately from the page |
| `src/experience/Experience.jsx` | The page: welcome, tools, gallery, tour switch |
| `src/experience/GardenScene.jsx` | Mouse, touch and keys, the camera and the drawing loop |
| `src/experience/garden/` | Builds and draws the garden |
| `src/experience/walk/` | Floor heights, collision, path finding, the visitor's movement and the places |
| `src/interface/` | Icons, gallery strip, photo viewer and video player |
| `src/content/site.js` | Business content. Missing content stays empty |
| `public/garden/` | Models, stored light and pictures |
| `scripts/build-preview.mjs` | Builds the private preview page |
| `scripts/check-walk.mjs` | Tests walking and collision without a browser |

## Walking

- `walk/grounds.js` knows where a visitor can stand. Obstacles are circles and turned boxes from
  `layout.json`. They push the visitor out sideways, so walking into a sofa slides along it. A
  rise of more than 24 cm cannot be climbed, so the stage is reached by its steps.
- On a phone, a tap walks to that spot, a finger held still walks ahead and steers by moving, and a
  drag looks around. A tap on the sky or a wall walks that way.
- Clicks, places and the tour all use the same path finder, so nothing moves the
  visitor through an object. Speed and turning build up and die away. There are no jumps.
- `walk/places.js` lists the places, their labels and the tour route.
- `npm run check:walk` walks between all places, along the tour and in 400 random
  directions, and reports any step into an object.

## How the garden is drawn

- Cycles calculates the evening light at every corner of every model, for the sky and the lamps
  separately. The square root of the light, divided by 8, is the vertex colour, and its alpha
  darkens the creases. `_dir` stores the main direction of that light, so the relief of the photographs
  and the cloth reacts to it. The ground uses one picture, `ground_light.jpg`.
- One shader draws all solid surfaces. `garden/surfaces.js` gives each its colour, shine and
  photograph, in the same order as `surfaces.json` of the model scripts.
- `loadAssets.js` lists the seven photographed layers. Each has a colour file and a `_relief` file
  (slope and roughness).
- `plants.bin` holds 44,000 leaf clusters, strands and flowers with their own light. Leaves are
  cards with their own relief. The nearest flowers have real petals. Grass blades follow the visitor.
- `garden/logo.js` turns the logo outlines into solid gold in front of the closed gate and moves them.
  It shows only when `media.js` names the outlines file.
- `response.bin` is Blender's colour response. Polished floors draw the scene a second time from
  below. The LED screen shows a photo, a video or moving silk waves.
- `garden/detail.js` shows each area in the version its distance needs, and `garden/pace.js`
  adjusts sharpness and detail to the speed of the device.
- In development, `?still=1` stops the drawing loop and
  `window.__garden.show([x, y], [x, y, z])` draws one view.

## Making the garden again

The Blender file and the scripts are in the project files, in `versions/version-2/`. They run in
this order from `/tmp/g`, with Blender's Python: `sky.py`, `layers.py`, `turf.py`, `atlas2.py`, `tint2.py`, `bl.py`, `soft.py`, `garden.py`, `prep.py`,
`orient.py`, `bakeall.sh` (about 25 minutes), `env.py`, then `packall.sh 0.9 1.2`. `logo.py` traces the
logo from the client's picture.

`front.cjs` draws the two entrance pictures, `front-wide.webp` and `front-tall.webp`. Run it again when
the entrance changes.

## Client logo, photos and videos

The repository is public, so client media stays out of Git. `src/content/media.js` lists it and
`public/media/` holds the files. Both are ignored by Git. Without them the gallery shows empty
places.

## Third-party assets

| Asset | Source | Licence |
|---|---|---|
| `marble_01`, `painted_plaster_wall`, `oak_veneer_01`, `rough_linen`, `hessian_230`, `bark_platanus` photographs | [Poly Haven](https://polyhaven.com/textures) | CC0 |
| `belfast_sunset_puresky`, used for the sky and its light | [Poly Haven](https://polyhaven.com/hdris) | CC0 |
| `Chandelier_03`, `sofa_03` models | [Poly Haven](https://polyhaven.com/models) | CC0 |
| `pachira_aquatica_01`, `periwinkle_plant`, `shrub_02`, `shrub_04`, `fern_02`, `tree_small_02`, `island_tree_02`, `searsia_lucida`, used to draw the leaf pictures | [Poly Haven](https://polyhaven.com/models) | CC0 |
| Marcellus and Alegreya Sans fonts | [Fontsource](https://fontsource.org) | SIL Open Font License 1.1 |

Everything else is made for this project.

## Version note

Three.js is fixed at 0.187.0. `postprocessing` 6.39.6 does not accept 0.188 yet.
