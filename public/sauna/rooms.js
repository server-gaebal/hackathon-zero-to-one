import { exitPlate } from './finishes.js'
import { seatRunner } from './furnishings.js'
import { roomFriend } from './roomFriends.js'
import { furnishCoolRoom } from './coolRooms.js'
import { rooms, coolRooms } from './catalog.js'
import { themes, themedRoom } from './themes.js'
import { lounge as furnishLounge } from './lounge.js'
import * as T from '/sauna/three.js'
import { group, batch, avatar } from './art.js'
export { rooms }
const pi = Math.PI
export function build(scene, id, solo) {
  let root = group(scene),
    walls = [],
    zones = [],
    actors = [],
    updates = [],
    obstacles = []
  let lounge = id === 8,
    w = 5,
    d = 5
  walls.push(
    group(root, 0, 0, -d),
    group(root, w, 0, 0, -pi / 2),
    group(root, -w, 0, 0, pi / 2),
    group(root, 0, 0, d, pi),
  )
  const cool = coolRooms[id]
  const breathe = cool && furnishCoolRoom(root, walls, updates, id)
  const play = cool && roomFriend(root, id, updates, obstacles)
  if (cool) zone(0, 0.15, 2.16, id === 12 ? '펭귄과 놀기' : '물레방아 돌리기', id === 12 ? 'heart' : 'droplet', 'play')
  if (lounge) furnishLounge(root, walls, updates)
  function npc(x, z, r, i, sit = false) {
    if (solo) return
    let a = avatar(root, i, i === 3 ? 1 : 0)
    a.position.set(x, 0, z)
    a.rotation.y = r
    actors.push(a)
    updates.push((t) => a.pose(t + i * 3, 0, sit, false))
  }
  function light(x, y, z, color, power) {
    let a = new T.PointLight(color, power, 8, 1.55)
    a.position.set(x, y, z)
    root.add(a)
    return a
  }
  function zone(x, z, r, label, icon, target, angle = 0) {
    zones.push({ x, z, r, label, icon, target, angle })
  }
  if (lounge) {
    const x = 2.4,
      z = -2.04
    obstacles.push([x - 0.45, x + 0.45, z - 0.34, z + 0.34])
    zone(x, z + 0.66, 1.4, '익명 엽서', 'mail', 9)
  }
  {
    const seating = group(root)
    const layRunner = seatRunner(
      [
        '#9b5743',
        '#b55556',
        '#866386',
        '#407481',
        '#527950',
        '#916534',
        '#626991',
        '#ba5631',
        '#517569',
      ][id] ?? cool[2],
    )
    for (const j of [-2.6, 0, 2.6]) {
      if (id === 12) continue
      layRunner(seating, lounge ? j : Math.sign(j) * 1.38, 0.548, -3.996)
      for (const s of [-1, 1]) layRunner(seating, s * 4.026, 0.548, j, (-s * pi) / 2)
    }
    batch(seating)
    obstacles.push([-5, 5, -5, -4.02], [-5, -4, -4, 4], [4, 5, -4, 4])
    for (let j of [-2.6, 0, 2.6]) {
      if (!lounge || j !== 0)
        zone(lounge ? j : Math.sign(j) * 1.38, -3.76, 1.5, '앉기', 'armchair', 'sit', 0)
      zone(-3.75, j, 1.5, '앉기', 'armchair', 'sit', pi / 2)
      zone(3.75, j, 1.5, '앉기', 'armchair', 'sit', -pi / 2)
    }
    if (cool) {
      for (const side of [-1, 1]) {
        const x = 2.54 * side
        obstacles.push([x - 1.03, x + 1.03, 3.88, 5])
        zone(
          x,
          3.58,
          1.24,
          id === 12 ? '설경 보며 앉기' : '숲 보며 앉기',
          'armchair',
          'sit',
          pi + side * 0.29,
        )
      }
    }
    exitPlate(walls[3], 0.267)
    zone(0, 4.5, 1.7, '로비로', 'door-open', -1)
    light(-3.7, 1.6, 0, id === 12 ? 0x8feaff : (themes[id]?.accent ?? 0xffd4a6), 2)
    light(3.7, 1.6, 0, id === 12 ? 0x8feaff : (themes[id]?.accent ?? 0xffd4a6), 2)
    if (lounge) {
      zone(0, -1, 2.56, '식혜 마시기', 'cup-soda', 'drink')
      zone(0, -3.45, 1.32, '야경 보기', 'moon', 'night')
    } else if (!cool) {
      themedRoom(root, walls, updates, id)
      zone(0, -1, 3.08, '물 붓기', 'droplet', 'pour')
    }
    if (id === 12) {
      npc(-4.13, -1.38, pi / 2, 1, true)
      npc(4.13, 1.35, -pi / 2, 3, true)
    } else {
      npc(lounge ? -1.42 : -2.32, -4.12, 0.3, 1, true)
      npc(lounge ? 1.31 : 2.39, -4.16, -0.36, 0, true)
      npc(4.13, lounge ? -1.5 : 1.35, -pi / 2, 3, true)
    }
  }
  return { root, play, breathe, walls, zones, actors, updates, obstacles, w, d }
}
