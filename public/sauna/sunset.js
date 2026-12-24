import * as T from '/sauna/three.js'
import { draw, plane, mesh } from './art.js'

// Panorama is wrapped around the horizon so the islands stay distant when walking.
export function sunset(root, updates, late = false, spring = false) {
  let seed = 567
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const sky = draw(4096, 1200, (c, w, h) => {
    const horizon = 800,
      sx = 2184
    let g = c.createLinearGradient(0, 0, 0, horizon)
    ;['#222040', '#442958', '#85416b', '#da5064', '#ff795b', '#ffb166'].forEach((s, i) =>
      g.addColorStop(
        [0, 0.28, 0.55, 0.77, 0.93, 1][i],
        spring
          ? ['#3d415d', '#737698', '#bb92ae', '#ecadac', '#ffd2b4', '#ffecce'][i]
          : late
            ? ['#202235', '#393649', '#685769', '#b57269', '#ea9670', '#ffd8a5'][i]
            : s,
      ),
    )
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    for (let j = 0; j < 650; j++) {
      c.fillStyle = 'rgba(255,235,211,' + rand() * 0.68 + ')'
      c.fillRect(rand() * w, rand() * 510, 2, 2)
    }
    for (let j = 0; j < 140; j++) {
      let x = rand() * w,
        y = 280 + rand() * 508,
        s = 0.25 + rand()
      let width = 32 + rand() * 238
      c.fillStyle = spring ? '#fff2e633' : late ? '#80627330' : y < 620 ? '#6e365b47' : '#c544514f'
      c.beginPath()
      for (let k = 0; k < 36; k++) {
        let u = (rand() - 0.5) * width,
          v = y + Math.sin(u * 0.019) * 4
        c.moveTo(x + u, v)
        c.ellipse(
          x + u,
          v,
          12 + rand() * 45,
          1 + rand() * s * 17 * (1 - (Math.abs(u) / width) * 2),
          -0.025,
          0,
          7,
        )
      }
      c.fill()
      c.fillStyle = '#ffb78066'
      c.fillRect(x - width * 0.4, y + 7, width * 0.83, 1.4)
    }
    const sy = late ? 739 : spring ? 718 : 728
    g = c.createRadialGradient(sx, sy, late ? 14 : 35, sx, sy, late ? 184 : 345)
    g.addColorStop(0, '#ffef9d')
    g.addColorStop(0.23, spring ? '#ffdfad92' : '#ff912caa')
    g.addColorStop(1, '#ff571800')
    c.fillStyle = g
    c.fillRect(sx - 350, 380, 700, 700)
    c.shadowColor = '#fff6ae'
    c.shadowBlur = 33
    c.fillStyle = late ? '#ffdd87' : '#ffffdd'
    c.beginPath()
    c.ellipse(sx, sy, late ? 27 : spring ? 33 : 54, late ? 38 : spring ? 33 : 54, 0, 0, 7)
    c.fill()
    c.shadowBlur = 0
    for (let k = 0; k < (late ? 3 : 4); k++) {
      c.fillStyle = spring
        ? ['#e2a7aa', '#c08e9c', '#9d7f92', '#6f617c'][k]
        : late
          ? ['#c48475', '#965d59', '#563e49'][k]
          : ['#ca5c64', '#9d465f', '#6c364f', '#432841'][k]
      c.beginPath()
      c.moveTo(0, 900)
      for (let x = 0; x <= w; x += 2) {
        let edge = Math.max(0, Math.min(1, (Math.abs(x - sx) - 75 - k * 83) / 226))
        let m =
          95 +
          53 * Math.sin(x * 0.016 + k * 3) +
          14 * Math.cos(x * 0.041 + k) +
          Math.sin(x * 0.084) * 6 +
          rand() * 5
        c.lineTo(x, 806 - edge * m * (late ? 0.72 : 1) + k * 9)
      }
      c.lineTo(w, 900)
      c.fill()
    }
  })
  sky.wrapS = T.RepeatWrapping
  let geom = new T.CylinderGeometry(late ? 64 : 46, late ? 64 : 46, 84, 192, 1, true)
  let horizon = mesh(root, geom, new T.MeshBasicMaterial({ map: sky, side: T.BackSide }), 0, 13, -4)

  sky.repeat.x = -1
  sky.offset.x = 1
  const water = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec3 p;
 void main(){vec4 v=modelMatrix*vec4(position,1.);p=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;}`,
    fragmentShader: `varying vec3 p;uniform float time;
 float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float n(vec2 p){vec2 f=fract(p);p=floor(p);f=f*f*(3.-2.*f);return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),mix(hash(p+vec2(0,1)),hash(p+1.),f.x),f.y);}
 void main(){
 vec3 r=normalize(p-cameraPosition);float d=length(p.xz-cameraPosition.xz);
 vec2 q=p.xz*vec2(1.7,11.)/(1.+d*.047);float t=time*.52;
 float v=n(q+vec2(.2,t))*.68+n(q*2.4-vec2(t,.55*t))*.32;
 float shine=exp(-abs(r.x-.207+(v-.5)*.22)*12.);
 vec3 c=mix(vec3(.11,.024,.092),vec3(.95,.18,.13),smoothstep(2.,46.,d)*.84);
 c+=vec3(.26,.035,.06)*(v-.35)+shine*vec3(1.,.32,.09)*(.4+smoothstep(.39,.7,v)*2.);
 c+=vec3(2.,1.3,.6)*smoothstep(.56,.81,v)*shine;
 ${spring ? 'c=mix(c,vec3(.23,.28,.45)+.12*v,.35);' : ''}
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
  })
  let sea = plane(root, 0, late ? -0.26 : -1.36, 0, 150, 150, water)
  sea.rotateX(-Math.PI / 2)
  updates.push((t, p, v, cam) => {
    water.uniforms.time.value = t
    horizon.position.x = cam.position.x
    horizon.position.z = cam.position.z
  })
}
