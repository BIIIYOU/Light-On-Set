# it8 check 5: face-zone RGB dump (x 160-190 step 3, y 100-165 step 3) both poses
Add-Type -AssemblyName System.Drawing
$dir = $PSScriptRoot
$d3 = New-Object System.Drawing.Bitmap "$dir\shot-it8-3d-debout.png"
$a3 = New-Object System.Drawing.Bitmap "$dir\shot-it8-3d-assis.png"
foreach ($y in 100..165) {
  if (($y - 100) % 3 -ne 0) { continue }
  $ld = ""; $la = ""
  foreach ($x in 160..190) {
    if (($x - 160) % 3 -ne 0) { continue }
    $p = $d3.GetPixel($x,$y); $q = $a3.GetPixel($x,$y)
    $ld += ("{0,3},{1,3},{2,3} " -f $p.R,$p.G,$p.B)
    $la += ("{0,3},{1,3},{2,3} " -f $q.R,$q.G,$q.B)
  }
  Write-Output ("y={0,3} D: {1}" -f $y,$ld)
  Write-Output ("       A: {0}" -f $la)
}
Write-Output "--- x: 160 163 166 169 172 175 178 181 184 187 190"
$d3.Dispose(); $a3.Dispose()