# RPG-Maker-MV-Decrypter-NeutralinoJS

[English](README_EN.md) | [中文](README_ZH.md)

---

> [!IMPORTANT]
> **本项目已停止维护。**
>
> 由于 NeutralinoJS 存在性能瓶颈，在批量处理大量资源时难以满足性能与内存占用要求，本项目不再继续维护，也不再提供功能更新或问题修复。
>
> 项目已使用 **Tauri 2 + Rust + React + TypeScript** 重写并迁移至新仓库：**[RPG Maker 资源工坊（RPG Maker Asset Studio）](https://github.com/nicknameadm/RPG-Maker-Asset-Studio)**。
>
> 新项目由同一作者维护，继续提供 RPG Maker MV / MZ 资源解密、加密与恢复功能，并改进处理性能、内存占用与队列调度。建议新用户直接使用新项目。

## 简介

这是基于 [linfen0/RPG-Maker-MV-Decrypter-Remaster](https://github.com/linfen0/RPG-Maker-MV-Decrypter-Remaster) 继续开发的社区衍生项目。我们尊重并感谢上游维护者及贡献者的工作；本项目保留其解密器功能和增强版基础，并在此基础上进行桌面化、构建流程和体验方面的修改。上游项目本身源自 [Petschko/RPG-Maker-MV-Decrypter](https://github.com/Petschko/RPG-Maker-MV-Decrypter)，相关核心逻辑与原作者贡献仍予以致谢。

本项目用于处理 RPG Maker MV/MZ 游戏资源，可解密、加密和恢复资源文件。桌面版使用 NeutralinoJS 打包，用户运行已构建程序无需安装 Node.js，也无需联网下载运行时。

## 界面截图

### 解密主界面

![解密主界面](docs/screenshots/decrypt-panel.png)

### 多来源文件队列

![多来源文件队列](docs/screenshots/file-queue.png)

## 功能

- **批量处理：** 使用 Web Workers 并行处理文件及目录结构。
- **低开销输出：** 结果直接写入目标文件夹或 ZIP，处理过程中不生成图片预览，减少额外的 CPU 和内存开销。
- **多语言界面：** 简体中文和英语。
- **桌面原生文件操作：** 支持文件/目录选择、拖放输入、输出目录选择和 ZIP 保存对话框。
- **多来源文件队列：** 可连续添加多个目录和多个单文件来源，查看每项文件数量，单独移除或清空队列；处理时保留待处理项目。
- **批量拖放：** 一次拖入多个目录或文件，并保留目录层级。
- **明暗主题：** 首次启动跟随系统，也可手动切换并记住选择。
- **响应式布局：** 宽屏下输入区与设置并排显示，小屏下自动调整排列。
- **ZIP 导出：** 流式生成并分块写入，显示处理进度；成功后再将临时文件移动为最终 ZIP。失败时尝试清理 `.incomplete` 临时文件。
- **离线发行：** NeutralinoJS 运行时随项目提供，`app/` 资源嵌入单文件可执行程序；发行版不依赖 Node.js 或联网获取前端库。
- **现代构建依赖：** Vite 8、NeutralinoJS 6；fflate、lz-string 和 Material Web 由 npm 管理，构建时打包到发行资源。

## 与上游的关系

上游 [RPG-Maker-MV-Decrypter-Remaster](https://github.com/linfen0/RPG-Maker-MV-Decrypter-Remaster) 已提供增强版解密器、批处理、Material Design 3 界面、预览和多语言等工作。本项目在其基础上新增/调整的重点是 NeutralinoJS 桌面封装、原生文件选择与保存、桌面 ZIP 分块写入与进度、离线发行包，以及现代化 npm/Vite 构建和依赖管理。原有解密处理能力和上游已有特性不作为本项目独创成果。

本项目不是上游项目的官方发行版。遇到解密核心或上游原有功能的问题，欢迎同时查阅或向上游项目反馈；桌面封装和本项目新增改动可在本仓库讨论。

## 桌面版构建与使用

构建需要 Node.js 22 或更高版本（Vite 8 要求 Node.js 20.19+ 或 22.12+）。最终桌面程序运行不需要 Node.js。

```bash
npm ci
npm run build
npm run desktop
```

`npm run build` 从仓库 `bin/` 复制 NeutralinoJS 运行时，不从 GitHub 下载；构建命令对后台子进程设置了超时。Windows x64 可执行文件位于：

```text
dist/RPG-Maker-MV-Decrypter-NeutralinoJS/RPG-Maker-MV-Decrypter-NeutralinoJS-win_x64.exe
```

开发网页模式可运行 `npm run dev`，然后打开 `http://127.0.0.1:5173`。升级 npm 依赖时运行 `npm update`，审阅并提交 `package-lock.json`；升级只会影响之后重新构建的发行包。

Windows 下也可直接使用根目录的薄启动器：`安装依赖.bat` → `scripts/install.ps1`（`npm ci` + 运行时检查）、`构建.bat` → `scripts/build.ps1`（依赖预检 + 单文件桌面构建 + 产物校验）、`清理.bat` → `scripts/cleanup.ps1`（删除 `node_modules`、`app`、`dist` 等可再生文件，保留 `bin/` 运行时）。

## 致谢与许可

- 感谢 [linfen0/RPG-Maker-MV-Decrypter-Remaster](https://github.com/linfen0/RPG-Maker-MV-Decrypter-Remaster) 的上游增强版工作。
- 感谢 [Petschko/RPG-Maker-MV-Decrypter](https://github.com/Petschko/RPG-Maker-MV-Decrypter) 原作者及贡献者提供核心工具和相关工作。
- 感谢 NeutralinoJS、Vite、fflate、lz-string、Material Web 及其他依赖项目的维护者。

本项目遵循仓库中的 MIT 许可；各依赖及上游内容仍分别遵循其原有许可。请在再分发时保留适用的版权和许可声明。
