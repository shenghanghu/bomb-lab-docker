[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$Url = "http://127.0.0.1:8080"

function Assert-DockerReady {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        throw "Docker was not found. Install and start Docker Desktop, then try again."
    }
    & docker info *> $null
    if ($LASTEXITCODE -ne 0) { throw "Start Docker Desktop, then try again." }
    & docker compose version *> $null
    if ($LASTEXITCODE -ne 0) { throw "Docker Compose v2 is required." }
}

function Wait-BombLabHealthy {
    param([int]$TimeoutSeconds = 120)

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        $containerId = (@(& docker compose ps -q app 2>$null) -join "").Trim()
        if ($LASTEXITCODE -eq 0 -and $containerId) {
            $health = (@(& docker inspect --format "{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}" $containerId 2>$null) -join "").Trim()
            if ($health -eq "healthy") { return }
            if ($health -in @("unhealthy", "exited", "dead")) { break }
        }
        Start-Sleep -Seconds 2
    }

    & docker compose logs --tail 80 app
    throw "Reset Bomb Lab did not become healthy within $TimeoutSeconds seconds."
}

Set-Location -LiteralPath $ProjectRoot
Assert-DockerReady

Write-Host "Removing the current Bomb Lab container and local image..."
& docker compose down --rmi local --volumes --remove-orphans
if ($LASTEXITCODE -ne 0) { throw "Could not remove the current Bomb Lab environment." }

& (Join-Path $PSScriptRoot "prepare-bomb.ps1")
if ($LASTEXITCODE -ne 0) { throw "Bomb preparation failed." }

Write-Host "Rebuilding Bomb Lab without the Docker build cache..."
& docker compose build --no-cache
if ($LASTEXITCODE -ne 0) { throw "Clean Docker image build failed." }

& docker compose up -d --remove-orphans
if ($LASTEXITCODE -ne 0) { throw "Docker Compose failed to start the reset application." }

Wait-BombLabHealthy
Write-Host "Bomb Lab was reset and is ready at $Url" -ForegroundColor Green
