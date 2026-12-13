import { rolldown } from 'rolldown'
import { copyFileSync } from 'node:fs'
const bundle = await rolldown({
  input: 'electron/main.ts',
  platform: 'node',
  external: ['electron', /^node:/],
})
await bundle.write({ file: 'build/main.cjs', format: 'cjs' })
await bundle.close()
copyFileSync('electron/preload.cjs', 'build/preload.cjs')
