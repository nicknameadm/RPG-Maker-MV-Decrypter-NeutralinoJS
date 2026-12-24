# install.ps1 — 安装依赖：npm 依赖 + NeutralinoJS 运行时检查（独立入口）
# 流程：npm ci（关键依赖齐全则跳过）→ 检查 bin\ 下各平台 NeutralinoJS 运行时。
# 说明：本项目的 NeutralinoJS 运行时随仓库提供（bin\ 已纳入版本控制），构建不从
#   GitHub 下载；运行时缺失时优先用 git 恢复，仍缺失则给出明确提示并失败。
# 环境自愈：从 pwsh 7 的会话里被 npm 间接调用时，PSModulePath 继承的是 pwsh 7 的
#   模块路径，会让本脚本（Windows PowerShell 5.1）找不到内建 cmdlet；
#   重置为 5.1 自身的模块路径即可，不影响脚本其余逻辑。
$env:PSModulePath = "$PSHOME\Modules"
$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

$requiredDeps = @(
    "node_modules\typescript",
    "node_modules\vite",
    "node_modules\@neutralinojs\neu",
    "node_modules\@neutralinojs\lib",
    "node_modules\@material\web",
    "node_modules\fflate",
    "node_modules\lz-string",
    "node_modules\material-symbols"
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

function Fail([string]$msg) {
    Write-Host "[ERROR] $msg"
    exit 1
}

function Get-MissingRuntimeFiles {
    $missing = @()
    foreach ($name in $runtimeFiles) {
        if (-not (Test-Path -LiteralPath (Join-Path "bin" $name) -PathType Leaf)) {
            $missing += "bin/$name"
        }
    }
    return $missing
}

# ---------- STEP 1 npm 依赖 ----------
# 关键路径齐全即视为依赖完整，跳过 npm ci，让本脚本可以当"快速修复入口"反复运行
$depsMissing = $false
foreach ($dep in $requiredDeps) {
    if (-not (Test-Path -LiteralPath $dep)) { $depsMissing = $true; break }
}
if ($depsMissing) {
    if (-not (Get-Command node -ErrorAction SilentlyContinue) -or -not (Get-Command npm -ErrorAction SilentlyContinue)) {
        Fail "未找到 Node.js 或 npm。请先安装 Node.js 22 或更高版本后重试。"
    }
    Write-Host "[STEP 1/2] 安装 npm 依赖 (npm ci)..."
    npm ci
    if ($LASTEXITCODE -ne 0) { Fail "npm ci 失败。请检查网络后重试，或手工运行 npm ci 查看完整错误。" }
}
else {
    Write-Host "[STEP 1/2] npm 依赖完整，跳过 npm ci。"
}

# ---------- STEP 2 Neutralino 运行时 ----------
$missingRuntime = @(Get-MissingRuntimeFiles)
if ($missingRuntime.Count -gt 0) {
    Write-Host "[STEP 2/2] NeutralinoJS 运行时缺失，尝试从 git 恢复：$($missingRuntime -join ', ')"
    if (Get-Command git -ErrorAction SilentlyContinue) {
        & git checkout -- @missingRuntime 2>$null
    }
    $missingRuntime = @(Get-MissingRuntimeFiles)
    if ($missingRuntime.Count -gt 0) {
        Fail "NeutralinoJS 运行时缺失：$($missingRuntime -join ', ')。这些文件随仓库提供，请执行 git checkout -- bin 恢复（也可从源码压缩包重新解压 bin\）；清理脚本不会删除 bin\。"
    }
}

Write-Host "[STEP 2/2] NeutralinoJS 运行时完整（bin\，$($runtimeFiles.Count) 个平台文件）。"
Write-Host "[DONE] 依赖就绪。构建用 构建.bat（或 scripts\build.ps1），清理用 清理.bat。"
exit 0
