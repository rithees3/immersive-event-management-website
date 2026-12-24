# Project rules

Immersive 3D event management website set in a royal Indian Mahal. The goals are to show
the event portfolio and generate enquiries by WhatsApp, phone and contact form.

- Read `docs/visual-quality-plan.md`, `docs/blender-workflow.md` and `docs/architecture.md`
  before any 3D work.
- Do not model anything until the owner approves `docs/modeling-blueprint.md`. Then follow
  its stages and sizes.
- `docs/upgrade-plan.md` is the owner's latest brief and wins over the blueprint where they
  differ: seven buildings, carved double teak doors, and no people anywhere in the scene.
- Work in the plan's stages. Do not start the next stage until the owner approves it.
- Never build architecture from primitive shapes. It comes from Blender models with PBR
  textures and baked light.
- Do not commit purchased models or client media while the repository is public. Record the
  source and licence of every third-party asset.
- Do not invent business details. Missing content stays `null` in `src/content/site.js`.
- Use the relevant skill in `.claude/skills/` before 3D, animation or interface work.
- Run `npm run check` before committing. Dependency versions are fixed on purpose.
