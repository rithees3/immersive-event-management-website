// Builds the site into one folder for a private preview page: node scripts/build-preview.mjs OUT
// Links are relative, and the models are stored as text because the preview host does not
// serve .glb or .bin files.
import { readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { build } from 'vite'

const out = process.argv[2] && resolve(process.argv[2])
if (!out) throw new Error('Name the output folder: node scripts/build-preview.mjs OUT')

process.env.VITE_MODELS_AS_TEXT = 'true'
await build({ base: './', build: { outDir: out, emptyOutDir: true } })

const folder = join(out, 'estate')
for (const name of await readdir(folder)) {
  if (!/\.(glb|bin)$/.test(name)) continue
  const path = join(folder, name)
  await writeFile(`${path}.json`, JSON.stringify((await readFile(path)).toString('base64')))
  await rm(path)
}
