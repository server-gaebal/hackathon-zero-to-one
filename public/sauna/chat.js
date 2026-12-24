import { designs } from './accessories.js'
import { rooms } from './catalog.js'
import { colors } from './costumes.js'
import { Vector3 } from '/sauna/three.js'

export function createChat({ icon, send, stop, notify, outfit, wear }) {
  const el = document.createElement('section')
  el.id = 'chat'
  el.innerHTML = `<button id="talk" title="전체 채팅" aria-label="전체 채팅" aria-expanded="false">${icon('message-circle')}<span>전체 채팅</span><small></small><b hidden></b></button>
 <aside aria-label="전체 채팅" hidden>
 <header><img class="host-icon" src="/sauna/mascot.svg" alt=""><div><strong>전체 채팅</strong><small></small></div>
 <button id="silence" aria-label="말풍선 끄기">${icon('bell')}</button>
 <button id="fold" aria-label="채팅 닫기">${icon('x')}</button></header>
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
    toggle.querySelector('small').textContent = count ? count + '명' : '연결 중'
    find('header small').textContent = count
      ? alias + ' · 나 포함 ' + count + '명'
      : '다시 연결하는 중…'
    field.disabled = !count
    form.querySelector('[type=submit]').disabled = !count
  }
  function open() {
    if (el.hidden) return
    stop()
    box.hidden = false
    toggle.hidden = true
    toggle.setAttribute('aria-expanded', 'true')
    unread.hidden = true
    unread.textContent = ''
    log.scrollTop = log.scrollHeight
    if (matchMedia('(pointer:fine)').matches) field.focus({ preventScroll: true })
  }
  function close() {
    if (el.contains(document.activeElement)) document.activeElement.blur()
    toggle.hidden = false
    box.hidden = true
    toggle.setAttribute('aria-expanded', 'false')
  }
  function enter(n) {
    close()
    const keep = room !== -2 && n !== -2
    room = n
    el.hidden = n === -2
    clearBubbles()
    if (keep) return
    attach(null)
    count = 0
    status()
    field.value = ''
    unread.hidden = true
    unread.textContent = ''
    clearBubbles()
    log.replaceChildren()
    const intro = document.createElement('p')
    intro.textContent = '모든 방에서 함께 읽어요. 셔츠를 눌러 착장도 공유해 보세요.'
    log.append(intro)
  }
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
    if (!send({ type: draft ? 'look' : 'chat', channel: 'global', text, ...draft })) {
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
    if (m.type === 'presence') {
      count = m.count
      alias = m.alias
      status()
      return
    }
    if (m.type === 'slow') {
      notify('잠시 후 다시 보내주세요')
      return
    }
    if (m.type !== 'chat' && m.type !== 'look') return
    const follow = log.scrollHeight - log.clientHeight - log.scrollTop < 40 || m.mine
    const line = document.createElement('div'),
      name = document.createElement('small'),
      msg = document.createElement('span')
    const place = rooms[m.room]?.[0] || { '-1': '로비', 8: '휴게실', 9: '익명 엽서' }[m.room]
    name.textContent = m.mine ? '나' : [m.alias, place].filter(Boolean).join(' · ')
    msg.textContent = m.text
    line.className = m.mine ? 'mine' : 'guest'
    line.append(name)
    if (m.text) line.append(msg)
    if (m.type === 'look') line.append(card(m, false))
    log.append(line)
    if (log.children.length > 61) log.children[1].remove()
    if (follow) log.scrollTop = log.scrollHeight
    if (muted) return
    if (box.hidden && !m.mine) {
      unread.hidden = false
      unread.textContent = Math.min(60, Number(unread.textContent) + 1)
    }
    if (m.room !== room) return
    const node = document.createElement('div')
    node.className = 'speech'
    node.textContent = m.text || '내 착장을 공유했어요 ♡'
    node.hidden = true
    hud.append(node)
    bubbles.get(m.id)?.node.remove()
    bubbles.set(m.id, { node, mine: m.mine, until: performance.now() + 5200 })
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
    enter,
    close,
    receive,
    project,
    disconnect() {
      count = 0
      status()
      clearBubbles()
    },
  }
}
