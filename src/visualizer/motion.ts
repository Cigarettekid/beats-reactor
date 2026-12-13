import { allBands, clamp, defaults, selectedIndices } from '../../shared/contracts.ts'
import type { Frame, Preview, Settings } from '../../shared/contracts.ts'
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function layout(quality: string) {
  const radius = quality === 'low' ? 10 : quality === 'high' ? 16 : 12
  const cells = []
  for (let z = -radius; z <= radius; z++)
    for (let x = -radius; x <= radius; x++) {
      if (Math.hypot(Math.abs(x) + 0.49, Math.abs(z) + 0.49) > radius + 0.4)
        continue
      const rand = random(((x + 40) * 73856093) ^ ((z + 40) * 19349663))
      const paint = rand() < 0.103 ? 1 + Math.floor(rand() * 4) : 0
      cells.push({
        x,
        z,
        r: clamp(Math.hypot(x, z) / radius),
        u: clamp((x / radius + 1) / 2),
        paint,
        tile: Math.floor(rand() * 32),
        tone: 0.76 + rand() * 0.24,
      })
    }
  return { radius, cells }
}
export type Cell = ReturnType<typeof layout>['cells'][number]
export function bandOnset(f: Frame, previous: Frame | null, indices: number[]) {
  let rise = 0
  for (const i of indices) rise = Math.max(rise, f.bands[i] - (previous?.bands[i] ?? 0))
  return clamp(rise * 5)
}
export function target(
  cell: Cell,
  s: Settings,
  f: Frame | null,
  age: number,
  pulseAge: number,
  pulse: number,
  indices = selectedIndices(s.bandMask),
) {
  if (!f || f.silent || age > 0.24 || s.paused || !indices.length) return 0
  const u = s.mode === 'horizontal' ? cell.u : cell.r
  const full = s.bandMask === allBands
  const last = full ? f.bins.length - 1 : indices.length - 1
  const pos = u * last, i = Math.floor(pos), next = Math.min(i + 1, last)
  const left = full ? f.bins[i] : f.bands[indices[i]]
  const right = full ? f.bins[next] : f.bands[indices[next]]
  let e = left + (right - left) * (pos - i)
  if (s.mode === 'ripple')
    e =
      0.58 * e +
      pulse *
        Math.exp(
          -Math.pow((cell.r - pulseAge * 1.65) / 0.17, 2) - pulseAge * 1.1,
        )
  return (
    clamp(e * s.sensitivity) *
    (1 - 0.46 * u) *
    s.height *
    (1 + clamp((s.sensitivity - defaults.sensitivity) / (4 - defaults.sensitivity))) *
    (s.reduced ? 0.25 : 1)
  )
}
export function approach(
  y: number,
  dest: number,
  dt: number,
  smooth: number,
  r: number,
) {
  const tau =
    (dest > y ? 0.033 : 0.095) * (1.35 - 0.55 * r) * (0.65 + 1.8 * smooth)
  return dest + (y - dest) * Math.exp(-dt / tau)
}
export function synthetic(kind: Preview, t: number): Frame {
  const beat = t % 0.6,
    env = Math.exp(-beat * 5)
  const bins = Array.from({ length: 32 }, (_, i) => {
    const low = Math.exp(-Math.pow((i - 5) / 5, 2)) * env,
      high = Math.exp(-Math.pow((i - 27) / 4, 2)) * (0.4 + 0.6 * env)
    return kind === 'bass'
      ? low
      : kind === 'treble'
        ? high
        : kind === 'mixed'
          ? clamp(low + high + 0.45 * Math.pow(Math.sin(i / 6 - t * 2), 4))
          : 0
  })
  return {
    version: 1,
    sequence: Math.floor(t * 50),
    timestampMs: t * 1000,
    bins,
    bands: [1, 6, 12, 18, 24, 29].map((i) => bins[i]),
    rms: Math.max(...bins) / 2,
    onset: beat < 0.05 && kind !== 'quiet' ? 1 : 0,
    silent: kind === 'quiet',
  }
}
