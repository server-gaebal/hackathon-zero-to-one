// Score against the marker actually displayed on the last frame, even on a slow GPU.
export function eggGame(panel, show, sound) {
  show(
    '맥반석 계란까기',
    `
 <div class="eggGame">
 <div class="scoreLine"><span>성공 <b id="taps">0 / 3</b></span><span>점수 <b id="score">0</b></span><span>최고 <b id="best"></b></span></div>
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
 <button class="primary" id="knock">톡 치기</button>
 </div>`,
  )
  const q = (s) => panel.querySelector(s),
    scene = q('.eggScene'),
    meter = q('.meter'),
    marker = q('.meter i'),
    hit = q('#knock')
  let count,
    score,
    attempts,
    position,
    started,
    frame,
    locked,
    best = Number(localStorage.getItem('xauna.eggBest')) || 0
  const widths = [0.38, 0.31, 0.25],
    centres = [0.5, 0.67, 0.36]
  function advance() {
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
      q('.targetBand').style.cssText =
        'left:' +
        (centres[count] - widths[count] / 2) * 100 +
        '%;width:' +
        widths[count] * 100 +
        '%'
      move()
    }
  }
  function move() {
    if (!panel.open || !scene.isConnected) return
    const phase = ((performance.now() - started) / (1300 - count * 145)) % 2
    position = 1 - Math.abs(phase - 1)
    marker.style.left = position * 100 + '%'
    frame = requestAnimationFrame(move)
  }
  function start() {
    count = score = attempts = locked = 0
    hit.textContent = '톡 치기'
    q('#eggHint').textContent = '눈금이 초록 칸에 오면 톡! 세 번 맞혀요.'
    advance()
  }
  function knock() {
    const now = performance.now()
    if (now < locked) return
    if (count === 3) return start()
    locked = now + 225
    attempts++
    const error = Math.abs(position - centres[count]) / (widths[count] / 2)
    const success = error <= 1
    const egg = q('#snack')
    egg.animate(
      success
        ? [
            { transform: 'translateY(-9px)' },
            { transform: 'translateY(3px)' },
            { transform: 'none' },
          ]
        : [
            { transform: 'translateX(-5px)' },
            { transform: 'translateX(5px)' },
            { transform: 'none' },
          ],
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
      best = Math.max(best, score)
      localStorage.setItem('xauna.eggBest', String(best))
      q('#eggHint').textContent =
        (score === 300 ? '완벽하게 깠어요! ' : '껍질 쏙! ') + attempts + '번 만에 ' + score + '점'
      hit.textContent = '한 판 더'
    } else
      q('#eggHint').textContent =
        (points === 100 ? '정중앙! ' : '톡! ') + '+' + points + '점　한 번 더!'
    advance()
  }
  function key(e) {
    if (e.code !== 'Space' || !panel.open || !scene.isConnected) return
    e.preventDefault()
    if (!e.repeat) knock()
  }
  scene.onclick = hit.onclick = knock
  panel.addEventListener('keydown', key)
  panel.addEventListener(
    'close',
    () => {
      cancelAnimationFrame(frame)
      panel.removeEventListener('keydown', key)
    },
    { once: true },
  )
  start()
  hit.focus({ preventScroll: true })
}
