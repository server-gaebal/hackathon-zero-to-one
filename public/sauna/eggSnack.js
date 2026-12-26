import * as T from '/sauna/three.js'
import { group, mesh, ball, box, cyl } from './art.js'

export const eggSeconds = 4.35
export const shareBeats = [1.09, 2.84, 3.44]
const smooth = T.MathUtils.smoothstep
const down = new T.Vector3(0, -1, 0)

// The right hand traces a loop outside the face to reach the towel roll.
export function eggSnack(parent, { head, limbs }) {
  const root = group(parent)
  const egg = group(root)
  const shell = group(egg)
  const white = ball(egg, 0, 0, 0, 0.105, 0.139, 0.105, 0xffedc3)
  ball(shell, 0, 0, 0, 0.11, 0.144, 0.11, 0xc56a32)
  ball(shell, -0.042, 0.071, 0.084, 0.016, 0.026, 0.007, 0xffd394)
  const half = group(egg)
  mesh(
    half,
    new T.SphereGeometry(1, 24, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    0xffedc3,
    0,
    0,
    0,
  ).scale.set(0.104, 0.126, 0.104)
  cyl(half, 0, 0, 0, 0.104, 0.006, 0xfff6df)
  cyl(half, 0, 0.005, 0, 0.067, 0.008, 0xffb32e)
  const pieces = Array.from({ length: 7 }, (_, i) =>
    box(root, 0, 0, 0, 0.038, 0.056, 0.012, i % 2 ? 0xcf793c : 0xf3b572),
  )
  const rays = Array.from({ length: 4 }, () => box(root, 0, 0, 0, 0.029, 0.105, 0.024, 0xffcf48))
  const target = new T.Vector3()
  const turn = new T.Quaternion()
  function animate(time, still, squint, blush, paired, guest) {
    const hand = limbs[guest ? 0 : 1].arm
    const t = still ? 2.56 : time
    const pulse = (a, b, c, d) => smooth(t, a, b) * (1 - smooth(t, c, d))
    const grip = guest
      ? pulse(1.48, 1.92, 2.97, 3.45)
      : paired
        ? pulse(0, 0.28, 3.53, 3.96)
        : pulse(0, 0.28, 3.42, 3.91)
    const raise = pulse(0.33, 0.94, 1.32, 1.88)
    const tap = pulse(0.94, 1.095, 1.12, 1.32)
    const shock = pulse(1.01, 1.09, 1.18, 1.48)
    const share = paired ? smooth(t, 1.48, 1.92) : 0
    const split = paired ? smooth(t, 1.92, 2.44) : 0
    const eatAt = guest ? shareBeats[1] : shareBeats[2]
    const bite = paired
      ? pulse(eatAt - 0.32, eatAt, eatAt + 0.09, eatAt + 0.4)
      : pulse(1.94, 2.28, 2.38, 2.68) + pulse(2.75, 3.11, 3.23, 3.53)
    const munch = paired
      ? pulse(eatAt - 0.03, eatAt + 0.12, 3.88, 4.19)
      : pulse(2.27, 2.41, 2.53, 2.73) + pulse(3.1, 3.3, 3.84, 4.16)
    if (guest) {
      const lean = pulse(0.32, 0.95, 1.4, 1.94)
      const bop = pulse(1.02, 1.12, 1.12, 1.41)
      head.rotation.z += 0.26 * lean - 0.12 * bop
      head.position.y -= 0.09 * bop
      squint(Math.max(pulse(0.91, 1.06, 1.6, 1.92), munch))
      blush(Math.max(pulse(1, 1.25, 2.76, 3.53), munch))
    } else {
      head.rotation.z -= (paired ? 0.09 : 0.23) * raise + 0.086 * shock
      head.position.y -= 0.067 * shock
      squint(Math.max(shock, munch))
      blush(0.8 * munch)
    }
    head.rotation.x += 0.028 * bite + 0.054 * munch * Math.sin(t * 17)
    // Mirrored hands meet halfway between the two towel rolls, then turn both yolks forward.
    const side = guest ? -1 : 1
    const reach = guest ? 0 : raise
    egg.position.set(
      side *
        (0.228 +
          (paired ? 0.55 : 0.45) * reach +
          (paired ? 0.11 : -0.133) * tap +
          0.392 * share -
          0.392 * split -
          0.199 * bite),
      0.77 +
        (paired ? 0.72 : 0.502) * reach -
        (paired ? 0.16 : 0.06) * tap +
        0.07 * share +
        (paired ? 0.124 : 0.194) * bite,
      0.442 +
        0.107 * reach -
        0.139 * tap +
        0.118 * share -
        0.06 * split +
        (paired ? 0.013 : 0.071) * bite,
    )
    egg.rotation.z = -0.23 * reach + 0.53 * tap
    egg.visible = !guest || t >= 1.92
    egg.scale.setScalar(
      grip * (1 - (paired ? smooth(t, eatAt, eatAt + 0.16) : smooth(t, 3.1, 3.31))),
    )
    const cut = paired ? 1.92 : 2.33
    shell.visible = t < 1.52
    white.visible = t >= 1.52 && t < cut
    half.visible = t >= cut
    half.rotation.set(
      paired ? 1.16 * split : 0.97 * smooth(t, 2.33, 2.58),
      0,
      paired ? ((-side * Math.PI) / 2) * (1 - split) : 0,
    )
    // Keep the wrist below the egg without changing the avatar's shoulder pivot.
    target.copy(egg.position)
    target.y -= 0.094
    target.z -= 0.068
    target.sub(hand.position)
    hand.scale.y = T.MathUtils.lerp(1, target.length() / 0.379, grip)
    turn.setFromUnitVectors(down, target.normalize())
    hand.quaternion.slerp(turn, grip)
    const support = pulse(1.4, 1.73, 1.85, 2.12)
    if (!guest) {
      limbs[0].arm.rotation.x = -1.26 * support
      limbs[0].arm.rotation.y = 0.52 * support
    }
    rays.forEach((r, i) => {
      const a = -0.59 + i * 0.49
      r.visible = !guest && shock > 0
      r.scale.set(0.029, 0.105, 0.024).multiplyScalar(shock)
      r.position.set(
        (paired ? 0.89 : 0.55) + Math.sin(a) * 0.337,
        1.255 + Math.cos(a) * 0.337,
        0.411,
      )
      r.rotation.z = -a
    })
    const f = smooth(t, 1.52, 2.24)
    pieces.forEach((p, i) => {
      const a = i * 2.4
      p.visible = !guest && f > 0 && f < 1
      p.position.set(
        (paired ? 0.64 : 0.537) + Math.sin(a) * (0.072 + f * 0.36),
        1.115 + (0.5 + 0.27 * Math.cos(a)) * f - 1.12 * f * f,
        0.5 + 0.15 * Math.cos(a) * f,
      )
      p.rotation.set(a + f * 6, f * 3, a - f * 4)
      p.scale.set(0.038, 0.056, 0.012).multiplyScalar(1 - f * f)
    })
  }
  return { root, animate }
}
