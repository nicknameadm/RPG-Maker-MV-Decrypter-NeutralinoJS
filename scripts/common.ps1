# Shared dependency and runtime checks for install.ps1 and build.ps1.
$requiredDeps = @(
    "node_modules\typescript",
    "node_modules\vite",
    "node_modules\@neutralinojs\neu",
    "node_modules\@neutralinojs\lib",
    "node_modules\@material\web",
    "node_modules\fflate",
    "node_modules\lz-string",
    "node_modules\prettier",
    "node_modules\.bin\prettier.cmd"
)

$runtimeFiles = @(
    "neutralino-win_x64.exe",
    "neutralino-linux_x64",
    "neutralino-linux_arm64",
    "neutralino-linux_armhf",
    "neutralino-mac_x64",
    "neutralino-mac_arm64",
    "neutralino-mac_universal"
)

function Test-ProjectDependencies {
    foreach ($dep in $requiredDeps) {
        if (-not (Test-Path -LiteralPath $dep)) { return $false }
    }
    return $true
}

function Get-MissingRuntimeFiles {
    foreach ($name in $runtimeFiles) {
        if (-not (Test-Path -LiteralPath (Join-Path "bin" $name) -PathType Leaf)) {
            "bin/$name"
        }
    }
}
