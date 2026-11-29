import { useEffect, useState } from 'react'
export function StartupSettings({ bridge, theme, themes, setTheme, notifyDenied }) {
  const [overlay, setOverlayState] = useState(null)
  useEffect(() => { let live = true; bridge.getOverlay?.()?.then(v => live && setOverlayState(v)).catch(() => {}); const off = bridge.onOverlay?.(v => live && setOverlayState(v)); return () => { live = false; off?.() } }, [bridge])
  const changeOverlay = patch => { const next = { enabled: overlay.enabled, layout: overlay.layout, ...patch }; setOverlayState({ ...overlay, ...next }); bridge.setOverlay(next) }
  const [startup, setStartup] = useState(null)
  const [message, setMessage] = useState('')
  useEffect(() => { let live = true; bridge.getStartup().then(v => live && setStartup(v)).catch(() => {}); return () => { live = false } }, [bridge])
  async function toggle() {
    const result = await bridge.setStartup(!startup.enabled)
    if (result.error) setMessage(result.error); else { setMessage(''); setStartup({ available: true, enabled: result.enabled }) }
  }
  return <div className="settings">
    <h2>Settings</h2>
    <div className="setting"><span>Theme</span><div className="swatches">{Object.entries(themes).map(([id, name]) => <button key={id} className={`swatch swatch-${id} ${theme === id ? 'on' : ''}`} aria-pressed={theme === id} aria-label={`${name} theme`} onClick={() => setTheme(id)}/>)}</div></div>
    <div className="setting"><span>Start with Windows<small>{startup && !startup.available ? startup.reason : 'Opens the island when you sign in'}</small></span>
      <button className={`switch ${startup?.enabled ? 'on' : ''}`} role="switch" aria-checked={!!startup?.enabled} disabled={!startup?.available} aria-label="Start with Windows" onClick={toggle}><i/></button></div>
    <div className="setting"><span>Game overlay<small>{overlay && !overlay.fpsAvailable ? 'Shows GPU and CPU. For FPS, put PresentMon in the NEXUS tools folder.' : 'FPS, GPU and CPU in a corner. Toggle with Ctrl+Alt+O. Works over borderless games.'}</small></span>
      <button className={`switch ${overlay?.enabled ? 'on' : ''}`} role="switch" aria-checked={!!overlay?.enabled} disabled={!overlay} aria-label="Game overlay" onClick={() => changeOverlay({ enabled: !overlay.enabled })}><i/></button></div>
    {overlay?.enabled && <div className="setting"><span>Overlay layout</span><div className="presets">{['minimal', 'standard', 'details'].map(l => <button key={l} className={overlay.layout === l ? 'on' : ''} onClick={() => changeOverlay({ layout: l })}>{l[0].toUpperCase() + l.slice(1)}</button>)}</div></div>}
    {notifyDenied && <p className="notice" role="status">Windows did not give NEXUS access to notifications, so none will show on the island.</p>}
    {message && <p className="notice" role="status">{message}</p>}
    <div className="setting"><span>Quit NEXUS<small>Also in the tray icon menu</small></span><button className="danger" onClick={() => bridge.quit()}>Quit</button></div>
  </div>
}
