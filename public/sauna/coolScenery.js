import * as T from '/sauna/three.js'
import { draw } from './art.js'

// Stable grain and snow patterns when the visitor leaves and returns.
function pattern(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function ramp(c, h, colors) {
  const grad = c.createLinearGradient(0, 0, 0, h)
  colors.forEach((v, i) => grad.addColorStop(i / (colors.length - 1), v))
  return grad
}
function oval(c, x, y, w, h, fill) {
  c.fillStyle = fill
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, 2 * Math.PI)
  c.fill()
}
function wash(c, x, y, r, color) {
  const grad = c.createRadialGradient(x, y, 0, x, y, r)
  grad.addColorStop(0, color)
  grad.addColorStop(1, color.slice(0, 7) + '00')
  oval(c, x, y, r, r, grad)
}
function sparkle(c, x, y, r) {
  c.fillStyle = '#fffef2'
  c.beginPath()
  c.moveTo(x, y - r)
  for (const [dx, dy] of [
    [0.62, 0],
    [0, 1],
    [-0.62, 0],
    [0, -1],
  ])
    c.quadraticCurveTo(x, y, x + dx * r, y + dy * r)
  c.fill()
}

export function landscape(ice) {
  const rand = pattern(72)
  const map = draw(1280, 768, (c) => {
    c.scale(2.5, 1.5)
    c.fillStyle = ramp(
      c,
      380,
      ice
        ? ['#253f83', '#577bc3', '#87dce8', '#fdd7d1']
        : ['#68bcca', '#b7e7df', '#ffe9ac', '#fff2ca'],
    )
    c.fillRect(0, 0, 512, 512)
    if (ice) {
      for (let i = 0; i < 120; i++) {
        const x = i * 4.4,
          y = 146 + 36 * Math.cos(i * 0.056) + 12 * Math.sin(i * 0.11)
        const g = c.createLinearGradient(x, y - 145, x, y + 26)
        g.addColorStop(0, '#48ffea00')
        g.addColorStop(0.85, '#68ffe755')
        g.addColorStop(1, '#7afffd00')
        c.fillStyle = g
        c.fillRect(x, y - 145, 4.6, 172)
      }
      for (let i = 0; i < 90; i++) oval(c, rand() * 512, rand() * 255, 1, 1, '#ffffffcc')
      for (const [x, y] of [
        [120, 169],
        [233, 80],
        [416, 184],
        [289, 201],
      ])
        sparkle(c, x, y, 9)
    } else {
      for (const [x, y] of [
        [117, 169],
        [409, 214],
        [206, 99],
      ]) {
        for (let i = -1; i <= 1; i++)
          oval(c, x + i * 27, y + (i ? 5 : 0), i ? 24 : 25, i ? 10 : 18, '#fffcdf')
      }
    }
    wash(c, 337, 137, 105, ice ? '#eefeff96' : '#fff596dd')
    oval(c, 337, 137, ice ? 24 : 20, ice ? 34 : 43, ice ? '#fffef1' : '#fff6ad')
    const hills = ice
      ? ['#a5c5e6', '#7093c8', '#426ba1', '#d5f2ff']
      : ['#a2c69a', '#73ad82', '#3b8673', '#85b76b']
    for (let layer = 0; layer < 4; layer++) {
      const height = (x) =>
        254 + layer * 47 + Math.sin(x * 0.012 + layer * 2.3) * 31 + Math.cos(x * 0.023 + layer) * 12
      c.fillStyle = hills[layer]
      c.beginPath()
      c.moveTo(-5, 512)
      for (let x = -5; x < 522; x += 3) c.lineTo(x, height(x))
      c.lineTo(522, 512)
      c.fill()
      if (layer === 0 || layer === 3) continue
      for (let x = -8; x < 530; x += 12 + rand() * 19) {
        const h = 23 + rand() * 50 + (layer === 2 ? Math.abs(x - 256) * 0.23 : 0)
        const y = height(x) + 10
        c.save()
        c.translate(x, y)
        c.scale(h / 90, h / 90)
        for (let j = 0; j < 3; j++) {
          const w = 16 + j * 6,
            top = -90 + j * 21
          c.fillStyle = hills[layer]
          c.beginPath()
          c.moveTo(-w, top + 42)
          c.quadraticCurveTo(0, top - 35, w, top + 42)
          c.quadraticCurveTo(0, top + 53, -w, top + 42)
          c.fill()
          if (ice && j === 0) {
            c.fillStyle = layer === 1 ? '#bfe4ff' : '#d2edff'
            c.beginPath()
            c.moveTo(-w * 0.74, top + 25)
            c.quadraticCurveTo(0, top - 24, w * 0.74, top + 25)
            c.quadraticCurveTo(0, top + 19, -w * 0.74, top + 25)
            c.fill()
          }
        }
        c.restore()
      }
    }
    if (ice) {
      c.fillStyle = ramp(c, 512, ['#839de1', '#75baea', '#ace9ff'])
      c.beginPath()
      c.moveTo(180, 366)
      c.quadraticCurveTo(229, 396, 352, 366)
      c.lineTo(512, 512)
      c.lineTo(0, 512)
      c.fill()
      for (let i = 0; i < 32; i++)
        oval(c, 260 + rand() * 80, 390 + rand() * 115, rand() * 12, 1.4, '#ffffff87')
    } else {
      // A little cabin with a lit window on the far bank.
      c.fillStyle = '#aa6944'
      c.fillRect(282, 306, 69, 45)
      c.fillStyle = '#df7349'
      c.beginPath()
      c.moveTo(270, 310)
      c.lineTo(316, 274)
      c.lineTo(363, 310)
      c.fill()
      c.fillStyle = '#fff4ab'
      c.fillRect(295, 318, 13, 15)
      c.fillRect(323, 318, 13, 15)
      wash(c, 317, 324, 52, '#ffce7170')
    }
    for (let i = 0; i < 28; i++) {
      const x = rand() * 512,
        y = 405 + rand() * 90
      oval(c, x, y, 3 + rand() * 5, 2, ice ? '#ffffff' : '#fff4b4')
    }
    if (ice)
      for (let i = 0; i < 40; i++) oval(c, rand() * 512, 170 + rand() * 252, 1.9, 1.9, '#ffffff')
    const shade = c.createRadialGradient(256, 256, 218, 256, 256, 370)
    shade.addColorStop(0, '#24254200')
    shade.addColorStop(1, '#212c4166')
    c.fillStyle = shade
    c.fillRect(0, 0, 512, 512)
    if (ice) {
      // Cut the sky to the vault outline, including the straight lower jambs.
      c.globalCompositeOperation = 'destination-in'
      c.beginPath()
      c.ellipse(256, 390, 267, 367, 0, Math.PI, 2 * Math.PI)
      c.lineTo(523, 512)
      c.lineTo(-11, 512)
      c.fillStyle = '#fff'
      c.fill()
    }
  })
  return new T.MeshBasicMaterial({ map, alphaTest: 0.5 })
}

