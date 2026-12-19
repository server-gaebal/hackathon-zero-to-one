import { seconds, beat, lines } from './song.mjs'

document.querySelector('progress').max = seconds
const $ = (id) => document.getElementById(id)
const show = (screen) => {
  for (const s of ['lobby', 'checkout', 'room', 'studio']) $(s).hidden = s !== screen
}
const message = (text) => ($('message').textContent = text)
const lyricRows = lines.map((line) => {
  const row = document.createElement('div')
  for (const syllable of line) {
    const span = document.createElement('span')
    span.textContent = syllable.text
    row.append(span)
  }
  $('lyrics').append(row)
  return row
})
let ctx,
  worklet,
  room,
  draft,
  playing = false,
  next = 0,
  current = '',
  studio = false,
  recording,
  version = 0
const sources = new Set(),
  cache = new Map()
const apiUrl = (path) => '/api/carol?path=' + encodeURIComponent(path)
async function api(path, method = 'GET', body, headers) {
  const init = { method, headers, cache: 'no-store' }
  if (body !== undefined) init.body = body
  const res = await fetch(apiUrl(path), init)
  const data = await res.json().catch(() => {
    throw Error('서버에 연결하지 못했어요. 다시 시도해 주세요.')
  })
  if (!res.ok) {
    const error = Error(data.error || '방을 열지 못했어요.')
    error.status = res.status
    throw error
  }
  return data
}
function resume() {
  ctx ??= new AudioContext()
  return ctx.resume()
}
function load(path) {
  if (!cache.has(path)) {
    cache.set(
      path,
      fetch(path)
        .then(async (res) => {
          if (!res.ok) throw Error('음원을 불러오지 못했어요.')
          return ctx.decodeAudioData(await res.arrayBuffer())
        })
        .catch((error) => {
          cache.delete(path)
          throw error
        }),
    )
  }
  return cache.get(path)
}
function play(buffer, at, gain = 1) {
  const node = ctx.createBufferSource(),
    vol = ctx.createGain()
  node.buffer = buffer
  vol.gain.value = gain
  node.connect(vol).connect(ctx.destination)
  node.onended = () => {
    sources.delete(node)
    node.disconnect()
    vol.disconnect()
  }
  sources.add(node)
  node.start(at, 0, seconds)
}
function stop() {
  version++
  playing = false
  for (const source of sources) source.stop()
  sources.clear()
  $('play').textContent = '▶ 듣기'
}
function paths() {
  return room.voices.map(({ id }) => {
    if (room.kind === 'demo') return '/carol/audio/v' + id + '.wav'
    if (room.kind === 'rehearsal' && /^v[1-4]$/.test(id)) return '/carol/audio/' + id + '.wav'
    return apiUrl(current + '/' + id)
  })
}
async function mix(at, preview = false) {
  const v = version
  const [back, ...voices] = await Promise.all(['/carol/audio/back.wav', ...paths()].map(load))
  if (v !== version) return
  if (preview) voices.push(draft)
  const t = Math.max(at, ctx.currentTime + 0.04)
  play(back, t)
  for (const voice of voices) play(voice, t, 1 / Math.sqrt(voices.length))
  return t + seconds
}
async function startMusic() {
  stop()
  await resume()
  playing = true
  $('play').textContent = 'Ⅱ 멈춤'
  next = Infinity
  try {
    const end = await mix(0)
    if (end) next = end
  } catch (e) {
    stop()
    throw e
  }
}
setInterval(async () => {
  if (!playing || ctx.currentTime < next - 0.2) return
  const t = next
  next = Infinity
  try {
    next = (await mix(t)) ?? Infinity
  } catch (e) {
    stop()
    message(e.message)
  }
}, 50)
function render() {
  const count = room.voices.length,
    mine = room.voices.some((v) => v.mine)
  const demo = room.kind === 'demo',
    friends = room.kind === 'friends'
  $('title').textContent =
    (demo
      ? '합성 보컬'
      : friends
        ? '친구 모닥불'
        : room.kind === 'rehearsal'
          ? '연습 모닥불'
          : '공개 모닥불') +
    '　' +
    count +
    ' / 5'
  $('slots').replaceChildren()
  for (let i = 0; i < 5; i++) {
    const el = document.createElement('span'),
      voice = room.voices[i]
    el.className = voice ? (voice.mine ? 'filled mine' : 'filled') : ''
    el.textContent = voice ? (voice.mine ? '나' : '♫') : '·'
    $('slots').append(el)
  }
  $('hint').textContent = mine
    ? '내 목소리가 합창에 들어갔어요. 이 브라우저에서 녹음을 뺄 수 있어요.'
    : count === 5
      ? '다섯 목소리가 모였어요.'
      : friends
        ? '초대 링크로 친구들을 불러 보세요. 방은 24시간 동안 열려요.'
        : room.kind === 'rehearsal'
          ? '이 브라우저에서만 열리는 연습방이에요. 내 목소리를 더해 보세요.'
          : '누구나 참여할 수 있어요. 새 목소리는 다음 후렴부터 들려요.'
  $('samples').hidden = !demo
  $('controls').hidden = demo
  $('share').hidden = demo || room.kind === 'rehearsal'
  $('remove').hidden = !mine
  $('record').hidden = mine || count === 5
  for (const b of document.querySelectorAll('[data-n]'))
    b.setAttribute('aria-pressed', String(Number(b.dataset.n) === count))
}
function bind(id, fn) {
  $(id).onclick = async () => {
    $(id).disabled = true
    message('')
    try {
      await fn()
    } catch (e) {
      message(e.message)
    } finally {
      $(id).disabled = false
    }
  }
}
let revision = 0
async function refresh() {
  const r = ++revision
  const data = await api(current)
  if (r !== revision) return
  room = data
  render()
  if (ctx) {
    const active = paths()
    for (const key of cache.keys())
      if (key.startsWith(apiUrl('')) && !active.includes(key)) cache.delete(key)
    for (const path of active) load(path).catch(() => {})
  }
}
async function enter(id, auto) {
  current = id
  await refresh()
  history.replaceState(null, '', '/carol/#' + id)
  show('room')
  const poll = async () => {
    if (!document.hidden && !studio) {
      try {
        await refresh()
      } catch (e) {
        message(e.message)
        if ([401, 403, 404, 410].includes(e.status)) {
          stop()
          cache.clear()
          show('lobby')
          history.replaceState(null, '', '/carol/')
          return
        }
      }
    }
    setTimeout(poll, 4000)
  }
  if (room.kind !== 'rehearsal') setTimeout(poll, 4000)
  if (auto) await startMusic()
}
for (const kind of ['random', 'rehearsal'])
  bind(kind, async () => {
    await resume()
    const result = await api(kind, 'POST')
    await enter(result.id, true)
  })
