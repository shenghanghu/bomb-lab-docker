[CmdletBinding()]
param(
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$Url = "http://127.0.0.1:8080"

function Assert-DockerReady {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        throw "Docker was not found. Install and start Docker Desktop, then try again."
    }

    & docker info *> $null
    if ($LASTEXITCODE -ne 0) {
        throw "Docker is installed but the engine is not running. Start Docker Desktop, then try again."
    }

    & docker compose version *> $null
    if ($LASTEXITCODE -ne 0) {
        throw "Docker Compose v2 is required. Update Docker Desktop, then try again."
    }
}

function Wait-BombLabHealthy {
    param([int]$TimeoutSeconds = 120)

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        $containerId = (@(& docker compose ps -q app 2>$null) -join "").Trim()
        if ($LASTEXITCODE -eq 0 -and $containerId) {
            $health = (@(& docker inspect --format "{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}" $containerId 2>$null) -join "").Trim()
            if ($health -eq "healthy") {
                return
            }
            if ($health -eq "unhealthy" -or $health -eq "exited" -or $health -eq "dead") {
                break
            }
        }
        Start-Sleep -Seconds 2
    }

    Write-Host "`nRecent container logs:" -ForegroundColor Yellow
    & docker compose logs --tail 80 app
    throw "Bomb Lab did not become healthy within $TimeoutSeconds seconds."
}

Set-Location -LiteralPath $ProjectRoot
Assert-DockerReady

& (Join-Path $PSScriptRoot "prepare-bomb.ps1")
if ($LASTEXITCODE -ne 0) { throw "Bomb preparation failed." }

Write-Host "Building Bomb Lab..."
& docker compose build
if ($LASTEXITCODE -ne 0) { throw "Docker image build failed." }

Write-Host "Starting Bomb Lab..."
& docker compose up -d --remove-orphans
if ($LASTEXITCODE -ne 0) { throw "Docker Compose failed to start Bomb Lab." }

Write-Host "Waiting for the application health check..."
Wait-BombLabHealthy
Write-Host "Bomb Lab is ready at $Url" -ForegroundColor Green

if (-not $NoBrowser) {
    try {
        Start-Process $Url
    }
    catch {
        Write-Warning "The browser could not be opened automatically. Open $Url manually."
    }
}
