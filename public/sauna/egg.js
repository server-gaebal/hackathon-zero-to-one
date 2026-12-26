import { track } from './analytics.js'
// Score against the marker actually displayed on the last frame, even on a slow GPU.
export function eggGame(panel, show, sound, eat, choices = []) {
  show(
    '맥반석 계란까기',
    `
 <div class="eggGame">
 <section id="eggPlay">
 <div class="scoreLine"><span>성공 <b id="taps">0 / 3</b></span><span>점수 <b id="score">0</b></span><span>최고 <b id="best"></b></span><span>시간 <b id="eggTime">0.00초</b></span></div>
 <button class="eggScene" aria-label="계란 톡 치기">
 <svg viewBox="0 0 360 214" aria-hidden="true">
 <defs>
 <radialGradient id="roast" cx=".33" cy=".22" r=".78"><stop stop-color="#ffdda0"/><stop offset=".55" stop-color="#df9049"/><stop offset=".9" stop-color="#b3582e"/><stop offset="1" stop-color="#813317"/></radialGradient>
 <radialGradient id="peeled" cx=".33" cy=".22" r=".8"><stop stop-color="#fffdf0"/><stop offset=".72" stop-color="#ffe9bf"/><stop offset="1" stop-color="#dfb985"/></radialGradient>
 <path id="oval" d="M180 22C140 22 113 95 113 123C113 206 247 206 247 123C247 95 220 22 180 22Z"/>
 <pattern id="dots" width="26" height="23" patternUnits="userSpaceOnUse"><circle cx="5" cy="16" r="1.3" fill="#952f13"/><circle cx="17" cy="6" r=".9" fill="#fff6ce"/></pattern>
 </defs>
 <path d="M0 144Q180 135 360 144V214H0" fill="#cb773e"/>
 <path d="M0 164H360M0 190H360" stroke="#984225" opacity=".46" stroke-width="2"/>
 <g transform="translate(30 96) rotate(-12)"><path d="M0 0L6 54Q23 62 40 54L46 0" fill="#ffa943" stroke="#ffe1a6" stroke-width="3"/><path d="M23 28L29 -25" stroke="#de5940" stroke-width="5"/><rect x="-4" y="-3" width="54" height="8" rx="4" fill="#ffebbe"/><path fill="#ffe9b1" d="M3 16H43L41 39H5Z"/><text x="23" y="33" text-anchor="middle" font-size="14" fill="#9b471d">식혜</text></g>
 <ellipse cx="180" cy="182" rx="109" ry="22" fill="#73351c" opacity=".4"/>
 <ellipse cx="180" cy="178" rx="106" ry="21" fill="#d99861"/>
 <ellipse cx="180" cy="173" rx="106" ry="21" fill="#fff0c5"/>
 <ellipse cx="180" cy="175" rx="78" ry="13" fill="#b6643e" opacity=".46"/>
 <g id="snack">
 <use href="#oval" fill="url(#peeled)"/>
 <g id="shell"><use href="#oval" fill="url(#roast)"/><use href="#oval" fill="url(#dots)" opacity=".24"/></g>
 <ellipse cx="151" cy="56" rx="7" ry="15" fill="#fff6d3" opacity=".46" transform="rotate(31 151 56)"/>
 <g fill="#51271c"><ellipse cx="158" cy="110" rx="4.6" ry="7"/><ellipse cx="202" cy="110" rx="4.6" ry="7"/></g>
 <path d="M173 117q7 10 14 0" stroke="#51271c" stroke-width="3" fill="none" stroke-linecap="round"/>
 <g fill="#fa7762" opacity=".7"><ellipse cx="145" cy="122" rx="10" ry="6"/><ellipse cx="215" cy="122" rx="10" ry="6"/></g>
 <g stroke="#73361d" fill="none" stroke-linejoin="round" stroke-width="3.5"><path id="crackA" d="M181 22L171 42L191 52L178 73L203 68L216 84"/><path id="crackB" d="M178 73L161 66L151 87L135 78L119 93M115 140L145 149L152 139L178 155L173 184"/></g>
 </g>
 <g id="flakes" fill="#d47a34" stroke="#fff0ca" stroke-width="2"><path d="M94 167L113 154L127 176L107 181Z M245 172L264 155L272 177Z M276 165L291 151L303 177Z"/></g>
 <path fill="#fff1a9" d="M84 28l4 13 12 4-12 4-4 13-4-13-12-4 12-4ZM277 58l4 16 16 5-16 4-4 16-5-16-16-4 16-5Z"/>
 </svg>
 </button>
 <div id="eggHint" role="status"></div>
 <div class="meter"><div class="targetBand"></div><i></i></div>
 <button class="primary" id="knock">시작하기</button>
 <div id="eggSnacks"><button type="button" class="keyLink" id="eatEgg">바로 까먹기</button></div>
 <p id="eggSaveStatus" class="eggSaveStatus" role="status"></p>
 <button id="eggRetry" class="eggRankLink" hidden>기록 저장 재시도</button>
 <button id="eggRankOpen" class="eggRankLink">🏆 랭킹 게시판</button>
 </section>
 <section id="eggRank" hidden>
 <div class="eggRankHead"><h3>완깐 랭킹 TOP 20</h3><span>내 최고 기록</span></div>
 <p class="eggRankRule">점수 높은 순 · 동점이면 시간이 빠른 순</p>
 <p id="eggRankMine" class="eggMine" role="status"></p>
 <p id="eggRankStatus" class="eggRankStatus" role="status"></p>
 <table class="eggRankTable" aria-label="계란까기 랭킹">
 <thead><tr><th scope="col">순위</th><th scope="col">참가자</th><th scope="col">점수</th><th scope="col">완깐 시간</th></tr></thead>
 <tbody></tbody>
 </table>
 <div class="eggRankActions"><button id="eggRankBack">게임으로</button><button id="eggRankRefresh">새로고침</button></div>
 </section>
 </div>`,
  )
  const q = (s) => panel.querySelector(s),
    scene = q('.eggScene'),
    meter = q('.meter'),
    marker = q('.meter i'),
    hit = q('#knock'),
    board = q('#eggRank'),
    play = q('#eggPlay'),
    rankButton = q('#eggRankOpen'),
    retry = q('#eggRetry'),
    saveStatus = q('#eggSaveStatus'),
    boardStatus = q('#eggRankStatus'),
    mine = q('#eggRankMine'),
    table = q('.eggRankTable tbody')
  let count = 0, score = 0, attempts = 0, position = 0, started = 0,
    roundStart = 0, elapsed = 0, frame = 0, locked = 0, running = false,
    result = null, rankRequest = 0, best = Number(localStorage.getItem('xauna.eggBest')) || 0
  const widths = [0.38, 0.31, 0.25],
    centres = [0.5, 0.67, 0.36]
  const snack = q('#eatEgg')
  for (const [id, label, run] of choices) {
    const button = document.createElement('button')
    button.type = 'button'
    button.id = id
    button.textContent = label
    button.onclick = () => {
      panel.close()
      run()
    }
    snack.parentElement.append(button)
  }
  snack.onclick = () => {
    if (!panel.open) return
    panel.close()
    eat()
  }
  const validId = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
  let player = localStorage.getItem('xauna.eggPlayer')
  if (!player || !validId.test(player)) {
    player = crypto.randomUUID()
    localStorage.setItem('xauna.eggPlayer', player)
  }
  const formatTime = (ms) => (ms / 1000).toFixed(2) + '초'
  const active = () => panel.open && scene.isConnected

  function refreshTime(now) {
    elapsed = Math.max(0, Math.round(now - roundStart))
    q('#eggTime').textContent = formatTime(elapsed)
  }
  function advance() {
    snack.textContent = count === 3 ? '구운계란 먹기' : '바로 까먹기'
    q('#taps').textContent = count + ' / 3'
    q('#score').textContent = score
    q('#best').textContent = best
    q('#crackA').style.display = count > 0 && count < 3 ? '' : 'none'
    q('#crackB').style.display = count === 2 ? '' : 'none'
    q('#flakes').style.display = count === 3 ? '' : 'none'
    q('#shell').style.display = count === 3 ? 'none' : ''
    meter.hidden = count === 3
    if (count < 3) {
      started = performance.now()
      position = 0
      marker.style.left = '0%'
      q('.targetBand').style.cssText =
        'left:' + (centres[count] - widths[count] / 2) * 100 + '%;width:' + widths[count] * 100 + '%'
      if (running) move()
    }
  }
  function move() {
    if (!active() || !running) return
    const now = performance.now()
    const phase = ((now - started) / (1300 - count * 145)) % 2
    position = 1 - Math.abs(phase - 1)
    marker.style.left = position * 100 + '%'
    refreshTime(now)
    frame = requestAnimationFrame(move)
  }
  function start() {
    track('egg_start')
    cancelAnimationFrame(frame)
    count = score = attempts = position = elapsed = locked = 0
    result = null
    retry.hidden = true
    retry.disabled = false
    saveStatus.textContent = ''
    roundStart = performance.now()
    running = true
    rankButton.disabled = true
    q('#eggTime').textContent = '0.00초'
    hit.textContent = '톡 치기'
    q('#eggHint').textContent = '눈금이 초록 칸에 오면 톡! 세 번 맞혀요.'
    advance()
  }

  async function request(record) {
    const headers = { 'x-player': player }
    if (record) {
      headers['x-score'] = String(record.score)
      headers['x-elapsed'] = String(record.elapsed)
    }
    const response = await fetch('/api/scores?game=egg', {
      method: record ? 'POST' : 'GET', headers, cache: 'no-store',
    })
    if (!response.ok) throw new Error('Ranking unavailable')
    return response.json()
  }
  function renderBoard(data) {
    table.replaceChildren()
    if (!Array.isArray(data.rows)) throw new Error('Invalid ranking')
    const own = data.mine
    mine.textContent = own
      ? '내 순위 ' + own.rank + '위 · ' + own.score + '점 · ' + formatTime(own.elapsed)
      : '아직 랭킹 기록이 없어요.'
    boardStatus.textContent = data.rows.length ? '' : '첫 번째 완깐 주인공이 되어 보세요!'
    data.rows.forEach((row) => {
      const tr = document.createElement('tr')
      if (row.mine) tr.className = 'eggRankMe'
      const rank = row.rank === 1 ? '🥇 1' : row.rank === 2 ? '🥈 2' : row.rank === 3 ? '🥉 3' : String(row.rank)
      for (const value of [rank, row.mine ? row.name + ' (나)' : row.name, row.score + '점', formatTime(row.elapsed)]) {
        const td = document.createElement('td')
        td.textContent = value
        tr.append(td)
      }
      table.append(tr)
    })
  }
  async function loadBoard() {
    const token = ++rankRequest
    boardStatus.textContent = '랭킹을 불러오는 중…'
    mine.textContent = ''
    table.replaceChildren()
    try {
      const data = await request()
      if (token === rankRequest && active() && !board.hidden) renderBoard(data)
    } catch {
      if (token === rankRequest && active() && !board.hidden)
        boardStatus.textContent = '랭킹을 불러오지 못했어요. 새로고침해 주세요.'
    }
  }
  async function save(record) {
    if (!record || record.saving || record.saved) return
    record.saving = true
    retry.hidden = true
    saveStatus.textContent = '랭킹 기록 저장 중…'
    try {
      const data = await request(record)
      record.saved = true
      if (!active() || result !== record) return
      saveStatus.textContent = data.mine
        ? '내 최고 기록 · ' + data.mine.rank + '위 · ' + data.mine.score + '점 · ' + formatTime(data.mine.elapsed)
        : '기록 완료 · 상위 1,000위 밖이에요.'
      if (!board.hidden) {
        ++rankRequest
        renderBoard(data)
      }
    } catch {
      if (!active() || result !== record) return
      saveStatus.textContent = '랭킹 저장 실패 · 다시 시도해 주세요.'
      retry.hidden = false
    } finally {
      record.saving = false
    }
  }

  function knock() {
    if (!board.hidden) return
    const now = performance.now()
    if (now < locked) return
    if (!running) return start()
    locked = now + 225
    attempts++
    const error = Math.abs(position - centres[count]) / (widths[count] / 2)
    const success = error <= 1
    const egg = q('#snack')
    egg.animate(
      success
        ? [{ transform: 'translateY(-9px)' }, { transform: 'translateY(3px)' }, { transform: 'none' }]
        : [{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }],
      { duration: 220 },
    )
    sound(success ? count + 1 : 0)
    if (!success) {
      q('#eggHint').textContent = '살짝 빗나갔어요. 초록 칸에서 다시 톡!'
      return
    }
    cancelAnimationFrame(frame)
    const points = error <= 0.28 ? 100 : 70
    score += points
    count++
    if (count === 3) {
      track('egg_complete')
      refreshTime(now)
      running = false
      rankButton.disabled = false
      best = Math.max(best, score)
      localStorage.setItem('xauna.eggBest', String(best))
      q('#eggHint').textContent = (score === 300 ? '완벽하게 깠어요! ' : '껍질 쏙! ') +
        score + '점 · ' + formatTime(elapsed) + ' · ' + attempts + '번'
      hit.textContent = '한 판 더'
      result = { score, elapsed, saving: false, saved: false }
      if (elapsed <= 3600000) void save(result)
      else saveStatus.textContent = '60분 이내 완깐 기록만 랭킹에 등록돼요.'
    } else {
      q('#eggHint').textContent = (points === 100 ? '정중앙! ' : '톡! ') + '+' + points + '점　한 번 더!'
    }
    advance()
  }

  function key(e) {
    if (q('#eggSnacks').contains(e.target) || e.code !== 'Space' || !active() || !board.hidden || e.target === rankButton || e.target === retry ||
      e.target === q('.close')) return
    e.preventDefault()
    if (!e.repeat) knock()
  }
  rankButton.onclick = () => {
    if (running) return
    play.hidden = true
    board.hidden = false
    void loadBoard()
    q('#eggRankBack').focus({ preventScroll: true })
  }
  q('#eggRankBack').onclick = () => {
    board.hidden = true
    play.hidden = false
    ++rankRequest
    hit.focus({ preventScroll: true })
  }
  q('#eggRankRefresh').onclick = () => void loadBoard()
  retry.onclick = () => void save(result)
  scene.onclick = hit.onclick = knock
  panel.addEventListener('keydown', key)
  panel.addEventListener('close', () => {
    cancelAnimationFrame(frame)
    running = false
    ++rankRequest
    panel.removeEventListener('keydown', key)
  }, { once: true })
  q('#eggHint').textContent = '준비되면 시작하기! 초록 칸을 세 번 맞혀요.'
  advance()
  hit.focus({ preventScroll: true })
}
