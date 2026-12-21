# it8 check 4: skin bounding box in 3D shots (2 thresholds), debout vs assis
Add-Type -AssemblyName System.Drawing
$dir = $PSScriptRoot
foreach ($name in @("shot-it8-3d-debout.png","shot-it8-3d-assis.png")) {
  $b = New-Object System.Drawing.Bitmap "$dir\$name"
  foreach ($thr in @(60, 90)) {
    $n = 0; $x0 = 999; $x1 = -1; $y0 = 999; $y1 = -1
    for ($y = 60; $y -lt 195; $y++) {
      for ($x = 140; $x -lt 215; $x++) {
        $c = $b.GetPixel($x,$y)
        if ($c.R -gt $thr -and ($c.R - $c.B) -gt 15 -and ($c.R -ge $c.G) -and ($c.G -ge $c.B)) {
          $n++
          if ($x -lt $x0) { $x0 = $x }; if ($x -gt $x1) { $x1 = $x }
          if ($y -lt $y0) { $y0 = $y }; if ($y -gt $y1) { $y1 = $y }
        }
      }
    }
    if ($n -gt 0) { Write-Output ("{0} thr>{1} : n={2} box x{3}-{4} y{5}-{6}" -f $name,$thr,$n,$x0,$x1,$y0,$y1) }
    else { Write-Output ("{0} thr>{1} : n=0" -f $name,$thr) }
  }
  $b.Dispose()
}