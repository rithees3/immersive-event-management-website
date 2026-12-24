# Visual quality plan

Status: **draft, waiting for approval.** No Mahal scene is built until this is approved.
Prices and licences were checked on 24 December 2026. Recheck them before buying.

## The approach

The Mahal is modelled in Blender, not assembled from basic shapes in website code.
Blender holds the detailed carving and calculates realistic light. The website shows a
lighter version that keeps that detail and light in its textures.

1. **Reference.** Choose the images that define the gate, domes, arches, carving and colours.
2. **Model a kit at real scale.** Cusped arch, carved column, jharokha (balcony window),
   chhatri (domed pavilion), jaali (stone screen), dome, cornice and gate leaf.
3. **Add surface detail.** Bevelled edges, carved relief, inlay, joints, wear and dust,
   using scanned stone textures.
4. **Bake.** Transfer fine carving to normal maps, and soft shadows and bounced light to
   light maps.
5. **Optimise.** Compress the models and textures, and make lighter versions for distance
   and phones.
6. **Light and grade in the website.** One warm sun matched to the sky image, lamps,
   light haze, subtle glow and film-style colour.

The owner has Blender 5.3.1, and Claude can run the same version in the cloud, so files
open the same way for both. The step-by-step method, the split between Blender and
Three.js, and the size limits are in [blender-workflow.md](blender-workflow.md).

## Buildings

The owner chose four event Mahals: Wedding Functions, Birthday Functions, Social Events and
Corporate Events, with Our Services as the central grand Mahal. Their design, sizes and
layout are in [modeling-blueprint.md](modeling-blueprint.md).

## Where the assets come from

| Source | Use it for | Cost | Licence for this website |
|---|---|---|---|
| Our own Blender kit | All the architecture | Free | Made for this project, no marketplace limits. **Recommended** |
| [Poly Haven](https://www.polyhaven.com/license) | Skies, stone textures, props | Free | CC0: commercial use, no credit needed |
| [Megascans on Fab](https://digitalproduction.com/2026/11/13/quixel-megascans-free-again.md) | Scanned stone, ground, plants | Reported free, needs an Epic account | Commercial projects allowed, but not sharing the raw files. Read the full Fab licence first |
| [Sandstone chhatri, Sketchfab](https://sketchfab.com/3d-models/standstone-chatri-1ebb54c4773c4be5af9e5997fc154b5c) | Possible background piece, quality not yet judged | Free | CC BY: must credit the author |
| [Meshy or Tripo](https://bestai3dmodelgenerators.com/guides/meshy-vs-tripo) (image to 3D) | Small props and statues, not whole palaces | About $20 a month each | Tripo's free plan is non-commercial. Meshy's free plan requires credit |
| 3D artist commission | The hero gate, if our kit misses the target | Get quotes | Ask for full ownership and the Blender files |

### Ready-made palaces

| Model | Price | Verdict |
|---|---|---|
| [Royal Indian Palace](https://www.cgtrader.com/3d-models/exterior/historic-exterior/royal-indian-palace) | $100 | Blender file, royalty free, but no buyer reviews |
| [Rajasthani Heritage Palace](https://www.cgtrader.com/3d-models/exterior/historic-exterior/rajasthani-heritage-palace) | $165 | Blender file, 1.3 million polygons, royalty free. Needs heavy optimising |
| [Royal Indian Style Gate](https://www.turbosquid.com/ko/3d-models/3d-royal-indian-style-gate-3d-model-1-model-2415174) | $5 | 4K textures, 940,000 polygons. Needs the seller site's approval, see below |
| [Rajasthani Grand Palace](https://www.cgtrader.com/3d-models/exterior/historic-exterior/indian-rajasthani-grand-palace) | $82 | **Do not use.** Its editorial licence does not cover a business website |

**Do not buy a palace yet.** A website sends its 3D files to every visitor's browser, and
the marketplaces restrict that:

- [CGTrader](https://www.cgtrader.com/pages/terms-and-conditions) requires reasonable
  measures to stop users extracting the model.
- [TurboSquid](https://www.turbosquid.com/licensing) bans open formats and requires
  advance approval for this kind of web 3D.

Get written permission from the marketplace before paying. Purchased files must also never
be committed while this repository is public.

## Quality rules

- No visible basic shapes, flat untextured surfaces or perfectly sharp edges.
- Real-world scale: doors, steps and carving sized against a 1.7 m visitor.
- Each event Mahal has its own silhouette, colours and decoration. They may share small
  kit parts, but never a whole building.
- Gold is an accent on carving, finials and doors, not a coating.
- One main light direction throughout. No flat, even lighting.
- The camera moves at walking or slow crane speed, with no sudden turns. Visitors who ask
  their device for reduced motion get still views instead.

## Performance targets

Starting targets, to be confirmed on real devices:

| | Desktop | Phone |
|---|---|---|
| Frame rate | 60 fps | 30 fps or better |
| First view download | 15 MB or less | 8 MB or less |
| Triangles on screen | 1.5 million or fewer | 400,000 or fewer |
| Draw calls | 200 or fewer | 100 or fewer |
| Largest texture | 4K, hero pieces only | 2K |

## Stages and approval points

The blueprint splits stages 1 to 4 into smaller modeling stages, A to H.

| Stage | What you review | Moves on when |
|---|---|---|
| 0. Setup | Test page and this plan | You approve the plan |
| 0b. Direction | The modeling blueprint, based on your references | You approve the blueprint |
| 1. Quality proof | **One** carved gate arch with its doors, shown beside your reference | You say it looks premium and real |
| 2. Gate opening | Full gate, sky, lighting and the opening camera move | You approve the look and motion |
| 3. First Mahal | Pathway and the Wedding Mahal, with doors, interior and gallery | You approve on desktop and phone |
| 4. Full journey | Other Mahals, final services Mahal, WhatsApp, call and enquiry form | You approve the content |
| 5. Launch | Speed, accessibility, search visibility and your real content | You approve going live |

Stage 1 is deliberately small. If the arch does not reach the standard after two rounds of
changes, we stop and choose between commissioning an artist, licensing a model with
written permission, or using pre-rendered Blender film for the hero moments. Pre-rendered
film gives the highest realism, but visitors cannot look around freely in it.

## Needed from you

Approval of, or changes to, [modeling-blueprint.md](modeling-blueprint.md).
