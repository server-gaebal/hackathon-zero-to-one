// Static layer, painted once per resize. Origin is the doorstep at v = 1.45.
export function paintPost(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  unit: number,
): void {
  ctx.save()
  ctx.setTransform(unit, 0, 0, unit, width / 2, height / 2 + 0.55 * unit)
  ctx.lineJoin = ctx.lineCap = 'round'
  let seed = 2412
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  type Paint = string | CanvasGradient
  function wash(y: number, h: number, ...colors: string[]) {
    const g = ctx.createLinearGradient(0, y, 0, y + h)
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
    return g
  }
  function box(x: number, y: number, w: number, h: number, fill: Paint, r = 0.04) {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fillStyle = fill
    ctx.fill()
  }
  function oval(x: number, y: number, rx: number, ry: number, fill: Paint) {
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fillStyle = fill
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
  function path(d: string, ink: Paint, stroke = 0) {
    const p = new Path2D(d)
    if (stroke) {
      ctx.lineWidth = stroke
      ctx.strokeStyle = ink
      ctx.stroke(p)
    } else {
      ctx.fillStyle = ink
      ctx.fill(p)
    }
  }
  function lamp(x: number, y: number, r: number) {
    glow(x, y, 7 * r, '#ff922acc')
    glow(x, y, 3 * r, '#ffdf58')
    oval(x, y, r, r, '#fffeda')
  }

  // Distant houses on the hills
  box(-14, -10, 28, 10, wash(-7, 5, '#202852', '#594580', '#b878a2', '#ffc59f'), 0)
  for (let i = 0; i < 220; i++) {
    const x = rand() * 24 - 12,
      y = -8 + 5 * rand()
    if (i % 8 === 0) lamp(x, y, 0.022)
    else oval(x, y, 0.012, 0.012, '#fff9df')
  }
  glow(-6.4, -4.78, 1.6, '#ffdfae98')
  oval(-6.4, -4.78, 0.32, 0.32, '#fff5d6')
  for (let i = 0; i < 3; i++) {
    for (let x = -14; x < 15; x += rand() * 2 + 1) {
      oval(x, -1.6 + 0.52 * i, 3, rand() + 1.4, ['#936d99', '#735f8e', '#595880'][i])
    }
  }
  for (let x = -13; x < 13; x += 0.7 + rand()) {
    ctx.save()
    ctx.translate(x, -2.42 + rand() * 0.59)
    box(-0.52, -0.51, 1.04, 1.76, '#714967')
    path('M-.68 -.46 L0 -1.08 .68 -.46Z', '#894762')
    path('M-.68 -.46 L0 -1.08 .68 -.46', '#efd7e8', 0.14)
    for (const dx of [-0.25, 0.25]) {
      box(dx - 0.1, -0.32, 0.2, 0.25, '#ffcf7e')
      glow(dx, -0.2, 0.5, '#ff9e5e96')
    }
    ctx.restore()
  }
  box(-14, -1.25, 28, 10, wash(-1.25, 7, '#b19fc6', '#ffe6de', '#f5ebf0', '#c4c4e2', '#9296c6'))
  for (let i = 0; i < 45; i++) {
    oval(24 * rand() - 12, -1, 0.6 + rand(), rand() * 0.6 + 0.1, wash(-1.5, 0.9, '#fff4ed', '#b5afd5'))
  }

  // Packed snow path, snow dust and lantern reflections
  glow(0, 0, 6, '#483268bb', 0.24)
  path('M-1 0 Q-1.6 3 -4 7 H4 Q1.5 3 1 0', wash(0, 6, '#e8ab91', '#ffdebd88', '#fff0dc28'))
  for (const s of [-1, 1]) {
    glow(2.55 * s, 0.15, 2.2, '#ffb957db', 0.6)
    glow(2.55 * s, 0.35, 1.6, '#fff49bb3', 0.47)
    glow(6 * s, 0, 3, '#565087a1', 0.42)
  }
  for (let i = 0; i < 1700; i++) {
    const x = rand() * 24 - 12,
      y = rand() * 6
    oval(x, y, 0.014 + rand() ** 4 * 0.12, 0.011 + rand() * 0.016, i % 3 ? '#ffffff81' : '#6d638d23')
  }
  glow(0, 0.65, 2.1, '#ffce88ba', 0.7)

  // Chalet, log siding and chimney
  box(-3.95, -3.42, 7.9, 3.45, '#562338', 0.12)
  for (let i = 0; i < 11; i++) {
    const y = -3.4 + i * 0.3
    box(-4, y, 8, 0.3, wash(y, 0.3, '#c97746', '#9e4c36', '#7c362c', '#55202b'), 0.08)
    for (let j = 0; j < 15; j++) {
      oval(rand() * 7.4 - 3.7, y + 0.08 + rand() * 0.15, rand() * 0.35, 0.008, '#5d262745')
    }
  }
  box(-3.95, -0.27, 7.9, 0.25, wash(-0.27, 0.25, '#a74739', '#511f26'))
  for (const s of [-1, 1]) {
    box(3.76 * s - 0.15, -3.2, 0.3, 3.12, '#702534')
    box(3.76 * s - 0.1, -3.2, 0.17, 3.12, '#ba3834')
  }
  box(2.27, -5.24, 0.6, 1.8, '#762c3b')
  for (let i = 0; i < 6; i++) box(2.3, -5.14 + i * 0.17, 0.47, 0.14, '#b35149')
  box(2.18, -5.34, 0.78, 0.25, '#68213b')
  box(2.11, -5.49, 0.92, 0.22, '#ffedf4', 0.11)
  for (let i = 0; i < 8; i++) {
    glow(2.55 + i * i * 0.028, -5.63 - 0.21 * i, 0.26 + i * 0.06, '#ffefd841')
  }
  box(-4, -3.41, 8, 0.95, wash(-3.41, 0.95, '#2a1028dc', '#2a102800'))
  path('M-4.4 -3.24 L-3.64 -4.92 H3.64 L4.4 -3.24Z', '#91293c')
  path(
    'M-4.38 -3.69 L-3.74 -5.01 Q-3.67 -5.16 -3.44 -5.16 H3.44 Q3.67 -5.16 3.74 -5.01 L4.38 -3.69Z',
    wash(-5.16, 1.5, '#fff7f6', '#ebdeee', '#a098ca'),
  )
  box(-4.56, -3.79, 9.12, 0.54, wash(-3.79, 0.54, '#f45a39', '#b7232f', '#54162b'), 0.17)
  box(-4.6, -3.99, 9.2, 0.4, wash(-3.99, 0.4, '#f4e4f1', '#c3bedd'), 0.19)
  for (let i = 0; i < 38; i++) {
    oval(-4.38 + 0.237 * i, -3.8, 0.21, 0.15 + rand() * 0.22, wash(-4, 0.56, '#f7e7f1', '#ada4d2'))
  }
  const gable = 'M-2.34 -3.46 L0 -5.54 2.34 -3.46'
  path(gable, '#702734')
  for (let i = 0; i < 7; i++) {
    const w = 2.08 - i * 0.29
    box(-w, -3.79 - i * 0.26, w * 2, 0.235, '#a64a36')
  }
  path(gable, '#582034', 0.45)
  path(gable, '#cc3428', 0.3)
  path('M-2.39 -3.63 L0 -5.74 2.39 -3.63', '#cabde0', 0.37)
  path('M-2.39 -3.71 L0 -5.82 2.39 -3.71', '#fff0f2', 0.28)
  // Round attic window
  oval(0, -4.49, 0.5, 0.5, '#5e2631')
  oval(0, -4.49, 0.42, 0.42, '#ffbc4c')
  oval(0, -4.49, 0.36, 0.36, '#fff7ab')
  path('M0 -4.9 V-4.08 M-.4 -4.49 H.4', '#99402a', 0.065)
  glow(0, -4.49, 0.97, '#ffc24287')

  // Bay windows, swags and lamps
  for (const s of [-1, 1]) {
    ctx.save()
    ctx.translate(2.52 * s, -1.55)
    glow(0, 0, 1.86, '#ff9e2f')
    box(-1, -1.12, 2, 2.25, '#592432', 0.21)
    box(-0.92, -1.04, 1.84, 2.09, '#ca422b', 0.18)
    box(-0.84, -0.96, 1.68, 1.91, wash(-0.96, 1.91, '#ff8e28', '#fff799', '#ffc052'), 0.13)
    for (let i = 0; i < 33; i++) {
      oval(rand() * 1.55 - 0.77, rand() * 1.7 - 0.86, 0.045, 0.045, '#fffbdc64')
    }
    for (const dx of [-0.3, 0.3]) {
      box(dx - 0.042, -1, 0.084, 2, '#9f4220')
    }
    for (const y of [-0.45, 0.33]) box(-0.86, y, 1.72, 0.09, '#9f4220')
    glow(0, -0.06, 1.3, '#ffbf3689')
    box(-1.1, 0.9, 2.2, 0.24, '#6d1c24', 0.1)
    box(-1.09, 0.83, 2.18, 0.19, '#ffede6', 0.1)
    for (let i = 0; i < 28; i++) {
      const x = -1.52 + 0.11 * i,
        y = -1.62 + 0.45 * Math.sin((Math.PI * i) / 27)
      oval(x, y, 0.16, 0.12 + rand() * 0.07, i % 2 ? '#184d42' : '#396742')
    }
    for (let i = 1; i < 28; i += 3) {
      const x = -1.52 + 0.11 * i,
        y = -1.62 + 0.45 * Math.sin((Math.PI * i) / 27)
      lamp(x, y + 0.08, 0.049)
      oval(x + 0.13, y - 0.03, 0.061, 0.061, '#ce2832')
      oval(x + 0.117, y - 0.05, 0.018, 0.018, '#ff9889')
    }
    ctx.restore()
    const x = s * 1.23
    box(x - 0.16, -2.14, 0.32, 0.63, '#5d2033', 0.08)
    box(x - 0.11, -2.04, 0.22, 0.42, '#ffeb95')
    lamp(x, -1.82, 0.11)
  }

  // Door surround, enamel panels and holly
  box(-1.08, -2.89, 2.16, 2.93, '#4c172a', 0.2)
  box(-1, -2.81, 2, 2.81, '#d04931', 0.16)
  box(-0.88, -2.74, 1.76, 2.74, wash(-2.74, 2.74, '#032d30', '#21665b', '#114243'), 0.1)
  for (const s of [-1, 1]) {
    box(s * 0.39 - 0.32, -1.14, 0.64, 0.97, '#397963')
    box(s * 0.39 - 0.28, -1.1, 0.56, 0.88, '#10433c')
    box(s * 0.39 - 0.23, -1.05, 0.46, 0.77, '#1d594d')
  }
  box(-0.68, -2.49, 1.36, 1.23, '#d4a357', 0.16)
  box(-0.61, -2.42, 1.22, 1.09, wash(-2.42, 1.09, '#f98e37', '#fff895'), 0.12)
  path('M0 -2.43 V-1.31 M-.64 -1.89 H.64', '#995528', 0.07)
  glow(0, -1.9, 1, '#ffca555b')
  for (let i = 0; i < 46; i++) {
    const a = (i * Math.PI) / 23,
      x = 0.41 * Math.cos(a),
      y = -1.86 + 0.41 * Math.sin(a)
    oval(x, y, 0.105 + rand() * 0.045, 0.12, ['#184830', '#347542', '#25623e'][i % 3])
  }
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7
    oval(0.41 * Math.cos(a), -1.86 + 0.41 * Math.sin(a), 0.05, 0.05, i % 2 ? '#ffd052' : '#e62a28')
  }
  path('M0 -2.32 L-.25 -2.47 V-2.17 L0 -2.32 .25 -2.47 V-2.17Z', '#d32b1b')
  oval(0, -2.32, 0.09, 0.09, '#ff5443')
  oval(0.68, -1.18, 0.105, 0.105, '#683226')
  oval(0.68, -1.21, 0.093, 0.093, wash(-1.3, 0.17, '#fffcb0', '#ec9735'))
  box(-1.24, -0.09, 2.48, 0.23, '#87472f', 0.09)
  box(-1.27, -0.11, 2.54, 0.13, '#ffebdf', 0.06)

  // Hanging enamel sign with folded envelope and gold piping
  for (const x of [-0.99, 0.99]) box(x - 0.045, -4.46, 0.09, 1.1, '#57272a')
  box(-1.55, -3.77, 3.1, 1.11, '#531b27', 0.25)
  box(-1.54, -3.81, 3.08, 1.05, wash(-3.8, 1, '#fff2a4', '#df8c2a', '#ffd668'), 0.24)
  box(-1.47, -3.74, 2.94, 0.91, wash(-3.74, 0.91, '#e3402f', '#a71728', '#81182a'), 0.18)
  box(-1.25, -3.5, 0.61, 0.42, '#fff1c3', 0.05)
  path('M-1.23 -3.46 L-.94 -3.24 -.66 -3.46', '#be3824', 0.035)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.font = '700 0.54px "Pretendard Variable", sans-serif'
  ctx.fillStyle = '#781723'
  ctx.fillText('X우체국', 0.39, -3.2, 1.78)
  ctx.fillStyle = '#fff4b7'
  ctx.fillText('X우체국', 0.39, -3.25, 1.78)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) lamp(s * (0.28 + i * 0.255), -5.28 + i * 0.222, 0.049)
  }

  function pine(x: number, y: number, k: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(k, k)
    glow(0, 0, 1.74, '#364377ab', 0.26)
    box(-0.17, -1.02, 0.34, 1.06, '#592f40')
    for (let i = 0; i < 4; i++) {
      ctx.save()
      ctx.translate(0, -0.48 - i * 0.87)
      ctx.scale(1 - 0.15 * i, 1 - 0.08 * i)
      path(
        'M0 -2.1 Q-.4 -1.1 -1.33 -.37 Q-1.62 .1 0 .17 Q1.62 .1 1.33 -.37 Q.4 -1.1 0 -2.1',
        wash(-2, 2.2, '#408775', '#195257', '#192c48'),
      )
      path(
        'M-.14 -2.08 Q0 -2.33 .14 -2.08 Q.48 -1.25 1.33 -.56 Q1.55 -.24 1.16 -.25 Q.9 -.25 .74 -.35 Q.59 .02 .16 -.2 Q-.11 .08 -.45 -.29 Q-.87 -.1 -.96 -.38 Q-1.58 -.15 -1.33 -.56 Q-.48 -1.25 -.14 -2.08',
        wash(-1.75, 1.63, '#ffefef', '#e2dbef', '#999bce'),
      )
      ctx.restore()
    }
    for (let i = 0; i < 19; i++) {
      const y = -0.54 - rand() * 3.33
      lamp((rand() - 0.5) * (2.62 + y * 0.51), y, 0.028 + rand() * 0.021)
    }
    ctx.restore()
  }
  for (const s of [-1, 1]) {
    pine(s * 9.45, -0.53, 1.19)
    pine(s * 7.36, -0.42, 0.77)
    pine(s * 5.04, 0.26, 1.04)
    pine(s * 6.31, 0.39, 0.57)
    for (let i = 0; i < 27; i++) {
      const x = s * (3.57 + rand() * 8.5),
        y = rand() * 0.38
      oval(x, y, 0.23 + rand() * 0.6, 0.14 + rand() * 0.21, wash(y - 0.25, 0.53, '#fff4f1', '#bbb9dc'))
    }
  }
  ctx.restore()
}
