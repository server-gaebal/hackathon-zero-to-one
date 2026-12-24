import * as T from '/sauna/three.js'
import { group, box, cyl, ball, plane, solid, batch, glow, linenStack } from './art.js'
import { finishes } from './finishes.js'
import { harbour } from './lounge.js'

const pi = Math.PI
export function rooftop(scene, seat) {
  const root = group(scene),
    deck = group(root),
    updates = [],
    f = finishes()
  harbour(root, updates, true)
  const lamp = solid(0xffdfa5),
    bronze = solid(0xbe8857)
  box(deck, 0, -0.23, 0, 13, 0.44, 13, f.basalt)
  for (let i = -16; i <= 16; i++)
    box(deck, i * 0.392, -0.047, 0, 0.384, 0.094, 13, i % 4 ? f.oak : f.walnut)
  for (let j = 0; j < 4; j++) {
    const rail = group(deck)
    rail.rotation.y = (j * pi) / 2
    for (let i = -6; i <= 6; i++) {
      box(rail, i, 0.46, -6.33, 0.056, 0.92, 0.056, f.ebony)
      if (i % 3 === 0) {
        cyl(rail, i, 1.08, -6.33, 0.094, 0.29, lamp)
        cyl(rail, i, 1.24, -6.33, 0.115, 0.035, f.ebony)
      }
    }
    for (const y of [0.14, 0.45, 0.9]) box(rail, 0, y, -6.33, 12.7, 0.055, 0.08, f.ebony)
    box(rail, 0, 0.84, -6.3, 12.63, 0.018, 0.02, lamp)
    box(rail, 0, 0.07, -6.2, 12.7, 0.14, 0.37, f.basalt)
    const corner = group(rail, -5.63, 0, -5.66)
    cyl(corner, 0, 0.35, 0, 0.59, 0.7, f.ash)
    for (let k = 0; k < 15; k++) {
      const a = k * 2.4,
        h = 1.21 + Math.sin(k * 5) * 0.45
      ball(
        corner,
        0.38 * Math.sin(a),
        h,
        0.38 * Math.cos(a),
        0.18,
        h * 0.59,
        0.21,
        k % 2 ? 0x425446 : 0x687754,
      )
    }
  }
  cyl(deck, 0, 0.19, 0, 2.62, 0.38, f.basalt)
  cyl(deck, 0, 0.39, 0, 2.61, 0.028, lamp)
  cyl(deck, 0, 0.421, 0, 2.58, 0.05, f.chalk)
  for (let k = 0; k < 8; k++) {
    const side = group(deck)
    side.rotation.y = (k * pi) / 4
    for (let i = 0; i < 4; i++)
      box(side, 0, 0.492, 1.98 + i * 0.16, 1.41 + i * 0.095, 0.117, 0.151, f.walnut)
    for (const x of [-0.67, 0.67]) box(side, x, 0.554, 2.22, 0.014, 0.009, 0.6, f.brass)
    const stand = group(side)
    stand.rotation.y = pi / 8
    cyl(stand, 0, 0.56, 2.28, 0.17, 0.29, f.ebony)
    cyl(stand, 0, 0.86, 2.28, 0.123, 0.32, lamp)
    cyl(stand, 0, 1.03, 2.28, 0.14, 0.032, f.brass)
    plane(stand, 0, 0.86, 2.13, 1.15, 1.15, glow(0xffb258, 0.48)).rotateY(pi)
    if (k % 2 === 0) linenStack(stand, 0, 0.45, 2.58, 2)
  }
  const pool = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;uniform float time;
      void main(){
        float r=length(p);
        float d=sin(6.*p.x+time)+.54*sin(12.*p.y-time);
        float wave=.5+.3*sin(p.y*24.+d*1.8+time)+.2*sin(r*26.-time*2.+d);
        float shine=.52*pow(max(wave,0.),6.)*(.4+pow(abs(cos(4.*atan(p.y,p.x)+1.57)),2.));
        vec3 col=mix(vec3(.025,.15,.16),vec3(.09,.32,.29),wave);
        col+=vec3(1.,.62,.22)*(shine+.56*exp(-abs(r-1.94)*10.));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
  const water = new T.Mesh(new T.CircleGeometry(1.985, 96), pool)
  water.rotation.x = -pi / 2
  water.position.y = 0.468
  root.add(water)
  const steam = Array.from({ length: 28 }, (_, i) => {
    const s = new T.Sprite(
      new T.SpriteMaterial({ map: glow(0xffffff).map, color: 0xffeedc, depthWrite: false }),
    )
    root.add(s)
    s.position.set(1.5 * Math.sin(2.4 * i), 0, 0.95 * Math.cos(1.6 * i))
    return s
  })
  cyl(deck, 0, 0.48, 0, 0.32, 0.14, f.basalt)
  cyl(deck, 0, 0.56, 0, 0.27, 0.026, bronze)
  cyl(deck, 0, 0.645, 0, 0.16, 0.15, lamp)
  cyl(deck, 0, 0.728, 0, 0.185, 0.024, f.brass)
  cyl(deck, 0, 0.753, 0, 0.082, 0.034, f.walnut)
  for (let k = 0; k < 10; k++) {
    const a = (k * pi) / 5
    cyl(deck, Math.cos(a) * 0.16, 0.65, Math.sin(a) * 0.16, 0.008, 0.16, f.walnut)
  }
  const warm = new T.PointLight(0xffc886, 5.5, 6)
  warm.position.y = 1.3
  root.add(warm)
  updates.push((t, p, v, cam) => {
    if (cam.userData.still) t = 0
    pool.uniforms.time.value = t
    steam.forEach((s, i) => {
      const u = (i * 0.618 + t * 0.23) % 1
      s.position.y = 0.48 + u * 0.83
      s.scale.set(0.65 + u, 0.6 + u, 0.5)
      s.material.opacity = 0.19 * Math.sin(u * pi)
    })
  })
  batch(deck)
  // Seat zero faces the harbour. Fill opposite pairs before adjacent places.
  const angle = ([0, 4, 2, 6, 1, 5, 3, 7][seat] * pi) / 4
  const x = Math.sin(angle),
    z = Math.cos(angle)
  return {
    root,
    updates,
    w: 6.18,
    d: 6.45,
    actors: [],
    walls: [],
    obstacles: [],
    zones: [
      { x: 3 * x, z: 3 * z, r: 1.7, label: '족욕하기', target: 'bath', icon: 'footprints' },
      { x: 0, z: 5.35, r: 1.1, label: '로비로', target: -1, icon: 'door-open' },
    ],
    place: { x: 2.1 * x, z: 2.1 * z, angle },
  }
}
