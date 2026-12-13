import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  choices,
  frequencyBands,
  allBands,
  limits,
  type Preview,
  type Settings,
  type State,
} from '../shared/contracts.ts'
import './settings.css'
const api = window.reactor
function App() {
  const [state, set] = useState<State | null>(null)
  useEffect(() => {
    const off = api.onState(set)
    void api.read().then(set)
    return off
  }, [])
  if (!state) return null
  const c = state.config
  function change(k: keyof Settings, v: string | number | boolean) {
    const next = { ...c, [k]: v }
    set((s) => s && { ...s, config: next })
    void api.update({ [k]: v })
  }
  function select(
    k: keyof Settings,
    label: string,
    opts: { id: string; name: string }[],
  ) {
    return (
      <label>
        {label}
        <select
          value={String(c[k])}
          onChange={(e) =>
            change(k, k === 'fps' ? Number(e.target.value) : e.target.value)
          }
        >
          {opts.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
    )
  }
  const opts = (a: (string | number)[]) =>
    a.map((i) => ({ id: String(i), name: String(i).replaceAll('-', ' ') }))
  function range(k: keyof typeof limits, label: string, step: number) {
    const [min, max] = limits[k]
    return (
      <label>
        {label}
        <span className="control">
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={c[k]}
            onChange={(e) => change(k, Number(e.target.value))}
          />
          <output>{c[k]}</output>
        </span>
      </label>
    )
  }
  function offset(k: 'x' | 'y') {
    return (
      <label>
        {k.toUpperCase()} offset (px)
        <input
          type="number"
          min="0"
          max="16000"
          value={c[k]}
          onChange={(e) =>
            change(k, Math.max(0, Math.min(16000, Number(e.target.value))))
          }
        />
      </label>
    )
  }
  function check(k: keyof Settings, label: string) {
    return (
      <label className="check">
        <input
          type="checkbox"
          checked={Boolean(c[k])}
          onChange={(e) => change(k, e.target.checked)}
        />
        {label}
      </label>
    )
  }
  return (
    <>
      <header>
        <h1>Beats Reactor</h1>
        <span>Settings</span>
      </header>
      <section>
        <h2>Audio input</h2>
        {select('device', 'Output device', [
          { id: '', name: 'Follow default output' },
          ...state.devices,
          ...(c.device && !state.devices.some((d) => d.id === c.device)
            ? [{ id: c.device, name: 'Disconnected output' }]
            : []),
        ])}
        <div className="status">
          <strong>{state.status}</strong>
          <button onClick={() => api.retry()}>Reconnect</button>
          <small>
            {state.endpoint || 'Awaiting render endpoint'} · {state.rate} Hz ·{' '}
            {state.analysisHz} analysis Hz · {state.renderHz} render FPS
          </small>
          <div className="bands" role="group" aria-label="Motion frequency band">
            <button aria-pressed={c.bandMask === allBands} onClick={() => change('bandMask', allBands)}>All bands</button>
            {frequencyBands.map((b, i) => (
              <button key={b.id} title={b.hz} aria-label={b.name + ', ' + b.hz}
                aria-pressed={Boolean(c.bandMask & (1 << i))} onClick={() => change('bandMask', c.bandMask ^ (1 << i))}>
                <meter aria-hidden="true" min="0" max="1" value={state.bands[i]} />
                {b.name}
              </button>
            ))}
          </div>
          <small>{c.bandMask ? 'Click bands to include or exclude them from motion.' :
            'No bands selected. Choose a band to resume motion.'}</small>
        </div>
        {range('gate', 'Noise gate (linear RMS)', 0.001)}
        {range('sensitivity', 'Sensitivity', 0.05)}
      </section>
      <section>
        <h2>Movement</h2>
        {select('mode', 'Frequency mapping', opts(choices.mode))}
        {range('height', 'Base travel (block widths)', 0.05)}
        {range('smoothing', 'Smoothing', 0.05)}
        {check('reduced', 'Reduced motion')}
        {check('paused', 'Pause capture and motion')}
        <label>
          Source
          <select
            value={state.preview}
            onChange={(e) => api.preview(e.target.value as Preview)}
          >
            <option value="live">Live system audio</option>
            {['quiet', 'bass', 'treble', 'mixed'].map((v) => (
              <option key={v} value={v}>
                Synthetic preview · {v}
              </option>
            ))}
          </select>
        </label>
      </section>
      <section>
        <h2>Widget</h2>
        {select('quality', 'Deck detail', opts(choices.quality))}
        {select('fps', 'Frame rate cap', opts([30, 60]))}
        {range('width', 'Widget width (px)', 1)}
        {range('opacity', 'Opacity', 0.05)}
        {select('display', 'Display', [
          { id: '', name: 'Primary display' },
          ...state.displays,
        ])}
        {select('anchor', 'Anchor', opts(choices.anchor))}
        {offset('x')}
        {offset('y')}
        {check('clickThrough', 'Click-through (unlock to drag)')}
        {check('top', 'Always on top')}
        {check('idle', 'Skip unchanged frames at rest')}
        {check('login', 'Launch on login (portable build)')}
      </section>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
