// Derive the tag from the checked-out version; never accept a free-form ref.
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/
function parseVersion(value) {
  if (typeof value !== 'string' || value.length > 120) return null
  const match = SEMVER.exec(value)
  if (!match) return null
  const pre = match[4] ? match[4].split('.') : []
  if (pre.some(part => /^\d+$/.test(part) && part.length > 1 && part[0] === '0')) return null
  return { core: match.slice(1, 4), pre }
}
function releaseTagFor(pkg, lock) {
  const version = pkg?.version
  if (!parseVersion(version) || version.includes('+')) throw new Error('package.json must have a valid release version without build metadata.')
  if (lock?.version !== version || lock?.packages?.['']?.version !== version) throw new Error('package.json and package-lock.json versions must match.')
  return `v${version}`
}
if (require.main === module) {
  try {
    const tag = releaseTagFor(require('../package.json'), require('../package-lock.json'))
    process.stdout.write(`${tag}\n`)
  } catch (error) { console.error(error.message); process.exitCode = 1 }
}
module.exports = { releaseTagFor, parseVersion }
