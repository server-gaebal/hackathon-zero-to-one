import { build } from 'vite'
import { rmSync, writeFileSync } from 'node:fs'
await build({
  mode: 'showcase',
  plugins: [
    {
      name: 'demo-entry',
      transform(code, id) {
        if (!id.endsWith('.tsx')) return
        return code.replace(/(['"])\/(village\/|x-mas\.png|privacy\.html|terms\.html)/g, '$1./$2')
      },
      transformIndexHtml: {
        order: 'pre',
        handler: (html) =>
          html
            .replace('<head>', '<head><meta name="robots" content="noindex,nofollow">')
            .replace('/src/main.tsx', '/src/showcase/main.tsx')
            .replaceAll('x-mas · 크리스마스 우체국', 'x-mas · 시연'),
      },
    },
  ],
  build: { outDir: 'dist/showcase' },
})
const out = 'dist/showcase'
for (const name of [
  'carol',
  'letter',
  'catalogs',
  'alert-checkout.js',
  'alert-checkout.html',
  'village/reunion-528.mp3',
])
  rmSync(out + '/' + name, { recursive: true, force: true })
writeFileSync(out + '/.nojekyll', '')
