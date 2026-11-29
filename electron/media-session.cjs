// Reads the current track from Windows (System Media Transport Controls) and sends play/pause/next/previous to it.
// A single long-lived PowerShell process polls once a second and prints one JSON line per change.
const { spawn } = require('node:child_process')
const SCRIPT = String.raw`$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]
$asTask=([System.WindowsRuntimeSystemExtensions].GetMethods()|Where-Object{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation` + '`1' + String.raw`'})[0]
function Await($op,$type){$t=$asTask.MakeGenericMethod($type).Invoke($null,@($op));$t.Wait(-1)|Out-Null;$t.Result}
$mgr=Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$reader=$null
$last=''
while($true){
  try{
    $s=$mgr.GetCurrentSession()
    if($reader -eq $null){$reader=[Console]::In.ReadLineAsync()}
    while($reader.IsCompleted){
      $c=$reader.Result; $reader=[Console]::In.ReadLineAsync()
      if($s -ne $null){
        if($c -eq 'playPause'){$null=$s.TryTogglePlayPauseAsync()}
        elseif($c -eq 'next'){$null=$s.TrySkipNextAsync()}
        elseif($c -eq 'previous'){$null=$s.TrySkipPreviousAsync()}
      }
    }
    if($s -eq $null){$line='{"active":false}'}
    else{
      $p=Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
      $pb=$s.GetPlaybackInfo(); $tl=$s.GetTimelineProperties()
      $line=(@{active=$true;title=$p.Title;artist=$p.Artist;album=$p.AlbumTitle;playing=($pb.PlaybackStatus.ToString() -eq 'Playing');position=[math]::Round($tl.Position.TotalSeconds,1);length=[math]::Round($tl.EndTime.TotalSeconds,1);app=$s.SourceAppUserModelId}|ConvertTo-Json -Compress)
    }
    if($line -ne $last){[Console]::Out.WriteLine($line);[Console]::Out.Flush();$last=$line}
  }catch{}
  Start-Sleep -Milliseconds 1000
}`
function parseMediaLine(line) {
  try {
    const data = JSON.parse(line)
    if (!data || typeof data !== 'object') return null
    if (!data.active) return { active: false }
    const text = value => (typeof value === 'string' ? value.slice(0, 200) : '')
    const num = value => (Number.isFinite(value) && value >= 0 ? value : 0)
    return { active: true, title: text(data.title), artist: text(data.artist), album: text(data.album), playing: data.playing === true, position: num(data.position), length: num(data.length), app: text(data.app), at: Date.now() }
  } catch { return null }
}
function createMediaSession({ platform = process.platform, spawnProcess = spawn } = {}) {
  let child = null, buffer = '', listener = null
  function start(onMedia) {
    listener = onMedia
    if (platform !== 'win32' || child) return false
    const encoded = Buffer.from(SCRIPT, 'utf16le').toString('base64')
    child = spawnProcess('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', chunk => {
      buffer += chunk
      const lines = buffer.split(/\r?\n/); buffer = lines.pop()
      for (const line of lines) { const parsed = parseMediaLine(line.trim()); if (parsed && listener) listener(parsed) }
    })
    child.on('error', () => { child = null })
    child.on('exit', () => { child = null })
    return true
  }
  return {
    start,
    command(name) { if (child && child.stdin && !child.stdin.destroyed && ['playPause', 'next', 'previous'].includes(name)) { child.stdin.write(`${name}\n`); return true } return false },
    stop() { if (child) { try { child.kill() } catch {} child = null } }
  }
}
module.exports = { createMediaSession, parseMediaLine, SCRIPT }
