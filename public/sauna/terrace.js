import * as T from '/sauna/three.js'
import { group, box, plane, solid, glow, linenStack, shadow } from './art.js'
import { lettering } from './finishes.js'
import { batch } from './art.js'
import { sunset } from './sunset.js'

// The sea, footbath and indoor stove share one continuous walking surface.
export function terrace(root, facade, zones, updates, obstacles, f) {
  sunset(root, updates, false, true)
  const deck = group(root),
    stone = f.ash,
    cap = f.chalk,
    edge = solid(0xffeac5)
  const post = (g, x) => {
    box(g, x, 2.5, 0, 0.14, 5, 0.21, f.walnut)
    box(g, x, 2.5, 0.115, 0.028, 5, 0.027, f.brass)
  }
  for (const s of [-1, 1]) {
    for (const x of [1.04, 3.37, 5.68, 6.72]) post(facade, x * s)
    box(facade, s * 6.21, 2.5, 0, 1.06, 5, 0.14, f.ash)
    box(facade, s * 3.36, 0.54, 0, 4.64, 1.08, 0.14, f.walnut)
    box(facade, s * 3.36, 1.09, 0, 4.64, 0.086, 0.27, f.oak)

    const glass = new T.MeshBasicMaterial({
      color: 0xfff3dc,
      transparent: true,
      opacity: 0.046,
      side: T.DoubleSide,
      depthWrite: false,
    })
    plane(facade, s * 3.36, 2.49, 0, 4.64, 2.74, glass)
    for (const z of [-7.23, -9.08, -10.93, -12.84]) {
      box(deck, s * 6.53, 0.46, z, 0.116, 0.92, 0.116, stone)
      box(deck, s * 6.53, 0.99, z, 0.164, 0.16, 0.164, edge)
    }
    box(deck, 6.53 * s, 0.86, -10, 0.127, 0.095, 6.35, f.walnut)
    box(
      deck,
      6.53 * s,
      0.38,
      -10,
      0.056,
      0.71,
      6.35,
      new T.MeshBasicMaterial({ color: 0x99caca, transparent: true, opacity: 0.22 }),
    )
  }
  box(facade, 0, 4.45, 0, 13.6, 1.1, 0.19, f.ash)
  box(facade, 0, 3.88, 0, 13.6, 0.145, 0.26, f.walnut)
  box(facade, 0, 3.765, 0.125, 13.55, 0.017, 0.023, edge)
  box(facade, 0, 3.24, 0, 2.05, 1.16, 0.15, f.walnut)
  lettering(facade, 0, 3.04, 0.09, 1.68, 0.35, '노을 족욕탕')
  lettering(facade, 0, 3.04, -0.09, 1.68, 0.35, '짝사랑 싸우나').rotateY(Math.PI)
  for (const s of [-1, 1]) {
    box(facade, s * 0.936, 1.336, 0, 0.039, 2.672, 0.136, f.brass)
    for (let j = 0; j < 7; j++)
      box(facade, s * (5.84 + 0.12 * j), 2.43, 0.083, 0.063, 4.82, 0.071, f.oak)
  }
  batch(facade)
  for (let i = 0; i < 32; i++) box(deck, 0, -0.072, -6.9 - i * 0.2, 13.6, 0.14, 0.195, f.oak)
  // A shallow tiled channel with a broad wooden seat on the landward edge.
  box(deck, 0, 0.175, -11.54, 11.7, 0.35, 3.44, stone)
  for (let i = -14; i <= 14; i++) {
    const x = i * 0.4
    box(deck, x, 0.246, -10, 0.394, 0.492, 0.45, stone)
    box(deck, x, 0.428, -13.05, 0.394, 0.21, 0.31, cap)
  }
  for (let i = 0; i < 3; i++) box(deck, 0, 0.507, -9.896 - i * 0.171, 11.66, 0.082, 0.166, f.oak)
  box(deck, 0, 0.396, -9.764, 11.58, 0.014, 0.023, edge)
  for (const s of [-1, 1]) box(deck, s * 5.71, 0.423, -11.62, 0.28, 0.25, 2.94, cap)
  shadow(deck, 0, -9.82, 15, 1.44)
  const water = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, seat: { value: 20 } },
    vertexShader: `varying vec2 p;
 void main(){vec4 world=modelMatrix*vec4(position,1.);p=world.xz;gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader: `varying vec2 p; uniform float time,seat;
 void main(){
 float t=time;
 vec2 q=p+vec2(.021*sin(8.*p.y+t),.013*sin(10.*p.x-2.*t));
 vec2 grid=abs(fract(q*3.)-.5);
 float tile=1.-smoothstep(.452,.5,max(grid.x,grid.y));
 float wave=.5+.31*sin(q.y*34.+sin(q.x*5.+t)*2.+t*2.)+.19*sin(q.y*21.+q.x*8.-t*1.3);
 float line=abs((q.x-cameraPosition.x)/max(.1,cameraPosition.z-q.y)-.21+.18*(wave-.5));
 float d=length(p-vec2(seat,-10.63));
 float ripple=pow(max(0.,cos(21.*d-4.*t)),6.)*exp(-1.6*d);
 vec3 c=mix(vec3(.095,.21,.20),vec3(.32,.56,.48),.52*tile+.48*wave);
 c+=vec3(1.,.49,.19)*exp(-line*6.)*(.18+1.18*pow(wave,5.));
 c+=vec3(.41,.57,.56)*ripple+vec3(.45,.21,.053)*exp(-abs(q.y+12.9)*5.);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
  })
  plane(deck, 0, 0.489, -11.55, 11.18, 2.76, water).rotateX(-Math.PI / 2)
  for (let i = -3; i <= 3; i++) {
    const x = i * 1.56
    zones.push({
      x,
      z: -9.45,
      r: 1.36,
      target: 'soak',
      icon: 'footprints',
      label: '족욕하기',
      angle: Math.PI,
    })
    for (const s of [-1, 1]) box(deck, x + s * 0.65, 0.551, -10.07, 0.024, 0.009, 0.48, cap)
  }
  for (const x of [-5.35, 5.35]) linenStack(deck, x, 0.548, -10.06, 2)
  batch(deck)
  const steam = Array.from({ length: 32 }, (_, i) => {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: glow(0xffffff).map,
        transparent: true,
        depthWrite: false,
        color: 0xffeddf,
      }),
    )
    sprite.position.set(5.2 * Math.sin(i * 2.4), 0.58, -11.6 + 0.79 * Math.sin(i * 3.77))
    deck.add(sprite)
    return sprite
  })
  obstacles.push([-6.8, -0.87, -6.88, -5.38], [0.87, 6.8, -6.88, -5.38], [-7, 7, -13.2, -9.76])
  updates.push((t, p, v, cam) => {
    const u = cam.userData
    if (u.still) t = 0
    water.uniforms.time.value = t
    water.uniforms.seat = u.z < -9.8 ? u.x : 20
    steam.forEach((a, i) => {
      const f = (t * 0.32 + i * 0.618) % 1
      a.position.y = 0.53 + f * 0.72
      a.scale.set(0.56 + 0.55 * f, 0.55 + f, 0.5)
      a.material.opacity = 0.15 * Math.sin(f * Math.PI)
    })
  })
}
