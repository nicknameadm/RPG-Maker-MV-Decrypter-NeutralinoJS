import type { QueueFile } from '../domain/queue-model.ts';

export interface BatchPreflightOptions {
    processing: boolean;
    files: QueueFile[];
    reportNoFiles(): void;
}

export type BatchPreflightResult =
    | { status: 'busy' }
    | { status: 'empty' }
    | { status: 'ready'; files: QueueFile[] };

/** 检查批处理能否启动，并保留轻量文件描述符供工作线程按需读取。 */
export async function prepareBatchPreflight(options: BatchPreflightOptions): Promise<BatchPreflightResult> {
    if (options.processing) return { status: 'busy' };
    if (options.files.length === 0) {
        options.reportNoFiles();
        return { status: 'empty' };
    }
    return { status: 'ready', files: [...options.files] };
}
