const { contextBridge, ipcRenderer } = require('electron')
const subscribe = channel => callback => { const listener = (_event, value) => callback(value); ipcRenderer.on(channel, listener); return () => ipcRenderer.removeListener(channel, listener) }
contextBridge.exposeInMainWorld('island', Object.freeze({
  platform: process.platform,
  onSystem: subscribe('island:system'),
  onMedia: subscribe('island:media'),
  mediaCommand: command => ipcRenderer.send('island:media-command', command),
  setInteractive: interactive => ipcRenderer.send('island:interactive', !!interactive),
  getStartup: () => ipcRenderer.invoke('island:startup-get'),
  setStartup: enabled => ipcRenderer.invoke('island:startup-set', enabled),
  quit: () => ipcRenderer.send('island:quit')
}))
