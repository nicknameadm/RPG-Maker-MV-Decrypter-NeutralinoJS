# build.ps1 — 构建 NeutralinoJS 单文件桌面程序（不构建网页版）
# 流程：依赖/运行时预检（缺失时调用 scripts\install.ps1 自愈）→ npm run build
#   （tools/build.mjs：清理旧 app\dist → vite build 生成 app\ 资源 → neu build
#    --embed-resources 生成 dist\RPG-Maker-MV-Decrypter-NeutralinoJS\ 下各平台单文件
#    → 清理临时 app\ 与 public\vendor）→ 校验 Windows x64 单文件存在且体积 >= 1MB。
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

# ---------- STEP 0 依赖与运行时预检 ----------
# 判据与 install.ps1 一致；缺失时不在此处展开安装逻辑，统一调 install.ps1（单一实现）
$depsMissing = $false
foreach ($dep in $requiredDeps) {
    if (-not (Test-Path -LiteralPath $dep)) { $depsMissing = $true; break }
}
$runtimeMissing = $false
foreach ($name in $runtimeFiles) {
    if (-not (Test-Path -LiteralPath (Join-Path "bin" $name) -PathType Leaf)) { $runtimeMissing = $true; break }
}
if ($depsMissing -or $runtimeMissing) {
    Write-Host "[STEP 0/3] 依赖或运行时缺失，调用 install.ps1 自愈..."
    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "install.ps1")
    if ($LASTEXITCODE -ne 0) { Fail "依赖/运行时安装失败，无法继续构建。" }
}

# ---------- STEP 1 构建 ----------
# package.json: build = node tools/build.mjs（vite 构建 app\ 资源 + neu 嵌入打包）
Write-Host "[STEP 1/3] 构建单文件桌面程序 (npm run build)..."
npm run build
if ($LASTEXITCODE -ne 0) { Fail "构建失败。" }

# ---------- STEP 2 产物校验 ----------
Write-Host "[STEP 2/3] 校验构建产物..."
$binaryBase = "RPG-Maker-MV-Decrypter-NeutralinoJS"
$artifactDir = Join-Path "dist" $binaryBase
$exe = Join-Path $artifactDir "$binaryBase-win_x64.exe"
if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) {
    Fail "未找到桌面版构建产物：$exe。"
}
$exeSize = (Get-Item -LiteralPath $exe).Length
if ($exeSize -lt 1MB) {
    Fail "构建产物异常偏小（$([math]::Round($exeSize / 1MB, 2)) MB），资源可能未内嵌。"
}

# ---------- STEP 3 完成 ----------
Write-Host "[STEP 3/3] 构建完成。桌面单文件（资源已内嵌，不含网页版）："
Write-Host "  $exe（$([math]::Round($exeSize / 1MB, 2)) MB）"
Write-Host "  同目录另有其他平台单文件；运行已构建程序：npm run desktop"
exit 0
