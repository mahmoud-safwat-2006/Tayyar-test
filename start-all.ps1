$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Starting Tayyar Full-Stack Platform..." -ForegroundColor Cyan

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\tayyar-backend'; npm run dev"
Start-Sleep -Seconds 2
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\tayyar-web'; npx next dev --webpack -p 3000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\tayyar-admin'; npx next dev -p 3001"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\tayyar-singlevendor-admin'; npx next dev -p 3002"

Write-Host "`nLaunched 4 services:" -ForegroundColor Green
Write-Host "  Backend (GraphQL + WS)   : http://localhost:8001/graphql"
Write-Host "  Storefront Web           : http://localhost:3000"
Write-Host "  Multi-Vendor Admin       : http://localhost:3001"
Write-Host "  Single-Vendor Admin      : http://localhost:3002"
Write-Host "`nMobile Apps (run separately when needed):" -ForegroundColor Yellow
Write-Host "  cd tayyar-app && npm start"
Write-Host "  cd tayyar-rider && npm start"
Write-Host "  cd tayyar-store && npm start"