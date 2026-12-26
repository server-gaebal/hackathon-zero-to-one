import { eggSnack, eggSeconds } from './eggSnack.js'
import * as T from '/sauna/three.js'
import { group, ball, mesh, cyl, dispose } from './art.js'
import { charm } from './accessories.js'
import { refreshment } from './furnishings.js'

const smooth = T.MathUtils.smoothstep
const mix = T.MathUtils.lerp
const sin = Math.sin
const pi = Math.PI
export const sipSeconds = 2.95

// Keep props on their owner's rig. Moving between rooms drops the visitor's old props.
function details(actor) {
  const { head, body, eyes, limbs } = actor.rig
  const face = group(head),
    held = group(body)
  const props = new Map()
  function prop(key, make) {
    if (!props.has(key)) {
      const p = group(face)
      make(p)
      props.set(key, p)
    }
    const p = props.get(key)
    p.visible = true
    return p
  }
  let cup, egg
  function squint(amount) {
    if (amount > 0.74) {
      prop('arcs', (p) => {
        const line = new T.QuadraticBezierCurve3(
          new T.Vector3(-0.023, 0, 0),
          new T.Vector3(0, 0.024, 0.002),
          new T.Vector3(0.023, 0, 0),
        )
        const shape = new T.TubeGeometry(line, 10, 0.0055, 6, false)
        for (const side of [-1, 1])
          mesh(p, shape, 0x4b2424, side * 0.104, -0.053, 0.433).rotation.y = side * 0.145
      })
      for (const eye of eyes) eye.visible = false
    }
    for (const eye of eyes) eye.scale.y = Math.min(eye.scale.y, 1 - 0.94 * amount)
  }
  function blush(amount) {
    if (amount < 0.01) return
    const pink = prop('pink', (p) => {
      const mat = new T.MeshBasicMaterial({ color: 0xff6d73, transparent: true, depthWrite: false })
      for (const side of [-1, 1]) {
        const cheek = ball(p, side * 0.154, -0.117, 0.405, 0.061, 0.028, 0.012, mat)
        cheek.rotation.set(0.23, side * 0.39, 0, 'YXZ')
      }
    })
    pink.children[0].material.opacity = 0.64 * amount
  }
  function bubble(key) {
    return prop(key, (p) => {
      const film = new T.MeshStandardMaterial({
        color: 0xacebff,
        transparent: true,
        opacity: 0.48,
        roughness: 0.15,
        depthWrite: false,
      })
      ball(p, 0, 0, 0, 1, 1, 1, film)
      ball(p, -0.34, 0.49, 0.748, 0.155, 0.225, 0.065, 0xffffff).rotation.z = -0.56
    })
  }
  function sip(t, still) {
    cup ??= refreshment(held, 0, 0, 0, false)
    const rise = still ? 1 : smooth(t, 0.18, 0.84) * (1 - smooth(t, 1.91, 2.6))
    const gulp = still
      ? 0
      : sin(2 * pi * (t - 0.83) * 1.84) * smooth(t, 0.8, 1) * (1 - smooth(t, 1.7, 1.92))
    const joy = still ? 1 : smooth(t, 0.73, 1.01) * (1 - smooth(t, 2.1, 2.65))
    cup.visible = true
    cup.scale.setScalar(0.56 * (still ? 1 : smooth(t, 0, 0.29) * (1 - smooth(t, 2.4, 2.75))))
    // Tip the striped straw to the mouth and bring the two sleeves in around the cup.
    cup.position.set(0, 0.36 + 0.355 * rise + 0.009 * gulp, 0.24 + 0.266 * rise)
    cup.rotation.set(-0.174 * rise, -0.25 * rise, 0.075 * rise)
    const grip = still ? 1 : smooth(t, 0, 0.32) * (1 - smooth(t, 2.43, 2.83))
    for (const { arm, s } of limbs) {
      arm.rotation.set(
        (-0.55 - 1.13 * rise) * grip,
        -s * 0.28 * grip,
        s * mix(0.405, 0, grip),
        'YXZ',
      )
      arm.scale.y = 1 + 0.2 * rise
    }
    head.rotation.x += 0.092 * (1 - rise) - 0.016 * gulp
    head.rotation.z += 0.094 * smooth(t, 1.88, 2.25) * (1 - smooth(t, 2.25, 2.85))
    squint(joy)
    blush(joy)
  }
  let glints
  function cheers(time, still, side) {
    const t = still ? 1.06 : time
    const lift = smooth(t, 0, 0.51)
    const touch = smooth(t, 0.48, 1.04) * (1 - smooth(t, 1.12, 1.68))
    const release = smooth(t, 1.26, 1.93)
    const bounce = sin((t - 1.04) * 19) * smooth(t, 1.04, 1.11) * (1 - smooth(t, 1.12, 1.45))
    sip(Math.max(0, t - 1.4), false)
    if (release === 1) {
      head.rotation.x -= 0.062 * smooth(t, 2.21, 2.52) * (1 - smooth(t, 3.14, 3.52))
      return
    }
    const clink = new T.Vector3(
      side * (0.27 + 0.273 * touch - 0.022 * bounce),
      0.38 + 0.3 * lift + 0.17 * touch + 0.023 * bounce,
      0.28 + 0.22 * lift,
    )
    cup.position.lerp(clink, 1 - release)
    cup.scale.lerp(new T.Vector3(0.56, 0.56, 0.56).multiplyScalar(lift), 1 - release)
    cup.rotation.y -= side * 0.4 * (1 - release)
    const arm = limbs[side === 1 ? 1 : 0].arm
    clink.y += 0.084
    clink.z -= 0.104
    clink.sub(arm.position)
    const grip = lift * (1 - release)
    arm.scale.y = mix(arm.scale.y, clink.length() / 0.38, grip)
    arm.quaternion.slerp(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), clink.normalize()),
      grip,
    )
    head.rotation.y += side * 0.17 * touch
    head.rotation.z -= side * 0.09 * touch
    squint(smooth(t, 0.91, 1.04) * (1 - smooth(t, 1.29, 1.54)))
    blush(touch)
    if (side < 0 || t < 1 || t > 1.46) return
    glints ??= Array.from({ length: 5 }, () => ball(held, 0, 0, 0, 1, 1, 1, 0xffc245))
    const flash = smooth(t, 1, 1.08) * (1 - smooth(t, 1.16, 1.46))
    glints.forEach((ray, i) => {
      const angle = (i - 2) * 0.56
      const dx = Math.sin(angle) * (0.16 + (t - 1) * 0.29)
      ray.visible = true
      ray.position.set(0.63 + dx * 0.921, 1.09 + Math.cos(angle) * 0.197, 0.54 + dx * 0.389)
      ray.rotation.set(0, -0.4, -angle, 'YXZ')
      ray.scale.set(0.015, i % 2 ? 0.038 : 0.055, 0.015).multiplyScalar(flash)
    })
  }
  function frame(room, time, still, sipTime, near, view, heat, eggTime, paired, receiving, toast) {
    for (const eye of eyes) eye.visible = true
    for (const p of props.values()) p.visible = false
    if (cup) cup.visible = false
    if (egg) egg.root.visible = false
    if (glints) for (const ray of glints) ray.visible = false
    if (toast) {
      cheers(toast, still, paired ? 1 : -1)
      return
    }
    const snackTime = receiving || eggTime
    if (room === 9 && snackTime > 0 && snackTime < eggSeconds) {
      egg ??= eggSnack(held, actor.rig)
      egg.root.visible = true
      egg.animate(snackTime, still, squint, blush, paired || !!receiving, !!receiving)
      return
    }
    if (sipTime > 0 && sipTime < sipSeconds) {
      sip(sipTime, still)
      return
    }
    if (heat > 0.12) blush(heat * 0.53)
    if (actor.moving || actor.pouring) return
    const seated = actor.seated
    if (room === 1 && near) {
      blush(0.97)
      if (!still) head.rotation.z += 0.088 * sin(time * 2)
    }
    if (still) return
    const t = time % 10
    const pulse = (start, end) => smooth(t, start, start + 0.42) * (1 - smooth(t, end - 0.46, end))
    const age = pulse(0, 3.45)
    const badge = (id, x, y, size, roll = 0, key = '') => {
      const m = prop('badge' + id + key, (p) => charm(p, id))
      m.position.set(x, y, 0)
      m.scale.setScalar(size)
      m.rotation.set(0, view - actor.rotation.y, roll, 'YXZ')
      return m
    }
    if (room === 12) {
      const shiver = pulse(0.24, 1.68)
      body.position.x = 0.019 * shiver * sin(t * 40)
      head.rotation.z += 0.054 * shiver * sin(t * 40)
      for (const { arm, s } of limbs) {
        arm.rotation.x = mix(arm.rotation.x, -1.11, shiver)
        arm.rotation.z = mix(arm.rotation.z, -s * 0.83, shiver)
      }
      squint(shiver)
    } else if (room === 11 && t < 5.6) {
      const leaf = prop('leaf', (p) => {
        ball(p, 0, 0, 0, 0.146, 0.041, 0.074, 0x88ca45)
        cyl(p, -0.123, 0, 0, 0.01, 0.116, 0x577235).rotation.z = pi / 2
      })
      const down = smooth(t, 0, 1.84),
        blow = smooth(t, 3.65, 5.6)
      leaf.scale.setScalar(smooth(t, 0, 0.43) * (1 - blow))
      leaf.position.set(
        0.09 + 0.39 * (1 - down) * sin(t * 4) + blow * 0.92,
        0.55 + 0.74 * (1 - down) + blow * 0.27,
        0.05,
      )
      leaf.rotation.z = (1 - down) * sin(t * 6) - 0.17 + blow * 5
      head.rotation.z += 0.105 * pulse(1.82, 3.7)
    } else if (room === 6) {
      const doze = pulse(0.1, seated ? 9.7 : 5.44)
      head.rotation.x += doze * (0.16 + 0.035 * sin(3 * time))
      head.rotation.z += doze * 0.14
      squint(doze)
      if (doze > 0.1) {
        const b = bubble('sleep'),
          size = doze * (0.069 + 0.037 * sin(3 * time))
        b.position.set(-size * 0.68, -0.102 + size * 0.26, 0.45 + size * 0.52)
        b.scale.setScalar(size)
      }
    } else if (room === 10 && seated && age) {
      head.rotation.x -= 0.13 * age
      squint(age)
      for (let i = 0; i < 2; i++) {
        const b = bubble('foot' + i)
        b.position.set(0.47 + i * 0.13, -0.77 + t * 0.36 - i * 0.2, 0.5)
        b.scale.setScalar(age * (0.058 + i * 0.017))
      }
    } else if (room === 8 && seated) {
      const stretch = pulse(0.2, 3.7)
      for (const { arm, s } of limbs) arm.rotation.z = mix(arm.rotation.z, s * 2.32, stretch)
      head.rotation.x -= 0.18 * stretch
      squint(stretch)
    } else if (age) {
      switch (room) {
        case 0: {
          const close = smooth(t, 0.3, 1.91)
          for (const side of [-1, 1])
            badge(
              0,
              side * (0.49 - 0.37 * close),
              0.71 + 0.075 * sin(t * 2.5 + side),
              0.114 * age,
              side * 0.22,
              side,
            )
          head.rotation.z += 0.092 * age
          break
        }
        case 1:
          if (near) badge(1, 0, 0.64 + 0.062 * sin(t * 3), 0.126 * age, t * 0.52)
          break
        case 2:
          badge(2, 0.48 * sin(t * 2.7), 0.66 + 0.12 * sin(t * pi), 0.14 * age, 0.26 * sin(t * 4))
          head.rotation.y += 0.28 * sin(t * 2.7) * age
          break
        case 3: {
          const b = bubble('sigh')
          b.position.set(0.15 + 0.36 * t, -0.13 + 0.12 * t * t, 0.48 + t * 0.19)
          b.scale.setScalar(0.11 * age)
          squint(pulse(0.06, 1.73))
          head.rotation.x -= age * 0.11
          break
        }
        case 4:
          badge(4, 0, 0.49 + 0.23 * age, 0.17 * age, 0.25 * sin(t * 3))
          break
        case 5: {
          const coin = prop('coin', (p) => {
            cyl(p, 0, 0, 0, 0.133, 0.039, 0xffbb32).rotation.x = pi / 2
            for (const side of [-1, 1])
              mesh(p, new T.TorusGeometry(0.095, 0.012, 6, 22), 0xffec8a, 0, 0, side * 0.023)
          })
          coin.rotation.y = t * 6
          coin.position.set(0, 0.636 + 0.29 * Math.abs(sin(pi * t)), 0)
          coin.scale.setScalar(age)
          head.position.y -= 0.033 * age * Math.pow(Math.cos(t * pi), 12)
          break
        }
        case 7:
          badge(7, 0, 0.64, 0.164 * age, 0.45 * sin(t * 2))
          head.rotation.x -= 0.135 * age
          for (const { arm, s } of limbs) arm.rotation.z = mix(arm.rotation.z, s * 1.26, age)
          break
        case 9:
          if (seated) head.rotation.z += 0.16 * age
          break
      }
    }
  }
  return {
    frame,
    clear() {
      for (const eye of eyes) eye.visible = true
      dispose(face)
      dispose(held)
    },
  }
}

