export const pad = n => String(Math.floor(n)).padStart(2, '0')
export function formatClock(date, hour12 = true) { return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12 }) }
export function formatTimer(seconds) { const s = Math.max(0, Math.round(seconds)); return `${pad(s / 60)}:${pad(s % 60)}` }
export function formatTrackTime(seconds) { const s = Math.max(0, Math.floor(seconds || 0)); return `${Math.floor(s / 60)}:${pad(s % 60)}` }
export function formatBytes(bytes) { return `${(bytes / 1024 ** 3).toFixed(1)} GB` }
export function formatUptime(seconds) { const d = Math.floor(seconds / 86400), h = Math.floor((seconds % 86400) / 3600), m = Math.floor((seconds % 3600) / 60); return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m` }
// Cover art is generated from the title so every track gets a stable, distinct backdrop.
export function artGradient(seed = '') {
  let h = 7
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const a = h % 360, b = (a + 40 + (h >> 8) % 90) % 360
  return `radial-gradient(circle at 30% 75%, hsl(${a} 85% 62%), transparent 60%), linear-gradient(145deg, hsl(${b} 55% 24%), hsl(${a} 50% 12%))`
}
