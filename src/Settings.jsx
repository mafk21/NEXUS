import { useEffect, useState } from 'react'
export function StartupSettings({ bridge, theme, themes, setTheme }) {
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
    {message && <p className="notice" role="status">{message}</p>}
    <div className="setting"><span>Quit NEXUS<small>Also in the tray icon menu</small></span><button className="danger" onClick={() => bridge.quit()}>Quit</button></div>
  </div>
}
