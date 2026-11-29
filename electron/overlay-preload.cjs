const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('overlayBridge', Object.freeze({
  onData(callback) { const listener = (_event, value) => callback(value); ipcRenderer.on('overlay:data', listener); return () => ipcRenderer.removeListener('overlay:data', listener) }
}))
