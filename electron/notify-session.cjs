// Reads Windows toast notifications through UserNotificationListener. Windows asks the user for permission and may refuse
// apps without a package identity; in that case the helper reports "denied" and the island says so instead of failing silently.
const { createPsHelper } = require('./ps-helper.cjs')
const SCRIPT = String.raw`$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.UI.Notifications.Management.UserNotificationListener,Windows.UI.Notifications.Management,ContentType=WindowsRuntime]
$null=[Windows.UI.Notifications.UserNotification,Windows.UI.Notifications,ContentType=WindowsRuntime]
$asTask=([System.WindowsRuntimeSystemExtensions].GetMethods()|Where-Object{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation` + '`1' + String.raw`'})[0]
function Await($op,$type){$t=$asTask.MakeGenericMethod($type).Invoke($null,@($op));$t.Wait(-1)|Out-Null;$t.Result}
$listener=[Windows.UI.Notifications.Management.UserNotificationListener]::Current
$access=Await ($listener.RequestAccessAsync()) ([Windows.UI.Notifications.Management.UserNotificationListenerAccessStatus])
if($access.ToString() -ne 'Allowed'){[Console]::Out.WriteLine((@{denied=$true;status=$access.ToString()}|ConvertTo-Json -Compress));[Console]::Out.Flush();exit 0}
$seen=@{}
$first=$true
while($true){
  try{
    $list=Await ($listener.GetNotificationsAsync([Windows.UI.Notifications.NotificationKinds]::Toast)) ([System.Collections.Generic.IReadOnlyList[Windows.UI.Notifications.UserNotification]])
    foreach($n in $list){
      if($seen.ContainsKey($n.Id)){continue}
      $seen[$n.Id]=1
      if($first){continue}
      $texts=@(); try{$texts=@($n.Notification.Visual.Bindings[0].GetTextElements()|ForEach-Object{$_.Text})}catch{}
      $title=''; $body=''
      if($texts.Count -gt 0){$title=$texts[0]}
      if($texts.Count -gt 1){$body=($texts[1..($texts.Count-1)] -join ' ')}
      [Console]::Out.WriteLine((@{id=[string]$n.Id;app=$n.AppInfo.DisplayInfo.DisplayName;title=$title;body=$body}|ConvertTo-Json -Compress));[Console]::Out.Flush()
    }
    $first=$false
  }catch{}
  Start-Sleep -Milliseconds 1500
}`
function parseNotifyLine(line) {
  try {
    const d = JSON.parse(line)
    if (!d || typeof d !== 'object') return null
    if (d.denied) return { denied: true }
    const text = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, n) : '')
    if (!d.id) return null
    return { id: text(d.id, 80), app: text(d.app, 80) || 'Notification', title: text(d.title, 160), body: text(d.body, 300), at: Date.now() }
  } catch { return null }
}
function createNotifySession(options = {}) { return createPsHelper({ script: SCRIPT, parseLine: parseNotifyLine, commands: [], ...options }) }
module.exports = { createNotifySession, parseNotifyLine, SCRIPT }
