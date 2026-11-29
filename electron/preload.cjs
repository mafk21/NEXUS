const { contextBridge, ipcRenderer } = require('electron')
const subscribe = channel => callback => { const listener = (_event, value) => callback(value); ipcRenderer.on(channel, listener); return () => ipcRenderer.removeListener(channel, listener) }
contextBridge.exposeInMainWorld('island', Object.freeze({
  platform: process.platform,
  onSystem: subscribe('island:system'),
  onMedia: subscribe('island:media'),
  onVolume: subscribe('island:volume'),
  onNotification: subscribe('island:notification'),
  onOverlay: subscribe('island:overlay'),
  mediaCommand: command => ipcRenderer.send('island:media-command', command),
  volumeCommand: command => ipcRenderer.send('island:volume-command', command),
  setInteractive: interactive => ipcRenderer.send('island:interactive', !!interactive),
  ping: () => ipcRenderer.invoke('island:ping'),
  getOverlay: () => ipcRenderer.invoke('island:overlay-get'),
  setOverlay: value => ipcRenderer.invoke('island:overlay-set', value),
  launcher: Object.freeze({
    list: () => ipcRenderer.invoke('island:launcher-list'),
    addFile: () => ipcRenderer.invoke('island:launcher-add-file'),
    addUrl: url => ipcRenderer.invoke('island:launcher-add-url', url),
    remove: id => ipcRenderer.invoke('island:launcher-remove', id),
    open: id => ipcRenderer.invoke('island:launcher-open', id)
  }),
  getStartup: () => ipcRenderer.invoke('island:startup-get'),
  setStartup: enabled => ipcRenderer.invoke('island:startup-set', enabled),
  quit: () => ipcRenderer.send('island:quit')
}))
