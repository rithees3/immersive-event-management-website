# Seven Mahals: inspection and integration plan

24 December 2026. Status: **stage A approved. Stage B is built and waiting for review.** Nothing
has been exported to the website. The seven original Blender files are unchanged.

## 1. Inspection result

| Mahal | Width x depth x height | Doors | Interior | Media positions | Export today |
|---|---|---|---|---|---|
| Wedding | 16.5 x 16.1 x 17.4 m | Open to 95 degrees | Complete | 10 photos, 10 videos, cinema | Not ready |
| Engagement | 12.5 x 13.3 x 13.2 m | Open to 95 degrees | Complete | 10 photos, 10 videos, cinema | Not ready |
| Reception | 16.0 x 14.5 x 15.0 m | Open to 95 degrees | Complete | 10 photos, 10 videos, cinema | Not ready |
| Corporate | 16.0 x 15.9 x 17.6 m | Open to 95 degrees | Complete | 10 photos, 10 videos, cinema | Not ready |
| Birthday | 12.5 x 13.3 x 13.5 m | Open to 95 degrees | Complete | 10 photos, 10 videos, cinema | Not ready |
| Social | 12.5 x 13.2 x 13.6 m | Open to 95 degrees | Complete | 10 photos, 10 videos, cinema | Not ready |
| Our Services | 38.3 x 24.4 x 27.1 m | Open to 95 degrees | Complete | 8 displays, 8 name plates, screen | Not ready |

Sizes include roof edges and steps.

### What is consistent

- All files use metres. Every floor is 0.75 m above ground, with the same five steps.
- All use the same carved parts, stone, teak and gold at the same texture size.
- The sun has the same direction, colour and strength in every file.
- Every building faces the same way. All doors are two leaves that open inward on their own
  hinges, and never touch the walls.
- Every interior sits fully inside its own building, behind its real doorway.
- All 143 media positions have their own material and correct image mapping.
- No people are left in any file.

### What needs correcting

| # | Finding | Where | Correction |
|---|---|---|---|
| 1 | The two leaves pass slightly through each other at the start of opening. The cause is the brass strip added where they meet | All seven | Reshape the strip and let the right leaf start first |
| 2 | Warm wall lights are much stronger than on the others | Wedding | One lighting set-up for the whole estate |
| 3 | Seats are 36 cm high instead of about 47 cm, because the smaller halls were scaled down as a whole | Engagement, Birthday, Social. Reception slightly | Restore furniture to real size |
| 4 | Sign lettering looks small beside the others | Engagement, Reception | Enlarge the lettering |
| 5 | Buildings are wider than the first plan once roof edges are counted. Reception is 16 m, not 10.5 m | Reception most, Wedding and Corporate by under half a metre | Widen the garden, section 3 |
| 6 | The three smaller Mahals are about 2 m taller than the blueprint, from raising their domes so they can be seen | Engagement, Birthday, Social | Keep. They still read as smaller than Wedding and Corporate |

### Why they are not ready for Three.js yet

A test export of each file worked, and the doors, their animations and all media positions
came through. The files are still far too heavy, and stone and wood lose their look:

| Mahal | Triangles now | Test file | Target, outside + inside |
|---|---|---|---|
| Wedding | 1.50 million | 67 MB | 450,000 and 11 MB |
| Engagement | 1.02 million | 50 MB | 450,000 and 11 MB |
| Reception | 1.36 million | 62 MB | 450,000 and 11 MB |
| Corporate | 1.17 million | 59 MB | 450,000 and 11 MB |
| Birthday | 1.03 million | 52 MB | 450,000 and 11 MB |
| Social | 1.09 million | 53 MB | 450,000 and 11 MB |
| Our Services | 3.68 million | 149 MB | 650,000 and 14 MB |

- Stone, wood and gold use Blender-only effects, and buildings and doors have no texture
  mapping. Both must be converted.
