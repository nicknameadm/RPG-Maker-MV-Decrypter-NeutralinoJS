import type { BatchWorkerOutput } from '../domain/worker-output.ts';
import type { BatchOutputMode } from '../domain/batch-config.ts';
import { getZipEntryPath } from './output-path.ts';

export interface WorkerResultHandlers {
    outputMode: BatchOutputMode;
    hasOutputDirectory: boolean;
    writeFile: (blob: Blob, relativePath: string, fileName: string) => Promise<void>;
    addZipFile: (path: string, blob: Blob) => void;
    addPreview: (blob: Blob, name: string, relativePath: string) => void;
}

export interface WorkerResultSummary {
    processed: number;
    failed: number;
    error?: string;
}

/** Route one worker response to its selected output and report counter/log effects. */
export async function handleWorkerResult(
    data: BatchWorkerOutput,
    handlers: WorkerResultHandlers
): Promise<WorkerResultSummary> {
    if (data.status === 'error') {
        return { processed: 1, failed: 1, error: `Error: ${data.fileName} - ${data.error}` };
    }

    try {
        if (handlers.outputMode === 'folder' && handlers.hasOutputDirectory) {
            await handlers.writeFile(data.blob, data.relativePath, data.fileName);
        } else if (handlers.outputMode === 'zip') {
            handlers.addZipFile(getZipEntryPath(data.relativePath, data.fileName), data.blob);
        }
    } catch (error) {
        return {
            processed: 1,
            failed: 1,
            error: `Save failed (${data.fileName}): ${error instanceof Error ? error.message : String(error)}`
        };
    }

    if (data.fileName.endsWith('.png')) handlers.addPreview(data.blob, data.fileName, data.relativePath);
    return { processed: 1, failed: 0 };
}