export function roomReactions(room, visitor) {
  const rigs = new WeakMap()
  const position = new T.Vector3(),
    other = new T.Vector3()
  return {
    clear() {
      rigs.get(visitor)?.clear()
    },
    update(t, view, still, actors, drink, skin, eggTime = 0, pair) {
      const seated = room === 1 ? actors.filter((a) => a.seated) : []
      for (const actor of actors) {
        if (!actor.rig) continue
        if (!rigs.has(actor))
          rigs.set(actor, {
            ...details(actor),
            start: t,
            offset: actor === visitor ? 0 : (actor.id * 0.617) % 10,
          })
        const rig = rigs.get(actor)
        const sipTime = actor === visitor ? drink : (actor.data?.[11] ?? 0)
        if (actor.moving || actor.pouring) rig.start = t
        let near = false
        if (room === 1 && actor.seated) {
          actor.getWorldPosition(position)
          near = seated.some(
            (a) =>
              a !== actor &&
              a.seated &&
              a.getWorldPosition(other).distanceToSquared(position) < 2.4 ** 2,
          )
        }
        rig.frame(
          room,
          t - rig.start + rig.offset,
          still,
          sipTime,
          near,
          view,
          actor === visitor ? skin : (actor.heatLevel ?? 0),
          actor === pair?.from ? pair.time : actor === visitor ? eggTime : actor.data?.[12],
          actor === pair?.from,
          actor === pair?.to ? pair.time : 0,
          pair?.type === 'cheers' && (actor === pair.from || actor === pair.to) ? pair.time : 0,
        )
      }
    },
  }
}
