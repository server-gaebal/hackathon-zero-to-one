const topics = [
  ['연애', 'heart'],
  ['인간관계', 'users-round'],
  ['일과 진로', 'briefcase-business'],
  ['가족', 'house'],
  ['마음 건강', 'sprout'],
  ['자유 고민', 'message-circle'],
]

// The server grants a seat before we change scenes. No chat text is sent to the directory.
export function bathRooms({ show, panel, send, enter, icon, resume }) {
  let pending = false
  const find = (selector) => panel.querySelector(selector)
  function busy(value) {
    find('.bathRooms fieldset').disabled = pending
    find('.bathRooms').setAttribute('aria-busy', value)
    panel
      .querySelectorAll('.bathRooms button:not([data-full])')
      .forEach((b) => (b.disabled = value))
  }
  function request(op, values = {}) {
    if (pending || find('.bathHead button').disabled) return
    const notice = find('#bathStatus')
    if (!send({ type: 'bath', op, ...values })) {
      notice.textContent = '서버에 연결한 뒤 새로고침해 주세요.'
      return
    }
    pending = op !== 'list'
    busy(true)
    if (!pending) {
      notice.textContent = '빈자리를 확인하고 있어요.'
    } else {
      notice.textContent = '자리를 준비하고 있어요.'
    }
  }
  function open() {
    pending = false
    show(
      '옥상 족욕탕',
      `<section class="bathRooms">
      <header>
        <span>${icon('waves')} 공개 고민방　·　최대 8명</span>
        <h2>옥상 족욕탕</h2>
      </header>
      <form hidden>
        <button type="button" id="bathBack">← 열린 고민방</button>
        <fieldset>
          <legend>어떤 이야기를 나눌까요?</legend>
          <div class="topics">${topics.map(([t, s], i) => `<label><input type="radio" name="topic" value="${t}" ${i === 0 ? 'checked' : ''}>${icon(s)}${t}</label>`).join('')}</div>
          <label class="bathTitle" for="bathTitle">방 제목 <span>모두에게 공개돼요</span><small>0 / 32</small></label>
          <input id="bathTitle" type="text" placeholder="예) 이직을 고민 중인데, 언제가 좋을까요?" required maxlength="32" autocomplete="off">
        </fieldset>
        <button type="submit">${icon('plus')}고민방 만들기</button>
      </form>
      <section class="directory"><div class="bathHead"><h3>열린 고민방</h3><button type="button">${icon('refresh-cw')}새로고침</button></div>
      <div id="bathList"></div>
      <button id="newBath">${icon('plus')}고민방 만들기</button></section>
      <div id="bathStatus" role="status"></div>
      <footer>${icon('info')}<span>대화는 방 안에서만 보여요. 마지막 사람이 나가면 방이 닫혀요. <br>입장하면 함께 쉬기로 전환돼요. 실명과 연락처는 적지 마세요.</span></footer>
    </section>`,
    )
    const title = find('#bathTitle')
    const page = (creating) => {
      find('.bathRooms form').hidden = !creating
      find('.directory').hidden = creating
      find('#bathStatus').textContent = ''
      panel.scrollTop = 0
      if (creating) find('.topics input:checked').focus()
      else request('list')
    }
    find('#newBath').onclick = () => page(true)
    find('#bathBack').onclick = () => page(false)
    title.oninput = () => {
      title.setCustomValidity('')
      find('.bathTitle small').textContent = title.value.length + ' / 32'
    }
    find('.bathRooms form').onsubmit = (e) => {
      e.preventDefault()
      const value = title.value.trim()
      if (!value) {
        title.setCustomValidity('방 제목을 적어 주세요.')
        title.reportValidity()
        return
      }
      request('create', { topic: find('.topics input:checked').value, title: value })
    }
    find('.bathHead button').onclick = () => request('list')
    panel.addEventListener(
      'close',
      () => {
        pending = false
      },
      { once: true },
    )
    request('list')
  }
  function members() {
    show(
      '고민방 참여자',
      `<section class="bathRooms"><header><span>${icon('users-round')} 옥상 족욕탕</span><h2>참여자</h2></header>
    <div class="bathHead"><h3>함께 있는 사람</h3><button>${icon('refresh-cw')}새로고침</button></div>
    <div id="roster"></div><div id="memberStatus" role="status"></div>
    <footer>방장이 나가면 가장 먼저 들어온 분이 방장이 돼요.</footer></section>`,
    )
    panel.addEventListener('close', resume, { once: true })
    find('.bathHead button').onclick = () => manage('members')
    manage('members')
  }
  function manage(op, peer) {
    const status = find('#memberStatus')
    if (!send({ type: 'bath', op, peer })) {
      status.textContent = '연결을 확인해 주세요.'
      return
    }
    panel.querySelectorAll('.bathRooms button').forEach((b) => (b.disabled = true))
    status.textContent = op === 'kick' ? '내보내는 중이에요.' : '참여자를 확인하고 있어요.'
  }
  function renderMembers(packet) {
    panel.querySelectorAll('.bathRooms button').forEach((b) => (b.disabled = false))
    find('#memberStatus').textContent =
      packet.error || (packet.removed ? '참여자를 내보냈어요.' : '')
    if (!packet.roster) return
    const list = find('#roster')
    list.replaceChildren()
    find('.bathHead h3').textContent = '함께 있는 사람 · ' + packet.roster.length + ' / 8'
    const host = packet.roster.some((p) => p.mine && p.host)
    for (const p of packet.roster) {
      const row = document.createElement('div')
      row.textContent = p.alias + (p.mine ? ' (나)' : '')
      if (p.host) {
        const tag = document.createElement('b')
        tag.textContent = '방장'
        row.append(tag)
      } else if (host && p.peer) {
        const remove = document.createElement('button')
        remove.textContent = '내보내기'
        remove.onclick = () => {
          if (confirm(p.alias + ' 님을 고민방에서 내보낼까요?')) manage('kick', p.peer)
        }
        row.append(remove)
      }
      list.append(row)
    }
  }
  function receive(packet) {
    if (panel.open && find('#roster') && !packet.joined) return renderMembers(packet)
    if (packet.roster) return
    const notice = find('#bathStatus')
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
      busy(false)
      notice.textContent = packet.error
      return
    }
    if (pending) return
    busy(false)
    const list = find('#bathList')
    list.replaceChildren()
    notice.textContent = ''
    if (!packet.rooms.length) {
      const empty = document.createElement('p')
      empty.textContent = '아직 열린 방이 없어요. 첫 이야기를 시작해 보세요.'
      list.append(empty)
    }
    for (const room of packet.rooms) {
      const b = document.createElement('button')
      const symbol = topics.find(([name]) => name === room.topic)?.[1] || 'message-circle'
      b.innerHTML = `${icon(symbol)}<span class="bathSummary"><strong></strong><small></small></span><span class="seats" aria-hidden="true"></span><span class="capacity"></span><span class="joinLabel"></span>`
      b.querySelector('strong').textContent = room.title || room.topic
      b.querySelector('small').textContent =
        (room.title ? room.topic + ' · ' : '') + room.number + '호'
      for (let i = 0; i < 8; i++) {
        const seat = document.createElement('b')
        if (i < room.count) seat.className = 'occupied'
        b.querySelector('.seats').append(seat)
      }
      b.querySelector('.capacity').textContent = room.count + ' / 8명'
      b.querySelector('.joinLabel').textContent = room.count >= 8 ? '만석' : '입장'
      if (room.count >= 8) {
        b.disabled = true
        b.dataset.full = ''
      }
      b.onclick = () => request('join', { id: room.id })
      list.append(b)
    }
  }
  return { open, receive, members }
}
