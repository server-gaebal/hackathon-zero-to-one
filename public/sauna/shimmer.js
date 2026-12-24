import * as T from '/sauna/three.js'

// Sample a small patch of already-rendered pixels behind the stove. The depth
// buffer keeps the avatar, ladle and walls in front of it undistorted.
export function shimmer(scene) {
  const patch = new T.FramebufferTexture(1, 1)
  patch.minFilter = patch.magFilter = T.LinearFilter
  const size = new T.Vector2(),
    origin = new T.Vector2(),
    projected = new T.Vector3()
  const uniforms = {
    source: { value: patch },
    origin: { value: origin },
    size: { value: size },
    phase: { value: 0 },
    strength: { value: 0 },
    vapor: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D source;
      uniform vec2 origin, size;
      uniform float phase, strength, vapor;
      varying vec2 vUv;
      void main() {
        vec2 st = (gl_FragCoord.xy - origin) / size;
        vec2 edge = min(st,1.-st);
        float fade = smoothstep(0.,.09,min(edge.x,edge.y));
        float h = vUv.y;
        float x = (vUv.x - .5) * (2.8 - .7*h);
        float flow = h*13. - phase*3.4;
        float eddy = sin(flow + x*6. + sin(x*11. - phase*2.));
        float plume = 1.-smoothstep(.05,1.,abs(x + .09*eddy));
        fade *= plume * smoothstep(0.,.16,h) * (1.-smoothstep(.45,1.,h));
        if(fade < .001) discard;
        vec2 offset = vec2(.68 * eddy + .32*sin(flow*2.6-x*8.), .31*cos(flow*1.8+x*7.));
        vec3 color = texture2D(source,st + offset * fade * strength / size).rgb;
        // Thin ribbons rise at different speeds and fold into each other.
        float y = 9.*h - 1.4*phase;
        float drift = x + .13*sin(y + x*3.) + .07*sin(1.8*y + x*7.);
        float curl = sin(drift*12. + y*.42 + sin(drift*6. - y*.73));
        float wisp = pow(.5+.5*curl, 4.) * (.5+.5*cos(y*1.25 - x*6.));
        float density = fade * vapor * (.055 + .32*wisp);
        gl_FragColor = vec4(mix(color, vec3(1.,.87,.68), density),1.);
      }`,
  })
  const air = new T.Mesh(new T.PlaneGeometry(2.6, 2.45), material)
  air.position.set(0, 2.25, -1)
  air.renderOrder = -10
  air.visible = false
  scene.add(air)
  air.onBeforeRender = (renderer, _, camera) => {
    const { width, height } = renderer.domElement
    const w = Math.min(512, width),
      h = Math.min(512, height)
    if (size.x !== w || size.y !== h) {
      patch.dispose()
      patch.image.width = w
      patch.image.height = h
      patch.needsUpdate = true
      size.set(w, h)
    }
    projected.copy(air.position).project(camera)
    origin.set(
      T.MathUtils.clamp(Math.round(((projected.x + 1) * width) / 2 - w / 2), 0, width - w),
      T.MathUtils.clamp(Math.round(((projected.y + 1) * height) / 2 - h / 2), 0, height - h),
    )
    renderer.copyFramebufferToTexture(patch, origin)
  }
  return (camera, state, still) => {
    const dx = camera.position.x,
      dz = camera.position.z + 1
    const distance = Math.hypot(dx, dz)
    air.visible = !still && state?.indoor > 0 && distance > 1.1
    if (!air.visible) return
    air.rotation.y = Math.atan2(dx, dz)
    uniforms.phase.value = state.phase
    uniforms.vapor.value = Math.max(state.plume, state.steam)
    uniforms.strength.value =
      state.indoor * (1.55 + 2.9 * state.steam + 1.7 * state.plume) * Math.min(1, 5 / distance)
  }
}
