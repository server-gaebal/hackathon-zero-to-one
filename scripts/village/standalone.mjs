// From the repository root: node scripts/village/standalone.mjs path/to/file.html
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { build, runnerImport } from 'vite'
import { randomUUID } from 'node:crypto'

const maker = process.argv.includes('--maker')
const destination = process.argv[2]
const seedIndex = process.argv.indexOf('--seed')
let props = ''
if (maker && seedIndex !== -1) {
  const {
    module: { parsePlan },
  } = await runnerImport('./src/maker/plan.ts', { configFile: false })
  const plan = parsePlan(readFileSync(process.argv[seedIndex + 1], 'utf8'))
  // Keep labels and notes out of the generated JavaScript source.
  const encoded = Buffer.from(JSON.stringify(plan)).toString('base64')
  props = `seed={JSON.parse(new TextDecoder().decode(Uint8Array.from(atob("${encoded}"), c => c.charCodeAt(0))))} draftKey="winter.preview.${randomUUID()}"`
}
if (!destination?.endsWith('.html')) throw Error('Pass the name of an HTML output file.')
const data = (file, type) =>
  'data:' + type + ';base64,' + readFileSync('public/' + file).toString('base64')
const photos = Object.fromEntries(
  readdirSync('public/village')
    .filter(
      (file) =>
        file.endsWith('.webp') &&
        (maker
          ? /^(piece-(spring|summer|autumn|winter|event)-|(?:square|common|xpost|garden|camp-empty|snowfield)\.webp$)/.test(
              file,
            )
          : !file.startsWith('piece-') || /^piece-winter-(lantern|cocoa|sled)\.webp$/.test(file)),
    )
    .map((file) => [file.slice(0, -5), data('village/' + file, 'image/webp')]),
)

const { output } = await build({
  plugins: [
    {
      name: 'offline-village',
      enforce: 'pre',
      load(id) {
        if (id.endsWith('/src/main.tsx'))
          return maker
            ? `
        import {createRoot} from 'react-dom/client'
        import {Maker} from './maker/Maker'
        import './village/village.css'
        createRoot(document.getElementById('root')).render(<Maker ${props}/>)
      `
            : `
        import {createRoot} from 'react-dom/client'
        import {Village} from './village/Village'
        createRoot(document.getElementById('root')).render(<Village/>)
      `
      },
    },
  ],
  build: { write: false, copyPublicDir: false },
})
const asset = (ext) => output.find((f) => f.fileName.endsWith(ext))
const css = asset('.css')
  .source.replace(/\.\.\/village\/([\w-]+)\.webp/g, (_, name) => photos[name])
  .replace(/\.\.\/village\/([\w-]+\.woff2)/g, (_, file) => data('village/' + file, 'font/woff2'))
const js = asset('.js').code.replaceAll('</script', '<\\/script')
const license = readFileSync('public/village/Jua-LICENSE.txt', 'utf8')
const html = `<!doctype html>
<html lang="ko"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>x-mas · 크리스마스 우체국</title>
<link rel="icon" href="${data('favicon.svg', 'image/svg+xml')}">
<!-- ${license} -->
<style>${css}</style></head>
<body><div id="root"></div>
<script type="module">globalThis.villageImages=${JSON.stringify(photos)};globalThis.villageFilm='${maker ? '' : data('village/first-snow.mp4', 'video/mp4')}';\n${js}</script>
</body></html>`
writeFileSync(destination, html, { flag: props ? 'wx' : 'w' })
