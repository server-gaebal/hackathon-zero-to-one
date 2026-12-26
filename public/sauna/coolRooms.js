import { veranda, sunshine, cavern, iceVault, snowSeats } from './coolArchitecture.js'
import { surface } from './coolScenery.js'
import * as T from '/sauna/three.js'
import {
  group,
  batch,
  ball,
  box,
  cyl,
  glow,
  linenStack,
  mesh,
  plane,
  shadow,
  solid,
} from './art.js'

const pi = Math.PI
function lantern(g, x, trim, light) {
  const lamp = group(g, x, 2.46, 0.31)
  box(lamp, 0, 0, -0.12, 0.23, 0.84, 0.16, trim)
  cyl(lamp, 0, 0, 0.055, 0.18, 0.54, light)
  for (const s of [-1, 1]) {
    cyl(lamp, 0, s * 0.294, 0.055, 0.212, 0.062, trim)
    cyl(lamp, 0, s * 0.207, 0.055, 0.184, 0.015, 0xd99b59)
  }
  ball(lamp, 0, -0.37, 0.05, 0.053, 0.058, 0.053, 0xe2b061)
  plane(lamp, 0, 0, 0.26, 1.72, 2.25, glow(0xffcd74, 0.35))
}

// A small hanging ornament to look at from the opposite bench.
function charm(g, ice, trim, still, updates) {
  const hook = group(g, 0, 4.11, 0.27)
  const cord = solid(ice ? 0xeafcff : 0xffd58a)
  cyl(hook, 0, -0.44, 0, 0.012, 0.88, cord)
  const badge = group(hook, 0, -1.5, 0)
  mesh(badge, new T.TorusGeometry(0.66, 0.025, 8, 48), trim, 0, 0, 0)
  if (ice) {
    for (let i = 0; i < 6; i++) {
      const ray = group(badge)
      ray.rotation.z = (i * pi) / 3
      box(ray, 0, 0.25, 0, 0.035, 0.5, 0.04, cord)
      for (const s of [-1, 1])
        box(ray, s * 0.067, 0.335, 0, 0.034, 0.19, 0.04, cord).rotation.z = -s * 0.78
    }
  } else {
    cyl(badge, 0, -0.045, 0, 0.019, 0.92, trim)
    for (let i = 0; i < 3; i++)
      for (const sign of [-1, 1])
        ball(
          badge,
          sign * 0.15,
          -0.21 + i * 0.225,
          0,
          0.205,
          0.087,
          0.065,
          i === 2 ? 0xb5d871 : 0x709f4a,
        ).rotation.z = sign * 0.54
  }
  cyl(hook, 0, -2.29, 0, 0.012, 0.26, cord)
  ball(hook, 0, -2.45, 0, 0.067, 0.084, 0.067, cord)
  batch(hook)
  if (!still) updates.push((t) => (hook.rotation.z = Math.sin(t * 1.35) * 0.028))
}

function snowFriend(g, s) {
  const friend = group(g, 0, 0, 0, -s * 0.36)
  ball(friend, 0, 0.27, 0, 0.36, 0.303, 0.33, 0xeafaff)
  ball(friend, 0, 0.66, 0, 0.33, 0.303, 0.305, 0xf5fdff)
  cyl(friend, 0, 0.46, 0, 0.312, 0.114, s === 1 ? 0xe88f71 : 0x619be5)
  for (const side of [-1, 1]) {
    ball(friend, side * 0.108, 0.653, 0.292, 0.024, 0.036, 0.02, 0x44282c)
    ball(friend, side * 0.187, 0.604, 0.239, 0.045, 0.024, 0.028, 0xffab9e)
    cyl(friend, side * 0.295, 0.83, 0.048, 0.126, 0.31, 0xe3f4ff).rotateX(pi / 2)
    cyl(friend, side * 0.295, 0.83, 0.208, 0.078, 0.018, 0xb3d6ef).rotateX(pi / 2)
    cyl(friend, side * 0.295, 0.83, 0.22, 0.043, 0.02, 0xf6fcff).rotateX(pi / 2)
  }
  ball(friend, 0, 0.9, 0, 0.323, 0.132, 0.29, 0xf5fdff)
  ball(friend, 0, 0.606, 0.312, 0.042, 0.034, 0.056, 0xff9646)
  for (let i = 0; i < 2; i++) ball(friend, 0, 0.18 + i * 0.126, 0.32, 0.027, 0.028, 0.025, 0x587091)
}

