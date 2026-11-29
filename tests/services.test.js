import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { parseAudioLine, COMMANDS, createAudioSession } = require('../electron/audio-session.cjs')
const { parseNotifyLine } = require('../electron/notify-session.cjs')
const { parseMediaLine } = require('../electron/media-session.cjs')
const { createFpsTracker, findPresentMon, parseHeader } = require('../electron/fps-service.cjs')
const { parsePing, createNetService } = require('../electron/net-service.cjs')
const { safeUrl, validItem, createLauncherService } = require('../electron/launcher-service.cjs')
const { overlayBounds, validOverlaySettings, validVolumeCommand } = require('../electron/island-service.cjs')

describe('audio', () => {
  it('parses and clamps volume lines', () => {
    expect(parseAudioLine('{"volume":68,"muted":false}')).toEqual({ volume: 68, muted: false })
    expect(parseAudioLine('{"volume":400,"muted":true}')).toEqual({ volume: 100, muted: true })
    expect(parseAudioLine('{"volume":"x"}')).toBeNull(); expect(parseAudioLine('nope')).toBeNull()
  })
  it('only allows the three volume commands', () => {
    expect(COMMANDS).toEqual(['volumeUp', 'volumeDown', 'toggleMute'])
    for (const c of COMMANDS) expect(validVolumeCommand(c)).toBe(true)
    expect(validVolumeCommand('volumeUp; calc')).toBe(false)
    expect(createAudioSession({ platform: 'linux' }).start(() => {})).toBe(false)
  })
})
describe('notifications', () => {
  it('parses a toast and strips control characters', () => {
    const n = parseNotifyLine(JSON.stringify({ id: '7', app: 'Messages', title: 'Maya\u0007', body: 'dinner at 7?' }))
    expect(n).toMatchObject({ id: '7', app: 'Messages', title: 'Maya ', body: 'dinner at 7?' })
    expect(parseNotifyLine('{"denied":true,"status":"Denied"}')).toEqual({ denied: true })
    expect(parseNotifyLine('{"title":"no id"}')).toBeNull()
    expect(parseNotifyLine(JSON.stringify({ id: '1', title: 'x'.repeat(900) })).title).toHaveLength(160)
  })
})
describe('album art', () => {
  it('turns base64 art into a data URL and rejects anything else', () => {
    expect(parseMediaLine(JSON.stringify({ active: true, art: 'iVBORw0KGgo=' })).art).toBe('data:image/png;base64,iVBORw0KGgo=')
    expect(parseMediaLine(JSON.stringify({ active: true, art: '/9j/4AAQ' })).art).toBe('data:image/jpeg;base64,/9j/4AAQ')
    expect(parseMediaLine(JSON.stringify({ active: true, art: 'javascript:alert(1)' })).art).toBe('')
    expect(parseMediaLine(JSON.stringify({ active: true, art: '' })).art).toBe('')
  })
})
describe('fps', () => {
  it('finds PresentMon only when it is present', () => {
    const readdir = () => ['readme.txt', 'PresentMon-2.1.0-x64.exe']
    expect(findPresentMon({ dirs: ['/a', '/b'], exists: d => d === '/b', readdir }).replace(/\\/g, '/')).toBe('/b/PresentMon-2.1.0-x64.exe')
    expect(findPresentMon({ dirs: ['/a'], exists: () => false, readdir })).toBeNull()
  })
  it('reads the needed columns from either PresentMon header style', () => {
    expect(parseHeader('Application,ProcessID,MsBetweenPresents,Runtime')).toEqual({ app: 0, ms: 2 })
    expect(parseHeader('ProcessName,msBetweenPresents')).toEqual({ app: 0, ms: 1 })
    expect(parseHeader('a,b')).toBeNull()
  })
  it('computes fps for the busiest game and ignores system processes and bad rows', () => {
    let t = 1000
    const tracker = createFpsTracker({ now: () => t })
    for (let i = 0; i < 60; i++) { tracker.add('game.exe', 10); tracker.add('dwm.exe', 16.7); tracker.add('tiny.exe', 'x') }
    tracker.add('game.exe', 40)
    const r = tracker.read()
    expect(r.app).toBe('game.exe'); expect(r.fps).toBeGreaterThan(90); expect(r.fps).toBeLessThan(105); expect(r.low1).toBeLessThan(r.fps)
    t += 2000
    expect(tracker.read()).toBeNull()
  })
})
describe('network', () => {
  it('parses ping on Windows and Linux', () => {
    expect(parsePing('Reply from 1.1.1.1: bytes=32 time=14ms TTL=58')).toBe(14)
    expect(parsePing('64 bytes from 1.1.1.1: icmp_seq=1 ttl=58 time=12.4 ms')).toBe(12)
    expect(parsePing('Reply from 1.1.1.1: bytes=32 time<1ms TTL=58')).toBe(1)
    expect(parsePing('Request timed out.')).toBeNull()
  })
  it('reports failure instead of throwing', async () => {
    expect(await createNetService({ execute: async () => { throw new Error('x') } }).ping()).toEqual({ ok: false })
    expect(await createNetService({ execute: async () => ({ stdout: 'time=9ms' }) }).ping()).toEqual({ ok: true, ms: 9 })
  })
})
describe('quick launch', () => {
  it('only accepts https links and well-formed items', () => {
    expect(safeUrl('https://example.com/a')).toBe('https://example.com/a')
    for (const u of ['http://example.com', 'file:///C:/x', 'javascript:alert(1)', 'calc.exe', '']) expect(safeUrl(u)).toBeNull()
    expect(validItem({ id: 'a', label: 'x', type: 'url', target: 'https://a.b' })).toBe(true)
    expect(validItem({ id: 'a', label: 'x', type: 'cmd', target: 'calc' })).toBe(false)
  })
  it('stores items, opens by id only and removes them', async () => {
    const files = {}
    const fsModule = { readFileSync: p => { if (!(p in files)) throw new Error('none'); return files[p] }, writeFileSync: (p, d) => { files[p] = d }, mkdirSync() {} }
    const opened = []
    const svc = createLauncherService({ app: { getPath: () => '/data' }, shell: { openExternal: async u => opened.push(u), openPath: async p => { opened.push(p); return '' } }, dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: ['C:\\Apps\\Notepad.exe'] }) }, getWindow: () => null, fsModule })
    expect(svc.addUrl('http://bad.example')).toEqual({ error: 'Enter a full https:// link.' })
    expect(svc.addUrl('https://www.github.com')).toEqual({ success: true })
    expect(await svc.addFile()).toEqual({ success: true })
    const list = svc.list()
    expect(list.map(i => i.label)).toEqual(['github.com', 'Notepad'])
    expect(list[0]).not.toHaveProperty('target')
    await svc.open(list[0].id); await svc.open(list[1].id); expect(await svc.open('nope')).toEqual({ error: 'That item no longer exists.' })
    expect(opened).toEqual(['https://www.github.com/', 'C:\\Apps\\Notepad.exe'])
    svc.remove(list[0].id); expect(svc.list()).toHaveLength(1)
  })
})
describe('overlay window', () => {
  it('sits in the top-left corner and validates settings', () => {
    expect(overlayBounds({ x: 0, y: 40, width: 1920, height: 1040 }, 'standard')).toEqual({ x: 16, y: 56, width: 360, height: 150 })
    expect(overlayBounds({ x: 0, y: 0, width: 200, height: 100 }, 'bogus').width).toBe(200)
    expect(validOverlaySettings({ enabled: true, layout: 'details' })).toBe(true)
    for (const v of [null, {}, { enabled: 'yes', layout: 'details' }, { enabled: true, layout: 'huge' }]) expect(validOverlaySettings(v)).toBe(false)
  })
})
