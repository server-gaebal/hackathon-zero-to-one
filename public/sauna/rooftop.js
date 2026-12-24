import * as T from '/sauna/three.js'
import { group, box, cyl, ball, plane, solid, batch, glow, linenStack } from './art.js'
import { finishes } from './finishes.js'
import { readingTree } from './correspondence.js'
import { harbour } from './lounge.js'

const pi = Math.PI
// The screen ends frame the bridge, leaving each side of the terrace open to the view.
function garden(deck, f, lamp) {
  let seed = 221
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const glass = new T.MeshStandardMaterial({
    color: 0x8eadb4,
    roughness: 0.21,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
  })
  const light = solid(0xf1b66a)
  for (let j = 0; j < 4; j++) {
    const side = group(deck, 0, 0, 0, (j * pi) / 2)
    box(side, 0, 0.08, -6.18, 12.38, 0.16, 0.37, f.basalt)
    box(side, 0, 0.165, -6.18, 12.38, 0.016, 0.38, f.brass)
    box(side, 0, 0.108, -5.987, 12.4, 0.023, 0.02, light)
    box(side, 0, 0.98, -6.21, 7.15, 0.065, 0.095, f.walnut)
    box(side, 0, 0.943, -6.21, 7.15, 0.012, 0.09, f.brass)
    box(side, 0, 0.55, -6.21, 7.15, 0.78, 0.015, glass)
    for (let i = -1; i < 2; i++) box(side, i * 2.3, 0.55, -6.21, 0.031, 0.82, 0.04, f.ebony)
    for (const s of [-1, 1]) {
      const screen = group(side, s * 4.96, 0, -6.22)
      for (let k = -9; k <= 9; k++) {
        box(screen, k * 0.143, 1.59, 0, 0.065, 2.96, 0.095, f.walnut).rotateY(0.32 * s)
      }
      for (const y of [0.52, 2.78]) box(screen, 0, y, -0.055, 2.79, 0.052, 0.065, f.ebony)
      box(screen, 0, 3.12, 0, 2.86, 0.13, 0.33, f.ebony)
      box(screen, 0, 3.05, 0.125, 2.7, 0.02, 0.04, light)
      const post = group(side, s * 3.59, 0, -6.18)
      box(post, 0, 1.56, 0, 0.15, 3.12, 0.18, f.walnut)
      box(post, -s * 0.35, 3.11, 0.02, 0.93, 0.13, 0.25, f.ebony)
      box(post, 0, 0.29, 0, 0.23, 0.32, 0.25, f.basalt)
      const lantern = group(post, -s * 0.67, 2.24, 0.02)
      cyl(lantern, 0, 0.56, 0, 0.013, 0.55, f.brass)
      cyl(lantern, 0, 0, 0, 0.155, 0.6, lamp)
      for (const y of [-0.32, 0.32]) cyl(lantern, 0, y, 0, 0.17, 0.044, f.walnut)
      for (let k = -5; k <= 5; k++) cyl(lantern, 0, k * 0.051, 0, 0.157, 0.006, light)
      plane(lantern, 0, 0, 0.17, 1.6, 2.2, glow(0xffbd68, 0.32))
    }
    const tree = group(side, -4.76, 0, -4.85, random() * pi)
    tree.scale.setScalar(0.69 + random() * 0.1)
    readingTree(tree, f, random, false)
    for (const s of [-1, 1]) {
      const bed = group(side, s * 3.43, 0, -5.39)
      box(bed, 0, 0.208, 0, 1.61, 0.415, 0.79, f.ash)
      box(bed, 0, 0.409, 0, 1.48, 0.06, 0.68, f.basalt)
      for (let i = 0; i < 35; i++) {
        const x = random() * 1.34 - 0.67,
          z = random() * 0.51 - 0.255
        const r = 0.064 + random() * 0.109
        ball(bed, x, 0.46, z, r, r * 0.65, r * 0.71, i % 3 ? 0x607143 : f.ash)
        if (i % 2 === 0)
          ball(bed, x, 0.61, z, 0.045, 0.24 + random() * 0.18, 0.022, 0x758558).rotateZ(
            random() * 1.4 - 0.7,
          )
      }
      plane(bed, 0, 0.024, 0.3, 3, 2, glow(0xffbe70, 0.35)).rotateX(-pi / 2)
    }
  }
}

