import fs from 'node:fs'
import path from 'node:path'
import { packager } from '@electron/packager'
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
const stage = fs.mkdtempSync(path.resolve('build', 'stage-'))
fs.mkdirSync(path.join(stage, 'build'))
for (const f of ['main.cjs', 'preload.cjs'])
  fs.copyFileSync(path.join('build', f), path.join(stage, 'build', f))
fs.cpSync('dist', path.join(stage, 'dist'), { recursive: true })
fs.writeFileSync(
  path.join(stage, 'package.json'),
  JSON.stringify({
    name: pkg.name,
    version: pkg.version,
    main: pkg.main,
    description: pkg.description,
  }),
)
fs.mkdirSync(path.join(stage, 'licenses'))
for (const p of ['three', 'react', 'react-dom', 'scheduler'])
  fs.copyFileSync(
    path.join('node_modules', p, 'LICENSE'),
    path.join(stage, 'licenses', p + '.txt'),
  )
const [folder] = await packager({
  dir: stage,
  out: path.join('release', pkg.version),
  name: 'Reactor Beats',
  platform: 'win32',
  arch: 'x64',
  electronVersion: pkg.devDependencies.electron,
  asar: true,
  prune: false,
  overwrite: true,
  extraResource: path.resolve('build/AudioCapture.exe'),
})
fs.copyFileSync('docs/User Manual.txt', path.join(folder, 'User Manual.txt'))
console.log('Portable application:', folder)
