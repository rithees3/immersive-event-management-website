# Blender to Three.js workflow

How the Mahal architecture is made from scratch and delivered to the website.
Status: **draft, waiting for approval.** Nothing is modelled until the owner has supplied
reference images and approved the visual direction in
[visual-quality-plan.md](visual-quality-plan.md).

Versions: Blender 5.3.1, Three.js 0.187.0, Blender Agent Skills 2.1.2.

## What is made where

The rule: if it is solid, carved or still, it is made in Blender. If it moves, glows,
reacts to the visitor or repeats many times, it is controlled in Three.js.

| Element | Blender | Three.js |
|---|---|---|
| Walls, plinths, domes, arches, columns, balconies | Shape, carving, textures | Displays them |
| Stone carving and inlay | High-detail model, baked to textures | Nothing extra |
| Jaali screens | Cut as real openings near the camera, texture cut-outs far away | Light and shadow through them |
| Gate and Mahal doors | Separate leaves with the pivot on the hinge | Opening movement, timed by GSAP |
| Soft shadows and bounced light on buildings | Baked into light maps | Applies the light maps |
| Sun, sky and reflections | Matched while baking | One live sun and a sky image |
| Lamps and diyas | Lamp models | Flicker, glow and a few live lights |
| Path, steps, pool edges | Modelled | Displays them |
| Water, haze, petals, fabric sway | Fabric shape only | Moving effects |
| Trees, hedges, flowers, lamp rows | One good model of each | Repeats it efficiently |
| Camera journey | Nothing | Scroll path and movement into buildings |
| Photos, videos, text, buttons, forms | Nothing | Normal web content over the scene |

## Making the architecture from scratch

### 1. Read the references
For each building, record the outline, the proportions, the number of bays, the arch shape,
the carving motifs, and how the stone is coloured and worn. Set real sizes from known
things, such as a door or a step, using a 1.7 m visitor.

### 2. Block out proportions
Simple volumes are used in Blender only to settle size, rhythm and camera views. They are
working guides, are shown only as progress images, and never go into the website.

### 3. Build a kit of authentic parts
Each part is modelled once, properly, then combined:

| Part | What it is | How it is made |
|---|---|---|
| Cusped arch | Scalloped royal archway | Exact curve drawn from the reference, given a carved, stepped edge |
| Column | Shaft with lotus base and bracket capital | Turned profile, fluting, carved petals |
| Chhatri | Small domed pavilion on columns | Ribbed dome, lotus cap, metal finial |
| Jharokha | Projecting enclosed balcony | Brackets, small arches, screen, curved roof |
| Chhajja | Deep sloping stone eave on brackets | Swept profile with repeated carved brackets |
| Jaali | Pierced geometric stone screen | Pattern drawn as curves, cut through real thickness |
| Main dome | Large bulbous dome | Smooth profile, petal band, tall finial |
| Panels and borders | Flowers, vines, geometric bands | See the next step |
| Gate leaves | Heavy timber with brass bosses | Planks, straps and studs, each modelled |

### 4. Create the carving
1. Draw the motif as clean curves traced from the approved reference style.
2. Raise it into rounded relief, then sculpt overlaps, undercuts and small irregularities.
3. Arrange motifs into borders, panels and arch corners. Vary the repeats.
4. Transfer the detail to a lighter model as normal, shadow and height information.
5. Keep real geometry wherever carving changes the outline or catches light up close.

### 5. Make the stone believable
- Start from scanned stone (Poly Haven, CC0): marble, red sandstone, aged plaster.
- Add block joints, softened edges, polish on touched areas, dust in recesses and rain marks.
- Use gold leaf, brass, mirror and coloured inlay as separate, limited accents.
- Large walls use repeating stone plus a second, larger variation, so repeats are not visible.

### 6. Light and bake
Light each building in Blender with the same sun direction and sky as the website. Bake the
indirect light and soft shadow into a second texture layout. The live sun stays out of that
bake, so sunlight is not counted twice. glTF has no light map slot, so light maps are
separate files that the website code attaches.

### 7. Prepare for the web
- Three detail levels per building: close, middle and far.
- Repeated parts stay linked, so the browser stores each one once.
- Names are fixed, because code depends on them: `Gate_Door_L`, `Gate_Door_R`,
  `Marriage_Door_L`, `Marriage_CameraEntry`.
- 1 unit is 1 metre, scale is applied, and the ground is at height 0.

### 8. Export and check
1. Export GLB with the `web` preset from `blender-export-pipelines`.
2. Re-import it to check size, materials and missing textures.
3. Convert large textures to KTX2, which uses less graphics memory. This needs the KTX2
   loader connected in the website first.
4. View it in the real website under the real lighting, on desktop and phone.
5. Compare it side by side with the reference from the same angle.

## Size limits per asset

Starting targets. They fit inside the totals in the visual quality plan.

| Asset | Triangles, desktop | Triangles, phone | Download, desktop |
|---|---|---|---|
| Entrance gate, close | 400,000 | 120,000 | 8 MB |
| Event Mahal, close | 250,000 | 80,000 | 6 MB each |
| Event Mahal, middle | 80,000 | 25,000 | Included |
| Event Mahal, far | 15,000 | 5,000 | Included |
| Event Mahal interior | 200,000 | 70,000 | 5 MB each, loaded on entry |
| Our Services Mahal, close | 450,000 | 130,000 | 9 MB |
| Path and garden in view | 300,000 | 80,000 | 5 MB |

## Who does what

| Step | Claude | Owner |
|---|---|---|
| Direction | Turns references into a written design for each building | Supplies references, approves the direction |
| Modelling | Builds the kit and buildings with Blender scripts | May adjust or sculpt in Blender 5.3.1 |
| Review | Sends rendered views and a web preview | Approves or marks changes |
| Export and website | Exports, checks, optimises and connects | Tests on own devices |

- Every stage delivers an editable `.blend` file as well as the web model.
- `.blend` files stay out of Git. GitHub rejects files over 100 MB.
- Only one person edits a `.blend` file at a time. Save changes as a new version, such as
  `gate_v02.blend`.
- Claude's cloud environment has no graphics card, so final light baking is slow there. It
  can run on the owner's computer if that has a suitable graphics card.

## Honest limits

- Scripts are strong at arches, columns, screens, domes, borders and geometric patterns.
- Figures such as elephants, peacocks and people need hand sculpting. Use a skilled artist
  or a properly licensed model for those, or leave them out.
- A real-time website will look close to a high-end render, not identical to one.
- None of this is proven for this project until the Stage 1 gate arch is approved.
