// Quick launch items live in the main process so the interface can only open items the user added, by id.
const fs = require('node:fs')
const path = require('node:path')
const MAX_ITEMS = 24
function validItem(item) {
  return item && typeof item.id === 'string' && typeof item.label === 'string' && item.label.length <= 80 && (item.type === 'url' || item.type === 'path') && typeof item.target === 'string' && item.target.length <= 1000
}
function safeUrl(value) {
  try { const u = new URL(value); return u.protocol === 'https:' ? u.toString() : null } catch { return null }
}
function createLauncherService({ app, shell, dialog, getWindow, fsModule = fs }) {
  const file = () => path.join(app.getPath('userData'), 'launcher.json')
  function load() { try { const items = JSON.parse(fsModule.readFileSync(file(), 'utf8')); return Array.isArray(items) ? items.filter(validItem).slice(0, MAX_ITEMS) : [] } catch { return [] } }
  function save(items) { fsModule.mkdirSync(path.dirname(file()), { recursive: true }); fsModule.writeFileSync(file(), JSON.stringify(items)) }
  const id = () => `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
  return {
    list: () => load().map(({ id: i, label, type }) => ({ id: i, label, type })),
    async addFile() {
      const result = await dialog.showOpenDialog(getWindow(), { properties: ['openFile', 'openDirectory'] })
      if (result.canceled || !result.filePaths[0]) return { canceled: true }
      const items = load(); if (items.length >= MAX_ITEMS) return { error: 'The quick launch list is full.' }
      const target = result.filePaths[0]
      items.push({ id: id(), label: target.split(/[\\/]/).pop().replace(/\.(exe|lnk)$/i, '').slice(0, 80), type: 'path', target }); save(items); return { success: true }
    },
    addUrl(value) {
      const url = safeUrl(value)
      if (!url) return { error: 'Enter a full https:// link.' }
      const items = load(); if (items.length >= MAX_ITEMS) return { error: 'The quick launch list is full.' }
      items.push({ id: id(), label: new URL(url).hostname.replace(/^www\./, ''), type: 'url', target: url }); save(items); return { success: true }
    },
    remove(itemId) { if (typeof itemId !== 'string') return { error: 'Invalid item.' }; save(load().filter(i => i.id !== itemId)); return { success: true } },
    async open(itemId) {
      const item = load().find(i => i.id === itemId)
      if (!item) return { error: 'That item no longer exists.' }
      if (item.type === 'url') { const url = safeUrl(item.target); if (!url) return { error: 'Invalid link.' }; await shell.openExternal(url); return { success: true } }
      const error = await shell.openPath(item.target)
      return error ? { error: 'Could not open it.' } : { success: true }
    }
  }
}
module.exports = { createLauncherService, safeUrl, validItem }
