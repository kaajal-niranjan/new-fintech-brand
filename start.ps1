# Start the New Fintech Brand React demo and open it in your browser.
# Usage:  powershell -ExecutionPolicy Bypass -File .\start.ps1
param([int]$Port = 5173)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

if (-not (Test-Path "node_modules")) {
  Write-Host ""
  Write-Host "  Installing dependencies..." -ForegroundColor Yellow
  npm install
}

Write-Host ""
Write-Host "  New Fintech Brand demo" -ForegroundColor Green
Write-Host "  Folder: $root"
Write-Host "  URL:    http://localhost:$Port"
Write-Host "  Stop:   Ctrl+C"
Write-Host ""

Start-Process "http://localhost:$Port"
npm run dev -- --port $Port