- All light comes from about 50 to 60 lamps per file, too many for a browser. It must be baked.
- An automatic reduction trial took Engagement to 209,000 triangles and 2.7 MB. The same
  settings left Our Services at 1.43 million, so its carving and screens need manual work.
  Visual quality of these trials has not been judged.

## 2. The integration project

A new file, `royal_estate_v01.blend`, links to **copies** of the seven files. The originals
stay as they are. Corrections are made in the copies, and every stage is saved as a new
version.

## 3. Estate layout

![Estate plan](blueprint/integration-plan.svg)

- Wedding, Corporate, Birthday, Social and Our Services keep their approved positions.
- **Engagement (left) and Reception (right)** go 30 m from the gate and 32 m from the centre.
  At the 33 m spot proposed earlier, the real buildings would cover up to 37% of Wedding and
  Corporate in the first view through the gate. Here they cover almost nothing, and their side paths pass behind the pools.
- The garden grows from 76 to 90 m wide so every roof edge fits. The tree belt moves out.
- Everything else keeps the approved layout: gate, 7 m central path, lotus pools with
  fountains, lanterns, flower borders and curved side paths. Trees, hedges and flowers use
  the approved Wedding garden style.

## 4. Making it one palace, not seven models

1. One sunset sky, one sun and one set of warm lights for everything.
2. One shared set of stone, teak and gold textures, so colours match and download once.
3. The same paving, edging, hedges and lanterns run from the gate to every doorstep.
4. Light is baked with all buildings in place, so shadows and glow cross between them.
5. Soft evening haze and distance colour tie near and far together.
6. One unbroken camera journey, with no loading screen between Mahals.

## 5. Export to Three.js

| Step | What happens |
|---|---|
| Prepare | Split each Mahal into outside, inside and two doors. Add texture mapping |
| Reduce | Near, middle and far versions. Deep carving stays real, fine carving becomes surface texture |
| Bake | Warm light and shade are stored in textures |
| Export | One compressed `.glb` per outside and per inside |
| Repeat | Trees, hedges, lanterns and flowers are stored once and repeated |

Loading order: gate first, then the estate in its far versions, then nearer versions as the
camera approaches. An interior loads only when its Mahal is chosen, and is released after.

## 6. Interaction

- Closed gate, click, gate opens, camera moves down the path.
- Each Mahal highlights and shows its name. Click it, the doors open and the camera walks in.
- Photos open in a full-screen lightbox. Videos play on the cinema screen. Details are in
  [interior-gallery-plan.md](interior-gallery-plan.md).
- Exit walks back out to the same place on the path.
- Our Services ends the journey with the enquiry desk: form, WhatsApp and call.

## 7. Order of work

| Stage | Result | You approve |
|---|---|---|
| A. Corrections and layout | Fixes 1 to 5, all seven placed in `royal_estate_v01.blend` with gate, path and pools | Aerial view and view through the gate |
| B. Finished landscape | Gate, walls, trees, flowers, fountains and one sunset light | Rendered journey, gate to Our Services |
| C. Browser proof | Gate, garden and Wedding Mahal running in the website, with doors and gallery | Look and speed on your computer and phone |
| D. All Mahals in the browser | The other six, one at a time | Each Mahal |
| E. Finish | Your photos, videos and services, sound, phone version, testing | Launch |

Stage C is the main risk. The browser will look close to the renders, not identical, and
stages D and E depend on the speed it reaches on real devices.

### Stage A result

| Item | Result |
|---|---|
| Door leaves | New closing strip, right leaf leads. No contact at any checked position, in all seven Mahals and the gate |
| Seats | 51 cm high in Engagement, Reception, Birthday and Social, same as the other halls |
| Signs | Engagement and Reception lettering 1.7 times larger |
| Wedding wall lights | Same strength as the other event Mahals |
| Materials | All seven use one shared stone, teak and gold file |
| Gate | Carved gate and boundary wall at the blueprint size, with two hinged doors |
| Spacing | At least 11 m between buildings and 2.6 m to the tree line |
| View from the gate | Wedding and Corporate fronts fully visible. Birthday and Social are partly covered by the first pair and garden trees |

