param([string]$Path, [int]$Step = 4)
Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap($Path)
Write-Output ("{0}x{1}  pas {2}" -f $bmp.Width, $bmp.Height, $Step)
for ($y = 0; $y -lt $bmp.Height; $y += $Step) {
  $line = New-Object System.Text.StringBuilder
  for ($x = 0; $x -lt $bmp.Width; $x += $Step) {
    $c = $bmp.GetPixel($x, $y)
    $r = $c.R; $g = $c.G; $b = $c.B
    $ch = "?"
    if ($r -ge $g -and $g -ge $b -and ($r - $b) -gt 25 -and $r -ge 110) { $ch = "S" }
    elseif ($r -ge $g -and $g -ge $b -and ($r - $b) -gt 10 -and $r -lt 110) { $ch = "H" }
    elseif ($b -gt ($r + 12)) { $ch = "B" }
    elseif ($r -lt 50 -and $g -lt 50 -and $b -lt 60) { $ch = "." }
    else { $ch = "+" }
    [void]$line.Append($ch)
  }
  Write-Output $line.ToString()
}
$bmp.Dispose()