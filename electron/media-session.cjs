// Reads the current track from Windows (System Media Transport Controls) and sends play/pause/next/previous to it.
// A single long-lived PowerShell process polls once a second and prints one JSON line per change.
const { spawn } = require('node:child_process')
const SCRIPT = String.raw`$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]
$null=[Windows.Storage.Streams.DataReader,Windows.Storage.Streams,ContentType=WindowsRuntime]
$asTask=([System.WindowsRuntimeSystemExtensions].GetMethods()|Where-Object{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation` + '`1' + String.raw`'})[0]
function Await($op,$type){$t=$asTask.MakeGenericMethod($type).Invoke($null,@($op));$t.Wait(-1)|Out-Null;$t.Result}
$mgr=Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$reader=$null
$last=''
$artKey=''
$art=''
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
      $key=$s.SourceAppUserModelId+'|'+$p.Title+'|'+$p.Artist
      $artOut=''
      if($key -ne $artKey){
        $artKey=$key; $art=''
        try{
          if($p.Thumbnail -ne $null){
            $st=Await ($p.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
            if($st.Size -gt 0 -and $st.Size -lt 600000){
              $dr=[Windows.Storage.Streams.DataReader]::new($st)
              $null=Await ($dr.LoadAsync([uint32]$st.Size)) ([uint32])
              $bytes=New-Object byte[] ([int]$st.Size); $dr.ReadBytes($bytes)
              $art=[Convert]::ToBase64String($bytes)
            }
          }
        }catch{}
        $artOut=$art
      }
      $line=(@{active=$true;art=$artOut;title=$p.Title;artist=$p.Artist;album=$p.AlbumTitle;playing=($pb.PlaybackStatus.ToString() -eq 'Playing');position=[math]::Round($tl.Position.TotalSeconds,1);length=[math]::Round($tl.EndTime.TotalSeconds,1);app=$s.SourceAppUserModelId}|ConvertTo-Json -Compress)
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
    const art = typeof data.art === 'string' && data.art.length > 0 && data.art.length < 800000 && /^[A-Za-z0-9+/=]+$/.test(data.art) ? `data:${data.art.startsWith('iVBOR') ? 'image/png' : 'image/jpeg'};base64,${data.art}` : ''
    return { active: true, art, title: text(data.title), artist: text(data.artist), album: text(data.album), playing: data.playing === true, position: num(data.position), length: num(data.length), app: text(data.app), at: Date.now() }
  } catch { return null }
}
const { createPsHelper } = require('./ps-helper.cjs')
function createMediaSession({ platform = process.platform, spawnProcess = spawn } = {}) {
  return createPsHelper({ script: SCRIPT, parseLine: parseMediaLine, commands: ['playPause', 'next', 'previous'], platform, spawnProcess })
}
module.exports = { createMediaSession, parseMediaLine, SCRIPT }
