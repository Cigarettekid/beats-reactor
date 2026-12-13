import test from 'node:test'
import assert from 'node:assert/strict'
import { lines } from '../electron/stream.ts'
test('split UTF-8 decoded chunks, malformed and overlong records recover', () => {
  const out = [],
    feed = lines((v) => out.push(v))
  feed('{"version":')
  feed('1}\ninvalid\n')
  feed('x'.repeat(65537))
  feed('}\n{"ok":true}\n')
  assert.deepEqual(out, [{ version: 1 }, { ok: true }])
})
