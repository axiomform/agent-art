# Apply selected local transforms to the source document, never the resolved
# manifest (its asset URLs and defaults belong only to the live preview).
function Set-SceneLayout($Path, $Scene, [string] $PatchPath) {
    if ([string]::IsNullOrWhiteSpace($PatchPath)) {
        Stop-Session invalid_argument 'scene apply requires -Patch.'
    }
    $patchPath = Get-LocalPath $PatchPath
    if (![IO.File]::Exists($patchPath)) { Stop-Session not_found "Missing patch '$patchPath'." }
    $patch = Read-JsonFile $patchPath -NoEnumerate
    Assert-SceneObject $patch @('schema_version','source_sha256','changes') 'the layout patch'
    if ($patch.schema_version -isnot [long] -or $patch.schema_version -ne 1) {
        Stop-Session unsupported_schema 'Expected layout patch schema_version 1.'
    }
    if ($patch.source_sha256 -isnot [string] -or $patch.source_sha256 -notmatch '\A[0-9a-f]{64}\z' -or
        $patch.changes -isnot [array] -or !$patch.changes.Count) {
        Stop-Session invalid_scene 'Expected source_sha256 and a non-empty changes array in the layout patch.'
    }
    if ($patch.source_sha256 -ne $Scene.hash) {
        Stop-Session scene_changed 'The patch does not match the current scene file. Export it again from the updated scene.'
    }

    $nodes = [hashtable]::new([StringComparer]::Ordinal)
    foreach ($node in $Scene.document.nodes) { $nodes[$node.id] = $node }
    $fields = 'position','yaw_deg','rotation_deg','scale'
    foreach ($change in $patch.changes) {
        Assert-SceneObject $change ($fields + 'id') 'a layout change'
        $id = $change.id
        Assert-SceneString $id 'layout change id'
        $node = $nodes[$id]
        if (!$node) { Stop-Session invalid_scene "Unknown or duplicate node '$id' in layout patch." }
        $nodes.Remove($id)
        if ($change.psbase.Count -eq 1) { Stop-Session invalid_scene "Missing transform for node '$id'." }
        if ($change.Contains('rotation_deg')) { $node.Remove('yaw_deg') }
        if ($change.Contains('yaw_deg')) { $node.Remove('rotation_deg') }
        foreach ($field in $fields) {
            if ($change.Contains($field)) { $node[$field] = $change[$field] }
        }
    }
    Assert-SceneDocument $Scene.document

    # Publish atomically. Serialize competing apply commands and recheck the
    # actual file after staging in case an editor or generator rewrote it.
    $temp = Join-Path ([IO.Path]::GetDirectoryName($Path)) ".layout-$(New-SessionId).tmp"
    $mutex = [Threading.Mutex]::new($false, "AgentArtLayout-$($Scene.metadata.scene_id)")
    $acquired = $false
    try {
        $text = ConvertTo-Json -InputObject $Scene.document -Depth 10
        [IO.File]::WriteAllText($temp, $text + [Environment]::NewLine)
        $hash = Get-ContentHash $temp
        try { $acquired = $mutex.WaitOne(0) }
        catch [Threading.AbandonedMutexException] { $acquired = $true }
        if (!$acquired) { Stop-Session busy 'Another command is applying a layout to this scene.' }
        if ((Get-ContentHash $Path) -cne $Scene.hash) {
            Stop-Session scene_changed 'The scene changed while applying the layout patch.'
        }
        [IO.File]::Replace($temp, $Path, [NullString]::Value)
    } finally {
        if ($acquired) { $mutex.ReleaseMutex() }
        $mutex.Dispose()
        [IO.File]::Delete($temp)
    }
    [ordered]@{
        ok = $true; command = 'apply'; scene_path = $Path
        source_sha256 = $hash; changed_count = $patch.changes.Count
    }
}
