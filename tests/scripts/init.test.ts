import { execFileSync, spawnSync } from 'node:child_process'
import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const fixtures: string[] = []

const createFixture = () => {
  const fixture = mkdtempSync(resolve(tmpdir(), 'hackathon-skills-'))
  fixtures.push(fixture)

  cpSync(resolve(projectRoot, 'skills'), resolve(fixture, 'skills'), {
    recursive: true,
  })
  cpSync(resolve(projectRoot, 'vendor'), resolve(fixture, 'vendor'), {
    recursive: true,
  })
  mkdirSync(resolve(fixture, 'scripts'), { recursive: true })
  cpSync(
    resolve(projectRoot, 'scripts/install-design-skills.sh'),
    resolve(fixture, 'scripts/install-design-skills.sh'),
  )

  for (const agentRoot of ['.agents', '.claude']) {
    const unrelatedSkill = resolve(fixture, agentRoot, 'skills/unrelated/SKILL.md')
    mkdirSync(dirname(unrelatedSkill), { recursive: true })
    writeFileSync(unrelatedSkill, 'keep this unrelated skill')
  }

  return fixture
}

const writeExecutable = (filePath: string, contents: string) => {
  writeFileSync(filePath, contents)
  chmodSync(filePath, 0o755)
}

const createInitFixture = () => {
  const fixture = createFixture()
  cpSync(resolve(projectRoot, 'scripts/init.sh'), resolve(fixture, 'scripts/init.sh'))
  writeFileSync(resolve(fixture, 'package-lock.json'), '{}')
  writeFileSync(resolve(fixture, '.env.example'), 'VITE_SUPABASE_URL=\n')

  const binDirectory = resolve(fixture, 'bin')
  mkdirSync(binDirectory, { recursive: true })
  const realNode = `'${process.execPath.replaceAll("'", "'\\''")}'`
  for (const command of ['git', 'node', 'npm']) {
    const commandBehavior =
      command === 'node'
        ? `if [ "$1" = '--version' ]; then\n  printf '%s\\n' "$NODE_VERSION"\nelse\n  exec ${realNode} "$@"\nfi\n`
        : ''
    writeExecutable(
      resolve(binDirectory, command),
      `#!/bin/sh\nprintf '%s %s\\n' '${command}' "$*" >> "$TEST_LOG"\n${commandBehavior}`,
    )
  }

  return { binDirectory, fixture }
}

afterEach(() => {
  for (const fixture of fixtures.splice(0)) {
    rmSync(fixture, { force: true, recursive: true })
  }
})

describe('install-design-skills.sh', () => {
  it('synchronizes both agent skill roots', () => {
    const fixture = createFixture()

    execFileSync('bash', ['./scripts/install-design-skills.sh'], {
      cwd: fixture,
      stdio: 'pipe',
    })

    for (const agentRoot of ['.agents', '.claude']) {
      expect(
        readFileSync(resolve(fixture, agentRoot, 'skills/hackathon-rapid-ui/SKILL.md')),
      ).toEqual(readFileSync(resolve(fixture, 'skills/hackathon-rapid-ui/SKILL.md')))
      expect(
        readFileSync(resolve(fixture, agentRoot, 'skills/frontend-design/SKILL.md')),
      ).toEqual(
        readFileSync(resolve(fixture, 'vendor/design-skills/frontend-design/SKILL.md')),
      )
      expect(
        readFileSync(resolve(fixture, agentRoot, 'skills/frontend-design/LICENSE.txt')),
      ).toEqual(
        readFileSync(resolve(fixture, 'vendor/design-skills/frontend-design/LICENSE.txt')),
      )
      expect(readFileSync(resolve(fixture, agentRoot, 'skills/unrelated/SKILL.md'), 'utf8')).toBe(
        'keep this unrelated skill',
      )
    }
  })

  it('synchronizes when shasum in PATH is unusable', () => {
    const fixture = createFixture()
    const brokenBin = resolve(fixture, 'broken-bin')
    mkdirSync(brokenBin)
    writeExecutable(resolve(brokenBin, 'shasum'), '#!/bin/sh\nexit 99\n')

    execFileSync('bash', ['./scripts/install-design-skills.sh'], {
      cwd: fixture,
      env: {
        ...process.env,
        PATH: `${brokenBin}:${process.env.PATH}`,
      },
      stdio: 'pipe',
    })

    expect(
      readFileSync(resolve(fixture, '.agents/skills/frontend-design/SKILL.md')),
    ).toEqual(
      readFileSync(resolve(fixture, 'vendor/design-skills/frontend-design/SKILL.md')),
    )
    expect(
      readFileSync(resolve(fixture, '.claude/skills/frontend-design/LICENSE.txt')),
    ).toEqual(
      readFileSync(resolve(fixture, 'vendor/design-skills/frontend-design/LICENSE.txt')),
    )
  })
})

describe('Node compatibility metadata', () => {
  it('publishes the supported Node range in package and lock metadata', () => {
    const packageMetadata = JSON.parse(
      readFileSync(resolve(projectRoot, 'package.json'), 'utf8'),
    ) as { engines: { node: string } }
    const lockMetadata = JSON.parse(
      readFileSync(resolve(projectRoot, 'package-lock.json'), 'utf8'),
    ) as { packages: { '': { engines: { node: string } } } }

    expect(packageMetadata.engines.node).toBe('^20.19.0 || ^22.13.0 || >=24.0.0')
    expect(lockMetadata.packages[''].engines.node).toBe(
      '^20.19.0 || ^22.13.0 || >=24.0.0',
    )
  })

  it('documents the exact supported Node lines without an ambiguous major', () => {
    const designDocument = readFileSync(
      resolve(projectRoot, 'docs/design/2026-07-25-hackathon-zero-to-one-design.md'),
      'utf8',
    )

    expect(designDocument).toContain(
      'Node.js 20.19+, Node.js 22.13+, and Node.js 24+',
    )
    expect(designDocument).not.toContain('Node.js 20+')
  })
})

