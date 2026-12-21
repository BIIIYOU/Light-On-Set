# Démarre les deux services permanents de l'appli, DÉTACHÉS du harnais
# (Start-Process : processus indépendants — les tâches de fond du harnais
# ont été tuées à leur limite : le couple du matin à 2 h, le couple
# relancé quelques minutes après ; cause non élucidée).
#
#   - tools/serve.js    → serveur HTTP local + LAN (port 8123)
#   - cloudflared quick → tunnel HTTPS public vers 127.0.0.1:8123
#
# Logs : tools/.serve.log (+ .serve-err.log) ;
#        tools/.cloudflared/tunnel.log (+ tunnel-err.log — c'est dans
#        tunnel-err.log, côté stderr, que cloudflared écrit l'URL du
#        tunnel : ligne « Your quick Tunnel has been created at »).
#
# Usage : powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-services.ps1
# Les PIDs sont affichés. Pour arrêter : taskkill /PID <pid> /F, ou
# taskkill /IM cloudflared.exe /F + le PID de serve.js.
# (Un doublon est tué au préalable : port 8123 et cloudflared.)

$root = "C:/Users/cecil/Desktop/04_QWEN/05_TEST APPLI 1"

Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force
$lst = Get-NetTCPConnection -LocalPort 8123 -State Listen -ErrorAction SilentlyContinue
if ($lst) { Stop-Process -Id $lst.OwningProcess -Force -ErrorAction SilentlyContinue }

$serve = Start-Process node -ArgumentList "tools/serve.js" -WorkingDirectory $root `
  -WindowStyle Hidden -PassThru `
  -RedirectStandardOutput "$root/tools/.serve.log" `
  -RedirectStandardError "$root/tools/.serve-err.log"

$tunnel = Start-Process "$root/tools/.cloudflared/cloudflared.exe" `
  -ArgumentList "tunnel", "--url", "http://127.0.0.1:8123", "--no-autoupdate" `
  -WorkingDirectory $root -WindowStyle Hidden -PassThru `
  -RedirectStandardOutput "$root/tools/.cloudflared/tunnel.log" `
  -RedirectStandardError "$root/tools/.cloudflared/tunnel-err.log"

Write-Output ("SERVE_PID=" + $serve.Id)
Write-Output ("TUNNEL_PID=" + $tunnel.Id)