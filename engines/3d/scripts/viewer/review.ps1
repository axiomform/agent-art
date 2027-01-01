# IDs are case-sensitive and need not be usable Windows filenames. Keep the
# original ID in the manifest and allocate each flat PNG name independently.
function Get-SceneImageName([string] $Id, $Used) {
    $stem = ($Id -replace '[^\p{L}\p{Nd}_.-]+', '_').Trim('.')
    if ($stem.Length -gt 80) { $stem = $stem.Substring(0, 80) }
    if (!$stem -or $stem -match '^(con|prn|aux|nul|com\d|lpt\d)(\.|$)' -or $stem -eq 'ContactSheet') {
        $stem = "view-$stem"
    }
    $name = "$stem.png"
    for ($i = 2; !$Used.Add($name); ++$i) { $name = "$stem-$i.png" }
    $name
}

function New-SceneCapture($Options, $Scene, $Work, $Output) {
    $doc = $Scene.metadata
    $view = $doc.view
    if ($Options.AllCameras -and $Options.ContainsKey('Camera')) {
        Stop-Session invalid_argument 'Choose -Camera or -AllCameras.'
    }
    if ($Options.AllCameras) {
        if (!$view.cameras.Count) { Stop-Session invalid_argument 'No named cameras in this scene.' }
        $ids = @($view.cameras.id)
    } else {
        $id = $Options.Camera ?? $view.default_camera
        if (!$id) { Stop-Session invalid_argument 'Specify -Camera, -AllCameras or view.default_camera.' }
        Assert-SceneCameraId $view $id
        $ids = @($id)
    }
    $size = $view.reference_size ?? @(1920, 1080)
    if ($Options.ContainsKey('Width') -or $Options.ContainsKey('Height')) {
        if ($Options.Width -notmatch '^[1-9][0-9]{0,3}$' -or $Options.Height -notmatch '^[1-9][0-9]{0,3}$') {
            Stop-Session invalid_argument 'Supply both -Width and -Height as positive integers.'
        }
        $size = [int]$Options.Width, [int]$Options.Height
    }
    if ($size[0] -gt 8192 -or $size[1] -gt 8192 -or $size[0] * $size[1] -gt 16777216) {
        Stop-Session invalid_argument 'Capture up to 8192 pixels per side and 16777216 pixels total.'
    }
    $background = ($Options.Background ?? 'slate').ToLowerInvariant()
    $mode = ($Options.Mode ?? 'original').ToLowerInvariant()
    if ($background -notin 'slate','light','black','transparent') {
        Stop-Session invalid_argument 'Expected -Background slate, light, black or transparent.'
    }
    if ($mode -notin 'original','clay','wire') { Stop-Session invalid_argument 'Expected -Mode original, clay or wire.' }
    $viewer = [IO.Path]::GetFullPath("$PSScriptRoot/../../viewer")
    $nodeExecutable = Get-Command node -CommandType Application -ErrorAction Ignore | Select-Object -First 1
    if (!$nodeExecutable -or ![IO.File]::Exists("$viewer/node_modules/playwright-core/package.json")) {
        Stop-Session capture_unavailable "Scene capture requires Node.js 22.14+ and Playwright. Run npm ci --prefix ""$viewer"" --omit=dev."
    }

    # Only pass the registered immutable bytes and public manifest to the
    # browser. Never read the layout or live session indexes between cameras.
    [IO.File]::WriteAllBytes("$Work/model.json", $Scene.routes['model.json'][1])
    $digests = @{}
    foreach ($item in $Scene.sources.Values) {
        $file = Join-Path $Work ($item.route + 'Model.glb')
        [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($file))
        [IO.File]::WriteAllBytes($file, $item.bytes)
        $stream = [IO.MemoryStream]::new($item.bytes, $false)
        try { $digests[$item.public.path] = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
        finally { $stream.Dispose() }
    }
    $used = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    $request = [ordered]@{
        schema_version = 1
        scene = $doc.name
        scene_sha256 = $Scene.hash
        status = $Scene.status
        created_utc = Get-UtcTimestamp
        resolution = $size
        background = $background
        mode = $mode
        lighting = $view.lighting ?? 'studio'
        floor = [bool]$view.floor -and $background -ne 'black'
        hidden_nodes = @(foreach ($node in $doc.nodes) { if ($node.visible -eq $false) { $node.id } })
        assets = @(foreach ($key in $Scene.document.assets.psbase.Keys) {
            $asset = $doc.assets[$key]
            [ordered]@{ id = $key; revision = $asset.meta.revision; sha256 = $digests[$asset.path] }
        })
        captures = @(foreach ($id in $ids) {
            [ordered]@{ camera = $id; file = Get-SceneImageName $id $used }
        })
    }
    Write-JsonFile "$Work/request.json" $request
    $PSNativeCommandUseErrorActionPreference = $false
    $diagnostic = & $nodeExecutable.Source "$viewer/capture.mjs" $Work $Output 2>&1
    if ($LASTEXITCODE) { Stop-Session capture_failed ($diagnostic -join [Environment]::NewLine) }
    $manifest = Read-JsonFile "$Output/Capture.json"
    New-SceneContactSheet $manifest $Output
    $manifest
}

# Publish only complete reviews. Never replace files from an earlier review or
# remove a caller-owned directory when a capture or comparison fails.
function New-SceneReview($Action, $Options, $Scene) {
    if (!$Options.OutputDirectory) { Stop-Session invalid_argument "scene $Action requires -OutputDirectory." }
    $destination = Get-LocalPath $Options.OutputDirectory
    $parent = [IO.Path]::GetDirectoryName($destination)
    if (!$parent -or [IO.File]::Exists($destination)) {
        Stop-Session invalid_argument 'Supply a new or empty -OutputDirectory.'
    }
    if ([IO.Directory]::Exists($destination)) {
        Assert-PlainItem $destination
        if ([IO.Directory]::GetFileSystemEntries($destination).Length) {
            Stop-Session invalid_argument "Output directory is not empty: '$destination'."
        }
    }
    $work = New-PlainDirectory (Join-Path $parent ('.agent-art-' + (New-SessionId)))
    try {
        $output = New-PlainDirectory (Join-Path $work 'output')
        $result = [ordered]@{ ok = $true; command = $Action; output_directory = $destination }
        if ($Action -eq 'capture') {
            $manifest = New-SceneCapture $Options $Scene $work $output
            $result.manifest = Join-Path $destination 'Capture.json'
            $result.contact_sheet = Join-Path $destination 'ContactSheet.png'
            $result.status = $manifest.status
            $result.scene = $manifest.scene
            $result.resolution = $manifest.resolution
            $result.captures = $manifest.captures
        } else {
            $before = Get-LocalPath $Options.SessionPath
            $after = Get-LocalPath $Options.First
            $manifest = Compare-SceneCaptures $before $after $output
            $result.manifest = Join-Path $destination 'Compare.json'
            $result.report = Join-Path $destination 'Report.html'
            $result.comparisons = $manifest.comparisons
        }
        if ([IO.Directory]::Exists($destination)) {
            foreach ($file in [IO.Directory]::GetFiles($output)) {
                [IO.File]::Move($file, (Join-Path $destination ([IO.Path]::GetFileName($file))))
            }
        } else {
            [IO.Directory]::Move($output, $destination)
        }
        $result
    } finally {
        if ([IO.Path]::GetDirectoryName($work) -ceq $parent -and [IO.Path]::GetFileName($work) -cmatch '^\.agent-art-[a-f0-9]{32}$') {
            [IO.Directory]::Delete($work, $true)
        }
    }
}