// View-dependent highlights break up the reflections of the perimeter lights.
function bathWater() {
  return new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec3 point;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        point=world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: `varying vec3 point;uniform float time;
      void main(){
        vec2 p=point.xz;
        float t=time*.69;
        float r=length(p);
        vec2 flow=p+.045*vec2(sin(6.*p.y+t),sin(5.*p.x-t));
        vec2 wave=vec2(sin(27.*flow.y+1.2*sin(9.*flow.x+t)+t),sin(35.*flow.x-2.*t+sin(6.*p.y)));
        vec2 ripple=p/max(r,.01)*cos(37.*r-2.8*t)*exp(-1.75*r);
        vec3 normal=normalize(vec3(.042*wave.x+.09*ripple.x,1.,.027*wave.y+.09*ripple.y));
        vec3 eye=normalize(cameraPosition-point);
        vec3 ray=reflect(-eye,normal);
        float fresnel=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
        vec2 uv=p+wave*.009;
        vec2 seams=abs(fract(uv*5.)-.5);
        float tile=smoothstep(.455,.498,max(seams.x,seams.y));
        vec3 jade=mix(vec3(.016,.078,.078),vec3(.072,.224,.19),.5+.25*wave.x+.25*wave.y);
        vec3 col=mix(jade*(1.-.18*tile),vec3(.18,.24,.35),fresnel);
        float shine=0.;
        for(int i=0;i<8;i++){
          float angle=.392699+float(i)*.785398;
          vec3 toLamp=vec3(2.28*sin(angle),.27,2.28*cos(angle))-vec3(p.x,0.,p.y);
          float alignment=max(0.,dot(ray,normalize(toLamp)));
          shine+=pow(alignment,120.)*.3+pow(alignment,880.)*.48;
        }
        float centerGlow=length(p+ray.xz*.2/max(.06,ray.y));
        shine+=exp(-centerGlow*4.)*.66+.3*exp(-abs(r-1.99)*10.);
        col+=vec3(1.,.55,.19)*shine;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
}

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
  garden(deck, f, lamp)
  for (const r of [2.78, 3.88]) {
    const rim = new T.Mesh(new T.RingGeometry(r, r + 0.022, 128), f.brass)
    rim.rotation.x = -pi / 2
    rim.position.y = 0.004
    deck.add(rim)
  }
  plane(deck, 0, 0.008, 0, 7.4, 7.4, glow(0xffb661, 0.47)).rotateX(-pi / 2)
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
    cyl(stand, 0, 0.535, 2.28, 0.159, 0.179, f.ebony)
    cyl(stand, 0, 0.633, 2.28, 0.156, 0.018, f.brass)
    cyl(stand, 0, 0.756, 2.28, 0.129, 0.226, lamp)
    for (let i = 0; i < 12; i++) {
      const a = (i * pi) / 6
      cyl(stand, 0.131 * Math.cos(a), 0.754, 2.28 + 0.131 * Math.sin(a), 0.009, 0.23, f.walnut)
    }
    cyl(stand, 0, 0.88, 2.28, 0.151, 0.027, f.brass)
    cyl(stand, 0, 0.906, 2.28, 0.117, 0.025, f.walnut)
    plane(stand, 0, 0.76, 2.13, 1.16, 1.16, glow(0xffb258, 0.36)).rotateY(pi)
    if (k % 2 === 0) {
      const linen = group(stand, 0, 0.453, 2.505)
      linen.scale.setScalar(0.57)
      linenStack(linen, 0, 0, 0, 2)
    }
  }
  const pool = bathWater()
  const water = new T.Mesh(new T.CircleGeometry(1.985, 96), pool)
  water.rotation.x = -pi / 2
  water.position.y = 0.505
  root.add(water)
  const steam = Array.from({ length: 28 }, (_, i) => {
    const s = new T.Sprite(
      new T.SpriteMaterial({ map: glow(0xffffff).map, color: 0xffeedc, depthWrite: false }),
    )
    root.add(s)
    s.position.set(1.5 * Math.sin(2.4 * i), 0, 0.95 * Math.cos(1.6 * i))
    return s
  })
  // Shallow brass dish with three beeswax cups below the guests' sightline.
  const tray = group(root, 0, 0.501, 0)
  cyl(tray, 0, 0, 0, 0.287, 0.038, f.walnut)
  cyl(tray, 0, 0.018, 0, 0.292, 0.018, bronze)
  cyl(tray, 0, 0.026, 0, 0.273, 0.009, f.basalt)
  const flames = []
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * pi) / 3 - 0.45,
      h = [0.066, 0.105, 0.135][k]
    const candle = group(tray, 0.123 * Math.sin(a), 0.032, 0.123 * Math.cos(a))
    cyl(candle, 0, h / 2, 0, 0.084, h, 0xe6cfa7)
    cyl(candle, 0, h, 0, 0.076, 0.009, lamp)
    const flame = ball(candle, 0, h + 0.036, 0, 0.016, 0.042, 0.015, solid(0xfff6cb))
    const halo = new T.Sprite(
      new T.SpriteMaterial({
        map: glow(0xffffff).map,
        depthWrite: false,
        color: 0xffc15c,
        opacity: 0.55,
        blending: T.AdditiveBlending,
      }),
    )
    halo.scale.setScalar(0.35)
    halo.position.y = h + 0.05
    candle.add(halo)
    flames.push(flame)
  }
  const warm = new T.PointLight(0xffc886, 5.5, 6)
  warm.position.y = 1.3
  root.add(warm)
  updates.push((t, p, v, cam) => {
    if (cam.userData.still) t = 0
    pool.uniforms.time.value = t
    tray.position.y = 0.505 + 0.005 * Math.sin(t * 1.38)
    tray.rotation.z = 0.015 * Math.sin(t * 1.2)
    flames.forEach((flame, i) => {
      flame.rotation.z = 0.12 * Math.sin(t * 5 + i) + 0.08 * Math.cos(t * 9.7 + i * 2)
    })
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
    obstacles: [
      [-5.92, -3.76, -5.91, -3.72],
      [3.76, 5.92, -5.91, -3.72],
      [-5.92, -3.76, 3.72, 5.91],
      [3.76, 5.92, 3.72, 5.91],
      ...[-1, 1].flatMap((s) =>
        [-1, 1].flatMap((t) => [
          [s * 3.43 - 0.82, s * 3.43 + 0.82, t * 5.39 - 0.4, t * 5.39 + 0.4],
          [t * 5.39 - 0.4, t * 5.39 + 0.4, s * 3.43 - 0.82, s * 3.43 + 0.82],
        ]),
      ),
    ],
    zones: [
      { x: 3 * x, z: 3 * z, r: 1.7, label: '족욕하기', target: 'bath', icon: 'footprints' },
      { x: 0, z: 5.35, r: 1.1, label: '로비로', target: -1, icon: 'door-open' },
    ],
    place: { x: 2.1 * x, z: 2.1 * z, angle },
  }
}
