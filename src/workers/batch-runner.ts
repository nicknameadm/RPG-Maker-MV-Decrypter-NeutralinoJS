import type { WorkerTaskConfig, WorkerTaskFile } from '../domain/batch-task.ts';
import type { BatchWorkerOutput } from '../domain/worker-output.ts';
export type { BatchWorkerOutput } from '../domain/worker-output.ts';

export interface BatchWorker {
    postMessage(message: unknown, transfer?: Transferable[]): void;
    terminate(): void;
    onerror: ((event: ErrorEvent) => void) | null;
    onmessage: ((event: MessageEvent<BatchWorkerOutput> & { target: BatchWorker }) => void) | null;
}

export interface BatchRunnerOptions<TFile extends WorkerTaskFile> {
    files: TFile[];
    config: WorkerTaskConfig;
    workerCount: number;
    createWorker: () => BatchWorker;
    prepareFile?: (file: TFile) => Promise<{ file: TFile; transfer?: Transferable[] }>;
    onResult: (output: BatchWorkerOutput) => Promise<void> | void;
    onWorkerError: (error: ErrorEvent) => void;
    onFinished: () => void;
}

/** Own worker creation, task dispatch, response recycling and shutdown for a batch. */
export class BatchRunner<TFile extends WorkerTaskFile> {
    private readonly workers: BatchWorker[] = [];
    private readonly idleWorkers: BatchWorker[] = [];
    private readonly pendingFiles: TFile[];
    private readonly options: BatchRunnerOptions<TFile>;
    private readonly inFlight = new Map<BatchWorker, TFile>();
    private finished = false;

    constructor(options: BatchRunnerOptions<TFile>) {
        this.options = options;
        this.pendingFiles = [...options.files];
    }

    start(): boolean {
        for (let index = 0; index < this.options.workerCount; index++) {
            try {
                const worker = this.options.createWorker();
                worker.onmessage = event => { void this.handleMessage(event); };
                worker.onerror = event => { void this.handleWorkerError(worker, event); };
                this.workers.push(worker);
                this.idleWorkers.push(worker);
            } catch (error) {
                this.options.onWorkerError(new ErrorEvent('error', {
                    message: error instanceof Error ? error.message : String(error)
                }));
            }
        }
        if (this.workers.length === 0) return false;
        this.dispatch();
        return true;
    }

    terminate(): void {
        for (const worker of this.workers) worker.terminate();
        this.workers.length = 0;
        this.idleWorkers.length = 0;
        this.inFlight.clear();
    }

    private async handleMessage(event: MessageEvent<BatchWorkerOutput> & { target: BatchWorker }): Promise<void> {
        try {
            await this.options.onResult(event.data);
        } catch (error) {
            this.options.onWorkerError(new ErrorEvent('error', {
                message: error instanceof Error ? error.message : String(error)
            }));
        } finally {
            this.inFlight.delete(event.target);
            if (this.workers.includes(event.target)) this.idleWorkers.push(event.target);
            this.dispatch();
        }
    }

    private async handleWorkerError(worker: BatchWorker, event: ErrorEvent): Promise<void> {
        if (this.finished || !this.workers.includes(worker)) return;
        const file = this.inFlight.get(worker);
        this.inFlight.delete(worker);
        this.workers.splice(this.workers.indexOf(worker), 1);
        const idleIndex = this.idleWorkers.indexOf(worker);
        if (idleIndex >= 0) this.idleWorkers.splice(idleIndex, 1);
        worker.terminate();
        this.options.onWorkerError(event);

        if (file) {
            await this.reportWorkerFailure(file, event.message || 'Worker stopped unexpectedly.');
        }

        if (this.workers.length === 0) {
            while (this.pendingFiles.length > 0) {
                const pending = this.pendingFiles.shift()!;
                await this.reportWorkerFailure(pending, 'No worker is available to process this file.');
            }
        }
        this.dispatch();
    }

    private async reportWorkerFailure(file: TFile, message: string): Promise<void> {
        try {
            await this.options.onResult({
                status: 'error',
                fileName: file.name,
                relativePath: file.relativePath,
                error: message
            });
        } catch (error) {
            this.options.onWorkerError(new ErrorEvent('error', {
                message: error instanceof Error ? error.message : String(error)
            }));
        }
    }

    private dispatch(): void {
        if (this.finished) return;
        while (this.idleWorkers.length > 0 && this.pendingFiles.length > 0) {
            const worker = this.idleWorkers.pop()!;
            const file = this.pendingFiles.shift()!;
            this.inFlight.set(worker, file);
            if (this.options.prepareFile) {
                void this.dispatchFile(worker, file);
            } else {
                worker.postMessage({
                    file,
                    ...this.options.config,
                    relativePath: file.relativePath || file.name
                });
            }
        }
        this.finishIfIdle();
    }

    private async dispatchFile(worker: BatchWorker, file: TFile): Promise<void> {
        try {
            const prepared = this.options.prepareFile
                ? await this.options.prepareFile(file)
                : { file };
            const message = {
                file: prepared.file,
                ...this.options.config,
                relativePath: prepared.file.relativePath || prepared.file.name
            };
            worker.postMessage(message, prepared.transfer);
        } catch (error) {
            this.inFlight.delete(worker);
            await this.options.onResult({
                status: 'error',
                fileName: file.name,
                relativePath: file.relativePath,
                error: error instanceof Error ? error.message : String(error)
            });
            this.idleWorkers.push(worker);
            this.dispatch();
        }
    }

    private finishIfIdle(): void {
        if (this.pendingFiles.length !== 0 || this.idleWorkers.length !== this.workers.length) return;
        this.finished = true;
        this.terminate();
        this.options.onFinished();
    }
}
