#Requires -Version 7.0
param([string] $BlenderPath)

$ErrorActionPreference = 'Stop'
$aa = Join-Path $PSScriptRoot '../scripts/agent-art.ps1'
$temp = Join-Path ([IO.Path]::GetTempPath()) "AgentArt-Viewer-$([guid]::NewGuid().ToString('N'))"
$processes = [Collections.Generic.List[Diagnostics.Process]]::new()

function Invoke-ViewerTestCommand {
    $result = & $aa @args -Json | ConvertFrom-Json
    if ($LASTEXITCODE -or !$result.ok) { throw "Failed $args. $($result.error)" }
    if ($result.command -eq 'view') {
        if ($result.process_id -notin $processes.Id) {
            $processes.Add([Diagnostics.Process]::GetProcessById($result.process_id))
        }
        if ($result.url -cnotmatch '^http://127\.0\.0\.1:\d+/[0-9a-f]{32}/(#camera=\S+)?$' -or $result.idle_seconds -le 0) {
            throw "Invalid viewer endpoint $($result.url)."
        }
    }
    $result
}

function Test-ViewError($Code) {
    Test-ViewerCommandError $Code view @args
}

function Test-ViewerCommandError($Code) {
    $result = & $aa @args -Json | ConvertFrom-Json
    if (!$LASTEXITCODE -or $result.ok -or $result.code -ne $Code -or $result.url) {
        throw "Expected $Code for $args. Got $result."
    }
}

function Read-ViewerResource($Viewer, $File, $Status = 200, $Method = 'GET') {
    $response = Invoke-WebRequest -Uri ($Viewer.url + $File) -Method $Method -NoProxy -SkipHttpErrorCheck -TimeoutSec 5
    if ($response.StatusCode -ne $Status) { throw "$Method $File returned $($response.StatusCode)." }
    $response
}

function Test-ViewerBytes($Viewer, $Name, $File) {
    $response = Read-ViewerResource $Viewer $Name
    $stream = [IO.MemoryStream]::new($response.Content)
    try {
        if ((Get-FileHash -InputStream $stream).Hash -ne (Get-FileHash -LiteralPath $File).Hash) {
            throw "Wrong artifact for $Name."
        }
    } finally { $stream.Dispose() }
}

