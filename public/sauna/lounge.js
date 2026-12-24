import * as T from '/sauna/three.js'
import {
  group,
  plane,
  box,
  cyl,
  ball,
  draw,
  solid,
  glow,
  shadow,
  batch,
  linenStack,
} from './art.js'
import { finishes, jar, lettering } from './finishes.js'
import { refreshment, eggTray } from './furnishings.js'
import { upholstery } from './spa.js'
import { mailbox } from './correspondence.js'
const pi = Math.PI

// The skyline is behind the glass. The near bridge and the water move in
// perspective as you walk along the window.
export function harbour(root, updates, rooftop = false) {
  let seed = 208
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const sky = draw(4096, 1024, (c, w, h) => {
    const gradient = c.createLinearGradient(0, 0, 0, h)
    for (const [t, color] of [
      [0, '#0a1628'],
      [0.42, '#1d3352'],
      [0.72, '#655f80'],
      [0.87, '#ce8f87'],
      [1, '#f2aa77'],
    ])
      gradient.addColorStop(t, color)
    c.fillStyle = gradient
    c.fillRect(0, 0, w, h)
    function dot(x, y, r, color) {
      c.beginPath()
      c.arc(x, y, r, 0, 2 * pi)
      c.fillStyle = color
      c.fill()
    }
    for (let i = 0; i < 1600; i++) dot(rand() * w, rand() * 810, 0.3 + rand() * 1.6, '#ffffedaf')
    const mx = w * 0.528,
      my = 685
    const halo = c.createRadialGradient(mx, my, 15, mx, my, 144)
    halo.addColorStop(0, '#fff1cf9a')
    halo.addColorStop(1, '#fff1cf00')
    if (!rooftop) {
      dot(mx, my, 144, halo)
      dot(mx, my, 22, '#fff4d7')
    }
    for (let j = 0; j < 3; j++) {
      c.beginPath()
      c.moveTo(0, h)
      for (let i = 0; i < w; i += 2)
        c.lineTo(
          i,
          815 + j * 43 + 49 * Math.sin(0.009 * i + j * 4) + 15 * Math.sin(i * 0.027) + rand() * 4,
        )
      c.lineTo(w, h)
      c.fillStyle = ['#61587a', '#494665', '#303754'][j]
      c.fill()
    }
    for (let j = 0; j < 2; j++) {
      let x = 0
      while (x < w) {
        const wide = 10 + Math.floor(rand() * 31),
          y =
            970 +
            j * 21 -
            Math.floor((0.35 + rand() ** 3) * (0.7 + 0.5 * Math.sin(x * 0.021)) * 128)
        c.fillStyle = j ? '#17263a' : '#354060'
        c.fillRect(x, y, wide, h - y)
        if (rand() < 0.16) {
          c.fillRect(x + 4, y - 12, wide * 0.6, 14)
          dot(x + 5, y - 13, 1.6, '#ff8969')
        }
        for (let u = 3; u < wide - 3; u += 5)
          for (let v = y + 4; v < h; v += 7)
            if (rand() < 0.31) {
              c.fillStyle = rand() < 0.72 ? '#ffd499bd' : '#b7e4ff9f'
              c.fillRect(x + u, v, 3, 3)
            }
        x += wide + rand() * 7
      }
    }
  })
  if (rooftop) {
    sky.wrapS = T.RepeatWrapping
    sky.repeat.x = 3
    const city = new T.Mesh(
      new T.CylinderGeometry(36, 36, 24, 128, 1, true),
      new T.MeshBasicMaterial({ map: sky, side: T.BackSide }),
    )
    city.position.y = 10
    city.rotation.y = -0.33
    root.add(city)
    // The city texture wraps three times. Keep one moon at a fixed bearing.
    const disc = draw(256, 256, (c) => {
      const halo = c.createRadialGradient(128, 128, 26, 128, 128, 128)
      halo.addColorStop(0, '#ffe8b577')
      halo.addColorStop(1, '#ffda9c00')
      c.fillStyle = halo
      c.fillRect(0, 0, 256, 256)
      c.beginPath()
      c.arc(128, 128, 27, 0, 2 * pi)
      c.fillStyle = '#fff5d8'
      c.fill()
    })
    const moon = new T.Sprite(new T.SpriteMaterial({ map: disc, depthWrite: false }))
    moon.position.set(8.3, 6.15, -31)
    moon.scale.setScalar(6.6)
    root.add(moon)
  } else {
    plane(root, 0, 10, -38, 104, 24, new T.MeshBasicMaterial({ map: sky }))
    // Close the sides of the panorama at oblique viewing angles.
    for (const s of [-1, 1])
      plane(root, s * 51, 10, -16, 46, 24, new T.MeshBasicMaterial({ map: sky })).rotateY(
        (-s * pi) / 2,
      )
    plane(root, 0, 21.96, -17, 104, 46, solid(0x0a1628)).rotateX(pi / 2)
  }
  const water = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec3 world;
  void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `varying vec3 world; uniform float time;
  void main(){
   vec2 p=world.xz;
   float distortion=sin(p.x*1.67-time)+.51*sin(3.95*p.x+.79*p.y+time);
   float wave=.5+.24*sin(6.2*p.y+distortion+time)
      +.15*sin(10.5*p.y+1.17*p.x-time*1.3)+.11*sin(8.2*p.y-2.2*p.x+time*1.67);
   float x=(world.x-cameraPosition.x)/max(.05,cameraPosition.z-world.z)+.032*(wave-.5);
   float glow=pow(max(0.,cos(18.*x)),22.)*.75+exp(-abs(x-.075)*38.)*1.18;
   vec3 color=mix(vec3(.048,.10,.17),vec3(.16,.22,.31),wave);
   color+=vec3(1.,.67,.33)*(glow+.19)*pow(max(wave,0.),3.);
   gl_FragColor=vec4(color,1.);
  }`,
  })
  plane(root, 0, -1.96, rooftop ? 0 : -21, 104, rooftop ? 80 : 38, water).rotateX(-pi / 2)
  updates.push((t, p, v, cam) => {
    water.uniforms.time.value = cam.userData.still ? 0 : t * 0.59
  })
  const bridge = group(root, 0, 0, -18)
  const amber = solid(0xffd49e),
    steel = solid(0x303448)
  box(bridge, 0, 0.11, 0, 104, 0.21, 0.43, steel)
  box(bridge, 0, 0.23, 0.22, 104, 0.034, 0.03, amber)
  for (let j = -6; j <= 6; j++) {
    const x = j * 7.8
    box(bridge, x, -0.95, 0, 0.23, 2.08, 0.31, steel)
    box(bridge, x, 1.29, 0, 0.12, 2.52, 0.11, steel)
    ball(bridge, x, 2.56, 0, 0.05, 0.05, 0.05, amber)
    for (let i = 0; i < 40; i++) {
      const u = i / 40,
        h = 0.52 + 1.97 * (2 * u - 1) ** 2
      ball(bridge, x + u * 7.8, h, 0, 0.034, 0.034, 0.034, amber)
      if (i % 3 === 0) box(bridge, x + u * 7.8, h / 2 + 0.11, 0, 0.015, h - 0.22, 0.015, steel)
    }
  }
  batch(bridge)
}

