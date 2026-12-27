<#
 Yaqeen Collective: encrypted database backup for Windows PowerShell 5.1 and 7.
 Run:   & "$HOME\Downloads\backup-db.ps1"
 You type two secrets in the window (hidden, never saved or sent anywhere): your Supabase DATABASE PASSWORD and a BACKUP PASSWORD you invent.
 The project address is built in. It only READS your database. Result: one encrypted file in Documents\yaqeen-backups.
 Other modes:  -Check "file"   re-open and inspect a backup      -Restore "file"   restore into a LOCAL scratch database only      -SelfTest   test the encryption on a dummy file (no database)
#>
param([string]$Check, [string]$Restore, [switch]$SelfTest)
$ErrorActionPreference = "Stop"
$ProjectRef = "pfeabqpmnkjlfrkwynpc"; $DbUser = "postgres.$ProjectRef"; $DbName = "postgres"; $DbPort = "5432"
$PoolerHosts = @("aws-0-eu-west-2.pooler.supabase.com", "aws-1-eu-west-2.pooler.supabase.com")

function Plain([System.Security.SecureString]$s) { $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s); try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) } }
function Cleanup { Remove-Quiet $raw; Remove-Quiet $tmp; if (-not $done) { Remove-Quiet $enc }; Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
function Pause-Exit($c) { Cleanup; Write-Host ""; Read-Host "Press Enter to close this window" | Out-Null; exit $c }
function Fail($m) { Write-Host $m -ForegroundColor Red; Pause-Exit 1 }
function Remove-Quiet($p) { if ($p -and (Test-Path -LiteralPath $p)) { Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue } }
function Sha256Of($p) { $h = [Security.Cryptography.SHA256]::Create(); $s = [IO.File]::OpenRead($p); try { [BitConverter]::ToString($h.ComputeHash($s)) } finally { $s.Close() } }
function Write-Bytes($stream, [byte[]]$bytes) { $stream.Write($bytes, 0, $bytes.Length) }          # PowerShell 5.1 needs the 3-argument Write
function Read-Exact($stream, [int]$n) { $buf = New-Object byte[] $n; $got = 0; while ($got -lt $n) { $r = $stream.Read($buf, $got, $n - $got); if ($r -le 0) { throw "The file ended early." }; $got += $r }; return ,$buf }

# Key derivation: PBKDF2-SHA256 where this PowerShell supports it, otherwise PBKDF2-SHA1 (marked in the file header so decryption picks the same one).
function New-Key([string]$pass, [byte[]]$salt, [string]$kind) {
  if ($kind -eq "S") { $k = New-Object Security.Cryptography.Rfc2898DeriveBytes($pass, $salt, 600000, [Security.Cryptography.HashAlgorithmName]::SHA256) } else { $k = New-Object Security.Cryptography.Rfc2898DeriveBytes($pass, $salt, 600000) }
  return ,($k.GetBytes(32))
}
function Pick-Kind { try { $null = New-Object Security.Cryptography.Rfc2898DeriveBytes("t", (New-Object byte[] 16), 1, [Security.Cryptography.HashAlgorithmName]::SHA256); return "S" } catch { return "A" } }

function Encrypt-File([string]$inFile, [string]$outFile, [string]$pass) {
  $kind = Pick-Kind; $salt = New-Object byte[] 16; $iv = New-Object byte[] 16
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($salt); $rng.GetBytes($iv)
  $aes = [Security.Cryptography.Aes]::Create(); $aes.Key = (New-Key $pass $salt $kind); $aes.IV = $iv
  $out = [IO.File]::Create($outFile)
  try {
    Write-Bytes $out ([Text.Encoding]::ASCII.GetBytes("YQB2$kind")); Write-Bytes $out $salt; Write-Bytes $out $iv
    $cs = New-Object Security.Cryptography.CryptoStream($out, $aes.CreateEncryptor(), [Security.Cryptography.CryptoStreamMode]::Write)
    $gz = New-Object IO.Compression.GZipStream($cs, [IO.Compression.CompressionMode]::Compress)
    $in = [IO.File]::OpenRead($inFile)
    try { $in.CopyTo($gz) } finally { $in.Close() }
    $gz.Close()      # also finishes and closes the encryption stream and the file
  } finally { $out.Close() }
}
function Decrypt-To([string]$encFile, [string]$plainFile, [string]$pass) {
  $in = [IO.File]::OpenRead($encFile)
  try {
    $hdr = [Text.Encoding]::ASCII.GetString((Read-Exact $in 5))
    if ($hdr -ne "YQB2S" -and $hdr -ne "YQB2A") { throw "This is not a Yaqeen backup file." }
    $salt = Read-Exact $in 16; $iv = Read-Exact $in 16
    $aes = [Security.Cryptography.Aes]::Create(); $aes.Key = (New-Key $pass $salt $hdr.Substring(4)); $aes.IV = $iv
    $cs = New-Object Security.Cryptography.CryptoStream($in, $aes.CreateDecryptor(), [Security.Cryptography.CryptoStreamMode]::Read)
    $gz = New-Object IO.Compression.GZipStream($cs, [IO.Compression.CompressionMode]::Decompress)
    $out = [IO.File]::Create($plainFile)
    try { $gz.CopyTo($out) } finally { $out.Close() }
  } catch { Remove-Quiet $plainFile; throw "Could not open the backup (wrong password, or the file is damaged): " + $_.Exception.Message } finally { $in.Close() }
}
function Inspect([string]$plainFile) {
  $text = [IO.File]::ReadAllText($plainFile)
  $tables = ([regex]::Matches($text, 'CREATE TABLE "public"\.')).Count; $copies = ([regex]::Matches($text, '(?m)^COPY "public"\.')).Count
  $okHead = $text.Contains("PostgreSQL database dump")
  Write-Host ("  Looks like a PostgreSQL dump : " + $okHead); Write-Host ("  Tables in the backup          : " + $tables); Write-Host ("  Tables that carry data        : " + $copies)
  foreach ($t in "orders", "products", "waitlist_entries", "site_content", "ai_agents") { Write-Host ("  Contains table " + $t.PadRight(17) + ": " + $text.Contains('CREATE TABLE "public"."' + $t + '"')) }
  return ($okHead -and $tables -ge 10)
}
function Find-PgTool([string]$name) {
  $c = Get-Command $name -ErrorAction SilentlyContinue; if ($c) { return $c.Source }
  $f = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\$name.exe" -ErrorAction SilentlyContinue | Sort-Object FullName -Descending | Select-Object -First 1
  if ($f) { return $f.FullName }; return $null
}

# Remove leftovers from earlier failed runs (unencrypted dumps are the sensitive ones).
Get-ChildItem $env:TEMP -Filter "yaqeen-*.sql" -ErrorAction SilentlyContinue | ForEach-Object { Remove-Quiet $_.FullName }

if ($SelfTest) {
  $d = Join-Path $env:TEMP "yaqeen-selftest.sql"; $e = Join-Path $env:TEMP "yaqeen-selftest.enc"; $r = Join-Path $env:TEMP "yaqeen-selftest-out.sql"
  try {
    $rows = 1..20000 | ForEach-Object { "COPY test line $_ with some text to make the file bigger" }; [IO.File]::WriteAllLines($d, $rows)
    Encrypt-File $d $e "correct horse battery staple 123"; Decrypt-To $e $r "correct horse battery staple 123"
    if ((Sha256Of $d) -ne (Sha256Of $r)) { Fail "SELF TEST FAILED: decrypted file differs." }
    $bad = $false; try { Decrypt-To $e $r "wrong wrong wrong wrong 123" } catch { $bad = $true }
    if (-not $bad) { Fail "SELF TEST FAILED: a wrong password was accepted." }
    Write-Host "SELF TEST PASSED: encryption and decryption work on this computer." -ForegroundColor Green
  } finally { Remove-Quiet $d; Remove-Quiet $e; Remove-Quiet $r }
  Pause-Exit 0
}

if ($Check -or $Restore) {
  $file = if ($Check) { $Check } else { $Restore }
  if (-not (Test-Path -LiteralPath $file)) { Fail "File not found: $file" }
  $pass = Plain (Read-Host "Backup password" -AsSecureString); $tmp = Join-Path $env:TEMP "yaqeen-check.sql"
  try {
    try { Decrypt-To $file $tmp $pass } catch { Fail $_.Exception.Message }
    $ok = Inspect $tmp
    if ($Restore) {
      $psql = Find-PgTool "psql"; if (-not $psql) { Fail "psql not found. Install the PostgreSQL command line tools first." }
      $lu = Read-Host "LOCAL scratch database connection string (must start with postgresql://postgres@localhost or 127.0.0.1)"
      if ($lu -notmatch '^postgres(ql)?://[^@]*@(localhost|127\.0\.0\.1)') { Fail "Refused: that is not a local database. Production is never restored to." }
      $lines = Get-Content -LiteralPath $tmp | Where-Object { $_ -ne 'CREATE SCHEMA "public";' }; [IO.File]::WriteAllLines($tmp, $lines)
      & $psql $lu -v ON_ERROR_STOP=1 -q -f $tmp; if ($LASTEXITCODE -ne 0) { Fail "Restore failed." }
      Write-Host "Restored into your local scratch database." -ForegroundColor Green
    }
  } finally { Remove-Quiet $tmp }
  if ($ok) { Write-Host "BACKUP CHECK PASSED" -ForegroundColor Green; Pause-Exit 0 } else { Fail "BACKUP CHECK FAILED" }
}

$pgDump = Find-PgTool "pg_dump"; $psql = Find-PgTool "psql"
if (-not $pgDump -or -not $psql) { Fail "PostgreSQL command line tools were not found. Install them first." }
$dbPass = Plain (Read-Host "Supabase DATABASE password (hidden)" -AsSecureString)
if (-not $dbPass) { Fail "No database password entered." }
$p1 = Plain (Read-Host "Invent a BACKUP password, 16+ characters (hidden)" -AsSecureString); $p2 = Plain (Read-Host "Type the same BACKUP password again" -AsSecureString)
if ($p1 -ne $p2) { Fail "The two backup passwords differ." }; if ($p1.Length -lt 16) { Fail "The backup password must be at least 16 characters." }

$env:PGUSER = $DbUser; $env:PGPASSWORD = $dbPass; $env:PGDATABASE = $DbName; $env:PGPORT = $DbPort; $env:PGSSLMODE = "require"; $env:PGCONNECT_TIMEOUT = "15"
$raw = $null; $enc = $null; $tmp = $null; $done = $false
try {
  $hostOk = $null
  foreach ($h in $PoolerHosts) { $env:PGHOST = $h; $r = & $psql -Atqc "select 1" 2>$null; if ($LASTEXITCODE -eq 0 -and "$r".Trim() -eq "1") { $hostOk = $h; break } }
  if (-not $hostOk) { Fail "Could not connect to the database. Check the DATABASE password (Supabase > Project Settings > Database > Reset database password) and your internet." }
  Write-Host ("Connected via " + $hostOk)
  $dir = Join-Path ([Environment]::GetFolderPath("MyDocuments")) "yaqeen-backups"; New-Item -ItemType Directory -Force $dir | Out-Null
  $stamp = (Get-Date).ToUniversalTime().ToString("yyyyMMdd-HHmmss"); $raw = Join-Path $env:TEMP "yaqeen-$stamp.sql"; $enc = Join-Path $dir "yaqeen-$stamp.enc"; $tmp = Join-Path $env:TEMP "yaqeen-check.sql"
  Write-Host "Backing up (this can take a minute)..."
  & $pgDump --no-owner --no-privileges --schema=public --quote-all-identifiers -f $raw
  if ($LASTEXITCODE -ne 0) { Fail "pg_dump failed (see the message above)." }
  $rawHash = Sha256Of $raw
  Write-Host "Encrypting..."; Encrypt-File $raw $enc $p1
  Write-Host "Checking the backup by decrypting it again..."
  Decrypt-To $enc $tmp $p1
  if ((Sha256Of $tmp) -ne $rawHash) { Remove-Quiet $enc; Fail "VERIFICATION FAILED: the decrypted backup does not match the original. The file was deleted. Nothing was changed in your database." }
  Write-Host "  Decrypted copy is identical to the original dump: True"
  $ok = Inspect $tmp; $size = (Get-Item -LiteralPath $enc).Length
  if (-not $ok -or $size -lt 2048) { Fail "BACKUP LOOKS WRONG. Do not rely on it." }
  $done = $true
  Write-Host ""; Write-Host ("Backup file: " + $enc + "  (" + $size + " bytes)")
  Write-Host "BACKUP SUCCEEDED AND VERIFIED. Copy that file to a second place (USB stick or cloud drive). Tell Claude: backup done." -ForegroundColor Green
} finally {
  Remove-Quiet $raw; Remove-Quiet $tmp; if (-not $done) { Remove-Quiet $enc }
  Remove-Item Env:PGPASSWORD, Env:PGUSER, Env:PGHOST -ErrorAction SilentlyContinue
}
Pause-Exit 0
