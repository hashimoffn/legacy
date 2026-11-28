$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$projectDir = Split-Path -Parent $PSScriptRoot
$scratchDir = Split-Path -Parent $projectDir
$toolsDir = Join-Path $scratchDir ".tools"
$nodeDir = Join-Path $toolsDir "node"
$nodeExe = Join-Path $nodeDir "node.exe"

$existingNode = Get-Command node -ErrorAction SilentlyContinue
if ($existingNode) {
    Write-Host "Using system Node.js: $($existingNode.Source)"
} elseif (Test-Path $nodeExe) {
    Write-Host "Using portable Node.js: $nodeExe"
    $env:PATH = "$nodeDir;$env:PATH"
} else {
    Write-Host "Node.js tapilmadi. Portativ Node.js v22.14.0 endirilir..."
    New-Item -ItemType Directory -Force -Path $toolsDir | Out-Null
    $zipPath = Join-Path $toolsDir "node-win-x64.zip"
    $url = "https://nodejs.org/dist/v22.14.0/node-v22.14.0-win-x64.zip"
    Invoke-WebRequest -Uri $url -OutFile $zipPath -UseBasicParsing
    Write-Host "Arxiv acilir..."
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $extractTemp = Join-Path $toolsDir "node_extract"
    if (Test-Path $extractTemp) { Remove-Item -Recurse -Force $extractTemp }
    [System.IO.Compression.ZipFile]::ExtractToDirectory($zipPath, $extractTemp)
    $innerFolder = Join-Path $extractTemp "node-v22.14.0-win-x64"
    if (Test-Path $nodeDir) { Remove-Item -Recurse -Force $nodeDir }
    Move-Item -Path $innerFolder -Destination $nodeDir
    Remove-Item -Recurse -Force $extractTemp
    Remove-Item -Force $zipPath
    $env:PATH = "$nodeDir;$env:PATH"
    Write-Host "Node.js hazirdir: $(& $nodeExe -v)"
}

Set-Location -LiteralPath $projectDir
Write-Host "Paketler qurasdirilir (npm install)..."
& npm.cmd install --no-audit --no-fund
Write-Host "Tamamlandi!"
