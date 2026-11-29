const os = require('node:os')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const run = promisify(execFile)
function cpuTimes(cpus) { return cpus.reduce((a, c) => { const t = c.times; a.idle += t.idle; a.total += t.user + t.nice + t.sys + t.idle + t.irq; return a }, { idle: 0, total: 0 }) }
function cpuPercent(prev, next) {
  const total = next.total - prev.total
  return total > 0 ? Math.round(100 * (1 - (next.idle - prev.idle) / total)) : 0
}
function parseNvidia(text) {
  const [util, temp, used, total] = String(text).trim().split(/\r?\n/)[0].split(',').map(s => Number.parseFloat(s))
  if ([util, temp, used, total].some(Number.isNaN)) return null
  return { util: Math.round(util), temp: Math.round(temp), memUsedMb: used, memTotalMb: total }
}
function parseThermal(text) {
  const kelvin10 = Number.parseFloat(String(text).trim().split(/\r?\n/)[0])
  if (!Number.isFinite(kelvin10) || kelvin10 <= 0) return null
  const celsius = kelvin10 / 10 - 273.15
  return celsius > 0 && celsius < 130 ? Math.round(celsius) : null
}
// Readings that Windows may not expose come back as null and the interface shows a dash, never a made-up number.
function createSysService({ platform = process.platform, execute = (file, args, options) => run(file, args, options), osModule = os } = {}) {
  let prev = cpuTimes(osModule.cpus())
  let optional = { gpu: undefined, cpuTemp: undefined }
  async function gpu() {
    if (optional.gpu === false) return null
    try {
      const { stdout } = await execute('nvidia-smi', ['--query-gpu=utilization.gpu,temperature.gpu,memory.used,memory.total', '--format=csv,noheader,nounits'], { timeout: 4000, windowsHide: true })
      const parsed = parseNvidia(stdout); optional.gpu = !!parsed; return parsed
    } catch { optional.gpu = false; return null }
  }
  async function cpuTemp() {
    if (platform !== 'win32' || optional.cpuTemp === false) return null
    try {
      const { stdout } = await execute('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '(Get-CimInstance -Namespace root/wmi -ClassName MSAcpi_ThermalZoneTemperature -ErrorAction Stop | Select-Object -First 1).CurrentTemperature'], { timeout: 6000, windowsHide: true })
      const value = parseThermal(stdout); optional.cpuTemp = value !== null; return value
    } catch { optional.cpuTemp = false; return null }
  }
  return {
    async sample() {
      const next = cpuTimes(osModule.cpus())
      const cpu = cpuPercent(prev, next); prev = next
      const total = osModule.totalmem(), free = osModule.freemem()
      const [g, temp] = await Promise.all([gpu(), cpuTemp()])
      return { cpu, cpuTemp: temp, memUsed: total - free, memTotal: total, uptime: osModule.uptime(), gpu: g, cpuName: osModule.cpus()[0]?.model?.trim() || 'CPU' }
    }
  }
}
module.exports = { createSysService, cpuPercent, cpuTimes, parseNvidia, parseThermal }
