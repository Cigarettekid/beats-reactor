import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { isFrame, type Frame, type State } from '../shared/contracts.ts'
import { lines } from './stream.ts'
export class Capture {
  child: ChildProcessWithoutNullStreams | null = null
  timer: ReturnType<typeof setTimeout> | undefined
  failures = 0
  constructor(
    readonly executable: string,
    readonly state: State,
    readonly frame: (f: Frame) => void,
  ) {}
  stop(label: string) {
    clearTimeout(this.timer)
    const old = this.child
    this.child = null
    old?.stdin.end()
    old?.kill()
    Object.assign(this.state, {
      status: label,
      analysisHz: 0,
      rate: 0,
      endpoint: '',
      bands: Array(6).fill(0),
    })
  }
  restart() {
    this.stop('Connecting')
    this.failures = 0
    this.start()
  }
  start() {
    const s = this.state
    const child = spawn(
      this.executable,
      [s.config.device, String(s.config.gate)],
      { shell: false, windowsHide: true, stdio: 'pipe' },
    )
    this.child = child
    let reason = 'Capture stopped',
      frames = 0,
      since = Date.now(),
      sequence = -1
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', (d) => {
      reason = String(d).trim().slice(0, 240)
    })
    child.on('error', (e) => {
      reason = e.message
    })
    child.stdin.on('error', () => {})
    child.stdout.on(
      'data',
      lines((msg: any) => {
        if (this.child !== child || !msg) return
        if (isFrame(msg)) {
          if (msg.sequence <= sequence) return
          sequence = msg.sequence
          frames++
          if (Date.now() - since >= 1000) {
            s.analysisHz = Math.round((frames * 1000) / (Date.now() - since))
            since = Date.now()
            frames = 0
            this.failures = 0
          }
          s.bands = msg.bands
          this.frame(msg)
        } else if (
          msg.type === 'devices' &&
          Array.isArray(msg.devices) &&
          msg.devices.length <= 256 &&
          msg.devices.every(
            (d: any) =>
              d &&
              typeof d.id === 'string' &&
              d.id.length <= 1024 &&
              typeof d.name === 'string' &&
              d.name.length <= 1024,
          )
        ) {
          s.devices = msg.devices.map(
            ({ id, name }: { id: string; name: string }) => ({ id, name }),
          )
        } else if (
          msg.type === 'capture' &&
          Number.isInteger(msg.rate) &&
          msg.rate >= 8000 &&
          msg.rate <= 384000 &&
          typeof msg.endpoint === 'string'
        ) {
          sequence = -1
          s.status = 'Listening'
          s.endpoint = msg.endpoint.slice(0, 1024)
          s.rate = msg.rate
        }
      }),
    )
    child.once('close', () => {
      if (this.child !== child) return
      this.stop(reason)
      if (this.failures++ < 7) {
        const delay = Math.min(15000, 500 * 2 ** (this.failures - 1))
        s.status = reason + ' · retrying'
        this.timer = setTimeout(() => this.start(), delay)
      }
    })
  }
}
