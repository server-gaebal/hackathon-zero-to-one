import { track as logEvent, enterArea, initAnalytics } from './analytics.js'
import { rooftop } from './rooftop.js'
import { bathRooms } from './bathRooms.js'
import { checkIn, visitPanel, wrist } from './visit.js'
import { chatAtDesk } from './intro.js'
import { roomReactions, sipSeconds } from './reactions.js'
import { heatCycle } from './heat.js'
import { shimmer } from './shimmer.js'
import { crowd } from './crowd.js'
import { cameraBounds, chaseCamera, insideActor } from './camera.js'
let constrainCamera
const chase = chaseCamera()
const nudge = crowd()
let lookedAt = -Infinity
import { shop } from './shop.js'
import { restClock } from './rest.js'
import { soundtrack, masterLevel } from './music.js'
import { themes } from './themes.js'
import { eggSeconds, shareBeats } from './eggSnack.js'
import { snackFriends, stageSnack } from './snackPair.js'
import { eggGame } from './egg.js'
import { crush } from './crush.js'
import { wayfinding } from './wayfinding.js'
import { lobby, entrances, stops, doorAt, hubZ } from './lobby.js'
import { createLetters } from './letters.js'
import { createChat } from './chat.js'
import { route } from './walk.js'
let path = [],
  hasWish = false,
  released = 0
import { reunion } from './reunion.js'
import { tide } from './tide.js'
let shore,
  watching = false
import * as T from '/sauna/three.js'
import { coolRooms, roomHz } from './catalog.js'
import { build, rooms } from './rooms.js'
import { sets, towels } from './costumes.js'
import { studio, controls, fittingPanel } from './closet.js'
import { avatar, group, dispose, cyl, ball, box, mesh, draw } from './art.js'
const $ = (id) => document.getElementById(id),
  world = $('world'),
  panel = $('panel'),
  action = $('action'),
  stick = $('stick')
const icon = (s) => '<i style="--icon:url(/sauna/icons/' + s + '.svg)"></i>'
const renderer = new T.WebGLRenderer({ canvas: world, antialias: true })
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(51, 1, 0.045, 80)
const refract = shimmer(scene)
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const veil = document.createElement('div')
veil.id = 'saunaHeat'
veil.setAttribute('aria-hidden', 'true')
for (let i = 0; i < 4; i++) veil.append(document.createElement('i'))
world.after(veil)
let heat, guests
scene.background = new T.Color(0x45231a)
function resize() {
  renderer.setPixelRatio(Math.min(1.6, devicePixelRatio))
  renderer.setSize(innerWidth, innerHeight, false)
  camera.aspect = innerWidth / innerHeight
  camera.fov = innerWidth < innerHeight ? 68 : 51
  camera.updateProjectionMatrix()
}
resize()
window.onresize = resize
const hemi = new T.HemisphereLight(0xfff0da, 0xf6ad8e, 1.78)
scene.add(hemi)
let sun = new T.DirectionalLight(0xffead2, 1.86)
scene.add(sun)
sun.position.set(4, 7, 4)
await Promise.all([
  document.fonts.load(
    '50px Jua',
    '주파수 싸우나 로비로 공용 휴게실 오늘의 ' + rooms.map((r) => r[0]).join(' '),
  ),
  document.fonts.load('50px Jua', '639 Hz'),
  document.fonts.load('500 24px Desk', '로비'),
])
// Register before check-in so the first tap can unlock audio on mobile.
let quiet = localStorage.getItem('xauna.muted') === '1'
let ctx
const gestures = ['pointerdown', 'touchend', 'keydown', 'click']
function unlockSound() {
  if (quiet || !window.AudioContext) return
  ctx ??= new AudioContext()
  if (ctx.state === 'running') {
    for (const event of gestures) window.removeEventListener(event, unlockSound, true)
    return
  }
  ctx.resume().then(() => {
    if (ctx.state === 'running') unlockSound()
  }).catch(() => {}) // Keep the gesture listeners until playback is allowed.
}
if (!quiet) for (const event of gestures) window.addEventListener(event, unlockSound, true)
initAnalytics(document.querySelector('script[data-measurement]')?.dataset.measurement)
const keyNumber = await checkIn(renderer)
const keyButton = document.createElement('button')
keyButton.id = 'visitKey'
keyButton.setAttribute('aria-label', keyNumber + '번 손목키 · 사주와 인연, 내 메모')
keyButton.innerHTML = wrist(keyNumber)
keyButton.onclick = () => visitPanel(panel, keyNumber, show)
$('hud').append(keyButton)
let shirt = Number(localStorage.shirt) || 0,
  towel = Number(localStorage.towel) || 0
if (!sets[shirt]) shirt = 0
if (!towels[towel]) towel = 0
let viewer
let look = localStorage.avatarLook === '1' ? 1 : 0
function changeLook(next) {
  look = next === 1 ? 1 : 0
  localStorage.avatarLook = String(look)
  me.setLook(look)
}
const me = avatar(scene, shirt, towel, look),
  pos = me.position
let eatingEgg = false
let reactions,
  snackStart = -Infinity,
  snackFacing = 0,
  snackFocus = 0
let area,
  id = -1,
  yaw = 0,
  pitch = 0.16,
  sit = false,
  solo = false,
  target,
  keys = {},
  jx = 0,
  jz = 0,
  pourEnd = 0,
  toastTimer,
  master,
  player,
  track,
  ws,
  others = new Map(),
  lastSend = 0
