import { chooseOutputTarget, type OutputTargetResult } from '../output/output-target.ts';
import { startBatchWorkers } from './batch-startup.ts';
import type { BatchRunner, BatchWorkerOutput } from './batch-runner.ts';
import type { WorkerTaskConfig, WorkerTaskFile } from '../domain/batch-task.ts';
import type { OutputDirectoryHandle } from '../output/file-output.ts';

export interface BatchOrchestrationOptions<TFile extends WorkerTaskFile> {
    files: TFile[];
    mode: 'folder' | 'zip';
    isNative: boolean;
    supportsBrowserFolder: boolean;
    chooseNativeFolder(): Promise<string | null>;
    chooseBrowserFolder(): Promise<OutputDirectoryHandle>;
    chooseNativeZip?: () => Promise<string | null>;
    config: WorkerTaskConfig;
    workerCount: number;
    createWorker(): Worker;
    prepareFile?: (file: TFile) => Promise<{ file: TFile; transfer?: Transferable[] }>;
    onResult(data: BatchWorkerOutput): void | Promise<void>;
    onWorkerError(error: ErrorEvent): void;
    onFinished(): void;
    onTargetReady?(target: Exclude<OutputTargetResult, { status: 'cancelled' }>): void;
}

export type BatchOrchestrationResult<TFile extends WorkerTaskFile> =
    | { status: 'cancelled'; target: Extract<OutputTargetResult, { status: 'cancelled' }> }
    | { status: 'started'; target: Exclude<OutputTargetResult, { status: 'cancelled' }>; runner: BatchRunner<TFile> }
    | { status: 'worker-unavailable'; target: Exclude<OutputTargetResult, { status: 'cancelled' }> };

/** Chooses output and starts workers as one testable batch lifecycle operation. */
export async function orchestrateBatch<TFile extends WorkerTaskFile>(
    options: BatchOrchestrationOptions<TFile>
): Promise<BatchOrchestrationResult<TFile>> {
    const target = await chooseOutputTarget({
        mode: options.mode,
        isNative: options.isNative,
        supportsBrowserFolder: options.supportsBrowserFolder,
        chooseNativeFolder: options.chooseNativeFolder,
        chooseBrowserFolder: options.chooseBrowserFolder,
        chooseNativeZip: options.chooseNativeZip
    });
    if (target.status === 'cancelled') return { status: 'cancelled', target };
    options.onTargetReady?.(target);
    const runner = startBatchWorkers({
        files: options.files,
        config: options.config,
        workerCount: options.workerCount,
        createWorker: options.createWorker,
        prepareFile: options.prepareFile,
        onResult: options.onResult,
        onWorkerError: options.onWorkerError,
        onFinished: options.onFinished
    });
    if (!runner) return { status: 'worker-unavailable', target };
    return { status: 'started', target, runner };
}
