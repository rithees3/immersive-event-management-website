# Project rules

Version 2 of the event website: an interactive 3D wedding garden that visitors walk through
themselves. The goals are to show the events and generate enquiries by WhatsApp, phone and
contact form. Version 1, the royal estate with seven Mahals, stays untouched on the branch
`claude/project-thread-sojaxj`. Its documents are in `docs/version-1/`.

- Read `docs/architecture.md` and `docs/garden-plan.md` before any 3D work.
- The owner approved the second garden blueprint: no areas for single event types, one gallery
  for all photos and videos on the LED screen, and an Our Services pavilion.
- No people anywhere in the scene.
- Never build architecture from primitive shapes. It comes from Blender models with PBR
  textures and baked light.
- Do not commit purchased models or client media while the repository is public. Record the
  source and licence of every third-party asset.
- Do not invent business details. Missing content stays `null` in `src/content/site.js`.
- Use the relevant skill in `.claude/skills/` before 3D, animation or interface work.
- Run `npm run check` before committing. Dependency versions are fixed on purpose.
