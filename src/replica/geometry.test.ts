import { describe, expect, it } from 'vitest'
import { Box3, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { positions } from '../model'
import {
  bodyFeet,
  capGeometry,
  capRise,
  caseAssembly,
  keyPose,
  pitchMM,
  restFeet,
  setBodyColor,
} from './geometry'

describe('physical model', () => {
  it('changes the shell, plate and palm rests while keeping rubber feet dark', () => {
    const side = caseAssembly(false)
    const color = (name: string) =>
      ((side.getObjectByName(name) as Mesh).material as MeshStandardMaterial).color.getHex()
    const colors = () => ['plate', 'case', 'palm'].map(color)
    const white = colors()
    const foot = color('foot')
    expect(white.every((value) => value > 0xdddddd)).toBe(true)
    setBodyColor(side, 'Black')
    expect(colors().every((value) => value < 0x444444)).toBe(true)
    expect(color('foot')).toBe(foot)
    setBodyColor(side, 'White')
    expect(colors()).toEqual(white)
  })

  it('fits MoErgo’s published dimensions with and without palm rests', () => {
    // Measure the actual case and cap meshes at rest, excluding the shadow planes.
    const left = caseAssembly(false)
    const right = left.clone()
    right.scale.x = -1
    const assembly = new Group()
    assembly.add(left, right)
    const cap = capGeometry()
    let lowest = Infinity
    for (const k of positions.keys()) {
      const pose = keyPose(k)
      const key = new Mesh(cap)
      key.position.copy(pose.position)
      key.rotation.copy(pose.rotation)
      key.translateY(capRise)
      assembly.add(key)
      // Sample the central plane of the innermost ring of the dish.
      const points = cap.getAttribute('position')
      const probe = new Vector3(0, points.getY(points.count - 1), 0)
      lowest = Math.min(lowest, key.localToWorld(probe).y * pitchMM)
    }
    expect(lowest).toBeCloseTo(20, 1)
    for (const rests of [false, true]) {
      for (const part of [left, right]) part.getObjectByName('rest')!.visible = rests
      assembly.updateMatrixWorld(true)
      const box = new Box3()
      assembly.traverseVisible((obj) => {
        if (obj instanceof Mesh) box.expandByObject(obj, true)
      })
      const size = box.getSize(new Vector3()).multiplyScalar(pitchMM)
      expect(box.min.y).toBeCloseTo(0)
      expect(size.x).toBeCloseTo(372, 1)
      expect(size.z).toBeCloseTo(rests ? 206 : 168, 1)
      expect(size.y).toBeCloseTo(60, 1)
    }
  })
  it('uses the six leg stud offsets in MoErgo’s mounting drawing on each half', () => {
    const feet = [...bodyFeet, ...restFeet]
    const [x0, z0] = feet[0]
    const mm = (value: number) => Number((value * pitchMM).toFixed(2))
    expect(feet.map(([x, z]) => [mm(x - x0), mm(z - z0)])).toEqual([
      [0, 0],
      [101, 0],
      [0, 89],
      [140, 89],
      [0, 164.75],
      [101, 164.75],
    ])
  })
  it('mirrors every position, including all six thumb keys, across the split', () => {
    const points = positions.map((_, k) => keyPose(k))
    expect(new Set(points.map(({ position: p }) => p.toArray().join(','))).size).toBe(80)
    for (const [k, p] of positions.entries()) {
      if (!p.id.startsWith('LH')) continue
      const other = positions.findIndex((o) => o.id === p.id.replace('LH', 'RH'))
      const a = points[k],
        b = points[other]
      expect(a.right).toBe(false)
      expect(b.right).toBe(true)
      // Rounding the firmware’s rotated centers to hundredths of a key
      // produces a 0.01-unit difference only at thumb position T1.
      expect(a.position.x + b.position.x).toBeCloseTo(p.id === 'LH T1' ? 0.01 : 0, 5)
      expect(a.position.y).toBeCloseTo(b.position.y, 2)
      expect(a.position.z).toBeCloseTo(b.position.z, 2)
      expect(a.rotation.x).toBeCloseTo(b.rotation.x)
      expect(a.rotation.y).toBeCloseTo(-b.rotation.y)
      expect(a.rotation.z).toBeCloseTo(-b.rotation.z)
    }
  })
})
