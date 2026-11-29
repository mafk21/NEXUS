import { useEffect, useState } from 'react'
import { Play, Pause, SkipBack, SkipForward, Minus, Plus, RotateCcw, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { evaluate } from './calc.js'
import { artGradient, formatBytes, formatTimer, formatTrackTime, formatUptime } from './format.js'

export function NowPlaying({ media, position, bridge }) {
  if (!media?.active) return <div className="empty"><strong>Nothing playing</strong><span>Start music in any app and it shows up here.</span></div>
  const pct = media.length ? Math.min(100, (position / media.length) * 100) : 0
  return <div className="np">
    <div className="np-art" style={{ backgroundImage: media.art ? `url(${media.art})` : artGradient(media.title + media.artist) }} aria-hidden="true">{!media.art && <i className={media.playing ? 'is-playing' : ''}/>}</div>
    <div className="np-info">
      <span className="eyebrow">{media.playing ? 'Now playing' : 'Paused'}</span>
      <strong className="np-title">{media.title || 'Unknown track'}</strong>
      <span className="np-artist">{media.artist}</span>
      <span className="np-album">{media.album}</span>
    </div>
    <div className="np-seek" role="progressbar" aria-label="Track position" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}><div className="np-seek-fill" style={{ width: `${pct}%` }}/></div>
    <div className="np-times"><span>{formatTrackTime(position)}</span><span>{media.length ? formatTrackTime(media.length) : ''}</span></div>
    <div className="np-controls">
      <button className="round" aria-label="Previous track" onClick={() => bridge.mediaCommand('previous')}><SkipBack size={20}/></button>
      <button className="round big" aria-label={media.playing ? 'Pause' : 'Play'} onClick={() => bridge.mediaCommand('playPause')}>{media.playing ? <Pause size={26}/> : <Play size={26}/>}</button>
      <button className="round" aria-label="Next track" onClick={() => bridge.mediaCommand('next')}><SkipForward size={20}/></button>
    </div>
  </div>
}

function Spark({ values }) {
  const points = values.filter(v => v !== null)
  if (points.length < 2) return <svg className="spark" viewBox="0 0 100 30" aria-hidden="true"/>
  const step = 100 / 29
  const offset = 30 - points.length
  const path = points.map((v, i) => `${((i + Math.max(0, offset)) * step).toFixed(1)},${(28 - (v / 100) * 26).toFixed(1)}`).join(' ')
  return <svg className="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points={path} fill="none"/></svg>
}
function Meter({ label, value, unit = '%', temp, detail, history }) {
  const known = typeof value === 'number'
  return <div className="meter">
    <div className="meter-top"><span className="eyebrow">{label}</span><span className="meter-temp">{typeof temp === 'number' ? `${temp} °C` : '— °C'}</span></div>
    <div className="meter-value"><b>{known ? value : '—'}</b><small>{unit}</small>{history && <Spark values={history}/>}</div>
    <div className="bar"><div style={{ width: `${known ? Math.min(100, value) : 0}%` }}/></div>
    <span className="meter-detail">{detail}</span>
  </div>
}
export function SystemWidget({ sample, history, battery }) {
  if (!sample) return <div className="empty"><strong>Reading your PC…</strong></div>
  const memPct = Math.round((sample.memUsed / sample.memTotal) * 100)
  return <div className="system">
    <Meter label="CPU" value={sample.cpu} temp={sample.cpuTemp} detail={sample.cpuName} history={history.cpu}/>
    <Meter label="Memory" value={memPct} temp={null} detail={`${formatBytes(sample.memUsed)} of ${formatBytes(sample.memTotal)}`}/>
    <Meter label="GPU" value={sample.gpu?.util} temp={sample.gpu?.temp} detail={sample.gpu ? `${(sample.gpu.memUsedMb / 1024).toFixed(1)} of ${(sample.gpu.memTotalMb / 1024).toFixed(1)} GB` : 'Not reported by this PC'} history={history.gpu}/>
    <Meter label="Battery" value={battery?.level} temp={null} detail={battery ? (battery.charging ? 'Plugged in' : 'On battery') : 'No battery found'}/>
    <div className="uptime"><span>Uptime</span><b>{formatUptime(sample.uptime)}</b></div>
  </div>
}

