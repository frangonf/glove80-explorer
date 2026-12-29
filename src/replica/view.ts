import type { BodyColor } from '../casePlan'
import * as T from 'three'
import { bodyFeet, capGeometry, caseAssembly, halfSpan, pitchMM, setBodyColor } from './geometry'
import { bankLighting, buildKeys, switches, type Face } from './key'

import { createHand } from './hands'
import { createLayerStack, type LayoutLayer } from './layerStack'
import { defaults, mount, stems, type Setup } from './setup'

export type Settings = Setup & {
  body: BodyColor
  layers: LayoutLayer[]
  layer: number
  selected: number[]
  held: number[]
  dark: boolean
  hand: number
  zoom: number
  expanded: boolean
  rests: boolean
}
const home = () => ({ yaw: 0, elevation: 1.105, x: 0, y: 0 })
export const angles = ['Perspective', 'Top', 'Profile', 'Rear', 'Underside'] as const
export type Angle = (typeof angles)[number]

export function createView(
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
  buttons: HTMLElement,
) {
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(20, 1, 0.1, 100)
  const raycaster = new T.Raycaster()
  const keyLight = new T.DirectionalLight('#fffaf3', 1.96)
  keyLight.position.set(-8, 15, -7)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(2048, 1024)
  Object.assign(keyLight.shadow.camera, { left: -12, right: 12, bottom: -9, top: 9, near: 0.1, far: 36 })
  keyLight.shadow.normalBias = 0.018
  keyLight.shadow.bias = -0.00015
  keyLight.shadow.radius = 3
  const rim = new T.DirectionalLight('#e4e6ff', 1.14)
  rim.position.set(7, 4, 5)
  const fill = new T.HemisphereLight('#f8faff', '#b5bcdf', 1.04)
  const undersideLight = new T.DirectionalLight('#fff8eb', 0)
  undersideLight.position.set(-6, -9, -3)
  scene.add(keyLight, rim, fill, undersideLight)

  const keys = buildKeys(capGeometry())
  const left = caseAssembly()
  const right = left.clone()
  right.scale.x = -1
  const halves = [new T.Group(), new T.Group()]
  halves[0].add(left)
  halves[1].add(right)
  for (const key of keys) halves[Number(key.right)].add(key.frame)
  const banks = halves.map((half, i) =>
    switches(
      keys.filter((k) => Number(k.right) === i).map((k) => k.frame),
      half,
    ),
  )
  const mounts = [mount(left, halves[0], false), mount(right, halves[1], true)]
  let stack: ReturnType<typeof createLayerStack> | undefined
  let hands: ReturnType<typeof createHand>[] = []
  scene.add(...halves)
  const shadows = scene.getObjectsByProperty('name', 'ground')
  const cameraState = home()
  const rests = [left, right].map((g) => g.getObjectByName('rest')!)
  let expanded = 0
  let targetElevation = home().elevation
  let animating = false
  let animationStart = 0,
    fromExpanded = 0,
    fromElevation = 0
  let topDown = false
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let settings: Settings = {
    ...defaults,
    body: 'White',
    layers: [],
    layer: 0,
    held: [],
    selected: [],
    hand: 0,
    zoom: 100,
    dark: false,
    expanded: false,
    rests: false,
  }
  let width = 0,
    height = 0,
    pending = 0,
    disposed = false
  let faces: Face[] = []
  let simulated = false,
    bankReady = false,
    framing = true
  function ambient() {
    // At night reduce the studio fill, preserving the contrast of the LEDs.
    const night = settings.dark && simulated
    fill.intensity = night ? 0.61 : settings.dark ? 0.91 : 1.04
    keyLight.intensity = night ? 1.19 : 1.96
    rim.intensity = night ? 0.85 : 1.14
  }
  let hover: number | null = null
  const pressed = new Set<number>()
  const pickables = () => keys.filter((key) => !settings.hand || settings.hand === 1 + Number(key.right))

  let lift = 0,
    liftFrom = 0,
    liftTo = 0,
    liftTime = 0
  const follow = new T.Vector3(0, 0, 1)
  let lastFrame = 0
  const aiming = () => [...new Set([...pressed, ...settings.held, ...settings.selected])]
  function aim() {
    const now = performance.now()
    const targets = aiming()
    for (const hand of hands)
      if (hand.root.visible && hand.aim(targets, settings.held, now)) invalidate()
  }
  function draw() {
    pending = 0
    if (!width || !height || disposed) return
    // An RGB-only frame changes uniforms. Leave camera fitting, key hit
    // targets, DOM transforms and the cached shadow map untouched.
    if (!framing) {
      renderer.render(scene, camera)
      return
    }
    framing = false
    const now = performance.now()
    const elapsed = now - lastFrame
    lastFrame = now
    const { hand, zoom } = settings
    const stacking = !!settings.layers.length
    if (lift !== liftTo && !settings.expanded) {
      const t = reduce.matches ? 1 : T.MathUtils.smootherstep(now - liftTime, 0, 220)
      lift = T.MathUtils.lerp(liftFrom, liftTo, t)
      keys.forEach((key) => key.xray(lift))
      hands.forEach((h) => (h.root.position.y = lift * 0.78))
      if (t < 1) invalidate()
    }
    for (const hand of hands) if (hand.root.visible && hand.draw(now, reduce.matches)) invalidate()
    if (animating) {
      const t = reduce.matches ? 1 : T.MathUtils.smootherstep(performance.now() - animationStart, 0, 410)
      const next = settings.expanded ? 1 : 0
      expanded = T.MathUtils.lerp(fromExpanded, next, t)
      cameraState.elevation = T.MathUtils.lerp(fromElevation, targetElevation, t)
      animating = t < 1
      for (const bank of banks) bank.moving.position.y = 1.42 * expanded
      for (const key of keys) key.explode(expanded)
      keyLight.shadow.radius = 3 + expanded * 12
      renderer.shadowMap.needsUpdate = !animating
      if (animating) invalidate()
    }
    const { yaw, elevation, x, y } = cameraState
    const span = halfSpan / 2 + settings.gap / (pitchMM * 2)
    const target = stacking
      ? new T.Vector3()
      : new T.Vector3(hand === 0 ? 0 : hand === 1 ? -span : span, 1.3, 0)
    const distance = stacking ? 63 : topDown ? 450 : hand ? 22 : 34 + settings.gap / pitchMM
    camera.near = distance - 19
    camera.far = distance + 19
    camera.position.setFromSphericalCoords(distance, Math.PI / 2 - elevation, yaw).add(target)
    // An explicit pitch keeps drag continuous through both vertical poles.
    camera.rotation.set(-elevation, yaw, 0, 'YXZ')
    const below = camera.position.y < 0
    shadows.forEach((shadow) => (shadow.visible = !below))
    undersideLight.intensity = 1.96 * T.MathUtils.smoothstep(-camera.position.y, 0, 9)
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
    camera.aspect = width / height
    camera.zoom = 1
    camera.clearViewOffset()

    // Fit to the visible caps, including the rear row when the camera drops
    // down to desk level. A projected center also drives keyboard focus.
    const bounds = new T.Box2()
    const sample = new T.Vector3()
    const include = (p: T.Vector3) => {
      p.project(camera)
      bounds.expandByPoint(new T.Vector2(p.x, p.y))
    }
    const visible = stacking ? [] : pickables()
    if (stacking && stack)
      for (const card of stack.group.children) {
        if (card.visible)
          for (const x of [-12.5, 12.5])
            for (const y of [-4.7, 4.7]) include(sample.set(x, y, 0).applyMatrix4(card.matrixWorld))
      }
    for (const { frame } of visible) {
      for (const x of [-0.54, 0.54])
        for (const z of [-0.54, 0.54]) {
          include(
            sample
              .set(x, 0.511 + lift * 0.78, z)
              .applyMatrix4(frame.matrixWorld)
              .addScaledVector(camera.up, expanded * 3.55),
          )
          include(sample.set(x, -0.34, z).applyMatrix4(frame.matrixWorld))
        }
    }
    for (const side of [left, right]) {
      if (!side.parent?.visible) continue
      for (const [x, z] of [
        [-0.27, 0.3],
        [3.4, -0.14],
        [5.23, -0.09],
        [6.31, 0.69],
        [-0.27, 6.65],
        [7.2, 8.58],
      ]) {
        const h = z < 1 ? 2.9 : 1.55
        include(sample.set(x - halfSpan, h, z - 4.1).applyMatrix4(side.matrixWorld))
      }
      for (const [x, z] of bodyFeet) {
        const extension = Math.tan(T.MathUtils.degToRad(settings.tent)) * (x - bodyFeet[0][0])
        include(sample.set(x - halfSpan, -extension, z - 4.1).applyMatrix4(side.matrixWorld))
      }
      if (settings.hands && !settings.expanded) {
        for (const x of [1.1, 5.4])
          include(sample.set(x - halfSpan, 2.4, 6.51).applyMatrix4(side.matrixWorld))
      }
      if (settings.rests)
        for (const x of [-0.25, 6.08])
          for (const h of [0, 1.2])
            include(sample.set(x - halfSpan, h, 6.53).applyMatrix4(side.matrixWorld))
    }
    const size = bounds.getSize(new T.Vector2())
    const center = bounds.getCenter(new T.Vector2())
    const fit = Math.min(1.84 / size.x, (below ? 1.64 : 1.8) / size.y)
    // Move the center as a fraction of the framing bounds. Include all
    // selected keys so a bilateral chord never zooms onto only one hand.
    const desired = new T.Vector3(0, 0, 1)
    if (settings.follow && !stacking) {
      const tracked = new T.Box2()
      for (const k of [...settings.selected, ...settings.held]) {
        const key = keys[k]
        if (!key || !key.frame.parent?.visible) continue
        const point = key.cap.getWorldPosition(sample).project(camera)
        tracked.expandByPoint(new T.Vector2(point.x, point.y))
      }
      if (!tracked.isEmpty()) {
        const focus = tracked.getCenter(new T.Vector2())
        const extent = tracked.getSize(new T.Vector2())
        const scale = Math.min(hand ? 1.46 : 1.76, 1.43 / (fit * Math.max(extent.x, extent.y)))
        desired.set(
          (focus.x - center.x) * fit * 0.83,
          (focus.y - center.y) * fit * 0.83,
          Math.max(1, scale),
        )
      }
    }
    if (follow.distanceTo(desired) > 0.001 && !reduce.matches && !stacking) {
      follow.lerp(desired, 1 - Math.exp(-Math.min(elapsed, 80) / 95))
      invalidate()
    } else follow.copy(desired)
    camera.zoom = fit * (stacking ? 1 : zoom / 100) * follow.z
    center.x += follow.x / fit
    center.y += follow.y / fit
    camera.setViewOffset(
      width,
      height,
      (center.x * camera.zoom * width) / 2 - x,
      (-center.y * camera.zoom * height) / 2 - y,
      width,
      height,
    )
    renderer.render(scene, camera)
    if (stacking && stack)
      stack.group.children.forEach((card, i) => {
        const button = buttons.children[i] as HTMLElement
        if (!button || !card.visible) return
        const pt = sample.set(-9.9, 0, 0.1).applyMatrix4(card.matrixWorld).project(camera)
        button.style.transform =
          'translate(' + ((pt.x + 1) * width) / 2 + 'px,' + ((1 - pt.y) * height) / 2 + 'px)'
      })
    for (const { cap } of visible) {
      const button = buttons.children[cap.userData.key] as HTMLElement
      if (!button) continue
      const pt = sample.set(0, 0.202, 0).applyMatrix4(cap.matrixWorld).project(camera)
      button.style.transform =
        'translate(' + ((pt.x + 1) * width) / 2 + 'px,' + ((1 - pt.y) * height) / 2 + 'px)'
    }
  }
  function schedule() {
    if (!pending && !disposed) pending = requestAnimationFrame(draw)
  }
  function invalidate(shadows = false) {
    if (shadows) renderer.shadowMap.needsUpdate = true
    framing = true
    schedule()
  }
  function illuminate(colors?: string[]) {
    if (disposed) return
    if (colors && !bankReady) {
      // Clone the mirrored side before adding the left side's attributes.
      bankLighting(
        right,
        banks[1].collar,
        keys.filter((key) => key.right),
      )
      bankLighting(
        left,
        banks[0].collar,
        keys.filter((key) => !key.right),
      )
      bankReady = true
    }
    const enabled = colors !== undefined
    let changed = simulated !== enabled
    if (changed) {
      simulated = enabled
      ambient()
    }
    for (let k = 0; k < keys.length; k++) {
      if (keys[k].illuminate(colors?.[k])) changed = true
    }
    if (changed && !settings.layers.length) schedule()
  }
  function refresh(force = false) {
    let changed = false
    faces.forEach((face, k) => {
      if (keys[k].update(face, hover === k, pressed.has(k), force)) changed = true
    })
    if (changed) invalidate()
  }
  function resize() {
    if (width === canvas.clientWidth && height === canvas.clientHeight) return
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    renderer.setPixelRatio(Math.min(2, Math.max(1.25, devicePixelRatio)))
    renderer.setSize(width, height, false)
    invalidate()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  document.fonts.ready.then(() => {
    if (!disposed) refresh(true)
  })
  invalidate(true)
  return {
    illuminate,
    update(next: Settings, newFaces: Face[]) {
      const stacking = !!next.layers.length
      const moving = settings.tent !== next.tent || settings.gap !== next.gap
      const layout =
        moving ||
        !!settings.layers.length !== stacking ||
        settings.hands !== next.hands ||
        settings.hand !== next.hand ||
        settings.rests !== next.rests ||
        settings.expanded !== next.expanded
      if (layout || next.zoom !== settings.zoom) {
        cameraState.x = cameraState.y = 0
        invalidate(layout)
      }
      if (moving) {
        mounts.forEach((position) => position(next.tent, next.gap))
        const range = 12 + next.gap / (2 * pitchMM)
        keyLight.shadow.camera.left = -range
        keyLight.shadow.camera.right = range
        keyLight.shadow.camera.updateProjectionMatrix()
      }
      if (next.body !== settings.body) {
        setBodyColor(left, next.body)
        setBodyColor(right, next.body)
        invalidate()
      }
      if (next.stem !== settings.stem) {
        banks.forEach((bank) => bank.red.color.set(stems[next.stem]))
        invalidate()
      }
      if (stacking) {
        if (!stack) {
          stack = createLayerStack()
          scene.add(stack.group)
        }
        if (stack.update(next.layers, next.layer, stack.hover, next.dark)) invalidate()
      }
      if (stack) stack.group.visible = stacking
      if (stacking !== !!settings.layers.length) {
        if (stacking) {
          animating = false
          keyLight.shadow.radius = 3
          expanded = 0
          for (const bank of banks) bank.moving.position.y = 0
          for (const key of keys) key.explode(0)
        }
        Object.assign(cameraState, home())
        topDown = false
        if (stacking) Object.assign(cameraState, { yaw: -0.075, elevation: 0.34 })
      }
      if (next.hands && !hands.length) {
        hands = [createHand(false), createHand(true)]
        hands.forEach((hand, i) => halves[i].add(hand.root))
      }
      hands.forEach((hand) => {
        hand.root.visible = next.hands && !next.expanded && !stacking
        hand.root.position.y = lift * 0.78
      })
      if (
        next.follow !== settings.follow ||
        (next.follow &&
          (next.selected.join() != settings.selected.join() || next.held.join() != settings.held.join()))
      )
        invalidate()
      const showGhost = next.xray && next.held.length > 0 && !next.expanded && !stacking
      const rising = showGhost && (!liftTo || next.layer !== settings.layer)
      if (rising && faces.length && next.layer !== settings.layer) keys.forEach((key) => key.preserve())
      if ((!showGhost && liftTo) || (rising && next.layer !== settings.layer && faces.length)) {
        liftTime = performance.now()
        liftFrom = lift
        liftTo = Number(showGhost)
        if (next.expanded) {
          lift = 0
          hands.forEach((hand) => (hand.root.position.y = 0))
          keys.forEach((key) => key.xray(0))
        }
        invalidate()
      }
      const themeChanged = next.dark !== settings.dark
      if (settings.expanded !== next.expanded && !stacking) {
        animating = true
        topDown = false
        animationStart = performance.now()
        fromExpanded = expanded
        fromElevation = cameraState.elevation
        cameraState.yaw = 0
        targetElevation = next.expanded ? 0.4 : home().elevation
      }
      rests.forEach((rest) => (rest.visible = next.rests))
      halves[0].visible = !stacking && next.hand !== 2
      halves[1].visible = !stacking && next.hand !== 1
      settings = next
      if (themeChanged) {
        ambient()
        invalidate()
      }
      faces = newFaces
      aim()
      refresh()
    },
    reveal(k: number) {
      if (Math.sin(cameraState.elevation) < 0) {
        this.orient('Top')
        cancelAnimationFrame(pending)
        draw()
      }
      const pt = new T.Vector3(0, 0.202, 0).applyMatrix4(keys[k].cap.matrixWorld).project(camera)
      cameraState.x += ((T.MathUtils.clamp(pt.x, -0.89, 0.89) - pt.x) * width) / 2
      cameraState.y -= ((T.MathUtils.clamp(pt.y, -0.85, 0.85) - pt.y) * height) / 2
      invalidate()
    },
    hover(k: number | null) {
      if (hover === k) return
      hover = k
      refresh()
    },
    press(k: number, down: boolean) {
      if (down) pressed.add(k)
      else pressed.delete(k)
      aim()
      refresh()
    },
    layerAt(x: number, y: number) {
      if (!stack?.group.visible) return null
      const rect = canvas.getBoundingClientRect()
      raycaster.setFromCamera(
        new T.Vector2((2 * (x - rect.left)) / rect.width - 1, 1 - (2 * (y - rect.top)) / rect.height),
        camera,
      )
      return stack.pick(raycaster)
    },
    highlight(id: number | null) {
      if (
        stack?.group.visible &&
        id !== stack.hover &&
        stack.update(settings.layers, settings.layer, id, settings.dark)
      )
        invalidate()
    },
    pick(x: number, y: number) {
      const rect = canvas.getBoundingClientRect()
      raycaster.setFromCamera(
        new T.Vector2((2 * (x - rect.left)) / rect.width - 1, 1 - (2 * (y - rect.top)) / rect.height),
        camera,
      )
      const hit = raycaster.intersectObjects(
        pickables().map((k) => k.cap),
        false,
      )[0]
      if (!hit) return null
      // At grazing and inverted angles, a ray can pass through the shell or
      // a palm rest before reaching a cap on the other side.
      if (Math.sin(cameraState.elevation) < 0.72) {
        const occluders: T.Mesh[] = []
        scene.traverseVisible((obj) => {
          if (
            obj instanceof T.Mesh &&
            !obj.userData.overlay &&
            obj.name !== 'ground' &&
            obj.userData.key === undefined
          )
            occluders.push(obj)
        })
        raycaster.far = hit.distance
        const blocked = raycaster.intersectObjects(occluders, false).length > 0
        raycaster.far = Infinity
        if (blocked) return null
      }
      return hit.object.userData.key as number
    },
    move(dx: number, dy: number, pan: boolean) {
      if (pan) {
        const limit = Math.max(0.2, (settings.zoom / 100 - 0.75) / 2)
        cameraState.x = T.MathUtils.clamp(cameraState.x + dx, -width * limit, width * limit)
        cameraState.y = T.MathUtils.clamp(cameraState.y + dy, -height * limit, height * limit)
      } else {
        topDown = false
        cameraState.yaw -= dx * 0.009
        cameraState.elevation += dy * 0.007
        if (settings.layers.length) {
          cameraState.yaw = T.MathUtils.clamp(cameraState.yaw, -0.78, 0.78)
          cameraState.elevation = T.MathUtils.clamp(cameraState.elevation, 0.12, 0.87)
        }
      }
      invalidate()
    },
    orient(angle: Angle) {
      if (settings.layers.length) {
        Object.assign(cameraState, home(), { yaw: -0.075, elevation: 0.34 })
        invalidate()
        return
      }
      topDown = angle === 'Top'
      Object.assign(cameraState, home())
      if (angle === 'Profile')
        Object.assign(cameraState, { yaw: settings.hand === 2 ? 1.13 : -1.13, elevation: 0.17 })
      else if (angle === 'Rear') Object.assign(cameraState, { yaw: Math.PI, elevation: 0.085 })
      else if (angle === 'Top') cameraState.elevation = Math.PI / 2 - 0.0001
      else if (angle === 'Underside') cameraState.elevation = -0.98
      else if (settings.expanded) cameraState.elevation = 0.4
      if (animating) targetElevation = cameraState.elevation
      invalidate()
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(pending)
      observer.disconnect()
      const materials = new Set<T.Material>()
      const geometries = new Set<T.BufferGeometry>()
      scene.traverse((obj) => {
        if (obj instanceof T.InstancedMesh) obj.dispose()
        if (obj instanceof T.Mesh) {
          materials.add(obj.material)
          geometries.add(obj.geometry)
        }
      })
      for (const m of materials) {
        if ('map' in m && m.map instanceof T.Texture) m.map.dispose()
        m.dispose()
      }
      geometries.forEach((g) => g.dispose())
      keyLight.shadow.dispose()
      renderer.dispose()
    },
  }
}
