import * as T from '/sauna/three.js'
import { group, ball, box, cyl, mesh, shadow, batch, solid } from './art.js'

const { sin, cos, PI } = Math
const smooth = T.MathUtils.smoothstep
const cream = 0xfff9eb,
  orange = 0xff973a
function face(parent, duck) {
  const eyes = []
  const smiles = group(parent)
  const arc = new T.TubeGeometry(
    new T.QuadraticBezierCurve3(
      new T.Vector3(-0.033, 0, 0),
      new T.Vector3(0, 0.053, 0),
      new T.Vector3(0.033, 0, 0),
    ),
    8,
    0.009,
    6,
    false,
  )
  for (const s of [-1, 1]) {
    const eye = group(parent, s * 0.119, 0.012, 0.274)
    ball(eye, 0, 0, 0, 0.033, 0.049, 0.025, 0x352735)
    ball(eye, -0.008, 0.018, 0.023, 0.009, 0.011, 0.006, cream)
    eyes.push(eye)
    mesh(smiles, arc, 0x352735, s * 0.119, 0.004, 0.286).rotation.y = s * 0.34
    ball(
      parent,
      s * 0.193,
      -0.052,
      duck ? 0.237 : 0.255,
      0.054,
      0.026,
      0.019,
      0xff9184,
    ).rotation.y = s * 0.57
  }
  ball(parent, 0, -0.044, 0.314, duck ? 0.108 : 0.073, 0.044, 0.074, orange)
  const lower = ball(parent, 0, -0.075, 0.306, duck ? 0.084 : 0.059, 0.029, 0.053, 0xeb7024)
  return (t, joy) => {
    smiles.visible = joy > 0.8
    lower.position.y = -0.075 - 0.025 * joy
    for (const eye of eyes) {
      eye.visible = !smiles.visible
      eye.scale.y = 1 - 0.94 * Math.max(0, cos(t * 2.6 + 1)) ** 90
    }
  }
}

