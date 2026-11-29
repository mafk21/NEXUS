// Window geometry and the small set of commands the island window may send.
const WIDTH = 600
const HEIGHT = 720
const COMMANDS = new Set(['playPause', 'next', 'previous'])
const VOLUME_COMMANDS = new Set(['volumeUp', 'volumeDown', 'toggleMute'])
function islandBounds(workArea) {
  const width = Math.min(WIDTH, workArea.width)
  const height = Math.min(HEIGHT, workArea.height)
  return { x: Math.round(workArea.x + (workArea.width - width) / 2), y: workArea.y, width, height }
}
const LAYOUTS = ['minimal', 'standard', 'details']
const OVERLAY_SIZES = { minimal: [300, 52], standard: [360, 150], details: [380, 240] }
function overlayBounds(workArea, layout) {
  const [w, h] = OVERLAY_SIZES[layout] || OVERLAY_SIZES.standard
  return { x: workArea.x + 16, y: workArea.y + 16, width: Math.min(w, workArea.width), height: Math.min(h, workArea.height) }
}
function validOverlaySettings(value) {
  return !!value && typeof value === 'object' && typeof value.enabled === 'boolean' && LAYOUTS.includes(value.layout)
}
function validCommand(command) { return typeof command === 'string' && COMMANDS.has(command) }
function validVolumeCommand(command) { return typeof command === 'string' && VOLUME_COMMANDS.has(command) }
module.exports = { islandBounds, validCommand, validVolumeCommand, overlayBounds, validOverlaySettings, LAYOUTS, WIDTH, HEIGHT }
