# RPG-Maker-MV-Decrypter-NeutralinoJS

[English](README_EN.md) | [简体中文](README_ZH.md)

> [!IMPORTANT]
> **This project is in limited development (occasional maintenance only).**
>
> It is no longer planned for in-depth development: NeutralinoJS couldn't keep up on speed or memory when processing large batches of assets, so new features are not planned, and timely responses to issues and pull requests are not guaranteed. The author may only tinker with small fixes or tweaks every now and then when they have some spare time.
>
> For an actively maintained and more capable version, the project has been rewritten with **Tauri 2 + Rust + Solid** and moved to a new repository: **[RPG Maker Asset Studio](https://github.com/nicknameadm/RPG-Maker-Asset-Studio)**. More feature-rich, faster, and lighter on memory. It is recommended to use the new project instead.

## What is this

A tool for RPG Maker MV / MZ game assets: it can **decrypt, encrypt, and restore** resource files.

The algorithms and core features come from [linfen0/RPG-Maker-MV-Decrypter-Remaster](https://github.com/linfen0/RPG-Maker-MV-Decrypter-Remaster) (which itself derives from [Petschko/RPG-Maker-MV-Decrypter](https://github.com/Petschko/RPG-Maker-MV-Decrypter)). What this project adds on top is packaging all of that into a **ready-to-run desktop app**: wrapped with NeutralinoJS, download and run, no Node.js required and no network access needed.

## Screenshots

![Decryption workspace](docs/screenshots/decrypt-panel.png)

![Multi-source file queue](docs/screenshots/file-queue.png)

## Features

- **Batch processing:** Web Workers process files in parallel while keeping the directory structure.
- **Direct output:** results go straight into the destination folder or ZIP — no image previews generated, saving CPU and memory.
- **Multi-source queue:** keep adding folders and files, each entry shows its file count, remove entries individually or clear everything at once; items added during a run wait in line.
- **Batch drag and drop:** drop multiple folders or files at once, folder structure preserved.
- **Native file operations:** picking files, folders, output locations, and saving ZIPs all use system dialogs.
- **ZIP export:** written incrementally as files finish, with a progress bar; the temp file is only renamed to the final ZIP after everything succeeds, and failed exports clean up their `.incomplete` temp files.
- **Bilingual UI:** switch between Simplified Chinese and English with one click; the light/dark theme follows the system on first launch, and manual choices are remembered.
- **Offline releases:** the NeutralinoJS runtime and all assets are packed into a single exe that runs on any machine.

## Relationship to upstream

The decrypt/encrypt core comes from upstream [RPG-Maker-MV-Decrypter-Remaster](https://github.com/linfen0/RPG-Maker-MV-Decrypter-Remaster); this project's additions are the desktop packaging, native file operations, offline releases, and the modernized build. If the problem is in the decryption core or a feature that already exists upstream, please report it upstream; desktop-specific issues are welcome here.

## Build and usage

Building requires Node.js 22 or later; the built exe runs without Node.js.

```bash
npm ci
npm run build
npm run desktop
```

- NeutralinoJS runtimes come from the repository's `bin/` directory; nothing is downloaded from the network at build time.
- `npm run build` checks formatting and runs unit tests before packaging the single-file desktop app. `npm run desktop` launches the built app.
- The output is written to `dist/RPG-Maker-MV-Decrypter-NeutralinoJS/RPG-Maker-MV-Decrypter-NeutralinoJS-win_x64.exe`.
- For browser development, run `npm run dev` and open `http://127.0.0.1:5173`.
- To upgrade dependencies, run `npm update`, review the changes, and commit `package-lock.json`; upgrades only affect future builds.

On Windows you can also double-click the three launchers in the repository root: `安装依赖.bat` (install dependencies), `构建.bat` (build), and `清理.bat` (remove regenerable files such as `node_modules`, `app`, and `dist` while keeping the `bin/` runtimes). They call the PowerShell scripts under `scripts/`.

## Credits and license

- Thanks to the authors and contributors of [linfen0/RPG-Maker-MV-Decrypter-Remaster](https://github.com/linfen0/RPG-Maker-MV-Decrypter-Remaster) and [Petschko/RPG-Maker-MV-Decrypter](https://github.com/Petschko/RPG-Maker-MV-Decrypter) — the core capabilities are all theirs.
- Thanks to the maintainers of NeutralinoJS, Vite, fflate, lz-string, Material Web, Material Symbols, and other projects (icons are from Material Symbols, Apache-2.0).

This project follows the [MIT license](licence) in the repository. Upstream content and each dependency remain under their own licenses; retain the applicable copyright and license notices when redistributing.
