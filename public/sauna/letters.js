import { track } from './analytics.js'
const topics = ['재회', '짝사랑', '연락', '마음 정리', '그 밖의 이야기']
const moods = [
  '다시 만났어요',
  '연락이 닿았어요',
  '기다리는 중이에요',
  '조금 편해졌어요',
  '응원이 필요해요',
]
const stamps = [
  '🌸',
  '💌',
  '🍀',
  '🌙',
  '🍊',
  '<img class="sheepStamp" src="/sauna/mascot.svg" alt="양머리">',
]
const stampLabels = ['벚꽃', '편지', '네잎클로버', '달', '귤', '양머리']
const draftKey = 'xauna.draft'
export function createLetters({ show, panel, send, solo, celebrate }) {
  const $ = (q) => panel.querySelector(q)
  const key =
    localStorage.getItem('xauna.owner') ||
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('')
  localStorage.setItem('xauna.owner', key)
  const hidden = new Set(JSON.parse(localStorage.getItem('xauna.hidden') || '[]'))
  let seq = 0,
    filter = 'all'
  const pending = new Map()
  function request(op, data = {}) {
    return new Promise((resolve) => {
      const request = ++seq
      const fail = () => resolve({ error: '연결을 확인한 후 다시 시도해 주세요.' })
      if (!send({ type: 'postcard', request, key, op, ...data })) return fail()
      const timeout = setTimeout(() => {
        pending.delete(request)
        fail()
      }, 6000)
      pending.set(request, (p) => {
        clearTimeout(timeout)
        pending.delete(request)
        resolve(p)
      })
    })
  }
  function receive(p) {
    if (p.type === 'postcard') pending.get(p.request)?.(p)
    if (p.type === 'refreshCards' && panel.open && $('#inbox')) load()
  }
  function options(values) {
    return values.map((t, i) => '<option value="' + i + '">' + t + '</option>').join('')
  }
  function paper(card) {
    $('.stamp').innerHTML = stamps[card.sticker]
    $('.subject').textContent = topics[card.topic] + '  ·  ' + moods[card.mood]
    $('.note').textContent = card.message
    $('.date').textContent =
      new Date(card.created || Date.now()).toLocaleDateString('ko-KR') +
      '   /   ' +
      (card.mine ? '내 엽서' : '익명')
  }
  const stationery =
    '<article class="paper"><span class="stamp"></span><strong class="subject"></strong><div class="note"></div><small class="date"></small></article>'
  function read() {
    show(
      '익명 엽서',
      '<div class="mailbar"><select aria-label="주제"><option value="all">전체 엽서</option><option value="mine">내 엽서</option>' +
        options(topics) +
        '</select><button id="compose">엽서 쓰기</button></div><div id="inbox"></div>',
    )
    $('select').value = filter
    $('select').onchange = (e) => {
      filter = e.target.value
      load()
    }
    $('#compose').onclick = write
    load()
  }
  let generation = 0
  async function load(before) {
    const list = $('#inbox'),
      current = ++generation
    if (!before) list.textContent = ''
    const more = document.createElement('button')
    more.textContent = '불러오는 중…'
    more.disabled = true
    list.append(more)
    const { rows, error } = await request('list', { before, filter })
    if (!list.isConnected || current !== generation) return
    more.remove()
    if (error) {
      list.textContent = error
      return
    }
    for (const c of rows) {
      if (hidden.has(c.id)) continue
      const b = document.createElement('button')
      b.innerHTML = '<span></span><div><small></small><div></div></div>'
      b.firstChild.innerHTML = stamps[c.sticker]
      b.querySelector('small').textContent =
        topics[c.topic] + ' · ' + moods[c.mood] + (c.mine ? ' · 내 엽서' : '')
      b.lastChild.lastChild.textContent = c.message
      b.onclick = () => detail(c)
      list.append(b)
    }
    if (rows.length === 20) {
      more.disabled = false
      more.textContent = '이전 엽서 더 보기'
      more.onclick = () => {
        more.remove()
        load(rows.at(-1).id)
      }
      list.append(more)
    } else if (!list.children.length)
      list.innerHTML = '<p>아직 엽서가 없어요.<br>오늘 마음에 남은 장면을 한 줄 적어볼까요?</p>'
  }
  function detail(c) {
    show(
      '도착한 엽서',
      stationery +
        '<div class="mailbar"><button id="back">목록</button><button id="hide">숨기기</button><button id="manage">' +
        (c.mine ? '삭제' : '신고') +
        '</button></div><p role="status"></p><button id="cheer" class="primary">응원 등불 띄우기</button>',
    )
    paper(c)
    $('#back').onclick = read
    $('#cheer').onclick = () => {
      panel.close()
      celebrate()
    }
    $('#hide').onclick = () => {
      hidden.add(c.id)
      localStorage.setItem('xauna.hidden', JSON.stringify([...hidden]))
      read()
    }
    $('#manage').disabled = solo()
    $('#manage').onclick = async (e) => {
      const b = e.currentTarget
      if (!b.dataset.confirm) {
        b.dataset.confirm = 'yes'
        b.textContent = c.mine ? '삭제 확정' : '신고 확정'
        return
      }
      b.disabled = true
      const r = await request(c.mine ? 'delete' : 'report', { id: c.id })
      if (!b.isConnected) return
      if (r.error) {
        b.disabled = false
        $('[role=status]').textContent = r.error
        return
      }
      if (r.reported) $('#hide').click()
      else read()
    }
  }
  function draft() {
    return (
      JSON.parse(localStorage.getItem(draftKey) || 'null') || {
        topic: 0,
        mood: 0,
        sticker: 0,
        message: '',
      }
    )
  }
  function write() {
    const d = draft()
    show(
      '엽서 쓰기',
      '<div class="mailbar"><select aria-label="주제">' +
        options(topics) +
        '</select><select aria-label="마음">' +
        options(moods) +
        '</select></div><div class="paper"><div class="stamps">' +
        stamps
          .map((s, i) => '<button aria-label="' + stampLabels[i] + ' 우표">' + s + '</button>')
          .join('') +
        '</div><textarea maxlength="280" aria-label="엽서 내용" placeholder="오늘 어떤 일이 있었나요?"></textarea><small></small></div><p>초안은 이 브라우저에만 자동 저장돼요.</p><div class="row"><button id="discard">비우기</button><button id="preview">미리보기</button></div>',
    )
    const text = $('textarea'),
      [topic, mood] = panel.querySelectorAll('select')
    topic.value = d.topic
    mood.value = d.mood
    text.value = d.message
    function update() {
      d.message = text.value
      d.topic = +topic.value
      d.mood = +mood.value
      $('.paper small').textContent = d.message.length + ' / 280'
      $('#preview').disabled = !d.message.trim()
      panel.querySelectorAll('.stamps button').forEach((b, i) => {
        b.setAttribute('aria-pressed', i === d.sticker)
        b.onclick = () => {
          d.sticker = i
          save()
        }
      })
    }
    function save() {
      update()
      localStorage.setItem(draftKey, JSON.stringify(d))
    }
    text.oninput = topic.onchange = mood.onchange = save
    update()
    $('#preview').onclick = () => preview(d)
    $('#discard').onclick = () => {
      localStorage.removeItem(draftKey)
      write()
    }
  }
  function preview(d) {
    show(
      '엽서 미리보기',
      stationery +
        '<p role="status">' +
        (solo()
          ? '공개하려면 지도에서 함께 쉬기로 바꿔 주세요.'
          : '이름과 연락처는 지워 주세요. 누구나 읽을 수 있어요. 이 브라우저의 내 엽서에서 삭제할 수 있어요.') +
        '</p><div class="row"><button id="edit">수정</button><button id="publish">30일간 익명 게시</button></div>',
    )
    paper(d)
    $('#edit').onclick = write
    $('#publish').disabled = solo()
    $('#publish').onclick = async (e) => {
      const b = e.currentTarget
      b.disabled = true
      const result = await request('publish', {
        topic: d.topic,
        mood: d.mood,
        sticker: d.sticker,
        message: d.message,
      })
      if (result.changed && localStorage.getItem(draftKey) === JSON.stringify(d))
        localStorage.removeItem(draftKey)
      if (!b.isConnected) return
      if (result.error) {
        b.disabled = false
        $('[role=status]').textContent = result.error
        return
      }
      panel.close()
      track('postcard_publish')
      celebrate('엽서를 익명으로 올렸어요')
    }
  }
  return {
    read,
    write,
    outbox() {
      const d = draft()
      if (d.message.trim()) preview(d)
      else write()
    },
    receive,
  }
}
