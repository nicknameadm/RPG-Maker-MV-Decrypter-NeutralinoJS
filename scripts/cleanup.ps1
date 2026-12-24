# cleanup.ps1 — 删除所有可再生文件，只保留项目骨架（不触碰 bin\ Neutralino 运行时）
# 说明：bin\ 是随仓库提供的 NeutralinoJS 运行时，重新获取成本高，清理后可直接再次
#   构建；node_modules、app、dist 等均可由安装/构建脚本重新生成，全部删除。
# 环境自愈：从 pwsh 7 的会话里被 npm 间接调用时，PSModulePath 继承的是 pwsh 7 的
#   模块路径，会让本脚本（Windows PowerShell 5.1）找不到内建 cmdlet；
#   重置为 5.1 自身的模块路径即可，不影响脚本其余逻辑。
$env:PSModulePath = "$PSHOME\Modules"
$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

Write-Host "[CLEAN] 正在清理可再生文件..."

# node_modules：安装脚本重新生成
# dist / app / resources / public\vendor：构建脚本重新生成
# .tmp / resources.neu / *.log：构建或运行产生的临时文件与日志
$items = @(
    "node_modules",
    "dist",
    "app",
    "resources",
    "resources.neu",
    "public\vendor",
    ".tmp",
    "neutralinojs.log"
)

foreach ($item in $items) {
    if (Test-Path -LiteralPath $item) {
        Write-Host "  - $item"
        Remove-Item -LiteralPath $item -Recurse -Force
    }
}

# 项目根目录下的其他日志文件（不递归，不进入保留目录）
Get-ChildItem -LiteralPath "." -File -Filter "*.log" -ErrorAction SilentlyContinue | ForEach-Object {
    Write-Host "  - $($_.Name)"
    Remove-Item -LiteralPath $_.FullName -Force
}

Write-Host "[KEEP] Neutralino 运行时（bin\）"
Write-Host "[DONE] 清理完成，已恢复为项目骨架。"
Write-Host "[NEXT] 重新安装依赖运行 安装依赖.bat；构建用 构建.bat（依赖缺失时也会自动调用 install.ps1）。"
exit 0
