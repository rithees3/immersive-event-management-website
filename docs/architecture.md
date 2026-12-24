# Architecture

One continuous 3D scene sits behind normal web content. Scrolling moves the camera.

## What exists now

| Path | Purpose |
|---|---|
| `src/App.jsx` | Loads the 3D code separately from the page |
| `src/experience/` | Everything inside the 3D canvas. `SetupCheck.jsx` is temporary |
| `src/config/quality.js` | Desktop and phone rendering levels |
| `src/content/site.js` | Business content and the list of event Mahals. All placeholders |
| `src/lib/gsap.js` | The only place GSAP plugins are registered |
| `scripts/check-skills.mjs` | Checks that the recorded skills are present |

## How the full site will fit together

- **Journey:** one GSAP timeline, driven by ScrollTrigger, sets a single progress value.
  The camera reads it every frame and follows a path. React does not re-render on scroll.
- **Entering a Mahal:** "See Our Works" pauses the scroll, opens the doors and plays a
  separate camera move inside. Leaving returns to the same point on the path.
- **Loading:** the gate loads first. Each Mahal loads as the camera approaches, and each
  interior only when someone enters it.
- **Galleries and enquiry form:** normal HTML over the canvas, so text stays sharp and
  works with keyboards and screen readers.
- **Models:** made in Blender, see [blender-workflow.md](blender-workflow.md). Optimised
  `.glb` files go in `public/models/`. Large Blender source files
  stay out of Git, because GitHub rejects files over 100 MB.

## Version note

Three.js is fixed at 0.187.0. `postprocessing` 6.39.6 does not accept 0.188 yet.
The Three.js skills are written for 0.188, so check an API exists in 0.187 before using it.
A `THREE.Clock` deprecation warning in the browser console comes from React Three Fiber.
