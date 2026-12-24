import { finishes, jar } from './finishes.js'
import * as T from '/sauna/three.js'
import {
  group,
  box,
  cyl,
  ball,
  plane,
  mesh,
  draw,
  glow,
  solid,
  imageMat,
  wood,
  sign,
  shadow,
  batch,
  dispose,
  towelWrap,
} from './art.js'
import { towels } from './lobby.js'

// A separate camera keeps the counter visit out of room time and multiplayer.
export function counter(renderer) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1, 0.04, 24)
  scene.background = new T.Color(0x331911)
  const fixed = group(scene)
  const { ash, chalk, basalt, walnut, ebony, brass } = finishes()
  const light = solid(0xffedb7)
  const forest = 0x35342f
  const tau = Math.PI * 2
  scene.add(new T.HemisphereLight(0xfffaf1, 0xc3b9af, 1.14))
  const sun = new T.DirectionalLight(0xfff4e2, 1.62)
  sun.position.set(-2, 4, 3)
  scene.add(sun)
  function bulb(x, y, z, power) {
    const l = new T.PointLight(0xffdaa1, power, 4.3, 1.7)
    l.position.set(x, y, z)
    scene.add(l)
  }
  bulb(0, 2.85, 0.9, 1.36)

  box(fixed, 0, 2, -1.51, 24, 9, 0.32, ebony)
  box(fixed, 0, 2, -1.22, 2.53, 7, 0.14, basalt)
  for (let i = -1; i <= 1; i++) box(fixed, 0, 2.29 + i * 1.8, -1.12, 2.43, 1.792, 0.12, ash)
  plane(fixed, 0, 2.89, -1.04, 3.54, 2.18, glow(0xffe0b2, 0.22))
  // Numbered shoe lockers flank the desk. One atlas avoids a texture per door.
  const labels = draw(1024, 896, (c) => {
    c.fillStyle = '#f6dab0'
    c.font = 'bold 31px sans-serif'
    c.textAlign = 'center'
    for (let i = 0; i < 112; i++)
      c.fillText(String(i + 1).padStart(3, '0'), 64 + (i % 8) * 128, Math.floor(i / 8) * 64 + 43)
  })
  const numberMat = imageMat(labels)
  for (const side of [-1, 1]) {
    const wing = group(fixed, side * 1.43, 0, -1.11, -side * 0.16)
    box(wing, side * 1.98, 1.91, -0.14, 4.2, 4.8, 0.32, wood[5])
    for (let j = 0; j < 8; j++)
      for (let k = 0; k < 7; k++) {
        const x = side * (0.32 + j * 0.51),
          y = 0.34 + k * 0.51
        box(wing, x, y, 0, 0.495, 0.488, 0.125, walnut)
        const plate = box(wing, x, y + 0.04, 0.078, 0.251, 0.114, 0.029, walnut)
        const geo = new T.PlaneGeometry(0.224, 0.109)
        const uv = geo.attributes.uv
        for (let v = 0; v < 4; v++)
          uv.setXY(v, (uv.getX(v) + j) / 8, (uv.getY(v) + k + (side < 0 ? 7 : 0)) / 14)
        mesh(wing, geo, numberMat, plate.position.x, y + 0.04, 0.095)
        cyl(wing, x, y - 0.105, 0.091, 0.019, 0.045, brass).rotateX(Math.PI / 2)
      }

    for (let i = 0; i < 4; i++)
      box(fixed, side * (1.27 + i * 0.06), 2, -0.99, 0.035, 6, 0.23, ebony)
    box(fixed, side * 1.219, 2, -1.01, 0.013, 6, 0.014, light)
    plane(fixed, side * 1.2, 2, -0.97, 0.44, 7, glow(0xffd395, 0.39))
    const lamp = group(fixed, side * 1.6, 2.49, 0.05)
    cyl(lamp, 0, 1.62, 0, 0.005, 2.7, forest)
    cyl(lamp, 0, 0.37, 0, 0.051, 0.31, brass)
    cyl(lamp, 0, 0, 0, 0.059, 0.48, light)
    cyl(lamp, 0, -0.245, 0, 0.06, 0.012, brass)
    plane(lamp, 0, 0, 0.065, 0.61, 1.37, glow(0xffdfa5, 0.46))
    bulb(1.6 * side, 2.41, 0.2, 1.85)
  }
  const logo = new T.TextureLoader().load('/sauna/x-auna-wordmark.png')
  logo.colorSpace = T.SRGBColorSpace

  plane(fixed, 0, 2.74, -1.036, 1.16, 0.387, imageMat(logo))
  box(fixed, 0, 0.12, 0.88, 14, 1.55, 0.21, ebony)
  for (let i = -90; i <= 90; i++) box(fixed, i * 0.074, 0.12, 0.995, 0.054, 1.54, 0.08, walnut)
  box(fixed, 0, 0.897, 1.042, 14, 0.014, 0.014, light)
  plane(fixed, 0, 0.875, 1.051, 14, 0.43, glow(0xffd896, 0.39))
  box(fixed, 0, 0.966, 0.45, 14, 0.14, 1.51, chalk)
  box(fixed, 0, 0.913, 0.45, 14, 0.006, 1.515, brass)
  jar(fixed, 1.54, 1.037, 0.25, 1.13)
  // Folded uniforms, a brass service bell and a shallow tray on the counter.
  towels(fixed, -1.19, 1.036, 0.43, 2)
  towels(fixed, -1.84, 1.036, 0.2, 3)
  for (let i = 0; i < 2; i++) shadow(fixed, -1.19 - i * 0.65, 0.48, 1.53, 1.21, 1.04)
  shadow(fixed, 0.89, 0.62, 0.85, 0.62, 1.04)
  const bell = group(fixed, 0.89, 1.04, 0.62)
  bell.scale.setScalar(0.79)
  cyl(bell, 0, 0.038, 0, 0.19, 0.075, forest)
  cyl(bell, 0, 0.078, 0, 0.179, 0.02, brass)
  ball(bell, 0, 0.088, 0, 0.158, 0.149, 0.158, brass)
  cyl(bell, 0, 0.231, 0, 0.022, 0.09, wood[5])
  cyl(bell, 0, 0.278, 0, 0.053, 0.022, brass)
  box(fixed, 0, 1.053, 0.629, 1.04, 0.038, 0.55, forest)
  for (const s of [-1, 1]) {
    box(fixed, s * 0.51, 1.084, 0.63, 0.022, 0.056, 0.55, brass)
    box(fixed, 0, 1.084, 0.63 + s * 0.265, 1.04, 0.056, 0.024, brass)
  }
  const band = group(scene, 0, 1.105, 0.642)
  box(band, 0, 0, 0, 0.727, 0.048, 0.136, 0xfb5824)
  for (let i = -9; i <= 9; i++) box(band, i * 0.038, 0.024, 0, 0.009, 0.009, 0.129, 0xffb77a)
  cyl(band, 0, 0.024, 0, 0.154, 0.071, 0xce4815)
  cyl(band, 0, 0.062, 0, 0.14, 0.009, 0xffefd0)
  sign(band, 0, 0.069, 0, 0.204, 0.106, 'X-AUNA', '#873c22', false).rotateX(-Math.PI / 2)
  // The egg attendant wears the same rolled towel as the players.
  const host = group(scene, 0, 1.57, -0.05)
  const shell = new T.MeshStandardMaterial({ color: 0xf1a066, roughness: 0.68 })
  const eyes = []
  ball(host, 0, -0.07, 0, 0.485, 0.59, 0.421, shell)
  const cap = group(host, 0, 0.036, 0)
  cap.scale.setScalar(1.06)
  towelWrap(cap, new T.MeshStandardMaterial({ color: 0xffebd5, roughness: 0.98 }))
  for (const s of [-1, 1]) {
    const eye = group(host, s * 0.131, -0.082, 0.407)
    ball(eye, 0, 0, 0, 0.026, 0.038, 0.016, 0x33191a)
    ball(eye, -0.006, 0.014, 0.016, 0.007, 0.008, 0.004, light)
    eyes.push(eye)
    ball(host, s * 0.217, -0.142, 0.377, 0.064, 0.033, 0.012, 0xf27854).rotateY(s * 0.42)
    ball(scene, s * 0.369, 1.104, 0.213, 0.132, 0.083, 0.146, shell)
    shadow(fixed, s * 0.37, 0.22, 0.49, 0.46, 1.04)
  }
  const smile = new T.QuadraticBezierCurve3(
    new T.Vector3(-0.052, -0.129, 0.421),
    new T.Vector3(0, -0.199, 0.42),
    new T.Vector3(0.052, -0.129, 0.421),
  )
  mesh(host, new T.TubeGeometry(smile, 16, 0.009, 8, false), 0x4a1f14, 0, 0, 0)
  batch(fixed)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let frame,
    issued = false
  function animate(ms) {
    const t = reduce.matches ? 0 : ms * 0.001
    const aspect = innerWidth / innerHeight
    camera.aspect = aspect
    camera.fov = aspect < 0.85 ? Math.min(69, (2 * Math.atan(0.338 / aspect) * 360) / tau) : 42
    camera.position.set(0, 1.99, 4.04)
    camera.lookAt(0, aspect < 0.85 ? 1.16 : 1.38, 0)
    camera.updateProjectionMatrix()
    host.rotation.z = (issued ? 0.07 : -0.024) + 0.027 * Math.sin(t * 1.6)
    host.position.y = 1.57 + 0.012 * Math.sin(t * 2)
    for (const e of eyes) e.scale.y = 1 - 0.93 * Math.pow(Math.max(0, Math.cos(t * 1.87 + 1)), 170)
    renderer.render(scene, camera)
    frame = requestAnimationFrame(animate)
  }
  animate(0)
  return {
    issue() {
      issued = true
      band.visible = false
    },
    close() {
      cancelAnimationFrame(frame)
      dispose(scene)
    },
  }
}