const PRESETS = [5, 10, 25, 50]
export function TimerWidget({ timer }) {
  const radius = 62, circ = 2 * Math.PI * radius
  const progress = timer.total ? timer.left / timer.total : 0
  return <div className="timer">
    <div className="ring"><svg viewBox="0 0 150 150" aria-hidden="true"><circle cx="75" cy="75" r={radius} className="ring-track"/><circle cx="75" cy="75" r={radius} className="ring-fill" strokeDasharray={circ} strokeDashoffset={circ * (1 - progress)} transform="rotate(-90 75 75)"/></svg><strong aria-live="off">{formatTimer(timer.left)}</strong></div>
    <div className="timer-side">
      <div className="presets">{PRESETS.map(m => <button key={m} className={timer.total === m * 60 ? 'on' : ''} disabled={timer.running} onClick={() => timer.setTotal(m * 60)}>{m} min</button>)}</div>
      <div className="timer-nudge"><button className="round" aria-label="One minute less" disabled={timer.running || timer.total <= 60} onClick={() => timer.setTotal(timer.total - 60)}><Minus size={16}/></button><span>{Math.round(timer.total / 60)} min</span><button className="round" aria-label="One minute more" disabled={timer.running || timer.total >= 180 * 60} onClick={() => timer.setTotal(timer.total + 60)}><Plus size={16}/></button></div>
      <div className="timer-actions"><button className="primary" onClick={timer.running ? timer.pause : timer.start}>{timer.running ? 'Pause' : timer.left === 0 || timer.left === timer.total ? 'Start' : 'Resume'}</button><button className="round" aria-label="Reset timer" onClick={timer.reset}><RotateCcw size={16}/></button></div>
    </div>
  </div>
}

const NOTES_KEY = 'nexus.island.notes.v1'
export function NotesWidget() {
  const [text, setText] = useState(() => { try { return localStorage.getItem(NOTES_KEY) || '' } catch { return '' } })
  const [saved, setSaved] = useState(true)
  useEffect(() => {
    setSaved(false)
    const id = setTimeout(() => { try { localStorage.setItem(NOTES_KEY, text); setSaved(true) } catch {} }, 400)
    return () => clearTimeout(id)
  }, [text])
  return <div className="notes"><textarea aria-label="Your notes" placeholder="Jot something down…" value={text} maxLength={5000} onChange={e => setText(e.target.value)}/><span className="eyebrow">{saved ? 'Saved on this PC' : 'Saving…'}</span></div>
}

export function CalendarWidget({ now }) {
  const [offset, setOffset] = useState(0)
  const view = new Date(now.getFullYear(), now.getMonth() + offset, 1)
  const first = (view.getDay() + 6) % 7
  const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate()
  const cells = Array.from({ length: Math.ceil((first + days) / 7) * 7 }, (_, i) => (i >= first && i < first + days ? i - first + 1 : null))
  const isToday = d => d && offset === 0 && d === now.getDate()
  return <div className="calendar">
    <div className="cal-head"><strong>{view.toLocaleDateString([], { month: 'long', year: 'numeric' })}</strong><span><button className="round" aria-label="Previous month" onClick={() => setOffset(o => o - 1)}><ChevronLeft size={16}/></button><button className="round" aria-label="Next month" onClick={() => setOffset(o => o + 1)}><ChevronRight size={16}/></button></span></div>
    <div className="cal-grid">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i} className="cal-dow">{d}</span>)}{cells.map((d, i) => <span key={i} className={`cal-day ${isToday(d) ? 'today' : ''}`}>{d || ''}</span>)}</div>
  </div>
}

export function NotificationsWidget({ notifications, status }) {
  const { items, clear, dismiss } = notifications
  if (!items.length) return <div className="empty"><strong>No notifications yet</strong><span>{status === 'denied' ? 'Windows did not give NEXUS access to notifications. Allow it in Settings → Privacy → Notifications.' : 'New Windows notifications show up here and slide across the island.'}</span></div>
  return <div className="notices"><div className="notices-head"><span className="eyebrow">{items.length} recent</span><button className="link" onClick={clear}>Clear all</button></div>
    <ul>{items.map(n => <li key={n.id}><div><span className="eyebrow">{n.app}</span><strong>{n.title}</strong>{n.body && <p>{n.body}</p>}</div><button className="icon" aria-label={`Dismiss ${n.title}`} onClick={() => dismiss(n.id)}><X size={15}/></button></li>)}</ul></div>
}

