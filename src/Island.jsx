import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Music2, Timer, StickyNote, Activity, CalendarDays, Settings, X, Battery, BatteryCharging, Clock, Bell, Calculator, LayoutGrid, Wifi, Volume1, Volume2, VolumeX } from 'lucide-react'
import { getBridge } from './bridge.js'
import { useBattery, useMedia, useNotifications, useNow, useSystem, useTimer, useVolume } from './hooks.js'
import { springEasing } from './spring.js'
import { formatClock, formatTimer } from './format.js'
import { CalculatorWidget, CalendarWidget, LauncherWidget, NetworkWidget, NotesWidget, NotificationsWidget, NowPlaying, SystemWidget, TimerWidget } from './widgets.jsx'
import { StartupSettings } from './Settings.jsx'

const TABS = [
  { id: 'music', label: 'Now Playing', icon: Music2 },
  { id: 'notices', label: 'Notifications', icon: Bell },
  { id: 'system', label: 'System', icon: Activity },
  { id: 'timer', label: 'Timer', icon: Timer },
  { id: 'notes', label: 'Notes', icon: StickyNote },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'calc', label: 'Calculator', icon: Calculator },
  { id: 'launcher', label: 'Quick launch', icon: LayoutGrid },
  { id: 'network', label: 'Network', icon: Wifi }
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
  const volume = useVolume(bridge)
  const notifications = useNotifications(bridge)
  const peek = !open ? notifications.peek : null
  const timer = useTimer(() => { setAlert(true); setTimeout(() => setAlert(false), 8000) })
  const spring = useMemo(() => springEasing({ stiffness: 190, damping: 19 }), [])

  const hasTrack = !!media?.active
  const closedWidth = peek ? 500 : (hasTrack ? 430 : 300) + (timer.running || alert ? 84 : 0) + (volume ? 62 : 0)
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
  const VolIcon = !volume || volume.muted || volume.volume === 0 ? VolumeX : volume.volume < 50 ? Volume1 : Volume2
  const volumeChip = volume ? <button className="chip chip-volume" aria-label={volume.muted ? 'Unmute' : `Volume ${volume.volume}%, click to mute`} onClick={event => { event.stopPropagation(); bridge.volumeCommand('toggleMute') }}><VolIcon size={14}/>{volume.muted ? 'Muted' : `${volume.volume}%`}</button> : null
  function onWheel(event) { if (volume) bridge.volumeCommand(event.deltaY < 0 ? 'volumeUp' : 'volumeDown') }
  const batteryChip = battery ? <span className="chip">{battery.charging ? <BatteryCharging size={14}/> : <Battery size={14}/>}{battery.level}%</span> : null
  const clock = formatClock(now)

  return <div className="stage" data-theme={theme} onPointerDown={event => { if (open && event.target === event.currentTarget) close() }} style={{ '--spring': spring.easing, '--spring-ms': `${spring.duration}ms` }}>
    <div ref={islandRef} className={`island ${alert ? 'is-alert' : ''}`} data-island data-state={open ? 'open' : 'closed'} style={{ width, height }}
      onPointerEnter={() => bridge.setInteractive(true)} onPointerLeave={() => { if (!open) bridge.setInteractive(false) }}>
      <div className="pill" role="button" onClick={toggle} onWheel={onWheel} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle() } }} aria-label={open ? 'Collapse island' : 'Open island'} aria-expanded={open} tabIndex={open ? -1 : 0}>
        {peek ? <span className="pill-song pill-notice" key={peek.id}><Bell size={15}/><span className="marquee"><span><b>{peek.app}</b> · {peek.title}{peek.body ? ` — ${peek.body}` : ''}</span></span></span> : <span className="pill-song">{hasTrack ? <>{media.art ? <img className="pill-art" src={media.art} alt=""/> : null}<span className={`eq ${media.playing ? 'on' : ''}`} aria-hidden="true"><i/><i/><i/><i/></span><span className="marquee"><span>{media.title}{media.artist ? ` · ${media.artist}` : ''}</span></span></> : <><Music2 size={15}/><span className="muted">Nothing playing</span></>}</span>}
        {(timer.running || alert) && <span className="chip chip-timer"><Timer size={14}/>{alert ? 'Done' : formatTimer(timer.left)}</span>}
        <span className="chip"><Clock size={14}/>{clock}</span>
        {volumeChip}
        {batteryChip}
      </div>
      <div className="hub" aria-hidden={!open} inert={!open ? '' : undefined}>
        <div className="status"><span className="chip"><Clock size={14}/>{clock}</span><span className="chip">{now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}</span>{volumeChip}{batteryChip}
          <span className="status-end"><button className="icon" aria-label="Settings" aria-pressed={settings} onClick={() => setSettings(s => !s)}><Settings size={17}/></button><button className="icon" aria-label="Close" onClick={close}><X size={18}/></button></span></div>
        <nav className="tabs" aria-label="Widgets" style={{ '--i': TABS.findIndex(t => t.id === tab), '--n': TABS.length }}>
          <span className="tab-thumb" aria-hidden="true"/>
          {TABS.map(({ id, label, icon: Icon }) => <button key={id} role="tab" aria-selected={tab === id && !settings} aria-label={label} title={label} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); setSettings(false) }}><Icon size={19}/></button>)}
        </nav>
        <div className="body" style={{ height: bodyHeight }}><div ref={bodyRef} className="body-inner" key={settings ? 'settings' : tab}>
          {settings ? <StartupSettings bridge={bridge} theme={theme} themes={THEMES} setTheme={setTheme} notifyDenied={notifications.denied}/> : <>
            <h2>{TABS.find(t => t.id === tab).label}</h2>
            {tab === 'music' && <NowPlaying media={media} position={position} bridge={bridge}/>}
            {tab === 'notices' && <NotificationsWidget notifications={notifications} status={notifications.denied ? 'denied' : ''}/>}
            {tab === 'system' && <SystemWidget sample={sample} history={history} battery={battery}/>}
            {tab === 'timer' && <TimerWidget timer={timer}/>}
            {tab === 'notes' && <NotesWidget/>}
            {tab === 'calendar' && <CalendarWidget now={now}/>}
            {tab === 'calc' && <CalculatorWidget/>}
            {tab === 'launcher' && <LauncherWidget bridge={bridge}/>}
            {tab === 'network' && <NetworkWidget bridge={bridge}/>}
          </>}
        </div></div>
      </div>
    </div>
  </div>
}
