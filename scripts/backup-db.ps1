<#
 Yaqeen Collective: one-click encrypted database backup for Windows (Supabase Free plan has no automatic backups).
 Run it by right-clicking this file > "Run with PowerShell", or from PowerShell:  .\backup-db.ps1
 It asks you for two things in the window (typed text is hidden and never saved or sent anywhere):
   1. the Supabase "Session pooler" connection string   2. a backup password you invent (16+ characters; keep it in a password manager)
 It writes ONE encrypted file to  Documents\yaqeen-backups  and then checks the file by opening it again.
 It only READS from your database. It cannot change or delete anything there.
 Other modes:  .\backup-db.ps1 -Check "C:\path\file.enc"   (re-open and inspect a backup)     .\backup-db.ps1 -Restore "C:\path\file.enc"   (restore into a LOCAL scratch database; never Production)
#>
param([string]$Check, [string]$Restore)
$ErrorActionPreference = "Stop"
function Plain([System.Security.SecureString]$s) { $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s); try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) } }
function Pause-Exit($c) { Write-Host ""; Read-Host "Press Enter to close this window"; exit $c }

function Encrypt-File($inFile, $outFile, $pass) {
  $salt = New-Object byte[] 16; $iv = New-Object byte[] 16
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($salt); $rng.GetBytes($iv)
  $kdf = New-Object Security.Cryptography.Rfc2898DeriveBytes($pass, $salt, 600000, [Security.Cryptography.HashAlgorithmName]::SHA256)
  $aes = [Security.Cryptography.Aes]::Create(); $aes.Key = $kdf.GetBytes(32); $aes.IV = $iv
  $out = [IO.File]::Create($outFile); $out.Write([Text.Encoding]::ASCII.GetBytes("YQBK1")); $out.Write($salt, 0, 16); $out.Write($iv, 0, 16)
  $cs = New-Object Security.Cryptography.CryptoStream($out, $aes.CreateEncryptor(), [Security.Cryptography.CryptoStreamMode]::Write)
  $gz = New-Object IO.Compression.GZipStream($cs, [IO.Compression.CompressionLevel]::Optimal); $in = [IO.File]::OpenRead($inFile)
  $in.CopyTo($gz); $gz.Close(); $in.Close()
}
function Decrypt-To($encFile, $plainFile, $pass) {
  $in = [IO.File]::OpenRead($encFile); $hdr = New-Object byte[] 5; [void]$in.Read($hdr, 0, 5)
  if ([Text.Encoding]::ASCII.GetString($hdr) -ne "YQBK1") { $in.Close(); throw "This is not a Yaqeen backup file." }
  $salt = New-Object byte[] 16; $iv = New-Object byte[] 16; [void]$in.Read($salt, 0, 16); [void]$in.Read($iv, 0, 16)
  $kdf = New-Object Security.Cryptography.Rfc2898DeriveBytes($pass, $salt, 600000, [Security.Cryptography.HashAlgorithmName]::SHA256)
  $aes = [Security.Cryptography.Aes]::Create(); $aes.Key = $kdf.GetBytes(32); $aes.IV = $iv
  $cs = New-Object Security.Cryptography.CryptoStream($in, $aes.CreateDecryptor(), [Security.Cryptography.CryptoStreamMode]::Read)
  $gz = New-Object IO.Compression.GZipStream($cs, [IO.Compression.CompressionMode]::Decompress); $out = [IO.File]::Create($plainFile)
  try { $gz.CopyTo($out) } catch { $out.Close(); $in.Close(); Remove-Item $plainFile -ErrorAction SilentlyContinue; throw "Could not open the backup. Wrong password, or the file is damaged." }
  $out.Close(); $in.Close()
}
function Inspect($plainFile) {
  $text = [IO.File]::ReadAllText($plainFile)
  $tables = ([regex]::Matches($text, 'CREATE TABLE "public"\.')).Count; $copies = ([regex]::Matches($text, '(?m)^COPY "public"\.')).Count
  $okHead = $text.Contains("PostgreSQL database dump")
  Write-Host ("  Looks like a PostgreSQL dump : " + $okHead); Write-Host ("  Tables in the backup          : " + $tables); Write-Host ("  Tables that carry data        : " + $copies)
  foreach ($t in "orders", "products", "waitlist_entries", "site_content", "ai_agents") { Write-Host ("  Contains table " + $t.PadRight(17) + ": " + $text.Contains('CREATE TABLE "public"."' + $t + '"')) }
  return ($okHead -and $tables -ge 10)
}

