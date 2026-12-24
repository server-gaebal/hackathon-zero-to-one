// The server grants a seat before we change scenes. No chat text is sent to the directory.
export function bathRooms({ show, panel, send, enter }) {
  let pending = false
  function request(op, values = {}) {
    const notice = panel.querySelector('#bathStatus')
    if (!send({ type: 'bath', op, ...values })) {
      if (notice) notice.textContent = '서버에 연결한 뒤 새로고침해 주세요.'
      return
    }
    if (op === 'create' || op === 'join') {
      pending = true
      panel.querySelectorAll('.bathRooms button').forEach((b) => (b.disabled = true))
      notice.textContent = '자리를 확인하고 있어요.'
    }
  }
  function open() {
    show(
      '옥상 족욕탕',
      `<section class="bathRooms">
    <p>주제별로 최대 8명이 함께하는 공개 고민방이에요. 대화는 이 방에만 보이고 마지막 사람이 나가면 방이 닫혀요.</p>
    <form><select aria-label="고민 주제">${['연애', '인간관계', '일과 진로', '가족', '마음 건강', '자유 고민'].map((t) => '<option>' + t + '</option>').join('')}</select><button>고민방 만들기</button></form>
    <div class="bathHead">열린 고민방<button type="button">새로고침</button></div>
    <div id="bathStatus" role="status">방을 찾고 있어요.</div>
    <div id="bathList"></div>
    <small>실명과 연락처는 적지 마세요. 입장하면 함께 쉬기로 전환돼요.</small>
    </section>`,
    )
    panel.querySelector('.bathRooms form').onsubmit = (e) => {
      e.preventDefault()
      if (!pending) request('create', { topic: e.target.querySelector('select').value })
    }
    panel.querySelector('.bathHead button').onclick = () => request('list')
    panel.addEventListener(
      'close',
      () => {
        pending = false
      },
      { once: true },
    )
    request('list')
  }
  function receive(packet) {
    const notice = panel.querySelector('#bathStatus')
    if (packet.joined) {
      if (!pending || !panel.open || !notice) {
        send({ type: 'bath', op: 'leave' })
        return
      }
      pending = false
      enter(packet.joined, packet.seat)
      return
    }
    if (!panel.open || !notice) return
    if (packet.error) {
      pending = false
      panel
        .querySelectorAll('.bathRooms button:not([data-full])')
        .forEach((b) => (b.disabled = false))
      notice.textContent = packet.error
      return
    }
    if (pending) return
    notice.textContent = packet.rooms.length
      ? ''
      : '아직 열린 방이 없어요. 첫 고민방을 만들어 보세요.'
    const list = panel.querySelector('#bathList')
    list.replaceChildren()
    for (const room of packet.rooms) {
      const b = document.createElement('button')
      b.textContent = room.topic + ' · ' + room.number + '호'
      const state = document.createElement('span')
      state.textContent = room.count + ' / 8명　' + (room.count === 8 ? '만석' : '입장')
      b.append(state)
      if (room.count === 8) {
        b.disabled = true
        b.dataset.full = ''
      }
      b.onclick = () => request('join', { id: room.id })
      list.append(b)
    }
  }
  return { open, receive }
}
