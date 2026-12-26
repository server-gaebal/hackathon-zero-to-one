// A villager-style conversation box: one line at a time, with the answer controls under it.
// The attendant's mouth follows this flag.
export const voice = { speaking: false }
// Thrown out of a pending line when the visitor skips the conversation or closes it.
export class Left extends Error {}

const pace = 34

export function conversation(root, { speaker = '양머리', skip } = {}) {
  root.innerHTML = `<section class="talk" aria-label="${speaker}와 대화">
    <div class="talkTop"><strong class="talkName">${speaker}</strong>${skip ? `<button type="button" class="talkSkip">${skip}</button>` : ''}</div>
    <div class="talkScroll">
      <p class="talkLine"><span class="talkFull" aria-live="polite"></span><span class="talkTyped" aria-hidden="true"></span></p>
      <div class="talkCard" hidden></div>
      <div class="talkReply" hidden></div>
      <div class="talkPast" aria-live="polite" hidden></div>
    </div>
    <div class="talkFoot">
      <button type="button" class="talkBack" hidden>‹ 이전 대화</button>
      <button type="button" class="talkNext" aria-label="다음" hidden><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 8l7 8 7-8z"/></svg></button>
      <span class="talkPages" hidden><button type="button" class="talkForward">다음 ›</button><button type="button" class="talkNow">지금 대화로</button></span>
    </div>
  </section>`
  const $ = (s) => root.querySelector(s)
  const box = $('.talk')
  const reply = $('.talkReply')
  const next = $('.talkNext')
  const cardBox = $('.talkCard')
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let timer
  let finish
  let leave
  let gone = false
  // Everything said so far. Looking back never touches the live question or what was typed in it.
  const said = []
  let page = -1

  function hush() {
    clearInterval(timer)
    voice.speaking = false
  }
  function pending(run) {
    return new Promise((resolve, reject) => {
      leave = () => {
        gone = true
        hush()
        reject(new Left())
      }
      if (gone) leave()
      else run(resolve, reject)
    })
  }
  function look(to) {
    finish?.()
    page = to < said.length - 1 ? to : -1
    const past = page >= 0
    box.classList.toggle('past', past)
    $('.talkPast').hidden = !past
    $('.talkPages').hidden = !past
    $('.talkBack').hidden = past ? page === 0 : said.length < 2
    if (!past) return
    const { line, card, answer } = said[page]
    const text = document.createElement('p')
    text.className = 'talkLine'
    text.textContent = line
    const pictures = document.createElement('div')
    pictures.innerHTML = card
    $('.talkPast').replaceChildren(text, pictures)
    if (answer) {
      const mine = document.createElement('p')
      mine.className = 'talkMine'
      mine.textContent = '내 대답 · ' + answer
      $('.talkPast').append(mine)
    }
    $('.talkScroll').scrollTop = 0
  }
  $('.talkBack').onclick = () => look((page < 0 ? said.length - 1 : page) - 1)
  $('.talkForward').onclick = () => look(page + 1)
  $('.talkNow').onclick = () => look(said.length)
  const answered = (text) => (said[said.length - 1].answer = text)

  function speak(line, ready, record = true) {
    hush()
    if (record) said.push({ line, card: cardBox.hidden ? '' : cardBox.innerHTML })
    finish = undefined
    look(said.length)
    const letters = Array.from(line)
    const typed = $('.talkTyped')
    $('.talkFull').textContent = line
    $('.talkScroll').scrollTop = 0
    reply.hidden = true
    next.hidden = true
    let shown = 0
    finish = () => {
      hush()
      finish = undefined
      typed.textContent = line
      ready()
    }
    if (still) return finish()
    // Unspoken letters keep their space, so the line never reflows while it is typed.
    const rest = document.createElement('i')
    const spoken = document.createElement('span')
    typed.replaceChildren(spoken, rest)
    rest.textContent = line
    voice.speaking = true
    timer = setInterval(() => {
      shown++
      spoken.textContent = letters.slice(0, shown).join('')
      rest.textContent = letters.slice(shown).join('')
      if (shown >= letters.length) finish()
    }, pace)
  }

  box.addEventListener('click', (event) => {
    // Buttons act on their own, and the line may have changed before their click gets here.
    if (page >= 0 || event.target.closest('button, details')) return
    if (finish) finish()
    else if (!next.hidden && !event.target.closest('a')) next.onclick()
  })
  if (skip) $('.talkSkip').onclick = () => leave?.()
  // Enter or Space finishes the line being typed, as a tap does.
  window.addEventListener('keydown', function hurry(event) {
    if (!box.isConnected) return window.removeEventListener('keydown', hurry)
    if (!finish || event.repeat || !['Enter', ' '].includes(event.key)) return
    if (event.target.closest?.('button, details')) return
    event.preventDefault()
    finish()
  })

  async function say(line, onReveal, privateSignal) {
    try {
      await pending((resolve) => {
        next.onclick = resolve
        privateSignal?.addEventListener('abort', resolve, { once: true })
        speak(line, () => {
          reply.replaceChildren()
          next.hidden = false
          onReveal?.()
          next.focus({ preventScroll: true })
        }, !privateSignal)
      })
    } finally {
      if (privateSignal) {
        privateSignal.removeEventListener('abort', next.onclick)
        hush()
        finish = undefined
        box.querySelector('.talkTyped').textContent = ''
        box.querySelector('.talkFull').textContent = ''
      }
    }
  }

  // options: [value, label, quiet?, icon?]. Equal answers become a plain list, so only a
  // clear next step gets the strong colour.
  function choose(line, options, onReveal) {
    return pending((resolve) => {
      const list = options.length > 2 || (options.length === 2 && !options[1][2])
      const pictured = options.some((option) => option[3])
      reply.className = 'talkReply' + (list ? ' talkList' : '') + (pictured ? ' pictured' : '')
      if (!pictured && options.some(([, label]) => label.length > (list ? 8 : 13)))
        reply.classList.add('talkStack')
      reply.innerHTML = options
        .map(
          ([, , quiet, icon]) =>
            `<button type="button" class="${quiet ? 'talkQuiet' : list ? 'talkPick' : 'talkOption'}">${icon ? `<i class="${icon}" style="--icon:url(/sauna/icons/${icon}.svg)"></i>` : ''}<span></span></button>`,
        )
        .join('')
      ;[...reply.children].forEach((button, i) => {
        button.querySelector('span').textContent = options[i][1]
        button.onclick = () => {
          answered(options[i][1])
          resolve(options[i][0])
        }
      })
      speak(line, () => {
        reply.hidden = false
        onReveal?.()
        reply.firstElementChild.focus({ preventScroll: true })
      })
    })
  }

  // read(form) returns { value } to continue or { error } to stay on the question.
  // prepare(form) runs once, before the question is shown.
  function ask(line, { fields, submit = '다 적었어요', options = [], read, prepare }) {
    return pending((resolve) => {
      reply.className = 'talkReply'
      reply.innerHTML = `<form class="talkForm" novalidate autocomplete="off">${fields}<p class="talkError" role="alert"></p><button class="talkOption">${submit}</button></form>`
      const form = reply.firstElementChild
      prepare?.(form)
      form.onsubmit = (event) => {
        event.preventDefault()
        const { value, error } = read(form)
        form.querySelector('.talkError').textContent = error || ''
        if (error) form.querySelector('input')?.focus({ preventScroll: true })
        else {
          const typed = [...form.querySelectorAll('input:not([type=checkbox]):not([type=radio]), input[type=radio]:checked')]
          answered(typed.map((input) => input.value.trim()).filter(Boolean).join(' · ') || submit)
          resolve(value)
        }
      }
      for (const [value, label] of options) {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'talkQuiet'
        button.textContent = label
        button.onclick = () => {
          answered(label)
          resolve(value)
        }
        form.append(button)
      }
      speak(line, () => {
        reply.hidden = false
        const input = form.querySelector('input:not([type=checkbox]):not([type=radio])')
        // Opening a phone keyboard unasked would hide the question.
        if (input && matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true })
      })
    })
  }

  // The line stays up while the work runs. Leaving does not wait for the network.
  function wait(line, work) {
    return pending((resolve, reject) => {
      reply.replaceChildren()
      speak(line, () => {}, false)
      work.then(resolve, reject)
    })
  }

  function card(html = '') {
    cardBox.innerHTML = html
    cardBox.hidden = !html
  }

  return { say, choose, ask, wait, card, leave: () => leave?.() }
}
