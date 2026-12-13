import { mkdirSync, readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
mkdirSync('build', { recursive: true })
const dir = 'native/AudioCapture'
const csc = path.join(
  process.env.SystemRoot,
  'Microsoft.NET',
  'Framework64',
  'v4.0.30319',
  'csc.exe',
)
const r = spawnSync(
  csc,
  [
    '/nologo',
    '/optimize+',
    '/platform:x64',
    '/out:build/AudioCapture.exe',
    '/r:System.Web.Extensions.dll',
    ...readdirSync(dir)
      .filter((f) => f.endsWith('.cs'))
      .sort()
      .map((f) => path.join(dir, f)),
  ],
  { stdio: 'inherit', windowsHide: true },
)
if (r.error) throw r.error
process.exitCode = r.status ?? 1