const KEYS = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '⌫', '=']
export function CalculatorWidget() {
  const [text, setText] = useState('')
  const [result, setResult] = useState(null)
  const press = key => {
    if (key === 'C') { setText(''); setResult(null) }
    else if (key === '⌫') setText(t => t.slice(0, -1))
    else if (key === '=') { const v = evaluate(text); if (v !== null) { setResult(v); setText(String(v)) } else setResult('error') }
    else { setText(t => (t + (key === '−' ? '-' : key)).slice(0, 60)); setResult(null) }
  }
  const live = text ? evaluate(text) : null
  return <div className="calc">
    <input aria-label="Calculation" value={text} placeholder="Type a sum, press Enter" onChange={e => { setText(e.target.value.slice(0, 60)); setResult(null) }} onKeyDown={e => { if (e.key === 'Enter') press('=') }}/>
    <span className="calc-live">{result === 'error' ? 'That does not compute' : live !== null && String(live) !== text ? `= ${live}` : ' '}</span>
    <div className="calc-keys">{KEYS.map(k => <button key={k} className={k === '=' ? 'primary' : /[÷×−+]/.test(k) ? 'op' : ''} onClick={() => press(k)}>{k}</button>)}</div>
  </div>
}

export function LauncherWidget({ bridge }) {
  const [items, setItems] = useState([])
  const [url, setUrl] = useState('')
  const [message, setMessage] = useState('')
  const refresh = () => bridge.launcher.list().then(setItems).catch(() => {})
  useEffect(() => { refresh() }, [])
  const run = async promise => { const r = await promise; setMessage(r?.error || ''); refresh() }
  return <div className="launcher">
    {items.length ? <div className="launch-grid">{items.map(i => <div key={i.id} className="launch-item"><button className="launch-open" onClick={() => run(bridge.launcher.open(i.id))}><span className="launch-icon">{i.label.slice(0, 1).toUpperCase()}</span><span className="launch-label">{i.label}</span><small>{i.type === 'url' ? 'Link' : 'App or folder'}</small></button><button className="icon launch-x" aria-label={`Remove ${i.label}`} onClick={() => run(bridge.launcher.remove(i.id))}><X size={13}/></button></div>)}</div> : <div className="empty"><strong>Nothing here yet</strong><span>Add apps, folders or links you open every day.</span></div>}
    <div className="launch-add"><input aria-label="Add a link" placeholder="https://…" value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && url) { run(bridge.launcher.addUrl(url)); setUrl('') } }}/><button className="primary" disabled={!url} onClick={() => { run(bridge.launcher.addUrl(url)); setUrl('') }}>Add link</button><button className="round" aria-label="Add an app or folder" onClick={() => run(bridge.launcher.addFile())}><Plus size={18}/></button></div>
    {message && <p className="notice" role="status">{message}</p>}
  </div>
}

export function NetworkWidget({ bridge }) {
  const [pings, setPings] = useState([])
  useEffect(() => {
    let live = true
    const tick = async () => { const r = await bridge.ping().catch(() => ({ ok: false })); if (live) setPings(p => [...p, r.ok ? r.ms : null].slice(-30)) }
    tick(); const id = setInterval(tick, 2500)
    return () => { live = false; clearInterval(id) }
  }, [bridge])
  const last = pings.at(-1)
  const ok = pings.filter(p => p !== null)
  const avg = ok.length ? Math.round(ok.reduce((a, b) => a + b, 0) / ok.length) : null
  const loss = pings.length ? Math.round((pings.filter(p => p === null).length / pings.length) * 100) : 0
  const max = Math.max(50, ...ok)
  return <div className="network">
    <div className="net-top"><div><span className="eyebrow">Ping to 1.1.1.1</span><div className="net-big"><b>{typeof last === 'number' ? last : '—'}</b><small>ms</small></div></div><span className={`net-state ${pings.length && last === null ? 'bad' : 'good'}`}>{pings.length === 0 ? 'Checking…' : last === null ? 'Offline' : 'Connected'}</span></div>
    <div className="net-bars" aria-hidden="true">{Array.from({ length: 30 }, (_, i) => { const v = pings[pings.length - 30 + i]; return <i key={i} className={v === null ? 'lost' : ''} style={{ height: v === undefined ? 4 : v === null ? 46 : Math.max(4, (v / max) * 46) }}/> })}</div>
    <div className="net-stats"><span>Average<b>{avg ?? '—'} ms</b></span><span>Packet loss<b>{loss}%</b></span></div>
  </div>
}
