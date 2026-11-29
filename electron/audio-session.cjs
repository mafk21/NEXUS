// System master volume through the Windows Core Audio API (IAudioEndpointVolume), via a PowerShell helper.
const { createPsHelper } = require('./ps-helper.cjs')
const SCRIPT = String.raw`$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.Encoding]::UTF8
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int f(); int g(); int h(); int i();
  int SetMasterVolumeLevelScalar(float level, ref Guid ctx);
  int j();
  int GetMasterVolumeLevelScalar(out float level);
  int k(); int l(); int m(); int n();
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, ref Guid ctx);
  int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { int Activate(ref Guid iid, int clsCtx, IntPtr pars, [MarshalAs(UnmanagedType.IUnknown)] out object iface); }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { int f(); int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice device); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumerator {}
public static class NexusAudio {
  static IAudioEndpointVolume Endpoint() {
    var e = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
    IMMDevice d; e.GetDefaultAudioEndpoint(0, 1, out d);
    var iid = typeof(IAudioEndpointVolume).GUID; object o; d.Activate(ref iid, 23, IntPtr.Zero, out o);
    return (IAudioEndpointVolume)o;
  }
  public static float Get() { float v; Endpoint().GetMasterVolumeLevelScalar(out v); return v; }
  public static bool Muted() { bool m; Endpoint().GetMute(out m); return m; }
  public static void Set(float v) { var g = Guid.Empty; Endpoint().SetMasterVolumeLevelScalar(Math.Max(0f, Math.Min(1f, v)), ref g); }
  public static void SetMute(bool m) { var g = Guid.Empty; Endpoint().SetMute(m, ref g); }
}
'@
$reader=$null
$last=''
while($true){
  try{
    if($reader -eq $null){$reader=[Console]::In.ReadLineAsync()}
    while($reader.IsCompleted){
      $c=$reader.Result; $reader=[Console]::In.ReadLineAsync()
      if($c -eq 'volumeUp'){[NexusAudio]::Set([NexusAudio]::Get()+0.04); [NexusAudio]::SetMute($false)}
      elseif($c -eq 'volumeDown'){[NexusAudio]::Set([NexusAudio]::Get()-0.04)}
      elseif($c -eq 'toggleMute'){[NexusAudio]::SetMute(-not [NexusAudio]::Muted())}
    }
    $line=(@{volume=[math]::Round([NexusAudio]::Get()*100);muted=[NexusAudio]::Muted()}|ConvertTo-Json -Compress)
    if($line -ne $last){[Console]::Out.WriteLine($line);[Console]::Out.Flush();$last=$line}
  }catch{}
  Start-Sleep -Milliseconds 400
}`
function parseAudioLine(line) {
  try {
    const d = JSON.parse(line)
    if (!d || !Number.isFinite(d.volume)) return null
    return { volume: Math.max(0, Math.min(100, Math.round(d.volume))), muted: d.muted === true }
  } catch { return null }
}
const COMMANDS = ['volumeUp', 'volumeDown', 'toggleMute']
function createAudioSession(options = {}) { return createPsHelper({ script: SCRIPT, parseLine: parseAudioLine, commands: COMMANDS, ...options }) }
module.exports = { createAudioSession, parseAudioLine, SCRIPT, COMMANDS }
