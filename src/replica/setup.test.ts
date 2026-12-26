import { describe, it, expect } from 'vitest'
import * as T from 'three'
import { positions } from '../model'
import { caseAssembly, keyPose, pitchMM } from './geometry'
import { targets, createHand, finger } from './hands'
import { pageFor } from './layerStack'
import { faces } from './key'
import { defaults, mount } from './setup'

describe('hardware adjustments', () => {
  it('keeps all 12 feet on the desk at the full tent and split range', () => {
    const rig = new T.Group()
    const halves = [new T.Group(), new T.Group()]
    const mounts = halves.map((half, i) => {
      const side = caseAssembly(false)
      if (i === 1) side.scale.x = -1
      half.add(side)
      rig.add(half)
      return mount(side, half, i === 1)
    })
    for (const [angle, mm] of [
      [20, 160],
      [11, 85],
      [0, 0],
    ]) {
      mounts.forEach((position) => position(angle, mm))
      rig.updateMatrixWorld(true)
      const feet = rig.getObjectsByProperty('name', 'foot')
      expect(feet).toHaveLength(12)
      for (const foot of feet) {
        const size = new T.Box3().setFromObject(foot, true)
        expect(size.min.y).toBeCloseTo(0, 5)
      }
      const a = feet[0].getWorldPosition(new T.Vector3())
      const b = feet[6].getWorldPosition(new T.Vector3())
      expect((a.x + b.x) * pitchMM).toBeCloseTo(0, 5)
    }
  })
  it('applies extra split symmetrically and returns exactly to the neutral pose', () => {
    for (const right of [false, true]) {
      const half = new T.Group()
      const side = caseAssembly(false)
      half.add(side)
      const position = mount(side, half, right)
      position(0, 130)
      expect(half.position.x * pitchMM).toBeCloseTo(right ? 65 : -65)
      position(20, 0)
      position(0, 0)
      expect(half.position.length()).toBe(0)
    }
  })
})

describe('hand choreography', () => {
  it('mirrors finger assignments for the complete board', () => {
    for (const [k, p] of positions.entries()) {
      const right = keyPose(k).right
      const pair = positions.findIndex((o) => o.id.slice(2) === p.id.slice(2) && o.id !== p.id)
      expect(finger(k)).toBe(finger(pair))
      expect(targets(!right, [k])).toEqual([null, null, null, null, null])
      expect(targets(right, [k])[finger(k)]).toBe(k)
    }
    expect(targets(false, [69, 38, 35])).toEqual([35, null, null, 38, 69])
    expect(targets(true, [41, 42, 43, 44, 74])).toEqual([44, 43, 42, 41, 74])
  })
  it('reserves an adjacent finger for paired inner or outer columns', () => {
    expect(targets(false, [39, 38, 38, 69])).toEqual([null, null, 38, 39, 69])
    expect(targets(true, [40, 41, 74])).toEqual([null, null, 41, 40, 74])
    expect(targets(true, [45, 44])).toEqual([45, 44, null, null, null])
    expect(targets(false, [35, 34])).toEqual([34, 35, null, null, null])
  })
  it('produces finite hand meshes for every key and honors reduced motion', () => {
    const hands = [createHand(false), createHand(true)]
    for (const [k] of positions.entries()) {
      const hand = hands[Number(keyPose(k).right)]
      hand.aim([k], [], 0)
      expect(hand.draw(5, true)).toBe(false)
      for (const component of hand.root.children) {
        const geometry = (component as T.Mesh).geometry
        expect(geometry.getAttribute('position').array.every(Number.isFinite)).toBe(true)
      }
    }
    const left = hands[0]
    left.aim([0], [0], 10)
    expect(left.draw(80, false)).toBe(true)
    expect(left.draw(500, false)).toBe(false)
    expect(left.aim([0], [0], 550)).toBe(false)
  })
})
describe('layer presentation', () => {
  it('pages by position rather than assuming contiguous layer ids', () => {
    const layers = [32, 36, 37, 48, 49].map((id) => ({ id, name: 'Example', keys: [] }))
    expect(pageFor(layers, 37)).toBe(0)
    expect(pageFor(layers, 48)).toBe(1)
    expect(pageFor(layers, 999)).toBe(0)
  })
  it('keeps input labels and RGB values independent of display finishes', () => {
    const props = {
      base: 0,
      layer: 0,
      lights: true,
      colors: ['#abcdef', '#fff invalid'],
      legends: { 0: 'Å' },
    }
    const layout = faces(props)
    expect(layout[0].tap).toBe('Å')
    expect(layout[0].led).toBe('#abcdef')
    expect(layout[1].led).toBe('')
    const aurora = faces(props, { ...defaults, finish: 'Graphite', glow: 'Aurora' })
    expect(aurora[0].ink).toBe('#ffffff')
    expect(aurora[0].tap).toBe(layout[0].tap)
    expect(new Set(aurora.map((c) => c.led)).size).toBeGreaterThan(20)
    expect(aurora[0].led).not.toBe(layout[0].led)
  })
})