export function furnishCoolRoom(root, walls, updates, id) {
  const ice = id === 12,
    trim = ice ? 0x477da0 : 0x93532f,
    light = ice ? 0xc6ebfa : 0xf2bb7c
  const plank = ice ? 0x99d0ed : 0xd8985b
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const panel = surface(ice, false)
  const lightSource = solid(0xffe9ac)
  const floor = group(root)
  plane(floor, 0, 0, 0, 10, 10, surface(ice, true)).rotateX(-pi / 2)
  box(floor, 0, 4.56, 0, 10, 0.16, 10, light)
  if (ice) cavern(root)
  else sunshine(root)
  if (!ice) for (let i = -2; i <= 2; i++) box(floor, 0, 4.42, i * 2, 10, 0.17, 0.14, trim)
  batch(floor)
  walls.forEach((wall, index) => {
    const g = group(wall)
    plane(g, 0, 2.25, 0.105, 10, 4.5, panel)
    for (const side of [-1, 1]) {
      box(g, side * 4.87, 2.25, 0.155, 0.22, 4.5, 0.23, trim)
      if (!ice && (index === 0 || index === 3 || side === (index === 1 ? 1 : -1)))
        lantern(g, side * (index === 0 ? 4.04 : 3.28), trim, lightSource)
    }
    if (ice) {
      iceVault(g, index)
      if (index !== 0)
        for (let i = -10; i <= 10; i++)
          ball(g, i * 0.48, 4.11, 0.165, 0.42, 0.11 + 0.04 * Math.cos(i * 1.7), 0.141, 0xe9fbff)
    }
    for (const y of [0.15, 4.25]) box(g, 0, y, 0.13, 10, 0.21, 0.17, trim)
    if (index === 3) {
      box(g, 0, 1.38, 0.16, 1.92, 2.76, 0.12, trim)
      for (let i = -4; i <= 4; i++) box(g, i * 0.19, 1.31, 0.23, 0.18, 2.62, 0.05, plank)
      if (ice) {
        for (let i = 0; i < 9; i++) {
          const a = (i * pi) / 8
          ball(g, 1.19 * Math.cos(a), 2.33 + 0.71 * Math.sin(a), 0.2, 0.29, 0.23, 0.19, 0xc7eaff)
        }
        for (const side of [-1, 1])
          for (let j = 0; j < 5; j++)
            ball(g, side * 1.19, 0.22 + j * 0.46, 0.2, 0.235, 0.293, 0.2, 0xa2d8f3)
      } else {
        box(g, 0, 2.83, 0.29, 2.53, 0.13, 0.39, trim)
        for (const x of [-0.59, 0, 0.59]) box(g, x, 2.51, 0.324, 0.56, 0.535, 0.014, 0x568576)
      }
      for (const s of [-1, 1]) {
        const nook = group(g, 2.54 * s, 0, 0)
        if (ice) snowSeats(nook, 1.98)
        else {
          for (const leg of [-1, 1]) box(nook, leg * 0.76, 0.23, 0.57, 0.145, 0.46, 0.74, trim)
          for (let j = 0; j < 4; j++) box(nook, 0, 0.48, 0.24 + j * 0.233, 2.06, 0.12, 0.227, light)
          box(nook, 0, 0.824, 0.24, 2.06, 0.26, 0.085, plank)
          linenStack(nook, -s * 0.72, 0.55, 0.56, 2)
        }
      }
      ball(g, 0.62, 1.14, 0.32, 0.082, 0.082, 0.082, 0xffd785)
    } else {
      const w = index ? 7.4 : 9.8
      if (ice) snowSeats(g, w)
      else {
        box(g, 0, 0.236, 0.48, w, 0.47, 0.83, trim)
        for (let i = 0; i < 5; i++)
          box(
            g,
            0,
            0.494,
            0.22 + i * 0.21,
            w,
            0.1,
            0.201,
            i % 2 ? light : ice ? 0xb9e1f4 : 0xeeb478,
          )
        box(g, 0, 0.355, 0.91, w, 0.023, 0.028, solid(ice ? 0xd7faff : 0xffe8ac))
      }
      if (index === 0) {
        if (!ice) veranda(g, updates, still)
      } else {
        if (!ice) linenStack(g, 1.6, 0.55, 0.57, 3)
        charm(wall, ice, trim, still, updates)
      }
    }
    batch(g)
  })
  for (const s of [-1, 1]) {
    const planter = group(root, s * (ice ? 2.17 : 3.62), 0.55, -4.29)
    shadow(planter, 0, 0, 1.25, 0.86)
    if (ice) {
      snowFriend(planter, s)
    } else {
      cyl(planter, 0, 0.22, 0, 0.29, 0.44, trim)
      cyl(planter, 0, 0.435, 0, 0.327, 0.08, plank)
      for (let j = 0; j < 10; j++) {
        const a = j * 2.4
        const stem = group(planter, 0, 0.42, 0, a)
        ball(stem, 0.24, 0.32, 0, 0.135, 0.5, 0.105, j % 2 ? 0x73af5f : 0x467b4b).rotation.z =
          -0.43 - j * 0.058
      }
      if (!still) updates.push((t) => (planter.rotation.y = 0.09 * Math.sin(t * 1.7 + s)))
    }
    batch(planter)
  }
  if (still) return
  const drift = group(root)
  for (let i = 0; i < 16; i++) {
    const r = ice ? 0.025 : 0.042
    ball(
      drift,
      3.34 * Math.sin(i * 2.4),
      0,
      -3.45 + (i % 5) * 0.39,
      r,
      r * 0.55,
      r * 0.7,
      ice ? 0xffffff : 0x96c964,
    )
  }
  updates.push((t) =>
    drift.children.forEach((p, i) => {
      p.position.y = 4.34 - ((i * 1.74 + t * (ice ? 0.32 : 0.23)) % 4.28)
      p.position.x = 3.34 * Math.sin(i * 2.4) + 0.27 * Math.sin(t + i)
      p.rotation.z = t + i
    }),
  )

  if (!ice) return
  // The puffs belong to the room so they disappear on exit.
  return (visitor, guests) => {
    for (const [i, actor] of [visitor, ...guests].entries()) {
      const puff = group(root)
      const vapor = new T.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
      })
      for (let q = -1; q <= 1; q++)
        ball(puff, q * 0.068, q === 0 ? 0.04 : 0, 0, 0.084, 0.069, 0.079, vapor)
      updates.push((t) => {
        const phase = ((t + i * 0.71) % 3) / 1.65
        puff.visible = phase < 1
        if (!puff.visible) return
        const yaw = actor.rotation.y,
          distance = 0.48 + phase * 0.54
        puff.position.copy(actor.position)
        puff.position.x += Math.sin(yaw) * distance
        puff.position.z += Math.cos(yaw) * distance
        puff.position.y += 1.07 + (actor.seated ? 0.2 : 0) + phase * 0.23
        puff.rotation.y = yaw
        puff.scale.setScalar(0.36 + phase * 1.12)
        vapor.opacity = 0.21 * Math.sin(phase * pi)
      })
    }
  }
}
