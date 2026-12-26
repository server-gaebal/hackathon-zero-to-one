import { track } from './analytics.js'
import { designs } from './accessories.js'
import { rooms, coolRooms } from './catalog.js'
import { colors } from './costumes.js'
import { Vector3 } from '/sauna/three.js'

export function createChat({ openBaths, members, icon, send, stop, notify, outfit, wear }) {
  const el = document.createElement('section')
  el.id = 'chat'
  el.innerHTML = `<button id="talk" title="전체 채팅" aria-label="전체 채팅" aria-expanded="false">${icon('message-circle')}<span>전체 채팅</span><small></small><b hidden></b></button>
 <aside aria-label="전체 채팅" hidden>
 <header><img class="host-icon" src="/sauna/mascot.svg" alt=""><div><strong>전체 채팅</strong><small></small></div>
 <button id="bathMembers" aria-label="참여자 · 방장 관리" title="참여자 · 방장 관리" hidden>${icon('users-round')}</button>
 <button id="silence"  aria-label="말풍선 끄기">${icon('bell')}</button>
 <button id="fold" aria-label="채팅 닫기">${icon('x')}</button></header>
 <nav aria-label="대화 범위"><button data-channel="room"></button><button data-channel="global">전체 채팅</button><button id="chatRoof">옥상 고민방</button></nav>
 <div id="messages" role="log" aria-live="polite"></div>
 <div id="attachment" hidden></div>
 <form><button type="button" id="share" title="내 착장 첨부" aria-label="내 착장 첨부">${icon('shirt')}</button><input aria-label="채팅 메시지" placeholder="모두에게 한마디" maxlength="120" autocomplete="off" enterkeyhint="send"><button type="submit" aria-label="보내기">${icon('send-horizontal')}</button></form>
 </aside>`
  const hud = document.querySelector('#hud')
  hud.append(el)
  const find = (s) => el.querySelector(s),
    toggle = find('#talk'),
    unread = find('b'),
    box = find('aside'),
    log = find('#messages'),
    field = find('input'),
    form = find('form'),
    mute = find('#silence')
  let room = -2,
    count = 0,
    muted = false,
    composing = false,
    alias = ''
  const stream = () => ({ lines: [], unread: 0, text: '', look: null })
  const streams = { room: stream(), global: stream() }
  let channel = 'global',
    localCount = 0,
    bath = null
  const tabs = el.querySelectorAll('[data-channel]')
  const place = (n) =>
    rooms[n]
      ? rooms[n][0] + ' 싸우나'
      : coolRooms[n]?.[0] ||
        { 8: '휴게실', 9: '로비 · 엽서', 10: bath?.title || bath?.topic }[n] ||
        '로비'
  const bubbles = new Map()
  const attachment = find('#attachment')
  let draft = null
  function card({ shirt, towel, accessories = [0, 0] }, preview) {
    const button = document.createElement('button')
    button.className = 'look'
    const title = colors[shirt],
      hat = colors[towel] || '기본'
    button.innerHTML = `<i style="background-position:${shirt * 25}% ${towel * 20}%"></i><div>${title} 찜질복<br>${hat} 양머리</div><em>${preview ? '취소' : '입어보기'}</em>`
    const names = accessories
      .map((code, k) => (code ? designs[code - 1][0] + (k ? ' 백팩' : ' 핀') : ''))
      .filter(Boolean)
    if (names.length) {
      const label = document.createElement('small')
      label.textContent = names.join(' · ')
      button.querySelector('div').append(label)
    }
    button.onclick = () => {
      if (preview) return attach(null)
      const complete = wear(shirt, towel, accessories)
      close()
      notify(complete ? '착장을 바꿨어요' : '미보유 장식은 온기 상점에서 만나요')
    }
    return button
  }
  function attach(look) {
    draft = look
    attachment.hidden = !draft
    attachment.replaceChildren()
    if (draft) attachment.append(card(draft, true))
    if (!box.hidden && draft) log.scrollTop = log.scrollHeight
    find('#share').setAttribute('aria-pressed', String(!!draft))
  }
  find('#share').onclick = () => {
    attach(draft ? null : outfit())
    field.blur()
  }

  function clearBubbles() {
    for (const v of bubbles.values()) v.node.remove()
    bubbles.clear()
  }
  function status() {
    const local = channel === 'room'
    const total = local ? localCount : count
    const title = local ? place(room) : '전체 채팅'
    const label = room === 10 ? '옥상 고민방' : local ? title + ' 채팅' : title
    toggle.title = label
    toggle.setAttribute('aria-label', label)
    toggle.querySelector('span').textContent = label
    toggle.querySelector('small').textContent = total ? total + '명' : '연결 중'
    box.setAttribute('aria-label', label)
    find('header strong').textContent = title
    find('header small').textContent = total
      ? alias +
        ' · ' +
        (room === 10
          ? bath.topic + ' · ' + bath.number + '호 · ' + total + ' / 8명'
          : '나 포함 ' + total + '명')
      : '연결 중…'
    find('#bathMembers').hidden = room !== 10
    find('nav').hidden = room === 10
    tabs[0].textContent = rooms[room] ? '이 싸우나' : '이 공간'
    tabs.forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.channel === channel)
      const n = streams[b.dataset.channel].unread
      b.dataset.unread = n ? String(n) : ''
    })
    const n = streams.global.unread + streams.room.unread
    unread.hidden = muted || !n
    unread.textContent = String(n)
    field.placeholder =
      room === 10 ? '이 고민방에만 보내기' : local ? '이 공간에만 보내기' : '모든 방에 보내기'
    field.disabled = !total
    form.querySelector('[type=submit]').disabled = !total
  }
  function display(next) {
    channel = next
    const state = streams[channel]
    if (!box.hidden) state.unread = 0
    const intro = document.createElement('p')
    intro.textContent =
      room === 10
        ? '지금 이 방에 있는 사람만 읽어요. 실명과 연락처는 빼 주세요.'
        : channel === 'room'
          ? place(room) + '에 있는 사람만 읽어요.'
          : '로비와 모든 싸우나, 휴게실에 보여요. 옥상 고민방에는 전달되지 않아요.'
    log.replaceChildren(intro, ...state.lines)
    field.value = state.text
    attach(state.look)
    clearBubbles()
    status()
    log.scrollTop = log.scrollHeight
  }
  tabs.forEach(
    (b) =>
      (b.onclick = () => {
        if (channel === b.dataset.channel || room === 10) return
        streams[channel].text = field.value
        streams[channel].look = draft
        display(b.dataset.channel)
      }),
  )
  function open() {
    if (el.hidden) return
    stop()
    box.hidden = false
    toggle.hidden = true
    toggle.setAttribute('aria-expanded', 'true')
    streams[channel].unread = 0
    status()
    log.scrollTop = log.scrollHeight
    if (matchMedia('(pointer:fine)').matches) field.focus({ preventScroll: true })
  }
  function close() {
    if (el.contains(document.activeElement)) document.activeElement.blur()
    toggle.hidden = false
    box.hidden = true
    toggle.setAttribute('aria-expanded', 'false')
  }
  function enter(n, joined = null) {
    close()
    const keep = room !== -2 && n !== -2 && room !== 10 && n !== 10
    if (!keep) streams.global = stream()
    else if (channel === 'global') {
      streams.global.text = field.value
      streams.global.look = draft
    }
    if (n !== room || !keep) {
      streams.room = stream()
      count = localCount = 0
    }
    bath = joined
    room = n
    el.hidden = n === -2
    display(rooms[n] || n === 10 ? 'room' : 'global')
  }
  find('#bathMembers').onclick = members
  find('#chatRoof').onclick = openBaths
  toggle.onclick = open
  find('#fold').onclick = close
  mute.onclick = () => {
    muted = !muted
    mute.innerHTML = icon(muted ? 'bell-off' : 'bell')
    mute.setAttribute('aria-label', muted ? '말풍선 켜기' : '말풍선 끄기')
    if (muted) {
      clearBubbles()
      unread.hidden = true
    }
    notify(muted ? '말풍선과 알림을 껐어요' : '말풍선과 알림을 켰어요')
  }
  field.oncompositionstart = () => (composing = true)
  field.oncompositionend = () => (composing = false)
  form.onsubmit = (e) => {
    e.preventDefault()
    const text = field.value.trim()
    if (composing || (!text && !draft) || count === 0) return
    if (!send({ type: draft ? 'look' : 'chat', channel, room, text, ...draft })) {
      notify('채팅 연결을 확인해 주세요')
      return
    }
    attach(null)
    field.value = ''
    field.focus()
  }
  function key(e) {
    if (el.hidden) return false
    if (e.isComposing || composing) return true
    if (e.code === 'Escape' && !box.hidden) {
      e.preventDefault()
      close()
      return true
    }
    if (el.contains(e.target)) return true
    if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
      e.preventDefault()
      open()
      return true
    }
    return false
  }
  function receive(m) {
    if (room === -2) return
    if (m.type === 'report') {
      if (m.error) return notify(m.error)
      for (const state of Object.values(streams)) {
        state.lines = state.lines.filter((line) => {
          if (line.dataset.ref !== m.ref) return true
          line.remove()
          const bubble = bubbles.get(line.dataset.sender)
          if (bubble?.ref === m.ref) {
            bubble.node.remove()
            bubbles.delete(line.dataset.sender)
          }
          return false
        })
      }
      notify('신고를 접수하고 메시지를 숨겼어요.')
      return
    }
    if (m.type === 'presence') {
      if (m.room != null && m.room !== room) return
      localCount = m.local ?? m.count
      count = m.count
      alias = m.alias
      status()
      return
    }
    if (m.type === 'chatError') {
      notify('전송을 확인하지 못했어요. 연결을 확인해 주세요.')
      return
    }
    if (m.type === 'slow') {
      notify('잠시 후 다시 보내주세요')
      return
    }
    if (m.type !== 'chat' && m.type !== 'look') return
    const scope = m.channel === 'room' ? 'room' : 'global'
    if ((scope === 'room' && m.room !== room) || (scope === 'global' && room === 10)) return
    const state = streams[scope]
    if (m.mine) {
      if (m.type === 'look') track('outfit_share')
      else track(room === 10 ? 'chat_rooftop' : scope === 'room' ? 'chat_room' : 'chat_global')
    }
    const follow = log.scrollHeight - log.clientHeight - log.scrollTop < 40 || m.mine
    const line = document.createElement('div'),
      name = document.createElement('small'),
      msg = document.createElement('span')
    name.textContent = m.mine ? '나' : scope === 'room' ? m.alias : m.alias + ' · ' + place(m.room)
    msg.textContent = m.text
    line.className = m.mine ? 'mine' : 'guest'
    if (m.ref && !m.mine) {
      line.dataset.ref = m.ref
      line.dataset.sender = m.id
      const button = document.createElement('button')
      button.className = 'flagChat'
      button.textContent = '신고'
      button.onclick = () => {
        if (!confirm('이 메시지를 운영팀에 신고하고 내 화면에서 숨길까요?')) return
        if (!send({ type: 'report', ref: m.ref })) notify('채팅 연결을 확인해 주세요.')
      }
      name.append(button)
    }
    line.append(name)
    if (m.text) line.append(msg)
    if (m.type === 'look') line.append(card(m, false))
    state.lines.push(line)
    if (state.lines.length > 60) state.lines.shift()
    if (!muted && !m.mine && (box.hidden || scope !== channel)) {
      state.unread = Math.min(60, state.unread + 1)
      status()
    }
    if (scope !== channel) return
    log.append(line)
    if (log.children.length > 61) log.children[1].remove()
    if (follow) log.scrollTop = log.scrollHeight
    if (muted) return
    if (m.room !== room) return
    const node = document.createElement('div')
    node.className = 'speech'
    node.textContent = m.text || '내 착장을 공유했어요 ♡'
    node.hidden = true
    hud.append(node)
    bubbles.get(m.id)?.node.remove()
    bubbles.set(m.id, { node, ref: m.ref, mine: m.mine, until: performance.now() + 5200 })
  }
  const v = new Vector3()
  function project(camera, me, others) {
    const rect = !box.hidden && bubbles.size ? box.getBoundingClientRect() : null
    for (const [id, b] of bubbles) {
      if (performance.now() > b.until) {
        b.node.remove()
        bubbles.delete(id)
        continue
      }
      const actor = b.mine ? me : others.get(id)
      if (!actor?.visible) {
        b.node.hidden = true
        continue
      }
      v.copy(actor.position)
      v.y += 2.05
      v.project(camera)
      const x = Math.max(100, Math.min(innerWidth - 100, ((1 + v.x) * innerWidth) / 2))
      const y = Math.max(110, ((1 - v.y) * innerHeight) / 2)
      const covered = rect && x - 98 < rect.right && y > rect.top && y - 84 < rect.bottom
      b.node.hidden = !!covered || Math.abs(v.z) > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1
      if (!b.node.hidden) {
        b.node.style.left = x + 'px'
        b.node.style.top = y + 'px'
      }
    }
  }
  function viewport() {
    const v = window.visualViewport
    if (v) {
      el.style.setProperty('--lift', Math.max(0, innerHeight - v.height - v.offsetTop) + 'px')
      el.style.setProperty('--screen', v.height + 'px')
    }
  }
  window.visualViewport?.addEventListener('resize', viewport)
  window.visualViewport?.addEventListener('scroll', viewport)
  viewport()
  return {
    key,
    open,
    enter,
    close,
    receive,
    project,
    disconnect() {
      localCount = count = 0
      status()
      clearBubbles()
    },
  }
}
