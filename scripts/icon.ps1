Add-Type -AssemblyName System.Drawing
[IO.Directory]::CreateDirectory((Join-Path $PWD public)) | Out-Null
$b = New-Object Drawing.Bitmap 64,64
$g = [Drawing.Graphics]::FromImage($b)
$g.SmoothingMode = 'AntiAlias'
$g.FillEllipse([Drawing.Brushes]::Silver,1,6,62,52)
$g.FillEllipse([Drawing.Brushes]::DimGray,4,8,56,46)
foreach ($x in -3..3) {
 foreach ($y in -3..3) {
  if ($x*$x+$y*$y -le 9) {
   $brush = if ($x -eq 0 -and $y -eq -1) { [Drawing.Brushes]::Goldenrod } else { [Drawing.Brushes]::Gainsboro }
   $g.FillRectangle($brush,29+$x*7,29+$y*6,6,5)
  }
 }
}
$b.Save((Join-Path $PWD public/tray.png))
$g.Dispose()
$b.Dispose()
