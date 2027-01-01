# Both contact sheets and comparisons consume the original display PNGs.
function Draw-CaptureImage($Canvas, $Tile, $X, $Y, $Width, $Height) {
    try {
        Assert-PlainItem $Tile.path
        $stream = [IO.File]::OpenRead($Tile.path)
        try {
            $header = [byte[]]::new(24)
            if ($stream.Read($header, 0, 24) -ne 24 -or
                [BitConverter]::ToString($header, 0, 16) -ne '89-50-4E-47-0D-0A-1A-0A-00-00-00-0D-49-48-44-52' -or
                [Net.IPAddress]::NetworkToHostOrder([BitConverter]::ToInt32($header, 16)) -ne $Tile.size[0] -or
                [Net.IPAddress]::NetworkToHostOrder([BitConverter]::ToInt32($header, 20)) -ne $Tile.size[1]) {
                throw 'Expected a PNG at the recorded resolution.'
            }
            $stream.Position = 0
            if ((Get-FileHash -InputStream $stream -Algorithm SHA256).Hash -ne $Tile.sha256) {
                throw 'PNG digest differs from Capture.json.'
            }
            $stream.Position = 0
            $image = [Drawing.Image]::FromStream($stream)
            try {
                # Letterbox unequal resolutions. Never stretch or crop a camera view.
                $scale = [math]::Min($Width / $image.Width, $Height / $image.Height)
                $w = [math]::Max(1, [int]($image.Width * $scale))
                $h = [math]::Max(1, [int]($image.Height * $scale))
                $rect = [Drawing.Rectangle]::new($X + ($Width - $w) / 2, $Y + ($Height - $h) / 2, $w, $h)
                $Canvas.DrawImage($image, $rect, 0, 0, $image.Width, $image.Height, [Drawing.GraphicsUnit]::Pixel)
            } finally { $image.Dispose() }
        } finally { $stream.Dispose() }
    } catch {
        Stop-Session invalid_capture "Cannot read '$($Tile.path)': $($_.Exception.Message)"
    }
}

function Write-SceneSheet($File, $Tiles, [int]$Columns, [int]$Width, [int]$Height, [int]$Gap = 0) {
    $unit = [int][math]::Clamp($Width / 32, 12, 26)
    $header = 4 * $unit
    $rows = [int][math]::Ceiling($Tiles.Count / $Columns)
    $bitmap = [Drawing.Bitmap]::new(($Width + $Gap) * $Columns + $Gap, ($Height + $header + $Gap) * $rows + $Gap)
    $canvas = [Drawing.Graphics]::FromImage($bitmap)
    $title = [Drawing.Font]::new('Segoe UI', 1.2 * $unit, [Drawing.FontStyle]::Bold, [Drawing.GraphicsUnit]::Pixel)
    $small = [Drawing.Font]::new('Segoe UI', $unit, [Drawing.GraphicsUnit]::Pixel)
    $line = [Drawing.StringFormat]::new()
    $panel = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(29, 40, 54))
    try {
        $canvas.Clear([Drawing.Color]::FromArgb(14, 21, 30))
        $canvas.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
        $canvas.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $line.FormatFlags = [Drawing.StringFormatFlags]::NoWrap
        $line.Trimming = [Drawing.StringTrimming]::EllipsisCharacter
        for ($i = 0; $i -lt $Tiles.Count; $i++) {
            $tile = $Tiles[$i]
            $x = $Gap + ($i % $Columns) * ($Width + $Gap)
            $y = $Gap + [int][math]::Floor($i / $Columns) * ($Height + $header + $Gap)
            $canvas.FillRectangle($panel, $x, $y, $Width, $header)
            $ink = if ($tile.before) { [Drawing.Brushes]::LightSkyBlue } else { [Drawing.Brushes]::Aquamarine }
            $area = [Drawing.RectangleF]::new($x + $unit, $y + $unit * .4, $Width - 2 * $unit, $unit * 2)
            $canvas.DrawString($tile.title, $title, $ink, $area, $line)
            $area.Y += 1.65 * $unit
            $canvas.DrawString($tile.detail, $small, [Drawing.Brushes]::LightGray, $area, $line)
            Draw-CaptureImage $canvas $tile $x ($y + $header) $Width $Height
        }
        $bitmap.Save($File, [Drawing.Imaging.ImageFormat]::Png)
    } finally {
        $panel.Dispose()
        $line.Dispose()
        $small.Dispose()
        $title.Dispose()
        $canvas.Dispose()
        $bitmap.Dispose()
    }
}

function New-SceneContactSheet($Manifest, $Output) {
    $tiles = @(foreach ($shot in $Manifest.captures) {
        $lens = if ($shot.projection -eq 'perspective') { "$($shot.fov_deg)°" } else { "$($shot.ortho_height) m" }
        @{
            title = if ($shot.name) { "$($shot.name)   /   $($shot.camera)" } else { $shot.camera }
            detail = "$($shot.projection)    ·    $lens"
            path = [IO.Path]::Combine($Output, $shot.file)
            sha256 = $shot.sha256
            size = $Manifest.resolution
        }
    })
    $count = $tiles.Count
    $columns = if ($count -le 3) { $count } else { [int][math]::Ceiling([math]::Sqrt($count)) }
    $w, $h = $Manifest.resolution
    $limit = [math]::Min(560, [int](7000 / $columns))
    $scale = [math]::Min($limit / $w, $limit * .75 / $h)
    $width = [math]::Max(192, [int]($w * $scale))
    $height = [math]::Max(1, [int]($h * $scale))
    Write-SceneSheet (Join-Path $Output 'ContactSheet.png') $tiles $columns $width $height 12
}
