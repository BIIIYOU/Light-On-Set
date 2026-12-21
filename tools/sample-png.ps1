param([string]$Path, [int]$x0, [int]$x1, [int]$y0, [int]$y1, [int]$sx = 8, [int]$sy = 6)
Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap($Path)
Write-Host ("{0} {1}x{2}  x {3}..{4} pas {5}  y {6}..{7} pas {8}" -f $Path, $bmp.Width, $bmp.Height, $x0, $x1, $sx, $y0, $y1, $sy)
for ($y = $y0; $y -le $y1; $y += $sy) {
  $row = ""
  for ($x = $x0; $x -le $x1; $x += $sx) {
    $c = $bmp.GetPixel($x, $y)
    $row += ("{0:X2}{1:X2}{2:X2} " -f $c.R, $c.G, $c.B)
  }
  Write-Host ("y{0:D3}  {1}" -f $y, $row)
}
$bmp.Dispose()