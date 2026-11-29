import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Music2, Timer, StickyNote, Activity, CalendarDays, Settings, X, Battery, BatteryCharging, Clock } from 'lucide-react'
import { getBridge } from './bridge.js'
import { useBattery, useMedia, useNow, useSystem, useTimer } from './hooks.js'
import { springEasing } from './spring.js'
import { formatClock, formatTimer } from './format.js'
import { CalendarWidget, NotesWidget, NowPlaying, SystemWidget, TimerWidget } from './widgets.jsx'
import { StartupSettings } from './Settings.jsx'

const TABS = [
  { id: 'music', label: 'Now Playing', icon: Music2 },
  { id: 'system', label: 'System', icon: Activity },
  { id: 'timer', label: 'Timer', icon: Timer },
  { id: 'notes', label: 'Notes', icon: StickyNote },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays }
]
const THEMES = { amber: 'Amber', frost: 'Frost', orchid: 'Orchid' }
const OPEN_WIDTH = 540, HEAD = 112, PILL_H = 44

export default function Island({ bridge = getBridge() }) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState('music')
  const [settings, setSettings] = useState(false)
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('nexus.island.theme') || 'amber' } catch { return 'amber' } })
  const [bodyHeight, setBodyHeight] = useState(300)
  const [alert, setAlert] = useState(false)
  const bodyRef = useRef(null), islandRef = useRef(null)
  const now = useNow(1000)
  const battery = useBattery()
  const { media, position } = useMedia(bridge)
  const { sample, history } = useSystem(bridge)
  const timer = useTimer(() => { setAlert(true); setTimeout(() => setAlert(false), 8000) })
  const spring = useMemo(() => springEasing({ stiffness: 190, damping: 19 }), [])

  const hasTrack = !!media?.active
  const closedWidth = (hasTrack ? 430 : 300) + (timer.running || alert ? 84 : 0)
  const width = open ? OPEN_WIDTH : closedWidth
  const height = open ? HEAD + bodyHeight : PILL_H

  useLayoutEffect(() => {
    const el = bodyRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const measure = () => setBodyHeight(Math.ceil(el.scrollHeight))
    measure()
    const observer = new ResizeObserver(measure); observer.observe(el)
    return () => observer.disconnect()
  }, [tab, settings, open])

  useEffect(() => { try { localStorage.setItem('nexus.island.theme', theme) } catch {} }, [theme])
  useEffect(() => { if (open) bridge.setInteractive(true) }, [open, bridge])
  useEffect(() => {
    if (!open) return undefined
    const onKey = event => { if (event.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  function close() { setOpen(false); setSettings(false); if (!islandRef.current?.matches(':hover')) bridge.setInteractive(false) }
  function toggle() { if (open) close(); else { setOpen(true); setAlert(false) } }
  const batteryChip = battery ? <span className="chip">{battery.charging ? <BatteryCharging size={14}/> : <Battery size={14}/>}{battery.level}%</span> : null
  const clock = formatClock(now)

  return <div className="stage" data-theme={theme} onPointerDown={event => { if (open && event.target === event.currentTarget) close() }} style={{ '--spring': spring.easing, '--spring-ms': `${spring.duration}ms` }}>
    <div ref={islandRef} className={`island ${alert ? 'is-alert' : ''}`} data-island data-state={open ? 'open' : 'closed'} style={{ width, height }}
      onPointerEnter={() => bridge.setInteractive(true)} onPointerLeave={() => { if (!open) bridge.setInteractive(false) }}>
      <button className="pill" onClick={toggle} aria-label={open ? 'Collapse island' : 'Open island'} aria-expanded={open} tabIndex={open ? -1 : 0}>
        <span className="pill-song">{hasTrack ? <><span className={`eq ${media.playing ? 'on' : ''}`} aria-hidden="true"><i/><i/><i/><i/></span><span className="marquee"><span>{media.title}{media.artist ? ` · ${media.artist}` : ''}</span></span></> : <><Music2 size={15}/><span className="muted">Nothing playing</span></>}</span>
        {(timer.running || alert) && <span className="chip chip-timer"><Timer size={14}/>{alert ? 'Done' : formatTimer(timer.left)}</span>}
        <span className="chip"><Clock size={14}/>{clock}</span>
        {batteryChip}
      </button>
      <div className="hub" aria-hidden={!open} inert={!open ? '' : undefined}>
        <div className="status"><span className="chip"><Clock size={14}/>{clock}</span><span className="chip">{now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}</span>{batteryChip}
          <span className="status-end"><button className="icon" aria-label="Settings" aria-pressed={settings} onClick={() => setSettings(s => !s)}><Settings size={17}/></button><button className="icon" aria-label="Close" onClick={close}><X size={18}/></button></span></div>
        <nav className="tabs" aria-label="Widgets" style={{ '--i': TABS.findIndex(t => t.id === tab) }}>
          <span className="tab-thumb" aria-hidden="true"/>
          {TABS.map(({ id, label, icon: Icon }) => <button key={id} role="tab" aria-selected={tab === id && !settings} aria-label={label} title={label} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); setSettings(false) }}><Icon size={20}/></button>)}
        </nav>
        <div className="body" style={{ height: bodyHeight }}><div ref={bodyRef} className="body-inner" key={settings ? 'settings' : tab}>
          {settings ? <StartupSettings bridge={bridge} theme={theme} themes={THEMES} setTheme={setTheme}/> : <>
            <h2>{TABS.find(t => t.id === tab).label}</h2>
            {tab === 'music' && <NowPlaying media={media} position={position} bridge={bridge}/>}
            {tab === 'system' && <SystemWidget sample={sample} history={history} battery={battery}/>}
            {tab === 'timer' && <TimerWidget timer={timer}/>}
            {tab === 'notes' && <NotesWidget/>}
            {tab === 'calendar' && <CalendarWidget now={now}/>}
          </>}
        </div></div>
      </div>
    </div>
  </div>
}
