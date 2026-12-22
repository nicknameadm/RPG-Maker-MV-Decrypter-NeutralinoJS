export interface NativeBatchFile {
    path: string;
    name: string;
    relativePath: string;
    buffer?: ArrayBuffer;
}

export type BatchInputFile<TNative extends NativeBatchFile> = File | TNative;

/** Reads native inputs before workers start; browser File objects pass through unchanged. */
export async function prepareBatchFiles<TNative extends NativeBatchFile>(
    files: readonly BatchInputFile<TNative>[],
    isNative: boolean,
    readBinaryFile: (path: string) => Promise<ArrayBuffer>
): Promise<Array<BatchInputFile<TNative>>> {
    if (!isNative) return [...files];
    return Promise.all(files.map(async file => {
        if (file instanceof File) return file;
        return { ...file, buffer: await readBinaryFile(file.path) };
    }));
}
