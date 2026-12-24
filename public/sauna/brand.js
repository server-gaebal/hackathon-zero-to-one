import * as T from '/sauna/three.js'
import {
  imageMat,
  plane,
  group,
  ball,
  box,
  towelWrap,
  shadow,
  mesh,
  cloth,
  solid,
  batch,
} from './art.js'
import { voice } from './talk.js'

export function lobbyBrand(wall, counter) {
  const loader = new T.TextureLoader()
  const wordmark = loader.load('/sauna/x-auna-wordmark.png')
  wordmark.colorSpace = T.SRGBColorSpace
  wordmark.anisotropy = 4
  box(wall, 0, 3.36, 0.105, 3.8, 1.24, 0.19, 0x423d35)
  plane(wall, 0, 3.36, 0.22, 2.38, 0.79, imageMat(wordmark))
  const greet = attendant(counter, 1.18)
  return (t) => greet(t, false)
}

// Both desks use the same face, towel, hands and counter-relative pose.
const hold = new T.Vector3()
export function attendant(parent, height) {
  const root = group(parent, 0, height, 0)
  const light = solid(0xffffff)
  const host = group(root, 0, 0.534, -0.05)
  const shell = new T.MeshStandardMaterial({ color: 0xd78a51, roughness: 0.72, emissive: 0x321b0e })
  const eyes = []
  const hands = []
  ball(host, 0, -0.07, 0, 0.485, 0.59, 0.421, shell)
  const cap = group(host, 0, 0.036, 0)
  cap.scale.setScalar(1.06)
  towelWrap(cap, cloth(0xfbf4e6))
  for (const s of [-1, 1]) {
    const eye = group(host, s * 0.131, -0.082, 0.407)
    ball(eye, 0, 0, 0, 0.026, 0.038, 0.016, 0x352521)
    ball(eye, -0.006, 0.014, 0.016, 0.007, 0.008, 0.004, light)
    eyes.push(eye)
    ball(host, s * 0.217, -0.142, 0.377, 0.064, 0.033, 0.012, 0xef7555).rotateY(s * 0.42)
    hands.push(ball(root, s * 0.369, 0.068, 0.213, 0.132, 0.083, 0.146, shell))
    shadow(root, s * 0.37, 0.22, 0.49, 0.46, 0.004)
  }
  const smile = new T.QuadraticBezierCurve3(
    new T.Vector3(-0.052, -0.129, 0.421),
    new T.Vector3(0, -0.199, 0.42),
    new T.Vector3(0.052, -0.129, 0.421),
  )
  mesh(host, new T.TubeGeometry(smile, 16, 0.009, 8, false), 0x4a1f14, 0, 0, 0)
  batch(host)
  const mouth = ball(host, 0, -0.176, 0.404, 0.036, 0.03, 0.022, 0x4a1f14)
  mouth.visible = false
  // grip: where both hands meet the key, and how far they have reached for it.
  return (t, issued, grip) => {
    const reach = grip ? grip.reach : 0
    hands.forEach((hand, i) => {
      const s = i ? 1 : -1
      hand.position.set(s * 0.369, 0.068, 0.213)
      if (reach) hand.position.lerp(hold.set(s * 0.43, grip.y - height, grip.z - 0.04), reach)
    })
    host.position.z = -0.05 + 0.16 * reach
    mouth.visible = voice.speaking
    mouth.scale.y = 0.01 + 0.022 * Math.abs(Math.sin(t * 11) * Math.cos(t * 4.3))
    host.rotation.x = 0.1 * reach + (voice.speaking ? 0.022 * Math.sin(t * 7) : 0)
    host.rotation.z = (issued ? 0.064 : -0.012) + 0.019 * Math.sin(t * 1.5)
    host.rotation.y = 0.048 * Math.sin(t * 0.68)
    host.position.y = 0.534 + 0.009 * Math.sin(2 * t)
    for (const e of eyes) e.scale.y = 1 - 0.93 * Math.pow(Math.max(0, Math.cos(t * 1.87 + 1)), 170)
  }
}