describe('init.sh', () => {
  it('rejects Node below 20.19 before npm runs', () => {
    const { binDirectory, fixture } = createInitFixture()
    const logFile = resolve(fixture, 'commands.log')

    const result = spawnSync('bash', ['./scripts/init.sh'], {
      cwd: fixture,
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_VERSION: 'v20.18.0',
        PATH: `${binDirectory}:${process.env.PATH}`,
        TEST_LOG: logFile,
      },
    })

    expect(result.status).toBe(1)
    expect(result.stderr).toContain(
      'Node.js ^20.19.0 || ^22.13.0 || >=24.0.0 is required.',
    )
    expect(readFileSync(logFile, 'utf8')).not.toContain('npm')
  })

  it.each([
    { supported: true, version: 'v20.19.0' },
    { supported: false, version: 'v21.0.0' },
    { supported: false, version: 'v22.12.0' },
    { supported: true, version: 'v22.13.0' },
    { supported: false, version: 'v23.0.0' },
    { supported: true, version: 'v24.0.0' },
  ])('enforces the supported Node range for $version', ({ supported, version }) => {
    const { binDirectory, fixture } = createInitFixture()
    const logFile = resolve(fixture, 'commands.log')

    const result = spawnSync('bash', ['./scripts/init.sh'], {
      cwd: fixture,
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_VERSION: version,
        PATH: `${binDirectory}:${process.env.PATH}`,
        TEST_LOG: logFile,
      },
    })

    expect(result.status).toBe(supported ? 0 : 1)
    if (!supported) {
      expect(result.stderr).toContain(
        'Node.js ^20.19.0 || ^22.13.0 || >=24.0.0 is required.',
      )
      expect(readFileSync(logFile, 'utf8')).not.toContain('npm')
    }
  })

  it('uses npm ci when package-lock.json exists', () => {
    const { binDirectory, fixture } = createInitFixture()
    const logFile = resolve(fixture, 'commands.log')

    const result = spawnSync('bash', ['./scripts/init.sh'], {
      cwd: fixture,
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_VERSION: 'v20.19.0',
        PATH: `${binDirectory}:${process.env.PATH}`,
        TEST_LOG: logFile,
      },
    })

    expect(result.status).toBe(0)
    expect(readFileSync(logFile, 'utf8')).toContain('npm ci')
  })

  it('preserves an existing .env.local byte for byte', () => {
    const { binDirectory, fixture } = createInitFixture()
    const logFile = resolve(fixture, 'commands.log')
    const existingEnvironment = 'VITE_SUPABASE_URL=https://existing.example\n'
    writeFileSync(resolve(fixture, '.env.local'), existingEnvironment)

    const result = spawnSync('bash', ['./scripts/init.sh'], {
      cwd: fixture,
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_VERSION: 'v20.19.0',
        PATH: `${binDirectory}:${process.env.PATH}`,
        TEST_LOG: logFile,
      },
    })

    expect(result.status).toBe(0)
    expect(readFileSync(resolve(fixture, '.env.local'), 'utf8')).toBe(existingEnvironment)
    expect(result.stdout).toContain('3. Preparing local environment')
  })

  it('creates .env.local from .env.example only when absent', () => {
    const { binDirectory, fixture } = createInitFixture()
    const logFile = resolve(fixture, 'commands.log')
    const exampleEnvironment = readFileSync(resolve(fixture, '.env.example'), 'utf8')

    const result = spawnSync('bash', ['./scripts/init.sh'], {
      cwd: fixture,
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_VERSION: 'v20.19.0',
        PATH: `${binDirectory}:${process.env.PATH}`,
        TEST_LOG: logFile,
      },
    })

    expect(result.status).toBe(0)
    expect(readFileSync(resolve(fixture, '.env.local'), 'utf8')).toBe(exampleEnvironment)
    expect(statSync(resolve(fixture, '.env.local')).mode & 0o777).toBe(0o600)
  })

  it('runs skill sync, npm test, npm run lint, and npm run build in order', () => {
    const { binDirectory, fixture } = createInitFixture()
    const logFile = resolve(fixture, 'commands.log')

    const result = spawnSync('bash', ['./scripts/init.sh'], {
      cwd: fixture,
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_VERSION: 'v20.19.0',
        PATH: `${binDirectory}:${process.env.PATH}`,
        TEST_LOG: logFile,
      },
    })

    expect(result.status).toBe(0)
    expect(
      readFileSync(resolve(fixture, '.agents/skills/hackathon-rapid-ui/SKILL.md')),
    ).toEqual(readFileSync(resolve(fixture, 'skills/hackathon-rapid-ui/SKILL.md')))

    const commandLog = readFileSync(logFile, 'utf8')
    expect(commandLog.indexOf('npm ci')).toBeLessThan(commandLog.indexOf('npm test'))
    expect(commandLog.indexOf('npm test')).toBeLessThan(commandLog.indexOf('npm run lint'))
    expect(commandLog.indexOf('npm run lint')).toBeLessThan(commandLog.indexOf('npm run build'))
  })
})
