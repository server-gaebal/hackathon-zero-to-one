// Static scenery in world space. A fixed seed keeps the skyline stable across resizes.
export function paintField(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  unit: number,
  cameraX: number,
): void {
  ctx.save()
  ctx.setTransform(unit, 0, 0, -unit, width / 2 - cameraX * unit, height / 2 + 2 * unit)
  ctx.lineJoin = ctx.lineCap = 'round'
  let seed = 1225
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  type Ink = string | CanvasGradient
  function wash(top: number, bottom: number, ...colors: string[]) {
    const g = ctx.createLinearGradient(0, top, 0, bottom)
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
    return g
  }
  function oval(x: number, y: number, w: number, h: number, ink: Ink) {
    ctx.fillStyle = ink
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  function glow(x: number, y: number, r: number, color: string, aspect = 1) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, aspect)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    oval(0, 0, r, r, g)
    ctx.restore()
  }
  function box(x: number, y: number, w: number, h: number, ink: Ink, r = 0.02) {
    ctx.fillStyle = ink
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
  }
  function shape(path: string, ink: Ink) {
    ctx.fillStyle = ink
    ctx.fill(new Path2D(path))
  }

  box(-24, 1, 48, 12, wash(8, 4, '#213264', '#595489', '#af7fa2', '#ffbe9b', '#ffe2ad'))
  for (let i = 0; i < 235; i++) {
    const x = random() * 26 - 13, y = 5 + random() * 4, r = 0.005 + random() * 0.015
    oval(x, y, r, r, '#fff4cc')
    if (i % 8 === 0) {
      glow(x, y, 0.18, '#ffeab691')
      oval(x, y, 0.009, 0.07, '#fffbe3')
      oval(x, y, 0.055, 0.009, '#fffbe3')
    }
  }
  glow(0.85, 5.86, 1.66, '#ffe7aabf')
  oval(0.85, 5.86, 0.34, 0.34, '#fff3cf')
  for (let i = 0; i < 3; i++) {
    for (let x = -14; x < 15; x += 1.1 + random() * 2) {
      ctx.save()
      ctx.translate(x, 2.5)
      ctx.scale(1.5 + random(), 1.7 + random() * 1.24 - i * 0.38)
      shape('M-1.6 0 Q-.43 .66 -.14 .93 Q0 1.1 .18 .92 L1.38 0', ['#ba92af', '#907fa2', '#716c94'][i])
      shape('M-.64 .54 L-.14 .93 Q0 1.1 .18 .92 L.53 .65 L.22 .76 L.24 .64 L-.04 .88 L-.26 .67 L-.29 .75Z', '#ffe6d9ac')
      ctx.restore()
    }
  }
  for (let i = 0; i < 340; i++) {
    const x = random() * 26 - 13, y = 3.58 + 0.25 * Math.sin(x * 2) + random() * 0.5
    shape(`M${x} ${y} l-.33 -1.7 h.66Z`, i % 2 ? '#525879' : '#616184')
  }
  box(-24, -7, 48, 10.14, wash(3.15, -4.7, '#ffcfae', '#dbbfd1', '#f7e6e0', '#ecdfeb', '#b1b9d8'))

  function cottage(x: number, y: number, k: number, red: boolean) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(k, k)
    const wood = red ? '#9a4950' : '#407071'
    box(0.34, 1.35, 0.22, 0.63, '#844956')
    box(0.29, 1.93, 0.33, 0.11, '#fff0e4')
    for (let j = 0; j < 5; j++) glow(0.45 + j * j * 0.014, 2.06 + j * 0.14, 0.14 + j * 0.05, '#fff3e661')
    shape('M-.83 0V1.13L0 1.86L.83 1.13V0Z', wood)
    for (let n = 1; n <= 7; n++) box(-0.83, n * 0.15, 1.66, 0.016, '#532c423d')
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.scale(side, 1)
      shape('M-.06 1.72 L.96 .88 Q1.14 .92 1.05 1.1 L0 2.01Z', '#51314c')
      shape('M-.04 1.85 L.92 1.03 Q1.24 .94 1.12 1.31 L.19 2.08 Q.06 2.17 -.04 2.14Z', wash(2, 1, '#fff6e7', '#e6deef', '#c6bfdc'))
      box(0.28, 0.3, 0.45, 0.6, '#5b3445', 0.06)
      box(0.33, 0.36, 0.35, 0.49, wash(0.84, 0.36, '#fff5aa', '#ff9941'))
      box(0.49, 0.36, 0.03, 0.49, '#a44934')
      box(0.33, 0.58, 0.35, 0.03, '#a44934')
      box(0.24, 0.27, 0.52, 0.09, '#fff0e3')
      glow(0.49, 0.62, 0.68, '#ffb436a3')
      ctx.restore()
    }
    box(-0.19, 0, 0.38, 0.89, '#512d43', 0.15)
    oval(0, 1.3, 0.17, 0.17, '#ffe882')
    glow(0, 1.3, 0.38, '#ffac53b8')
    ctx.restore()
  }
  for (let i = -7; i <= 7; i++)
    cottage(i * 1.84 - 0.45, 2.55 + 0.18 * random(), 0.62 + random() * 0.31, i % 2 === 0)

  function drift(x: number, y: number, w: number, h: number) {
    oval(x, y, w, h, wash(y + h, y - h, '#fff2e0', '#f4dfdf', '#c3bfd9'))
  }
  for (let i = 0; i < 38; i++) drift(i * 0.7 - 13, 2.34, 1 + random(), 0.38 + random() * 0.29)
  function fir(x: number, v: number, k: number) {
    glow(x, v, 1.5 * k, '#68609492', 0.23)
    ctx.save()
    ctx.translate(x, v)
    ctx.scale(k, k)
    box(-0.15, 0, 0.3, 0.8, '#714451')
    for (let n = 0; n < 3; n++) {
      ctx.save()
      ctx.translate(0, 0.41 + n * 0.69)
      ctx.scale(1 - n * 0.19, 1 - n * 0.085)
      shape('M-1 .3 Q-1.17 .06 -.79 -.02 Q-.38 -.18 0 -.09 Q.57 -.18 .94 .03 Q1.18 .16 .96 .45 L0 1.73Z', wash(1, -0.12, '#478680', '#204553'))
      shape('M-.99 .57 Q-.5 1.27 -.21 1.82 Q0 2.16 .21 1.82 L1 .52 Q1.25 .02 .65 .21 Q.32 .02 -.02 .22 Q-.36 .03 -.65 .23 Q-1.26 .13 -.99 .57', wash(1.8, 0.1, '#fff7e9', '#fbe4db', '#c3bed9'))
      ctx.restore()
    }
    ctx.restore()
  }
  for (let i = -10; i <= 10; i++) {
    if (i !== 0) fir(i * 1.32, 2.18 + random() * 0.23, 0.43 + random() * 0.32)
  }
  for (const x of [-11.6, -8, -4.3, -2.65, 2.86, 4.49, 8.2, 11.6]) {
    fir(x, 1.83, 0.92 + random() * 0.43)
    drift(x - 0.3, 1.86, 0.78, 0.21)
  }
  const posts = [-10, -6.1, -1.9, 1.9, 6.1, 10]
  for (let j = 1; j < posts.length; j++) {
    const a = posts[j - 1], b = posts[j]
    ctx.strokeStyle = '#403548'
    ctx.lineWidth = 0.025
    ctx.beginPath()
    ctx.moveTo(a, 3.32)
    ctx.quadraticCurveTo((a + b) / 2, 2.46, b, 3.32)
    ctx.stroke()
    for (let n = 1; n < 14; n++) {
      const t = n / 14, x = a + (b - a) * t, y = 3.32 - 1.72 * t * (1 - t)
      box(x - 0.022, y - 0.08, 0.044, 0.09, '#4f3947')
      glow(x, y - 0.1, 0.24, '#ffaf3fd7')
      oval(x, y - 0.1, 0.052, 0.067, n % 4 === 0 ? '#ff6654' : '#fff2ae')
    }
  }
  for (const x of posts) {
    glow(x, 1.54, 1.45, '#ffd088ed', 0.42)
    box(x - 0.06, 1.7, 0.12, 1.79, '#4b3443')
    box(x - 0.14, 1.7, 0.28, 0.21, '#513047')
    box(x - 0.23, 3.18, 0.46, 0.6, '#362d45')
    box(x - 0.17, 3.26, 0.34, 0.44, wash(3.7, 3.26, '#ffb53f', '#fffbc5'))
    box(x - 0.3, 3.73, 0.6, 0.1, '#4f3441')
    oval(x, 3.83, 0.31, 0.11, '#fff1e2')
    glow(x, 3.48, 0.79, '#ffbd45c7')
    drift(x - 0.08, 1.68, 0.27, 0.09)
  }
  for (let i = 0; i < 520; i++) {
    const r = 0.01 + random() * 0.03
    oval(random() * 26 - 13, 1.52 - random() * 5, r * 1.7, r, i % 3 ? '#fffdf78c' : '#a699c24d')
  }
  for (let i = 0; i < 26; i++) drift(i - 12, -3.47, 1.68, 0.41 + random() * 0.48)
  ctx.restore()
}
