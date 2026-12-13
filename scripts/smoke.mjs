// Run only against a disposable profile. Inspector binds to loopback for this test.
import fs from 'node:fs'
import path from 'node:path'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { performance } from 'node:perf_hooks'
import assert from 'node:assert/strict'
delete process.env.ELECTRON_RUN_AS_NODE
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version
const exe = path.resolve('release', version, 'Beats Reactor-win32-x64/Beats Reactor.exe')
fs.mkdirSync('test-output', { recursive: true })
fs.mkdirSync('docs/screenshots', { recursive: true })
const profile = fs.mkdtempSync(path.resolve('test-output/profile-'))
async function launch() {
  const app = spawn(
    exe,
    ['--user-data-dir=' + profile, '--inspect=127.0.0.1:0'],
    { windowsHide: true },
  )
  let url,
    logs = ''
  app.stderr.setEncoding('utf8').on('data', (d) => {
    logs = (logs + d).slice(-8000)
    url ??= logs.match(/ws:\/\/127\.0\.0\.1:\d+\/[\w-]+/)?.[0]
  })
  const closed = once(app, 'exit')
  for (let i = 0; i < 200 && !url; i++) await sleep(50)
  if (!url) {
    app.kill()
    throw Error('Inspector unavailable ' + logs)
  }
  const sock = new WebSocket(url)
  await once(sock, 'open')
  let seq = 0
  const pending = new Map()
  sock.onmessage = (e) => {
    const msg = JSON.parse(e.data),
      cb = pending.get(msg.id)
    if (cb) {
      pending.delete(msg.id)
      cb(msg)
    }
  }
  async function evaluate(expression) {
    const id = ++seq,
      done = new Promise((r) => pending.set(id, r))
    sock.send(
      JSON.stringify({
        id,
        method: 'Runtime.evaluate',
        params: { expression, returnByValue: true, awaitPromise: true },
      }),
    )
    const m = await done
    if (m.error || m.result.exceptionDetails)
      throw Error(JSON.stringify(m.error || m.result.exceptionDetails))
    return m.result.result.value
  }
  const start = performance.now()
  await evaluate(
    "globalThis.E=process.getBuiltinModule('module').createRequire(process.execPath)('electron');E.app.whenReady()",
  )
  await evaluate(
    "globalThis.widget=()=>E.BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/index.html'));globalThis.panel=()=>E.BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/settings.html'))",
  )
  while (!(await evaluate('!!widget() && !widget().webContents.isLoading()'))) {
    if (performance.now() - start > 15000) throw Error(logs)
    await sleep(100)
  }
  const second = spawn(exe, ['--user-data-dir=' + profile], {
    windowsHide: true,
  })
  await once(second, 'exit')
  for (
    let i = 0;
    i < 100 &&
    !(await evaluate('!!panel() && !panel().webContents.isLoading()'));
    i++
  )
    await sleep(100)
  const renderer = (name, js) =>
    evaluate(
      name +
        '().webContents.executeJavaScript(' +
        JSON.stringify(js) +
        ',true)',
    )
  return {
    evaluate,
    renderer,
    app,
    logs: () => logs,
    quit: async () => {
      await evaluate(
        'setTimeout(()=>globalThis.lastMenu?lastMenu.items.find(i=>i.label===\"Quit Beats Reactor\").click():E.app.quit(),50);true',
      )
      sock.close()
      await closed
    },
  }
}
let session
try {
  session = await launch()
  let { renderer, evaluate } = session
  await sleep(1400)
  assert.equal(await evaluate('E.app.getName()'), 'Beats Reactor')
  assert.equal(await renderer('widget', 'document.title'), 'Beats Reactor')
  assert.equal(await renderer('panel', 'document.title'), 'Beats Reactor settings')
  assert.equal(await renderer('panel', 'document.querySelector("h1").textContent'), 'Beats Reactor')
  const live = await renderer('panel', 'window.reactor.read()')
  console.log(
    'Packaged live state',
    live.status,
    live.rate,
    live.analysisHz,
    live.endpoint,
  )
  assert.equal(live.status, 'Listening')
  assert.ok(live.analysisHz > 20)
  assert.equal(await renderer('widget', 'typeof require'), 'undefined')
  const change = (v) =>
    renderer('panel', 'window.reactor.update(' + JSON.stringify(v) + ')')
  const preview = (v) =>
    renderer('panel', 'window.reactor.preview(' + JSON.stringify(v) + ')')
  await preview('quiet')
  for (const width of [400, 800]) {
    await change({ width })
    for (const kind of ['quiet', 'mixed']) {
      await preview(kind)
      await sleep(1400)
      for (const bg of ['light', 'dark']) {
        await renderer(
          'widget',
          "document.documentElement.style.background='" +
            (bg === 'dark' ? '#272927' : '#eeede7') +
            "'",
        )
        await sleep(160)
        const bytes = await evaluate(
          '(async()=> (await widget().capturePage()).toPNG().toString("base64"))()',
        )
        fs.writeFileSync(
          'docs/screenshots/' + width + '-' + kind + '-' + bg + '.png',
          Buffer.from(bytes, 'base64'),
        )
      }
    }
  }
  await change({ width: 400, height: 3, sensitivity: 4 })
  await renderer(
    'widget',
    "document.documentElement.style.background='transparent'",
  )
  for (const kind of ['bass', 'treble']) {
    await change({bandMask: kind === 'bass' ? 2 : 32})
    await preview(kind)
    await sleep(850)
    const shot = await evaluate(`(async()=>{
   const img=await widget().capturePage(),size=img.getSize(),b=img.toBitmap();let left=size.width,top=size.height,right=0,bottom=0
   for(let y=0;y<size.height;y++)for(let x=0;x<size.width;x++)if(b[4*(y*size.width+x)+3]>16){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}
   return {left,right,top,bottom,...size,png:img.toPNG().toString('base64')}
  })()`)
    fs.writeFileSync(
      'docs/screenshots/400-' + kind + '-transparent.png',
      Buffer.from(shot.png, 'base64'),
    )
    delete shot.png
    console.log(kind, 'alpha footprint', shot)
    assert.ok(
      shot.left > 0 &&
        shot.top > 0 &&
        shot.right < shot.width - 1 &&
        shot.bottom < shot.height - 1 &&
        shot.right - shot.left > 200,
    )
  }
  await change({ bandMask: 63, height: 2.6, sensitivity: 1.25, fps: 60 })
  await preview('mixed')
  await sleep(2200)
  console.log(
    'Optional 60 FPS cap',
    (await renderer('panel', 'window.reactor.read()')).renderHz,
  )
  await change({ fps: 30 })
  await sleep(3100)
  console.log(
    'Active render FPS',
    (await renderer('panel', 'window.reactor.read()')).renderHz,
  )
  await evaluate('E.app.getAppMetrics().length')
  await sleep(1800)
  console.log(
    'Active process metrics',
    await evaluate(
      'E.app.getAppMetrics().map(p=>({type:p.type,cpu:p.cpu.percentCPUUsage,workingSetKiB:p.memory.workingSetSize}))',
    ),
  )
  async function gpuUsage(label) {
    const pid = await evaluate("E.app.getAppMetrics().find(p=>p.type==='GPU').pid")
    const query = "$samples=(Get-Counter '\\GPU Engine(pid_" + pid + "_*)\\Utilization Percentage' -SampleInterval 1 -MaxSamples 2 -ErrorAction Stop).CounterSamples; ($samples | Measure-Object -Property CookedValue -Maximum).Maximum"
    try {
      console.log(label, 'busiest GPU engine %', execFileSync('powershell.exe', ['-NoProfile','-Command',query], {encoding:'utf8',windowsHide:true,timeout:12000}).trim())
    } catch {console.log(label,'GPU counters unavailable')}
  }
  await gpuUsage('Active')
  console.log('Draw interval ms',await renderer('widget',`(async()=>{
   const proto=WebGL2RenderingContext.prototype,draw=proto.drawElementsInstanced,times=[]
   let previous=0
   proto.drawElementsInstanced=function(...args){const now=performance.now();if(now-previous>6){if(previous)times.push(now-previous);previous=now}return draw.apply(this,args)}
   try{await new Promise(r=>setTimeout(r,2500))}finally{proto.drawElementsInstanced=draw}
   times.sort((a,b)=>a-b);return {n:times.length,median:times[Math.floor(times.length/2)],p95:times[Math.floor(times.length*.95)]}
  })()`))
  await change({ mode: 'horizontal', paused: true })
  await preview('live')
  await sleep(5200)
  console.log(
    'Paused render FPS',
    (await renderer('panel', 'window.reactor.read()')).renderHz,
  )
  await evaluate('E.app.getAppMetrics().length')
  await sleep(1500)
  console.log(
    'Idle process metrics',
    await evaluate(
      'E.app.getAppMetrics().map(p=>({type:p.type,cpu:p.cpu.percentCPUUsage,workingSetKiB:p.memory.workingSetSize}))',
    ),
  )
  console.log(
    'Hardware',
    await evaluate(
      "(async()=>({cpu:process.getBuiltinModule('os').cpus()[0].model,gpu:(await E.app.getGPUInfo('basic')).gpuDevice,displays:E.screen.getAllDisplays().map(d=>[d.size,d.scaleFactor])}))()",
    ),
  )
  await gpuUsage('Paused')
  await change({ paused: false })
  // Exercise the actual installed menu callbacks, keeping desktop clicks out of automation.
  await evaluate(
    'globalThis.originalMenu=E.Menu.buildFromTemplate;E.Menu.buildFromTemplate=function(...args){const m=originalMenu.apply(this,args);globalThis.lastMenu=m;return m}',
  )
  await evaluate('panel().hide();true')
  const handle = await evaluate('Number(widget().getNativeWindowHandle().readBigUInt64LE())')
  const probe = locked => {
    try {
      execFileSync('powershell.exe',['-NoProfile','-File',path.resolve('scripts/window-check.ps1'),String(handle),String(locked)],{windowsHide:true,stdio:'inherit'})
    } catch {
      console.error('Native overlay check failed, locked=' + locked)
      process.exitCode = 1
    }
  }
  const anchored = await evaluate('({bounds:widget().getBounds(),area:E.screen.getPrimaryDisplay().workArea})')
  assert.equal(anchored.bounds.x,anchored.area.x+14)
  assert.equal(anchored.bounds.y+anchored.bounds.height,anchored.area.y+anchored.area.height-14)
  probe(1)
  await change({ clickThrough: false })
  await sleep(150)
  probe(0)
  await evaluate('panel().show();true')
  await evaluate("lastMenu.items.find(i=>i.label==='Hide widget').click()")
  assert.equal(await evaluate('widget().isVisible()'), false)
  await evaluate("lastMenu.items.find(i=>i.label==='Show widget').click()")
  assert.equal(await evaluate('widget().isVisible()'), true)
  await change({ clickThrough: true })
  for (const device of live.devices) {
    await change({ device: device.id })
    await sleep(1100)
    const s = await renderer('panel', 'window.reactor.read()')
    console.log('Endpoint selection', device.name, s.status, s.rate)
    assert.equal(s.endpoint, device.name)
  }
  await change({ device: '' })
  await sleep(1100)
  function helperPid() {
    const query =
      "Get-CimInstance Win32_Process -Filter \"Name='AudioCapture.exe' AND ParentProcessId=" +
      session.app.pid +
      '" | Select-Object -ExpandProperty ProcessId'
    return Number(
      execFileSync('powershell.exe', ['-NoProfile', '-Command', query], {
        encoding: 'utf8',
        windowsHide: true,
      }).trim(),
    )
  }
  const firstPid = helperPid()
  assert.ok(firstPid > 0)
  process.kill(firstPid)
  await sleep(2100)
  const secondPid = helperPid()
  assert.ok(secondPid > 0 && secondPid !== firstPid)
  assert.equal(
    (await renderer('panel', 'window.reactor.read()')).status,
    'Listening',
  )
  console.log('Recovered from termination of this smoke session’s helper')

  console.log(
    'Loopback-to-draw test',
    await renderer(
      'widget',
      `(async()=>{
   const ac=new AudioContext();await ac.resume()
   const results=[]
   const proto=WebGL2RenderingContext.prototype,draw=proto.drawElementsInstanced
   let arrival=0,drawn=0,planned=0
   const off=window.reactor.onFrame(f=>{if(!arrival && performance.now()>planned && !f.silent && f.bands[3]>.03)arrival=performance.now()})
   proto.drawElementsInstanced=function(...args){if(arrival && !drawn)drawn=performance.now();return draw.apply(this,args)}
   try{for(let i=0;i<4;i++){
    await new Promise(r=>setTimeout(r,1100))
    const out=ac.getOutputTimestamp(),start=ac.currentTime+.12;planned=out.performanceTime+(start-out.contextTime)*1000
    arrival=drawn=0;const o=ac.createOscillator(),gain=ac.createGain();o.frequency.value=1000
    gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.12,start+.004);gain.gain.setValueAtTime(.12,start+.2);gain.gain.linearRampToValueAtTime(0,start+.205)
    o.connect(gain);gain.connect(ac.destination);o.start(start);o.stop(start+.21)
    await new Promise(r=>setTimeout(r,450))
    results.push({receipt:arrival?Math.round(arrival-planned):null,draw:drawn?Math.round(drawn-planned):null})
   }}finally{off();proto.drawElementsInstanced=draw;await ac.close()}
   return results
 })()`,
    ),
  )
  // Drive a sustained full-scale analysis frame through the widget's real motion loop.
  // Quiet preview keeps the system capture helper out of this deterministic check.
  await preview('quiet')
  for (const quality of ['low', 'standard', 'high']) {
    for (const mode of ['radial', 'horizontal']) {
      await change({quality, mode, sensitivity:4, height:3, smoothing:0})
      const snapshot = await renderer('panel', 'window.reactor.read()')
      const result = await evaluate(`(async()=>{
        const state=${JSON.stringify(snapshot)}
        state.preview='live'
        const wc=widget().webContents
        const frame={version:1,sequence:0,timestampMs:0,bands:Array(6).fill(1),bins:Array(32).fill(1),rms:1,onset:1,silent:false}
        const timer=setInterval(()=>{
          frame.sequence++;frame.timestampMs+=20
          wc.send('state',state);wc.send('frame',frame)
        },20)
        try {
          await new Promise(r=>setTimeout(r,950))
          const img=await widget().capturePage(),{width,height}=img.getSize(),pixels=img.toBitmap()
          let count=0,border=0
          for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(pixels[(y*width+x)*4+3]>16){
            count++
            if(x===0||y===0||x===width-1||y===height-1)border++
          }
          return {count,border,width,height}
        } finally {clearInterval(timer)}
      })()`)
      assert.ok(result.count > result.width*result.height*.25 && result.border === 0)
      console.log('Peak travel inside transparent bounds',quality,mode,result.count)
    }
  }
  await change({quality:'standard',mode:'horizontal',height:2.6,sensitivity:1.25,smoothing:.5})
  for (const label of ['Upper', 'Treble']) {
    await renderer('panel', `document.querySelector('button[aria-label^="${label},"]').click()`)
  }
  assert.equal((await renderer('panel', 'window.reactor.read()')).config.bandMask, 15)

  console.log(
    'Runtime stderr',
    session.logs().replace(/ws:\/\/[^\s]+/g, '[inspector]'),
  )
  await session.quit()
  session = null
  let helperAlive = true
  try {
    process.kill(secondPid, 0)
  } catch {
    helperAlive = false
  }
  assert.equal(helperAlive, false)

  session = await launch()
  const reopened = await session.renderer('panel', 'window.reactor.read()')
  assert.equal(reopened.config.mode, 'horizontal')
  assert.equal(reopened.config.width, 400)
  assert.equal(reopened.config.bandMask, 15)
  console.log(
    'Passed portable startup, settings persistence, renderer isolation, preview captures and clean app exit.',
  )
} finally {
  if (session) await session.quit()
}
