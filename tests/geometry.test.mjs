import test from 'node:test'
import assert from 'node:assert/strict'
import { InstancedMesh, Matrix4, Vector3 } from 'three'
import { positionPlate, stemDepth } from '../src/visualizer/pose.ts'
import { bounds } from '../electron/placement.ts'
import { defaults } from '../shared/contracts.ts'
import { target, synthetic } from '../src/visualizer/motion.ts'
test('rigid plates retain scale, cap registration and concealed stems over full travel', () => {
  const wall = new InstancedMesh(undefined, undefined, 1),
    cap = new InstancedMesh(undefined, undefined, 1),
    m = new Matrix4()
  for (const y of [0, 0.7, 2.5, 3, 6]) {
    positionPlate(wall, cap, m, 0, -3, 4, y)
    wall.getMatrixAt(0, m)
    assert.deepEqual(new Vector3().setFromMatrixScale(m).toArray(), [1, 1, 1])
    const base = m.elements[13]
    assert.ok(base - stemDepth / 2 < 0)
    cap.getMatrixAt(0, m)
    assert.equal(m.elements[12], -3)
    assert.equal(m.elements[14], 4)
    assert.ok(Math.abs(m.elements[13] - base - stemDepth / 2 - 0.002) < 1e-6)
  }
})
test('negative monitor work areas, margins and offset clamping', () => {
  const area = { x: -1920, y: -200, width: 1920, height: 1040 }
  assert.deepEqual(bounds(defaults, area), {
    x: -1906,
    y: 526,
    width: 400,
    height: 300,
  })
  assert.deepEqual(bounds({ ...defaults, anchor: 'top-right' }, area), {
    x: -414,
    y: -186,
    width: 400,
    height: 300,
  })
  assert.deepEqual(
    bounds(
      { ...defaults, width: 1200, x: 15000, y: 15000 },
      { x: 0, y: 0, width: 600, height: 300 },
    ),
    { x: 200, y: 0, width: 400, height: 300 },
  )
})
test('frequency mapping distinguishes directions and ripple wavefront', () => {
  const f = {
    ...synthetic('mixed', 1),
    bins: Array.from({ length: 32 }, (_, i) => i / 31),
  }
  const c = { r: 0, u: 1 }
  assert.equal(target(c, defaults, f, 0, 0, 0), 0)
  assert.ok(target(c, { ...defaults, mode: 'horizontal' }, f, 0, 0, 0) > 1)
  const ring = { r: 0.6, u: 0.4 },
    s = { ...defaults, mode: 'ripple' },
    flat = { ...f, bins: Array(32).fill(0) }
  assert.ok(
    target(ring, s, flat, 0, 0.6 / 1.65, 1) >
      target(ring, s, flat, 0, 0, 1) + 0.5,
  )
})
