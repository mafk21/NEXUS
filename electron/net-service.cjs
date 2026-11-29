const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const run = promisify(execFile)
function parsePing(text) {
  const match = /time[=<]\s*([\d.]+)\s*ms/i.exec(String(text))
  return match ? Math.round(Number.parseFloat(match[1])) : null
}
function createNetService({ platform = process.platform, execute = run } = {}) {
  const args = platform === 'win32' ? ['-n', '1', '-w', '1500', '1.1.1.1'] : ['-c', '1', '-W', '2', '1.1.1.1']
  return { async ping() { try { const { stdout } = await execute('ping', args, { timeout: 4000, windowsHide: true }); const ms = parsePing(stdout); return ms === null ? { ok: false } : { ok: true, ms } } catch { return { ok: false } } } }
}
module.exports = { createNetService, parsePing }
