# Only the resolved manifest and registered GLB snapshots reach the browser.
function Assert-SceneObject($Value, $Fields, $Label) {
    if ($Value -isnot [Collections.IDictionary]) { Stop-Session invalid_scene "Expected an object for $Label." }
    foreach ($field in $Value.psbase.Keys) {
        if ($field -cnotin $Fields) { Stop-Session invalid_scene "Unknown field '$field' in $Label." }
    }
}

function Assert-SceneString($Value, $Label) {
    if ($Value -isnot [string] -or [string]::IsNullOrWhiteSpace($Value)) {
        Stop-Session invalid_scene "Expected a non-empty string for $Label."
    }
}

function Assert-SceneNumber($Value, $Label) {
    if (($Value -isnot [long] -and $Value -isnot [double]) -or ![double]::IsFinite($Value)) {
        Stop-Session invalid_scene "Expected a finite number for $Label."
    }
}

function Assert-SceneDocument($Document) {
    Assert-SceneObject $Document @('schema_version','name','assets','nodes','view') 'the scene'
    if ($Document.schema_version -isnot [long] -or $Document.schema_version -ne 1) {
        Stop-Session unsupported_schema 'Expected scene schema_version 1.'
    }
    if ($Document.Contains('name')) { Assert-SceneString $Document.name 'scene name' }
    if ($Document.assets -isnot [Collections.IDictionary] -or !$Document.assets.psbase.Count -or
        $Document.nodes -isnot [array] -or !$Document.nodes.Count) {
        Stop-Session invalid_scene 'Expected a non-empty assets object and nodes array.'
    }
    if (!$Document.Contains('view')) { $Document.view = @{} }
    $view = $Document.view
    Assert-SceneObject $view @('lighting','floor','projection','fov_deg') 'view'
    if ($view.Contains('lighting') -and ($view.lighting -isnot [string] -or $view.lighting -cnotin 'studio','warm','cool')) {
        Stop-Session invalid_scene 'Expected studio, warm or cool for view.lighting.'
    }
    if ($view.Contains('projection') -and ($view.projection -isnot [string] -or $view.projection -cnotin 'orthographic','perspective')) {
        Stop-Session invalid_scene 'Expected orthographic or perspective for view.projection.'
    }
    if ($view.Contains('fov_deg')) {
        Assert-SceneNumber $view.fov_deg 'view.fov_deg'
        if ($view.fov_deg -lt 15 -or $view.fov_deg -gt 100) {
            Stop-Session invalid_scene 'Expected view.fov_deg between 15 and 100.'
        }
    }
    if ($view.Contains('floor') -and $view.floor -isnot [bool]) {
        Stop-Session invalid_scene 'Expected a boolean for view.floor.'
    }

    $nodes = [hashtable]::new([StringComparer]::Ordinal)
    $hasModel = $false
    foreach ($node in $Document.nodes) {
        Assert-SceneObject $node @('id','name','asset','parent','parent_mount','position','yaw_deg','scale','visible') 'node'
        $id = $node.id
        Assert-SceneString $id 'node id'
        if ($nodes.Contains($id)) { Stop-Session invalid_scene "Duplicate node '$id'." }
        $nodes[$id] = $node
        foreach ($field in 'name','asset','parent','parent_mount') {
            if ($node.Contains($field)) { Assert-SceneString $node[$field] "node '$id' field '$field'" }
        }
        if ($node.asset) {
            if (!$Document.assets.Contains($node.asset)) { Stop-Session invalid_scene "Node '$id' has unknown asset '$($node.asset)'." }
            $hasModel = $true
        }
        if ($node.Contains('position')) {
            if ($node.position -isnot [array] -or $node.position.Count -ne 3) {
                Stop-Session invalid_scene "Expected [x, y, z] for node '$id' position."
            }
            foreach ($part in $node.position) { Assert-SceneNumber $part "node '$id' position" }
        }
        if ($node.Contains('yaw_deg')) { Assert-SceneNumber $node.yaw_deg "node '$id' yaw_deg" }
        if ($node.Contains('scale')) {
            Assert-SceneNumber $node.scale "node '$id' scale"
            if ($node.scale -le 0) { Stop-Session invalid_scene "Expected a positive scale for node '$id'." }
        }
        if ($node.Contains('visible') -and $node.visible -isnot [bool]) {
            Stop-Session invalid_scene "Expected a boolean for node '$id' visibility."
        }
    }
    # Mark each chain by its starting node. Re-entering that chain means a cycle.
    $visited = [hashtable]::new([StringComparer]::Ordinal)
    foreach ($node in $Document.nodes) {
        $id = $node.id
        if ($node.parent -and !$nodes.Contains($node.parent)) {
            Stop-Session invalid_scene "Node '$id' has unknown parent '$($node.parent)'."
        }
        if ($node.parent_mount -and (!$node.parent -or !$nodes[$node.parent].asset)) {
            Stop-Session invalid_scene "Node '$id' needs a parent with an asset to use parent_mount."
        }
        $cursor = $id
        while ($cursor -and !$visited.Contains($cursor)) {
            $visited[$cursor] = $id
            $cursor = $nodes[$cursor].parent
        }
        if ($cursor -and $visited[$cursor] -ceq $id) { Stop-Session invalid_scene "Parent cycle at node '$cursor'." }
    }
    if (!$hasModel) { Stop-Session invalid_scene 'Expected at least one node with an asset.' }
}

