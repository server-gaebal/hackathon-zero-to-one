import { track } from './analytics.js'
import * as T from '/sauna/three.js'
import { eggSeconds } from './eggSnack.js'

export function snackFriends(me, others, panel, show, send, notify) {
  let pending,
    active,
    cooldown = 0
  function nearby(actor, type) {
    const a = actor?.data
    return (
      a &&
      !a[6] &&
      !a[12] &&
      !a[11] &&
      (a[0] === 8
        ? type === 'cheers' && Math.hypot(a[1], a[2] + 1) <= 2.7
        : Math.hypot(a[1] - 4.32, a[2] - (type === 'cheers' ? 23.8 : 21.59)) <= 1.65) &&
      actor.position.distanceTo(me.position) <= 2.2
    )
  }
  function clear() {
    if (panel.open && panel.querySelector('#acceptEgg')) panel.close()
    pending = active = null
  }
  function start(type, other, mine, peer) {
    track(type === 'cheers' ? 'sikhye_cheers' : 'egg_share')
    clear()
    active = {
      type,
      from: mine ? me : other,
      to: mine ? other : me,
      peer,
      start: performance.now(),
      time: 0,
    }
    notify('')
  }
  function options(host, type = 'egg') {
    const cheers = type === 'cheers'
    const peer = [...others]
      .filter(([, o]) => nearby(o, type))
      .sort(
        (a, b) =>
          me.position.distanceToSquared(a[1].position) -
          me.position.distanceToSquared(b[1].position),
      )[0]?.[0]
    const choices = []
    if (peer && performance.now() >= cooldown)
      choices.push([
        cheers ? 'pairCheers' : 'pairEgg',
        cheers ? '옆 손님과 짠!' : '옆 손님에게 톡 제안하기',
        () => {
          if (!nearby(others.get(peer), type)) return notify('손님이 자리를 옮겼어요.')
          cooldown = performance.now() + 10500
          pending = { type, peer, mine: true, until: performance.now() + 10000 }
          send({ type, op: 'invite', to: peer })
          notify('옆 손님에게 물어봤어요. 잠시 기다려 주세요!')
        },
      ])
    if (host)
      choices.push([
        cheers ? 'hostCheers' : 'hostEgg',
        cheers ? '양머리 친구와 짠!' : '친구랑 반씩 먹기',
        () => start(type, host, true),
      ])
    return choices
  }
  function receive(p, busy) {
    const { type } = p
    const cheers = type === 'cheers'
    const peer = p.mine ? p.to : p.from
    const other = others.get(peer)
    if (p.op === 'invite') {
      if (busy || active || pending || panel.open || !nearby(other, type))
        return send({ type, op: 'decline', nonce: p.nonce })
      cooldown = performance.now() + 10500
      const request = (pending = {
        type,
        peer,
        mine: false,
        nonce: p.nonce,
        until: performance.now() + 9500,
      })
      show(
        cheers ? '식혜 한 잔, 짠할래요?' : '양머리 좀 빌려줄래요?',
        '<p></p><button id="declineEgg">다음에요</button> <button class="primary" id="acceptEgg">좋아요!</button>',
      )
      panel.querySelector('p').textContent = cheers
        ? p.alias + '님이 시원한 식혜를 같이 마시자고 해요.'
        : p.alias + '님이 내 양머리에 구운계란을 톡 깨서 반씩 나눠 먹자고 해요.'
      panel.querySelector('#acceptEgg').onclick = () => {
        if (pending !== request) return
        request.accepted = true
        panel.close()
        send({ type, op: 'accept', nonce: p.nonce })
      }
      panel.querySelector('#declineEgg').onclick = () => panel.close()
      panel.addEventListener(
        'close',
        () => {
          if (pending !== request || request.accepted) return
          pending = null
          send({ type, op: 'decline', nonce: p.nonce })
        },
        { once: true },
      )
      return
    }
    if (
      !pending ||
      pending.type !== type ||
      pending.peer !== peer ||
      pending.mine !== p.mine ||
      (!p.mine && (!pending.accepted || p.nonce !== pending.nonce))
    )
      return
    if (
      p.op === 'start' &&
      !busy &&
      !panel.open &&
      nearby(other, type) &&
      performance.now() < pending.until
    )
      start(type, other, p.mine, peer)
    else {
      clear()
      notify(cheers ? '이번엔 혼자 마실까요?' : '이번엔 혼자 까먹을까요?')
    }
  }
  function frame(now, moving) {
    if (
      pending &&
      (now > pending.until || moving || !nearby(others.get(pending.peer), pending.type))
    ) {
      if (pending.mine)
        notify(pending.type === 'cheers' ? '식혜 짠 제안이 끝났어요.' : '계란 톡 제안이 끝났어요.')
      clear()
    }
    if (active) {
      active.time = Math.max(0.001, (now - active.start) / 1000)
      if (
        moving ||
        panel.open ||
        active.time >= eggSeconds ||
        (active.peer && !nearby(others.get(active.peer), active.type))
      )
        clear()
    }
    return active
  }
  return { clear, options, receive, frame, busy: () => !!(active || pending) }
}

// Stage only the rendered frame. Navigation, collisions and network poses stay in world space.
export function stageSnack(pair, camera, host, still, room) {
  const t = pair.time
  const w = still
    ? 1
    : T.MathUtils.smoothstep(t, 0, 0.61) * (1 - T.MathUtils.smoothstep(t, 3.67, 4.33))
  const restore = []
  function place(object, x, y, z, yaw, pitch = 0) {
    const pos = object.position.clone(),
      rot = object.quaternion.clone()
    restore.push(() => {
      object.position.copy(pos)
      object.quaternion.copy(rot)
    })
    object.position.lerp(new T.Vector3(x, y, z), w)
    object.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ')), w)
  }
  const lounge = room === 8
  const yaw = lounge ? 0 : -Math.PI / 2
  const x = lounge ? 0 : 3.53
  const z = lounge ? 0.85 : pair.type === 'cheers' ? 23.82 : 21.33
  place(pair.from, x - 0.79 * Math.cos(yaw), 0, z + 0.79 * Math.sin(yaw), yaw + 0.4)
  place(pair.to, x + 0.79 * Math.cos(yaw), 0, z - 0.79 * Math.sin(yaw), yaw - 0.4)
  // Widen the lens instead of pushing portrait cameras through the lounge wall.
  const span = Math.max(1.14, 1.84 / camera.aspect)
  const distance = lounge ? 3.75 : 6.4
  const fov = camera.fov
  const required = (360 * Math.atan(span / distance)) / Math.PI
  if (required > fov) {
    camera.fov = T.MathUtils.lerp(fov, required, w)
    camera.updateProjectionMatrix()
    restore.push(() => {
      camera.fov = fov
      camera.updateProjectionMatrix()
    })
  }
  const d = Math.min(distance, span / Math.tan((camera.fov * Math.PI) / 360))
  place(camera, x + d * Math.sin(yaw), 1 + d * 0.18, z + d * Math.cos(yaw), yaw, -Math.atan(0.18))
  if (host && host !== pair.to && pair.type === 'egg') place(host, 4.6, 0, 23.57, yaw)
  return () => restore.forEach((fn) => fn())
}