function hinoki(root, obstacles) {
  const tub = group(root, -1.95, 0, -1.82)
  obstacles.push([-2.94, -0.96, -2.82, -0.83])
  const wood = group(tub)
  shadow(wood, 0, 0, 2.68, 2.68)
  cyl(wood, 0, 0.25, 0, 0.899, 0.49, 0x99532a)
  for (let i = 0; i < 32; i++) {
    const a = (i * PI) / 16
    box(
      wood,
      0.906 * sin(a),
      0.288,
      0.906 * cos(a),
      0.173,
      0.57,
      0.092,
      i % 2 ? 0xedb16f : 0xe8a45a,
    ).rotation.y = a
  }
  for (const y of [0.118, 0.422]) cyl(wood, 0, y, 0, 0.96, 0.049, 0x804329)
  cyl(wood, 0, 0.506, 0, 0.867, 0.032, 0x64c9b5)
  const wheel = group(tub, -0.39, 1.08, -0.64)
  for (const side of [-1, 1]) {
    box(wood, -0.39, 0.567, -0.64 + side * 0.223, 0.114, 1.14, 0.108, 0x8a4b29)
    mesh(wheel, new T.TorusGeometry(0.505, 0.047, 8, 48), 0xae6232, 0, 0, side * 0.141)
  }
  for (let i = 0; i < 10; i++) {
    const spoke = group(wheel)
    spoke.rotation.z = (i * PI) / 5
    box(spoke, 0, 0.29, 0, 0.046, 0.51, 0.063, 0xa5592a)
    box(spoke, 0, 0.561, 0, 0.056, 0.147, 0.342, 0xffbf76)
  }
  cyl(wood, -0.39, 1.08, -0.64, 0.1, 0.63, 0xcb8143).rotateX(PI / 2)
  cyl(wood, -0.39, 1.08, -0.31, 0.055, 0.04, 0xffcd71).rotateX(PI / 2)
  batch(wheel)
  batch(wood)
  const duck = group(tub, 0.21, 0.537, 0.19, 0.32)
  const yellow = 0xffcd40
  ball(duck, 0, 0.082, 0, 0.344, 0.239, 0.355, yellow)
  ball(duck, 0, 0.167, -0.31, 0.126, 0.128, 0.18, yellow).rotation.x = 0.48
  const head = group(duck, 0, 0.406, 0.066)
  ball(head, 0, 0, 0, 0.325, 0.296, 0.304, yellow)
  const blink = face(head, true)
  ball(duck, 0, 0.095, 0.146, 0.289, 0.21, 0.239, 0xffe791)
  const sprout = group(head, 0, 0.28, 0)
  cyl(sprout, 0, 0.056, 0, 0.014, 0.136, 0x639740)
  const wings = []
  for (const s of [-1, 1]) {
    const wing = group(duck, s * 0.282, 0.129, 0)
    ball(wing, s * 0.046, -0.05, 0, 0.091, 0.145, 0.195, 0xffb52b)
    wings.push(wing)
    const leaf = group(sprout, s * 0.092, 0.147, 0)
    leaf.rotation.z = s * 0.49
    ball(leaf, 0, 0, 0, 0.132, 0.058, 0.065, s > 0 ? 0x72af3b : 0xa1ce48)
    ball(leaf, -s * 0.017, 0, 0.061, 0.083, 0.007, 0.006, 0xc9e579)
    for (let i = 0; i < 3; i++)
      ball(wing, s * 0.082, -0.097, -0.094 + i * 0.091, 0.063, 0.08, 0.06, 0xffc54d)
  }
  const ripple = mesh(tub, new T.TorusGeometry(1, 0.016, 6, 48), solid(0xc7fff2), 0.15, 0.527, 0.1)
  ripple.rotateX(PI / 2)
  const wake = mesh(
    tub,
    new T.TorusGeometry(1, 0.013, 6, 48),
    new T.MeshBasicMaterial({ color: 0xdefff5, transparent: true, depthWrite: false }),
    0.14,
    0.53,
    0.1,
  )
  wake.rotateX(PI / 2)
  const drops = Array.from({ length: 10 }, () => ball(tub, 0, 0, 0, 0.03, 0.054, 0.03, 0x98f4ed))
  return (t, u, still) => {
    const play = smooth(u, 0, 0.37) * (1 - smooth(u, 2.78, 3.7))
    const hop = Math.abs(sin(u * PI)) * play
    blink(t, hop)
    sprout.rotation.z = 0.12 * sin(t * 2.3) + 0.49 * play * sin(u * PI * 2 - 0.64)
    sprout.rotation.x = 0.24 * play * cos(u * PI * 2)
    const wave = u % 1
    wake.scale.setScalar(0.32 + 0.34 * wave)
    wake.material.opacity = play * (1 - wave)
    duck.position.x = 0.175 + 0.036 * cos(t * 2.3)
    duck.rotation.y = 0.32 + 0.13 * sin(t * 1.8)
    wheel.rotation.z = still ? 0 : -0.28 * t - 2 * PI * smooth(u, 0, 3.7)
    duck.position.y = 0.537 + 0.022 * sin(t * 2.3) + hop * 0.202
    duck.rotation.z = sin(t * 2.3) * 0.073 + sin(u * PI * 2) * 0.19 * play
    head.rotation.x = 0.14 * play * sin(2 * PI * u)
    head.rotation.y = 0.19 * sin(t * 1.7)
    for (const [i, wing] of wings.entries()) wing.rotation.z = (i ? 1 : -1) * (0.19 + hop * 1.52)
    ripple.scale.setScalar(0.42 + 0.12 * sin(t * 2.3) + 0.08 * play)
    drops.forEach((d, i) => {
      const a = i * 2.4,
        f = (u + i * 0.067) % 1
      d.visible = play > 0
      d.position.set(
        0.18 + sin(a) * (0.31 + f * 0.39),
        0.52 + f * (1 - f) * play * (1.72 + (i % 3) * 0.58),
        0.12 + cos(a) * (0.31 + f * 0.39),
      )
      d.scale.set(0.033, 0.056, 0.033).multiplyScalar(play * sin(f * PI))
    })
  }
}