function Resolve-SceneAsset($Root, $Relative) {
    if ($Relative -match '^[\\/]|[:\x00]') { Stop-Session unsafe_path 'Expected a relative path inside the scene directory.' }
    $path = $Root
    foreach ($part in $Relative -split '[\\/]') {
        if (!$part -or $part -eq '.') { continue }
        if ($part -match '[. ]$') { Stop-Session unsafe_path "Invalid scene path component '$part'." }
        $path = [IO.Path]::Combine($path, $part)
        if (![IO.Directory]::Exists($path) -and ![IO.File]::Exists($path)) {
            Stop-Session not_found "Missing scene asset '$Relative'."
        }
        Assert-PlainItem $path
    }
    $path
}

function Get-SceneId([string] $Path) {
    if ($IsWindows) { $Path = $Path.ToUpperInvariant() }
    $sha = [Security.Cryptography.SHA256]::Create()
    try { [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($Path))).Replace('-', '') }
    finally { $sha.Dispose() }
}

# Export directories and standalone GLBs can be replaced in place. Avoid
# reading every GLB on each poll, but check the same files as Read-ViewerModel.
function Get-SceneFileStamp($Target) {
    $file = if ([IO.Directory]::Exists($Target)) { Join-Path $Target 'Model.glb' } else { $Target }
    $items = @($file)
    if ([IO.Path]::GetFileName($file) -ieq 'Model.glb') {
        $report = Join-Path ([IO.Path]::GetDirectoryName($file)) 'Report.json'
        if ([IO.File]::Exists($report)) { $items += $report }
    }
    $stamp = ''
    foreach ($item in $items) {
        if (![IO.File]::Exists($item)) { Stop-Session not_found "Missing scene asset '$item'." }
        Assert-PlainItem $item
        $info = [IO.FileInfo]::new($item)
        $stamp += "|$($info.Length)|$($info.LastWriteTimeUtc.Ticks)"
    }
    $stamp
}

function Read-SceneSession($Target, $Index, $Cached) {
    $digest = Get-ContentHash $Index
    if ($Cached.hash -ceq $digest) { return $Cached }
    $state = Read-Session $Target
    if ($Cached -and $state.id -cne $Cached.state.id) {
        Stop-Session invalid_session 'Session changed.'
    }
    if ($digest -cne (Get-ContentHash $Index)) { Stop-Session busy 'Session changed while loading.' }
    $stamps = @{}
    foreach ($item in $state.revisions) { $stamps[$item.number] = $item.sha256 }
    @{ hash = $digest; state = $state; stamps = $stamps }
}

