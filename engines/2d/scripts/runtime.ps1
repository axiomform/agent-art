$EngineRoot = [IO.Path]::GetFullPath("$PSScriptRoot/..")
$Repository = [IO.Path]::GetFullPath("$EngineRoot/../..")
$BuildRoot = Join-Path $Repository 'Build/2d'
$Python = Join-Path $BuildRoot 'venv/Scripts/python.exe'

function Stop-Drawing($Operation, $Code, $Message, $AsJson) {
    if (!$AsJson) { throw $Message }
    @{
        ok = $false; engine = '2d'; command = $Operation; code = $Code; error = $Message
        agentart = @{
            repository = $Repository; engine_root = $EngineRoot
            entry = [IO.Path]::Combine($Repository, 'scripts', 'agent-art.ps1')
            skill = [IO.Path]::Combine($Repository, '.agents', 'skills', 'agent-art', 'SKILL.md')
        }
    } | ConvertTo-Json -Compress
    exit 1
}

function Invoke-Drawing([string] $Operation, [string[]] $Arguments, [bool] $AsJson) {
    if (!(Test-Path -LiteralPath $Python -PathType Leaf)) {
        Stop-Drawing $Operation python_unavailable 'Missing 2D environment. Run ./scripts/agent-art.ps1 2d setup.' $AsJson
    }
    if ($AsJson) { $Arguments += '--json' }
    & $Python -I -B -X utf8 "$PSScriptRoot/run.py" $Operation @Arguments
}
