import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const vendorRoot = resolve(projectRoot, 'vendor/design-skills')

const sha256 = (filePath: string) =>
  createHash('sha256').update(readFileSync(filePath)).digest('hex')

describe('design skill bundle', () => {
  it('keeps local and external skill copies synchronized with the audited snapshot', () => {
    const canonicalLocalSkill = resolve(
      projectRoot,
      'skills/hackathon-rapid-ui/SKILL.md',
    )
    const vendoredSkill = resolve(vendorRoot, 'frontend-design/SKILL.md')
    const vendoredLicense = resolve(vendorRoot, 'frontend-design/LICENSE.txt')

    for (const copiedSkill of [
      resolve(projectRoot, '.agents/skills/hackathon-rapid-ui/SKILL.md'),
      resolve(projectRoot, '.claude/skills/hackathon-rapid-ui/SKILL.md'),
    ]) {
      expect(readFileSync(copiedSkill)).toEqual(readFileSync(canonicalLocalSkill))
    }

    for (const copiedSkill of [
      resolve(projectRoot, '.agents/skills/frontend-design/SKILL.md'),
      resolve(projectRoot, '.claude/skills/frontend-design/SKILL.md'),
    ]) {
      expect(readFileSync(copiedSkill)).toEqual(readFileSync(vendoredSkill))
    }

    for (const copiedLicense of [
      resolve(projectRoot, '.agents/skills/frontend-design/LICENSE.txt'),
      resolve(projectRoot, '.claude/skills/frontend-design/LICENSE.txt'),
    ]) {
      expect(readFileSync(copiedLicense)).toEqual(readFileSync(vendoredLicense))
    }

    const checksums = readFileSync(resolve(vendorRoot, 'SHA256SUMS'), 'utf8')
      .trim()
      .split('\n')
      .map((line) => line.split(/\s{2,}/))

    expect(checksums).toEqual([
      [
        '1608ea77fbb6fc30d13a97d12cfa8ebf31358d40f0dd97beed24829d6b3f45dd',
        'frontend-design/SKILL.md',
      ],
      [
        '0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594',
        'frontend-design/LICENSE.txt',
      ],
    ])

    for (const [expectedHash, relativePath] of checksums) {
      expect(sha256(resolve(vendorRoot, relativePath))).toBe(expectedHash)
    }

    expect(JSON.parse(readFileSync(resolve(vendorRoot, 'MANIFEST.json'), 'utf8'))).toEqual({
      skills: [
        {
          name: 'frontend-design',
          upstreamUrl:
            'https://github.com/anthropics/skills/tree/2235be7c60b551f5de82ade908fd3816455afcda/skills/frontend-design',
          commit: '2235be7c60b551f5de82ade908fd3816455afcda',
          retrievedAt: '2026-07-25',
          license: 'Apache-2.0',
          audit: {
            summary: 'pass',
            runtimeFetchInstructions: false,
          },
        },
      ],
    })

    expect(existsSync(vendoredSkill)).toBe(true)
    expect(readFileSync(vendoredSkill, 'utf8')).not.toMatch(/\b(?:curl|wget)\b|\bfetch\s*\(/i)
  })
})
