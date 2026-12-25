# Starts all three Twiggy Genie local services in separate PowerShell windows.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\commerce-api'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\mcp-server'; node dist/index.js"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm run dev"

Write-Host "Started Commerce API (:8000), MCP Server (:3001), and Frontend (:3000)." -ForegroundColor Green
Write-Host "Health checks:" -ForegroundColor Cyan
Write-Host "  http://localhost:8000/health/ready"
Write-Host "  http://localhost:3001/health/ready"
Write-Host "  http://localhost:3000/api/health"
