# Resolve the same layout and asset snapshots as view without opening a listener.
param($Options)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/../sessions/storage.ps1"
. "$PSScriptRoot/model.ps1"
. "$PSScriptRoot/scene.ps1"

$action = ([string]$Options.Target).ToLowerInvariant()
try {
    if ($action -notin 'validate','cameras') {
        Stop-Session invalid_argument 'Expected scene validate or scene cameras.'
    }
    foreach ($key in $Options.Keys) {
        if ($key -notin 'Command','Target','SessionPath','Json' -and
            $key -notin [System.Management.Automation.PSCmdlet]::CommonParameters) {
            Stop-Session invalid_argument "Unexpected argument '$key' for scene $action."
        }
    }
    $path = Get-LocalPath $Options.SessionPath
    if (!$path.EndsWith('.scene.json', [StringComparison]::OrdinalIgnoreCase) -or [IO.Directory]::Exists($path)) {
        Stop-Session invalid_argument 'Expected a *.scene.json file.'
    }
    $scene = Read-ViewerScene $path (Get-SceneId $path)
    $doc = $scene.metadata
    $view = $doc.view
    $result = [ordered]@{ ok = $true; command = $action; name = $doc.name; status = $scene.status }
    if ($action -eq 'validate') {
        $result.asset_count = $doc.assets.psbase.Count
        $result.node_count = $doc.nodes.Count
        $result.camera_count = $view.cameras.Count
    } else {
        $result.projection = $view.projection ?? 'orthographic'
        $result.fov_deg = $view.fov_deg ?? 45
        $result.default_camera = $view.default_camera
        $result.reference_size = $view.reference_size
        $result.cameras = $view.cameras ?? @()
    }
    $result
} catch {
    $code = $_.Exception.Data['code'] ?? 'invalid_scene'
    [ordered]@{ ok = $false; command = $action; code = $code; error = $_.Exception.Message }
}
