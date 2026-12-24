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
  const stage = counter(renderer)
  const desk = document.createElement('main')
  desk.id = 'reception'
  const hud = document.querySelector('#hud')
  hud.hidden = true
  document.body.append(desk)
  document.getElementById('load').hidden = true
  const room = rooms.find(([, hz]) => '#' + hz === location.hash)
  const place = room ? room[0] + ' 싸우나' : '중앙 대청'
  desk.innerHTML = `<div class="welcome">
    <div><span class="staff">카운터 직원　·　구운 계란</span>
      <h1>${room ? place + '로 오셨어요?' : '어서 오세요.'}</h1>
      <p>오늘은 천천히 쉬다 가세요. 사물함 키부터 드릴게요.</p>
    </div>
    <div class="collect"><button class="keyAction" id="takeKey">손목키 받기</button><small>로그인 없이 이용할 수 있어요.</small></div>
  </div>`
  return new Promise((resolve) => {
    const take = desk.querySelector('#takeKey')
    take.onclick = () => {
      const number = String(1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 999)).padStart(
        3,
        '0',
      )
      stage.issue()
      desk.className = 'issued'
      function receipt() {
        desk.innerHTML = ticket(
          '손목키 수령',
          `
        <h1>${Number(number)}번 키, 여기 있어요.</h1>
        ${wrist(number)}
        <p>옷은 사물함에, 아직 꺼내지 못한 마음은<br>이 키에 잠깐 맡겨도 돼요.</p>
        <button class="keyAction" id="enterHall">그냥 쉬러 가기</button>
        <button class="keyLink" id="firstNote">키로 마음 보관함 열기</button>`,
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
    <h2>마음 보관함</h2>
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

export function visitPanel(panel, number, show, returning = false) {
  show('손목키', '<div id="visitPanel"></div>')
  const target = panel.querySelector('#visitPanel')
  function display(checkout) {
    target.innerHTML = ticket(
      checkout ? '퇴장 카운터' : '손목키 · 마음 보관함',
      `
      <h2>${checkout ? '오늘은 조금 가벼워졌나요?' : Number(number) + '번 사물함'}</h2>
      ${wrist(number)}
      <p>${checkout ? '반납하면 이 키와 메모는 사라져요. 모아 둔 온기와 구매한 장식은 그대로 남아요.' : '지금 자리를 떠나지 않고 나만의 메모를 남기거나 다시 읽을 수 있어요.'}</p>
      <button class="keyAction">${checkout ? '키 반납하고 나가기' : '마음 보관함 열기'}</button>
      <button class="keyLink">${checkout ? '더 쉬기' : '손목키 반납하기'}</button>`,
    )
    target.querySelector('.keyAction').onclick = () => {
      if (checkout) {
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
