import type { QueueFile } from '../domain/queue-model.ts';
import { prepareBatchFiles } from '../input/prepare-batch-files.ts';

export interface BatchPreflightOptions {
    processing: boolean;
    files: QueueFile[];
    native: boolean;
    readNativeFile(path: string): Promise<ArrayBuffer>;
    reportNoFiles(): void;
    reportReadError(message: string): void;
}

export type BatchPreflightResult =
    | { status: 'busy' }
    | { status: 'empty' }
    | { status: 'read-error' }
    | { status: 'ready'; files: QueueFile[] };

/** Checks whether a run can start and prepares selected native/browser inputs. */
export async function prepareBatchPreflight(options: BatchPreflightOptions): Promise<BatchPreflightResult> {
    if (options.processing) return { status: 'busy' };
    if (options.files.length === 0) {
        options.reportNoFiles();
        return { status: 'empty' };
    }
    try {
        const files = await prepareBatchFiles(options.files, options.native, options.readNativeFile);
        return { status: 'ready', files };
    } catch (error) {
        options.reportReadError(`Unable to read selected files: ${error instanceof Error ? error.message : String(error)}`);
        return { status: 'read-error' };
    }
}
