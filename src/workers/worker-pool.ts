import type { WorkerTaskConfig, WorkerTaskFile, WorkerTaskMessage } from '../domain/batch-task.ts';
export type { WorkerMode, WorkerTaskConfig, WorkerTaskFile, WorkerTaskMessage } from '../domain/batch-task.ts';

export interface MessageWorker {
    postMessage(message: unknown): void;
}

/** Assign pending files to idle workers; returns whether all work is finished. */
export function dispatchWorkerTasks<TFile extends WorkerTaskFile>(
    pendingFiles: TFile[],
    idleWorkers: MessageWorker[],
    totalWorkers: number,
    config: WorkerTaskConfig,
    onFinished: () => void
): boolean {
    while (idleWorkers.length > 0 && pendingFiles.length > 0) {
        const file = pendingFiles.shift()!;
        const worker = idleWorkers.pop()!;
        const message: WorkerTaskMessage<TFile> = {
            file,
            mode: config.mode,
            key: config.key,
            header: config.header,
            isMz: config.isMz,
            relativePath: file.relativePath || file.name
        };
        worker.postMessage(message);
    }

    const finished = pendingFiles.length === 0 && idleWorkers.length === totalWorkers;
    if (finished) onFinished();
    return finished;
}