let ladle = group(scene)
box(ladle, 0, 0, 0.32, 0.048, 0.045, 0.73, 0xc27c45)
const cup = group(ladle, 0, 0, 0.746)
cup.rotation.x = 1.02
const rim = new T.LatheGeometry(
  [
    [0, -0.092],
    [0.105, -0.088],
    [0.15, -0.046],
    [0.16, 0.082],
    [0.147, 0.09],
    [0.127, 0.071],
    [0.118, -0.032],
    [0.1, -0.054],
    [0, -0.054],
  ].map((p) => new T.Vector2(...p)),
  40,
)
cup.add(new T.Mesh(rim, new T.MeshStandardMaterial({ color: 0xbf7338, side: T.DoubleSide })))
cyl(cup, 0, 0.051, 0, 0.132, 0.011, 0xf7cfa0)
let stream = group(scene)
const water = new T.MeshStandardMaterial({
  color: 0xffecde,
  emissive: 0xffcdae,
  emissiveIntensity: 0.75,
  roughness: 0.13,
  transparent: true,
  opacity: 0.76,
  depthWrite: false,
})
for (let j = 0; j < 42; j++) ball(stream, 0, 0, 0, 0.017, 0.021, 0.017, water)
function notify(msg) {
  $('toast').textContent = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => ($('toast').textContent = ''), 2400)
}
const rest = restClock(show, notify, openShop)
me.accessorize(...rest.equipped)
cyl(me.hand, 0, -0.308, 0, 0.088, 0.071, 0xf05d28)
cyl(me.hand, 0.085, -0.31, 0, 0.058, 0.021, 0xff7638).rotateZ(Math.PI / 2)
cyl(me.hand, 0.098, -0.31, 0, 0.048, 0.009, 0xffe3b7).rotateZ(Math.PI / 2)
const drinkSound = new Audio('/sauna/audio/drink.mp3')
const eggSound = new Audio('/sauna/audio/egg-crack.mp3')
let updateShop
const mixer = $('mixer')
const volume = $('songVolume')
volume.value = localStorage.songVolume ?? volume.value
function adjustMix() {
  volume.nextElementSibling.textContent = volume.value + '%'
  drinkSound.volume = eggSound.volume = quiet ? 0 : volume.valueAsNumber / 100
  const level = quiet ? 0 : (masterLevel * volume.valueAsNumber) / 100
  if (ctx) master.gain.setTargetAtTime(level, ctx.currentTime, 0.064)
}
volume.onchange = () => logEvent('volume_change')
volume.oninput = () => {
  localStorage.songVolume = volume.value
  adjustMix()
}
document.addEventListener('pointerdown', (e) => {
  if (!mixer.contains(e.target)) mixer.hidden = true
})
function music() {
  mixer.hidden = true
  if (!quiet && !player) {
    unlockSound()
    if (!ctx) return
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    shore = tide(ctx, master)
    player = soundtrack(ctx, master)
  }
  if (!player) return
  adjustMix()
  track?.stop()
  track = null
  if (id === 10) {
    $('nowPlaying').textContent = '옥상 족욕탕 · 대화 중'
    return
  }
  if (quiet) return
  const hz = roomHz(id)
  track = player.play(id, hz)
  $('nowPlaying').textContent = track.title + (hz ? '  ·  ' + hz + ' Hz' : '')
}
function hiss() {
  if (!ctx || quiet) return
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let j = 0; j < data.length; j++) data[j] = Math.random() * 2 - 1
  const noise = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    level = ctx.createGain(),
    t = ctx.currentTime
  noise.buffer = buffer
  filter.frequency.setValueAtTime(2800, t)
  filter.frequency.exponentialRampToValueAtTime(480, t + 2.9)
  level.gain.setValueAtTime(0, t)
  level.gain.linearRampToValueAtTime(0.48, t + 0.23)
  level.gain.exponentialRampToValueAtTime(0.0001, t + 3)
  noise.connect(filter).connect(level).connect(master)
  noise.start()
}
function tools() {
  $('tools').innerHTML = [
    ['compass', '안내도'],
    ['map', '지도'],
    ['shirt', '꾸미기'],
    [quiet ? 'volume-x' : 'volume-2', '소리'],
    [inLobby ? 'circle-help' : 'door-open', inLobby ? '조작법' : '퇴장'],
  ]
    .map(([i, l]) => '<button title="' + l + '" aria-label="' + l + '">' + icon(i) + '</button>')
    .join('')
  const [guideButton, mapButton, dressButton, soundButton, exitButton] = $('tools').children
  guideButton.onclick = plan
  mapButton.onclick = map
  dressButton.onclick = dress
  soundButton.setAttribute('aria-pressed', String(!quiet))
  soundButton.onclick = () => {
    quiet = !quiet
    logEvent(quiet ? 'music_off' : 'music_on')
    localStorage.setItem('xauna.muted', quiet ? '1' : '0')
    if (!quiet && player) unlockSound()
    music()
    tools()
    if (quiet) notify('소리 꺼짐')
    else mixer.hidden = false
  }
  exitButton.onclick = inLobby ? help : end
}
function wear(i, j) {
  shirt = i
  towel = j
  localStorage.shirt = shirt
  localStorage.towel = towel
  me.dress(shirt, towel)
}
const chat = createChat({
  openBaths: () => baths.open(),
  members: () => baths.members(),
  outfit: () => ({ shirt, towel, accessories: [...rest.equipped] }),
  wear(i, j, extras) {
    wear(i, j)
    let missing = false
    extras.forEach((code, k) => {
      if (!rest.equip(k, code)) missing = true
    })
    me.accessorize(...rest.equipped)
    return !missing
  },

  icon,
  notify,
  stop() {
    reset()
    path = []
  },
  send(packet) {
    if (ws.readyState !== WebSocket.OPEN) return false
    ws.send(JSON.stringify(packet))
    return true
  },
})
const letters = createLetters({
  show,
  panel,
  solo: () => solo,
  send(packet) {
    if (ws?.readyState !== 1) return false
    ws.send(JSON.stringify(packet))
    return true
  },
  celebrate(msg) {
    area.celebrate?.()
    shore?.ring()
    notify(msg || '응원 등불을 띄웠어요')
  },
})
let bath = null
const baths = bathRooms({
  icon,
  panel,
  show,
  send(packet) {
    if (ws?.readyState !== 1) return false
    ws.send(JSON.stringify(packet))
    return true
  },
  resume: () => {
    if (id === 10) chat.open()
  },
  enter(joined, seat) {
    bath = { ...joined, seat }
    solo = false
    go(10)
    sitBath()
    chat.open()
  },
})
function sitBath() {
  const { x, z, angle } = area.place
  pos.set(x, 0, z)
  me.rotation.y = angle + Math.PI
  standingYaw = yaw = angle
  standingPitch = pitch = 0.18
  sit = true
}
// Decorative, room-specific Celsius reading (frequency / 10), not a heat simulation.
function addRoomThermometer(area, roomId) {
  const hz = rooms[roomId]?.[1]
  if (!Number.isFinite(hz)) return
  const temp = hz / 10
  const back = area.d
  const gauge = group(area.root, -1.65, 2.02, back - 0.052, Math.PI)
  const mineral = draw(256, 256, (c, w, h) => {
    c.fillStyle = '#b2aaa0'
    c.fillRect(0, 0, w, h)
    let seed = 1781
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 8500; i++) {
      c.fillStyle = i % 2 ? '#5b514c34' : '#fff6e65e'
      c.fillRect(rand() * w, rand() * h, 0.5 + rand() * 1.8, 0.5 + rand() * 1.8)
    }
  })
  // Asymmetric rounded mineral-stone droplet, like a real sauna thermometer.
  const shape = new T.Shape()
  shape.moveTo(0.18, 0.62)
  shape.bezierCurveTo(0.225, 0.34, 0.40, 0.21, 0.40, -0.035)
  shape.bezierCurveTo(0.40, -0.27, 0.24, -0.405, 0, -0.405)
  shape.bezierCurveTo(-0.26, -0.405, -0.41, -0.25, -0.41, -0.025)
  shape.bezierCurveTo(-0.41, 0.245, -0.10, 0.51, 0.18, 0.62)
  shape.closePath()
  const casing = new T.ExtrudeGeometry(shape, {
    depth: 0.063,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.019,
    bevelSegments: 4,
    curveSegments: 32,
  })
  const pos = casing.attributes.position, uv = casing.attributes.uv
  for (let j = 0; j < uv.count; j++)
    uv.setXY(j, (pos.getX(j) + 0.45) / 0.9, (pos.getY(j) + 0.46) / 1.13)
  const stone = new T.MeshStandardMaterial({ map: mineral, bumpMap: mineral, bumpScale: 0.004, roughness: 0.88 })
  mesh(gauge, casing, stone, 0, 0, 0)
  const dial = draw(512, 512, (c, w, h) => {
    const center = 256
    const face = c.createRadialGradient(188, 135, 24, center, center, 300)
    face.addColorStop(0, '#fff1d9')
    face.addColorStop(0.82, '#eadbc2')
    face.addColorStop(1, '#d2bda0')
    c.fillStyle = face
    c.fillRect(0, 0, w, h)
    const angle = (value) => Math.PI * (0.75 + 1.5 * value / 100)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineCap = 'round'
    c.strokeStyle = '#51463c'
    c.fillStyle = '#382e28'
    c.font = '600 39px sans-serif'
    for (let value = 0; value <= 100; value += 5) {
      const a = angle(value), major = value % 20 === 0
      const inner = major ? 191 : value % 10 === 0 ? 202 : 211
      c.lineWidth = major ? 6 : 3
      c.beginPath()
      c.moveTo(center + Math.cos(a) * inner, center + Math.sin(a) * inner)
      c.lineTo(center + Math.cos(a) * 227, center + Math.sin(a) * 227)
      c.stroke()
      if (major) c.fillText(String(value), center + Math.cos(a) * 165, center + Math.sin(a) * 165)
    }
    c.font = '600 55px sans-serif'
    c.fillText(temp.toFixed(1) + '°C', center, 416)
    // The needle shares the exact same scale as the printed tick marks.
    const a = angle(temp)
    const dx = Math.cos(a), dy = Math.sin(a)
    c.fillStyle = '#8b2935'
    c.beginPath()
    c.moveTo(center + 188 * dx, center + 188 * dy)
    c.lineTo(center - 19 * dx + 11 * dy, center - 19 * dy - 11 * dx)
    c.lineTo(center - 19 * dx - 11 * dy, center - 19 * dy + 11 * dx)
    c.closePath()
    c.fill()
  })
  const porcelain = new T.MeshStandardMaterial({ map: dial, roughness: 0.8, emissive: 0xffffff, emissiveMap: dial, emissiveIntensity: 0.12 })
  cyl(gauge, 0, 0, 0.081, 0.327, 0.027, 0x67584a).rotateX(Math.PI / 2)
  mesh(gauge, new T.CircleGeometry(0.312, 64), porcelain, 0, 0, 0.098)
  mesh(gauge, new T.TorusGeometry(0.316, 0.012, 8, 64), stone, 0, 0, 0.098)
  const brass = new T.MeshStandardMaterial({ color: 0xbf9565, metalness: 0.35, roughness: 0.42 })
  ball(gauge, 0, 0, 0.112, 0.028, 0.028, 0.017, brass)
}

