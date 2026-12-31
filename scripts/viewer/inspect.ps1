# Resolve the same layout and asset snapshots as view without opening a listener.
param($Options)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/../sessions/storage.ps1"
. "$PSScriptRoot/model.ps1"
. "$PSScriptRoot/scene.ps1"

$action = ([string]$Options.Target).ToLowerInvariant()
try {
    $parameters = @{
        validate = @()
        cameras = @()
        apply = @('Patch')
        capture = 'Camera','AllCameras','Width','Height','Mode','Background','OutputDirectory'
        compare = 'First','OutputDirectory'
    }
    if (!$parameters.ContainsKey($action)) {
        Stop-Session invalid_argument 'Expected scene validate, cameras, apply, capture or compare.'
    }
    foreach ($key in $Options.Keys) {
        if ($key -notin 'Command','Target','SessionPath','Json' -and $key -notin $parameters[$action] -and
            $key -notin [System.Management.Automation.PSCmdlet]::CommonParameters) {
            Stop-Session invalid_argument "Unexpected argument '$key' for scene $action."
        }
    }
    $path = Get-LocalPath $Options.SessionPath
    if ($action -in 'capture','compare') {
        . "$PSScriptRoot/images.ps1"
        . "$PSScriptRoot/review.ps1"
        if ($action -eq 'compare') {
            . "$PSScriptRoot/compare.ps1"
            return New-SceneReview $action $Options $null
        }
    }
    if (!$path.EndsWith('.scene.json', [StringComparison]::OrdinalIgnoreCase) -or [IO.Directory]::Exists($path)) {
        Stop-Session invalid_argument 'Expected a *.scene.json file.'
    }
    $scene = Read-ViewerScene $path (Get-SceneId $path)
    if ($action -eq 'capture') { return New-SceneReview $action $Options $scene }
    if ($action -eq 'apply') {
        . "$PSScriptRoot/apply.ps1"
        return Set-SceneLayout $path $scene $Options.Patch
    }
    $doc = $scene.metadata
    $view = $doc.view
    $result = [ordered]@{ ok = $true; command = $action; name = $doc.name; status = $scene.status }
    if ($action -eq 'validate') {
        $result.asset_count = $doc.assets.psbase.Count
        $result.node_count = $doc.nodes.Count
        $result.camera_count = $view.cameras.Count
        $result.guide_count = $doc.guides.Count
        $result.source_sha256 = $doc.source_sha256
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
