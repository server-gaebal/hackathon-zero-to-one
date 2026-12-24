import { copyFile, cp, mkdir, readdir, readFile } from 'node:fs/promises'
const dest = 'public/sauna'
const jua = 'node_modules/@fontsource/jua'
await mkdir(dest + '/icons', { recursive: true })
await copyFile('node_modules/three/build/three.module.min.js', dest + '/three.js')
await copyFile(jua + '/index.css', dest + '/jua.css')
await cp(jua + '/files', dest + '/files', { recursive: true })
// Icon names may come from the room catalogue or from a nearby action.
const names = new Set()
for (const file of await readdir('public/sauna')) {
  if (!file.endsWith('.js')) continue
  const source = await readFile('public/sauna/' + file, 'utf8')
  for (const match of source.matchAll(/['"]([a-z][a-z0-9-]*)['"]/g)) names.add(match[1])
}
const icons = 'node_modules/lucide-static/icons'
for (const file of await readdir(icons)) {
  if (file.endsWith('.svg') && names.has(file.slice(0, -4))) {
    await copyFile(icons + '/' + file, dest + '/icons/' + file)
  }
}
