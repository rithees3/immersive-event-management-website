// Checks that every skill recorded in skills-lock.json is really present, and that
// every skill folder is recorded there. It reads files only.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const skillsDir = join(root, '.claude/skills')
const { skills } = JSON.parse(readFileSync(join(root, 'skills-lock.json'), 'utf8'))
const problems = []

for (const name of Object.keys(skills)) {
  const file = join(skillsDir, name, 'SKILL.md')
  if (!existsSync(file)) {
    problems.push(`${name}: SKILL.md is missing`)
    continue
  }
  const [, header, body] = readFileSync(file, 'utf8').split(/^---\r?$/m)
  if (!header?.includes(`name: ${name}`)) problems.push(`${name}: header has the wrong name`)
  if (!/^description: *\S/m.test(header ?? '')) problems.push(`${name}: description is missing`)
  if ((body ?? '').trim().length < 500) problems.push(`${name}: instructions are empty or too short`)
}

for (const entry of readdirSync(skillsDir, { withFileTypes: true })) {
  if (entry.isDirectory() && !skills[entry.name]) {
    problems.push(`${entry.name}: installed, but not recorded in skills-lock.json`)
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`${Object.keys(skills).length} skills present, each with a header and instructions.`)