function ice(root) {
  const skate = group(root, 1.88, 0, -1.87)
  shadow(skate, 0, 0, 1.34, 0.86)
  const bird = group(skate)
  const navy = 0x263f63,
    scarf = 0xf06450
  ball(bird, 0, 0.393, 0, 0.344, 0.389, 0.306, navy)
  ball(bird, 0, 0.371, 0.116, 0.296, 0.333, 0.236, cream)
  const head = group(bird, 0, 0.826, 0)
  ball(head, 0, 0, 0, 0.401, 0.356, 0.353, navy)
  const feet = []
  const wings = []
  for (const s of [-1, 1]) {
    ball(head, s * 0.108, -0.021, 0.244, 0.21, 0.213, 0.152, cream)
    const foot = group(bird, s * 0.164, 0.077, 0.083)
    feet.push(foot)
    ball(foot, 0, 0, 0, 0.136, 0.063, 0.18, orange)
    for (let j = -1; j <= 1; j++)
      ball(foot, j * 0.065, 0, 0.134 - 0.018 * Math.abs(j), 0.056, 0.046, 0.079, orange)
    batch(foot)
    const wing = group(bird, s * 0.303, 0.554, 0)
    ball(wing, 0, -0.17, 0, 0.094, 0.24, 0.136, navy)
    wings.push(wing)
  }
  const blink = face(group(head, 0, 0, 0.119), false)
  mesh(bird, new T.TorusGeometry(0.303, 0.073, 12, 40), scarf, 0, 0.619, 0).rotateX(PI / 2)
  const tail = group(bird, 0.176, 0.622, 0.305)
  box(tail, 0, -0.152, 0, 0.131, 0.314, 0.074, scarf)
  for (const y of [-0.22, -0.264]) box(tail, 0, y, 0.038, 0.131, 0.021, 0.01, cream)
  for (let j = -2; j <= 2; j++) cyl(tail, j * 0.027, -0.328, 0, 0.011, 0.056, scarf)
  batch(tail)
  const hat = group(head, 0.038, 0.262, 0, -0.1)
  hat.rotation.z = -0.15
  ball(hat, 0, 0.05, 0, 0.312, 0.221, 0.298, 0x359eab)
  cyl(hat, 0, 0, 0, 0.35, 0.103, 0x78cece)
  for (let i = 0; i < 36; i++) {
    const a = (i * PI) / 18
    ball(hat, 0.349 * sin(a), 0, 0.349 * cos(a), 0.022, 0.051, 0.022, 0x91dcd6)
  }
  batch(hat)
  const pom = group(hat, 0, 0.214, 0)
  ball(pom, 0, 0.078, 0, 0.102, 0.1, 0.102, cream)
  for (let i = 0; i < 8; i++)
    ball(
      pom,
      0.071 * sin((i * PI) / 4),
      0.078 + 0.071 * cos((i * PI) / 4),
      0.017,
      0.045,
      0.046,
      0.049,
      cream,
    )
  batch(pom)
  const trail = Array.from({ length: 13 }, () =>
    ball(root, 0, 0.014, 0, 0.088, 0.015, 0.064, solid(0xc7f5ff)),
  )
  // Follow the same curved path with a short delay for the powder kicked up behind the feet.
  function track(node, v) {
    const out = smooth(v, 0.23, 1.64),
      back = smooth(v, 2.08, 3.68)
    node.position.x = 2.18 - 1.36 * (out - back) + 0.54 * sin(PI * back)
    node.position.z = -1.64 - 0.88 * sin(PI * out) + 0.92 * sin(PI * back)
  }
  return (t, u) => {
    track(skate, u)
    const glide = smooth(u, 0, 0.35) * (1 - smooth(u, 3.45, 4))
    const jump = sin(PI * smooth(u, 1.41, 2.31))
    skate.rotation.y =
      -0.49 -
      0.98 * glide +
      2 * PI * smooth(u, 1.38, 2.3) +
      2.84 * smooth(u, 2.21, 2.56) * (1 - smooth(u, 3.38, 4))
    const land = smooth(u, 2.15, 2.32) * (1 - smooth(u, 2.32, 2.62))
    const stride = glide * (1 - jump) * (1 - land) * sin(u * PI * 3)
    bird.position.y = 0.398 * jump
    bird.scale.set(1 + 0.09 * land, 1 - 0.14 * land, 1 + 0.09 * land)
    pom.rotation.z = 0.16 * sin(t * 1.81 - 0.72) + 0.55 * glide * sin(u * 9) + 0.49 * land
    tail.rotation.z = 0.28 + 0.19 * glide * sin(10 * u)
    tail.rotation.x = -0.22 * glide
    feet.forEach((foot, i) => {
      const push = (i ? 1 : -1) * stride
      foot.position.z = 0.083 + push * 0.116
      foot.position.y = 0.077 + Math.max(0, push) * 0.086
      foot.rotation.x = -Math.max(0, push) * 0.39 - 0.36 * jump
      foot.rotation.y = (i ? 1 : -1) * (0.15 + Math.max(0, -push) * 0.45)
    })
    bird.rotation.z = 0.051 * sin(t * 2.8) + 0.2 * glide * sin(u * 4)
    head.rotation.z = 0.119 * sin(t * 1.81)
    blink(t, Math.max(jump, land))
    for (const [i, wing] of wings.entries())
      wing.rotation.z =
        (i ? 1 : -1) * (0.34 + 0.12 * sin(t * 3) + glide * (0.97 + 0.25 * sin(u * 16)))
    trail.forEach((dot, i) => {
      track(dot, u - i * 0.044)
      const spray = smooth(u, 2.19, 2.74)
      if (spray > 0 && spray < 1) {
        const a = i * 2.4
        dot.position.set(
          0.82 + cos(a) * spray * 0.72,
          0.025 + sin(PI * spray) * (0.13 + 0.066 * (i % 4)),
          -1.64 + sin(a) * spray * 0.59,
        )
        dot.scale.setScalar(0.054 * (1 - spray))
        dot.visible = true
        return
      }
      dot.visible = glide > 0
      dot.position.z += (i % 2 ? 1 : -1) * 0.116
      dot.position.y = 0.018 + glide * 0.087 * sin(i * 2.4) ** 2
      dot.scale.setScalar((1 - i / 14) * glide * 0.086)
    })
  }
}

