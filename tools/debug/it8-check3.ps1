# it8 check 3: RGB dump of 3D diff region, debout vs assis
Add-Type -AssemblyName System.Drawing
$dir = $PSScriptRoot
$d3 = New-Object System.Drawing.Bitmap "$dir\shot-it8-3d-debout.png"
$a3 = New-Object System.Drawing.Bitmap "$dir\shot-it8-3d-assis.png"
$xs = @(110,125,140,155,173,190,205,220,235)
foreach ($y in 95..185) {
  if (($y - 95) % 6 -ne 0) { continue }
  $line = "y={0,3} " -f $y
  foreach ($x in $xs) {
    $p = $d3.GetPixel($x,$y); $q = $a3.GetPixel($x,$y)
    $line += ("[{0}|{1}]" -f $p.R,$q.R)
  }
  Write-Output ($line + "   (R debout|assis)")
}
Write-Output "--- x: " + ($xs -join " ")
$d3.Dispose(); $a3.Dispose()