function Read-ViewerScene([string] $Path, $SceneId, $Previous) {
    if (![IO.File]::Exists($Path)) { Stop-Session not_found "Missing scene '$Path'." }
    $root = [IO.Path]::GetDirectoryName($Path)
    Assert-PlainItem $root
    $hash = Get-ContentHash $Path
    $changed = $Previous.hash -cne $hash
    if ($changed) {
        $document = Read-JsonFile $Path
        Assert-SceneDocument $document
        if ($hash -cne (Get-ContentHash $Path)) { Stop-Session busy 'Scene changed while loading.' }
    } else {
        $document = $Previous.document
    }
    $name = $document.name
    if (!$name) { $name = [IO.Path]::GetFileName($Path) -replace '\.scene\.json$', '' }
    $assets = [hashtable]::new([StringComparer]::Ordinal)
    $routes = [hashtable]::new([StringComparer]::Ordinal)
    $comparer = if ($IsWindows) { [StringComparer]::OrdinalIgnoreCase } else { [StringComparer]::Ordinal }
    $sources = [hashtable]::new($comparer)
    $sessions = [hashtable]::new($comparer)
    $status = 'ready'
    $message = $null
    $next = [long]$Previous.next
    foreach ($id in $document.assets.psbase.Keys) {
        $entry = $document.assets[$id]
        Assert-SceneString $id 'asset id'
        Assert-SceneObject $entry @('path','revision') "asset '$id'"
        Assert-SceneString $entry.path "asset '$id' path"
        $revision = $entry.revision
        if ($entry.Contains('revision') -and ($revision -isnot [long] -or $revision -lt 1)) {
            Stop-Session invalid_scene "Expected a positive revision number for asset '$id'."
        }
        try {
            $target = Resolve-SceneAsset $root $entry.path
            # Pin current once, even when two asset IDs reference the same workspace.
            $index = [IO.Path]::Combine($target, 'Session.json')
            if (!$sessions.Contains($target) -and [IO.File]::Exists($index)) {
                $cached = if ($Previous) { $Previous.sessions[$target] }
                $sessions[$target] = Read-SceneSession $target $index $cached
            }
            $state = $sessions[$target].state
            if ($state -and !$revision) {
                $revision = $state.current
                if ($state.last_attempt.status -eq 'failed') {
                    $status = 'failed'
                    $message = "资源「$id」上次构建失败，仍使用已发布的版本。"
                } elseif ($state.last_attempt.status -eq 'running' -and $status -ne 'failed') {
                    $status = 'running'
                    $message = "正在构建资源「$id」…"
                }
            }
            $key = "$target|$revision"
            if (!$sources.Contains($key)) {
                $source = if ($Previous) { $Previous.sources[$key] }
                if ($state) {
                    if (!$revision) { Stop-Session not_found 'Build a successful session revision first.' }
                    $stamp = $sessions[$target].stamps[$revision]
                    if ($source -and $stamp -cne $source.stamp) {
                        Stop-Session corrupt_revision 'A committed revision changed.'
                    }
                } else {
                    $stamp = Get-SceneFileStamp $target
                }
                if (!$source -or $stamp -cne $source.stamp) {
                    $model = Read-ViewerModel $target $revision $state -SkipPreview
                    # Never assign new bytes to an old URL, even across layout edits.
                    $route = "assets/$next/"
                    $next++
                    $source = @{
                        stamp = $stamp; route = $route; bytes = $model.glb
                        public = @{ path = "./$route"; meta = $model.metadata + @{ live = $false } }
                    }
                }
                $sources[$key] = $source
                $routes[$source.route + 'Model.glb'] = 'model/gltf-binary', $source.bytes
            }
            $assets[$id] = $sources[$key].public
            if (!$changed -and $assets[$id].path -cne $Previous.metadata.assets[$id].path) { $changed = $true }
        } catch {
            $code = $_.Exception.Data['code']
            if (!$code) { $code = 'invalid_scene' }
            Stop-Session $code "Asset '$id': $($_.Exception.Message)"
        }
    }
    if (!$changed) {
        $Previous.sessions = $sessions
        $Previous.status = $status
        $Previous.message = $message
        return $Previous
    }
    $metadata = [ordered]@{
        kind = 'scene'; schema_version = 1; name = $name; live = $true
        scene_id = $SceneId; version = New-SessionId
        assets = $assets; nodes = $document.nodes; view = $document.view
    }
    $routes['model.json'] = 'application/json', [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $metadata -Depth 10 -Compress))
    @{
        metadata = $metadata; routes = $routes; status = $status; message = $message
        document = $document; hash = $hash; sources = $sources; sessions = $sessions; next = $next
    }
}

function Get-SceneResource($Scene, $Path) {
    if ($Path -cne 'state.json' -and $Path -cne 'model.json') {
        # An in-flight browser can still finish loading the previous manifest.
        $resource = $Scene.current.routes[$Path]
        if (!$resource -and $Scene.previous) { $resource = $Scene.previous[$Path] }
        return $resource
    }
    $current = $Scene.current
    $restart = $false
    try {
        $snapshot = Read-ViewerScene $Scene.path $Scene.id $current
        if ($snapshot.metadata.version -cne $current.metadata.version) {
            $Scene.previous = $current.routes
            $Scene.current = $current = $snapshot
        }
        $status = $current.status
        $message = $current.message
    } catch {
        # Keep serving the last complete scene. Local paths and raw exceptions
        # belong to CLI diagnostics, never the HTTP response.
        $status = 'failed'
        $restart = $_.Exception.Data['code'] -in 'invalid_session','corrupt_revision'
        $message = switch ($_.Exception.Data['code']) {
            'invalid_json' { '无法解析 JSON，请检查场景文件和资源清单。' }
            'invalid_scene' { '场景定义无效，请检查节点、资源引用和视图参数。' }
            'unsafe_path' { '场景资源路径无效，请使用场景目录内的相对路径。' }
            'not_found' { '找不到场景文件、资源或指定版本。' }
            default { '场景或资源暂不可用，请检查文件。' }
        }
        $message += ' 仍显示上一次加载的场景。'
    }
    if ($Path -ceq 'model.json') { return $current.routes[$Path] }
    $state = [ordered]@{
        scene_id = $Scene.id; process_id = $PID; version = $current.metadata.version; status = $status
    }
    if ($message) { $state.message = $message }
    if ($restart) { $state.restart = $true }
    return 'application/json', [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $state -Compress))
}
