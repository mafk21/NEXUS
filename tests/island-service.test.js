import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { islandBounds, validCommand } = require('../electron/island-service.cjs')
const { cpuPercent, parseNvidia, parseThermal, createSysService } = require('../electron/sys-service.cjs')
const { parseMediaLine, createMediaSession } = require('../electron/media-session.cjs')
describe('island window', () => {
  it('centers at the top of the work area and clamps on small screens', () => {
    expect(islandBounds({ x: -1920, y: 40, width: 1920, height: 1040 })).toEqual({ x: -1260, y: 40, width: 600, height: 720 })
    expect(islandBounds({ x: 0, y: 0, width: 400, height: 500 })).toEqual({ x: 0, y: 0, width: 400, height: 500 })
  })
  it('accepts only the three media commands', () => {
    for (const c of ['playPause', 'next', 'previous']) expect(validCommand(c)).toBe(true)
    for (const c of ['run', '', null, undefined, 5, 'playPause; calc']) expect(validCommand(c)).toBe(false)
  })
})
describe('system readings', () => {
  it('computes cpu load from two samples', () => {
    expect(cpuPercent({ idle: 100, total: 200 }, { idle: 150, total: 300 })).toBe(50)
    expect(cpuPercent({ idle: 1, total: 1 }, { idle: 1, total: 1 })).toBe(0)
  })
  it('parses gpu and thermal output, rejecting garbage', () => {
    expect(parseNvidia('34, 51, 4800, 8192\n')).toEqual({ util: 34, temp: 51, memUsedMb: 4800, memTotalMb: 8192 })
    expect(parseNvidia('No devices')).toBeNull()
    expect(parseThermal('3281\r\n')).toBe(55)
    expect(parseThermal('')).toBeNull()
    expect(parseThermal('99999')).toBeNull()
  })
  it('reports missing sensors as null instead of inventing values', async () => {
    const osModule = { cpus: () => [{ model: ' Test CPU ', times: { user: 1, nice: 0, sys: 1, idle: 8, irq: 0 } }], totalmem: () => 100, freemem: () => 40, uptime: () => 5 }
    const service = createSysService({ platform: 'win32', osModule, execute: async () => { throw new Error('missing') } })
    const sample = await service.sample()
    expect(sample).toMatchObject({ gpu: null, cpuTemp: null, memUsed: 60, memTotal: 100, cpuName: 'Test CPU' })
  })
})
describe('media session', () => {
  it('parses a track line and trims hostile sizes', () => {
    const parsed = parseMediaLine(JSON.stringify({ active: true, title: 'x'.repeat(500), artist: 'A', playing: true, position: 12.5, length: 200 }))
    expect(parsed.title).toHaveLength(200)
    expect(parsed).toMatchObject({ active: true, artist: 'A', playing: true, position: 12.5, length: 200 })
    expect(parseMediaLine('{"active":false}')).toEqual({ active: false })
    expect(parseMediaLine('not json')).toBeNull()
    expect(parseMediaLine(JSON.stringify({ active: true, position: -5, length: 'x' }))).toMatchObject({ position: 0, length: 0, playing: false })
  })
  it('does nothing off Windows', () => {
    const session = createMediaSession({ platform: 'linux', spawnProcess: () => { throw new Error('must not spawn') } })
    expect(session.start(() => {})).toBe(false)
    expect(session.command('next')).toBe(false)
  })
  it('streams lines from the helper and writes only allowlisted commands', () => {
    const handlers = {}, written = []
    const child = { stdout: { setEncoding() {}, on: (e, f) => { handlers.data = f } }, stdin: { destroyed: false, write: s => written.push(s) }, on() {}, kill() {} }
    const session = createMediaSession({ platform: 'win32', spawnProcess: () => child })
    const seen = []
    expect(session.start(m => seen.push(m))).toBe(true)
    handlers.data('{"active":true,"title":"T","playing":true}\n{"active":fal')
    handlers.data('se}\n')
    expect(seen.map(m => m.active)).toEqual([true, false])
    expect(session.command('next')).toBe(true)
    expect(session.command('format c:')).toBe(false)
    expect(written).toEqual(['next\n'])
  })
})
