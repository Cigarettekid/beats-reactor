import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeImage,
  powerMonitor,
  screen,
  session,
  Tray,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
} from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  defaults,
  settings,
  type Settings,
  type State,
} from '../shared/contracts.ts'
import { bounds } from './placement.ts'
import { Capture } from './audio.ts'
const appName = 'Beats Reactor'
app.setName(appName)
app.commandLine.appendSwitch('disable-background-networking')
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => openSettings())
  app.whenReady().then(init)
}
let widget: BrowserWindow,
  panel: BrowserWindow | null = null,
  tray: Tray,
  capture: Capture,
  hidden = false,
  suspended = false,
  quitting = false
let saveTimer: ReturnType<typeof setTimeout>,
  diag: ReturnType<typeof setInterval>
const state: State = {
  config: { ...defaults },
  devices: [],
  displays: [],
  status: 'Starting',
  endpoint: '',
  rate: 0,
  analysisHz: 0,
  renderHz: 0,
  bands: Array(6).fill(0),
  preview: 'live',
}
const file = (name: string) => path.join(app.getAppPath(), 'dist', name)
const configFile = () => path.join(app.getPath('userData'), 'settings.json')
function persist() {
  clearTimeout(saveTimer)
  try {
    const f = configFile()
    fs.mkdirSync(path.dirname(f), { recursive: true })
    fs.writeFileSync(f + '.tmp', JSON.stringify(state.config, null, 2))
    fs.renameSync(f + '.tmp', f)
  } catch (e) {
    console.error('Settings write failed', String(e))
  }
}
function broadcast() {
  for (const win of [widget, panel])
    if (win && !win.isDestroyed()) win.webContents.send('state', state)
}
function trusted(
  e: IpcMainEvent | IpcMainInvokeEvent,
  w: BrowserWindow | null,
  fileName: string,
) {
  return (
    !!w &&
    !w.isDestroyed() &&
    w.webContents === e.sender &&
    e.senderFrame === w.webContents.mainFrame &&
    e.senderFrame.url === pathToFileURL(file(fileName)).href
  )
}
function secure(win: BrowserWindow) {
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.on('will-attach-webview', (e) => e.preventDefault())
  win.setMenuBarVisibility(false)
}
function prefs() {
  return {
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    webSecurity: true,
    preload: path.join(__dirname, 'preload.cjs'),
  }
}
function openSettings() {
  if (!widget) return
  if (panel) {
    panel.show()
    panel.focus()
    return
  }
  panel = new BrowserWindow({
    width: 650,
    height: 790,
    minWidth: 440,
    minHeight: 460,
    title: `${appName} settings`,
    backgroundColor: '#edece6',
    webPreferences: prefs(),
  })
  secure(panel)
  panel.on('closed', () => {
    panel = null
  })
  void panel.loadFile(file('settings.html'))
}
function display() {
  return (
    screen
      .getAllDisplays()
      .find((d) => String(d.id) === state.config.display) ??
    screen.getPrimaryDisplay()
  )
}
function place() {
  widget.setBounds(bounds(state.config, display().workArea))
}
function syncAudio() {
  if (state.config.paused || hidden || suspended || state.preview !== 'live') {
    capture.stop(
      hidden
        ? 'Hidden'
        : suspended
          ? 'Suspended'
          : state.config.paused
            ? 'Paused'
            : 'Synthetic preview',
    )
  } else capture.restart()
}
function update(v: Partial<Settings>) {
  const prev = state.config,
    c = (state.config = settings({ ...prev, ...v, version: 1 }))
  if (
    c.width !== prev.width ||
    c.display !== prev.display ||
    c.anchor !== prev.anchor ||
    c.x !== prev.x ||
    c.y !== prev.y
  )
    place()
  widget.setIgnoreMouseEvents(c.clickThrough)
  widget.setMovable(!c.clickThrough)
  widget.setAlwaysOnTop(c.top)
  widget.setOpacity(c.opacity)
  if (c.login !== prev.login && app.isPackaged)
    app.setLoginItemSettings({ openAtLogin: c.login, path: process.execPath })
  if (
    c.device !== prev.device ||
    c.gate !== prev.gate ||
    c.paused !== prev.paused
  )
    syncAudio()
  persist()
  menu()
  broadcast()
}
function menu() {
  const c = state.config
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Settings…', click: openSettings },
      {
        label: hidden ? 'Show widget' : 'Hide widget',
        click: () => {
          hidden = !hidden
          if (hidden) widget.hide()
          else widget.showInactive()
          syncAudio()
          menu()
          broadcast()
        },
      },
      {
        label: 'Pause',
        type: 'checkbox',
        checked: c.paused,
        click: () => update({ paused: !c.paused }),
      },
      {
        label: 'Click-through (lock position)',
        type: 'checkbox',
        checked: c.clickThrough,
        click: () => update({ clickThrough: !c.clickThrough }),
      },
      {
        label: 'Always on top',
        type: 'checkbox',
        checked: c.top,
        click: () => update({ top: !c.top }),
      },
      {
        label: 'Widget size',
        submenu: [320, 400, 600, 800].map((width) => ({
          label: String(width) + ' px',
          type: 'radio' as const,
          checked: c.width === width,
          click: () => update({ width }),
        })),
      },
      {
        label: 'Reposition on monitor',
        submenu: screen
          .getAllDisplays()
          .map((d) => ({
            label: d.label || String(d.id),
            click: () =>
              update({
                display: String(d.id),
                anchor: 'bottom-left',
                x: 14,
                y: 14,
              }),
          })),
      },
      {
        label: 'Reset defaults',
        click: () => {
          state.preview = 'live'
          update({ ...defaults })
          place()
          syncAudio()
        },
      },
      { type: 'separator' },
      { label: `Quit ${appName}`, click: () => app.quit() },
    ]),
  )
}
function init() {
  try {
    state.config = settings(JSON.parse(fs.readFileSync(configFile(), 'utf8')))
  } catch {
    /* first start or damaged file */
  }
  session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (_d, cb) => cb({ cancel: true }),
  )
  widget = new BrowserWindow({
    show: false,
    transparent: true,
    frame: false,
    backgroundColor: '#00000000',
    focusable: false,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    webPreferences: prefs(),
  })
  secure(widget)
  widget.setAlwaysOnTop(state.config.top)
  widget.setIgnoreMouseEvents(state.config.clickThrough)
  widget.setMovable(!state.config.clickThrough)
  widget.setOpacity(state.config.opacity)
  place()
  widget.on('moved', () => {
    if (state.config.clickThrough || quitting) return
    const b = widget.getBounds(),
      d = screen.getDisplayMatching(b),
      a = d.workArea,
      c = state.config
    c.display = String(d.id)
    c.x = Math.max(
      0,
      c.anchor.endsWith('left') ? b.x - a.x : a.x + a.width - b.x - b.width,
    )
    c.y = Math.max(
      0,
      c.anchor.startsWith('top') ? b.y - a.y : a.y + a.height - b.y - b.height,
    )
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      persist()
      broadcast()
    }, 220)
  })
  const icon = nativeImage.createFromPath(
    path.join(app.getAppPath(), 'dist', 'tray.png'),
  )
  tray = new Tray(icon)
  tray.setToolTip(appName)
  tray.on('double-click', openSettings)
  function displays() {
    state.displays = screen
      .getAllDisplays()
      .map((d) => ({ id: String(d.id), name: d.label || String(d.id) }))
    place()
    menu()
    broadcast()
  }
  displays()
  screen.on('display-added', displays)
  screen.on('display-removed', displays)
  screen.on('display-metrics-changed', displays)
  capture = new Capture(
    app.isPackaged
      ? path.join(process.resourcesPath, 'AudioCapture.exe')
      : path.join(__dirname, 'AudioCapture.exe'),
    state,
    (f) => {
      if (!hidden && !widget.isDestroyed()) widget.webContents.send('frame', f)
    },
  )
  ipcMain.handle('read', (e) => {
    if (trusted(e, widget, 'index.html') || trusted(e, panel, 'settings.html'))
      return state
    throw Error('Invalid sender')
  })
  ipcMain.handle('update', (e, v) => {
    if (trusted(e, panel, 'settings.html') && v && typeof v === 'object')
      update(v)
  })
  ipcMain.on('preview', (e, v) => {
    if (
      trusted(e, panel, 'settings.html') &&
      ['live', 'quiet', 'bass', 'treble', 'mixed'].includes(v)
    ) {
      state.preview = v
      syncAudio()
      broadcast()
    }
  })
  ipcMain.on('retry', (e) => {
    if (trusted(e, panel, 'settings.html')) syncAudio()
  })
  ipcMain.on('fps', (e, v) => {
    if (
      trusted(e, widget, 'index.html') &&
      Number.isFinite(v) &&
      v >= 0 &&
      v <= 180
    )
      state.renderHz = Math.round(v)
  })
  powerMonitor.on('suspend', () => {
    suspended = true
    syncAudio()
  })
  powerMonitor.on('resume', () => {
    suspended = false
    syncAudio()
  })
  widget.once('ready-to-show', () => widget.showInactive())
  void widget.loadFile(file('index.html'))
  syncAudio()
  diag = setInterval(() => {
    if (panel) panel.webContents.send('state', state)
  }, 400)
  app.on('before-quit', () => {
    quitting = true
    clearInterval(diag)
    persist()
    capture.stop('Exiting')
    tray.destroy()
  })
}
