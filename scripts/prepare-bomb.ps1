[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$LabDirectory = Join-Path $ProjectRoot "lab"
$TargetArchive = Join-Path $LabDirectory "bomb.tar"
$OfficialUrl = "http://csapp.cs.cmu.edu/3e/bomb.tar"
$OfficialSha256 = "4b005c5d13d53b77fcbb435b87c1e5ef88027144594bb39e1e494f1f93d39ed9"

function Assert-BombArchive {
    param([Parameter(Mandatory = $true)][string]$Path)

    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "Bomb archive does not exist: $Path"
    }

    $entries = @(& tar -tf $Path 2>&1)
    if ($LASTEXITCODE -ne 0) {
        throw "Bomb archive is not a readable tar file: $Path`n$($entries -join [Environment]::NewLine)"
    }

    $hasBomb = $entries | Where-Object { ($_.ToString() -replace '^\./', '') -eq "bomb/bomb" }
    if (-not $hasBomb) {
        throw "Bomb archive does not contain bomb/bomb: $Path"
    }
}

New-Item -ItemType Directory -Path $LabDirectory -Force | Out-Null

if ($env:BOMB_ARCHIVE) {
    $sourceArchive = [System.IO.Path]::GetFullPath($env:BOMB_ARCHIVE)
    Assert-BombArchive -Path $sourceArchive

    if ($sourceArchive -ne [System.IO.Path]::GetFullPath($TargetArchive)) {
        Copy-Item -LiteralPath $sourceArchive -Destination $TargetArchive -Force
    }

    Assert-BombArchive -Path $TargetArchive
    Write-Host "Bomb archive prepared from BOMB_ARCHIVE: $TargetArchive"
    return
}

if (Test-Path -LiteralPath $TargetArchive -PathType Leaf) {
    Assert-BombArchive -Path $TargetArchive
    Write-Host "Using existing Bomb archive: $TargetArchive"
    return
}

$temporaryArchive = "$TargetArchive.download-$PID"
try {
    for ($attempt = 1; $attempt -le 3; $attempt++) {
        try {
            Write-Host "Downloading the official Bomb Lab archive (attempt $attempt/3)..."
            Invoke-WebRequest -Uri $OfficialUrl -OutFile $temporaryArchive -UseBasicParsing
            Assert-BombArchive -Path $temporaryArchive
            $actualSha256 = (Get-FileHash -LiteralPath $temporaryArchive -Algorithm SHA256).Hash.ToLowerInvariant()
            if ($actualSha256 -ne $OfficialSha256) {
                throw "Official Bomb archive checksum mismatch. Expected $OfficialSha256, got $actualSha256."
            }
            break
        }
        catch {
            Remove-Item -LiteralPath $temporaryArchive -Force -ErrorAction SilentlyContinue
            if ($attempt -eq 3) { throw }
            Start-Sleep -Seconds 3
        }
    }
    Move-Item -LiteralPath $temporaryArchive -Destination $TargetArchive -Force
    Write-Host "Bomb archive downloaded to: $TargetArchive"
}
finally {
    if (Test-Path -LiteralPath $temporaryArchive) {
        Remove-Item -LiteralPath $temporaryArchive -Force
    }
}
