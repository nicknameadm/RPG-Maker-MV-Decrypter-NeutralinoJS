# RPG-Maker-MV-Decrypter-NeutralinoJS

[English](README_EN.md) | [简体中文](README_ZH.md)

---

> [!IMPORTANT]
> **This project is no longer maintained.**
>
> Due to performance bottlenecks in NeutralinoJS, this project can no longer meet the performance and memory requirements of processing large resource batches. It is no longer maintained, and no further feature updates or bug fixes will be provided.
>
> Development has moved to a new repository, rewritten with **Tauri 2 + Rust + React + TypeScript**: **[RPG Maker Asset Studio](https://github.com/nicknameadm/RPG-Maker-Asset-Studio)**.
>
> The new project is maintained by the same author and continues to provide RPG Maker MV / MZ resource decryption, encryption, and restoration, with improvements to processing performance, memory usage, and queue scheduling. New users should use the new project instead.

## Introduction

This is a community continuation based on [linfen0/RPG-Maker-MV-Decrypter-Remaster](https://github.com/linfen0/RPG-Maker-MV-Decrypter-Remaster). We appreciate and respect the upstream maintainers and contributors. This project retains the upstream enhanced decrypter as its foundation and focuses on desktop packaging, build tooling, and desktop usability. The upstream project is itself derived from [Petschko/RPG-Maker-MV-Decrypter](https://github.com/Petschko/RPG-Maker-MV-Decrypter); the original author and contributors remain credited for the underlying work.

The application decrypts, encrypts, and restores resource files from RPG Maker MV/MZ games. Its desktop edition is packaged with NeutralinoJS. End users can run a built release without Node.js or downloading a runtime over the network.

## Screenshots

### Decryption workspace

![Decryption workspace](docs/screenshots/decrypt-panel.png)

### Multi-source file queue

![Multi-source file queue](docs/screenshots/file-queue.png)

## Features

- **Batch processing:** Web Workers process files while preserving directory structure.
- **Low-overhead output:** Results are written directly to a folder or ZIP without image previews, reducing extra CPU and memory work during processing.
- **Bilingual UI:** Simplified Chinese and English.
- **Desktop file operations:** Native file/folder selection, drag-and-drop input, output directory selection, and ZIP save dialog.
- **Multi-source file queue:** Add multiple folders and individual files, review per-entry file counts, remove entries or clear the queue, and keep pending items available while processing.
- **Batch drag and drop:** Drop multiple folders or files at once while preserving folder structure.
- **Light and dark themes:** Follow the system theme on first launch, or choose a theme manually and keep that preference.
- **Responsive layout:** Place input and settings side by side on wide screens and adapt to smaller screens.
- **ZIP export:** Streamed generation and chunked writes with progress; the temporary file is moved to its final ZIP name only after success. Failed exports attempt to remove the `.incomplete` file.
- **Offline desktop release:** NeutralinoJS runtimes are supplied in the repository and the `app/` resources are embedded in standalone executables. Releases require neither Node.js nor network access to load frontend libraries.
- **Modern build dependencies:** Vite 8 and NeutralinoJS 6; fflate, lz-string, and Material Web are managed by npm and bundled into the release resources.

## Relationship to upstream

The upstream [RPG-Maker-MV-Decrypter-Remaster](https://github.com/linfen0/RPG-Maker-MV-Decrypter-Remaster) already provides the enhanced decrypter, batch processing, Material Design 3 interface, previews, and localization. This project builds on that work, with its main additions and changes being NeutralinoJS desktop packaging, native file selection and saving, desktop ZIP streaming/progress, offline releases, and a modernized npm/Vite build and dependency workflow. Existing decrypter logic and upstream features are not claimed as original work here.

This repository is an independent community derivative, not an official release of the upstream project. For issues in the decryption core or features already present upstream, please also consult or report to the upstream repository. Desktop packaging and changes specific to this project can be discussed here.

## Desktop build and usage

Building requires Node.js 22 or later (Vite 8 requires Node.js 20.19+ or 22.12+). The built desktop application does not require Node.js to run.

```bash
npm ci
npm run build
npm run desktop
```

`npm run build` copies NeutralinoJS runtimes from the repository's `bin/` directory and does not download them from GitHub. Build subprocesses have time limits. The Windows x64 executable is written to:

```text
dist/RPG-Maker-MV-Decrypter-NeutralinoJS/RPG-Maker-MV-Decrypter-NeutralinoJS-win_x64.exe
```

For browser development, run `npm run dev` and open `http://127.0.0.1:5173`. To upgrade npm dependencies, run `npm update`, review the changes, and commit `package-lock.json`; updates are included in releases only after rebuilding.

On Windows you can also use the thin launchers in the repository root: `安装依赖.bat` → `scripts/install.ps1` (`npm ci` + runtime check), `构建.bat` → `scripts/build.ps1` (dependency precheck + standalone desktop build + artifact check), and `清理.bat` → `scripts/cleanup.ps1` (removes regenerable files such as `node_modules`, `app/`, and `dist/`, while keeping the `bin/` runtimes).

## Credits and license

- Thanks to [linfen0/RPG-Maker-MV-Decrypter-Remaster](https://github.com/linfen0/RPG-Maker-MV-Decrypter-Remaster) for its upstream enhanced version.
- Thanks to [Petschko/RPG-Maker-MV-Decrypter](https://github.com/Petschko/RPG-Maker-MV-Decrypter), its original author, and contributors for the core tool and related work.
- Thanks to the maintainers of NeutralinoJS, Vite, fflate, lz-string, Material Web, and other dependencies.

This project follows the MIT license in the repository. Upstream content and dependencies remain subject to their respective licenses; retain applicable copyright and license notices when redistributing.
