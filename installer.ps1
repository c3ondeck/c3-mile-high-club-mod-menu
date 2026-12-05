param([string]$Mode = "install")
$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path

# ---------- C3 look ----------
function Banner {
  try { $Host.UI.RawUI.BackgroundColor = "Black"; $Host.UI.RawUI.WindowTitle = "C3 MILE HIGH CLUB"; Clear-Host } catch {}
  $art = @'
   ____ _____
  / ___|___ /
 | |     |_ \
 | |___ ___) |
  \____|____/
'@
  foreach ($l in $art -split "`r?`n") { Write-Host $l -ForegroundColor Red }
  Write-Host "  M I L E   H I G H   C L U B   //   M O D   M E N U" -ForegroundColor White
  Write-Host ("  " + ("=" * 52)) -ForegroundColor DarkRed
  Write-Host ""
}
function Step($n, $total, $msg) { Write-Host ("  [{0}/{1}] " -f $n, $total) -ForegroundColor Red -NoNewline; Write-Host $msg -ForegroundColor White }
function Ok($msg)   { Write-Host "        OK  " -ForegroundColor Green -NoNewline; Write-Host $msg -ForegroundColor Gray }
function Warn($msg) { Write-Host "        !!  " -ForegroundColor Yellow -NoNewline; Write-Host $msg -ForegroundColor Yellow }
function Pause-Exit($code) { Write-Host ""; Read-Host "  Press Enter to close"; exit $code }
function Fail($msg) {
  Write-Host ""; Write-Host "  [ERROR] " -ForegroundColor Red -NoNewline; Write-Host $msg -ForegroundColor White
  Pause-Exit 1
}

# ---------- run as administrator (the game folder is protected) ----------
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
  Write-Host "  Asking for administrator permission..." -ForegroundColor DarkRed
  Start-Process powershell -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$($MyInvocation.MyCommand.Path)`" $Mode"
  exit
}

try {
  Banner
  $total = 4
  Step 1 $total "Checking the game is closed"
  if (Get-Process | Where-Object { $_.ProcessName -like "*Mile High*" }) { Fail "Mile High Club is running. Close it and run this again." }
  Ok "not running"

  # ---------- find the game ----------
  function Find-Game {
    $libs = @()
    foreach ($k in @("HKCU:\Software\Valve\Steam", "HKLM:\SOFTWARE\WOW6432Node\Valve\Steam", "HKLM:\SOFTWARE\Valve\Steam")) {
      try { $p = Get-ItemProperty $k -ErrorAction Stop; foreach ($n in @("SteamPath","InstallPath")) { if ($p.$n) { $libs += ($p.$n -replace "/", "\") } } } catch {}
    }
    $libs = $libs | Select-Object -Unique
    foreach ($l in @($libs)) {
      $vdf = Join-Path $l "steamapps\libraryfolders.vdf"
      if (Test-Path $vdf) { foreach ($line in Get-Content $vdf) { if ($line -match '"path"\s+"(.+)"') { $libs += ($Matches[1] -replace "\\\\", "\") } } }
    }
    foreach ($l in ($libs | Select-Object -Unique)) {
      $common = Join-Path $l "steamapps\common"
      if (-not (Test-Path $common)) { continue }
      foreach ($d in Get-ChildItem $common -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -like "*Mile*High*Club*" }) {
        $hit = Get-ChildItem $d.FullName -Recurse -Filter "game.js" -ErrorAction SilentlyContinue | Where-Object { $_.FullName -notmatch "node_modules" } | Select-Object -First 1
        if ($hit) { return $hit.FullName }
        $asar = Get-ChildItem $d.FullName -Recurse -Filter "app.asar" -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($asar) { return $asar.FullName }
      }
    }
    return $null
  }

  Step 2 $total "Finding Mile High Club through Steam"
  $found = Find-Game
  if (-not $found) {
    Warn "Could not find it automatically."
    $p = (Read-Host "        Paste the full path of the folder that contains game.js").Trim('"')
    $found = Join-Path $p "game.js"
    if (-not (Test-Path $found)) { Fail "game.js not found there." }
  }
  if ($found -like "*.asar") { Fail "This copy of the game keeps its code inside app.asar, which this installer does not handle." }
  $game = $found
  Ok $game
  $resDir = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $game))
  if (Test-Path (Join-Path $resDir "app.asar")) { Warn "app.asar exists next to the app folder; the game may load that instead and ignore this change." }

  $enc = New-Object System.Text.UTF8Encoding($false)
  $text = [IO.File]::ReadAllText($game, $enc)
  $strip = '(?s)\r?\n?/\*C3-MHC-BEGIN\*/.*?/\*C3-MHC-END\*/\r?\n?'
  $hasMod = $text -match '/\*C3-MHC-BEGIN\*/'
  $clean = [regex]::Replace($text, $strip, "`n")
  $orig = "$game.orig"

  if ($Mode -eq "uninstall") {
    Step 3 $total "Removing the C3 mod"
    if (-not $hasMod) { Warn "The mod is not installed."; Pause-Exit 0 }
    [IO.File]::WriteAllText($game, $clean, $enc)
    Ok "removed"
    Write-Host ""; Write-Host "  DONE. Mod removed." -ForegroundColor Green
    Pause-Exit 0
  }

  $modSrc = Join-Path $here "mhc-mod.js"
  if (-not (Test-Path $modSrc)) { Fail "mhc-mod.js is missing next to the installer." }
  $mod = [IO.File]::ReadAllText($modSrc, $enc)

  Step 3 $total "Backing up the original game.js"
  if (-not $hasMod) { Copy-Item $game $orig -Force; Ok "saved as game.js.orig" } else { Ok "already backed up (replacing the old C3 version)" }

  Step 4 $total "Installing the C3 menu"
  [IO.File]::WriteAllText($game, ($clean.TrimEnd() + "`n" + $mod + "`n"), $enc)
  if (-not ([IO.File]::ReadAllText($game, $enc) -match '/\*C3-MHC-END\*/')) { Fail "Write check failed." }
  Ok "installed"

  Write-Host ""
  Write-Host ("  " + ("=" * 52)) -ForegroundColor DarkRed
  Write-Host "  DONE." -ForegroundColor Green -NoNewline
  Write-Host "  Start Mile High Club from Steam." -ForegroundColor White
  Write-Host "  Press F2 / Insert, or click the C3 tab (bottom-left)." -ForegroundColor Gray
  Write-Host "  Menu tab: cash, hearts, club, crew.  Scenes tab: play any scene." -ForegroundColor Gray
  Write-Host "  If Steam updates the game, run this installer again." -ForegroundColor Gray
  Pause-Exit 0
} catch { Fail $_.Exception.Message }
