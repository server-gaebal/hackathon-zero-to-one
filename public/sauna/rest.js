import { products } from './accessories.js'
import { rooms } from './catalog.js'

const interval = 300000
const key = 'xauna.rest.v1'
const clock = (ms) => {
  const seconds = Math.floor(ms / 1000)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}
const steam =
  '<svg viewBox="0 0 32 32" width="22" height="22" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.5" aria-hidden="true"><path d="M3 20Q16 34 29 20M9 17C14 11 5 11 10 6M16 17C21 11 12 10 17 3M23 17C28 11 19 11 24 6"/></svg>'

export function restClock(show, notify, openShop) {
  const legacy = JSON.parse(sessionStorage.getItem(key) || '[]')
  const timeKey = (i) => 'xauna.minutes.ms.' + i
  const itemKey = (i, k) => 'xauna.item.' + i + '.' + k
  const owns = (i, k) => localStorage.getItem(itemKey(i, k)) !== null
  const times = rooms.map((_, i) => {
    const value = Number(localStorage.getItem(timeKey(i)) ?? legacy[i] ?? 0)
    return Number.isFinite(value) && value >= 0 ? value : 0
  })
  times.forEach((ms, i) => {
    if (ms > 0) localStorage.setItem(timeKey(i), ms)
  })
  sessionStorage.removeItem(key)
  const balance = (i) =>
    Math.max(
      0,
      Math.floor(times[i] / interval) -
        products.reduce((sum, [, price], k) => sum + (owns(i, k) ? price : 0), 0),
    )
  const equipped = products.map((_, k) => {
    const code = Number(localStorage.getItem('xauna.equipped.' + k))
    return rooms[code - 1] && owns(code - 1, k) ? code : 0
  })
  function equip(k, code) {
    if (code !== 0 && !owns(code - 1, k)) return false
    localStorage.setItem('xauna.equipped.' + k, code)
    equipped[k] = code
    return true
  }
  function purchase(i, k) {
    tick()
    if (!rooms[i] || !products[k] || owns(i, k) || balance(i) < products[k][1]) return false
    save()
    localStorage.setItem(itemKey(i, k), '1')
    last = -1
    tick()
    return true
  }
  let room = -1,
    previous = performance.now(),
    visible = !document.hidden
  const button = document.createElement('button')
  button.id = 'restClock'
  button.title = '쉬어간 시간'
  button.innerHTML = `<svg class="glass" viewBox="0 0 36 46" width="29" height="38" aria-hidden="true">
 <defs><clipPath id="sandBulbs"><path d="M6 6H30C30 18 19 19 19 23C19 27 30 28 30 40H6C6 28 17 27 17 23C17 19 6 18 6 6"/></clipPath>
 <linearGradient id="dust" x2="1" y2=".5"><stop stop-color="#fff2a9"/><stop offset="1" stop-color="#ff993f"/></linearGradient></defs>
 <g clip-path="url(#sandBulbs)">
 <rect width="36" height="46" fill="#ffdfaa33"/>
 <rect class="upper" width="36" height="17" fill="url(#dust)"/>
 <path class="fall" d="M18 21V40" stroke="#ffe19b" stroke-width="1.6" stroke-dasharray="2 2"/>
 <path class="lower" d="M0 4Q12 3 18 0Q24 3 36 4V26H0Z" fill="url(#dust)"/>
 </g>
 <path d="M6 6C6 18 17 19 17 23C17 27 6 28 6 40M30 6C30 18 19 19 19 23C19 27 30 28 30 40" fill="none" stroke="#ffebbf" stroke-width="1.9"/>
 <path d="M5 4H31M5 42H31" stroke="#f7be72" stroke-width="4" stroke-linecap="round"/>
 </svg><span><small>쉬어간 시간</small><time></time></span><span class="stamps">${steam}<b></b></span>`
  const top = button.querySelector('.upper'),
    bottom = button.querySelector('.lower'),
    time = button.querySelector('time'),
    count = button.querySelector('b')
  const save = () => {
    if (!rooms[room]) return
    times[room] = Math.max(times[room], Number(localStorage.getItem(timeKey(room))) || 0)
    localStorage.setItem(timeKey(room), times[room])
  }
  window.addEventListener('storage', (event) => {
    const i = times.findIndex((_, i) => event.key === timeKey(i))
    if (i >= 0) times[i] = Math.max(times[i], Number(event.newValue) || 0)
    last = -1
  })
  let last = -1
  function tick() {
    const now = performance.now()
    if (visible && rooms[room]) {
      const before = Math.floor(times[room] / interval)
      times[room] += now - previous
      const elapsed = times[room]
      const stamps = Math.floor(elapsed / interval)
      if (stamps > before) {
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
          button
            .querySelector('.glass')
            .animate([{ transform: 'rotate(-180deg)' }, { transform: 'rotate(0deg)' }], {
              duration: 800,
              easing: 'ease-in-out',
            })
        notify('온기 하나가 쌓였어요. 편한 만큼 쉬어가요.')
      }
      if (last !== Math.floor(elapsed / 1000)) {
        last = Math.floor(elapsed / 1000)
        document.body.style.setProperty(
          '--warmth',
          String(0.45 + 0.55 * Math.min(1, elapsed / 90000)),
        )
        const f = (elapsed % interval) / interval
        const depth = 15 * Math.sqrt(1 - f)
        top.setAttribute('y', 23 - depth)
        top.setAttribute('height', depth)
        bottom.setAttribute('transform', 'translate(0 ' + (39 - 15 * Math.sqrt(f)) + ')')
        time.textContent = clock(elapsed)
        const available = balance(room)
        count.textContent = available
        button.setAttribute(
          'aria-label',
          '쉬어간 시간 ' + clock(elapsed) + ', 온기 ' + available + '개. 기록 보기',
        )
        if (last % 10 === 0) save()
      }
    }
    previous = now
  }
  function summary() {
    const row = (i) => {
      const [name, hz] = rooms[i]
      const marks = balance(i)
      return `<div class="row"><span>${name} 싸우나<small>${hz} Hz</small></span><time>${clock(times[i])}</time><span class="stamps">${steam}${marks}</span></div>`
    }
    const records = times.map((ms, i) => (ms >= 1000 && i !== room ? row(i) : '')).join('')
    const active = rooms[room] ? row(room) : ''
    if (!records && !active) return '<p>싸우나에서 쉬면 방마다 모래시계가 흐르기 시작해요.</p>'
    return `<div class="restSummary${active ? ' currentRoom' : ''}">${active}${records}</div><p>한 방에서 5분 쉴 때마다 그 방에 온기 하나가 쌓여요. 온기 상점에서 그 방의 장식을 살 수 있어요. 시간과 보유품은 이 브라우저에 저장돼요.</p>`
  }
  button.onclick = () => {
    show(
      '방마다 쉬어간 시간',
      summary() + '<button class="primary" id="openShop">온기 상점</button>',
    )
    document.getElementById('openShop').onclick = () => openShop(room)
  }
  document.addEventListener('visibilitychange', () => {
    tick()
    visible = !document.hidden
    save()
  })
  window.addEventListener('pagehide', () => {
    tick()
    save()
  })
  return {
    tick,
    summary,
    balance,
    owns,
    purchase,
    equipped,
    equip,
    enter(id) {
      tick()
      room = id
      last = -1
      save()
      document.body.classList.toggle('warming', !!rooms[id])
    },
    button,
  }
}
