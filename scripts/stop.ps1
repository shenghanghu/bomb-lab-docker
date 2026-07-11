[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw "Docker was not found. Nothing was stopped."
}

Set-Location -LiteralPath $ProjectRoot
& docker compose version *> $null
if ($LASTEXITCODE -ne 0) {
    throw "Docker Compose v2 is required."
}

Write-Host "Stopping Bomb Lab..."
& docker compose down --remove-orphans
if ($LASTEXITCODE -ne 0) {
    throw "Docker Compose failed to stop Bomb Lab. Make sure Docker Desktop is running."
}

Write-Host "Bomb Lab is stopped." -ForegroundColor Green
