// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import Island from '../src/Island.jsx'
import Overlay from '../src/Overlay.jsx'
import { evaluate } from '../src/calc.js'
import { createPreviewBridge } from '../src/bridge.js'

function bridgeWith(extra = {}) {
  const handlers = {}
  const bridge = { platform: 'win32', onSystem: () => () => {}, onMedia: cb => { cb({ active: true, title: 'Song', artist: 'Band', album: '', playing: true, position: 5, length: 100, art: 'data:image/png;base64,iVBOR', at: Date.now() }); return () => {} },
    onVolume: cb => { handlers.volume = cb; cb({ volume: 40, muted: false }); return () => {} }, onNotification: cb => { handlers.notify = cb; return () => {} }, onOverlay: () => () => {},
    mediaCommand: vi.fn(), volumeCommand: vi.fn(), setInteractive: vi.fn(), ping: vi.fn(async () => ({ ok: true, ms: 15 })),
    getOverlay: vi.fn(async () => ({ enabled: false, layout: 'standard', fpsAvailable: false })), setOverlay: vi.fn(async () => ({ success: true })),
    launcher: { list: vi.fn(async () => [{ id: 'a', label: 'Notepad', type: 'path' }]), addFile: vi.fn(), addUrl: vi.fn(async () => ({ error: 'Enter a full https:// link.' })), remove: vi.fn(async () => ({ success: true })), open: vi.fn(async () => ({ success: true })) },
    getStartup: async () => ({ available: false, reason: 'x' }), setStartup: vi.fn(), quit: vi.fn(), ...extra }
  return { bridge, handlers }
}
afterEach(() => { cleanup(); localStorage.clear(); vi.useRealTimers() })
describe('calculator logic', () => {
  it('evaluates safely', () => {
    expect(evaluate('12*(3+4)')).toBe(84); expect(evaluate('50%+1')).toBe(1.5); expect(evaluate('2^3^2')).toBe(512); expect(evaluate('-(2+3)*2')).toBe(-10); expect(evaluate('0.1+0.2')).toBe(0.3)
    for (const bad of ['', '1/0', '2+', 'alert(1)', 'constructor', '(1', '1'.repeat(200)]) expect(evaluate(bad)).toBeNull()
  })
})
describe('island extras', () => {
  it('shows volume on the pill, mutes on click and changes it with the wheel', () => {
    const { bridge } = bridgeWith()
    render(<Island bridge={bridge}/>)
    expect(screen.getByRole('button', { name: /Volume 40%/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Volume 40%/ }))
    expect(bridge.volumeCommand).toHaveBeenCalledWith('toggleMute')
    expect(document.querySelector('[data-island]').dataset.state).toBe('closed')
    fireEvent.wheel(document.querySelector('.pill'), { deltaY: -100 }); fireEvent.wheel(document.querySelector('.pill'), { deltaY: 100 })
    expect(bridge.volumeCommand.mock.calls.map(c => c[0])).toEqual(['toggleMute', 'volumeUp', 'volumeDown'])
  })
  it('shows album art on the pill and in Now Playing', () => {
    const { bridge } = bridgeWith()
    render(<Island bridge={bridge}/>)
    expect(document.querySelector('.pill-art').getAttribute('src')).toContain('data:image/png')
    fireEvent.click(screen.getByRole('button', { name: 'Open island' }))
    expect(document.querySelector('.np-art').style.backgroundImage).toContain('data:image/png')
  })
  it('peeks a notification on the pill, then lists it with dismiss and clear', () => {
    vi.useFakeTimers()
    const { bridge, handlers } = bridgeWith()
    render(<Island bridge={bridge}/>)
    act(() => handlers.notify({ id: '1', app: 'Messages', title: 'Maya', body: 'dinner at 7?' }))
    expect(document.querySelector('.pill-notice').textContent).toContain('Maya')
    act(() => { vi.advanceTimersByTime(6000) })
    expect(document.querySelector('.pill-notice')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Open island' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Notifications' }))
    expect(screen.getByText('dinner at 7?')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss Maya' }))
    expect(screen.getByText('No notifications yet')).toBeTruthy()
  })
  it('explains when Windows denies notification access', () => {
    const { bridge, handlers } = bridgeWith()
    render(<Island bridge={bridge}/>)
    act(() => handlers.notify({ denied: true }))
    fireEvent.click(screen.getByRole('button', { name: 'Open island' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Notifications' }))
    expect(screen.getByText(/did not give NEXUS access/)).toBeTruthy()
  })
  it('calculates from the keypad and the keyboard', () => {
    const { bridge } = bridgeWith()
    render(<Island bridge={bridge}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Open island' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Calculator' }))
    const input = screen.getByLabelText('Calculation')
    fireEvent.change(input, { target: { value: '6*7' } }); fireEvent.keyDown(input, { key: 'Enter' })
    expect(input.value).toBe('42')
    fireEvent.change(input, { target: { value: '2+' } }); fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByText('That does not compute')).toBeTruthy()
  })
  it('lists quick launch items, opens them by id and reports bad links', async () => {
    const { bridge } = bridgeWith()
    render(<Island bridge={bridge}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Open island' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Quick launch' }))
    fireEvent.click(await screen.findByText('Notepad'))
    expect(bridge.launcher.open).toHaveBeenCalledWith('a')
    fireEvent.change(screen.getByLabelText('Add a link'), { target: { value: 'http://x.y' } }); fireEvent.click(screen.getByRole('button', { name: 'Add link' }))
    expect(await screen.findByText('Enter a full https:// link.')).toBeTruthy()
  })
  it('shows ping on the network tab', async () => {
    const { bridge } = bridgeWith()
    render(<Island bridge={bridge}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Open island' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Network' }))
    await waitFor(() => expect(document.querySelector('.net-big b').textContent).toBe('15'))
    expect(screen.getByText('Connected')).toBeTruthy()
  })
  it('toggles the game overlay and its layout from settings', async () => {
    const { bridge } = bridgeWith()
    render(<Island bridge={bridge}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Open island' }))
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    const toggle = await screen.findByRole('switch', { name: 'Game overlay' })
    await waitFor(() => expect(toggle.disabled).toBe(false))
    expect(screen.getByText(/PresentMon/)).toBeTruthy()
    fireEvent.click(toggle)
    expect(bridge.setOverlay).toHaveBeenCalledWith({ enabled: true, layout: 'standard' })
    fireEvent.click(await screen.findByRole('button', { name: 'Details' }))
    expect(bridge.setOverlay).toHaveBeenLastCalledWith({ enabled: true, layout: 'details' })
  })
})
describe('overlay', () => {
  const data = { layout: 'details', fpsAvailable: true, sys: { cpu: 30, cpuTemp: null, memUsed: 8 * 1024 ** 3, memTotal: 16 * 1024 ** 3, gpu: { util: 80, temp: 60, memUsedMb: 4096, memTotalMb: 8192 } }, fps: { app: 'game.exe', fps: 144, low1: 120, frameMs: 6.9, frames: [7, 7, 8] } }
  it('shows fps and readings, with dashes for missing sensors', () => {
    render(<Overlay bridge={{ onData: cb => { cb(data); return () => {} } }}/>)
    expect(screen.getByText('144')).toBeTruthy(); expect(screen.getByText('game.exe')).toBeTruthy(); expect(screen.getByText('80%')).toBeTruthy(); expect(screen.getAllByText('— °C').length).toBe(1)
  })
  it('shows a dash and a PresentMon hint when fps is unavailable', () => {
    render(<Overlay bridge={{ onData: cb => { cb({ ...data, layout: 'standard', fps: null, fpsAvailable: false }); return () => {} } }}/>)
    expect(screen.getByText('—')).toBeTruthy(); expect(screen.getByText(/PresentMon/)).toBeTruthy()
  })
})
describe('preview bridge', () => {
  it('simulates volume and notifications', () => {
    vi.useFakeTimers()
    const b = createPreviewBridge(); const vols = [], notes = []
    b.onVolume(v => vols.push(v)); b.onNotification(n => notes.push(n))
    b.volumeCommand('volumeUp'); b.volumeCommand('toggleMute'); b.pushNotice()
    expect(vols.at(-1).muted).toBe(true); expect(vols[1].volume).toBe(72); expect(notes).toHaveLength(1)
    b.dispose()
  })
})
