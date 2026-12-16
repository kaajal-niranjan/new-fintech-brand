# Start the New Fintech Brand frontend and open it in your browser.
# The API lives in the separate new-fintech_backend repo and should be running
# on http://localhost:4000 first.
# Usage:  powershell -ExecutionPolicy Bypass -File .\start.ps1
param([int]$Port = 5173)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

if (-not (Test-Path "node_modules")) {
  Write-Host ""
  Write-Host "  Installing dependencies..." -ForegroundColor Yellow
  npm install
}

$apiUp = $false
try {
  $health = Invoke-RestMethod "http://localhost:4000/api/health" -TimeoutSec 2
  $apiUp = $health.data.status -eq "ok"
} catch { }

Write-Host ""
Write-Host "  New Fintech Brand frontend" -ForegroundColor Green
Write-Host "  Folder: $root"
Write-Host "  Web:    http://localhost:$Port"
if ($apiUp) {
  Write-Host "  API:    http://localhost:4000 (connected)" -ForegroundColor Green
} else {
  Write-Host "  API:    not reachable at http://localhost:4000" -ForegroundColor Yellow
  Write-Host "          Start it first: cd ..\new-fintech_backend; npm run dev" -ForegroundColor Yellow
}
Write-Host "  Stop:   Ctrl+C"
Write-Host ""

Start-Process "http://localhost:$Port"
npm run dev -- --port $Port
