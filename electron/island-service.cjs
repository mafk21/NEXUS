// Window geometry and the small set of commands the island window may send.
const WIDTH = 600
const HEIGHT = 720
const COMMANDS = new Set(['playPause', 'next', 'previous'])
function islandBounds(workArea) {
  const width = Math.min(WIDTH, workArea.width)
  const height = Math.min(HEIGHT, workArea.height)
  return { x: Math.round(workArea.x + (workArea.width - width) / 2), y: workArea.y, width, height }
}
function validCommand(command) { return typeof command === 'string' && COMMANDS.has(command) }
module.exports = { islandBounds, validCommand, WIDTH, HEIGHT }
