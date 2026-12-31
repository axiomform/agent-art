# Only the resolved manifest and a fixed set of GLB snapshots reach the browser.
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
    Assert-SceneObject $view @('lighting','floor','projection') 'view'
    if ($view.Contains('lighting') -and ($view.lighting -isnot [string] -or $view.lighting -cnotin 'studio','warm','cool')) {
        Stop-Session invalid_scene 'Expected studio, warm or cool for view.lighting.'
    }
    if ($view.Contains('projection') -and ($view.projection -isnot [string] -or $view.projection -cne 'orthographic')) {
        Stop-Session invalid_scene 'Expected orthographic for view.projection.'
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

function Read-ViewerScene([string] $Path) {
    if (![IO.File]::Exists($Path)) { Stop-Session not_found "Missing scene '$Path'." }
    $root = [IO.Path]::GetDirectoryName($Path)
    Assert-PlainItem $root
    $document = Read-JsonFile $Path
    Assert-SceneDocument $document
    $name = $document.name
    if (!$name) { $name = [IO.Path]::GetFileName($Path) -replace '\.scene\.json$', '' }
    $assets = [hashtable]::new([StringComparer]::Ordinal)
    $routes = [hashtable]::new([StringComparer]::Ordinal)
    $comparer = if ($IsWindows) { [StringComparer]::OrdinalIgnoreCase } else { [StringComparer]::Ordinal }
    $sources = [hashtable]::new($comparer)
    $sessions = [hashtable]::new($comparer)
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
            if (!$sessions.Contains($target) -and [IO.File]::Exists([IO.Path]::Combine($target, 'Session.json'))) {
                $sessions[$target] = Read-Session $target
            }
            $state = $sessions[$target]
            if (!$revision) { $revision = $state.current }
            $key = "$target|$revision"
            if (!$sources.Contains($key)) {
                $model = Read-ViewerModel $target $revision $state -SkipPreview
                $route = "assets/$($sources.Count)/"
                $routes[$route + 'Model.glb'] = 'model/gltf-binary', $model.glb
                $sources[$key] = @{ path = "./$route"; meta = $model.metadata + @{ live = $false } }
            }
            $assets[$id] = $sources[$key]
        } catch {
            $code = $_.Exception.Data['code']
            if (!$code) { $code = 'invalid_scene' }
            Stop-Session $code "Asset '$id': $($_.Exception.Message)"
        }
    }
    $metadata = [ordered]@{
        kind = 'scene'; schema_version = 1; name = $name; live = $false
        assets = $assets; nodes = $document.nodes; view = $document.view
    }
    $routes['model.json'] = 'application/json', [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $metadata -Depth 10 -Compress))
    @{ metadata = $metadata; routes = $routes }
}
