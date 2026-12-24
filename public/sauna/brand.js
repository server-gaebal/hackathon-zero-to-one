import * as T from '/sauna/three.js'
import { imageMat, plane, group, ball, box, towelWrap } from './art.js'

export function lobbyBrand(wall, counter) {
  const loader = new T.TextureLoader()
  const wordmark = loader.load('/sauna/x-auna-wordmark.png')
  wordmark.colorSpace = T.SRGBColorSpace
  wordmark.anisotropy = 4
  box(wall, 0, 3.36, 0.105, 3.8, 1.24, 0.19, 0x423d35)
  plane(wall, 0, 3.36, 0.22, 2.38, 0.79, imageMat(wordmark))
  const host = group(counter, 0, 1.66, 0)
  const cream = 0xffedd7
  ball(host, 0, -0.17, 0, 0.498, 0.587, 0.435, cream)
  ball(host, 0, -0.53, 0, 0.54, 0.32, 0.46, 0xf18455)
  const hat = new T.MeshStandardMaterial({ color: 0xffe1c5, roughness: 1 })
  const wrap = group(host, 0, 0.055, 0)
  wrap.scale.setScalar(1.1)
  towelWrap(wrap, hat)
  const eyes = []
  for (const s of [-1, 1]) {
    eyes.push(ball(host, s * 0.135, -0.11, 0.421, 0.025, 0.038, 0.016, 0x402123))
    ball(host, s * 0.228, -0.19, 0.388, 0.061, 0.039, 0.013, 0xff907d).rotateY(s * 0.48)
    ball(host, s * 0.416, -0.383, 0.445, 0.138, 0.106, 0.141, cream)
  }
  ball(host, 0, -0.187, 0.435, 0.079, 0.061, 0.026, 0x632425)
  ball(host, 0, -0.215, 0.456, 0.05, 0.025, 0.011, 0xff8c7a)
  box(host, 0.235, -0.38, 0.419, 0.133, 0.068, 0.025, cream)
  return (t) => {
    host.position.y = 1.66 + 0.016 * Math.sin(2 * t)
    host.rotation.y = 0.15 + 0.11 * Math.sin(t * 0.72)
    for (const eye of eyes) eye.scale.y = 0.038 - 0.035 * Math.max(0, Math.cos(1.5 * t)) ** 160
  }
}
