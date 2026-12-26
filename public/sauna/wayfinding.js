import { rooms, doors, coolRooms, doorRows, doorSubtitle } from './catalog.js'
import { stops } from './lobby.js'

// Use the same left and right banks as the doors in the 3D hall.
const banks = doorRows.flat()
const shades = [
  '#a55041',
  '#ae566d',
  '#705b8a',
  '#3e747c',
  '#587441',
  '#936527',
  '#515e8a',
  '#b35e31',
]
const shared = [
  [-1, '로비', 'door-open'],
  [9, '익명 엽서', 'mail'],
  [8, '휴게실', 'cup-soda'],
]
const names = Object.fromEntries(shared.map(([id, title]) => [id, title]))
const hallIcons = {
  평상: 'armchair',
  로비: 'compass',
  카운터: 'message-circle',
  사물함: 'shirt',
  입구: 'door-open',
  식혜: 'cup-soda',
  계란까기: 'egg',
  '익명 엽서': 'mail',
  휴게실: 'moon',
}
const hall = stops.map(({ title, x, z, left, top, room }) => ({
  title,
  x,
  z,
  left,
  top,
  room,
  icon: hallIcons[title],
}))

// Coordinates are walkable points. Labels can be offset from their targets to keep touch areas separate.
function spot(title, icon, x, z, left, top, key = '') {
  return { title, icon, x, z, left, top, key }
}
const seats = (x, z, top) =>
  [-1, 1].map((s) => spot('벤치', 'armchair', s * x, z, 50 + s * 33, top))
const exit = (z) => spot('로비', 'door-open', 0, z, 50, 90)
const stove = (x, z, top) => spot('화로', 'flame', x, z, 50, top, 'bloom')
names[10] = '옥상 족욕탕'
const cooling = (view, activity) => [
  spot(activity, 'heart', 0, 0.15, 50, 50),
  spot('안쪽 벤치', 'armchair', 0, -3.52, 50, 16),
  ...seats(3.52, 0, 50),
  spot(view + ' 1', 'armchair', -2.54, 3.38, 17, 79),
  spot(view + ' 2', 'armchair', 2.54, 3.38, 83, 79),
  exit(3.92),
]
const roomsInside = {
  11: cooling('숲 전망', '물레방아'),
  12: cooling('설경', '펭귄'),
  10: [spot('내 자리', 'waves', 0, 0, 50, 50), exit(5.3)],
  0: [
    spot('풍경', 'bell', -3.06, -6.06, 17, 14),
    spot('바다 벤치', 'sunset', 0, -5.7, 50, 15),
    spot('테라스', 'waves', -3.3, -4.14, 17, 32),
    ...seats(3.95, 1.32, 66),
    stove(-1.32, 1.5, 55),
    exit(4.15),
  ],
  1: [
    spot('족욕탕', 'waves', 0, -9.21, 50, 19, 'soak'),
    ...seats(5.36, 0, 61),
    stove(-1.86, 0.95, 57),
    exit(5.86),
  ],
  8: [
    spot('야경 보기', 'moon', 0, -3.4, 50, 17),
    spot('익명 엽서', 'mail', 2.4, -1.38, 81, 35),
    spot('식혜', 'cup-soda', 0, 0.96, 50, 50),
    ...seats(3.51, 2.58, 72),
    exit(3.93),
  ],
  9: [
    ...[-1, 1].map((s) => spot('바다 벤치', 'sunset', s * 2.85, -2.26, 50 + s * 25, 18)),
    spot('엽서함', 'inbox', -3.54, 0.1, 17, 48),
    spot('엽서 읽기', 'mail-open', 0, 1.29, 50, 56),
    spot('엽서 쓰기', 'pen-line', 3.55, -0.65, 83, 40),
    spot('우체통', 'mail', 2.83, 2.22, 80, 72),
    exit(5.28),
  ],
}
const standard = [
  spot('안쪽 벤치', 'armchair', 0, -3.58, 50, 16),
  ...seats(3.52, 0, 50),
  stove(-1.24, 1, 46),
  exit(3.92),
]

function marker(id, pos, points) {
  const bounds = {
    '-1': [10.1, 0.45, 27.05],
    0: [6, -8, 5],
    1: [6.8, -13.2, 6.8],
    9: [6, -4.3, 5.7],
    10: [6.2, -6.2, 6.2],
  }
  const [half, north, south] = bounds[id] ?? [5, -5, 5]
  const clamp = (n) => Math.max(3, Math.min(97, n))
  let left = clamp(50 + (50 * pos.x) / half)
  let top = clamp(((pos.z - north) * 100) / (south - north))
  // Move the dot to the edge of a nearby label so it never obscures text.
  for (const point of points) {
    const dx = left - point.left,
      dy = top - point.top
    if (Math.abs(dx) >= 14 || Math.abs(dy) >= 5.5) continue
    if (Math.abs(dx) > Math.abs(dy) * 2 && point.left !== 50) left = point.left + 14 * Math.sign(dx)
    else top = point.top + (dy > 0 ? 5.5 : -5.5)
    break
  }
  return 'left:' + clamp(left) + '%;top:' + clamp(top) + '%'
}

