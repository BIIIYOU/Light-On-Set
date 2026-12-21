# it8 check 2: 3D bust - warm rows profile + row-diff debout vs assis
Add-Type -AssemblyName System.Drawing
$dir = $PSScriptRoot
$d3 = New-Object System.Drawing.Bitmap "$dir\shot-it8-3d-debout.png"
$a3 = New-Object System.Drawing.Bitmap "$dir\shot-it8-3d-assis.png"
$cx = [int]($d3.Width/2)

function WarmRows($bmp, $tag) {
  $out = @()
  for ($y = 0; $y -lt $bmp.Height; $y++) {
    $n = 0; $first = -1
    for ($x = $cx-90; $x -le $cx+90; $x++) {
      if ($x -lt 0 -or $x -ge $bmp.Width) { continue }
      $c = $bmp.GetPixel($x,$y)
      if (($c.R - $c.B) -gt 20 -and $c.R -gt 90) { $n++; if ($first -lt 0) { $first = $x } }
    }
    if ($n -ge 4) { $out += ("{0} y={1} n={2} x0={3}" -f $tag,$y,$n,$first) }
  }
  return $out
}

Write-Output "=== warm rows debout ==="
WarmRows $d3 "D" | ForEach-Object { Write-Output $_ }
Write-Output "=== warm rows assis ==="
WarmRows $a3 "A" | ForEach-Object { Write-Output $_ }

Write-Output "=== center column RGB debout (x=$cx) ==="
for ($y = 0; $y -lt $d3.Height; $y += 8) {
  $c = $d3.GetPixel($cx,$y)
  Write-Output ("y={0} rgb=({1},{2},{3})" -f $y,$c.R,$c.G,$c.B)
}

Write-Output "=== row-diff debout vs assis (band cx-90..cx+90) ==="
for ($y = 0; $y -lt $d3.Height; $y++) {
  $n = 0
  for ($x = $cx-90; $x -le $cx+90; $x++) {
    if ($x -lt 0 -or $x -ge $d3.Width) { continue }
    $p = $d3.GetPixel($x,$y); $q = $a3.GetPixel($x,$y)
    if ([Math]::Abs($p.R-$q.R) + [Math]::Abs($p.G-$q.G) + [Math]::Abs($p.B-$q.B) -gt 60) { $n++ }
  }
  if ($n -ge 6) { Write-Output ("y={0} diff={1}" -f $y,$n) }
}
$d3.Dispose(); $a3.Dispose()