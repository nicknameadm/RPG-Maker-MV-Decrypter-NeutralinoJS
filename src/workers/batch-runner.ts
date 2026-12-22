import type { WorkerTaskConfig, WorkerTaskFile } from './worker-pool.ts';
import type { BatchWorkerOutput } from '../domain/worker-output.ts';
import { dispatchWorkerTasks } from './worker-pool.ts';
export type { BatchWorkerOutput } from '../domain/worker-output.ts';

export interface BatchWorker {
    postMessage(message: unknown): void;
    terminate(): void;
    onerror: ((event: ErrorEvent) => void) | null;
    onmessage: ((event: MessageEvent<BatchWorkerOutput> & { target: BatchWorker }) => void) | null;
}

export interface BatchRunnerOptions<TFile extends WorkerTaskFile> {
    files: TFile[];
    config: WorkerTaskConfig;
    workerCount: number;
    createWorker: () => BatchWorker;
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
                worker.onerror = event => this.options.onWorkerError(event);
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
    }

    private async handleMessage(event: MessageEvent<BatchWorkerOutput> & { target: BatchWorker }): Promise<void> {
        try {
            await this.options.onResult(event.data);
        } catch (error) {
            this.options.onWorkerError(new ErrorEvent('error', {
                message: error instanceof Error ? error.message : String(error)
            }));
        } finally {
            this.idleWorkers.push(event.target);
            this.dispatch();
        }
    }

    private dispatch(): void {
        if (this.finished) return;
        dispatchWorkerTasks(
            this.pendingFiles,
            this.idleWorkers,
            this.workers.length,
            this.options.config,
            () => {
                this.finished = true;
                this.terminate();
                this.options.onFinished();
            }
        );
    }
}
