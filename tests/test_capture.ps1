#Requires -Version 7.0
# End-to-end review of the shipped viewer with a real browser, independent of Blender.
$ErrorActionPreference = 'Stop'
$aa = Join-Path $PSScriptRoot '../scripts/agent-art.ps1'
$build = [IO.Path]::GetFullPath("$PSScriptRoot/../Build")
$temp = Join-Path $build "CaptureTest-$([guid]::NewGuid().ToString('N'))"

function Write-TriangleGlb($Path) {
    # One triangle across the centre of the reference frame, with clear corners.
    $json = @'
{
  "asset":{"version":"2.0"},"scene":0,"scenes":[{"nodes":[0]}],"nodes":[{"mesh":0}],
  "meshes":[{"primitives":[{"attributes":{"POSITION":0}}]}],
  "accessors":[{"bufferView":0,"componentType":5126,"count":3,"type":"VEC3","min":[-1,-1,0],"max":[1,1,0]}],
  "bufferViews":[{"buffer":0,"byteLength":36}],"buffers":[{"byteLength":36}]
}
'@
    $json = $json.PadRight(4 * [math]::Ceiling($json.Length / 4))
    $writer = [IO.BinaryWriter]::new([IO.File]::Create($Path))
    try {
        $writer.Write(0x46546c67) # glTF
        $writer.Write(2)
        $writer.Write(12 + 8 + $json.Length + 8 + 36)
        $writer.Write($json.Length)
        $writer.Write(0x4e4f534a) # JSON
        $writer.Write([Text.Encoding]::ASCII.GetBytes($json))
        $writer.Write(36)
        $writer.Write(0x004e4942) # BIN
        foreach ($n in -1,-1,0, 1,-1,0, 0,1,0) { $writer.Write([single]$n) }
    } finally { $writer.Dispose() }
}

function Invoke-ReviewTest($Action, $Directory) {
    $result = & $aa scene $Action @args -OutputDirectory $Directory -Json | ConvertFrom-Json
    if ($LASTEXITCODE -or !$result.ok -or $result.command -ne $Action) {
        throw "Failed scene $Action $args. $($result.error)"
    }
    $manifest = 'Capture.json'
    Get-Content -LiteralPath (Join-Path $Directory $manifest) -Raw | ConvertFrom-Json
}

function Test-ReviewError($Code) {
    $result = & $aa scene @args -OutputDirectory "$temp/rejected" -Json | ConvertFrom-Json
    if (!$LASTEXITCODE -or $result.ok -or $result.code -ne $Code -or
        (Test-Path -LiteralPath "$temp/rejected/Capture.json")) {
        throw "Expected $Code for scene $args. Got $result."
    }
}