`royal_estate_v01.blend` links to the seven `_v02` copies and `shared_materials.blend`, so all
nine files must stay in one folder. Frames 1 to 74 open the gate. Each Mahal's doors then have
their own marker: Engagement 100, Reception 200, Wedding 300, Corporate 400, Birthday 500,
Social 600, Our Services 700. While the gate is closed at frame 0, the Mahals and trees are
not rendered.

### Stage B result

`royal_estate_v02.blend` keeps the approved layout and replaces the first planting. Version 1
is kept.

| Item | Result |
|---|---|
| Gate and wall | Bougainvillea over the wall and framing the gate, stone planters, shrubs along the forecourt |
| Trees | Blossom trees with separate flowers, slim and clipped round trees, a tall hedge and tree belt, and a wood around the estate |
| Flowers | White, pink and marigold borders along the path, pools and terraces |
| Pools | Lotus flowers and leaves, tiered fountains with a ring of small jets |
| Light | One sky, one low sun, warm lamps, and evening haze that grows with distance |
| Camera | `Cam_Journey`, frames 0 to 790, from the closed gate to the open doors of Our Services |

Measured in the file: at most 0.1% of any Mahal's upper parts show over the wall while the gate
is closed, because blossom trees stand behind it. No plant covers any door or sign from its front camera, and the central
path and all six side paths are clear.

All plants are modeled for this project, with no third-party plant models. The water does not
move in Blender. Its movement is added in Three.js, as planned.

### Stage C result

The gate, the walk, the garden and all seven Mahals from outside run in the website. The Wedding
Mahal opens and has its hall, ten photo frames, ten video frames and cinema screen.

| Item | Result |
|---|---|
| Light | The evening light is calculated in Blender Cycles and stored in the models, so the browser has no live lights |
| Download | About 14 MB before the walk starts. Finer models and the hall follow later |
| Detail | 0.4 to 1 million triangles in one picture, reflections included |
| Quality | Always High. Sharpness adjusts by itself so that slower devices stay smooth |
| Movement | Scroll opens the gate and walks the path. Drag looks around. Water, fountains and reflections move |
| Hall | Click a photo frame for the viewer, or a video frame for the cinema screen and full screen |
| Placeholders | Photo frames are numbered and empty. Every video frame plays one test clip |

The first version ran at 5 to 9 pictures a second on the owner's computer. This one draws 5 to 9
times fewer triangles, and the drawing work measured on the build machine fell to about a
quarter. The owner confirmed on 25 December 2026 that it moves smoothly.

### Stage D result

All seven Mahals open. Buttons for the Mahals beside the visitor appear along the walk, and a click
on a Mahal's front also enters it.

| Item | Result |
|---|---|
| Event halls | Engagement, Reception, Wedding, Corporate, Birthday and Social each have their own colours and floor, ten photo frames, ten video frames and a cinema screen |
| Our Services | Eight alcoves with name plates, the film screen and the enquiry desk. Names stay "Service 1" to "Service 8" until the owner sends the list |
| Vase flowers | The small blossoms became roses with curled petals and leaves, in each hall's colours |
| Loading | A hall loads when its door is chosen, and the hall visited before it is removed from memory |
| Placeholders | Only the Wedding hall has a client video. All other frames are numbered and empty |

Known differences from the Blender pictures: plants are made of leaf cards, reflections do not
blur with distance, and light does not change when a door moves.

## 8. Needed from the owner

- The interior reference image, which has not arrived.
- List of services, and names for the plates.
- Logo, business name, WhatsApp number, phone number and email.
- Photos and videos for each event. Only needed for stage E.
