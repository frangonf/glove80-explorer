import * as T from 'three'
import { bodyFeet, halfSpan, pitchMM } from './geometry'

export const finishes = ['Porcelain', 'Graphite', 'Ivory', 'Frosted'] as const
export const stems = {
  Red: '#dd3943',
  Brown: '#915938',
  White: '#ece9e1',
  Pink: '#f56eaf',
  Jade: '#2ba780',
}
export const glowModes = ['Layout', 'Aurora', 'Ice', 'Reactive'] as const
export type Setup = {
  hands: boolean
  follow: boolean
  xray: boolean
  tent: number
  gap: number
  body: 'White' | 'Black'
  finish: (typeof finishes)[number]
  stem: keyof typeof stems
  glow: (typeof glowModes)[number]
}
export const defaults: Setup = {
  hands: false,
  follow: false,
  xray: true,
  tent: 0,
  gap: 0,
  body: 'White',
  finish: 'Porcelain',
  stem: 'Red',
  glow: 'Layout',
}

// Each half pivots about the outer stud line. Extending the threaded
// adjusters preserves the original rest and case meshes, in local space.
export function mount(side: T.Group, half: T.Group, right: boolean) {
  const pivot = bodyFeet[0][0] - halfSpan
  const legs = side.getObjectsByProperty('name', 'leg').map((leg) => {
    const foot = new T.Group()
    foot.add(...leg.children.filter((child) => child.name !== 'sleeve'))
    const rod = new T.Mesh(
      new T.CylinderGeometry(2 / pitchMM, 2 / pitchMM, 1, 16),
      new T.MeshStandardMaterial({ color: '#9196aa', metalness: 0.45, roughness: 0.36 }),
    )
    rod.visible = false
    leg.add(foot, rod)
    return { leg, foot, rod }
  })
  const shadows = side
    .getObjectsByProperty('name', 'ground')
    .map((mesh) => ({ mesh, origin: mesh.position.clone() }))
  return (tent: number, gap: number) => {
    const angle = T.MathUtils.degToRad(tent)
    const sign = right ? -1 : 1
    half.rotation.z = angle * sign
    half.position.x = (pivot * (1 - Math.cos(angle)) - gap / (2 * pitchMM)) * sign
    half.position.y = -pivot * Math.sin(angle)
    for (const { leg, foot, rod } of legs) {
      const extension = Math.tan(angle) * (leg.position.x - pivot)
      foot.position.y = -extension
      foot.rotation.z = -angle
      rod.visible = extension > 0
      rod.position.y = 0.218 - extension * 0.5
      rod.scale.y = extension + 0.105
    }
    for (const { mesh, origin } of shadows) {
      mesh.rotation.set(-Math.PI / 2, 0, -angle, 'ZXY')
      mesh.position
        .copy(origin)
        .sub(new T.Vector3(pivot, 0, 0))
        .applyAxisAngle(new T.Vector3(0, 0, 1), -angle)
        .add(new T.Vector3(pivot, 0, 0))
    }
  }
}