try {
    $null = [IO.Directory]::CreateDirectory($temp)
    Write-TriangleGlb "$temp/triangle.glb"
    $sceneFile = Join-Path $temp 'Test 布局.scene.json'
    $front = @{ id = 'Front'; target = @(0,0,0); yaw_deg = 0; pitch_deg = 0; distance = 4 }
    $ortho = @{ id = 'front'; target = @(0,0,0); position = @(0,0,-4); projection = 'orthographic'; ortho_height = 4 }
    $special = $front.Clone()
    $special.id = '../视角 #1'
    $special.name = '<script>alert(1)</script>'
    $reserved = $front.Clone()
    $reserved.id = 'ContactSheet'
    $scene = @{
        schema_version = 1
        assets = @{ triangle = @{ path = 'triangle.glb' } }
        nodes = @(@{ id = 'marker'; asset = 'triangle' }, @{ id = 'hidden'; asset = 'triangle'; visible = $false })
        view = @{
            projection = 'perspective'; fov_deg = 45; reference_size = @(320,240)
            cameras = @($ortho, $front, $special, $reserved); default_camera = 'Front'
        }
    }
    $scene | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $sceneFile
    Test-ReviewError invalid_argument capture $sceneFile -Camera FRONT
    Test-ReviewError invalid_argument capture $sceneFile -Camera Front -AllCameras
    Test-ReviewError invalid_argument capture $sceneFile -Width 320
    Test-ReviewError invalid_argument capture $sceneFile -Width 8192 -Height 8192
    Test-ReviewError invalid_argument capture $sceneFile -Mode invalid

    $before = Invoke-ReviewTest capture "$temp/before" $sceneFile -AllCameras
    if ($before.schema_version -ne 1 -or $before.captures.Count -ne 4 -or ($before.resolution -join 'x') -ne '320x240' -or
        $before.assets[0].sha256 -ne (Get-FileHash -LiteralPath "$temp/triangle.glb").Hash -or
        !$before.scene_sha256 -or !$before.viewer_sha256 -or !$before.renderer -or
        $before.hidden_nodes.Count -ne 1 -or $before.hidden_nodes[0] -ne 'hidden' -or
        $before.captures[0].ortho_height -ne 4 -or $before.captures[1].fov_deg -ne 45 -or
        $before.captures[1].position[2] -ne -4 -or !(Test-Path -LiteralPath "$temp/before/ContactSheet.png")) {
        throw 'Missing capture metadata, inherited camera settings or contact sheet.'
    }
    $names = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($item in $before.captures) {
        if (!$names.Add($item.file) -or $item.file -eq 'ContactSheet.png' -or $item.file -match '[/\\:]' -or
            $item.sha256 -ne (Get-FileHash -LiteralPath "$temp/before/$($item.file)").Hash) {
            throw "Invalid capture filename or digest for '$($item.camera)'."
        }
    }
    $one = Invoke-ReviewTest capture "$temp/default" $sceneFile
    if ($one.captures.Count -ne 1 -or $one.captures[0].camera -cne 'Front' -or
        $one.captures[0].sha256 -ne $before.captures[1].sha256) {
        throw 'The default view changed when rendered after an orthographic camera.'
    }
    $custom = Invoke-ReviewTest capture "$temp/custom" $sceneFile -Camera front -Width 384 -Height 216 -Background transparent -Mode clay
    $image = [Drawing.Bitmap]::new("$temp/custom/$($custom.captures[0].file)")
    try {
        # At 54 px/m the triangle spans rows 54 to 161 and widens towards the bottom.
        if ($custom.captures[0].camera -cne 'front' -or $custom.mode -ne 'clay' -or $custom.background -ne 'transparent' -or
            $image.Width -ne 384 -or $image.Height -ne 216 -or $image.GetPixel(192,108).A -ne 255 -or
            $image.GetPixel(220,76).A -or $image.GetPixel(220,140).A -ne 255 -or $image.GetPixel(192,165).A) {
            throw 'Expected a centred opaque triangle with a transparent background at the requested resolution.'
        }
    } finally { $image.Dispose() }

    # Interleave an edit precisely between resolution and rendering. The
    # batch must not open the live files again, even for the first camera.
    & {
        $scripts = Join-Path $PSScriptRoot '../scripts'
        . "$scripts/sessions/storage.ps1"
        foreach ($script in 'model','scene','images','review') { . "$scripts/viewer/$script.ps1" }
        $snapshot = Read-ViewerScene $sceneFile (Get-SceneId $sceneFile)
        $glb = Join-Path $temp 'triangle.glb'
        $original = [IO.File]::ReadAllBytes($glb)
        try {
            [IO.File]::WriteAllText($sceneFile, '{}')
            [IO.File]::WriteAllText($glb, 'asset being replaced')
            $options = @{ AllCameras = $true; OutputDirectory = "$temp/frozen" }
            $result = New-SceneReview capture $options $snapshot
            $frozen = Read-JsonFile $result.manifest
            if ($frozen.scene_sha256 -ne $before.scene_sha256 -or
                $frozen.assets[0].sha256 -ne $before.assets[0].sha256 -or
                ($frozen.captures.sha256 -join ',') -ne ($before.captures.sha256 -join ',')) {
                throw 'A concurrent edit changed the captured layout, asset or frames.'
            }
        } finally {
            [IO.File]::WriteAllBytes($glb, $original)
            $scene | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $sceneFile
        }
    }

    Write-Host 'Verified named, default and batch scene captures, frozen assets, pixel output and rejected inputs.'
} finally {
    if ([IO.Directory]::Exists($temp) -and [IO.Path]::GetDirectoryName($temp) -eq $build -and
        [IO.Path]::GetFileName($temp) -match '^CaptureTest-[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $temp -Recurse -Force
    }
}
