// Packaged-app smoke test used on CI runners. It only loads the island and expands it.
async function runSmokeTest(window, app) {
  const timeout = setTimeout(() => app.exit(1), 30000)
  try {
    const check = expression => window.webContents.executeJavaScript(`new Promise((resolve, reject) => { let tries = 0; const check = () => { try { if (${expression}) return resolve(true); } catch {} if (++tries > 100) return reject(new Error('Smoke check failed')); setTimeout(check, 100); }; check(); })`)
    await check(`!!document.querySelector('[data-island]') && window.island && window.island.platform === ${JSON.stringify(process.platform)}`)
    await window.webContents.executeJavaScript(`document.querySelector('[data-island] .pill').click()`)
    await check(`document.querySelector('[data-island]').dataset.state === 'open' && !!document.querySelector('.hub')`)
    clearTimeout(timeout); app.exit(0)
  } catch (error) {
    console.error('NEXUS smoke test failed:', error)
    clearTimeout(timeout); app.exit(1)
  }
}
module.exports = { runSmokeTest }
