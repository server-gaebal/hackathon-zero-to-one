import { track } from './analytics.js'
import { warmthHours } from './warmth.js'
import { rooms } from './catalog.js'
import { products, designs } from './accessories.js'

export function shop({ body, viewer, rest, me, room, kind }) {
  const find = (s) => body.querySelector(s)
  let index = rooms[room] ? room : rest.equipped[kind] - 1
  if (!rooms[index]) index = 0
  body.innerHTML = `<div class="boutique">
    <div class="types">${products.map(([label, price], k) => `<button data-type="${k}">${label}<small>온기 ${price}개</small></button>`).join('')}</div>
    <div class="designs">${designs.map(([label], i) => `<button data-item="${i}"><img alt=""><span>${label}</span><small></small></button>`).join('')}</div>
    <div class="stock"><span></span><strong></strong></div>
    <progress max="1" aria-label="다음 온기까지 적립률"></progress>
    <div class="offer" role="status"></div>
  </div><button id="trade" class="primary"></button>`
  const trade = find('#trade')
  const meter = find('progress')
  const hint = find('.offer')
  function refresh() {
    const available = rest.balance(index),
      cost = products[kind][1]
    const owned = rest.owns(index, kind),
      equipped = rest.equipped[kind] === index + 1
    const name = rooms[index][0] + ' 싸우나'
    find('.stock span').textContent = name + ' · ' + rooms[index][1] + ' Hz'
    find('.stock strong').textContent = '보유 온기 ' + available + '개'
    meter.value = rest.progress(index)
    hint.textContent = owned
      ? equipped
        ? '착용 중이에요. 빼도 보관돼요.'
        : '보유한 장식이에요. 언제든 다시 착용할 수 있어요.'
      : available >= cost
        ? name + ' 온기로 구매하면 바로 착용해요.'
        : '이 방에서 누적 ' + warmthHours + '시간마다 온기 1개를 받아요.'
    trade.disabled = !owned && available < cost
    trade.textContent = equipped
      ? '빼기'
      : owned
        ? '착용하기'
        : trade.disabled
          ? '온기 ' + (cost - available) + '개 부족'
          : '온기 ' + cost + '개로 구매'
    body.querySelectorAll('[data-item]').forEach((b, i) => {
      b.setAttribute('aria-pressed', i === index)
      b.querySelector('small').textContent =
        rest.equipped[kind] === i + 1 ? '착용 중' : rest.owns(i, kind) ? '보유' : rooms[i][0]
    })
    body
      .querySelectorAll('[data-type]')
      .forEach((b, k) => b.setAttribute('aria-pressed', k === kind))
  }
  function preview() {
    const next = [...rest.equipped]
    next[kind] = index + 1
    viewer.model.accessorize(...next)
    viewer.face(kind === 1)
    refresh()
  }
  function selectKind(k) {
    kind = k
    body
      .querySelectorAll('[data-item] img')
      .forEach((img, i) => (img.src = viewer.images[2 + k][i]))
    preview()
  }
  body.querySelectorAll('[data-type]').forEach((b, k) => (b.onclick = () => selectKind(k)))
  body.querySelectorAll('[data-item]').forEach(
    (b, i) =>
      (b.onclick = () => {
        index = i
        preview()
      }),
  )
  const balances = () => rooms.map((_, i) => rest.balance(i)).join(',')
  let state = balances(),
    check = 0
  trade.onclick = () => {
    const owned = rest.owns(index, kind)
    if (!owned && !rest.purchase(index, kind)) {
      refresh()
      return
    }
    rest.equip(kind, rest.equipped[kind] === index + 1 ? 0 : index + 1)
    if (!owned) track('shop_purchase')
    me.accessorize(...rest.equipped)
    viewer.model.accessorize(...rest.equipped)
    refresh()
    state = balances()
    if (!owned)
      hint.textContent = designs[index][0] + ' ' + products[kind][0] + '을 구매하고 착용했어요.'
  }
  selectKind(kind)
  return () => {
    if (performance.now() < check) return
    check = performance.now() + 500
    meter.value = rest.progress(index)
    const next = balances()
    if (state !== next) {
      state = next
      refresh()
    }
  }
}
