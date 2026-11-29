const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, screen } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const smokeTest = app.isPackaged && process.argv.includes('--nexus-smoke-test')
if (smokeTest) app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-smoke-')))
const { islandBounds, validCommand } = require('./island-service.cjs')
const { createSysService } = require('./sys-service.cjs')
const { createMediaSession } = require('./media-session.cjs')
const { createStartupService } = require('./startup-service.cjs')
const { runSmokeTest } = require('./smoke.cjs')
let win = null, tray = null, sysTimer = null
const sys = createSysService()
const media = createMediaSession()
const startup = createStartupService({ app })
if (!smokeTest && !app.requestSingleInstanceLock()) app.quit()
function fromIsland(event) {
  if (!win || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) throw new Error('Unauthorized request.')
}
function place() { if (win && !win.isDestroyed()) win.setBounds(islandBounds(screen.getPrimaryDisplay().workArea)) }
function send(channel, value) { if (win && !win.isDestroyed()) win.webContents.send(channel, value) }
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
  if (process.env.NEXUS_DEV_URL && !app.isPackaged) win.loadURL(process.env.NEXUS_DEV_URL)
  else win.loadFile(path.join(__dirname, '../dist/index.html'))
  if (smokeTest) win.webContents.once('did-finish-load', () => runSmokeTest(win, app))
}
ipcMain.on('island:interactive', (event, interactive) => {
  fromIsland(event)
  if (win && !win.isDestroyed()) { interactive ? win.setIgnoreMouseEvents(false) : win.setIgnoreMouseEvents(true, { forward: true }); if (interactive) win.focus() }
})
ipcMain.on('island:media-command', (event, command) => { fromIsland(event); if (validCommand(command)) media.command(command) })
ipcMain.on('island:quit', event => { fromIsland(event); app.quit() })
ipcMain.handle('island:startup-get', event => { fromIsland(event); return startup.get() })
ipcMain.handle('island:startup-set', (event, enabled) => { fromIsland(event); return startup.set(enabled) })
function startSampling() {
  const tick = async () => { try { send('island:system', await sys.sample()) } catch {} }
  tick(); sysTimer = setInterval(tick, 2000)
}
app.whenReady().then(() => {
  createIsland()
  if (!smokeTest) {
    media.start(state => send('island:media', state))
    startSampling()
    try {
      tray = new Tray(nativeImage.createFromPath(path.join(__dirname, '../assets/icon.png')).resize({ width: 16, height: 16 }))
      tray.setToolTip('NEXUS')
      tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Quit NEXUS', click: () => app.quit() }]))
    } catch {}
  }
  for (const event of ['display-metrics-changed', 'display-added', 'display-removed']) screen.on(event, place)
})
app.on('before-quit', () => { clearInterval(sysTimer); media.stop() })
app.on('window-all-closed', () => app.quit())
