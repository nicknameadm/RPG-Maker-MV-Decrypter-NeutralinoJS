# Changelog

## v1.1.0 - 2026-12-22

- Reorganized the project around a clearer `public/` source tree and `tools/` build tooling, following the Neutralino + Vite template's separation of application resources and build utilities.
- Changed the Neutralino resource root from `resources/` to `app/` and simplified the build pipeline so Vite writes directly to the Neutralino staging directory.
- Centralized vendor asset preparation for FileSaver.js, JSZip, and lz-string, with generated vendor files and staging data cleaned after each build.
- Removed obsolete source directories, legacy helper methods, and unused build-time copying logic.
- Verified `npm run build` produces the seven platform executables and leaves no `app/`, `resources/`, `.build/`, or temporary vendor directories behind.
