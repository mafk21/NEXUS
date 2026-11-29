// A long-lived PowerShell child that prints one JSON line per change and reads allowlisted commands from stdin.
const { spawn } = require('node:child_process')
function createPsHelper({ script, parseLine, commands, platform = process.platform, spawnProcess = spawn }) {
  let child = null, buffer = '', listener = null
  function start(onMessage) {
    listener = onMessage
    if (platform !== 'win32' || child) return false
    const encoded = Buffer.from(script, 'utf16le').toString('base64')
    child = spawnProcess('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', chunk => {
      buffer += chunk
      if (buffer.length > 2_000_000) buffer = ''
      const lines = buffer.split(/\r?\n/); buffer = lines.pop()
      for (const line of lines) { const parsed = parseLine(line.trim()); if (parsed && listener) listener(parsed) }
    })
    child.on('error', () => { child = null })
    child.on('exit', () => { child = null })
    return true
  }
  return {
    start,
    command(name) { if (child && child.stdin && !child.stdin.destroyed && commands.includes(name)) { child.stdin.write(`${name}\n`); return true } return false },
    stop() { if (child) { try { child.kill() } catch {} child = null } }
  }
}
module.exports = { createPsHelper }