export function roomFriend(root, id, updates, obstacles) {
  const snow = id === 12
  const animate = snow ? ice(root) : hinoki(root, obstacles)
  let start = -Infinity
  updates.push((time, _, view, camera) => {
    const still = camera.userData.still
    const elapsed = Math.max(0, time - start)
    animate(still ? 0 : time, elapsed < 4 ? (still ? 0.55 : elapsed) : 0, still)
  })
  const sounds = new Set()
  function play(ctx, master) {
    const now = performance.now() / 1000
    if (now - start < 4) return
    start = now
    if (!ctx || !master) return
    for (const delay of snow ? [0.32, 1.52, 2.32] : [0.21, 0.98, 1.83, 2.73]) {
      const at = ctx.currentTime + delay
      const tone = ctx.createOscillator(),
        gain = ctx.createGain()
      tone.frequency.setValueAtTime(snow ? 880 : 384, at)
      tone.frequency.exponentialRampToValueAtTime(snow ? 1590 : 164, at + 0.098)
      gain.gain.setValueAtTime(0.055, at)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18)
      tone.connect(gain).connect(master)
      sounds.add(tone)
      tone.onended = () => sounds.delete(tone)
      tone.start(at)
      tone.stop(at + 0.19)
    }
  }
  play.stop = () => {
    for (const tone of sounds) tone.stop()
    sounds.clear()
  }
  return play
}
