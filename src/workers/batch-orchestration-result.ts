import type { BatchOrchestrationResult } from './batch-orchestrator.ts';
import type { WorkerTaskFile } from '../domain/batch-task.ts';
import type { OutputDirectoryHandle } from '../output/file-output.ts';
import type { BatchOutputMode } from '../domain/batch-config.ts';

export interface BatchOrchestrationResultActions {
    cancelRun(): void;
    setStartDisabled(disabled: boolean): void;
    showAlert(message: string): void;
    log(message: string): void;
    applyTarget(mode: BatchOutputMode, handle: OutputDirectoryHandle | string | null): void;
    startZip(): void;
    cancelledMessage: string;
    workerUnavailableMessage: string;
    fallbackMessage: string;
}

/** Applies cancellation, startup failure, or successful target setup to the batch UI/state. */
export function applyBatchOrchestrationResult<TFile extends WorkerTaskFile>(
    result: BatchOrchestrationResult<TFile>,
    actions: BatchOrchestrationResultActions
): boolean {
    if (result.status === 'cancelled') {
        actions.log(actions.cancelledMessage);
        actions.cancelRun();
        actions.setStartDisabled(false);
        return false;
    }
    if (result.status === 'worker-unavailable') {
        actions.showAlert(actions.workerUnavailableMessage);
        actions.cancelRun();
        actions.setStartDisabled(false);
        return false;
    }

    const target = result.target;
    const handle = target.status === 'ready' ? target.handle : null;
    actions.applyTarget(target.mode, handle);
    if (target.status === 'fallback') actions.log(actions.fallbackMessage);
    if (target.mode === 'zip') actions.startZip();
    return true;
}
