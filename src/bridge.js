// The desktop app exposes window.island. In a plain browser (preview, tests) a small simulator stands in
// so the interface can be developed and checked without Windows.
export function createPreviewBridge() {
  const listeners = { system: new Set(), media: new Set(), volume: new Set(), notification: new Set(), overlay: new Set() }
  let volume = { volume: 68, muted: false }, overlay = { enabled: false, layout: 'standard', fpsAvailable: true }
  let launcherItems = [{ id: 'a', label: 'Notepad', type: 'path' }, { id: 'b', label: 'github.com', type: 'url' }, { id: 'c', label: 'Downloads', type: 'path' }]
  const tracks = [
    { title: 'Solar Echoes', artist: 'Ablaze Audio', album: 'Midnight Horizons', length: 218 },
    { title: 'Tide Lines', artist: 'Harbor Lights', album: 'Low Water', length: 197 },
    { title: 'Neon Orchard', artist: 'Late Bloom', album: 'Afterglow', length: 241 }
  ]
  let index = 0, playing = true, position = 84
  const artFor = i => `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${['#2a6f97', '#7a2e8e', '#c2571a'][i]}"/><stop offset="1" stop-color="${['#0b1f33', '#1a0a2a', '#3b1608'][i]}"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><circle cx="150" cy="150" r="70" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="6"/><circle cx="150" cy="150" r="14" fill="#fff" fill-opacity=".7"/></svg>`)}`
  const media = () => ({ active: true, ...tracks[index], art: artFor(index), playing, position, app: 'preview', at: Date.now() })
  const emitMedia = () => listeners.media.forEach(cb => cb(media()))
  let tick = 0
  const timer = setInterval(() => {
    tick++
    if (playing) { position += 1; if (position >= tracks[index].length) { index = (index + 1) % tracks.length; position = 0; emitMedia() } }
    if (tick % 2 === 0) listeners.system.forEach(cb => cb({
      cpu: Math.round(22 + 9 * Math.sin(tick * 0.6) + 5 * Math.sin(tick * 1.7)), cpuTemp: Math.round(55 + 3 * Math.sin(tick * 0.4)),
      memUsed: 14.2 * 1024 ** 3, memTotal: 32 * 1024 ** 3, uptime: 3 * 86400 + 7 * 3600,
      gpu: { util: Math.round(34 + 12 * Math.sin(tick * 0.5)), temp: Math.round(51 + 2 * Math.sin(tick * 0.3)), memUsedMb: 4800, memTotalMb: 8192 }, cpuName: 'Preview CPU'
    }))
  }, 1000)
  const notices = [
    { app: 'Messages', title: 'Maya', body: 'dinner at 7?' },
    { app: 'Calendar', title: 'Team call in 10 minutes', body: 'Room 4 · Standup' },
    { app: 'Mail', title: 'Your order has shipped', body: 'Arriving Thursday' }
  ]
  let noticeIndex = 0
  const pushNotice = () => { const n = notices[noticeIndex++ % notices.length]; listeners.notification.forEach(cb => cb({ id: `p${Date.now()}`, at: Date.now(), ...n })) }
  const sub = name => cb => { listeners[name].add(cb); if (name === 'media') cb(media()); if (name === 'volume') cb(volume); return () => listeners[name].delete(cb) }
  return {
    platform: 'preview', preview: true, onSystem: sub('system'), onMedia: sub('media'), onVolume: sub('volume'), onNotification: sub('notification'), onOverlay: sub('overlay'), pushNotice,
    volumeCommand(command) {
      if (command === 'toggleMute') volume = { ...volume, muted: !volume.muted }
      else volume = { volume: Math.max(0, Math.min(100, volume.volume + (command === 'volumeUp' ? 4 : -4))), muted: false }
      listeners.volume.forEach(cb => cb(volume))
    },
    ping: async () => ({ ok: true, ms: 12 + Math.round(6 * Math.random()) }),
    getOverlay: async () => overlay,
    setOverlay: async value => { overlay = { ...overlay, ...value }; listeners.overlay.forEach(cb => cb(overlay)); return { success: true } },
    launcher: {
      list: async () => launcherItems,
      addFile: async () => ({ canceled: true }),
      addUrl: async url => { try { const u = new URL(url); if (u.protocol !== 'https:') throw new Error(); launcherItems = [...launcherItems, { id: `n${launcherItems.length}`, label: u.hostname.replace(/^www\./, ''), type: 'url' }]; return { success: true } } catch { return { error: 'Enter a full https:// link.' } } },
      remove: async id => { launcherItems = launcherItems.filter(i => i.id !== id); return { success: true } },
      open: async () => ({ success: true })
    },
    mediaCommand(command) {
      if (command === 'playPause') playing = !playing
      else { index = (index + (command === 'next' ? 1 : tracks.length - 1)) % tracks.length; position = 0 }
      emitMedia()
    },
    setInteractive() {}, getStartup: async () => ({ available: false, reason: 'Available in the installed Windows app.' }), setStartup: async () => ({ error: 'Available in the installed Windows app.' }), quit() {}, dispose() { clearInterval(timer) }
  }
}
export function getBridge() { return window.island || (window.__previewBridge ||= createPreviewBridge()) }

// Simulated readings for the overlay when it is opened in a plain browser.
export function createPreviewOverlayBridge() {
  let t = 0
  return { onData(cb) {
    const tick = () => { t++; cb({ layout: new URLSearchParams(location.search).get('layout') || 'standard', fpsAvailable: true,
      sys: { cpu: 41 + Math.round(8 * Math.sin(t / 3)), cpuTemp: 66, memUsed: 14.2 * 1024 ** 3, memTotal: 32 * 1024 ** 3, gpu: { util: 87 + Math.round(4 * Math.sin(t / 2)), temp: 66, memUsedMb: 6400, memTotalMb: 8192 } },
      fps: { app: 'game.exe', fps: 142 + Math.round(6 * Math.sin(t / 2)), low1: 118, frameMs: 7.0, frames: Array.from({ length: 60 }, (_, i) => 7 + 1.4 * Math.sin((i + t) / 3) + (i % 17 === 0 ? 3 : 0)) } }) }
    tick(); const id = setInterval(tick, 1000); return () => clearInterval(id) } }
}
