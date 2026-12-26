import * as T from 'three'
import { positions } from '../model'
import { halfSpan, keyPose } from './geometry'

// Work in one half's coordinates from pinky to thumb. Duplicate the same
// anatomy by mirroring at the split, including the direction of thumb curl.
const home = [
  [35, 36, 37, 38, 69],
  [44, 43, 42, 41, 74],
]
export function finger(k: number) {
  const pos = positions[k]
  if (pos.rot) return 4
  const column = pos.x > 6 ? 17 - pos.x : pos.x
  return T.MathUtils.clamp(column - 1, 0, 3)
}
export function targets(right: boolean, keys: number[]) {
  const result: Array<number | null> = [null, null, null, null, null]
  const available = [...new Set(keys)].filter(
    (k) => positions[k] && positions[k].id.startsWith('RH') === right,
  )
  result[4] = available.find((k) => !!positions[k].rot) ?? null
  // A chord can use both outside columns or both inside columns. Reserve
  // space for the remaining fingers and preserve their order across the hand.
  const fingers = available
    .filter((k) => !positions[k].rot)
    .slice(0, 4)
    .sort((a, b) => (positions[a].x - positions[b].x) * (right ? -1 : 1))
  let next = 0
  fingers.forEach((k, i) => {
    const assigned = T.MathUtils.clamp(finger(k), next, 4 - fingers.length + i)
    result[assigned] = k
    next = assigned + 1
  })
  return result
}
const V = T.Vector3
const sides = 20
const rings = 30

