#Requires -Version 7.0
param([string] $Engine)

$ErrorActionPreference = 'Stop'
& "$PSScriptRoot/agent-art.ps1" $Engine setup @args
exit $LASTEXITCODE
