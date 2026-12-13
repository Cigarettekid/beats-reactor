import test from 'node:test'
import assert from 'node:assert/strict'
import {
  layout,
  synthetic,
  target,
  approach,
  bandOnset,
} from '../src/visualizer/motion.ts'
import { defaults, isFrame, settings } from '../shared/contracts.ts'
test('deterministic circular deck and irregular paint', () => {
  for (const q of ['low', 'standard', 'high']) {
    const a = layout(q),
      n = a.cells.length
    assert.ok(n >= 290 && n <= 810)
    assert.deepEqual(a, layout(q))
    assert.ok(a.cells.filter((c) => c.paint).length / n < 0.12)
    assert.ok(new Set(a.cells.map((c) => c.paint)).size === 5)
  }
})
test('mapping, modes, decay and limits', () => {
  const f = synthetic('mixed', 0),
    c = layout('standard').cells[0]
  for (const mode of ['radial', 'horizontal', 'ripple'])
    for (const r of [0, 0.5, 1]) {
      const y = target({ ...c, r, u: r }, { ...defaults, mode }, f, 0, 0, 1)
      assert.ok(y >= 0 && y <= defaults.height)
    }
  assert.equal(target(c, defaults, f, 1, 0, 1), 0)
  assert.equal(target(c, defaults, synthetic('quiet', 1), 0, 0, 1), 0)
  assert.ok(approach(2, 0, 1, 0.5, 0) < 0.02)
  assert.ok(
    Math.abs(
      approach(approach(0, 2, 0.1, 1, 0), 2, 0.1, 1, 0) -
        approach(0, 2, 0.2, 1, 0),
    ) < 1e-10,
  )
})
test('schemas reject bad frames and migrate missing fields', () => {
  const f = synthetic('bass', 1)
  assert.ok(isFrame(f))
  assert.ok(!isFrame({ ...f, bins: [NaN] }))
  assert.deepEqual(settings({ version: 45 }), defaults)
  assert.deepEqual(settings({ width: 600, fps: 4, opacity: NaN }), {
    ...defaults,
    width: 600,
  })
})
test('focused bands drive the rim and exclude other bands in every mapping', () => {
  const rim = { r: 1, u: 1 }
  const ids = ['sub', 'bass', 'low-mid', 'mid', 'upper', 'treble']
  for (const [index, band] of ids.entries()) {
    const f = { ...synthetic('mixed', 0), bins: Array(32).fill(0),
      bands: ids.map((_, i) => Number(i === index)) }
    for (const mode of ['radial', 'horizontal', 'ripple']) {
      assert.ok(target(rim, { ...settings({band}), mode }, f, 0, 0, 0) > 0)
      assert.equal(target(rim, { ...defaults, bandMask: 1 << ((index+1)%6), mode }, f, 0, 0, 0), 0)
    }
  }
  assert.equal(settings({band:'bass'}).bandMask, 2)
  assert.equal(settings({band:'invalid'}).bandMask, defaults.bandMask)
})
test('disabling Upper and Treble removes their lift and ripple onsets', () => {
  const s = { ...defaults, bandMask: 15, mode: 'ripple' }
  const high = { ...synthetic('mixed', 0), bands: [0,0,0,0,1,1], onset: 1 }
  const indices = [0,1,2,3]
  const pulse = bandOnset(high, null, indices)
  assert.equal(pulse, 0)
  for (const r of [0,.2,.5,.9,1]) assert.equal(target({r,u:r}, s, high, 0, 0, pulse), 0)
  const mid = { ...high, bands: [0,0,0,.8,1,1] }
  assert.ok(bandOnset(mid, high, indices) > 0)
  assert.ok(target({r:1,u:1}, s, mid, 0, 0, 0) > 0)
  assert.equal(target({r:0,u:0}, {...s, bandMask:0}, mid, 0, 0, 1), 0)
  for (let mask = 0; mask < 64; mask++) assert.equal(settings({bandMask:mask}).bandMask, mask)
  for (const mask of [-1,64,1.2,'3']) assert.equal(settings({bandMask:mask}).bandMask, defaults.bandMask)
})
test('sensitivity four doubles the previous peak and quiet-signal travel', () => {
  for (const level of [0.03, 1]) {
    const f = { ...synthetic('mixed', 0), bins: Array(32).fill(level) }
    const c = {r:0, u:0}
    assert.equal(target(c, {...defaults, height:3, sensitivity:4}, f, 0, 0, 0),
      2 * 3 * Math.min(1, level*4))
  }
})
