# Start a local web server for the New Fintech Brand demo and open it in your browser.
# Usage:  powershell -ExecutionPolicy Bypass -File .\start.ps1
param([int]$Port = 5500)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Host ""
Write-Host "  New Fintech Brand demo" -ForegroundColor Green
Write-Host "  Serving: $root"
Write-Host "  URL:     http://localhost:$Port"
Write-Host "  Stop:    Ctrl+C"
Write-Host ""

Start-Process "http://localhost:$Port"
python serve.py $Port
