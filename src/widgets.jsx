import { useEffect, useState } from 'react'
import { Play, Pause, SkipBack, SkipForward, Minus, Plus, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react'
import { artGradient, formatBytes, formatTimer, formatTrackTime, formatUptime } from './format.js'

export function NowPlaying({ media, position, bridge }) {
  if (!media?.active) return <div className="empty"><strong>Nothing playing</strong><span>Start music in any app and it shows up here.</span></div>
  const pct = media.length ? Math.min(100, (position / media.length) * 100) : 0
  return <div className="np">
    <div className="np-art" style={{ backgroundImage: artGradient(media.title + media.artist) }} aria-hidden="true"><i className={media.playing ? 'is-playing' : ''}/></div>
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
