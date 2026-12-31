param(
  [Parameter(Mandatory = $true)][string]$Archive,
  [Parameter(Mandatory = $true)][string]$Digest,
  [Parameter(Mandatory = $true)][string]$Destination
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem

$archivePath = (Resolve-Path -LiteralPath $Archive).Path
$actualDigest = 'sha256:' + (Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash.ToLowerInvariant()
if ($Digest -cne $actualDigest) {
  throw 'CI artifact ZIP SHA-256 mismatch.'
}
if (Test-Path -LiteralPath $Destination) {
  throw 'The extraction destination must not already exist.'
}

$zip = [IO.Compression.ZipFile]::OpenRead($archivePath)
try {
  $files = @{}
  foreach ($entry in $zip.Entries) {
    $name = $entry.FullName
    if ($name -cnotmatch '^(index\.html|_headers|favicon\.ico|(main|chunk)-[A-Za-z0-9_-]+\.js|styles-[A-Za-z0-9_-]+\.css)\z') {
      throw 'Unexpected file or unsafe path in the CI artifact.'
    }
    $unixType = ($entry.ExternalAttributes -shr 16) -band 0xF000
    if ($files.ContainsKey($name) -or $entry.Length -le 0 -or
      $entry.Length -gt 25MB -or $unixType -notin 0, 0x8000) {
      throw "Duplicate, empty, oversized, or non-regular artifact entry: $name"
    }
    $files[$name] = $entry
  }

  foreach ($required in 'index.html', '_headers', 'favicon.ico') {
    if (-not $files.ContainsKey($required)) { throw "Missing artifact entry: $required" }
  }
  $reader = [IO.StreamReader]::new($files['index.html'].Open())
  try { $html = $reader.ReadToEnd() } finally { $reader.Dispose() }
  $scripts = [regex]::Matches($html, '<script\b[^>]*>', 'IgnoreCase')
  if ($scripts.Count -eq 0) { throw 'No entry script in index.html.' }
  foreach ($script in $scripts) {
    $src = [regex]::Match($script.Value, '\bsrc="(main-[A-Za-z0-9_-]+\.js)"')
    if (-not $src.Success -or $null -eq $files[$src.Groups[1].Value] -or
      $files[$src.Groups[1].Value].FullName -cne $src.Groups[1].Value) {
      throw 'An entry script is not an allowed file in the CI artifact.'
    }
  }
  $styles = [regex]::Matches($html, '<link\b[^>]*\brel="stylesheet"[^>]*>', 'IgnoreCase')
  if ($styles.Count -eq 0) { throw 'No stylesheet in index.html.' }
  foreach ($style in $styles) {
    $href = [regex]::Match($style.Value, '\bhref="(styles-[A-Za-z0-9_-]+\.css)"')
    if (-not $href.Success -or $null -eq $files[$href.Groups[1].Value] -or
      $files[$href.Groups[1].Value].FullName -cne $href.Groups[1].Value) {
      throw 'A stylesheet is not an allowed file in the CI artifact.'
    }
  }

  $reader = [IO.StreamReader]::new($files['_headers'].Open())
  try { $headerRules = $reader.ReadToEnd().Trim() -split '\r?\n' } finally { $reader.Dispose() }
  if ($headerRules[0] -cne '/*') { throw 'Expected one global static-asset header rule.' }
  $headers = @{}
  foreach ($line in $headerRules | Select-Object -Skip 1) {
    if ($line -notmatch '^\s+([A-Za-z-]+):\s+(\S.*)$' -or $headers.ContainsKey($Matches[1])) {
      throw 'Invalid or duplicate static-asset header.'
    }
    $headers[$Matches[1]] = $Matches[2]
  }
  foreach ($name in 'Content-Security-Policy', 'X-Content-Type-Options', 'X-Frame-Options',
    'Referrer-Policy', 'Permissions-Policy', 'Strict-Transport-Security') {
    if (-not $headers.ContainsKey($name)) { throw "Missing static-asset header: $name" }
  }
  if ($headers['Content-Security-Policy'] -cnotmatch "(?:^|;\s*)script-src 'self';" -or
    $headers['X-Content-Type-Options'] -cne 'nosniff') {
    throw 'The artifact does not preserve strict script CSP and MIME sniffing protection.'
  }

  $directory = [IO.Directory]::CreateDirectory($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination))
  foreach ($entry in $files.Values) {
    [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, (Join-Path $directory.FullName $entry.FullName))
  }
  Write-Output "Verified SHA-256 and $($files.Count) static artifact files."
} finally {
  $zip.Dispose()
}
