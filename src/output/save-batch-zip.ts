import type { StreamingZipBatch } from './streaming-zip.ts';

export interface SaveBatchZipOptions {
    zip: StreamingZipBatch;
    saveBrowserZip(blob: Blob): void;
    onProgress(percent: number): void;
    onSaved(): void;
    onError(error: unknown): void;
}

/** 完成增量 ZIP，并把浏览器端的最终 Blob 交给下载层。 */
export async function saveBatchZip(options: SaveBatchZipOptions): Promise<'saved' | 'cancelled' | 'failed'> {
    try {
        const blob = await options.zip.finish();
        if (blob) options.saveBrowserZip(blob);
        options.onProgress(100);
        options.onSaved();
        return 'saved';
    } catch (error) {
        try {
            await options.zip.abort();
        } catch (cleanupError) {
            options.onError(cleanupError);
        }
        options.onError(error);
        return 'failed';
    }
}
