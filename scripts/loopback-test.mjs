// Play a short quiet local WAV through Windows' default multimedia render endpoint.
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { lines } from '../electron/stream.ts'
import { isFrame } from '../shared/contracts.ts'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
fs.mkdirSync('test-output', { recursive: true })
const rate = 48000,
  frames = 2 * rate,
  wav = Buffer.alloc(44 + 2 * frames)
wav.write('RIFF')
wav.writeUInt32LE(wav.length - 8, 4)
wav.write('WAVEfmt ', 8)
wav.writeUInt32LE(16, 16)
wav.writeUInt16LE(1, 20)
wav.writeUInt16LE(1, 22)
wav.writeUInt32LE(rate, 24)
wav.writeUInt32LE(rate * 2, 28)
wav.writeUInt16LE(2, 32)
wav.writeUInt16LE(16, 34)
wav.write('data', 36)
wav.writeUInt32LE(frames * 2, 40)
for (let i = 0; i < frames; i++)
  wav.writeInt16LE(
    Math.round(
      1900 *
        Math.min(1, i / 480, (frames - i) / 480) *
        Math.sin((2 * Math.PI * 1000 * i) / rate),
    ),
    44 + 2 * i,
  )
fs.writeFileSync('test-output/baseline.wav', wav)
const helper = spawn(
    path.resolve(process.argv[2] || 'build/AudioCapture.exe'),
    [],
    { windowsHide: true },
  ),
  closed = once(helper, 'close')
let active = 0,
  silent = 0,
  mid = 0,
  seen = 0
helper.stderr.pipe(process.stderr)
helper.stdout.setEncoding('utf8').on(
  'data',
  lines((m) => {
    if (m.type === 'capture') console.log('Endpoint', m.endpoint, m.rate)
    if (isFrame(m)) {
      seen++
      if (m.silent) silent++
      else if (m.bands[3] === Math.max(...m.bands)) {
        active++
        mid = Math.max(mid, m.bands[3])
      }
    }
  }),
)
try {
  await sleep(600)
  const p = spawn(
    'powershell.exe',
    [
      '-NoProfile',
      '-Command',
      "(New-Object Media.SoundPlayer ([IO.Path]::GetFullPath('test-output/baseline.wav'))).PlaySync()",
    ],
    { windowsHide: true, stdio: 'inherit' },
  )
  const [rc] = await once(p, 'exit')
  assert.equal(rc, 0)
  await sleep(1100)
  console.log({ seen, active, silent, mid })
  assert.ok(
    active >= 30 && mid > 0.05,
    '1 kHz system playback should drive mid band',
  )
} finally {
  helper.stdin.end()
  await closed
}
