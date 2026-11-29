// The desktop app exposes window.island. In a plain browser (preview, tests) a small simulator stands in
// so the interface can be developed and checked without Windows.
export function createPreviewBridge() {
  const listeners = { system: new Set(), media: new Set() }
  const tracks = [
    { title: 'Solar Echoes', artist: 'Ablaze Audio', album: 'Midnight Horizons', length: 218 },
    { title: 'Tide Lines', artist: 'Harbor Lights', album: 'Low Water', length: 197 },
    { title: 'Neon Orchard', artist: 'Late Bloom', album: 'Afterglow', length: 241 }
  ]
  let index = 0, playing = true, position = 84
  const media = () => ({ active: true, ...tracks[index], playing, position, app: 'preview', at: Date.now() })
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
  const sub = name => cb => { listeners[name].add(cb); if (name === 'media') cb(media()); return () => listeners[name].delete(cb) }
  return {
    platform: 'preview', preview: true, onSystem: sub('system'), onMedia: sub('media'),
    mediaCommand(command) {
      if (command === 'playPause') playing = !playing
      else { index = (index + (command === 'next' ? 1 : tracks.length - 1)) % tracks.length; position = 0 }
      emitMedia()
    },
    setInteractive() {}, getStartup: async () => ({ available: false, reason: 'Available in the installed Windows app.' }), setStartup: async () => ({ error: 'Available in the installed Windows app.' }), quit() {}, dispose() { clearInterval(timer) }
  }
}
export function getBridge() { return window.island || (window.__previewBridge ||= createPreviewBridge()) }
