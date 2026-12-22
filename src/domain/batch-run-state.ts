export interface BatchRunSnapshot {
    processing: boolean;
    processed: number;
    total: number;
    failed: number;
    progress: number;
}

/** Owns the mutable progress and lifecycle state for one batch run. */
export class BatchRunState {
    private processing = false;
    private processed = 0;
    private total = 0;
    private failed = 0;

    get snapshot(): BatchRunSnapshot {
        return {
            processing: this.processing,
            processed: this.processed,
            total: this.total,
            failed: this.failed,
            progress: this.total > 0 ? this.processed / this.total : 0
        };
    }

    begin(total: number): void {
        if (this.processing) throw new Error('A batch is already running.');
        this.processing = true;
        this.processed = 0;
        this.failed = 0;
        this.total = Math.max(0, total);
    }

    record(processed: number, failed = 0): BatchRunSnapshot {
        this.processed = Math.min(this.total, this.processed + Math.max(0, processed));
        this.failed += Math.max(0, failed);
        return this.snapshot;
    }

    finish(waitingForZipSave = false): void {
        this.processing = waitingForZipSave;
    }

    cancel(): void {
        this.processing = false;
    }

    reset(): void {
        if (this.processing) return;
        this.processed = 0;
        this.total = 0;
        this.failed = 0;
    }
}
