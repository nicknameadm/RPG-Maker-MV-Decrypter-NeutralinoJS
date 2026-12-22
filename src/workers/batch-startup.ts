import type { BatchWorker, BatchWorkerOutput } from './batch-runner.ts';
import type { WorkerTaskConfig, WorkerTaskFile } from '../domain/batch-task.ts';
import { BatchRunner } from './batch-runner.ts';

export interface BatchStartupOptions<TFile extends WorkerTaskFile> {
    files: TFile[];
    config: WorkerTaskConfig;
    workerCount: number;
    createWorker: () => BatchWorker;
    prepareFile?: (file: TFile) => Promise<{ file: TFile; transfer?: Transferable[] }>;
    onResult: (output: BatchWorkerOutput) => Promise<void> | void;
    onWorkerError: (error: ErrorEvent) => void;
    onFinished: () => void;
}

/** Create and start a batch runner, returning null when no worker can be made. */
export function startBatchWorkers<TFile extends WorkerTaskFile>(
    options: BatchStartupOptions<TFile>
): BatchRunner<TFile> | null {
    const runner = new BatchRunner(options);
    return runner.start() ? runner : null;
}
