export const clamp = (v: number, lo = 0, hi = 1) =>
  Math.max(lo, Math.min(hi, v))
// Same order as the six band energies in the helper's analysis frame.
export const frequencyBands = [
  { id: 'sub', name: 'Sub', hz: '20–60 Hz' },
  { id: 'bass', name: 'Bass', hz: '60–250 Hz' },
  { id: 'low-mid', name: 'Low mid', hz: '250–500 Hz' },
  { id: 'mid', name: 'Mid', hz: '500–2,000 Hz' },
  { id: 'upper', name: 'Upper', hz: '2,000–6,000 Hz' },
  { id: 'treble', name: 'Treble', hz: '6,000–20,000 Hz' },
]
export const allBands = (1 << frequencyBands.length) - 1
export function selectedIndices(mask: number) {
  return frequencyBands.map((_, i) => i).filter(i => (mask & (1 << i)) !== 0)
}
export const defaults = {
  version: 1,
  device: '',
  display: '',
  mode: 'radial',
  bandMask: allBands,
  quality: 'standard',
  anchor: 'bottom-left',
  sensitivity: 1.25,
  height: 2.6,
  smoothing: 0.5,
  gate: 0.002,
  fps: 30,
  width: 400,
  x: 14,
  y: 14,
  opacity: 1,
  clickThrough: true,
  top: true,
  login: false,
  reduced: false,
  paused: false,
  idle: true,
}
export type Settings = typeof defaults
export const choices = {
  mode: ['radial', 'horizontal', 'ripple'],
  quality: ['low', 'standard', 'high'],
  anchor: ['bottom-left', 'bottom-right', 'top-left', 'top-right'],
}
export const limits = {
  sensitivity: [0.1, 4],
  height: [0, 3],
  smoothing: [0, 1],
  gate: [0, 0.05],
  width: [240, 1200],
  x: [0, 16000],
  y: [0, 16000],
  opacity: [0.15, 1],
}
export function settings(input: unknown): Settings {
  const out = { ...defaults }
  if (!input || typeof input !== 'object') return out
  const obj = input as Record<string, unknown>
  if (obj.version !== undefined && obj.version !== 1) return out
  if (obj.bandMask === undefined) {
    const legacyIndex = frequencyBands.findIndex(b => b.id === obj.band)
    if (legacyIndex >= 0) out.bandMask = 1 << legacyIndex
  }
  for (const [k, d] of Object.entries(defaults)) {
    const v = obj[k]
    let ok = typeof v === typeof d
    if (k === 'bandMask') ok = typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= allBands
    if (k in choices)
      ok = choices[k as keyof typeof choices].includes(String(v))
    if (k in limits) {
      const [a, b] = limits[k as keyof typeof limits]
      ok = typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b
    }
    if (k === 'fps') ok = v === 30 || v === 60
    if (k === 'device' || k === 'display')
      ok = typeof v === 'string' && v.length <= 1024 && !/[\x00-\x1f]/.test(v)
    if (ok && k !== 'version') Object.assign(out, { [k]: v })
  }
  return out
}
export interface Frame {
  version: 1
  sequence: number
  timestampMs: number
  bands: number[]
  bins: number[]
  rms: number
  onset: number
  silent: boolean
}
const unit = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1
const vector = (v: unknown, n: number) =>
  Array.isArray(v) && v.length === n && v.every(unit)
export function isFrame(v: any): v is Frame {
  return (
    !!v &&
    v.version === 1 &&
    Number.isSafeInteger(v.sequence) &&
    v.sequence >= 0 &&
    Number.isFinite(v.timestampMs) &&
    v.timestampMs >= 0 &&
    vector(v.bands, 6) &&
    vector(v.bins, 32) &&
    unit(v.rms) &&
    unit(v.onset) &&
    typeof v.silent === 'boolean'
  )
}
export type Option = { id: string; name: string }
export type Preview = 'live' | 'quiet' | 'bass' | 'treble' | 'mixed'
export interface State {
  config: Settings
  devices: Option[]
  displays: Option[]
  status: string
  endpoint: string
  rate: number
  analysisHz: number
  renderHz: number
  bands: number[]
  preview: Preview
}
export interface Bridge {
  read(): Promise<State>
  update(v: Partial<Settings>): Promise<void>
  retry(): void
  preview(v: Preview): void
  fps(v: number): void
  onState(fn: (v: State) => void): () => void
  onFrame(fn: (v: Frame) => void): () => void
}
declare global {
  interface Window {
    reactor: Bridge
  }
}
