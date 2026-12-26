import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const styles = readFileSync(resolve(root, 'public/sauna/style.css'), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
)

// The last value a rule naming exactly this selector gives the property.
function declared(selector: string, property: string) {
  let value: string | undefined
  for (const [, selectors, body] of styles.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!selectors.split(',').some((one) => one.trim().replace(/\s+/g, ' ') === selector)) continue
    for (const declaration of body.split(';')) {
      const [name, ...rest] = declaration.split(':')
      if (name.trim() === property) value = rest.join(':').trim()
    }
  }
  return value
}

it('lets a finger scroll the counter conversation, which is outside any dialog at check-in', () => {
  // Every element refuses touch gestures unless a rule says otherwise.
  expect(declared('*', 'touch-action')).toBe('none')
  expect(declared('.talkScroll', 'overflow')).toBe('auto')
  expect(declared('.talkScroll', 'touch-action')).toBe('pan-y')
  expect(declared('.talkScroll *', 'touch-action')).toBe('pan-y')
})

it('keeps a pull at the top of the counter conversation from reaching the page', () => {
  // Without this a downward drag could start the browser's pull-to-refresh and restart check-in.
  expect(declared('.talkScroll', 'overscroll-behavior')).toBe('contain')
})

it('does not let the dialog cut the right side of the key ticket on a phone', () => {
  // A dialog is narrower than the key ticket below 449px unless its own limit is lifted.
  expect(declared('.keyTicket', 'width')).toBe('min(403px,92vw)')
  expect(declared('#panel:has(#visitPanel)', 'max-width')).toBe('none')
})