bind('home', () => {
  history.replaceState(null, '', '/carol/')
  location.reload()
})
bind('play', () => (playing ? stop() : startMusic()))
bind('share', async () => {
  const href = location.origin + '/carol/#' + current
  try {
    await navigator.clipboard.writeText(href)
    message('초대 링크를 복사했어요.')
  } catch {
    $('url').hidden = false
    $('url').value = href
    $('url').select()
  }
})
bind('remove', async () => {
  await api(current, 'DELETE')
  stop()
  await refresh()
  await startMusic()
})
async function sample(n) {
  room = { kind: 'demo', voices: Array.from({ length: n }, (_, i) => ({ id: i + 1 })) }
  show('room')
  render()
  await startMusic()
}
bind('demo', () => sample(1))
for (const b of document.querySelectorAll('[data-n]')) bindSample(b)
function bindSample(b) {
  b.onclick = () => sample(+b.dataset.n).catch((e) => message(e.message))
}
function position(sec) {
  document.querySelector('progress').value = Math.max(0, sec)
  const active = Math.max(
    0,
    lines.findLastIndex((line) => line[0].at <= sec),
  )
  const first = Math.min(active, lines.length - 2)
  lyricRows.forEach((row, i) => {
    row.hidden = i < first || i > first + 1
    if (row.hidden) return
    row.classList.toggle('upcoming', i !== active)
    Array.from(row.children).forEach((s, j) =>
      s.classList.toggle('lit', i === active && sec >= lines[i][j].at),
    )
  })
  $('bar').textContent =
    (active < 4 ? '첫 번째 후렴' : '두 번째 후렴') + ' · ' + (active + 1) + ' / 8'
}
function mode(name, help) {
  $('phase').textContent = name
  $('guide').textContent = help
  $('start').hidden = !!recording
  $('start').textContent = draft ? '다시 부르기' : '녹음 시작'
  $('listen').hidden = $('submit').hidden = $('notice').hidden = !draft || !!recording
}
bind('record', () => {
  stop()
  studio = true
  show('studio')
  position(-1)
  const audience = {
    friends: '초대 링크를 가진 사람이 내 녹음을 들을 수 있어요.',
    public: '공개 방에서 누구나 내 녹음을 들을 수 있어요.',
    rehearsal: '이 브라우저에서만 내 녹음을 들을 수 있어요.',
  }
  $('notice').textContent =
    audience[room.kind] + ' 방은 24시간 후 닫혀요. 이 브라우저에서 녹음을 뺄 수 있어요.'
  mode('내 파트 녹음', '이어폰을 끼고 네 박자 뒤에 불러 주세요. ' + seconds + '초간 녹음해요.')
})
function release() {
  if (!recording) return
  const { stream, input, src } = recording
  stream?.getTracks().forEach((track) => track.stop())
  input?.disconnect()
  src?.disconnect()
  if (input) input.port.onmessage = null
  recording = null
}
async function leave() {
  studio = false
  release()
  draft = null
  wav = null
  show('room')
  await startMusic()
}
bind('cancel', leave)
function encode(data) {
  const pcmBytes = 2 * data.length
  const buf = new ArrayBuffer(44 + pcmBytes)
  const view = new DataView(buf)
  const text = (offset, s) =>
    [...s].forEach((letter, i) => view.setUint8(offset + i, letter.charCodeAt(0)))
  text(0, 'RIFF')
  text(8, 'WAVEfmt ')
  text(36, 'data')
  for (const [offset, value] of [
    [4, pcmBytes + 36],
    [16, 16],
    [24, 24000],
    [28, 48000],
    [40, pcmBytes],
  ])
    view.setUint32(offset, value, true)
  for (const [offset, value] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    view.setUint16(offset, value, true)
  for (let i = 0; i < data.length; i++)
    view.setInt16(44 + 2 * i, Math.round(Math.max(-1, Math.min(1, data[i])) * 32767), true)
  return buf
}
let wav
async function record() {
  stop()
  draft = null
  wav = null
  const take = (recording = {})
  mode('마이크 준비 중', '마이크를 허용해 주세요.')
  try {
    await resume()
    if (!ctx.audioWorklet || !navigator.mediaDevices?.getUserMedia)
      throw Error('마이크를 지원하는 브라우저에서 열어 주세요.')
    worklet ??= ctx.audioWorklet.addModule('/carol/mic.js').catch((e) => {
      worklet = null
      throw e
    })
    const [back, guide] = await Promise.all([
      load('/carol/audio/back.wav'),
      load('/carol/audio/guide.wav'),
      worklet,
    ])
    if (recording !== take) return
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: false,
        autoGainControl: false,
      },
    })
    if (recording !== take) {
      stream.getTracks().forEach((t) => t.stop())
      return
    }
    take.stream = stream
    take.src = ctx.createMediaStreamSource(stream)
    take.input = new AudioWorkletNode(ctx, 'voice-capture')
    const sr = ctx.sampleRate,
      raw = new Float32Array(sr * seconds)
    const start = ctx.currentTime + 0.3 + 4 * beat
    const first = Math.round(start * sr)
    take.input.port.onmessage = ({ data: { frame, samples } }) => {
      const offset = frame - first
      const a = Math.max(0, -offset),
        b = Math.min(samples.length, raw.length - offset)
      if (a < b) raw.set(samples.subarray(a, b), offset + a)
    }
    take.src.connect(take.input).connect(ctx.destination)
    for (let i = 4; i >= 1; i--) {
      const click = ctx.createBuffer(1, Math.floor(sr * 0.09), sr)
      const samples = click.getChannelData(0)
      for (let j = 0; j < samples.length; j++)
        samples[j] = 0.16 * Math.sin((2 * Math.PI * 880 * j) / sr) * Math.exp((-50 * j) / sr)
      play(click, start - i * beat)
    }
    play(back, start)
    play(guide, start)
    mode('준비', '가이드 소리에 맞춰 색이 바뀌는 가사를 불러 주세요.')
    while (recording === take && ctx.currentTime < start + seconds + 0.1) {
      const t = ctx.currentTime - start
      $('phase').textContent =
        t < 0
          ? '준비　' + Math.min(4, Math.ceil(-t / beat))
          : '녹음 중　' + Math.min(seconds, Math.floor(t)) + ' / ' + seconds + '초'
      position(t)
      await new Promise((r) => setTimeout(r, 30))
    }
    if (recording !== take) return
    release()
    const offline = new OfflineAudioContext(1, 24000 * seconds, 24000)
    const source = offline.createBufferSource()
    source.buffer = offline.createBuffer(1, raw.length, sr)
    source.buffer.copyToChannel(raw, 0)
    source.connect(offline.destination)
    source.start()
    const data = (await offline.startRendering()).getChannelData(0)
    if (!studio || recording) return
    const rms = Math.sqrt(data.reduce((s, x) => s + x * x, 0) / data.length)
    if (rms < 0.001) throw Error('목소리가 잘 안 들려요. 마이크를 확인해 주세요.')
    const gain = Math.min(6, 0.058 / rms)
    wav = encode(data.map((x) => Math.tanh(x * gain)))
    draft = await ctx.decodeAudioData(wav.slice(0))
    position(-1)
    mode(
      '내 목소리 확인',
      '미리 듣기는 기기에서만 재생돼요. 등록을 누르면 내 녹음만 OpenAI에 보내 글로 바꾸고 유해 발언과 가사를 확인해요.',
    )
  } catch (e) {
    if (recording && recording !== take) return
    release()
    stop()
    mode('녹음 준비', '이어폰과 마이크를 확인한 뒤 다시 시도해 주세요.')
    message(e.name === 'NotAllowedError' ? '마이크 권한을 허용해 주세요.' : e.message)
  }
}
bind('start', record)
bind('listen', async () => {
  stop()
  await resume()
  await mix(0, true)
})
bind('submit', async () => {
  stop()
  const controls = ['home', 'cancel', 'start', 'listen'].map($)
  for (const button of controls) button.disabled = true
  $('phase').textContent = '내 녹음 확인 중…'
  try {
    room = await api(current, 'POST', wav, { 'Content-Type': 'application/octet-stream' })
    revision++
    render()
    await leave()
  } finally {
    $('phase').textContent = '내 목소리 확인'
    for (const button of controls) button.disabled = false
  }
})
window.addEventListener('pagehide', () => {
  release()
  stop()
})
let kind = 'friends'
function chooseKind(value) {
  kind = value
  for (const button of ['friends', 'public'])
    $(button).setAttribute('aria-pressed', String(kind === button))
  $('access').textContent =
    kind === 'friends' ? '초대 링크를 받은 사람만 참여해요.' : '랜덤으로 찾아온 사람도 참여해요.'
}
for (const k of ['friends', 'public']) bind(k, () => chooseKind(k))
bind('back', () => show('lobby'))
bind('create', async () => {
  chooseKind('friends')
  show('checkout')
  $('pay').disabled = true
  $('paymentNotice').textContent = '결제 설정을 확인하고 있어요.'
  const config = await api('config').catch(() => ({ paymentReady: false }))
  const ready = config.paymentReady && config.price === 990
  $('pay').disabled = !ready
  $('paymentNotice').textContent = ready
    ? '테스트 결제라 실제 청구되지 않아요.'
    : '지금은 방 개설을 준비 중이에요. 무료 연습방에서 먼저 불러 보세요.'
})
const pending = 'campfire-order'
async function getPaymentSDK() {
  if (!window.TossPayments)
    await new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://js.tosspayments.com/v2/standard'
      script.onload = resolve
      script.onerror = () => reject(Error('결제창을 불러오지 못했어요.'))
      document.head.append(script)
    })
  return window.TossPayments
}
function paymentRequest(action, body) {
  return api('orders/' + action, 'POST', JSON.stringify(body), {
    'Content-Type': 'application/json',
  })
}
bind('pay', async () => {
  const controls = ['back', 'friends', 'public', 'home'].map($)
  for (const button of controls) button.disabled = true
  let order
  try {
    order = await api(kind, 'POST', undefined, { 'X-Room-Price': '990' })
    if (order.amount !== 990 || !order.clientKey?.startsWith('test_ck_')) throw Error()
    const TossPayments = await getPaymentSDK()
    const customerKey = localStorage.getItem('campfire-customer') || crypto.randomUUID()
    localStorage.setItem('campfire-customer', customerKey)
    sessionStorage.setItem(pending, order.orderId)
    const payment = TossPayments(order.clientKey).payment({ customerKey })
    await payment.requestPayment({
      method: 'CARD',
      amount: { currency: 'KRW', value: order.amount },
      orderId: order.orderId,
      orderName: '모닥불 합창방 1개',
      windowTarget: 'self',
      successUrl: location.origin + '/carol/?checkout=success',
      failUrl: location.origin + '/carol/?checkout=cancel',
    })
  } catch {
    if (order) await paymentRequest('cancel', { orderId: order.orderId }).catch(() => {})
    sessionStorage.removeItem(pending)
    throw Error('방을 열지 않았어요. 다시 시도해 주세요.')
  } finally {
    for (const button of controls) button.disabled = false
  }
})
async function finishPayment(query) {
  const orderId = sessionStorage.getItem(pending)
  if (!orderId) throw Error('이 브라우저에서 시작한 주문을 찾지 못했어요.')
  if (query.get('checkout') !== 'success') {
    await paymentRequest('cancel', { orderId })
    sessionStorage.removeItem(pending)
    history.replaceState(null, '', '/carol/')
    message('결제를 취소했어요. 방은 만들어지지 않았어요.')
    return
  }
  const paymentKey = query.get('paymentKey')
  if (!paymentKey || query.get('orderId') !== orderId || query.get('amount') !== '990')
    throw Error('주문 정보가 일치하지 않아요.')
  message('결제를 확인하고 있어요.')
  const { id } = await paymentRequest('confirm', { orderId, amount: 990, paymentKey })
  await enter(id, false)
  sessionStorage.removeItem(pending)
  message('모닥불을 열었어요. 이제 모두 무료로 참여할 수 있어요.')
}
const query = new URLSearchParams(location.search)
const invite = location.hash.slice(1)
if (query.has('checkout')) {
  show(null)
  finishPayment(query)
    .then(() => {
      if (!room) show('lobby')
    })
    .catch((e) => {
      show('lobby')
      message(e.message)
    })
} else if (/^[0-9a-f-]{36}$/.test(invite)) {
  show(null)
  enter(invite, false).catch((e) => {
    current = ''
    show('lobby')
    message(e.message)
  })
}
