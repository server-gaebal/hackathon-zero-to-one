import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { build } from 'vite'

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

describe('application entrypoint', () => {
  it('builds the React entrypoint into a JavaScript asset', async () => {
    const outputDirectory = mkdtempSync(resolve(tmpdir(), 'hackathon-entrypoint-'))

    try {
      await build({
        root: repositoryRoot,
        logLevel: 'silent',
        build: {
          emptyOutDir: true,
          outDir: outputDirectory,
        },
      })

      const assetsDirectory = resolve(outputDirectory, 'assets')
      const javascriptAssets = existsSync(assetsDirectory)
        ? readdirSync(assetsDirectory).filter((asset) => asset.endsWith('.js'))
        : []

      expect(javascriptAssets).not.toHaveLength(0)

      const sourceDocument = new DOMParser().parseFromString(
        readFileSync(resolve(repositoryRoot, 'index.html'), 'utf8'),
        'text/html',
      )
      expect(
        sourceDocument.querySelector('script[type="module"][src="/src/main.tsx"]'),
      ).not.toBeNull()
    } finally {
      rmSync(outputDirectory, { force: true, recursive: true })
    }
  })

  it('declares a Pages-portable favicon that ships with the build', () => {
    const sourceDocument = new DOMParser().parseFromString(
      readFileSync(resolve(repositoryRoot, 'index.html'), 'utf8'),
      'text/html',
    )

    expect(
      sourceDocument.querySelector('link[rel="icon"][href="./favicon.svg"]'),
    ).not.toBeNull()
    expect(existsSync(resolve(repositoryRoot, 'public/favicon.svg'))).toBe(true)
  })
})
