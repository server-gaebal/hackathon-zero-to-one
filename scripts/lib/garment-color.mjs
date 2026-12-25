// Judges the average colour of a fitting-room thumbnail against the palette
// colour it was drawn from. Used by scripts/render-check.mjs.

const weights = [0.299, 0.587, 0.114]
const luma = (rgb) => rgb.reduce((sum, value, k) => sum + value * weights[k], 0)

// Lighting and the cotton texture keep about 0.85 of the palette brightness.
const kept = 0.85
// The shine on the cloth draws about 16 where the palette colour has nothing.
const shine = 16
// Below this, two or three levels of difference already change the tint.
const dim = 40

// Reads what three.js reads from the palette: #rgb, #rrggbb or a number.
function parse(color) {
  if (Number.isInteger(color) && color >= 0 && color <= 0xffffff)
    return [color >> 16, (color >> 8) & 255, color & 255]
  const digits = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color)?.[1]
  if (!digits) return null
  const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits
  return [0, 2, 4].map((k) => parseInt(full.slice(k, k + 2), 16))
}

// The share of each channel, so that brightness does not count.
function tint(rgb) {
  const sum = rgb[0] + rgb[1] + rgb[2] || 1
  return rgb.map((value) => value / sum)
}

// Returns what is wrong, as words that follow the garment's name, or null when
// the drawn colour matches.
export function garmentProblem(drawn, color) {
  if (!drawn) return 'has nothing drawn'
  const wanted = parse(color)
  if (!wanted) return 'has a palette colour that cannot be read: ' + String(color)
  const expected = wanted.map((value) => Math.max(kept * value, shine))
  const name = typeof color === 'number' ? '#' + color.toString(16).padStart(6, '0') : color
  const text = 'rgb(' + drawn.join(', ') + ') for ' + name
  const brightness = luma(drawn) / luma(expected)
  if (brightness < 0.6) return 'is drawn too dark: ' + text
  if (brightness > 2) return 'is drawn too bright: ' + text
  if (Math.max(...expected) < dim) return null
  const seen = tint(drawn)
  const palette = tint(expected)
  const distance = Math.hypot(seen[0] - palette[0], seen[1] - palette[1], seen[2] - palette[2])
  // The warm studio lights move the tint by about 0.02.
  if (distance > 0.06) return 'is drawn in the wrong tint: ' + text
  return null
}