function go(n, returning = false) {
  friends.clear()
  if (id === 10 && n !== 10) {
    if (ws?.readyState === 1) ws.send(JSON.stringify({ type: 'bath', op: 'leave' }))
    bath = null
  }
  document.body.classList.toggle('rooftop', n === 10)
  for (const actor of others.values()) dispose(actor)
  others.clear()
  const from = id
  arrivalYaw = null
  const entrance = n === -1
  if (entrance) n = 9
  panel.close()
  reactions?.clear()
  snackStart = -Infinity
  snackFocus = 0
  if (area) {
    area.play?.stop()
    dispose(area.root)
  }
  id = n
  rest.enter(id)
  lastText = null
  chat.enter(solo ? -2 : n, bath)
  sit = false
  pourEnd = 0
  drinkSound.pause()
  target = null
  action.innerHTML = ''
  cinematic = overview = 0
  $('wish').textContent = ''
  $('toast').textContent = ''
  watching = false
  path = []
  hasWish = false
  released = false
  document.body.classList.remove('clean')
  document.body.classList.toggle('reunion', n === 0 || n === 9)
  area =
    n === 10
      ? rooftop(scene, bath.seat)
      : n === 9
        ? lobby(scene, solo)
        : n === 0
          ? reunion(scene, solo)
          : n === 1
            ? crush(scene, solo)
            : build(scene, n, solo)
  if (n !== 0 && rooms[n]) addRoomThermometer(area, n)
  reactions = roomReactions(id, me)
  if (area.breathe && !reducedMotion.matches) area.breathe(me, area.actors)
  heat = rooms[n] ? heatCycle() : null
  guests = []
  if (heat)
    area.root.traverse((o) => {
      if (o.sweat) guests.push(o)
    })
  me.sweat(0, 0, true)
  veil.hidden = !heat
  veil.classList.remove('seated')
  hemi.color.set(0xfff0da)
  sun.color.set(0xffead2)
  if (!heat) refract(camera, null, true)
  constrainCamera = cameraBounds(n, area)
  hemi.intensity =
    coolRooms[n] || n === 8 || n === 10 ? 1.07 : (themes[n]?.light ?? (n === 1 ? 1.3 : n === 0 ? 1.26 : 1.78))
  sun.intensity =
    coolRooms[n] || n === 8 || n === 10 ? 1.21 : themes[n] ? themes[n].light * 1.31 : n === 0 ? 1.68 : 1.86
  sun.position.set(4, 7, n === 0 ? -5 : 4)
  scene.background.set(n === 10 ? 0x0a1628 : n === 0 ? 0x39253f : 0x45231a)
  if (n !== 0 && shore) shore.move(0, 0)

  pos.set(
    n === 9
      ? -1.25
      : n === 1 || themes[n]
        ? innerWidth < innerHeight
          ? themes[n]
            ? -1.12
            : -0.77
          : -1.96
        : n === 0
          ? innerWidth < innerHeight
            ? -1.05
            : -1.32
          : n === 8
            ? innerWidth < innerHeight
              ? -1.12
              : -1.5
            : 0,
    0,
    n === 9 ? 2.12 : n === -1 ? 0.52 : n === 1 || themes[n] ? 1.19 : n === 0 ? 1.15 : coolRooms[n] && innerWidth < innerHeight ? 0.16 : 0.96,
  )
  if (entrance) {
    const [, x, z] = returning && entrances[from] ? entrances[from] : ['', 0, 22.6]
    pos.set(x, 0, z)
  }
  me.rotation.y = Math.PI
  yaw = entrance && returning && entrances[from] ? (Math.sign(pos.x) * Math.PI) / 2 : 0
  if (entrance && returning && entrances[from]) me.rotation.y = yaw + Math.PI
  pitch = entrance
    ? 0.148
    : n === 1 || themes[n]
      ? innerWidth < innerHeight
        ? 0.24
        : 0.159
      : n === 0 || n === 9 || n === 8
        ? 0.16
        : 0.2
  updateLocation()
  music()
  reset()
}
let inLobby = false
function updateLocation() {
  inLobby = id === 9 && pos.z > 4.18
  enterArea(inLobby ? -1 : id, solo)
  document.body.classList.toggle('hall', inLobby)
  document.body.classList.toggle('dusk', !inLobby)
  document.body.classList.toggle('blossom', id === 1)
  hemi.color.set(id === 12 ? 0xd8f5ff : 0xfffcf4)
  hemi.groundColor.set(id === 12 ? 0xb6deff : 0xc3b9aa)
  sun.color.set(
    id === 8 || id === 12
      ? 0xe2e8fa
      : (themes[id]?.sun ??
          (id === 1 ? 0xffeee1 : inLobby ? 0xfff6e6 : id === 0 ? 0xffdfbf : 0xffead2)),
  )
  tools()
  const board = $('roomBoard')
  if (id === 10) {
    board.hidden = false
    board.innerHTML = icon('door-open') + '고민방 나가기'
    board.onclick = () => go(-1)
  } else {
    board.hidden = !rooms[id]
    board.innerHTML = icon('notebook-pen') + '게시판 · 후기'
    board.onclick = () => {
      if (!rooms[id]) return
      mixer.hidden = true
      logEvent('board_open')
      show(rooms[id][0] + ' 싸우나', '<div id="boardRoot">게시판을 불러오는 중…</div>')
      window.dispatchEvent(
        new CustomEvent('xauna-board', {
          detail: { room: id, name: rooms[id][0], hz: rooms[id][1] },
        }),
      )
    }
  }
  const n = inLobby ? -1 : id
  $('where').innerHTML =
    '<span class="brand-pill"><img src="/sauna/x-auna-wordmark.png" alt="X-AUNA"></span>' +
    icon(
      n === -1 ? 'map-pin' : n === 10 ? 'waves' : n === 9 ? 'mail' : coolRooms[n]?.[3] || rooms[n]?.[3] || 'cup-soda',
    ) +
    (n === -1
      ? '로비'
      : rooms[n]
        ? rooms[n][0] + ' 싸우나 <small>' + rooms[n][1] + ' Hz</small>'
        : n === 9
          ? '익명 엽서'
          : n === 10
            ? '옥상 족욕탕'
            : coolRooms[n]?.[0] || '휴게실')
}
const popup = new Map([
  ['전체 지도', 'map_open'], ['안내도', 'plan_open'], ['손목키', 'wrist_open'],
  ['X-AUNA 이용 안내', 'help_open'], ['방마다 쉬어간 시간', 'rest_open'],
  ['익명 엽서', 'mailbox_open'], ['갈아입기', 'closet_open'], ['온기 상점', 'shop_open'],
  ['나의 사주', 'fortune_open'], ['미래의 X', 'future_open'], ['마음 보관함', 'memory_open'],
])
function show(title, content) {
  panel.setAttribute('aria-label', title)
  chat.close()
  reset()
  updateShop = null
  panel.classList.toggle('closet', title === '갈아입기' || title === '온기 상점')
  panel.innerHTML =
    '<div class="row"><h2><img class="host-icon" src="/sauna/mascot.svg" alt="">' +
    title +
    '</h2><button class="close" aria-label="닫기">' +
    icon('x') +
    '</button></div>' +
    content
  panel.querySelector('.close').onclick = () => panel.close()
  panel.showModal()
  logEvent(popup.get(title))
}
function talk() {
  show('카운터', '<div id="deskTalk"></div>')
  chatAtDesk(panel.querySelector('#deskTalk'), panel)
}
function help() {
  // A phone has no keyboard, so its guide leaves the keys out.
  const touch = matchMedia('(pointer: coarse)').matches
  show(
    'X-AUNA 이용 안내',
    (touch
      ? '<p>왼쪽 아래 동그라미를 밀면 걸어요.<br>화면을 밀면 주위가 보여요.<br>문을 누르면 문 앞까지 걸어가요. 입장 버튼으로 들어가세요.</p><p>안내도에서 장소를 고르면 걸어가요. 직접 움직이면 안내가 멈춰요.<br>전체 지도에서 방으로 바로 이동하거나 혼자 쉬기를 선택할 수 있어요.'
      : '<p>WASD · 방향키 · 왼쪽 조이스틱으로 걸어요.<br>화면을 드래그하면 시점을 돌릴 수 있어요.<br>문을 누르면 문 앞까지 걸어가요. E 또는 입장 버튼으로 들어가세요.</p><p>안내도(G)에서 장소를 고르면 걸어가요. 직접 움직이면 안내가 멈춰요.<br>전체 지도(M)에서 방으로 바로 이동하거나 혼자 쉬기를 선택할 수 있어요.') +
      ' 함께 쉬기에는 안내 캐릭터와 같은 서버의 방문자가 보여요.</p><button class="primary">둘러보기</button>',
  )
  panel.querySelector('.primary').onclick = () => panel.close()
}
function map() {
  navigation(false)
}
function plan() {
  navigation(true)
}
function navigation(walking) {
  wayfinding({
    panel,
    show,
    icon,
    id: inLobby ? -1 : id,
    pos,
    solo,
    walking,
    roof: () => {
      if (id === 10) {
        panel.close()
        chat.open()
      } else baths.open()
    },
    go,

    changeMode() {
      solo = !solo
      logEvent(solo ? 'mode_solo' : 'mode_together')
      go(inLobby ? -1 : id)
      notify(solo ? '혼자 쉬는 공간이에요' : '함께 쉬는 공간이에요')
    },
    walk({ x, z }, hallFromPostcards) {
      if (id === 10 && z === 0 && x === 0) {
        panel.close()
        sitBath()
        chat.open()
        return
      }
      if (inLobby || hallFromPostcards || id === 1) return walkTo(x, z)
      panel.close()
      if (sit) act()
      arrivalYaw = null
      if (id === 8 || id === 9) arrivalYaw = z > 3 ? Math.PI : 0
      if (id === 9 && Math.abs(x) > 3) arrivalYaw = -Math.sign(x) * 1.14
      path = route(pos, { x, z }, allowed)
      yaw = Math.atan2(pos.x - x, pos.z - z)
      pitch = 0.19
    },
  })
}
let arrivalYaw
function walkTo(x, z) {
  panel.close()
  if (sit) act()
  path = []
  if (id === 1) {
    // Approach the narrow window opening along its centre, clearing the stove on the left.
    const points = []
    if (pos.z > -5 && z < -7) points.push({ x: 0, z: -4.9 }, { x: 0, z: -7.3 })
    if (pos.z < -5 && z > -5)
      points.push({ x: 0, z: -7.3 }, { x: 0, z: -4.9 }, { x: -1.86, z: -2.6 })
    let start = pos
    for (const goal of [...points, { x, z }]) {
      const steps = route(start, goal, allowed)
      // Remove the grid search's diagonal detours wherever the straight segment is clear.
      for (let j = 0; j < steps.length; ) {
        let k = steps.length - 1
        while (k > j) {
          const end = steps[k],
            n = Math.ceil(Math.hypot(end.x - start.x, end.z - start.z) / 0.06)
          let clear = true
          for (let i = 1; i < n; i++)
            if (
              !allowed(start.x + ((end.x - start.x) * i) / n, start.z + ((end.z - start.z) * i) / n)
            ) {
              clear = false
              break
            }
          if (clear) break
          k--
        }
        start = steps[k]
        path.push(start)
        j = k + 1
      }
    }
  } else {
    const length = Math.ceil(Math.hypot(pos.x - x, pos.z - z) / 0.08)
    let clear = true
    for (let i = 1; i <= length; i++)
      if (!allowed(pos.x + ((x - pos.x) * i) / length, pos.z + ((z - pos.z) * i) / length)) {
        clear = false
        break
      }
    path = clear ? [{ x, z }] : route(pos, { x, z }, allowed)
    arrivalYaw = Math.abs(x) > 4 && z > 6 ? (-Math.sign(x) * Math.PI) / 2 : z > 25 ? Math.PI : 0
  }
  faceRoute(1)
  pitch = 0.16
}
function faceRoute(blend) {
  const next = id === 1 ? path[0] : path[Math.min(12, path.length - 1)]
  if (!next || Math.hypot(pos.x - next.x, pos.z - next.z) < 0.42) return
  const delta = Math.atan2(pos.x - next.x, pos.z - next.z) - yaw
  yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * blend
}
$('where').onclick = map
function fitting(store) {
  show(store ? '온기 상점' : '갈아입기', '')
  viewer ??= studio(renderer)
  viewer.model.dress(shirt, towel)
  viewer.model.setLook(look)
  viewer.model.accessorize(...rest.equipped)
  return fittingPanel(panel, viewer, store, dress, openShop)
}
function openShop(room = id, kind = 0) {
  const body = fitting(true)
  updateShop = shop({ body, viewer, rest, me, room: rooms[room] ? room : id, kind })
}
function dress() {
  const body = fitting(false)
  controls(body, viewer, shirt, towel, wear, rest, openShop, changeLook)
}
function end() {
  show(
    '오늘의 싸우나',
    rest.summary() +
      '<div class="row"><button id="rest">휴게실</button><button id="exit">로비로</button></div>',
  )
  if (id !== 9) {
    const b = document.createElement('button')
    b.className = 'primary'
    b.textContent = '익명 엽서 보러 가기'
    b.onclick = () => go(9)
    panel.append(b)
  }
  const checkout = document.createElement('button')
  checkout.className = 'keyLink checkout'
  checkout.textContent = '손목키 반납하고 나가기'
  checkout.onclick = () => visitPanel(panel, keyNumber, show, true)
  panel.append(checkout)
  $('rest').onclick = () => go(8)
  $('exit').onclick = () => go(-1, true)
}
function pour() {
  show(
    themes[id]?.prompt ?? (id === 1 ? '몰래 담은 마음' : '소원 담기'),
    id === 1
      ? '<form><p>말하지 못한 마음을 벚꽃에 담아보세요.<br>나에게만 보여요.</p><input maxlength="42" placeholder="내일은 먼저 인사하고 싶어" aria-label="마음"><button class="primary">물 붓기</button></form>'
      : '<form><p>뜨거운 돌 위에 소원을 부어보세요.<br>소원은 나에게만 보여요.</p><input maxlength="42" placeholder="다시 만나고 싶어" aria-label="소원"><button class="primary">소원 붓기</button></form>',
  )
  if (themes[id]) {
    panel.querySelector('input').placeholder = themes[id].example
    panel.querySelector('p').innerHTML = themes[id].invitation + '<br>나에게만 보여요.'
    panel.querySelector('form button').textContent = '물 붓기'
  }
  panel.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    logEvent('wish_pour')
    $('wish').textContent = panel.querySelector('input').value
    panel.close()
    let a = Math.atan2(pos.x, pos.z + 1)
    if (id === 1 || themes[id]) a = -1.24
    else if (id === 0 && pos.z > -0.5) a = -1.24
    const radius = id === 1 || themes[id] || (id === 0 && pos.z > -0.5) ? 1.91 : 1.44
    pos.set(radius * Math.sin(a), 0, radius * Math.cos(a) - 1)
    me.rotation.y = a + Math.PI - (id === 0 || id === 1 || themes[id] ? 0.92 : 0)
    yaw = a
    pitch = 0.21
    if (id === 0) {
      hasWish = true
      released = false
    }
    pourEnd = performance.now() + 5500
    hiss()
  }
}
// Both clients derive the seat surface from the same synced world coordinates.
function seatHeight(x, z) {
  if (id === 9) return z < 0 ? 0.566 : 0.548
  if (id === 0) return z < -4 ? 0.565 : 0.566
  return id === 1 && z < -9.8 ? 0.548 : 0.555
}
let standingYaw, standingPitch
const friends = snackFriends(me, others, panel, show, (packet) => {
  if (ws?.readyState === 1) ws.send(JSON.stringify(packet))
}, notify)
function startSnack(egg) {
  logEvent(egg ? 'egg_eat' : 'sikhye_drink')
  eatingEgg = egg
  snackStart = performance.now()
  snackFacing = me.rotation.y
  if (inLobby && arrivalYaw != null) {
    yaw = arrivalYaw
    arrivalYaw = null
  }
}
function drinkAlone() {
  startSnack(false)
  notify('시원한 식혜 한 모금!')
  drinkSound.currentTime = 0
  if (!quiet) drinkSound.play().catch(() => {})
}
function act() {
  if (friends.busy() || panel.open) return
  path = []
  if (sit) {
    sit = false
    if (id === 10) {
      pos.set(area.place.x * 1.51, 0, area.place.z * 1.51)
      yaw = area.place.angle
      pitch = 0.25
      return
    }
    yaw = standingYaw
    pitch = standingPitch
    if (watching) {
      watching = false
      if (id === 9) pos.set(pos.x, 0, -2.18)
      else if (id === 8) pos.set(0, 0, -3.35)
      else pos.set(0, 0, -5.74)
      return
    }
    if (id === 1 && pos.z < -9.8) {
      // The bath is in front of the sitter. Stand on the dry walkway behind it.
      pos.z = -9.26
      return
    }
    pos.addScaledVector(new T.Vector3(Math.sin(me.rotation.y), 0, Math.cos(me.rotation.y)), 0.79)
    return
  }
  if (!target) return id === 0 || id === 8 || id === 9 ? plan() : map()
  let { target: v, x, z, angle } = target
  if (v === 'play') return area.play(quiet ? null : ctx, master)
  if (v === 'bath') {
    sitBath()
    chat.open()
    return
  }
  if (typeof v === 'number') return go(v, true)
  if (['read', 'write', 'outbox'].includes(v)) return letters[v]()
  if (v === 'bell') {
    area.ring(hasWish)
    if (hasWish) {
      released = performance.now() + 18000
      hasWish = false
      yaw = -0.29
      pitch = 0.105
    }
    if (quiet) notify('소리를 켜면 풍경 소리도 들려요')
    shore?.ring()
    return
  }
  if (v === 'sit' || v === 'night' || v === 'soak' || v === 'sea' || v === 'sunset') {
    standingYaw = yaw
    standingPitch = pitch
    sit = true
    watching = v === 'sunset' || v === 'sea' || v === 'night'
    if (v === 'soak') {
      me.rotation.y = Math.PI
      pos.set(x, 0, -10.12)
      yaw = 0
      pitch = 0.18
      return
    }
    if (watching) {
      me.rotation.y = Math.PI
      if (v === 'sea') pos.set(x, 0, -3.12)
      else if (id === 8) pos.set(0, 0, -4.2)
      else pos.set(0, 0, -6.55)
      yaw = 0
      pitch = id === 8 ? -0.034 : 0
      return
    }
    // Aim side seats toward the view while keeping each seat anchor fixed.
    const inward =
      themes[id] || id === 8
        ? Math.sign(angle) * (z > 0 ? 0.82 : z === 0 ? 0.54 : 0.16)
        : (id === 0 || id === 1) && z > 0
          ? Math.sign(angle) * 0.54
          : 0
    me.rotation.y = angle + inward
    const depth = id === 0 ? 0.51 : id === 9 ? 0.43 : 0.41
    pos.set(x - Math.sin(angle) * depth, 0, z - Math.cos(angle) * depth)
    yaw = me.rotation.y + Math.PI
    pitch = 0
  } else if (v === 'egg') {
    if (performance.now() - snackStart < (eatingEgg ? eggSeconds : sipSeconds) * 1000) return
    eggGame(panel, show, (level) => {
      if (quiet || !ctx) return
      if (level > 0) {
        eggSound.currentTime = 0
        eggSound.play().catch(() => {})
      }
      const osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        t = ctx.currentTime
      osc.frequency.setValueAtTime([135, 440, 554, 659][level], t)
      osc.frequency.exponentialRampToValueAtTime(level === 3 ? 988 : 90, t + 0.11)
      gain.gain.setValueAtTime(0.19, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16)
      osc.connect(gain).connect(master)
      osc.start(t)
      osc.stop(t + 0.17)
    }, () => {
      startSnack(true)
      notify('양머리에 톡! 한입 냠냠.')
    }, friends.options(area.actors.find(o => o.snackHost)))
  } else if (v === 'drink') {
    if (performance.now() - snackStart < sipSeconds * 1000) return
    const choices = friends.options(area.actors.find(o => o.snackHost), 'cheers')
    if (!choices.length) return drinkAlone()
    show('시원한 식혜 한 잔', '<p>누구랑 마실까요?</p>')
    for (const [key, label, run] of [...choices, ['drinkAlone', '혼자 마시기', drinkAlone]]) {
      const button = document.createElement('button')
      button.id = key
      button.textContent = label
      if (key === choices[0][0]) button.className = 'primary'
      button.onclick = () => {
        panel.close()
        run()
      }
      panel.append(button)
    }
  } else ({ dress, pour, end, talk })[v]()
}
action.onclick = act
$('benchMail').onclick = letters.read
function reset() {
  keys = {}
  jx = jz = 0
  stick.firstElementChild.style.transform = 'none'
}
window.onblur = reset
window.onkeydown = (e) => {
  if (!mixer.hidden && e.code === 'Escape') {
    mixer.hidden = true
    return
  }
  if (mixer.contains(e.target) && !mixer.hidden && e.code.startsWith('Arrow')) return
  if (e.target === keyButton && (e.code === 'Space' || e.code === 'Enter')) return
  if (panel.open || e.repeat || e.isComposing || chat.key(e)) return
  if ((id === 9 || id === 0 || id === 1 || themes[id]) && e.code === 'KeyH') {
    document.body.classList.toggle('clean')
    return
  }
  keys[e.code] = true
  if (e.code === 'KeyE' || e.code === 'Space') {
    e.preventDefault()
    act()
  }
  if (e.code === 'KeyM') map()
  if (e.code === 'KeyG') plan()
  if (e.code === 'Escape' && id !== -1) end()
}
window.onkeyup = (e) => (keys[e.code] = false)
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId)
  joystick(e)
}
function joystick(e) {
  let r = stick.getBoundingClientRect(),
    x = e.clientX - r.left - r.width / 2,
    z = e.clientY - r.top - r.height / 2,
    l = Math.max(r.width * 0.31, Math.hypot(x, z))
  jx = x / l
  jz = z / l
  stick.firstElementChild.style.transform =
    'translate(' + jx * r.width * 0.24 + 'px,' + jz * r.width * 0.24 + 'px)'
}
stick.onpointermove = (e) => {
  if (stick.hasPointerCapture(e.pointerId)) joystick(e)
}
stick.onlostpointercapture = reset
let px, py, tapOrigin
world.onpointerdown = (e) => {
  chat.close()
  world.setPointerCapture(e.pointerId)
  tapOrigin = { x: e.clientX, y: e.clientY }
  px = e.clientX
  py = e.clientY
}
world.onpointerup = (e) => {
  if (!tapOrigin || !inLobby || sit || panel.open) return
  tapOrigin = null
  const ray = new T.Raycaster()
  ray.setFromCamera(
    new T.Vector2((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight),
    camera,
  )
  const dest = doorAt(ray.ray)
  if (dest) walkTo(dest.x, dest.z)
}
world.onpointermove = (e) => {
  if (!world.hasPointerCapture(e.pointerId)) return
  if (tapOrigin && Math.hypot(e.clientX - tapOrigin.x, e.clientY - tapOrigin.y) > 7)
    tapOrigin = null
  lookedAt = performance.now()
  yaw -= (e.clientX - px) * 0.006
  pitch = T.MathUtils.clamp(
    pitch + (e.clientY - py) * 0.003,
    sit ? -0.95 : 0.045,
    sit ? 1.15 : 0.72,
  )
  px = e.clientX
  py = e.clientY
}
function connect() {
  ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/sauna')
  ws.onclose = () => {
    friends.clear()
    chat.disconnect()
    if (id === 10) {
      go(-1)
      notify('연결이 끊겨 고민방에서 나왔어요.')
    } else baths.receive({ error: '서버 연결이 끊겼어요. 잠시 후 새로고침해 주세요.' })
    setTimeout(connect, 2200)
  }
  ws.onmessage = (e) => {
    const packet = JSON.parse(e.data)
    if (packet.type) {
      if (packet.type === 'egg' || packet.type === 'cheers') friends.receive(packet, (id !== 9 && id !== 8) || solo || sit || performance.now() - snackStart < (eatingEgg ? eggSeconds : sipSeconds) * 1000)
      else if (['postcard', 'refreshCards'].includes(packet.type)) letters.receive(packet)
      else if (packet.type === 'bath' && packet.kicked) {
        if (id === 10) {
          go(-1)
          notify('방장이 내보내서 로비로 돌아왔어요.')
        }
      } else if (packet.type === 'bath') baths.receive(packet)
      else chat.receive(packet)
      return
    }
    let { id: k, a, gone } = packet,
      o = others.get(k)
    if (gone || !a || solo || a[0] !== id) {
      if (o) {
        dispose(o)
        others.delete(k)
      }
      return
    }
    if (!o) {
      o = avatar(scene)
      others.set(k, o)
      o.position.set(a[1], 0, a[2])
    }
    o.data = a
    o.last = performance.now()
    o.dress(a[4], a[5])
    o.setLook(a[10] ?? a[4] % 2)
    o.accessorize(a[8], a[9])
  }
}
connect()
function allowed(x, z) {
  return (
    Math.abs(x) < area.w - 0.33 &&
    z < area.d - 0.79 &&
    z > -(area.north ?? area.d) + 0.33 &&
    (id !== 0 || z < 4.24) &&
    (id !== 9 || (z > -3.67 && z < 25.98 && (z > 4.36 || Math.abs(x) < 5.65))) &&
    !area.obstacles.some(
      ([a, b, c, d]) => x > a - 0.21 && x < b + 0.21 && z > c - 0.21 && z < d + 0.21,
    ) &&
    (id === 10
      ? Math.hypot(x, z) > 2.84
      : id === 9
        ? Math.hypot(x, z + 0.43) > 1.39
        : id === -1 ||
          !!coolRooms[id] ||
          Math.hypot(x, z + 1) > (id === 8 ? 1.48 : id === 1 || themes[id] ? 1.35 : 1.14))
  )
}
let overview = 0,
  cinematic = 0,
  previous = 0,
  lastText = ''
function frame(now) {
  const elapsed = Math.min(0.25, (now - previous) / 1000)
  let dt = Math.min(0.05, elapsed),
    t = now / 1000
  previous = now
  let x = jx + !!(keys.KeyD || keys.ArrowRight) - !!(keys.KeyA || keys.ArrowLeft),
    z = jz + !!(keys.KeyS || keys.ArrowDown) - !!(keys.KeyW || keys.ArrowUp)
  let stepLimit = Infinity
  if (x || z || panel.open) {
    path = []
    arrivalYaw = null
  }
  if (path.length) {
    if (id === 9 || id === 8 || id === 1) faceRoute(1 - Math.exp(-dt * 4))
    let p = path[0],
      dx = p.x - pos.x,
      dz = p.z - pos.z,
      d = Math.hypot(dx, dz)
    if (d < 0.065) {
      path.shift()
      if ((id === 9 || id === 8) && !path.length && arrivalYaw != null) {
        yaw = arrivalYaw
        pitch = 0.12
        me.rotation.y = yaw + Math.PI
        arrivalYaw = null
      }
      if (id === 1 && !path.length) {
        yaw = 0
        me.rotation.y = Math.PI
        pitch = pos.z < -7 ? 0.16 : 0.159
      }
    }
    if (d > 0.015) {
      stepLimit = d
      let a = Math.atan2(dx, dz) - yaw
      x = Math.sin(a)
      z = Math.cos(a)
    }
  }
  let speed = Math.hypot(x, z),
    pouring = now < pourEnd
  if (speed > 0.05 && !panel.open) {
    if (sit) act()
    pourEnd = 0
    drinkSound.pause()
    let a = yaw + Math.atan2(x, z),
      step = Math.min(stepLimit, dt * 3.2 * Math.min(1, speed))
    let nx = pos.x + Math.sin(a) * step,
      nz = pos.z + Math.cos(a) * step
    if (path.length && !allowed(nx, pos.z) && !allowed(pos.x, nz)) path = []
    if (allowed(nx, pos.z)) pos.x = nx
    if (allowed(pos.x, nz)) pos.z = nz
    me.rotation.y +=
      Math.atan2(Math.sin(a - me.rotation.y), Math.cos(a - me.rotation.y)) * (1 - Math.exp(-dt * 11))
  }
  // Routes steer the view themselves, and a manual look wins for a second after the drag.
  yaw += chase.update(pos, yaw, dt, !path.length && now - lookedAt > 1000, sit)
  if (!sit && !pouring && !path.length) {
    const push = nudge(pos, [...area.actors, ...others.values()], dt)
    const { x: fromX, z: fromZ } = pos
    if (push.x && allowed(pos.x + push.x, pos.z)) pos.x += push.x
    if (push.z && allowed(pos.x, pos.z + push.z)) pos.z += push.z
    chase.shift(pos.x - fromX, pos.z - fromZ)
  }
  if (id === 9 && pos.z > 4.18 !== inLobby) updateLocation()
  const duration = eatingEgg ? eggSeconds : sipSeconds
  let elapsedSnack = Math.max(0, (now - snackStart) / 1000)
  if (speed > 0.05 || sit || panel.open || elapsedSnack >= duration) {
    snackStart = -Infinity
    elapsedSnack = 0
  }
  const pair = friends.frame(now, speed > 0.05 || sit)
  const eggTime = pair?.type === 'egg' ? pair.time : eatingEgg ? elapsedSnack : 0
  if (pair?.type === 'cheers' && !quiet && ctx && !reducedMotion.matches) {
    for (const [beat, hz] of [[1.04, 1460], [1.07, 2180], [2.34, 420], [2.89, 420]]) {
      if (pair.time < beat || pair.time - elapsed >= beat) continue
      const tone = ctx.createOscillator(), gain = ctx.createGain(), at = ctx.currentTime
      tone.frequency.setValueAtTime(hz, at)
      if (beat > 2) tone.frequency.exponentialRampToValueAtTime(235, at + 0.09)
      gain.gain.setValueAtTime(0.075, at)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.22)
      tone.connect(gain).connect(master)
      tone.start(at)
      tone.stop(at + 0.23)
    }
  }
  const drink = eatingEgg ? 0 : elapsedSnack
  // Trigger short shell and bite sounds only while the gesture is still active.
  if (eggTime && !quiet && ctx) {
    for (const beat of pair ? shareBeats : [1.09, 2.33, 3.14]) {
      if (eggTime < beat || eggTime - elapsed >= beat) continue
      const osc = ctx.createOscillator(), gain = ctx.createGain(), at = ctx.currentTime
      osc.type = beat < 2 ? 'triangle' : 'sine'
      osc.frequency.setValueAtTime(beat < 2 ? 980 : 390, at)
      osc.frequency.exponentialRampToValueAtTime(130, at + 0.085)
      gain.gain.setValueAtTime(0.14, at)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.12)
      osc.connect(gain).connect(master)
      osc.start(at)
      osc.stop(at + 0.13)
    }
  }
  const focusTarget = elapsedSnack ? T.MathUtils.smoothstep(elapsedSnack, 0, .66) * (1 - T.MathUtils.smoothstep(elapsedSnack, duration - .85, duration - .06)) : 0
  snackFocus = reducedMotion.matches ? 0 : T.MathUtils.damp(snackFocus, focusTarget, 13, elapsed)
  if (elapsedSnack && !reducedMotion.matches) {
    const angle = yaw + (eatingEgg ? -0.19 : 0.27) - snackFacing
    const turn =
      T.MathUtils.smoothstep(elapsedSnack, 0, 0.57) * (1 - T.MathUtils.smoothstep(elapsedSnack, duration - .64, duration - .02))
    me.rotation.y = snackFacing + Math.atan2(Math.sin(angle), Math.cos(angle)) * turn
  }
  me.pose(t, Math.min(1, speed), sit, now < pourEnd - 2250, seatHeight(pos.x, pos.z))
  ladle.visible = stream.visible = now < pourEnd - 2250
  if (stream.visible) {
    me.hand.rotation.x = -2.01 + 0.08 * Math.sin((pourEnd - now) * 0.003)
    ladle.position.copy(me.hand.localToWorld(new T.Vector3(0, -0.345, 0)))
    ladle.rotation.set(-0.59, Math.atan2(-ladle.position.x, -1 - ladle.position.z), 0, 'YXZ')
    cup.rotation.x = 1.61 + 0.12 * Math.sin(t * 4)
    let v = cup.localToWorld(new T.Vector3(0, 0.078, 0.14))
    stream.children.forEach((q, j) => {
      let f = (j / stream.children.length + t * 2) % 1
      q.position.copy(v)
      q.position.x *= 1 - 0.74 * f
      q.position.x += Math.sin(j * 13 + t * 21) * f * f * 0.023
      q.position.z += (-1 - v.z) * 0.74 * f
      q.position.y += (1.13 - v.y) * f * f + 0.05 * Math.sin(Math.PI * f)
    })
  }
  if (!pouring) $('wish').textContent = ''
  let nearest = null,
    dist = Infinity
  for (let q of area.zones) {
    let l = Math.hypot(q.x - pos.x, q.z - pos.z)
    if (l < q.r && l < dist) {
      nearest = q
      dist = l
    }
  }
  target = nearest
  let txt = sit
    ? '일어나기'
    : target?.label || (id === 0 || id === 8 || id === 9 ? '안내도' : '지도')
  if (id === 0 && target?.target === 'bell' && hasWish) txt = '등불 띄우기'
  if (txt !== action.textContent)
    action.innerHTML = icon(sit ? 'footprints' : target?.icon || 'map') + txt
  rest.tick()
  let info =
    id === -1
      ? t < 9 && innerWidth > 720
        ? 'WASD 이동　·　드래그 시점　·　E 선택'
        : ''
      : solo
        ? '혼자 쉬기'
        : '함께 쉬기'
  if (id === 0 && sit) info = watching ? '바다 벤치' : ''
  if (id === 0 && !sit) {
    let hint = path.length
      ? '이동 중'
      : now < pourEnd
        ? '639 Hz'
        : hasWish
          ? innerWidth < 580
            ? '안내도에서 풍경 선택'
            : '안내도에서 풍경을 찾아가세요'
          : released > now
            ? '바다 위 두 등불'
            : pos.z < -4
              ? '테라스'
              : ''
    info = hint
  }
  if (id === 9 && inLobby)
    info = path.length
      ? '이동 중'
      : target?.target >= 0 && rooms[target.target]
        ? rooms[target.target][1] + ' Hz'
        : coolRooms[target?.target]?.[1] || ''
  else if (id === 9) info = watching ? '바다 벤치' : path.length ? '이동 중' : ''
  if (themes[id]) info = ''
  if (id === 10) info = ''
  if (id === 8) info = path.length ? '이동 중' : ''
  if (id === 1) info = path.length ? '이동 중' : pos.z < -6.8 ? '족욕탕' : ''
  $('benchMail').hidden = !(id === 9 && watching)
  if (lastText !== info) {
    $('bottom').classList.toggle('clockOnly', !info && !!rooms[id])
    $('bottom').textContent = info
    if (rooms[id]) $('bottom').append(rest.button)
    lastText = info
  }
  if (now - lastSend > 85 && ws.readyState === 1) {
    ws.send(
      JSON.stringify(
        solo
          ? [-2, (inLobby ? 13 : id) + 1, 0, 0, 0, 0, 0, 0]
          : [id, pos.x, pos.z, me.rotation.y, shirt, towel, +sit, +pouring, ...rest.equipped, look, ...(eggTime && !pair ? [0, eggTime] : drink ? [drink] : [])],
      ),
    )
    lastSend = now
  }
  for (let [k, o] of others) {
    let [n, xx, zz, r, , , s, p] = o.data
    if (solo || id !== n || now - o.last > 4000) {
      dispose(o)
      others.delete(k)
      continue
    }
    let dest = new T.Vector3(xx, 0, zz)
    o.pose(t, Math.min(1, o.position.distanceTo(dest) * 3), s, p, seatHeight(xx, zz))
    o.position.lerp(dest, s ? 1 : Math.min(dt * 11, 1))
    o.rotation.y = r
    pouring ||= !!p
  }

  const centre = inLobby && Math.hypot(pos.x, pos.z - hubZ) < 1.55
  const survey =
    centre &&
    !sit &&
    !path.length &&
    speed < 0.05 &&
    Math.cos(yaw) > 0.998 &&
    pitch < 0.21 &&
    innerWidth / innerHeight > 1.24
  overview += ((survey ? 1 : 0) - overview) * (1 - Math.exp(-dt * 5))
  if (stick.hidden !== sit) stick.hidden = sit
  let view = yaw
  if (sit) {
    // Keep the eye point stable while the seated head idles and the player looks around.
    camera.position.set(
      pos.x + 0.22 * Math.sin(me.rotation.y),
      seatHeight(pos.x, pos.z) + 0.85,
      pos.z + 0.22 * Math.cos(me.rotation.y),
    )
  } else {
    let portrait = innerWidth < innerHeight
    let distance = portrait ? 3.15 : 3.74
    cinematic += ((now < pourEnd ? 1 : 0) - cinematic) * (1 - Math.exp(-dt * 7))
    if (coolRooms[id] && portrait) distance += 1.06
    if (id === 10) distance += 1.4
    if (id === 8) distance += portrait ? 1.46 : 0.72
    if (id === 9)
      distance += T.MathUtils.lerp(
        portrait ? 1.26 : 2.13,
        portrait ? 1.74 : 0.7,
        T.MathUtils.smoothstep(pos.z, 3, 8),
      )
    if (inLobby)
      distance +=
        (portrait ? 2.4 : 2.65) *
        T.MathUtils.smoothstep(pos.z, 17, 22.5) *
        Math.max(0, Math.cos(yaw)) ** 4
    if (inLobby)
      distance += 1.6 * T.MathUtils.smoothstep(Math.abs(pos.x), 3.5, 6) * Math.abs(Math.sin(yaw))
    if (id === 1 || themes[id]) {
      distance += portrait ? 1.64 + cinematic * 1.1 : 0.52
      if (id === 1) distance -= (portrait ? 1.93 : 1.59) * T.MathUtils.smoothstep(-pos.z, 7, 9.1)
    }
    if (id === 0) {
      // Keep the ladle, stones and towel in frame as the camera arcs on phones.
      distance += (portrait ? 0.46 : 0.44) + cinematic * (portrait ? 1.68 : 0.45)
    }
    view = yaw + cinematic * (id === 1 || themes[id] ? 1.24 : id === 0 ? 1.55 : 1.14)
    let offset =
      id === -1
        ? 0
        : (portrait
            ? id === 0
              ? 0.4
              : 0.5
            : id === 1 || themes[id] || id === 0 || id === 9
              ? 1.26
              : 1.01) *
          (1 - cinematic)
    if (coolRooms[id] && portrait) offset = 0.46
    if (id === 11) offset *= -1
    if (id === 10) offset = portrait ? 0.74 : 1.8
    if (id === 8) offset = portrait ? 0.67 : 1.49
    if (id === 9) offset *= 1 - 0.72 * T.MathUtils.smoothstep(pos.z, 3, 8)
    if (inLobby) offset = (portrait ? 0.35 : 0.84) * (1 - T.MathUtils.smoothstep(pos.z, 18, 22.5))
    if (id === 1 || themes[id])
      offset =
        (portrait ? (themes[id] ? 0.67 : 0.56) : 1.76) *
        (1 - cinematic) *
        (1 - 0.57 * T.MathUtils.smoothstep(-pos.z, 7, 9.1))
    if (id === 0 && pos.z < -4) offset *= 0.86
    if (snackFocus > .001) {
      distance = T.MathUtils.lerp(distance, portrait ? 2.25 : 2.96, snackFocus)
      offset *= 1 - snackFocus
    }
    let focus = cinematic * (rooms[id] && portrait ? 0.96 : 1.16)
    let fx = chase.focus.x + offset * Math.cos(yaw) - focus * Math.sin(yaw),
      fz = chase.focus.z - offset * Math.sin(yaw) - focus * Math.cos(yaw)
    camera.position.set(
      fx + distance * Math.sin(view),
      1.08 + distance * Math.tan(pitch + 0.076) + (id === 0 ? 0.21 : 0),
      fz + distance * Math.cos(view),
    )
  }
  let angle = pitch
  if (inLobby && overview > 0.001 && !sit) {
    camera.position.x *= 1 - overview
    camera.position.y = T.MathUtils.lerp(camera.position.y, 4.19, overview)
    camera.position.z = T.MathUtils.lerp(camera.position.z, 25.95, overview)
    angle = T.MathUtils.lerp(pitch, 0.158, overview)
  }
  const sharedView = !sit && (!!coolRooms[id] || id === 10 || id === 8 || (id === 9 && !inLobby))
  const portraitFov = sharedView
    ? 79
    : rooms[id] && !sit
      ? (themes[id] ? 81 : 72) + 5 * cinematic
      : 68
  const fov =
    (innerWidth < innerHeight
      ? portraitFov
      : sharedView || (themes[id] && !sit)
        ? 57
        : id === 0 && !sit
          ? 55
          : 51) + (sit ? 0 : 14 * overview)
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
  me.visible = constrainCamera(camera.position, pos, dt, sit)
  camera.rotation.set(-angle, view, 0, 'YXZ')

  camera.userData.seated = sit
  camera.userData.watching = watching
  camera.userData.x = pos.x
  camera.userData.z = pos.z
  camera.userData.still = reducedMotion.matches
  if (heat) {
    const still = camera.userData.still
    const resting = sit && !watching
    const state = heat(id, pos.x, pos.z, pouring, elapsed, resting, still)
    const glow = state.radiant * (id === 6 ? 0.6 : 1)
    hemi.color.setRGB(1 + 0.16 * glow, 0.87 - 0.12 * glow, 0.7 - 0.22 * glow)
    sun.color.setRGB(1 + 0.13 * glow, 0.823 - 0.09 * glow, 0.644 - 0.16 * glow)
    const glowLevel = glow.toFixed(2)
    if (veil.style.getPropertyValue('--radiant') !== glowLevel)
      veil.style.setProperty('--radiant', glowLevel)
    refract(camera, state, still)
    me.sweat(t, state.skin, still)
    for (const guest of guests) {
      guest.heatLevel = 0.63 + 0.25 * state.steam
      guest.sweat(t + (guest.id % 17), guest.heatLevel, still)
    }
    for (const guest of others.values()) {
      guest.heat ??= heatCycle()
      const other = guest.heat(id, guest.position.x, guest.position.z, pouring, elapsed)
      guest.heatLevel = other.skin
      guest.sweat(t + (guest.id % 17), other.skin, still)
    }
    veil.style.opacity = state.warmth.toFixed(2)
    veil.classList.toggle('seated', resting && state.indoor > 0)
    camera.userData.heat = state
  }
  for (let f of area.updates) f(t, pouring, view, camera)
  const restorePair = pair && stageSnack(pair, camera, area.actors.find(o => o.snackHost), reducedMotion.matches, id)
  if (pair) me.visible = true
  reactions.update(
    t, view, reducedMotion.matches,
    [me, ...(heat ? guests : area.actors), ...others.values()],
    drink, heat ? camera.userData.heat.skin : 0, pair ? 0 : eggTime, pair,
  )
  if ((id === 0 || id === 9 || id === 1) && shore && !quiet) {
    let mix =
      id === 9
        ? watching
          ? 1
          : 0.44 * (1 - T.MathUtils.smoothstep(pos.z, 4, 14))
        : id === 1
          ? T.MathUtils.smoothstep(-pos.z, 4.2, 8.8)
          : T.MathUtils.smoothstep(-pos.z, 1, 6)
    shore.move(t, 0.12 + 0.88 * mix)
    track?.shore(mix)
  }
  for (let actor of [...area.actors, ...others.values()])
    actor.visible = !insideActor(camera.position, actor.position)
  if (panel.open && panel.classList.contains('closet')) {
    updateShop?.()
    viewer.render(renderer, t)
  } else {
    renderer.render(scene, camera)
    chat.project(camera, me, others)
  }
  restorePair?.()
  requestAnimationFrame(frame)
}
function openRoom() {
  if (location.hash === '#hall') {
    go(-1)
    pos.set(0, 0, hubZ)
    if (camera.aspect > 1.24) overview = 1
    return
  }
  if (location.hash === '#egg' || location.hash === '#cheers') {
    go(-1)
    const counter = stops.find((stop) => stop.title === (location.hash === '#cheers' ? '식혜' : '계란까기'))
    pos.set(counter.x, 0, counter.z)
    yaw = -Math.PI / 2
    me.rotation.y = Math.PI / 2
    pitch = 0.16
    return
  }
  const index = location.hash === '#hinoki' ? 11 : location.hash === '#ice' ? 12 : rooms.findIndex(([, hz]) => '#' + hz === location.hash)
  go(location.hash === '#lounge' ? 8 : ['#postcards', '#maru'].includes(location.hash) ? 9 : index)
}
addEventListener('hashchange', openRoom)
openRoom()
requestAnimationFrame(frame)
$('load').remove()
