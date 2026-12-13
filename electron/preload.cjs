const { contextBridge, ipcRenderer } = require('electron')
function listen(channel, fn) {
  const listener = (_, payload) => fn(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}
contextBridge.exposeInMainWorld('reactor', {
  read: () => ipcRenderer.invoke('read'),
  update: (v) => ipcRenderer.invoke('update', v),
  retry: () => ipcRenderer.send('retry'),
  preview: (v) => ipcRenderer.send('preview', v),
  fps: (v) => ipcRenderer.send('fps', v),
  onState: (fn) => listen('state', fn),
  onFrame: (fn) => listen('frame', fn),
})