function roomLabel(i, icon) {
  const [name, , color, symbol] = doors[i]
  return `<span class="seal" style="--shade:${shades[i] || color}">${icon(symbol)}</span><span>${name}<small>${doorSubtitle(i)}</small></span>`
}
function directory(current, solo, icon) {
  const active = (i) => (i === current ? 'aria-current="location"' : '')
  return `<section class="roomIndex" aria-label="싸우나">${banks.map((i) => `<button data-go="${i}" ${active(i)}>${roomLabel(i, icon)}${icon('chevron-right')}</button>`).join('')}</section>
  <section class="commonIndex" aria-label="공용 공간">${shared.map(([i, title, symbol]) => `<button data-go="${i}" ${active(i)}>${icon(symbol)}${title}</button>`).join('')}</section>
  <button id="roofEntry">${icon('waves')}옥상 족욕탕<span>${current === 10 ? '고민방 채팅 열기' : '고민방 만들기 · 입장'}</span>${icon('chevron-right')}</button>
  <button id="mode" role="switch" aria-checked="${solo}">${icon(solo ? 'user-round' : 'users-round')}<span>혼자 쉬기<small>${solo ? '다른 손님과 전체 채팅이 보이지 않아요.' : '지금은 다른 손님과 함께 쉬고 있어요.'}</small></span><em></em></button>`
}

function floor(id, points, pos, icon) {
  const lobby = id === -1
  const hasSeats = id !== 9 && !lobby
  return `<section class="blueprint ${lobby ? 'street' : 'floor'}" data-place="${id}" aria-label="걸어갈 곳">
    <div class="deck" aria-hidden="true" style="--shade:${shades[id] || '#879b9c'}"></div>
    ${hasSeats ? '<div class="timber" aria-hidden="true"></div>' : ''}
    <div class="inlay" aria-hidden="true"></div>
    ${points
      .map(({ title, left, top, room, icon: symbol, key }, i) => {
        const gate = room != null
        const side =
          title === '벤치' || (title === '바다 벤치' && id === 9)
            ? left < 50
              ? '왼쪽 '
              : '오른쪽 '
            : ''
        return `<button data-stop="${i}" ${key && id === 1 ? 'id="' + key + '"' : ''} class="${gate ? 'gate' : 'amenity'}" aria-label="${side + title}" style="left:${left}%;top:${top}%">
      ${gate ? roomLabel(room, icon) : icon(symbol) + title}</button>`
      })
      .join('')}
    <b class="locator" style="${marker(id, pos, points)}" aria-label="현재 위치"></b>
  </section>
  <footer><span><b class="locator"></b>내 위치</span>${lobby ? '방을 고르면 문 앞까지 걸어가요.' : '직접 움직이면 안내가 멈춰요.'}</footer>`
}

export function wayfinding({
  roof,
  panel,
  show,
  icon,
  id,
  pos,
  solo,
  walking,
  go,
  walk,
  changeMode,
}) {
  const room = rooms[id]
  const place = room ? room[0] + ' 싸우나' : (coolRooms[id]?.[0] ?? names[id])
  function render(local, hallFromPostcards = false) {
    const area = hallFromPostcards ? -1 : id
    const points = area === -1 ? hall : (roomsInside[area] ?? standard)
    show(
      local ? '안내도' : '전체 지도',
      `<div class="atlas">
    <header><div>${icon('map-pin')}현재 위치</div><strong>${place}</strong>${room ? '<small>' + room[1] + ' Hz</small>' : ''}</header>
    <nav aria-label="이동 방법">
      <button id="allRooms" aria-pressed="${!local}">${icon('map')}전체 지도</button>
      <button id="localPlan" aria-pressed="${local}">${icon('footprints')}안내도</button>
      <span>${local ? '걸어서 이동' : '바로 이동'}</span>
    </nav>
    ${local ? floor(area, points, pos, icon) : directory(id, solo, icon)}
    ${local && id === 9 ? `<div class="linkedStops"><button id="otherPlan">${icon('compass')}${hallFromPostcards ? '엽서 안내도' : '로비 길 안내'}</button><button data-go="8">${icon('cup-soda')}휴게실로</button></div>` : ''}
    </div>`,
    )
    const find = (s) => panel.querySelector(s)
    const active = find('nav [aria-pressed=true]')
    find('nav [aria-pressed=false]').onclick = () => render(!local)
    const other = find('#otherPlan')
    if (other) other.onclick = () => render(true, !hallFromPostcards)
    active.focus({ preventScroll: true })
    panel.scrollTop = 0
    panel.querySelectorAll('[data-go]').forEach((el) => (el.onclick = () => go(+el.dataset.go)))
    panel
      .querySelectorAll('[data-stop]')
      .forEach((el) => (el.onclick = () => walk(points[+el.dataset.stop], hallFromPostcards)))
    if (!local) {
      find('#roofEntry').onclick = roof
      if (id === 10) find('#mode').remove()
      else find('#mode').onclick = changeMode
    }
  }
  render(walking)
}
