# RPG-Maker-MV-Decrypter-NeutralinoJS

[English](README_EN.md) | [简体中文](README_ZH.md)

> [!IMPORTANT]
> **本项目处于受限开发状态（仅偶发维护）。**
>
> 项目不再计划深入开发：NeutralinoJS 处理大批量资源时速度和内存占用都达不到要求，因此不会持续迭代新功能，也不保证及时响应问题和合并 PR；只在作者闲着没事时，可能偶尔折腾一下小修补或小调整。
>
> 如果需要持续活跃维护且性能更好的版本，项目已用 **Tauri 2 + Rust + Solid** 重写并迁移到新仓库：**[RPG Maker 资源工坊（RPG Maker Asset Studio）](https://github.com/nicknameadm/RPG-Maker-Asset-Studio)**。功能更强大、速度更快、内存占用更低。建议直接使用新项目。

## 这是什么

一个 RPG Maker MV / MZ 游戏资源工具，可以**解密、加密、恢复**游戏里的资源文件。

算法和基础功能来自 [linfen0/RPG-Maker-MV-Decrypter-Remaster](https://github.com/linfen0/RPG-Maker-MV-Decrypter-Remaster)（它又源自 [Petschko/RPG-Maker-MV-Decrypter](https://github.com/Petschko/RPG-Maker-MV-Decrypter)）。本项目在这些基础上做的事，是把它打包成一个**开箱即用的桌面应用**：用 NeutralinoJS 封装，下载就能跑，不需要装 Node.js，也不需要联网。

## 界面截图

![解密主界面](docs/screenshots/decrypt-panel.png)

![多来源文件队列](docs/screenshots/file-queue.png)

## 能做什么

- **批量处理**：用 Web Workers 并行处理文件，保留目录结构。
- **直接输出**：结果直接写进目标文件夹或 ZIP，不生成图片预览，省 CPU 和内存。
- **多来源队列**：可以连续添加多个目录、多个文件，每项显示文件数量，可单独移除或一键清空；处理过程中加进来的先排队。
- **批量拖放**：一次拖入多个目录或文件，层级保持原样。
- **原生文件操作**：选文件、选目录、选输出位置、保存 ZIP，用的都是系统对话框。
- **ZIP 导出**：边处理边写入，有进度条；全部成功后才把临时文件改名成正式 ZIP，失败会自动清理 `.incomplete` 临时文件。
- **中英双语界面**：简体中文 / English 一键切换；明暗主题第一次启动跟随系统，之后可手动切换并记住选择。
- **离线发行**：NeutralinoJS 运行时和所有资源都打进一个 exe，拿到别的电脑上也能直接用。

## 和上游的关系

解密、加密这些核心能力都是上游 [RPG-Maker-MV-Decrypter-Remaster](https://github.com/linfen0/RPG-Maker-MV-Decrypter-Remaster) 已经做好的；本项目新增的是桌面封装、原生文件操作、离线发行包和现代化构建。如果问题出在解密核心或上游已有功能上，建议去上游仓库反馈；桌面相关的问题可以在本仓库提。

## 构建与使用

构建需要 Node.js 22 及以上；构建出来的 exe 不需要 Node.js 就能运行。

```bash
npm ci
npm run build
npm run desktop
```

- NeutralinoJS 运行时直接用仓库 `bin/` 里的，构建时不从网上下载。
- `npm run build` 先检查格式并运行单元测试，再生成单文件桌面程序；`npm run desktop` 启动已构建的程序。
- 产物在 `dist/RPG-Maker-MV-Decrypter-NeutralinoJS/RPG-Maker-MV-Decrypter-NeutralinoJS-win_x64.exe`。
- 想在浏览器里开发，运行 `npm run dev`，打开 `http://127.0.0.1:5173`。
- 升级依赖用 `npm update`，检查后提交 `package-lock.json`；升级只影响之后重新构建的包。

Windows 下也可以直接双击根目录的三个 bat：`安装依赖.bat`（装依赖）、`构建.bat`（构建）、`清理.bat`（删掉 `node_modules`、`app`、`dist` 等可以再生成的东西，`bin/` 运行时会保留）。它们分别调用 `scripts/` 下的 PowerShell 脚本。

## 致谢与许可

- 感谢 [linfen0/RPG-Maker-MV-Decrypter-Remaster](https://github.com/linfen0/RPG-Maker-MV-Decrypter-Remaster) 和 [Petschko/RPG-Maker-MV-Decrypter](https://github.com/Petschko/RPG-Maker-MV-Decrypter) 的原作者及贡献者，核心能力都来自他们。
- 感谢 NeutralinoJS、Vite、fflate、lz-string、Material Web、Material Symbols 等项目的维护者（图标取自 Material Symbols，Apache-2.0 许可）。

本项目遵循仓库中的 [MIT 许可](licence)；上游内容和各依赖仍遵循各自原有的许可，再分发时请保留相应的版权和许可声明。
