import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const styles = readFileSync(resolve(repositoryRoot, 'src/styles.css'), 'utf8')

function declarationsFor(selector: string) {
  const declarations = new Map<string, string>()
  const blocks = styles.matchAll(/([^{}]+)\{([^{}]*)\}/g)

  for (const [, selectors, body] of blocks) {
    const matchesSelector = selectors
      .split(',')
      .some((candidate) => candidate.trim() === selector)
    if (!matchesSelector) continue

    for (const declaration of body.split(';')) {
      const separator = declaration.indexOf(':')
      if (separator < 0) continue
      declarations.set(
        declaration.slice(0, separator).trim(),
        declaration.slice(separator + 1).trim(),
      )
    }
  }

  return declarations
}

const rootDeclarations = declarationsFor(':root')

function resolveColor(value: string): string {
  const variable = value.match(/^var\((--[^)]+)\)$/)?.[1]
  if (variable) {
    const resolved = rootDeclarations.get(variable)
    if (!resolved) throw new Error(`Missing CSS variable ${variable}`)
    return resolveColor(resolved)
  }

  if (/^#[\da-f]{3}([\da-f]{3})?$/i.test(value)) return value
  throw new Error(`Unsupported color value ${value}`)
}

function declaredColor(selector: string, property: string): string {
  const declaration = declarationsFor(selector).get(property)
  if (!declaration) throw new Error(`Missing ${property} declaration for ${selector}`)

  const color = declaration.match(/var\(--[^)]+\)|#[\da-f]{3}(?:[\da-f]{3})?/i)?.[0]
  if (!color) throw new Error(`Missing color in ${selector} ${property}`)
  return resolveColor(color)
}

function relativeLuminance(hex: string): number {
  const digits = hex.slice(1)
  const expanded = digits.length === 3
    ? digits.split('').map((digit) => `${digit}${digit}`).join('')
    : digits
  const channels = expanded.match(/.{2}/g)
  if (!channels) throw new Error(`Invalid hex color ${hex}`)

  const [red, green, blue] = channels.map((channel) => {
    const value = Number.parseInt(channel, 16) / 255
    return value <= 0.04045
      ? value / 12.92
      : ((value + 0.055) / 1.055) ** 2.4
  })

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrastRatio(first: string, second: string): number {
  const lighter = Math.max(relativeLuminance(first), relativeLuminance(second))
  const darker = Math.min(relativeLuminance(first), relativeLuminance(second))
  return (lighter + 0.05) / (darker + 0.05)
}

describe('visual contrast', () => {
  it('meets WCAG contrast for actions, signal text, and control boundaries', () => {
    const actionContrast = contrastRatio(
      declaredColor('button', 'background'),
      declaredColor('button', 'color'),
    )
    const signalTextContrast = contrastRatio(
      declaredColor('.configuration-message', 'color'),
      declaredColor(':root', 'background'),
    )
    const controlBoundaryContrast = contrastRatio(
      declaredColor('input', 'border'),
      declaredColor('.editor', 'background'),
    )

    expect.soft(actionContrast, 'CTA signal against white').toBeGreaterThanOrEqual(4.5)
    expect.soft(signalTextContrast, 'signal text against canvas').toBeGreaterThanOrEqual(4.5)
    expect.soft(controlBoundaryContrast, 'control border against paper').toBeGreaterThanOrEqual(3)
  })
})