if ($Check -or $Restore) {
  $file = if ($Check) { $Check } else { $Restore }
  if (-not (Test-Path $file)) { Write-Host "File not found: $file" -ForegroundColor Red; Pause-Exit 1 }
  $pass = Plain (Read-Host "Backup password" -AsSecureString); $tmp = Join-Path $env:TEMP "yaqeen-check.sql"
  try { Decrypt-To $file $tmp $pass } catch { Write-Host $_.Exception.Message -ForegroundColor Red; Pause-Exit 1 }
  $ok = Inspect $tmp
  if ($Restore) {
    $lu = Read-Host "LOCAL scratch database connection string (must start with postgresql://postgres@localhost or 127.0.0.1)"
    if ($lu -notmatch '^postgres(ql)?://[^@]*@(localhost|127\.0\.0\.1)') { Write-Host "Refused: that is not a local database. Production is never restored to." -ForegroundColor Red; Remove-Item $tmp; Pause-Exit 1 }
    (Get-Content $tmp) | Where-Object { $_ -ne 'CREATE SCHEMA "public";' } | Set-Content $tmp
    & psql $lu -v ON_ERROR_STOP=1 -q -f $tmp; if ($LASTEXITCODE -ne 0) { Write-Host "Restore failed." -ForegroundColor Red; Remove-Item $tmp; Pause-Exit 1 }
    Write-Host "Restored into your local scratch database." -ForegroundColor Green
  }
  Remove-Item $tmp -ErrorAction SilentlyContinue
  if ($ok) { Write-Host "BACKUP CHECK PASSED" -ForegroundColor Green; Pause-Exit 0 } else { Write-Host "BACKUP CHECK FAILED" -ForegroundColor Red; Pause-Exit 1 }
}

if (-not (Get-Command pg_dump -ErrorAction SilentlyContinue)) {
  $found = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\pg_dump.exe" -ErrorAction SilentlyContinue | Sort-Object FullName -Descending | Select-Object -First 1
  if ($found) { $env:Path += ";" + $found.DirectoryName } else { Write-Host "pg_dump is not installed yet. Follow Step 1 of the instructions (install the PostgreSQL command line tools), then run this again." -ForegroundColor Red; Pause-Exit 1 }
}
Write-Host "Paste the Supabase Session pooler connection string (right-click to paste; nothing will show), then press Enter."
$url = Plain (Read-Host "Connection string" -AsSecureString)
if ($url -notmatch '^postgres(ql)?://') { Write-Host "That does not look like a connection string (it should start with postgresql://)." -ForegroundColor Red; Pause-Exit 1 }
if ($url -match '\[YOUR-PASSWORD\]') { Write-Host "Replace [YOUR-PASSWORD] with your database password first (Supabase > Project Settings > Database > Reset password if you do not know it)." -ForegroundColor Red; Pause-Exit 1 }
$p1 = Plain (Read-Host "Invent a backup password (16+ characters)" -AsSecureString); $p2 = Plain (Read-Host "Type the same backup password again" -AsSecureString)
if ($p1 -ne $p2 -or $p1.Length -lt 16) { Write-Host "The passwords differ or are shorter than 16 characters." -ForegroundColor Red; Pause-Exit 1 }
$dir = Join-Path ([Environment]::GetFolderPath("MyDocuments")) "yaqeen-backups"; New-Item -ItemType Directory -Force $dir | Out-Null
$stamp = (Get-Date).ToUniversalTime().ToString("yyyyMMdd-HHmmss"); $raw = Join-Path $env:TEMP "yaqeen-$stamp.sql"; $enc = Join-Path $dir "yaqeen-$stamp.enc"
Write-Host "Backing up (this can take a minute)..."
& pg_dump $url --no-owner --no-privileges --schema=public --quote-all-identifiers -f $raw
if ($LASTEXITCODE -ne 0) { Write-Host "The backup failed. Check the connection string and your internet, then try again." -ForegroundColor Red; Remove-Item $raw -ErrorAction SilentlyContinue; Pause-Exit 1 }
Encrypt-File $raw $enc $p1; Remove-Item $raw
Write-Host "Checking the backup by opening it again..."
$tmp = Join-Path $env:TEMP "yaqeen-check.sql"; Decrypt-To $enc $tmp $p1; $ok = Inspect $tmp; Remove-Item $tmp
$size = (Get-Item $enc).Length
Write-Host ""; Write-Host ("Backup file: " + $enc + "  (" + $size + " bytes)")
if ($ok -and $size -gt 2048) { Write-Host "BACKUP SUCCEEDED AND VERIFIED. Copy that file to a second place (USB stick or cloud drive). Tell Claude: backup done." -ForegroundColor Green; Pause-Exit 0 } else { Write-Host "BACKUP LOOKS WRONG. Do not rely on it. Tell Claude what this window says (never the password or connection string)." -ForegroundColor Red; Pause-Exit 1 }
