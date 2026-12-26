import * as T from '/sauna/three.js'
import { avatar } from './art.js'
import { colors, sets, towels } from './costumes.js'
import { designs, products } from './accessories.js'
import { fittingRoom, thumbnails } from './fitting.js'

export function studio(renderer) {
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.01, 30)
  scene.background = new T.Color('#c4b6a1')
  const key = new T.DirectionalLight(0xfff4e8, 1.82)
  key.position.set(-4, 5, 4)
  const rim = new T.DirectionalLight(0xffce93, 2.17)
  rim.position.set(1, 3, -4)
  scene.add(key, rim, new T.HemisphereLight(0xfffcf3, 0xdbc7b2, 1.49))
  fittingRoom(scene)
  const model = avatar(scene)
  const images = thumbnails(renderer, model)
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  let angle = 0.22,
    spin = angle,
    zoom = false,
    stage
  function render(renderer, t) {
    const w = stage.clientWidth,
      h = stage.clientHeight
    if (!w || !h) return
    const scale = Math.max((zoom ? 1.88 : 2.98) / h, (zoom ? 1.52 : 2.07) / w)
    camera.top = (h * scale) / 2
    camera.bottom = camera.top - innerHeight * scale
    camera.left = (-w * scale) / 2
    camera.right = camera.left + innerWidth * scale
    const focus = zoom ? 0.985 + 0.205 * Math.cos(spin) : 0.754
    camera.position.set(0, focus + 0.78, 5)
    camera.lookAt(0, focus, 0)
    camera.updateProjectionMatrix()
    model.pose(still.matches ? 0 : t, 0, false, false)
    spin += (angle - spin) * (still.matches ? 1 : 0.2)
    model.rotation.y = spin
    renderer.render(scene, camera)
  }
  function bind(el) {
    stage = el
    angle = spin = 0.22
    zoom = false
    const drag = stage.querySelector('.rotateModel')
    let start = 0
    drag.onpointerdown = (e) => {
      drag.setPointerCapture(e.pointerId)
      start = e.clientX
    }
    drag.onpointermove = (e) => {
      if (!drag.hasPointerCapture(e.pointerId)) return
      angle += ((e.clientX - start) * 6) / stage.clientWidth
      start = e.clientX
      spin = angle
    }
    const turn = () => {
      angle += Math.PI
    }
    drag.onkeydown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        angle += e.key === 'ArrowRight' ? Math.PI / 6 : -Math.PI / 6
      } else if (e.key === 'Enter' || e.key === ' ') turn()
    }
    stage.querySelector('#turn').onclick = turn
    const detail = stage.querySelector('#detail')
    detail.onclick = () => {
      zoom = !zoom
      detail.setAttribute('aria-pressed', zoom)
      detail.querySelector('span').textContent = zoom ? '전체 보기' : '확대'
    }
  }
  return {
    render,
    model,
    bind,
    images,
    face(back) {
      angle = back ? Math.PI - 0.24 : 0.29
    },
  }
}

export function fittingPanel(panel, viewer, store, dress, openShop) {
  const close = panel.querySelector('.close')
  panel.innerHTML = `<div class="fitting">
    <img class="studioLogo" src="/sauna/x-auna-wordmark.png" alt="X-AUNA">
    <div class="rotateModel" tabindex="0" role="group" aria-label="캐릭터 미리보기. 드래그하거나 좌우 방향키로 회전"></div>
    <div class="viewTools">
      <button id="turn"><svg viewBox="0 0 24 24"><path d="M8 9H3V4m0 5c2-3 5-4 9-4 6 0 10 3 10 7s-4 7-10 7c-5 0-9-2-10-5"/></svg>돌려보기</button>
      <button id="detail" aria-pressed="false"><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/></svg><span>확대</span></button>
    </div>
  </div>
  <section class="cabinet">
    <nav aria-label="꾸미기 메뉴">
      <button id="wardrobe" aria-pressed="${!store}">꾸미기</button>
      <button id="visitShop" aria-pressed="${store}">온기 상점</button>
    </nav>
    <div class="cabinetBody"></div>
  </section>`
  const nav = panel.querySelector('nav')
  nav.append(close)
  const current = nav.querySelector('[aria-pressed="true"]')
  current.focus({ preventScroll: true })
  nav.querySelector('#visitShop').onclick = () => {
    if (!store) openShop()
  }
  nav.querySelector('#wardrobe').onclick = () => {
    if (store) dress()
  }
  viewer.bind(panel.querySelector('.fitting'))
  return panel.querySelector('.cabinetBody')
}

export function controls(body, viewer, shirt, towel, save, rest, openShop, changeLook) {
  const row = (which, values) =>
    values
      .map(
        (_, j) =>
          `<button class="fabric" data-k="${which}" data-j="${j}" aria-label="${colors[j]} ${which ? '찜질복' : '양머리 수건'}">
    <img src="${viewer.images[which ? 0 : 1][j]}" alt=""><span>${colors[j]}</span></button>`,
      )
      .join('')
  body.innerHTML = `<div class="collection">
    <div class="fabricHead" style="margin-bottom:12px"><h3>캐릭터</h3><div class="types" role="group" aria-label="캐릭터 외형"><button data-look="0" style="padding:0 12px">여자</button><button data-look="1" style="padding:0 12px">남자</button></div></div>
    <div class="fabricHead"><h3>찜질복</h3><button id="match">세트로 입기</button></div>
    <div class="fabrics">${row(1, sets)}</div>
    <h3>양머리 수건</h3><div class="fabrics">${row(0, towels)}</div>
    <h3>장식</h3>
    <div class="worn">${products
      .map(([label], k) => {
        const i = rest.equipped[k] - 1
        return `<button data-slot="${k}">${i >= 0 ? `<img src="${viewer.images[k + 2][i]}" alt="">` : '<span class="emptySlot" aria-hidden="true">＋</span>'}
        <span>${label}<small>${designs[i]?.[0] ?? '선택하기'}</small></span></button>`
      })
      .join('')}</div>
  </div><button class="primary">완료</button>`
  viewer.face(false)
  const lookButtons = body.querySelectorAll('[data-look]')
  function syncLook() {
    lookButtons.forEach((b) => b.setAttribute('aria-pressed', +b.dataset.look === viewer.model.look))
  }
  lookButtons.forEach((b) => (b.onclick = () => {
    const look = +b.dataset.look
    viewer.model.setLook(look)
    changeLook(look)
    syncLook()
  }))
  syncLook()
  function apply() {
    viewer.model.dress(shirt, towel)
    body
      .querySelectorAll('.fabric')
      .forEach((b) =>
        b.setAttribute('aria-pressed', +b.dataset.j === (+b.dataset.k ? shirt : towel)),
      )
    save(shirt, towel)
  }
  body.querySelectorAll('.fabric').forEach(
    (b) =>
      (b.onclick = () => {
        if (+b.dataset.k) shirt = +b.dataset.j
        else towel = +b.dataset.j
        apply()
      }),
  )
  body
    .querySelectorAll('[data-slot]')
    .forEach((b, k) => (b.onclick = () => openShop(rest.equipped[k] - 1, k)))
  body.querySelector('#match').onclick = () => {
    towel = shirt
    apply()
  }
  body.querySelector('.primary').onclick = () => body.closest('dialog').close()
  apply()
}
