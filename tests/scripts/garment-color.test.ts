import { describe, expect, it } from 'vitest'
import { garmentProblem } from '../../scripts/lib/garment-color.mjs'

describe('garmentProblem', () => {
  it('accepts thumbnails as they are drawn on main', () => {
    // Lighting and the cotton texture make a thumbnail darker than its palette colour.
    expect(garmentProblem([216, 127, 95], '#f69675')).toBeNull()
    expect(garmentProblem([142, 167, 132], '#a2c6a4')).toBeNull()
    expect(garmentProblem([214, 206, 196], '#fff')).toBeNull()
  })

  it('reports a garment that is drawn black', () => {
    expect(garmentProblem([18, 17, 16], '#f69675')).toMatch(/dark/)
    expect(garmentProblem([16, 15, 14], '#fff')).toMatch(/dark/)
  })

  it('reports a garment that is drawn in another colour', () => {
    expect(garmentProblem([142, 167, 132], '#f69675')).toMatch(/tint/)
    expect(garmentProblem([250, 250, 250], '#9daede')).toMatch(/tint/)
  })

  it('reports a thumbnail with nothing drawn in it', () => {
    expect(garmentProblem(null, '#f69675')).toMatch(/nothing/)
  })

  it('accepts strong and dark palette colours as the studio draws them', () => {
    // The shine on the cloth draws about 16 where the palette colour has nothing.
    expect(garmentProblem([224, 17, 16], '#ff0000')).toBeNull()
    expect(garmentProblem([113, 17, 16], '#800000')).toBeNull()
    expect(garmentProblem([224, 109, 16], '#ff8000')).toBeNull()
    expect(garmentProblem([16, 15, 196], '#00f')).toBeNull()
    expect(garmentProblem([16, 206, 14], '#0f0')).toBeNull()
    expect(garmentProblem([214, 206, 14], '#ffff00')).toBeNull()
    expect(garmentProblem([214, 54, 51], '#ff4040')).toBeNull()
    expect(garmentProblem([56, 54, 51], '#404040')).toBeNull()
    expect(garmentProblem([31, 29, 28], '#1a1a1a')).toBeNull()
    expect(garmentProblem([18, 17, 16], '#000000')).toBeNull()
    expect(garmentProblem([16, 15, 14], '#000')).toBeNull()
  })

  it('still reports a strong colour that is drawn black or in another colour', () => {
    expect(garmentProblem([18, 17, 16], '#ff0000')).toMatch(/dark/)
    expect(garmentProblem([16, 15, 14], '#00f')).toMatch(/dark/)
    expect(garmentProblem([113, 17, 16], '#00f')).toMatch(/tint/)
    expect(garmentProblem([16, 206, 14], '#ff0000')).toMatch(/tint/)
  })

  it('reports a black garment that is drawn bright', () => {
    expect(garmentProblem([214, 206, 196], '#000')).toMatch(/bright/)
  })

  it('reads a palette colour given as a number', () => {
    expect(garmentProblem([216, 127, 95], 0xf69675)).toBeNull()
    expect(garmentProblem([18, 17, 16], 0xf69675)).toMatch(/dark.* for #f69675$/)
  })

  it('reports a palette colour it cannot read instead of passing it', () => {
    for (const color of ['white', 'rgb(246, 150, 117)', 'f69675', '#f6967', '#gggggg', '', undefined, null, -1, 1.5])
      expect(garmentProblem([216, 127, 95], color)).toMatch(/cannot be read/)
  })
})
