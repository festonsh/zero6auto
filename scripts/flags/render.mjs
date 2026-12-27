// Makes public/flags/<code>.webp (80×60, shown at 20×15) for every origin an own car can have.
// Source: the "flag-icons" package (MIT licence), 4x3 SVG files. Some of them are over 100 KB as SVG, so they are
// stored as small pictures. Usage: npm pack flag-icons && tar -xzf flag-icons-*.tgz && node scripts/flags/render.mjs package/flags/4x3
import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const from = process.argv[2]
if (!from || !existsSync(from)) { console.error('Usage: node scripts/flags/render.mjs <folder with the 4x3 SVG flags>'); process.exit(1) }
const source = readFileSync(new URL('../../shared/utils/ownCar.ts', import.meta.url), 'utf8')
const codes = [...source.matchAll(/\{ value: '([A-Z]{2})', label: /g)].map((m) => m[1].toLowerCase())
const out = new URL('../../public/flags/', import.meta.url).pathname
mkdirSync(out, { recursive: true })
let missing = 0
for (const code of codes) {
  const file = join(from, `${code}.svg`)
  if (!existsSync(file)) { console.error(`no flag for ${code}`); missing++; continue }
  await sharp(file, { density: 300 }).resize(80, 60, { fit: 'fill' }).webp({ quality: 90 }).toFile(join(out, `${code}.webp`))
}
console.log(`${codes.length - missing} flags written to public/flags`)
process.exit(missing ? 1 : 0)
