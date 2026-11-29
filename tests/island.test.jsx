// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import Island from '../src/Island.jsx'
import { springSamples, springEasing } from '../src/spring.js'
import { formatTimer, formatTrackTime } from '../src/format.js'

function fakeBridge(overrides = {}) {
  const media = { active: true, title: 'Solar Echoes', artist: 'Ablaze Audio', album: 'Midnight', playing: true, position: 10, length: 200, at: Date.now() }
  return { platform: 'win32', onSystem: cb => { cb({ cpu: 20, cpuTemp: null, memUsed: 4 * 1024 ** 3, memTotal: 8 * 1024 ** 3, uptime: 4000, gpu: null, cpuName: 'Test CPU' }); return () => {} }, onMedia: cb => { cb(media); return () => {} },
    mediaCommand: vi.fn(), setInteractive: vi.fn(), getStartup: async () => ({ available: false, reason: 'Available in the installed Windows app.' }), setStartup: vi.fn(), quit: vi.fn(), ...overrides }
}
afterEach(() => { cleanup(); localStorage.clear(); vi.useRealTimers() })
describe('spring easing', () => {
  it('starts at 0, ends at exactly 1 and overshoots a little', () => {
    const { samples, duration } = springSamples({ stiffness: 190, damping: 19 })
    expect(samples[0]).toBe(0); expect(samples.at(-1)).toBe(1)
    expect(Math.max(...samples)).toBeGreaterThan(1)
    expect(Math.max(...samples)).toBeLessThan(1.2)
    expect(duration).toBeGreaterThan(0.25); expect(duration).toBeLessThan(2)
    expect(springEasing().easing.startsWith('linear(0.0000')).toBe(true)
  })
})
describe('formatting', () => {
  it('formats timers and track times', () => { expect(formatTimer(754)).toBe('12:34'); expect(formatTimer(-3)).toBe('00:00'); expect(formatTrackTime(65.9)).toBe('1:05') })
})
describe('island', () => {
  it('shows the current track collapsed, then opens to the hub and closes with Escape', () => {
    const bridge = fakeBridge()
    render(<Island bridge={bridge}/>)
    const island = document.querySelector('[data-island]')
    expect(island.dataset.state).toBe('closed')
    expect(screen.getByText(/Solar Echoes · Ablaze Audio/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Open island' }))
    expect(island.dataset.state).toBe('open')
    expect(bridge.setInteractive).toHaveBeenCalledWith(true)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(island.dataset.state).toBe('closed')
  })
  it('sends media commands from the now playing widget', () => {
    const bridge = fakeBridge()
    render(<Island bridge={bridge}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Open island' }))
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next track' }))
    fireEvent.click(screen.getByRole('button', { name: 'Previous track' }))
    expect(bridge.mediaCommand.mock.calls.map(c => c[0])).toEqual(['playPause', 'next', 'previous'])
  })
  it('shows dashes for sensors Windows does not report', () => {
    render(<Island bridge={fakeBridge()}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Open island' }))
    fireEvent.click(screen.getByRole('tab', { name: 'System' }))
    expect(screen.getByText('Not reported by this PC')).toBeTruthy()
    expect(screen.getAllByText('— °C').length).toBeGreaterThan(0)
  })
  it('runs a timer that stays visible on the collapsed island', () => {
    vi.useFakeTimers()
    render(<Island bridge={fakeBridge()}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Open island' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Timer' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    act(() => { vi.advanceTimersByTime(3000) })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(document.querySelector('.chip-timer').textContent).toMatch(/04:5[6-7]/)
  })
  it('saves notes locally and switches theme', async () => {
    vi.useFakeTimers()
    render(<Island bridge={fakeBridge()}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Open island' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Notes' }))
    fireEvent.change(screen.getByLabelText('Your notes'), { target: { value: 'buy milk' } })
    act(() => { vi.advanceTimersByTime(500) })
    expect(localStorage.getItem('nexus.island.notes.v1')).toBe('buy milk')
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('button', { name: 'Frost theme' }))
    expect(document.querySelector('.stage').dataset.theme).toBe('frost')
    expect(localStorage.getItem('nexus.island.theme')).toBe('frost')
  })
  it('says nothing is playing when no player is active', () => {
    render(<Island bridge={fakeBridge({ onMedia: cb => { cb({ active: false }); return () => {} } })}/>)
    expect(screen.getAllByText(/Nothing playing/).length).toBeGreaterThan(0)
  })
})