try {
    $piece = Invoke-ViewerTestCommand session new "巡夜 'A'" -Root $temp -Recipe "$PSScriptRoot/crystal_sword.py" -Entry sword
    $session = $piece.session_path
    Test-ViewError not_found $session
    $first = Invoke-ViewerTestCommand session build $session -Size 128 -Message '蓝晶' -BlenderPath $BlenderPath
    $one = Invoke-ViewerTestCommand view $session
    $before = (Read-ViewerResource $one 'state.json').Content | ConvertFrom-Json
    if (!$one.live -or $before.current -ne 1 -or $before.status -ne 'ready' -or
        $before.revisions.Count -ne 1 -or $before.revisions[0].message -cne '蓝晶') {
        throw 'The initial live session did not expose one committed revision.'
    }
    $null = Read-ViewerResource $one 'revisions/2/Model.glb' 404
    $second = Invoke-ViewerTestCommand session build $session -Variant Ice -Message 'Ice' -BlenderPath $BlenderPath
    $index = (Read-ViewerResource $one 'state.json').Content
    if ($index -match 'import_root|sha256|model\.py|Brief\.md|diagnostics|attempts/|environment') {
        throw 'The viewer exposed private session data.'
    }
    $after = $index | ConvertFrom-Json
    if ($after.current -ne 2 -or $after.revisions.Count -ne 2 -or $after.revisions[1].parent -ne 1 -or
        $after.revisions[1].message -cne 'Ice' -or $after.session_id -ne $piece.id) {
        throw 'The live viewer missed a commit.'
    }
    Test-ViewerBytes $one 'Model.glb' $second.artifacts.glb
    Test-ViewerBytes $one 'revisions/1/Model.glb' $first.artifacts.glb
    Test-ViewerBytes $one 'revisions/2/Preview.png' $second.artifacts.preview
    $ice = (Read-ViewerResource $one 'revisions/2/model.json').Content | ConvertFrom-Json
    if ($ice.variant -cne 'Ice' -or $ice.revision -ne 2 -or $ice.mounts[0].name -ne 'Grip') {
        throw 'Lost the selected colorway or mount metadata.'
    }
    $again = Invoke-ViewerTestCommand view $session
    if ($again.url -cne $one.url -or $again.process_id -ne $one.process_id -or $again.revision -ne 2) {
        throw 'Repeated view should reuse the live listener and report the new current revision.'
    }
    $two = Invoke-ViewerTestCommand view $session -Revision 2
    $null = Invoke-ViewerTestCommand session restore $session 1
    $restored = (Read-ViewerResource $one 'state.json').Content | ConvertFrom-Json
    if ($one.name -cne "巡夜 'A'" -or $restored.current -ne 1 -or $restored.revisions.Count -ne 2 -or
        $two.live -or $two.revision -ne 2 -or $one.url -eq $two.url) {
        throw 'Lost the Unicode name, restored baseline or pinned revision.'
    }
    $null = Read-ViewerResource $two 'state.json' 404
    $null = Read-ViewerResource $two 'revisions/1/Model.glb' 404
    $failed = & $aa session build $session -Variant NoSuchVariant -BlenderPath $BlenderPath -Json | ConvertFrom-Json
    $failure = (Read-ViewerResource $one 'state.json').Content | ConvertFrom-Json
    if (!$LASTEXITCODE -or $failed.ok -or $failure.status -ne 'failed' -or $failure.current -ne 1 -or
        $failure.revisions.Count -ne 2) { throw 'Failed build changed the preview or was not reported.' }
    Test-ViewerBytes $one 'Model.glb' $first.artifacts.glb
    Test-ViewerBytes $two 'Model.glb' $second.artifacts.glb
    Test-ViewerBytes $two 'Preview.png' $second.artifacts.preview
    $info = (Read-ViewerResource $one 'model.json').Content | ConvertFrom-Json
    if (!$info.triangles -or !$info.preview -or $info.revision -ne 1 -or !$info.dimensions.height -or
        !$info.live -or !$info.textures.BaseColor -or $info.textures.BaseColor -eq $ice.textures.BaseColor) {
        throw 'Missing preview metadata.'
    }
    foreach ($resource in '', 'style.css', 'viewer.js') {
        $response = Read-ViewerResource $one $resource
        if (!$response.RawContentLength -or !$response.Headers['Content-Security-Policy']) {
            throw "Missing or empty viewer resource $resource."
        }
    }
    $null = Read-ViewerResource $one 'model.json' 200 HEAD
    $null = Read-ViewerResource $one 'Model.glb' 405 POST
    foreach ($resource in 'Session.json','Revision.json','Report.json','Brief.md','model.py','other.glb',
        'revisions/1/model.py','revisions/2/Brief.md','revisions/2/Report.json','revisions/1/Revision.json',
        'revisions/0/Model.glb','revisions/3/Model.glb','revisions/01/Model.glb','state.json?path=model.py') {
        $null = Read-ViewerResource $one $resource 404
    }
    # Corrupt only the disposable index, simulating a lost or replaced workspace.
    $manifest = Join-Path $session 'Session.json'
    $original = [IO.File]::ReadAllText($manifest)
    [IO.File]::WriteAllText($manifest, $original.Replace($piece.id, [guid]::NewGuid().ToString('N')))
    $null = Read-ViewerResource $one 'state.json' 503
    [IO.File]::WriteAllText($manifest, $original)
    Test-ViewerBytes $one 'revisions/2/Model.glb' $second.artifacts.glb
    if ([IO.File]::ReadAllText($manifest) -cne $original) { throw 'Browsing history modified the session.' }
    Test-ViewError not_found $session -Revision 99
    Test-ViewError invalid_argument $session -Revision 0
    Test-ViewError invalid_argument $session -Glb
    Test-ViewError invalid_argument $session -Camera side
    Test-ViewError invalid_argument $piece.source
    $copy = [IO.Directory]::CreateDirectory("$temp/目录 'B'").FullName
    $file = Join-Path $copy 'Model.glb'
    $report = Join-Path $copy 'Report.json'
    [IO.File]::WriteAllBytes($file, [IO.File]::ReadAllBytes($first.artifacts.glb))
    $raw = Invoke-ViewerTestCommand view $file
    $null = Read-ViewerResource $raw 'state.json' 404
    Test-ViewerBytes $raw 'Model.glb' $file
    $null = Read-ViewerResource $raw 'Preview.png' 404
    Test-ViewError not_found $copy
    $data = Get-Content -LiteralPath $first.artifacts.report -Raw | ConvertFrom-Json
    $data.artifacts.preview = $null
    $data | ConvertTo-Json -Depth 30 | Set-Content -LiteralPath $report
    $exported = Invoke-ViewerTestCommand view $copy
    Test-ViewError invalid_argument $copy -Revision 1
    # Mix two working sessions, pinned revisions, an export and a standalone GLB.
    $sceneFile = Join-Path $temp '布局.scene.json'
    $rawFile = Join-Path $temp 'standalone.glb'
    [IO.File]::Copy($file, $rawFile)
    $workspace = [IO.Path]::GetFileName($session)
    $other = Join-Path $temp 'other-session'
    $null = Invoke-ViewerTestCommand session save $session -Revision 1 -OutputDirectory $other
    $scene = @{
        schema_version = 1
        assets = @{
            main = @{ path = $workspace }
            keys = @{ path = $workspace; revision = 2 }
            same = @{ path = "./$workspace"; revision = 1 }
            desk = @{ path = [IO.Path]::GetFileName($copy) }
            lamp = @{ path = 'standalone.glb' }
            other = @{ path = 'other-session' }
        }
        nodes = @(
            @{ id = 'light'; asset = 'lamp'; parent = 'sword'; parent_mount = 'Grip' }
            @{ id = 'group'; position = @(1, 0.5, -2); yaw_deg = -90; scale = 1.5 }
            @{ id = 'sword'; asset = 'main'; parent = 'group' }
            @{ id = 'copy'; asset = 'main'; parent = 'group'; visible = $false }
            @{ id = 'ice'; asset = 'keys' }
            @{ id = 'table'; asset = 'desk' }
            @{ id = 'other-sword'; asset = 'other' }
        )
        guides = @(
            @{ id = 'reach'; type = 'circle'; center = @(0, 0.5, -1); radius = 6 }
            @{ id = 'span'; type = 'distance'; name = '间距'; from = @(1, 2, 3); to = @(1, 2, 4) }
        )
        view = @{ floor = $false; lighting = 'warm'; projection = 'perspective'; fov_deg = 47.5 }
    }
    function Write-TestScene { $scene | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $sceneFile }
    $front = @{ id = 'front'; target = @(0,0,0); yaw_deg = 21.5; pitch_deg = 50; distance = 8.5 }
    $top = @{
        id = '俯视 #1 & +'; name = 'Top'; projection = 'orthographic'; ortho_height = 4
        target = @(0,0,0); position = @(0,8,0)
    }
    $scene.view.cameras = @($front, $top)
    $scene.view.reference_size = @(1600, 900)
    $scene.view.default_camera = 'front'
    Write-TestScene
    $summary = Invoke-ViewerTestCommand scene validate $sceneFile
    $list = Invoke-ViewerTestCommand scene cameras $sceneFile
    if ($summary.camera_count -ne 2 -or $summary.asset_count -ne 6 -or $summary.node_count -ne 7 -or
        $summary.guide_count -ne 2 -or $summary.source_sha256 -cne (Get-FileHash -LiteralPath $sceneFile).Hash -or
        $summary.process_id -or $list.url -or $list.default_camera -cne 'front' -or
        $list.projection -ne 'perspective' -or $list.fov_deg -ne 47.5 -or $list.cameras.Count -ne 2 -or
        $list.cameras[1].id -cne $top.id -or $list.cameras[0].pitch_deg -ne 50 -or $list.reference_size[0] -ne 1600) {
        throw 'Scene inspection lost camera data or started a viewer.'
    }
    Test-ViewerCommandError invalid_argument scene cameras $sceneFile -Camera front
    Test-ViewerCommandError invalid_argument scene validate $file
    Test-ViewError invalid_argument $sceneFile -Camera FRONT
    $opened = Invoke-ViewerTestCommand view $sceneFile -Camera $top.id
    $assembly = Invoke-ViewerTestCommand view $sceneFile
    $switched = Invoke-ViewerTestCommand view $sceneFile -Camera front
    if ($opened.process_id -ne $assembly.process_id -or $switched.process_id -ne $assembly.process_id -or
        $opened.url -cne ($assembly.url + '#camera=' + [uri]::EscapeDataString($top.id)) -or
        $switched.url -cne ($assembly.url + '#camera=front')) {
        throw 'Camera selection changed the listener, leaked to its receipt or lost an encoded ID.'
    }
    $json = (Read-ViewerResource $assembly 'model.json').Content
    $public = $json | ConvertFrom-Json
    $assets = $public.assets
    if (!$assembly.live -or $assembly.kind -ne 'scene' -or $assembly.name -cne '布局' -or $public.kind -ne 'scene' -or
        !$public.live -or !$public.scene_id -or !$public.version -or $public.nodes.Count -ne 7 -or
        $public.source_sha256 -cne $summary.source_sha256 -or $public.guides[1].name -cne '间距' -or
        $public.guides[0].radius -ne 6 -or $public.guides[0].center[2] -ne -1 -or
        $public.view.cameras[1].ortho_height -ne 4 -or $public.view.reference_size[1] -ne 900 -or
        $public.view.default_camera -cne 'front' -or $public.view.cameras[0].distance -ne 8.5 -or
        $public.view.projection -cne 'perspective' -or $public.view.fov_deg -ne 47.5 -or $public.nodes[0].parent_mount -ne 'Grip' -or
        $public.nodes[1].yaw_deg -ne -90 -or $public.nodes[3].visible -or $public.view.lighting -ne 'warm' -or
        $assets.main.meta.revision -ne 1 -or $assets.keys.meta.revision -ne 2 -or $assets.keys.meta.preview -or
        $assets.main.path -cne $assets.same.path -or $assets.main.path -cnotmatch '^\./assets/[0-9]+/$' -or
        $json.Contains($workspace) -or $json.Contains('standalone.glb') -or $json.Contains($piece.id)) {
        throw "Unexpected resolved scene: $json."
    }
    Test-ViewerBytes $assembly ($assets.main.path + 'Model.glb') $first.artifacts.glb
    Test-ViewerBytes $assembly ($assets.keys.path + 'Model.glb') $second.artifacts.glb
    Test-ViewerBytes $assembly ($assets.desk.path + 'Model.glb') $file
    Test-ViewerBytes $assembly ($assets.lamp.path + 'Model.glb') $rawFile
    foreach ($resource in 'Model.glb','state.json?raw','standalone.glb','assets/0/Preview.png','assets/0/Report.json',
        'assets/0/Model.glb?raw','assets/999/Model.glb','assets/0/model.glb') {
        $null = Read-ViewerResource $assembly $resource 404
    }
    function Read-SceneState { (Read-ViewerResource $assembly 'state.json').Content | ConvertFrom-Json }
    function Read-SceneManifest { (Read-ViewerResource $assembly 'model.json').Content | ConvertFrom-Json }
    $state = Read-SceneState
    if ($state.scene_id -cne $public.scene_id -or $state.version -cne $public.version -or
        $state.status -ne 'failed' -or !$state.message -or $state.process_id -ne $assembly.process_id) {
        throw 'Scene did not report the failed build on the followed session.'
    }
    # A patch targets IDs in the source document, including groups and mounted instances.
    $patchFile = Join-Path $temp 'Layout.patch.json'
    $patch = @{
        schema_version = 1; source_sha256 = $public.source_sha256.ToLowerInvariant()
        changes = @(
            @{ id = 'group'; rotation_deg = @(12, -45, 7); scale = @(1.2, 1, 0.7) }
            @{ id = 'light'; position = @(0, 0.1, 2) }
        )
    }
    $patch | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $patchFile
    Test-ViewerCommandError invalid_argument scene apply $sceneFile
    Test-ViewerCommandError invalid_argument scene validate $sceneFile -Patch $patchFile
    $applied = Invoke-ViewerTestCommand scene apply $sceneFile -Patch $patchFile
    $changed = Read-SceneManifest
    $source = Get-Content -LiteralPath $sceneFile -Raw | ConvertFrom-Json -AsHashtable
    if ($applied.changed_count -ne 2 -or $applied.source_sha256 -cne $changed.source_sha256 -or
        $changed.source_sha256 -ceq $public.source_sha256 -or $changed.nodes[1].rotation_deg[1] -ne -45 -or
        $changed.nodes[1].scale[2] -ne 0.7 -or $source.nodes[1].Contains('yaw_deg') -or
        $source.nodes[1].position[1] -ne 0.5 -or $source.nodes[0].position[2] -ne 2 -or
        $source.nodes[0].parent_mount -cne 'Grip' -or $source.assets.main.path -cne $workspace -or
        $source.assets.keys.revision -ne 2 -or $source.view.cameras[1].id -cne $top.id -or
        $source.guides[1].to[2] -ne 4 -or $changed.assets.main.path -cne $assets.main.path) {
        throw 'Layout patch failed to preserve the complete source and reload the edited transforms.'
    }
    Test-ViewerCommandError scene_changed scene apply $sceneFile -Patch $patchFile
    $patch.source_sha256 = $applied.source_sha256
    foreach ($bad in @(
        @{ id = 'group'; position = @(0,0,0) }, @{ id = 'LIGHT'; scale = 1 }, @{ id = 'light' },
        @{ id = 'light'; asset = 'main' }, @{ id = 'light'; scale = @(1,0,1) },
        @{ id = 'light'; yaw_deg = 0; rotation_deg = @(0,0,0) }
    )) {
        $patch.changes = @(@{ id = 'group'; yaw_deg = 4 }, $bad)
        $patch | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $patchFile
        Test-ViewerCommandError invalid_scene scene apply $sceneFile -Patch $patchFile
    }
    if ((Get-FileHash -LiteralPath $sceneFile).Hash -cne $applied.source_sha256) {
        throw 'A rejected patch modified the scene file.'
    }
    $scene.view = @{ projection = 'orthographic'; cameras = @($top) }
    $scene.nodes[1].yaw_deg = 12
    Write-TestScene
    $state = Read-SceneState
    $edited = Read-SceneManifest
    if ($edited.version -ceq $public.version -or $edited.version -cne $state.version -or
        $edited.view.projection -ne 'orthographic' -or $edited.nodes[1].yaw_deg -ne 12 -or
        $edited.view.cameras -isnot [array] -or $edited.view.cameras.Count -ne 1 -or
        $edited.assets.main.path -cne $assets.main.path -or $edited.assets.lamp.path -cne $assets.lamp.path) {
        throw 'Layout edit failed to reuse unchanged model URLs.'
    }
    Test-ViewError invalid_argument $sceneFile -Camera front
    $null = Invoke-ViewerTestCommand session restore $session 2
    $moved = Read-SceneManifest
    if ($moved.version -ceq $edited.version -or $moved.assets.main.path -cne $assets.keys.path -or
        $moved.assets.same.path -cne $assets.same.path -or $moved.assets.other.meta.revision -ne 1) {
        throw 'Scene missed a restore or changed a pinned dependency.'
    }
    $built = Invoke-ViewerTestCommand session build $other -Variant Ice -BlenderPath $BlenderPath
    $state = Read-SceneState
    $updated = Read-SceneManifest
    if ($updated.version -ceq $moved.version -or $updated.version -cne $state.version -or
        $updated.assets.other.path -ceq $assets.other.path -or $updated.assets.other.meta.revision -ne 2 -or
        $updated.assets.main.path -cne $assets.keys.path) {
        throw 'Scene missed a build on the second session.'
    }
    Test-ViewerBytes $assembly ($assets.other.path + 'Model.glb') $first.artifacts.glb
    Test-ViewerBytes $assembly ($updated.assets.other.path + 'Model.glb') $built.artifacts.glb
    [IO.File]::WriteAllText($sceneFile, '{"broken"')
    $state = Read-SceneState
    if ($state.status -ne 'failed' -or !$state.message -or $state.message.Contains($temp) -or
        $state.version -cne $updated.version -or (Read-SceneManifest).version -cne $updated.version) {
        throw 'Malformed layout discarded the last complete scene or leaked a private path.'
    }
    $null = Invoke-ViewerTestCommand session restore $session 1
    Write-TestScene
    if ((Read-SceneManifest).assets.main.meta.revision -ne 1) { throw 'Scene did not recover after a layout repair.' }
    foreach ($bad in @(
        @{ projection = 'oblique' }, @{ fov_deg = 14 }, @{ fov_deg = 101 }, @{ fov_deg = '45' },
        @{ cameras = $front }, @{ cameras = @($top,$top) }, @{ default_camera = 'missing' },
        @{ reference_size = @(1,2,3) }, @{ reference_size = @(640,0) }, @{ reference_size = @(3.5,4) },
        @{ cameras = @($front) }, @{ cameras = @($top + @{ fov_deg = 40 }) }
    )) {
        $scene.view = $bad
        Write-TestScene
        Test-ViewError invalid_scene $sceneFile
    }
    foreach ($change in @(
        @{ id = ' ' }, @{ name = 12 }, @{ distance = 0 }, @{ yaw_deg = '0' }, @{ pitch_deg = -91 },
        @{ target = @(1,2) }, @{ target = @(0,0,$null) }, @{ position = @(0,2,3) },
        @{ roll_deg = 0 }, @{ projection = 'unknown' }, @{ fov_deg = 101 }, @{ ortho_height = 1 },
        @{ projection = 'orthographic'; ortho_height = 0 }
    )) {
        $entry = $front.Clone()
        foreach ($key in $change.Keys) { $entry[$key] = $change[$key] }
        $scene.view = @{ projection = 'perspective'; cameras = @($entry) }
        Write-TestScene
        Test-ViewerCommandError invalid_scene scene validate $sceneFile
    }
    $scene.view = @{ cameras = @(@{ id = 'duplicate'; ortho_height = 2; target = @(1,2,3); position = @(1,2,3) }) }
    Write-TestScene
    Test-ViewerCommandError invalid_scene scene cameras $sceneFile
    if ((Read-SceneState).status -ne 'failed' -or (Read-SceneManifest).view.cameras[0].id -cne $top.id) {
        throw 'An invalid camera replaced the last complete scene.'
    }
    $scene.view = @{}
    Test-ViewError invalid_argument $sceneFile -Revision 1
    $circle = $scene.guides[0]
    foreach ($bad in @(
        $circle, @{ id = 'x'; type = 'line' }, @{ id = 'x'; type = 'circle'; center = @(0,0,0); radius = 0 },
        @{ id = 'x'; type = 'distance'; from = @(0,0,0); to = @(0,0,0) },
        @{ id = 'x'; type = 'distance'; from = @(0,0); to = @(1,2,3) }
    )) {
        $scene.guides = @($circle,$bad)
        Write-TestScene
        Test-ViewerCommandError invalid_scene scene validate $sceneFile
    }
    $scene.Remove('guides')
    foreach ($bad in @(
        @{ id = 'sword' }, @{ id = 'other'; asset = 'unknown' }, @{ id = 'other'; parent = 'none' },
        @{ id = 'other'; parent = 'group'; parent_mount = 'Grip' }, @{ id = 'other'; position = @(0, 1) },
        @{ id = 'other'; rotation_deg = @(1,'2',3) }, @{ id = 'other'; scale = @(1,2) },
        @{ id = 'other'; rotation_deg = @(1,2,3); yaw_deg = 4 }, @{ id = 'other'; scale = @(1,2,-3) },
        @{ id = 'other'; scale = 0 }, @{ id = 'other'; yaw_deg = '90' }, @{ id = 'other'; visible = 1 }
    )) {
        $scene.nodes[5] = $bad
        Write-TestScene
        Test-ViewError invalid_scene $sceneFile
    }
    $scene.nodes[5] = @{ id = 'other' }
    $scene.nodes[1].parent = 'light'
    Write-TestScene
    Test-ViewError invalid_scene $sceneFile
    $scene.nodes[1].Remove('parent')
    foreach ($unsafe in '../standalone.glb', $file, 'https://example.org/asset.glb') {
        $scene.assets.lamp.path = $unsafe
        Write-TestScene
        Test-ViewError unsafe_path $sceneFile
    }
    $scene = @{
        schema_version = 1; name = 'Standalone'
        assets = @{ only = @{ path = 'standalone.glb' } }
        nodes = @(@{ id = 'one'; asset = 'only' })
    }
    Write-TestScene
    $minimal = Invoke-ViewerTestCommand view $sceneFile
    $empty = Invoke-ViewerTestCommand scene cameras $sceneFile
    if ($empty.cameras -isnot [array] -or $empty.cameras.Count) { throw 'Expected an empty camera list.' }
    if ($minimal.url -cne $assembly.url -or $minimal.name -cne 'Standalone' -or
        (Read-SceneState).status -ne 'ready') { throw 'Scene did not reuse the listener after layout changes.' }
    $manifest = (Read-ViewerResource $minimal 'model.json').Content | ConvertFrom-Json -AsHashtable
    if ($manifest.name -cne 'Standalone' -or $manifest.view -isnot [Collections.IDictionary] -or
        $manifest.guides -isnot [array] -or $manifest.guides.Count -or
        $manifest.nodes -isnot [array] -or $manifest.nodes[0].Contains('parent') -or
        $manifest.assets.only.meta.mounts -isnot [array] -or $manifest.assets.only.meta.warnings -isnot [array]) {
        throw 'Lost defaults or array shapes for a minimal scene.'
    }
    $patch.source_sha256 = $manifest.source_sha256
    $patch.changes = @(@{ id = 'one'; rotation_deg = @(1,2,3) })
    ConvertTo-Json -InputObject @($patch) -Depth 8 | Set-Content -LiteralPath $patchFile
    Test-ViewerCommandError invalid_scene scene apply $sceneFile -Patch $patchFile
    $patch | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $patchFile
    $patch.source_sha256 = (Invoke-ViewerTestCommand scene apply $sceneFile -Patch $patchFile).source_sha256
    $patch.changes = @(@{ id = 'one'; yaw_deg = 45; scale = 1.25 })
    $patch | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $patchFile
    $null = Invoke-ViewerTestCommand scene apply $sceneFile -Patch $patchFile
    $source = Get-Content -LiteralPath $sceneFile -Raw | ConvertFrom-Json -AsHashtable
    if ($source.Contains('view') -or $source.Contains('guides') -or $source.nodes[0].Contains('rotation_deg') -or
        $source.nodes[0].yaw_deg -ne 45 -or $source.nodes[0].scale -ne 1.25) {
        throw 'Applying a compact transform injected preview defaults or retained the previous rotation.'
    }
    # Replacing a standalone GLB gets a fresh route, and a missing asset
    # leaves the last complete snapshot available to the in-app viewer.
    [IO.File]::WriteAllBytes($rawFile, [IO.File]::ReadAllBytes($second.artifacts.glb))
    [IO.File]::SetLastWriteTimeUtc($rawFile, [DateTime]::UtcNow.AddSeconds(2))
    $replaced = Read-SceneManifest
    if ($replaced.assets.only.path -ceq $manifest.assets.only.path -or $replaced.version -ceq $manifest.version) {
        throw 'Replacing a standalone scene asset reused its old route.'
    }
    [IO.File]::Delete($rawFile)
    Test-ViewError not_found $sceneFile
    Test-ViewerCommandError not_found scene validate $sceneFile
    if ((Read-SceneState).status -ne 'failed') { throw 'Missing asset did not raise a scene warning.' }
    Test-ViewerBytes $assembly ($replaced.assets.only.path + 'Model.glb') $second.artifacts.glb
    Test-ViewerBytes $assembly ($assets.lamp.path + 'Model.glb') $first.artifacts.glb
    $data.artifacts.glb = '../Model.glb'
    $data | ConvertTo-Json -Depth 30 | Set-Content -LiteralPath $report
    Test-ViewError invalid_report $copy
    $data.artifacts.glb = 'Model.glb'
    $data.errors = @('failed inspection')
    $data | ConvertTo-Json -Depth 30 | Set-Content -LiteralPath $report
    Test-ViewError invalid_report $file
    [IO.File]::Delete($report)
    [IO.File]::WriteAllText($file, 'broken')
    Test-ViewError invalid_glb $file
    Test-ViewerBytes $exported 'Model.glb' $first.artifacts.glb
    # Expired listener receipts must not prevent reopening the preview.
    $expired = $processes | Where-Object Id -EQ $one.process_id
    $expired.Kill()
    $expired.WaitForExit()
    $reopened = Invoke-ViewerTestCommand view $session
    if (!$reopened.live -or $reopened.url -eq $one.url -or $reopened.revision -ne 1) { throw 'Stale receipt.' }
    # Only the disposable fixture is damaged. View must check the committed hashes.
    [IO.FileInfo]::new($second.artifacts.glb).IsReadOnly = $false
    [IO.File]::WriteAllText($second.artifacts.glb, 'broken')
    $null = Read-ViewerResource $reopened 'revisions/2/Model.glb' 503
    Test-ViewerBytes $reopened 'Model.glb' $first.artifacts.glb
    [IO.FileInfo]::new($first.artifacts.glb).IsReadOnly = $false
    [IO.File]::WriteAllText($first.artifacts.glb, 'broken')
    Test-ViewError corrupt_revision $session
    Write-Host 'Verified hot reload, history, restore, failure recovery, URL reuse, scenes, layout patches, guides, cameras, pinned snapshots and isolated routes.'
} finally {
    foreach ($process in $processes) {
        if (!$process.HasExited) { $process.Kill(); $process.WaitForExit() }
        $process.Dispose()
    }
    if ([IO.Directory]::Exists($temp) -and [IO.Path]::GetDirectoryName($temp) -eq
        [IO.Path]::TrimEndingDirectorySeparator([IO.Path]::GetTempPath()) -and
        [IO.Path]::GetFileName($temp) -match '^AgentArt-Viewer-[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $temp -Recurse -Force
    }
}
