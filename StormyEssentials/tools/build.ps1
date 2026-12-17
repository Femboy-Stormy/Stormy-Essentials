$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$BP = Join-Path $root 'BP'
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

# --- pack icon: storm cloud + lightning bolt on blue ---
$bmp = New-Object Drawing.Bitmap 256, 256
$g = [Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$bg = New-Object Drawing.Drawing2D.LinearGradientBrush (New-Object Drawing.Point 0, 0), (New-Object Drawing.Point 0, 256), ([Drawing.Color]::FromArgb(30, 60, 120)), ([Drawing.Color]::FromArgb(10, 20, 45))
$g.FillRectangle($bg, 0, 0, 256, 256)
$cloud = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(220, 230, 245))
$g.FillEllipse($cloud, 40, 70, 90, 80); $g.FillEllipse($cloud, 90, 45, 100, 100); $g.FillEllipse($cloud, 150, 80, 70, 65)
$g.FillRectangle($cloud, 70, 110, 130, 40)
$bolt = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(255, 214, 60))
$pts = [Drawing.Point[]]@((New-Object Drawing.Point 140, 130), (New-Object Drawing.Point 100, 190), (New-Object Drawing.Point 128, 190), (New-Object Drawing.Point 110, 240), (New-Object Drawing.Point 165, 170), (New-Object Drawing.Point 136, 170), (New-Object Drawing.Point 155, 130))
$g.FillPolygon($bolt, $pts)
$font = New-Object Drawing.Font 'Segoe UI', 22, ([Drawing.FontStyle]::Bold)
$g.DrawString('/cmds', $font, [Drawing.Brushes]::White, 8, 6)
$g.Dispose()
$bmp.Save("$BP\pack_icon.png", [Drawing.Imaging.ImageFormat]::Png)
Copy-Item "$BP\pack_icon.png" (Join-Path $root "RP\pack_icon.png") -Force
$bmp.Dispose()

# --- zip to .mcaddon (forward-slash entry names so phones/consoles can import it) ---
$outDir = Join-Path $env:USERPROFILE 'Downloads\StormyEssentials'
New-Item -ItemType Directory -Force $outDir | Out-Null
$out = Join-Path $outDir 'StormyEssentials.mcaddon'
if (Test-Path $out) { Remove-Item $out }
$zip = [IO.Compression.ZipFile]::Open($out, 'Create')
foreach ($pack in @(@{ Dir = $BP; Name = 'StormyEssentials_BP' }, @{ Dir = (Join-Path $root 'RP'); Name = 'StormyEssentials_RP' })) {
    foreach ($f in Get-ChildItem $pack.Dir -Recurse -File) {
        $rel = $pack.Name + '/' + $f.FullName.Substring($pack.Dir.Length + 1).Replace('\', '/')
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $f.FullName, $rel) | Out-Null
    }
}
$zip.Dispose()
Write-Output "Built $out"
