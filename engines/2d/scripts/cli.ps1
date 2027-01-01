#Requires -Version 7.0
[CmdletBinding(PositionalBinding = $false)]
param(
    [Parameter(Mandatory, Position = 0)]
    [ValidateSet('setup','doctor','preview','export')]
    [string] $Command,
    [Parameter(Position = 1)]
    [string] $Recipe,
    [string] $Entry = 'build',
    [int] $Size = 256,
    [string] $OutputDirectory,
    [string] $PythonPath = 'python',
    [switch] $Json
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/runtime.ps1"
$Command = $Command.ToLowerInvariant()
if ($Command -ne 'setup' -and $PSBoundParameters.ContainsKey('PythonPath')) {
    Stop-Drawing $Command invalid_argument '-PythonPath requires setup.' $Json
}
if ($Command -in 'setup','doctor') {
    foreach ($key in 'Recipe','Entry','OutputDirectory','Size') {
        if ($PSBoundParameters.ContainsKey($key)) {
            Stop-Drawing $Command invalid_argument "$Command does not accept -$key." $Json
        }
    }
    if ($Command -eq 'setup') {
        & "$PSScriptRoot/setup.ps1" -PythonPath $PythonPath -Json:$Json
    } else {
        Invoke-Drawing doctor @() $Json.IsPresent
    }
} else {
    if (!$Recipe) { Stop-Drawing $Command invalid_argument "$Command requires a drawing recipe." $Json }
    $paths = $ExecutionContext.SessionState.Path
    $options = @($paths.GetUnresolvedProviderPathFromPSPath($Recipe), "--entry=$Entry", '--size', $Size)
    if ($OutputDirectory) { $options += '--output', $paths.GetUnresolvedProviderPathFromPSPath($OutputDirectory) }
    Invoke-Drawing $Command $options $Json.IsPresent
}
exit $LASTEXITCODE