function table(g, f, light) {
  shadow(g, 0, 0, 4.5, 4.5)
  for (const [r, y, h, m] of [
    [1.03, 0.049, 0.098, f.basalt],
    [0.86, 0.112, 0.036, light],
    [0.81, 0.35, 0.45, f.walnut],
    [1.09, 0.58, 0.055, f.brass],
    [1.15, 0.66, 0.11, f.chalk],
    [0.99, 0.72, 0.013, f.oak],
  ])
    cyl(g, 0, y, 0, r, h, m)
  for (let i = 0; i < 56; i++) {
    const a = (i * pi) / 28
    box(g, 0.813 * Math.sin(a), 0.348, 0.813 * Math.cos(a), 0.056, 0.401, 0.047, f.oak).rotateY(a)
  }
  plane(g, 0, 0.011, 0, 4.9, 4.9, glow(0xffbe74, 0.36)).rotateX(-pi / 2)
  eggTray(g, 0, 0.73, -0.087)
  for (const s of [-1, 1]) {
    cyl(g, s * 0.701, 0.745, 0.125, 0.222, 0.03, 0x425c51)
    refreshment(g, s * 0.701, 0.76, 0.125)
  }
}

export function lounge(root, walls, updates) {
  const f = finishes(),
    fixed = group(root),
    light = solid(0xffd6a1)
  const [back, right, left, front] = walls
  harbour(root, updates)
  box(fixed, 0, -0.12, 0, 10.3, 0.13, 10.3, f.basalt)
  for (let x = 0; x < 10; x++)
    for (let z = 0; z < 8; z++)
      box(fixed, x - 4.5, -0.032, z * 1.25 - 4.375, 0.996, 0.064, 1.246, f.ash).rotateY(
        pi * ((x + z) % 2),
      )
  box(fixed, 0, 5.44, 0, 10, 0.14, 10, f.ebony)
  for (let i = -28; i <= 28; i++) box(fixed, i * 0.177, 5.26, 0, 0.119, 0.23, 10, f.walnut)
  for (const wall of walls) {
    if (wall !== back) {
      box(wall, 0, 2.75, -0.069, 10.1, 5.5, 0.13, f.ebony)
      for (let i = -31; i <= 31; i++)
        box(wall, i * 0.159, 2.64, 0.017, 0.135, 5.28, 0.069, f.walnut)
    }
    box(wall, 0, 4.895, 0.017, 10.1, 1.21, 0.15, f.ebony)
    box(wall, 0, 4.31, 0.13, 10, 0.021, 0.081, light)
    plane(wall, 0, 4.28, 0.17, 14, 1.1, glow(0xffb561, 0.23))
  }
  box(back, 0, 0.478, -0.042, 10, 0.966, 0.15, f.walnut)
  box(back, 0, 0.964, 0.048, 10, 0.081, 0.221, f.ash)
  for (const s of [-1, 1]) {
    box(back, s * 4.79, 2.63, 0, 0.45, 3.51, 0.34, f.walnut)
    box(back, s * 2.95, 2.63, 0.038, 0.056, 3.33, 0.118, f.ebony)
    box(back, s * 4.54, 2.63, 0.109, 0.035, 3.35, 0.036, light)
    plane(fixed, s * 2.1, 0.007, -2.98, 4, 4.4, glow(0xffcf9e, 0.27)).rotateX(-pi / 2)
  }
  upholstery(fixed, 0, -4.43, 0, 8.94, f, f.oak, light, false)
  for (const s of [-1, 1]) {
    upholstery(fixed, s * 4.46, 0, (-s * pi) / 2, 8, f, f.oak, light)
    const wall = s > 0 ? right : left
    for (const x of [-3.51, -1.45, 1.45, 3.51]) {
      box(wall, x, 2.75, 0.096, 0.25, 2.44, 0.094, f.ebony)
      box(wall, x, 2.75, 0.151, 0.095, 2.19, 0.027, light)
      plane(wall, x, 2.75, 0.187, 1.31, 3.8, glow(0xffb268, 0.47))
    }
    box(wall, 0, 2.7, 0.082, 2.46, 2.48, 0.11, f.ash)
    cyl(wall, 0, 2.78, 0.136, 0.978, 0.043, f.ebony).rotateX(pi / 2)
    cyl(wall, 0, 2.78, 0.169, 0.938, 0.028, light).rotateX(pi / 2)
    cyl(wall, 0, 2.78, 0.188, 0.88, 0.023, f.walnut).rotateX(pi / 2)
    box(wall, 0, 2.04, 0.194, 1.96, 0.083, 0.303, f.ebony)
    jar(wall, 0, 2.084, 0.245, 1.11)
    box(front, 3.04 * s, 0.399, 0.21, 2.94, 0.798, 0.42, f.ash)
    if (s < 0) linenStack(front, s * 3, 0.8, 0.23, 4)
    else jar(front, s * 3, 0.8, 0.22, 1.29)
  }
  box(front, 0, 1.465, 0.092, 2.16, 2.93, 0.145, f.ash)
  for (let j = -4; j <= 4; j++) box(front, j * 0.21, 1.354, 0.194, 0.202, 2.71, 0.099, f.ebony)
  cyl(front, -0.64, 1.25, 0.334, 0.033, 1.04, f.brass)
  for (const y of [0.82, 1.68]) box(front, -0.64, y, 0.283, 0.05, 0.05, 0.11, f.brass)
  table(group(fixed, 0, 0, -1), f, light)
  const lamp = group(fixed, 0, 3.565, -1)
  for (const x of [-0.69, 0.69]) cyl(lamp, x, 0.85, 0, 0.008, 1.7, f.brass)
  for (const [r, y, h, m] of [
    [1.1, 0.11, 0.048, f.brass],
    [1.06, 0, 0.19, light],
    [1.1, -0.11, 0.048, f.brass],
    [0.98, -0.146, 0.023, light],
  ])
    cyl(lamp, 0, y, 0, r, h, m)
  for (let i = 0; i < 80; i++)
    cyl(
      lamp,
      1.061 * Math.sin((i * pi) / 40),
      0,
      1.061 * Math.cos((i * pi) / 40),
      0.009,
      0.2,
      f.brass,
    )
  plane(lamp, 0, -0.159, 0, 5, 5, glow(0xffbc7c, 0.44)).rotateX(pi / 2)
  const pool = new T.PointLight(0xffd79b, 7.1, 5.8, 1.66)
  pool.position.set(0, 2.62, -1)
  root.add(pool)
  mailbox(fixed, 2.4, -2.04, f)
  lettering(fixed, 2.4, 1.092, -1.73, 0.78, 0.165, '익명 엽서')
  for (const g of [...walls, fixed]) batch(g)
}
