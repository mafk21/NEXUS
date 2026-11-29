// Frame rate comes from PresentMon (free, MIT, by Intel). NEXUS does not bundle it: if PresentMon is not found, fps shows a dash.
const path = require('node:path')
const fs = require('node:fs')
const { spawn } = require('node:child_process')
const IGNORED = new Set(['dwm.exe', 'explorer.exe', 'nexus.exe', 'electron.exe', 'searchhost.exe', 'startmenuexperiencehost.exe', 'shellexperiencehost.exe', 'textinputhost.exe', 'applicationframehost.exe'])
function findPresentMon({ dirs, exists = fs.existsSync, readdir = fs.readdirSync } = {}) {
  for (const dir of dirs || []) {
    try {
      if (!exists(dir)) continue
      const hit = readdir(dir).find(f => /^presentmon.*\.exe$/i.test(f))
      if (hit) return path.join(dir, hit)
    } catch {}
  }
  return null
}
function parseHeader(line) {
  const cols = line.split(',').map(c => c.trim().toLowerCase())
  const idx = names => names.map(n => cols.indexOf(n)).find(i => i >= 0)
  const app = idx(['application', 'processname']), ms = idx(['msbetweenpresents', 'frametime'])
  return app === undefined || ms === undefined ? null : { app, ms }
}
// Keeps the last second of frames per process and reports the busiest non-system process.
function createFpsTracker({ windowMs = 1000, now = () => Date.now() } = {}) {
  const frames = new Map()
  return {
    add(app, ms) {
      if (!app || !Number.isFinite(ms) || ms <= 0 || ms > 1000) return
      if (IGNORED.has(app.toLowerCase())) return
      const list = frames.get(app) || []
      list.push({ t: now(), ms }); frames.set(app, list)
    },
    read() {
      const cutoff = now() - windowMs
      let best = null
      for (const [app, list] of frames) {
        while (list.length && list[0].t < cutoff) list.shift()
        if (!list.length) { frames.delete(app); continue }
        if (!best || list.length > best.list.length) best = { app, list }
      }
      if (!best) return null
      const times = best.list.map(f => f.ms).sort((a, b) => a - b)
      const avg = times.reduce((a, b) => a + b, 0) / times.length
      const worst = times.slice(Math.floor(times.length * 0.99) - 1 < 0 ? 0 : Math.floor(times.length * 0.99) - 1)
      const low = worst.reduce((a, b) => a + b, 0) / worst.length
      return { app: best.app, fps: Math.round(1000 / avg), low1: Math.round(1000 / low), frameMs: Math.round(avg * 10) / 10, frames: best.list.slice(-60).map(f => f.ms) }
    }
  }
}
function createFpsService({ platform = process.platform, dirs = [], spawnProcess = spawn, exists, readdir } = {}) {
  let child = null
  const tracker = createFpsTracker()
  const exe = platform === 'win32' ? findPresentMon({ dirs, exists, readdir }) : null
  return {
    available: !!exe,
    start() {
      if (!exe || child) return false
      child = spawnProcess(exe, ['--output_stdout', '--stop_existing_session', '--no_console_stats'], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
      let header = null, buffer = ''
      child.stdout.setEncoding('utf8')
      child.stdout.on('data', chunk => {
        buffer += chunk
        if (buffer.length > 1_000_000) buffer = ''
        const lines = buffer.split(/\r?\n/); buffer = lines.pop()
        for (const line of lines) {
          if (!header) { header = parseHeader(line); continue }
          const cells = line.split(',')
          tracker.add(cells[header.app], Number.parseFloat(cells[header.ms]))
        }
      })
      child.on('error', () => { child = null })
      child.on('exit', () => { child = null })
      return true
    },
    stop() { if (child) { try { child.kill() } catch {} child = null } },
    read: () => tracker.read()
  }
}
module.exports = { createFpsService, createFpsTracker, findPresentMon, parseHeader }
