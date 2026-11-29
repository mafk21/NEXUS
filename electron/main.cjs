const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, screen, dialog, shell, globalShortcut } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const smokeTest = app.isPackaged && process.argv.includes('--nexus-smoke-test')
if (smokeTest) app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-smoke-')))
const { islandBounds, validCommand, validVolumeCommand, overlayBounds, validOverlaySettings } = require('./island-service.cjs')
const { createSysService } = require('./sys-service.cjs')
const { createMediaSession } = require('./media-session.cjs')
const { createAudioSession } = require('./audio-session.cjs')
const { createNotifySession } = require('./notify-session.cjs')
const { createFpsService } = require('./fps-service.cjs')
const { createNetService } = require('./net-service.cjs')
const { createLauncherService } = require('./launcher-service.cjs')
const { createStartupService } = require('./startup-service.cjs')
const { runSmokeTest } = require('./smoke.cjs')
let win = null, overlayWin = null, tray = null, sysTimer = null, overlayTimer = null, lastSys = null
let overlaySettings = { enabled: false, layout: 'standard' }
const sys = createSysService()
const media = createMediaSession()
const audio = createAudioSession()
const notify = createNotifySession()
const net = createNetService()
const startup = createStartupService({ app })
const launcher = createLauncherService({ app, shell, dialog, getWindow: () => win })
let fps = null
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json')
function loadSettings() { try { const s = JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); if (validOverlaySettings(s.overlay)) overlaySettings = s.overlay } catch {} }
function saveSettings() { try { fs.mkdirSync(path.dirname(settingsFile()), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify({ overlay: overlaySettings })) } catch {} }
if (!smokeTest && !app.requestSingleInstanceLock()) app.quit()
function fromIsland(event) {
  if (!win || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) throw new Error('Unauthorized request.')
}
function place() {
  const area = screen.getPrimaryDisplay().workArea
  if (win && !win.isDestroyed()) win.setBounds(islandBounds(area))
  if (overlayWin && !overlayWin.isDestroyed()) overlayWin.setBounds(overlayBounds(area, overlaySettings.layout))
}
function send(channel, value) { if (win && !win.isDestroyed()) win.webContents.send(channel, value) }
function loadRenderer(window, hash) {
  if (process.env.NEXUS_DEV_URL && !app.isPackaged) window.loadURL(`${process.env.NEXUS_DEV_URL}${hash ? `#${hash}` : ''}`)
  else window.loadFile(path.join(__dirname, '../dist/index.html'), hash ? { hash } : undefined)
}
function createIsland() {
  win = new BrowserWindow({
    ...islandBounds(screen.getPrimaryDisplay().workArea), frame: false, transparent: true, resizable: false, movable: false,
    alwaysOnTop: true, skipTaskbar: true, show: false, hasShadow: false, focusable: true, title: 'NEXUS',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false }
  })
  win.setAlwaysOnTop(true, 'screen-saver')
  // Only the island itself takes the mouse. The rest of the window is click-through until the renderer asks otherwise.
  win.setIgnoreMouseEvents(true, { forward: true })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', event => event.preventDefault())
  win.once('ready-to-show', () => { if (smokeTest) win.show(); else win.showInactive() })
  win.on('closed', () => { win = null })
  loadRenderer(win)
  if (smokeTest) win.webContents.once('did-finish-load', () => runSmokeTest(win, app))
}
function setOverlay(next) {
  overlaySettings = next; saveSettings()
  if (overlaySettings.enabled) { if (!overlayWin || overlayWin.isDestroyed()) createOverlay(); else overlayWin.setBounds(overlayBounds(screen.getPrimaryDisplay().workArea, overlaySettings.layout)); fps?.start() }
  else { if (overlayWin && !overlayWin.isDestroyed()) overlayWin.close(); fps?.stop() }
  send('island:overlay', { ...overlaySettings, fpsAvailable: !!fps?.available })
}
function createOverlay() {
  overlayWin = new BrowserWindow({
    ...overlayBounds(screen.getPrimaryDisplay().workArea, overlaySettings.layout), frame: false, transparent: true, resizable: false, movable: false,
    alwaysOnTop: true, skipTaskbar: true, show: false, hasShadow: false, focusable: false, title: 'NEXUS overlay',
    webPreferences: { preload: path.join(__dirname, 'overlay-preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false }
  })
  overlayWin.setAlwaysOnTop(true, 'screen-saver')
  overlayWin.setIgnoreMouseEvents(true)
  overlayWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  overlayWin.webContents.on('will-navigate', event => event.preventDefault())
  overlayWin.once('ready-to-show', () => { if (overlayWin && !overlayWin.isDestroyed()) overlayWin.showInactive() })
  overlayWin.on('closed', () => { overlayWin = null })
  loadRenderer(overlayWin, 'overlay')
}
ipcMain.on('island:interactive', (event, interactive) => {
  fromIsland(event)
  if (win && !win.isDestroyed()) { interactive ? win.setIgnoreMouseEvents(false) : win.setIgnoreMouseEvents(true, { forward: true }); if (interactive) win.focus() }
})
ipcMain.on('island:media-command', (event, command) => { fromIsland(event); if (validCommand(command)) media.command(command) })
ipcMain.on('island:volume-command', (event, command) => { fromIsland(event); if (validVolumeCommand(command)) audio.command(command) })
ipcMain.on('island:quit', event => { fromIsland(event); app.quit() })
ipcMain.handle('island:startup-get', event => { fromIsland(event); return startup.get() })
ipcMain.handle('island:startup-set', (event, enabled) => { fromIsland(event); return startup.set(enabled) })
ipcMain.handle('island:ping', event => { fromIsland(event); return net.ping() })
ipcMain.handle('island:overlay-get', event => { fromIsland(event); return { ...overlaySettings, fpsAvailable: !!fps?.available } })
ipcMain.handle('island:overlay-set', (event, value) => { fromIsland(event); if (!validOverlaySettings(value)) return { error: 'Invalid overlay setting.' }; setOverlay(value); return { success: true } })
ipcMain.handle('island:launcher-list', event => { fromIsland(event); return launcher.list() })
ipcMain.handle('island:launcher-add-file', event => { fromIsland(event); return launcher.addFile() })
ipcMain.handle('island:launcher-add-url', (event, url) => { fromIsland(event); return launcher.addUrl(url) })
ipcMain.handle('island:launcher-remove', (event, id) => { fromIsland(event); return launcher.remove(id) })
ipcMain.handle('island:launcher-open', (event, id) => { fromIsland(event); return launcher.open(id) })
function startSampling() {
  const tick = async () => { try { lastSys = await sys.sample(); send('island:system', lastSys) } catch {} }
  tick(); sysTimer = setInterval(tick, 2000)
  overlayTimer = setInterval(() => { if (overlayWin && !overlayWin.isDestroyed()) overlayWin.webContents.send('overlay:data', { sys: lastSys, fps: fps?.read() || null, fpsAvailable: !!fps?.available, layout: overlaySettings.layout }) }, 1000)
}
app.whenReady().then(() => {
  loadSettings()
  fps = createFpsService({ dirs: [process.resourcesPath, path.dirname(process.execPath), path.join(app.getPath('userData'), 'tools')].filter(Boolean) })
  createIsland()
  if (!smokeTest) {
    media.start(state => send('island:media', state))
    audio.start(state => send('island:volume', state))
    notify.start(item => send('island:notification', item))
    startSampling()
    if (overlaySettings.enabled) { createOverlay(); fps.start() }
    globalShortcut.register('Control+Alt+O', () => setOverlay({ ...overlaySettings, enabled: !overlaySettings.enabled }))
    try {
      tray = new Tray(nativeImage.createFromPath(path.join(__dirname, '../assets/icon.png')).resize({ width: 16, height: 16 }))
      tray.setToolTip('NEXUS')
      tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Toggle game overlay (Ctrl+Alt+O)', click: () => setOverlay({ ...overlaySettings, enabled: !overlaySettings.enabled }) }, { label: 'Quit NEXUS', click: () => app.quit() }]))
    } catch {}
  }
  for (const event of ['display-metrics-changed', 'display-added', 'display-removed']) screen.on(event, place)
})
app.on('before-quit', () => { clearInterval(sysTimer); clearInterval(overlayTimer); globalShortcut.unregisterAll(); media.stop(); audio.stop(); notify.stop(); fps?.stop() })
app.on('window-all-closed', () => app.quit())
