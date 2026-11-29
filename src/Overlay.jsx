import { useEffect, useState } from 'react'
import { createPreviewOverlayBridge } from './bridge.js'
import { formatBytes } from './format.js'

function FrameGraph({ frames }) {
  if (!frames?.length) return <svg className="graph" viewBox="0 0 120 28" aria-hidden="true"/>
  const max = Math.max(16.7, ...frames) * 1.1
  const points = frames.map((ms, i) => `${((i / Math.max(1, frames.length - 1)) * 120).toFixed(1)},${(28 - (ms / max) * 26).toFixed(1)}`).join(' ')
  return <svg className="graph" viewBox="0 0 120 28" preserveAspectRatio="none" aria-hidden="true"><polyline points={points} fill="none"/></svg>
}
const dash = v => (typeof v === 'number' ? v : '—')
export default function Overlay({ bridge = window.overlayBridge || createPreviewOverlayBridge() }) {
  const [data, setData] = useState(null)
  useEffect(() => bridge.onData(setData), [bridge])
  if (!data) return null
  const { sys, fps, layout, fpsAvailable } = data
  const fpsText = fps ? fps.fps : '—'
  return <div className={`overlay overlay-${layout}`} data-overlay>
    <div className="ov-fps"><b>{fpsText}</b><small>FPS</small>{layout !== 'minimal' && <FrameGraph frames={fps?.frames}/>}{layout !== 'minimal' && fps && <span className="ov-sub">1% low {fps.low1} · {fps.frameMs} ms</span>}</div>
    {!fpsAvailable && layout !== 'minimal' && <p className="ov-hint">FPS needs PresentMon (free). See docs.</p>}
    {layout !== 'minimal' && sys && <div className="ov-grid">
      <span>GPU</span><b>{dash(sys.gpu?.util)}%</b><em>{dash(sys.gpu?.temp)} °C</em>
      <span>CPU</span><b>{dash(sys.cpu)}%</b><em>{dash(sys.cpuTemp)} °C</em>
      {layout === 'details' && <><span>RAM</span><b>{Math.round((sys.memUsed / sys.memTotal) * 100)}%</b><em>{formatBytes(sys.memUsed)}</em><span>VRAM</span><b>{sys.gpu ? Math.round((sys.gpu.memUsedMb / sys.gpu.memTotalMb) * 100) : '—'}%</b><em>{sys.gpu ? `${(sys.gpu.memUsedMb / 1024).toFixed(1)} GB` : '—'}</em></>}
    </div>}
    {layout === 'details' && fps?.app && <p className="ov-hint">{fps.app}</p>}
  </div>
}
