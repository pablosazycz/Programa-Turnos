Write-Host "Verificando servicio Docker..." -ForegroundColor Cyan

$dockerRunning = (Get-Service docker -ErrorAction SilentlyContinue).Status -eq 'Running' -or (docker info 2>&1 | Select-String "Server Version" -Quiet)

if (-not $dockerRunning) {
    Write-Host "Docker no está corriendo. Por favor, iniciá Docker Desktop e intentá de nuevo." -ForegroundColor Red
    exit 1
}

Write-Host "Desplegando Sistema de Turnos a la velocidad de la luz..." -ForegroundColor Green
docker-compose up --build -d

Write-Host "=========================================" -ForegroundColor Yellow
Write-Host "¡Sistema Turnos desplegado con éxito!" -ForegroundColor Yellow
Write-Host "Frontend: http://localhost" -ForegroundColor Yellow
Write-Host "API Health: http://localhost:8080/api/health" -ForegroundColor Yellow
Write-Host "(Nota: Las tablas se instancian si no existen gracias al DatabaseBootstrap embebido)" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Yellow
