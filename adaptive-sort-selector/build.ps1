# Adaptive Sort Selector — Build Script (PowerShell)
# Usage: .\build.ps1 [test|server|clean]

param(
    [string]$Target = "test"
)

$ErrorActionPreference = "Stop"

# Paths (all relative to this script's location)
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $ScriptDir "backend"
$SrcDir = Join-Path $BackendDir "src"
$BuildDir = Join-Path $BackendDir "build"
$IncludeDir = Join-Path $BackendDir "include"

# Compiler settings
$CXX = "g++"
$CXXFLAGS = @("-std=c++17", "-O2", "-Wall", "-Wextra", "-I$SrcDir", "-I$IncludeDir")

# Source files (core modules)
$CoreSources = @(
    "$SrcDir/algorithms/insertion_sort.cpp",
    "$SrcDir/algorithms/merge_sort.cpp",
    "$SrcDir/algorithms/quicksort.cpp",
    "$SrcDir/algorithms/heapsort.cpp",
    "$SrcDir/algorithms/counting_sort.cpp",
    "$SrcDir/algorithms/radix_sort.cpp",
    "$SrcDir/generators/generators.cpp",
    "$SrcDir/features/features.cpp",
    "$SrcDir/benchmarks/benchmark.cpp",
    "$SrcDir/selectors/rule_selector.cpp",
    "$SrcDir/selectors/ml_selector.cpp"
)

# Create build directory
if (-not (Test-Path $BuildDir)) {
    New-Item -ItemType Directory -Path $BuildDir -Force | Out-Null
}

function Build-Test {
    Write-Host "Building Phase 1 test..." -ForegroundColor Cyan
    $sources = $CoreSources + @("$SrcDir/test_phase1.cpp")
    $output = Join-Path $BuildDir "test_phase1.exe"

    $cmd = "$CXX $($CXXFLAGS -join ' ') $($sources -join ' ') -o $output"
    Write-Host $cmd -ForegroundColor DarkGray
    & $CXX $CXXFLAGS $sources -o $output

    if ($LASTEXITCODE -eq 0) {
        Write-Host "Build successful: $output" -ForegroundColor Green
        Write-Host "`nRunning tests..." -ForegroundColor Cyan
        & $output
    } else {
        Write-Host "Build FAILED!" -ForegroundColor Red
        exit 1
    }
}

function Build-Server {
    Write-Host "Building API server..." -ForegroundColor Cyan
    $sources = $CoreSources + @("$SrcDir/api/server.cpp")
    $output = Join-Path $BuildDir "server.exe"

    # Server needs threading support
    $serverFlags = $CXXFLAGS + @("-pthread", "-lws2_32")

    $cmd = "$CXX $($serverFlags -join ' ') $($sources -join ' ') -o $output"
    Write-Host $cmd -ForegroundColor DarkGray
    & $CXX $serverFlags $sources -o $output

    if ($LASTEXITCODE -eq 0) {
        Write-Host "Build successful: $output" -ForegroundColor Green
    } else {
        Write-Host "Build FAILED!" -ForegroundColor Red
        exit 1
    }
}

function Clean {
    Write-Host "Cleaning build directory..." -ForegroundColor Yellow
    if (Test-Path $BuildDir) {
        Remove-Item -Recurse -Force $BuildDir
    }
    Write-Host "Clean complete." -ForegroundColor Green
}

# Dispatch
switch ($Target.ToLower()) {
    "test"    { Build-Test }
    "server"  { Build-Server }
    "clean"   { Clean }
    default   {
        Write-Host "Usage: .\build.ps1 [test|server|clean]" -ForegroundColor Yellow
        exit 1
    }
}
