$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$runtime = Join-Path $PSScriptRoot 'runtime'
$node = Join-Path $runtime 'node.exe'
if (!(Test-Path $node)) {
  $installed = Get-Command node -ErrorAction SilentlyContinue
  if ($installed) {
    $version = & $installed.Source -p 'process.versions.node'
    $parts = $version.Split('.')
    if (([int]$parts[0] -ge 24) -or ([int]$parts[0] -eq 22 -and [int]$parts[1] -ge 13)) {
      $node = $installed.Source
    }
  }
}
if (!(Test-Path $node)) {
  Write-Host 'Preparing Node.js from the official nodejs.org source (first start only)...'
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $architecture = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') { 'arm64' } else { 'x64' }
  $fileType = "win-$architecture-zip"
  $versions = Invoke-RestMethod -Uri 'https://nodejs.org/dist/index.json'
  $release = $versions | Where-Object { $_.version -like 'v24.*' -and $_.files -contains $fileType } | Select-Object -First 1
  if (!$release) { throw 'Could not find the Node.js 24 Windows package.' }
  $archiveName = "node-$($release.version)-win-$architecture.zip"
  $base = "https://nodejs.org/dist/$($release.version)"
  $download = Join-Path $PSScriptRoot $archiveName
  $staging = Join-Path $PSScriptRoot '.runtime-download'
  try {
    Invoke-WebRequest -UseBasicParsing -Uri "$base/$archiveName" -OutFile $download
    $checksums = (Invoke-WebRequest -UseBasicParsing -Uri "$base/SHASUMS256.txt").Content
    $matchingLine = $checksums -split "`n" | Where-Object { $_.Trim().EndsWith("  $archiveName") } | Select-Object -First 1
    if (!$matchingLine) { throw 'Official download checksum was not found.' }
    $expected = ($matchingLine.Trim() -split '\s+')[0]
    $actual = (Get-FileHash -Path $download -Algorithm SHA256).Hash
    if ($expected.ToLowerInvariant() -ne $actual.ToLowerInvariant()) { throw 'Node.js download verification failed. Please try again.' }
    Expand-Archive -Path $download -DestinationPath $staging -Force
    $source = Join-Path $staging "node-$($release.version)-win-$architecture"
    New-Item -ItemType Directory -Path $runtime -Force | Out-Null
    Copy-Item -Path (Join-Path $source '*') -Destination $runtime -Recurse -Force
  } finally {
    if (Test-Path $download) { Remove-Item $download -Force }
    if (Test-Path $staging) { Remove-Item $staging -Recurse -Force }
  }
  $node = Join-Path $runtime 'node.exe'
}
Write-Host 'Starting Lammah. Keep this window open while using the app.'
& $node (Join-Path $PSScriptRoot 'start-local.mjs')
exit $LASTEXITCODE
