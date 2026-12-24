# Mahal interiors and media gallery

From the owner's interior brief of 24 December 2026. The owner approved the sample
interior (Wedding Functions) the same day. Status: **the other six Mahals are built in Blender
and waiting for review.** The owner's interior reference image has not arrived, so the interiors
follow the written brief.

## 1. How each interior is designed

Every hall shares one structure, so the estate feels like one palace: cream carved stone,
arched picture bays with hidden warm light, columns, a gilt cornice, a domed or vaulted
ceiling, a crystal chandelier and a polished inlaid marble floor. Each Mahal then gets its
own character, matching its exterior.

| Mahal | Interior character |
|---|---|
| Wedding Functions | Lotus dome, lotus floor, gold and deep brown, fresh flowers |
| Engagement | Twin small domes, rose inlay, ivory and rose |
| Reception | Curved Bengal ceiling, long banquet proportions, champagne gold |
| Birthday Functions | Curved ceiling, turquoise inlay, brighter light |
| Corporate Events | Smooth dome, geometric star screens, restrained gold |
| Social Celebrations | Three shallow domes, three chandeliers, coral and amber accents |
| Our Services | Different layout: two storeys, a gallery above, eight service alcoves, a large screen and an enquiry desk |

## 2. How 10 photos and 10 videos are arranged

Sample hall: 12.8 m wide, 9.7 m deep, 6.4 m to the ceiling and about 9 m to the top of the dome.

| Position | Holds |
|---|---|
| Left wall, five arched bays | Photos 1 to 5, counted from the entrance |
| Right wall, five arched bays | Photos 6 to 10, counted from the entrance |
| End wall, centre | Large cinema screen. Plays the video the visitor selects |
| End wall, left and right | Videos 1 to 3 and 4 to 6 |
| Entrance wall, either side of the doors | Videos 7 to 8 and 9 to 10 |

All six event Mahals use this arrangement. The three 10.5 m wide Mahals and Reception are lower,
so their halls, frames and screens are the same design at 76% and 86% of the size.

**Our Services** has no photo or video quota. Each alcove holds one large display and a name
plate: `Services_Display_01` to `_08` and `Services_Name_01` to `_08`. `Services_Screen` is for
a company film and `Services_Enquiry_Desk` can open the enquiry form. The number of alcoves
in use depends on the owner's list of services, which is still missing.

Every frame and screen is a separate object with its own material and full-size image
mapping, named `Wedding_Photo_01` to `_10`, `Wedding_Video_01` to `_10` and `Wedding_Cinema`.
Frames show a cropped preview. The lightbox always shows the whole photo.

## 3. How the interior joins the exterior and the doors

- The hall is built inside the real building, behind the real doorway. There is no hidden
  jump to another scene.
- The two leaves are `Wedding_Door_L` and `Wedding_Door_R`, each turning on its own hinge.
  They now have carved panels on the inside too.
- Click a Mahal: the camera comes to the steps, the doors open, the camera walks through the
  doorway and stops where the cinema screen and both photo walls are in view. The Blender
  file contains this walk as `Cam_WalkIn`, frames 4 to 150.
- The interior downloads while the camera approaches. The doors wait until it is ready.
- Leaving plays the same path backwards.

## 4. How the gallery works in Three.js

1. `src/content/site.js` lists each event's photos and videos. Changing a photo means
   changing one line. No Blender work is needed.
2. On loading a Mahal, item 1 goes to `Photo_01`, item 2 to `Photo_02`, and so on. Empty
   positions are hidden from the gallery and keep a plain panel, so nothing invented shows.
3. Wall screens show a still poster. Only the cinema screen plays video, because ten videos
   playing at once would stall phones.
4. Clicking a photo opens a full-screen lightbox. The picture grows out of its frame, with
   next, previous, caption, swipe and keyboard control.
5. Clicking a video moves the camera to face the cinema screen, dims the hall and plays it.
   A full-screen player with sound and seeking is one click away. Phones open it directly.
6. Closing reverses the movement, so visitors never lose their place.
7. Lightbox and player are normal HTML above the 3D scene, so they stay sharp and work with
   a keyboard and screen reader.

Files to supply: photos as JPG or WebP, 2000 px on the long side. Videos as MP4 (H.264),
1080p, ideally under 60 seconds and 20 MB, each with a poster image. Videos should sit on a
media host rather than in this public repository.

## 5. From the Blender sample to the website

The sample is a full-detail model for rendering. Before it goes into the browser, carving is
transferred to textures, light is baked and the model is reduced to the limits in
[blender-workflow.md](blender-workflow.md), then exported as `.glb`. That is the browser
proof in [upgrade-plan.md](upgrade-plan.md), step 2.
