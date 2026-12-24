import { rooms } from './catalog.js'

const keyName = 'xauna.visit.key'
const noteName = 'xauna.visit.note'
const asset = '/sauna/desk/'

export function wrist(number) {
  return `<span class="wrist"><img alt="" src="${asset}band.svg"><img alt="" src="${asset}face.svg"><b>${number}</b></span>`
}

function ticket(label, content) {
  return `<section class="keyTicket"><header><span role="img" aria-label="X-AUNA"></span>${label}</header>${content}</section>`
}

// A number identifies the visit visually. It is never a credential or a lookup key.
export async function checkIn(renderer) {
  const current = sessionStorage.getItem(keyName)
  if (/^[0-9]{3}$/.test(current)) return current
  const { counter } = await import('./counter.js')
  const number = String(1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 999)).padStart(3, '0')
  const stage = counter(renderer, number)
  const desk = document.createElement('main')
  desk.id = 'reception'
  const hud = document.querySelector('#hud')
  hud.hidden = true
  document.body.append(desk)
  document.getElementById('load').hidden = true
  const room = rooms.find(([, hz]) => '#' + hz === location.hash)
  const place = room ? room[0] + ' 싸우나' : '로비'
  desk.innerHTML = `<section class="welcome" aria-labelledby="greeting">
    <div class="greeting">
      <div class="deskMark"><svg aria-hidden="true" viewBox="0 0 36 24"><path d="M3 14c0 11 30 11 30 0M8 14c0 6 20 6 20 0M12 11c2-3-4-4-1-8m7 8c3-3-4-5-1-10m7 10c2-3-4-4-1-8"/></svg> X-AUNA <span>CHECK IN</span></div>
      <h1 id="greeting">${room ? place + '로 오셨어요?' : '어서 오세요.'}</h1>
      <p>손목키를 챙겨 편히 쉬다 가세요.</p>
    </div>
    <div class="claimNumber"><span>사물함</span><strong>${number}</strong></div>
    <div class="collect"><button class="keyAction" id="takeKey">손목키 받기<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12h19m-7-7 7 7-7 7"/></svg></button><small>로그인 없이 입장할 수 있어요</small></div>
  </section>`
  return new Promise((resolve) => {
    const take = desk.querySelector('#takeKey')
    take.onclick = () => {
      stage.issue()
      desk.className = 'issued'
      function receipt() {
        desk.innerHTML = ticket(
          '손목키 수령',
          `
        <h1>${Number(number)}번 키, 여기 있어요.</h1>
        ${wrist(number)}
        <p>손목키를 누르면 나만 볼 수 있는<br>메모를 남길 수 있어요.</p>
        <button class="keyAction" id="enterHall">쉬러 가기</button>
        <button class="keyLink" id="firstNote">내 메모 쓰기</button>`,
        )
        const enter = () => {
          sessionStorage.setItem(keyName, number)
          stage.close()
          desk.remove()
          hud.hidden = false
          resolve(number)
        }
        desk.querySelector('#enterHall').onclick = enter
        desk.querySelector('#enterHall').focus({ preventScroll: true })
        desk.querySelector('#firstNote').onclick = () =>
          noteEditor(desk, number, enter, '저장하고 입장하기', receipt)
      }
      receipt()
    }
  })
}

function noteEditor(container, number, done, submitLabel, cancel = done) {
  container.innerHTML = ticket(
    number + '번 손목키',
    `
    <h2>내 메모</h2>
    <p>이 탭에서만 볼 수 있어요. 키를 반납하거나 탭을 닫으면 메모가 사라져요.</p>
    <form><textarea maxlength="280" aria-label="나만의 메모" placeholder="잠시 내려놓고 싶은 마음이 있나요?"></textarea>
    <button class="keyAction">${submitLabel}</button>
    <button type="button" class="keyLink">저장하지 않고 돌아가기</button></form>`,
  )
  const field = container.querySelector('textarea')
  field.value = sessionStorage.getItem(noteName) || ''
  container.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    if (field.value.trim()) sessionStorage.setItem(noteName, field.value.trim())
    else sessionStorage.removeItem(noteName)
    done()
  }
  container.querySelector('.keyLink').onclick = cancel
  field.focus({ preventScroll: true })
}

