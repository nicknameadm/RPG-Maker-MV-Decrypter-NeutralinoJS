import type { BatchRunState, BatchRunSnapshot } from '../domain/batch-run-state.ts';
import type { BatchWorkerOutput } from './batch-runner.ts';
import { handleWorkerResult, type WorkerResultHandlers } from '../output/worker-result.ts';

export interface WorkerOutputUI {
    progress(value: number): void;
    status(value: string): void;
    log(message: string): void;
    processingLabel(): string;
    saveErrorLabel(): string;
}

/** Routes one worker response, records its outcome, and publishes progress to the UI. */
export async function processWorkerOutput(
    data: BatchWorkerOutput,
    state: BatchRunState,
    handlers: WorkerResultHandlers,
    ui: WorkerOutputUI
): Promise<BatchRunSnapshot> {
    const result = await handleWorkerResult(data, handlers);
    const snapshot = state.record(result.processed, result.failed);
    if (result.error) ui.log(result.error.replace('Save failed', ui.saveErrorLabel()));
    ui.progress(snapshot.progress);
    ui.status(`${ui.processingLabel()} ${snapshot.processed}/${snapshot.total}`);
    return snapshot;
}