// An elliptical sweep, with a continuous normal field across the finger
// joints. Positions are updated in place during each reach.
function skin(palm = false) {
  const geometry = new T.BufferGeometry()
  const vertices = new T.Float32BufferAttribute(new Float32Array(rings * sides * 3), 3)
  vertices.setUsage(T.DynamicDrawUsage)
  const indices: number[] = []
  const uv: number[] = []
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides)
      uv.push(j / sides, i / (rings - 1))
      if (i > 0) indices.push(a - sides, b - sides, b, b, a, a - sides)
    }
  geometry.setIndex(indices)
  geometry.setAttribute('position', vertices)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const material = new T.ShaderMaterial({
    uniforms: {
      tint: { value: new T.Color('#7b87ec') },
      enabled: { value: 0 },
      palm: { value: Number(palm) },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 n;
      varying vec2 coord;
      void main(){
        n=normalMatrix*normal;
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 n;
      varying vec2 coord;
      uniform vec3 tint;
      uniform float enabled;
      uniform float palm;
      void main(){
        vec3 N=normalize(n);
        float edge=pow(1.-abs(N.z),1.6);
        float tip=smoothstep(.57,.98,coord.y)*enabled;
        float wrist=1.-palm*smoothstep(.62,1.,coord.y);
        float blend=mix(smoothstep(.0,.16,coord.y),smoothstep(.0,.18,coord.y),palm);
        float ridge=pow(max(0.,dot(N,normalize(vec3(-.25,.25,1.)))),12.);
        float light=.54+.42*dot(N,normalize(vec3(-.5,.65,.5)));
        float nail=(1.-palm)*(1.-smoothstep(.76,1.,length((coord-vec2(.75,.865))*vec2(7.5,12.))));
        vec3 rgb=mix(tint*light,vec3(.86,.95,1.),.72*edge+.28*nail+.14*ridge);
        gl_FragColor=vec4(rgb,clamp(.315+.56*edge+.14*nail+.20*tip-.068*palm,0.,.93)*wrist*blend);
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.userData.overlay = true
  mesh.renderOrder = palm ? 5 : 6
  function reshape(points: T.Vector3[], radii: number[], depth: number[]) {
    const curve = new T.CatmullRomCurve3(points)
    const p = new V(),
      t = new V(),
      across = new V(),
      up = new V(),
      prior = new V(1, 0, 0)
    for (let i = 0; i < rings; i++) {
      const u = i / (rings - 1)
      curve.getPoint(u, p)
      curve.getTangent(u, t)
      across.copy(prior).addScaledVector(t, -prior.dot(t)).normalize()
      prior.copy(across)
      up.crossVectors(t, across)
      function interpolate(samples: number[]) {
        const v = u * (samples.length - 1)
        const index = Math.min(samples.length - 2, Math.floor(v))
        return T.MathUtils.lerp(samples[index], samples[index + 1], v - index)
      }
      const rx = interpolate(radii),
        ry = interpolate(depth)
      for (let j = 0; j < sides; j++) {
        const angle = (j / sides) * Math.PI * 2
        const a = rx * Math.cos(angle),
          b = ry * Math.sin(angle)
        vertices.setXYZ(
          i * sides + j,
          p.x + across.x * a + up.x * b,
          p.y + across.y * a + up.y * b,
          p.z + across.z * a + up.z * b,
        )
      }
    }
    vertices.needsUpdate = true
    geometry.computeVertexNormals()
  }
  return { mesh, reshape, uniforms: material.uniforms }
}

function contact(k: number, active: boolean) {
  const { position, rotation, right } = keyPose(k)
  const p = new V(0, active ? 0.565 : 0.96, 0).applyEuler(rotation).add(position)
  p.x = (right ? -p.x : p.x) + halfSpan
  if (!active) p.z += 0.08
  return p
}

export function createHand(right: boolean) {
  const root = new T.Group()
  root.scale.x = right ? -1 : 1
  root.position.x = right ? halfSpan : -halfSpan
  const palm = skin(true)
  const fingers = Array.from({ length: 5 }, () => skin())
  root.add(palm.mesh, ...fingers.map((f) => f.mesh))
  const rest = home[Number(right)].map((k) => contact(k, false))
  const tips = rest.map((p) => p.clone())
  const starts = tips.map((p) => p.clone()),
    ends = tips.map((p) => p.clone())
  const drift = new V(),
    from = new V(),
    to = new V()
  let started = 0,
    signature = ''
  let pending = false
  function aim(keys: number[], held: number[], now: number) {
    const active = targets(right, keys)
    const next = active.join(',') + ':' + held.join(',')
    if (next === signature) return false
    started = signature ? now : now - 300
    signature = next
    pending = true
    from.copy(drift)
    to.set(0, 0, 0)
    let reach = 0
    active.forEach((k, i) => {
      if (k === null) return
      const delta = contact(k, true).sub(rest[i])
      if (i === 4) delta.multiplyScalar(0.5)
      if (delta.lengthSq() > reach) {
        reach = delta.lengthSq()
        to.set(delta.x * 0.41, Math.max(0, delta.y * 0.62), delta.z * 0.66)
      }
    })
    active.forEach((k, i) => {
      starts[i].copy(tips[i])
      if (k !== null) ends[i].copy(contact(k, true))
      else {
        ends[i].copy(rest[i]).add(to)
        if (i === 4) ends[i].z -= to.z * 0.61
        // Relax the neighbouring fingers during long reaches.
        ends[i].y += Math.abs(to.z) * 0.135
      }
      const u = fingers[i].uniforms
      u.enabled.value = Number(k !== null)
      u.tint.value.set(k === null ? '#7589f2' : held.includes(k) ? '#00d196' : '#b14dff')
    })
    return true
  }
  function draw(now: number, reduce: boolean) {
    if (!pending) return false
    const u = reduce ? 1 : T.MathUtils.smootherstep(now - started, 0, 265)
    drift.lerpVectors(from, to, u)
    const middle = new V(3.12, 2.77, 3.55).add(drift)
    const palmRings = [
      [-0.03, 0.15, -1.08],
      [0, 0.12, -0.91],
      [0, 0.075, -0.54],
      [0.02, 0, 0.24],
      [0.095, -0.12, 1.08],
      [0.14, -0.27, 1.83],
      [0.11, -0.31, 2.33],
      [0.045, -0.38, 3.24],
    ]
    palm.reshape(
      palmRings.map(([x, y, z]) => new V(x, y, z).add(middle)),
      [0.03, 1.42, 1.86, 2.01, 1.93, 1.54, 1.29, 1.37],
      [0.02, 0.37, 0.45, 0.52, 0.65, 0.57, 0.53, 0.52],
    )
    for (let i = 0; i < 5; i++) {
      const tip = tips[i].lerpVectors(starts[i], ends[i], u)
      tip.y += Math.sin(u * Math.PI) * Math.min(0.6, starts[i].distanceTo(ends[i]) * 0.28)
      const thumb = i === 4
      const knuckle = thumb
        ? new V(0.78, -0.21, 1.26)
        : new V((i - 1.5) * 0.88, (i - 1.5) * 0.092, [0.03, -0.39, -0.64, -0.52][i])
      knuckle.add(middle)
      const axis = tip.clone().sub(knuckle)
      const distance = axis.length()
      axis.normalize()
      const bend = thumb ? new V(1, 0.17, 0.1) : new V(0, 1, -0.28)
      bend.addScaledVector(axis, -bend.dot(axis)).normalize()
      // Flex toward the palm on short reaches and straighten the distal
      // joint when extending to the function row.
      const length = [3.35, 3.99, 4.35, 4.02, 3.47][i]
      const flex = T.MathUtils.clamp(
        Math.sqrt(Math.max(0, length ** 2 - distance ** 2)) * 0.41,
        0.18,
        thumb ? 0.86 : 1.04,
      )
      const joint = (t: number, curl: number) =>
        knuckle
          .clone()
          .lerp(tip, t)
          .addScaledVector(bend, flex * curl)
      const radius = [0.354, 0.404, 0.421, 0.407, 0.474][i]
      const diameters = [
        thumb ? 1.5 : 1.1,
        thumb ? 1.39 : 1.12,
        0.99,
        0.97,
        1.015,
        0.935,
        0.87,
        0.91,
        0.85,
        0.82,
        0.67,
        0.025,
      ].map((x) => x * radius)
      fingers[i].reshape(
        [
          knuckle,
          joint(0.16, 0.42),
          joint(0.46, 0.96),
          joint(0.52, 0.98),
          joint(0.76, 0.68),
          joint(0.81, 0.57),
          joint(0.93, 0.22),
          tip,
        ],
        diameters,
        diameters.map((r) => r * 0.91),
      )
    }
    pending = u < 1
    return pending
  }
  return { root, aim, draw }
}