export function surface(ice, floor) {
  const rand = pattern(ice ? 98 : 12)
  const map = draw(1024, 1024, (c, w, h) => {
    c.fillStyle = ramp(
      c,
      h,
      ice ? ['#85b7da', '#ccf5ff', '#a8d9f0'] : ['#dc9e63', '#ffda99', '#edb979'],
    )
    c.fillRect(0, 0, w, h)
    if (ice && floor) {
      wash(c, 500, 520, 525, '#2365bbee')
      for (let i = 0; i < 160; i++) {
        const x = rand() * w,
          y = rand() * h
        oval(c, x, y, rand() * 3, rand() * 3, '#ffffff9a')
        if (i % 10 === 0) sparkle(c, x, y, 11)
      }
      for (let i = 0; i < 14; i++) {
        c.save()
        c.translate(512, 512)
        c.rotate(i * 2.4)
        c.beginPath()
        c.moveTo(-100, 440)
        c.quadraticCurveTo(50, 120 + rand() * 240, 183, 460)
        c.fillStyle = '#b6fbff33'
        c.fill()
        c.restore()
      }
    } else if (ice) {
      const rows = 6,
        cols = 9
      for (let j = 0; j < rows; j++)
        for (let i = -1; i < cols; i++) {
          const x = ((i + (j % 2) * 0.5) * w) / cols,
            y = (j * h) / rows
          c.save()
          c.translate(x, y)
          c.beginPath()
          c.roundRect(1, 1, w / cols - 2, h / rows - 2, 9)
          c.fillStyle = ramp(c, h / rows, [
            '#ffffffbf',
            '#cdfeff26',
            rand() > 0.5 ? '#458ac73a' : '#266eb422',
            '#5f8fc443',
          ])
          c.fill()
          c.strokeStyle = '#e2ffff88'
          c.stroke()
          c.clip()
          c.fillStyle = '#ffffff24'
          c.transform(1, 0, -0.37, 1, rand() * 120, 0)
          c.fillRect(0, 0, 23, h / rows)
          c.fillRect(29, 0, 6, h / rows)
          c.restore()
        }
    } else {
      const count = floor ? 17 : 22
      if (floor) {
        c.translate(w, 0)
        c.rotate(Math.PI / 2)
      }
      for (let i = 0; i < count; i++) {
        const x = (i * w) / count,
          span = w / count
        c.save()
        c.translate(x, 0)
        c.fillStyle = 'rgba(142,68,27,' + rand() * 0.13 + ')'
        c.fillRect(0, 0, span, h)
        c.fillStyle = '#713a1b44'
        c.fillRect(0, 0, 1.9, h)
        c.fillStyle = '#fff1bcaa'
        c.fillRect(2, 0, 1.5, h)
        const knot = rand() * h
        for (let j = 1; j < 14; j++) {
          const p = j / 14,
            t = rand() * 5
          c.beginPath()
          for (let y = 0; y <= 1024; y += 6) {
            const v = (y - knot) / 48
            c.lineTo(
              span * p +
                Math.sin(p * Math.PI) *
                  (Math.sin(y * 0.013 + t) * 1.9 + Math.sin(p * 6.28) * 9 * Math.exp(-v * v)),
              y,
            )
          }
          c.strokeStyle = j % 2 ? '#8b48151c' : '#fff5bf46'
          c.stroke()
        }
        oval(c, span * 0.5, knot, 3, 10, '#94502422')
        c.restore()
      }
    }
    if (floor) {
      for (const x of [0, w]) {
        wash(c, x, 480, 485, '#22234b55')
        wash(c, 490, x, 485, '#321e3455')
      }
      wash(c, 495, 450, 420, ice ? '#ffffff87' : '#fff7c07a')
    } else {
      for (const x of [176, 848]) wash(c, x, 480, 240, ice ? '#ffffffbd' : '#ffef998c')
      const gradient = ramp(c, h, ['#36172e70', '#29172100', '#29172100', '#29172100', '#34192c80'])
      c.fillStyle = gradient
      c.fillRect(0, 0, w, h)
    }
  })
  return new T.MeshStandardMaterial({ map, roughness: ice ? 0.27 : 0.79 })
}
