import { useEffect, useRef, useState, useCallback } from 'react'
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const id = setInterval(() => setNow(new Date()), intervalMs); return () => clearInterval(id) }, [intervalMs])
  return now
}
export function useMedia(bridge) {
  const [media, setMedia] = useState(null)
  // Artwork arrives once per track; later updates for the same track keep it.
  useEffect(() => bridge.onMedia(next => setMedia(prev => {
    if (!next?.active) return next
    const same = prev?.active && prev.title === next.title && prev.artist === next.artist
    return { ...next, art: next.art || (same ? prev.art : '') }
  })), [bridge])
  // Windows reports the position now and then; in between we advance it locally so the bar moves smoothly.
  const now = useNow(500)
  const position = media?.active ? Math.min(media.length || Infinity, media.position + (media.playing ? Math.max(0, (now.getTime() - media.at) / 1000) : 0)) : 0
  return { media, position }
}
export function useSystem(bridge) {
  const [sample, setSample] = useState(null)
  const [history, setHistory] = useState({ cpu: [], gpu: [] })
  useEffect(() => bridge.onSystem(next => {
    setSample(next)
    setHistory(h => ({ cpu: [...h.cpu, next.cpu].slice(-30), gpu: [...h.gpu, next.gpu?.util ?? null].slice(-30) }))
  }), [bridge])
  return { sample, history }
}
export function useBattery() {
  const [battery, setBattery] = useState(null)
  useEffect(() => {
    if (!navigator.getBattery) return undefined
    let dead = false, battery
    const update = () => !dead && setBattery({ level: Math.round(battery.level * 100), charging: battery.charging })
    navigator.getBattery().then(b => { battery = b; update(); b.addEventListener('levelchange', update); b.addEventListener('chargingchange', update) }).catch(() => {})
    return () => { dead = true; if (battery) { battery.removeEventListener('levelchange', update); battery.removeEventListener('chargingchange', update) } }
  }, [])
  return battery
}
export function useTimer(onDone) {
  const [state, setState] = useState({ total: 300, endsAt: null, left: 300 })
  const done = useRef(onDone); done.current = onDone
  useEffect(() => {
    if (!state.endsAt) return undefined
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((state.endsAt - Date.now()) / 1000))
      if (left === 0) { setState(s => ({ ...s, endsAt: null, left: 0 })); done.current?.() } else setState(s => (s.left === left ? s : { ...s, left }))
    }, 250)
    return () => clearInterval(id)
  }, [state.endsAt])
  const running = !!state.endsAt
  return {
    total: state.total, left: state.left, running,
    start: useCallback(() => setState(s => { const left = s.left > 0 ? s.left : s.total; return { ...s, left, endsAt: Date.now() + left * 1000 } }), []),
    pause: useCallback(() => setState(s => (s.endsAt ? { ...s, endsAt: null, left: Math.max(0, Math.ceil((s.endsAt - Date.now()) / 1000)) } : s)), []),
    reset: useCallback(() => setState(s => ({ ...s, endsAt: null, left: s.total })), []),
    setTotal: useCallback(seconds => setState({ total: seconds, endsAt: null, left: seconds }), [])
  }
}

export function useVolume(bridge) {
  const [volume, setVolume] = useState(null)
  useEffect(() => (bridge.onVolume ? bridge.onVolume(setVolume) : undefined), [bridge])
  return volume
}
// Keeps the recent notifications and a short-lived "peek" for the one that just arrived.
export function useNotifications(bridge) {
  const [items, setItems] = useState([])
  const [peek, setPeek] = useState(null)
  const [denied, setDenied] = useState(false)
  const timer = useRef(0)
  useEffect(() => (bridge.onNotification ? bridge.onNotification(item => {
    if (item?.denied) { setDenied(true); return }
    if (!item) return
    setItems(list => [item, ...list.filter(n => n.id !== item.id)].slice(0, 20))
    setPeek(item); clearTimeout(timer.current); timer.current = setTimeout(() => setPeek(null), 5500)
  }) : undefined), [bridge])
  useEffect(() => () => clearTimeout(timer.current), [])
  return { items, peek, denied, clear: () => { setItems([]); setPeek(null) }, dismiss: id => setItems(list => list.filter(n => n.id !== id)) }
}
