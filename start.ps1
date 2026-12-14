# Start the New Fintech Brand full-stack demo and open it in your browser.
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
Write-Host "  Web:    http://localhost:$Port"
Write-Host "  API:    http://localhost:4000"
Write-Host "  Stop:   Ctrl+C"
Write-Host ""

Start-Process "http://localhost:$Port"
npm run dev -- --port $Port
