import { warmthHours } from './warmth.js'
import { rooms } from './catalog.js'
import { products, designs } from './accessories.js'

export function shop({ panel, viewer, rest, me, room, icon, dress }) {
  const find = (s) => panel.querySelector(s)
  let index = rooms[room] ? room : rest.equipped.find(Boolean) - 1
  if (!rooms[index]) index = 0
  let kind = 0
  panel.insertAdjacentHTML(
    'beforeend',
    `<div class="boutique">
 <div class="types">${products.map(([label, price], k) => `<button data-type="${k}">${label} <small>온기 ${price}</small></button>`).join('')}</div>
 <div class="designs">${designs.map(([label, color], i) => `<button style="--dye:${color}" data-item="${i}" aria-label="${label}">${icon(rooms[i][3])}<span>${label}</span><small></small></button>`).join('')}</div>
 <div class="stock"><span></span><strong></strong></div>
 <div class="offer" aria-live="polite"></div>
 <div class="row"><button id="turn">돌려보기</button><button id="wardrobe">옷장</button><button id="trade" class="primary"></button></div></div>`,
  )
  const trade = find('#trade')
  function refresh() {
    const available = rest.balance(index),
      cost = products[kind][1]
    const owned = rest.owns(index, kind),
      equipped = rest.equipped[kind] === index + 1
    const name = rooms[index][0] + ' 싸우나'
    find('.stock span').textContent = name + ' · ' + rooms[index][1] + ' Hz'
    find('.stock strong').textContent = '보유 온기 ' + available + '개'
    find('.offer').textContent = owned
      ? equipped
        ? '착용 중이에요. 빼도 옷장에 남아요.'
        : '구매한 장식이에요. 언제든 착용할 수 있어요.'
      : available >= cost
        ? name + ' 온기 ' + cost + '개로 구매하고 바로 착용해요.'
        : name + '에서 누적 ' + warmthHours + '시간마다 온기 1개를 모을 수 있어요.'
    trade.disabled = !owned && available < cost
    trade.textContent = equipped
      ? '빼기'
      : owned
        ? '착용하기'
        : trade.disabled
          ? '온기 ' + (cost - available) + '개 부족'
          : '온기 ' + cost + '개로 구매'
    panel.querySelectorAll('[data-item]').forEach((b, i) => {
      b.setAttribute('aria-pressed', i === index)
      b.querySelector('small').textContent =
        rest.equipped[kind] === i + 1
          ? '착용 중'
          : rest.owns(i, kind)
            ? '보유'
            : '잔액 ' + rest.balance(i)
    })
    panel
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
  panel.querySelectorAll('[data-type]').forEach(
    (b, k) =>
      (b.onclick = () => {
        kind = k
        preview()
      }),
  )
  panel.querySelectorAll('[data-item]').forEach(
    (b, i) =>
      (b.onclick = () => {
        index = i
        preview()
      }),
  )
  find('#turn').onclick = () => viewer.turn()
  find('#wardrobe').onclick = () => dress()
  trade.onclick = () => {
    const owned = rest.owns(index, kind)
    if (!owned && !rest.purchase(index, kind)) {
      refresh()
      return
    }
    rest.equip(kind, rest.equipped[kind] === index + 1 ? 0 : index + 1)
    me.accessorize(...rest.equipped)
    viewer.model.accessorize(...rest.equipped)
    refresh()
    state = balances()
    if (!owned)
      find('.offer').textContent =
        designs[index][0] + ' ' + products[kind][0] + ' 구매 완료! 바로 착용했어요.'
  }
  preview()
  // Refresh only when a balance changes. A preview never spends warmth.
  const balances = () => rooms.map((_, i) => rest.balance(i)).join(',')
  let state = balances(),
    check = 0
  return () => {
    if (performance.now() < check) return
    check = performance.now() + 500
    const next = balances()
    if (state !== next) {
      state = next
      refresh()
    }
  }
}
