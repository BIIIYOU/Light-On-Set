# it8 check: face sharpness (auto vs 5m) + 3D head position (debout vs assis)
Add-Type -AssemblyName System.Drawing

function Lum($c) { return 0.299*$c.R + 0.587*$c.G + 0.114*$c.B }

function Sharpness($bmp, $x0, $y0, $x1, $y1) {
  $sum = 0.0; $n = 0
  $xa = [Math]::Max(1,$x0); $xb = [Math]::Min($bmp.Width-2,$x1)
  $ya = [Math]::Max(1,$y0); $yb = [Math]::Min($bmp.Height-2,$y1)
  for ($y = $ya; $y -le $yb; $y++) {
    for ($x = $xa; $x -le $xb; $x++) {
      $l = Lum $bmp.GetPixel($x,$y)
      $lr = Lum $bmp.GetPixel($x+1,$y)
      $lb = Lum $bmp.GetPixel($x,$y+1)
      $sum += [Math]::Abs($l-$lr) + [Math]::Abs($l-$lb)
      $n++
    }
  }
  if ($n -eq 0) { return 0 }
  return $sum / $n
}

function SkinStats($bmp) {
  # warm skin-ish pixels in central band, upper 75%
  $cx = [int]($bmp.Width/2)
  $x0 = $cx - 90; $x1 = $cx + 90
  if ($x0 -lt 0) { $x0 = 0 }
  if ($x1 -gt ($bmp.Width-1)) { $x1 = $bmp.Width-1 }
  $y1 = [int]($bmp.Height*0.75)
  $n = 0; $sy = 0; $top = -1; $bot = -1
  for ($y = 0; $y -lt $y1; $y++) {
    for ($x = $x0; $x -le $x1; $x++) {
      $c = $bmp.GetPixel($x,$y)
      if ($c.R -gt 140 -and $c.R -lt 240 -and $c.G -gt 90 -and $c.G -lt 200 -and $c.B -gt 60 -and $c.B -lt 175 -and ($c.R -gt $c.G) -and ($c.G -gt $c.B) -and (($c.R-$c.B) -gt 25)) {
        $n++; $sy += $y
        if ($top -lt 0) { $top = $y }
        $bot = $y
      }
    }
  }
  if ($n -gt 0) { return @{n=$n; cy=[Math]::Round($sy/$n,1); top=$top; bot=$bot} }
  return @{n=0; cy=-1; top=-1; bot=-1}
}

$dir = $PSScriptRoot
if (-not $dir) { $dir = Get-Location }

$deb  = New-Object System.Drawing.Bitmap "$dir\shot-it8-debout.png"
$f5   = New-Object System.Drawing.Bitmap "$dir\shot-it8-focus5.png"
$as   = New-Object System.Drawing.Bitmap "$dir\shot-it8-assis.png"
$d3   = New-Object System.Drawing.Bitmap "$dir\shot-it8-3d-debout.png"
$a3   = New-Object System.Drawing.Bitmap "$dir\shot-it8-3d-assis.png"

Write-Output ("dims debout {0}x{1}  focus5 {2}x{3}  assis {4}x{5}  3d-deb {6}x{7}  3d-ass {8}x{9}" -f $deb.Width,$deb.Height,$f5.Width,$f5.Height,$as.Width,$as.Height,$d3.Width,$d3.Height,$a3.Width,$a3.Height)

# face box from probe: cx 173.5, cy 61.8, R 28.2
$fx0=145; $fx1=202; $fy0=34; $fy1=90
$sDeb = Sharpness $deb $fx0 $fy0 $fx1 $fy1
$sF5  = Sharpness $f5  $fx0 $fy0 $fx1 $fy1
$sAs  = Sharpness $as  $fx0 $fy0 $fx1 $fy1
Write-Output ("sharpness face box 145,34-202,90 : debout {0:N3}  focus5 {1:N3}  assis {2:N3}  (delta f5/debout {3:P1})" -f $sDeb,$sF5,$sAs,(($sF5-$sDeb)/$sDeb))

# whole-canvas sharpness as control (background identical in debout/focus5?)
$cDeb = Sharpness $deb 0 0 ($deb.Width-1) ($deb.Height-1)
$cF5  = Sharpness $f5  0 0 ($f5.Width-1)  ($f5.Height-1)
Write-Output ("sharpness full canvas            : debout {0:N3}  focus5 {1:N3}  (delta {2:P1})" -f $cDeb,$cF5,(($cF5-$cDeb)/$cDeb))

# 3D head position via skin stats
$rD = SkinStats $d3
$rA = SkinStats $a3
Write-Output ("3D skin: debout n={0} cy={1} top={2} bot={3} | assis n={4} cy={5} top={6} bot={7}" -f $rD.n,$rD.cy,$rD.top,$rD.bot,$rA.n,$rA.cy,$rA.top,$rA.bot)

$deb.Dispose(); $f5.Dispose(); $as.Dispose(); $d3.Dispose(); $a3.Dispose()