# crop-169.ps1 — recadre les captures 1658×902 en 1600×900 (16:9, Play Store)
# Usage : powershell -NoProfile -ExecutionPolicy Bypass -File tools/crop-169.ps1
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot -Parent
$icons = Join-Path $root "icons"
foreach ($n in "plan", "3d", "jour") {
    $srcPath = Join-Path $icons ("screenshot-" + $n + ".png")
    $dstPath = Join-Path $icons ("screenshot-" + $n + "-169.png")
    $src = [System.Drawing.Image]::FromFile($srcPath)
    $bmp = New-Object System.Drawing.Bitmap 1600, 900
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    # coupe centrée : (1658-1600)/2 = 29 px de chaque côté, (902-900)/2 = 1 px haut/bas
    $g.DrawImage($src,
        (New-Object System.Drawing.Rectangle 0, 0, 1600, 900),
        (New-Object System.Drawing.Rectangle 29, 1, 1600, 900),
        [System.Drawing.GraphicsUnit]::Pixel)
    $g.Dispose()
    $bmp.Save($dstPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    $src.Dispose()
    Write-Output ("OK " + $dstPath)
}