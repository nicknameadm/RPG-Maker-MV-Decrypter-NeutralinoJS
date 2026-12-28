# Source module audit

Audit scope: all TypeScript source files under `src/` (44 files), reviewed on 2026-12-22; now 45 files after `src/ui/icon.ts` was added in v1.4.6. The application entry point is `src/batch.ts`, referenced by `index.html`; `src/workers/worker-entry.ts` is the worker entry point created by the batch orchestrator.

## Module responsibilities and boundaries

| Module         | Responsibility                                                                                                               | Allowed dependencies / boundary evidence                                                                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain`       | Queue, batch configuration/state, resource and worker message contracts.                                                     | No imports from application layers. `BatchWorkerOutput` is defined here so `output` and `workers` share a contract without depending on one another.                              |
| `input`        | Browser selection, native drop collection, grouping, and batch input preparation.                                            | Depends on `domain`; platform-specific reads are injected at the boundary.                                                                                                        |
| `output`       | Output path construction, destination choice, browser/native file writing contracts, ZIP writing, and worker-result routing. | Depends on `domain`; declares service contracts (ports) and has no imports from `platform` or `workers`.                                                                          |
| `platform`     | Neutralino integration and native input, output, and filesystem adapters.                                                    | Implements output service contracts and imports domain contracts where needed. Native path normalization is kept here; output decision logic does not know Neutralino path rules. |
| `core`         | RPG file representation, decryption/encryption, and core errors.                                                             | No imports from UI, controllers, workers, input, output, or platform.                                                                                                             |
| `workers`      | Worker pool/runner lifecycle, batch orchestration, preflight, completion, and worker output handling.                        | Depends on domain, core, input preparation, and output operations; does not import UI or controllers.                                                                             |
| `ui`           | DOM event bindings, rendering, appearance, localization, queue presentation/actions, and UI controllers.                     | Depends on domain/core types; no imports from workers, controllers, platform, input, or output.                                                                                   |
| `controllers`  | Application composition: connects domain state, UI, input, platform, worker orchestration, and output.                       | This is the composition root and may depend on the above modules. Repeated key-detection result wiring was extracted into `detectSelectedKey()` in this audit.                    |
| `src/batch.ts` | Vite/Neutralino application bootstrap and stylesheet entry.                                                                  | Imports the platform bootstrap, controller entry, and the icon element (`src/ui/icon.ts`); referenced by `index.html`.                                                            |

## Confirmed findings and disposition

- `src/domain/batch-config.ts` previously depended on worker-pool task types. Task contracts were moved to `src/domain/batch-task.ts`; the runner and startup modules now import them directly, and the obsolete worker-pool module was removed.
- `src/output/worker-result.ts` previously depended on `src/workers/batch-runner.ts` for `BatchWorkerOutput`. The result union now lives in `src/domain/worker-output.ts`; the runner retains a type re-export for compatibility.
- `src/platform/native-output.ts` redundantly declared filesystem methods already inherited from `NativeOutputFileSystem`; duplicate declarations were removed.
- `src/output/output-target.ts` previously imported `normalizeNativeBasePath()` from `platform`. Native folder path normalization now occurs in `src/platform/native-output.ts`; `tests/business-core.test.mjs` checks drive-root normalization at the adapter boundary.
- The controller repeated key-detection setup and result callbacks for native and browser selection. Both paths now call `detectSelectedKey()`.
- `updatePage()` in `src/ui/i18n.ts` is internal to that module and is not exported. The obsolete native-file loader was removed after checking its call sites; current native selection uses `nativeInput.chooseFiles()`.

## Reference and verification checks

- Export/function references were searched across `src`, `tests`, and build/config files. Entrypoints are referenced by HTML or worker creation; shared helpers have call sites or focused tests. No additional unreferenced exported implementation was confirmed in this pass.
- Dependency checks covered imports per module, including domain-to-application, core-to-application, UI-to-controller/worker/platform/input/output, worker-to-UI/controller, and output-to-worker directions. The checks found no remaining matches for those prohibited directions.
- Automated verification after the audit changes: `npm test` (41 passing), `npm run typecheck`, `git diff --check`, and `npm run build`.
- Build notes: Neutralino packaging emits three `.note` section offset warnings; the build still completes and produces `dist`. The Vite warning about a main JS chunk above 500 kB, observed during the audit, was resolved in v1.4.6.

## Boundary-effect assessment

Current layering has a useful stopping point for routine modularization: core and domain remain independent of UI/platform, input/output expose operation-level functions and contracts, workers own worker lifecycle, and the controller is an explicit composition root. Further file splitting by itself is unlikely to improve maintainability and can add indirection. Changes remain worthwhile when a concrete dependency violation, independently changing responsibility, repeated policy, or focused test seam is identified. Performance streaming and visual redesign are separate objectives and should be assessed against their own requirements and measurements.

This document records the source tree and call-site evidence checked in this audit. Future source modules or boundary changes should update the table and rerun the listed checks.
