import {
  chmodSync,
  existsSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export function upsertEnv(source, updates) {
  const lines = source.replace(/(?:\r?\n)+$/, '').split(/\r?\n/)

  if (lines.length === 1 && lines[0] === '') {
    lines.length = 0
  }

  for (const [key, value] of Object.entries(updates)) {
    const indexes = []

    for (let index = 0; index < lines.length; index += 1) {
      if (lines[index].startsWith(`${key}=`)) {
        indexes.push(index)
      }
    }

    if (indexes.length === 0) {
      lines.push(`${key}=${value}`)
    } else {
      lines[indexes[0]] = `${key}=${value}`

      for (let index = indexes.length - 1; index > 0; index -= 1) {
        lines.splice(indexes[index], 1)
      }
    }
  }

  return `${lines.join('\n')}\n`
}

function main(args) {
  if (args.length < 3 || args.length % 2 === 0) {
    throw new Error('Usage: env-file.mjs <path> <key> <value> [<key> <value>...]')
  }

  const [filePath, ...pairs] = args
  const resolvedPath = resolve(filePath)
  const updates = {}

  for (let index = 0; index < pairs.length; index += 2) {
    updates[pairs[index]] = pairs[index + 1]
  }

  const source = existsSync(resolvedPath) ? readFileSync(resolvedPath, 'utf8') : ''
  const fileMode = existsSync(resolvedPath)
    ? statSync(resolvedPath).mode & 0o777
    : 0o600
  const temporaryPath = resolve(dirname(resolvedPath), `.${basename(resolvedPath)}.${process.pid}.tmp`)

  writeFileSync(temporaryPath, upsertEnv(source, updates), {
    flag: 'wx',
    mode: fileMode,
  })
  chmodSync(temporaryPath, fileMode)
  renameSync(temporaryPath, resolvedPath)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2))
}
