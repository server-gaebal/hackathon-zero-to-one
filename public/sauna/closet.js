import * as T from '/sauna/three.js'
import { avatar, cyl, group } from './art.js'
import { sets, towels } from './costumes.js'
export function studio() {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.01, 30)
  scene.background = new T.Color('#f7e1c9')
  const key = new T.DirectionalLight(0xffeee0, 2.2)
  key.position.set(-4, 5, 4)
  const rim = new T.DirectionalLight(0xffc682, 3.2)
  rim.position.set(1, 3, -4)
  scene.add(key, rim, new T.HemisphereLight(0xfff8ed, 0xffdcc8, 1.7))
  const stand = group(scene)
  cyl(stand, 0, -0.088, 0, 0.827, 0.148, 0xcd7353)
  cyl(stand, 0, -0.027, 0, 0.84, 0.052, 0xffebbf)
  const model = avatar(stand)
  let angle = 0.26,
    spin = 0.26
  function render(renderer, t) {
    const ratio = innerWidth / innerHeight,
      vertical = ratio <= 1
    let h = vertical ? Math.max(5.04, 1.92 / ratio) : 2.66
    camera.top = h / 2
    camera.bottom = -h / 2
    camera.left = (-h * ratio) / 2
    camera.right = -camera.left
    camera.position.set(0, 1.53, 5)
    camera.lookAt(0, 0.94, 0)
    camera.updateProjectionMatrix()
    stand.position.set(vertical ? 0 : -h * ratio * 0.207, vertical ? h * 0.25 : 0, 0)
    model.pose(t, 0, false, false)
    spin += (angle - spin) * 0.18
    model.rotation.y = spin
    renderer.render(scene, camera)
  }
  return {
    render,
    model,
    face(back) {
      angle = back ? Math.PI - 0.22 : 0.26
    },
    turn() {
      angle += Math.PI
    },
    reset() {
      spin = angle = 0.26
    },
  }
}
export function controls(panel, viewer, shirt, towel, save) {
  const row = (which, values, sel) =>
    values
      .map(
        (c, j) =>
          `<button class="fabric" data-k="${which}" data-j="${j}" aria-pressed="${sel === j}" aria-label="${sets[j]?.[1] || '기본'} ${which ? '찜질복' : '수건'}"><b style="--dye:${c};--edgeDye:${sets[j]?.[4] || '#bfad9c'}"></b><span>${['유자', '새싹', '삐약', '달빛', '벚꽃', '기본'][j]}</span></button>`,
      )
      .join('')
  panel.insertAdjacentHTML(
    'beforeend',
    `<div class="collection">
 <h3>찜질복</h3><div class="fabrics">${row(
   1,
   sets.map((s) => s[2]),
   shirt,
 )}</div>
 <h3>양머리 수건</h3><div class="fabrics">${row(0, towels, towel)}</div>
 <div class="row"><button id="turn">돌려보기</button><button id="match">세트로 입기</button><button class="primary">완료</button></div></div>`,
  )
  viewer.reset()
  function apply() {
    viewer.model.dress(shirt, towel)
    panel
      .querySelectorAll('.fabric')
      .forEach((b) =>
        b.setAttribute('aria-pressed', +b.dataset.j === (+b.dataset.k ? shirt : towel)),
      )
    save(shirt, towel)
  }
  panel.querySelectorAll('.fabric').forEach(
    (b) =>
      (b.onclick = () => {
        if (+b.dataset.k) shirt = +b.dataset.j
        else towel = +b.dataset.j
        apply()
      }),
  )
  panel.querySelector('#turn').onclick = () => viewer.turn()
  panel.querySelector('#match').onclick = () => {
    towel = shirt
    apply()
  }
  panel.querySelector('.primary').onclick = () => panel.close()
  apply()
}
