$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$root = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $root "dist"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$zipPath = Join-Path $outDir "SIGLog_People_Squad05_Entrega.zip"
if (Test-Path $zipPath) { Remove-Item -Force $zipPath }

$stage = Join-Path $env:TEMP ("siglog_people_pkg_" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path $stage | Out-Null

$includeItems = @(
    "Dockerfile",
    "docker-compose.yml",
    "docker-compose.supabase.yml",
    ".env.example",
    ".gitignore",
    "INICIAR_E_VALIDAR.bat",
    "README.md",
    "RELATORIO_ENTREGA_FRONTEND_JOAO.md",
    "requirements.txt",
    "database",
    "docs",
    "monitoring",
    "scripts",
    "siglog-people-backend_BD",
    "static",
    "tests"
)

foreach ($item in $includeItems) {
    $src = Join-Path $root $item
    if (Test-Path $src) {
        Copy-Item -Path $src -Destination (Join-Path $stage $item) -Recurse -Force
    }
}

# Remove artefatos locais sensiveis ou temporarios do pacote
Get-ChildItem -Path $stage -Recurse -Force -Include ".env","*.pyc",".coverage","*.log" | Remove-Item -Force -ErrorAction SilentlyContinue
Get-ChildItem -Path $stage -Recurse -Force -Directory | Where-Object {
    $_.Name -in @("__pycache__", ".pytest_cache", ".venv", ".git", ".idea")
} | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue

Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory(
    $stage,
    $zipPath,
    [System.IO.Compression.CompressionLevel]::Optimal,
    $false
)
Remove-Item -Recurse -Force $stage

Write-Host "ZIP de entrega gerado com sucesso em: $zipPath"
