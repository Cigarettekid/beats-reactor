import { sculpture } from './visualizer/scene.ts'
import { target, approach, synthetic, bandOnset } from './visualizer/motion.ts'
import type { Frame, State } from '../shared/contracts.ts'
import { allBands, selectedIndices } from '../shared/contracts.ts'
const api = window.reactor
let canvas = document.querySelector('canvas')!
let state: State = await api.read(),
  stage = sculpture(canvas, state.config.quality),
  heights = new Float32Array(stage.cells.length)
let latest: Frame | null = null,
  received = 0,
  pulseTime = -100,
  pulse = 0,
  last = 0,
  raf = 0,
  idleTimer = 0,
  deadline = 0
let dirty = true,
  count = 0,
  reported = performance.now()
let indices = selectedIndices(state.config.bandMask)
function wake() {
  clearTimeout(idleTimer)
  if (!raf && !document.hidden) raf = requestAnimationFrame(tick)
}
function frame(f: Frame, t: number) {
  const previous = latest && t - received < 0.24 ? latest : null
  const full = state.config.bandMask === allBands
  const onset = full ? f.onset : bandOnset(f, previous, indices)
  latest = f
  received = t
  if (onset > 0.12 && (full || t - pulseTime >= 0.16)) {
    pulseTime = t
    pulse = onset
  }
}
const offFrame = api.onFrame((f) => {
  if (state.preview === 'live') {
    frame(f, performance.now() / 1000)
    if (!f.silent) wake()
  }
})
const offState = api.onState((v) => {
  if (v.config.quality !== state.config.quality) {
    stage.dispose()
    const next = canvas.cloneNode() as HTMLCanvasElement
    canvas.replaceWith(next)
    canvas = next
    stage = sculpture(canvas, v.config.quality)
    heights = new Float32Array(stage.cells.length)
  }
  if (v.preview !== state.preview || v.config.bandMask !== state.config.bandMask) {
    indices = selectedIndices(v.config.bandMask)
    latest = null
    pulseTime = -100
  }
  dirty = true
  state = v
  document.body.classList.toggle('unlocked', !v.config.clickThrough)
  wake()
})
function resize() {
  stage.resize()
  dirty = true
  wake()
}
window.addEventListener('resize', resize)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    dirty = true
    wake()
  }
})
document.body.classList.toggle('unlocked', !state.config.clickThrough)
function tick(now: number) {
  raf = 0
  if (document.hidden) return
  if (now < deadline - 0.9) {
    wake()
    return
  }
  const t = now / 1000,
    dt = Math.min(0.25, Math.max(0, t - last)),
    interval = 1000 / state.config.fps
  deadline = deadline < now - interval ? now + interval : deadline + interval
  if (state.preview !== 'live') frame(synthetic(state.preview, t), t)
  let moving = false
  for (let i = 0; i < heights.length; i++) {
    const c = stage.cells[i],
      y = approach(
        heights[i],
        target(c, state.config, latest, t - received, t - pulseTime, pulse, indices),
        dt,
        state.config.smoothing,
        c.r,
      )
    const val = y < 0.001 ? 0 : y
    moving ||= Math.abs(val - heights[i]) > 0.00001
    heights[i] = val
  }
  if (moving || dirty || !state.config.idle) {
    stage.draw(heights)
    count++
    dirty = false
  }
  if (now - reported >= 1000) {
    api.fps((count * 1000) / (now - reported))
    reported = now
    count = 0
  }
  last = t
  const previewing =
    !state.config.paused && ['mixed', 'treble', 'bass'].includes(state.preview)
  if (moving || previewing || !state.config.idle) wake()
  else idleTimer = window.setTimeout(wake, 500)
}
wake()
window.addEventListener(
  'pagehide',
  () => {
    cancelAnimationFrame(raf)
    clearTimeout(idleTimer)
    offFrame()
    offState()
    stage.dispose()
  },
  { once: true },
)