async function daily(payload) {
  const key = localStorage.getItem('xauna.boardKey') || crypto.randomUUID()
  localStorage.setItem('xauna.boardKey', key)
  const response = await fetch('/api/stories', {
    method: payload ? 'POST' : 'GET',
    headers: { 'x-story-key': key, 'x-sauna-room': 'daily', 'Content-Type': 'application/json' },
    body: payload && JSON.stringify(payload),
  })
  const data = await response.json()
  if (!response.ok) throw Error(data.error || '잠시 후 다시 시도해 주세요.')
  return data.stories
}
function dailyList(target, back) {
  target.innerHTML = ticket(
    '하루 한 줄',
    '<h2>다녀간 사람들이 남긴 말</h2><p>손목키를 반납할 때 한 줄을 남길 수 있어요.</p><div id="dailyList"></div><p role="status"></p><button class="keyLink">손목키로 돌아가기</button>',
  )
  target.querySelector('.keyLink').onclick = back
  const list = target.querySelector('#dailyList'),
    status = target.querySelector('[role=status]')
  async function load(payload) {
    status.textContent = '불러오는 중이에요.'
    list.inert = true
    try {
      const rows = await daily(payload)
      list.replaceChildren()
      status.textContent =
        payload?.action === 'report'
          ? '신고를 접수했어요.'
          : rows.length
            ? ''
            : '아직 남겨진 한 줄이 없어요.'
      for (const row of rows) {
        const item = document.createElement('article'),
          button = document.createElement('button'),
          body = document.createElement('div')
        item.textContent = row.author + '번 키' + (row.mine ? ' · 나' : '')
        button.textContent = row.mine ? '삭제' : '신고'
        button.onclick = () => {
          if (
            confirm(row.mine ? '이 한 줄을 삭제할까요?' : '이 한 줄을 운영팀에 신고하고 숨길까요?')
          )
            load({ action: row.mine ? 'remove' : 'report', id: row.id })
        }
        body.textContent = row.body
        item.append(button, body)
        list.append(item)
      }
    } catch {
      status.textContent = '불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    } finally {
      list.inert = false
    }
  }
  load()
}
export function visitPanel(panel, number, show, returning = false) {
  show('손목키', '<div id="visitPanel"></div>')
  const target = panel.querySelector('#visitPanel')
  function display(checkout) {
    target.innerHTML = ticket(
      checkout ? '퇴장 카운터' : '손목키 · 내 메모',
      `
      <h2>${checkout ? '오늘은 조금 가벼워졌나요?' : Number(number) + '번 사물함'}</h2>
      ${wrist(number)}
      <p>${checkout ? '반납하면 이 키와 메모는 사라져요. 모아 둔 온기와 구매한 장식은 그대로 남아요.' : '지금 자리를 떠나지 않고 나만의 메모를 남기거나 다시 읽을 수 있어요.'}</p>
      ${checkout ? '<label for="dailyLine">하루 한 줄 · 선택</label><input id="dailyLine" maxlength="80" placeholder="오늘도 여기까지 오느라 수고했어요."><small>적으면 키 번호와 함께 24시간 공개돼요. 실명과 연락처는 빼 주세요.</small><div role="status"></div>' : '<button id="dailyEntry">다녀간 사람들의 하루 한 줄</button>'}
      <button class="keyAction">${checkout ? '키 반납하고 나가기' : '내 메모 열기'}</button>
      ${checkout ? '' : '<button id="exchangeEntry">익명 한 줄 고민 · 답변</button>'}
      <button class="keyLink">${checkout ? '더 쉬기' : '손목키 반납하기'}</button>`,
    )
    if (!checkout)
      target.querySelector('#dailyEntry').onclick = () => dailyList(target, () => display(false))
    if (!checkout)
      target.querySelector('#exchangeEntry').onclick = () => {
        show('한 줄 고민', '<div id="boardRoot">한 줄 고민을 불러오는 중…</div>')
        window.dispatchEvent(new CustomEvent('xauna-board', { detail: { exchange: true } }))
      }
    target.querySelector('.keyAction').onclick = async () => {
      if (checkout) {
        const input = target.querySelector('#dailyLine')
        if (input.value.trim()) {
          const status = target.querySelector('[role=status]')
          target.inert = true
          status.textContent = '한 줄을 남기고 있어요.'
          try {
            await daily({
              action: 'write',
              category: '하루 한 줄',
              body: input.value.trim(),
              keyNumber: number,
            })
          } catch (error) {
            target.inert = false
            status.textContent =
              (error.message || '저장하지 못했어요.') + ' 문구를 지우면 바로 나갈 수 있어요.'
            return
          }
        }
        sessionStorage.removeItem(noteName)
        sessionStorage.removeItem(keyName)
        // Reload even on a room hash; changing only the fragment would keep the visit alive.
        history.replaceState(null, '', '/')
        location.reload()
      } else noteEditor(target, number, () => panel.close(), '저장하고 돌아가기')
    }
    target.querySelector('.keyLink').onclick = () => (checkout ? panel.close() : display(true))
  }
  display(returning)
}
