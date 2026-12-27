# Royal estate upgrade plan

From the owner's master brief of 24 December 2026. This plan adds to
[modeling-blueprint.md](modeling-blueprint.md) and wins where the two differ.
Status: **quality test and sample interior approved.** The other six Mahals are built in
Blender. The next steps are in [integration-plan.md](integration-plan.md), which wins where the
two differ.

## 1. What is in the scene now

Inspected: `stageA_proportions_v02.blend`, 112 objects in six collections.

| Collection | Contents | Decision |
|---|---|---|
| 01_Gate | Gate, two hinged doors, walls (9) | Keep position and size. Replace the plain shapes |
| 02_Landscape | Path, plaza, pools, lanterns, tree belt (13) | Keep the layout. Replace every shape; `Tree_Belt` is the low-poly placeholder |
| 03_Buildings | Four event Mahals and Our Services (15) | Keep positions. Replace the buildings |
| 04_Visitors_1.7m | Six figures | **Removed** in `stageA_proportions_v03_no_people.blend` |
| 05_Cameras | 11 cameras | Keep all |
| 06_Preview_Lights | 58 lights | Replace with the sunset set-up |

Older versions stay untouched.

## 2. The estate after the upgrade

| Building | Position | Own identity |
|---|---|---|
| Wedding Functions | Left, 60 m (unchanged) | Ribbed lotus dome, jharokha balconies, marigold garlands |
| Corporate Events | Right, 60 m (unchanged) | Smooth dome, open arcades, geometric screens |
| Birthday Functions | Left, 88 m (unchanged) | Curved Bengal roof, melon dome, turquoise inlay |
| Social Celebrations | Right, 88 m (unchanged) | Three domes, open lounge arches |
| Engagement | **Proposed:** left, 33 m | A pair of matching domes, two slim minarets, rose inlay |
| Reception | **Proposed:** right, 33 m | Curved roof pavilion, twin domes, wide arcade |
| Our Services | Centre, 130 m (unchanged) | Two storeys, main dome, corner towers, grand stair |

The two new Mahals fit between the pools and the first pair. By calculation, the open gate
doors hide them in the first view, so the approved view stays the same and they appear as
the camera walks in. They would be 10.5 m wide so they fit inside the garden wall.

Other changes from the blueprint:
- **Doors:** carved double teak doors with brass, instead of brass and glass screens.
- **No people** anywhere, including for scale.
- **Closed gate:** the domes of the first Mahals would show above the 4.1 m wall. The estate
  is therefore not drawn at all until the gate starts to open. Trees behind the wall hide
  the change.

## 3. How each part is upgraded

| Part | Method |
|---|---|
| Buildings | One shared kit of real carved parts: cusped arches, fluted pillars, brackets, eaves, jali, chhatris, domes, finials, vine and flower relief |
| Doors | Two separate leaves per building, pivot on the hinge, named `Wedding_Door_L` and `Wedding_Door_R` |
| Interiors | A separate file per building: columns, panels, inlaid marble, moulded ceiling, chandelier, sconces |
| Photos and video | Named panels such as `Wedding_Photo_L1` and `Wedding_Screen_Main`, each taking any image or video. Left blank until real media arrives |
| Trees and plants | Branching trees with separate leaves, clipped hedges, flower beds and grass, several shapes of each |
| Water | Lotus pools and tiered fountains. Movement is added in Three.js |

**Third-party material.** Only Poly Haven, all CC0 (free, commercial use allowed): `marble_01`,
`sandstone_blocks_04` and `teak_veneer` textures, and the `belfast_sunset_puresky` sky.
Everything else is modeled for this project.

## 4. Getting it into the browser

The test images are offline renders. The website draws the scene 30 to 60 times a second, so
it needs a lighter copy of each model:

1. Transfer the fine carving to normal and shadow textures on a lighter model.
2. Bake the warm lighting into the buildings and interiors.
3. Make near, middle and far versions. Repeat trees, hedges and lanterns by instancing.
4. Load each interior only when its Mahal is chosen.
5. Limits stay as in [blender-workflow.md](blender-workflow.md): 250,000 triangles and 6 MB
   for an event Mahal seen close.

The result will be close to the renders, not identical. Small glints, soft indirect light and
dense leaves lose the most.

## 5. Order of work

| Step | Result | You approve |
|---|---|---|
| 1. Quality test | One complete Mahal, rendered | Look, doors, interior, garden |
| 1b. Sample interior | Gallery hall for 10 photos and 10 videos, see [interior-gallery-plan.md](interior-gallery-plan.md) | Interior and media layout |
| 2. Browser proof | The same Mahal in the website: click, doors open, camera enters | Realism and smoothness on your devices |
| 3. Gate and walls | Finished gate and opening | Entry sequence |
| 4. Garden | Road, pools, fountains, planting | The view through the gate |
| 5. Other event Mahals | Five buildings and interiors | Each building |
| 6. Our Services | Main palace and services hall | The finale |
| 7. Final tuning | Phone version, loading, light | The whole journey |

The owner approved steps 1 and 1b on 24 December 2026 and asked for all the Mahals before the
browser proof, so steps 5 and 6 now come before step 2.
