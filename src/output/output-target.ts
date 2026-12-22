import type { BatchOutputMode } from '../domain/batch-config.ts';
import type { OutputDirectoryHandle } from './file-output.ts';

export interface OutputTargetOptions {
    mode: BatchOutputMode;
    isNative: boolean;
    chooseNativeFolder: () => Promise<string | null>;
    chooseBrowserFolder: () => Promise<OutputDirectoryHandle>;
    chooseNativeZip?: () => Promise<string | null>;
    supportsBrowserFolder: boolean;
}

export type OutputTargetResult =
    | { status: 'ready'; mode: BatchOutputMode; handle: OutputDirectoryHandle | string | null }
    | { status: 'cancelled'; mode: BatchOutputMode }
    | { status: 'fallback'; mode: 'zip' };

/** Resolve the selected output directory or downgrade folder output to ZIP. */
export async function chooseOutputTarget(options: OutputTargetOptions): Promise<OutputTargetResult> {
    if (options.mode === 'zip') {
        if (options.isNative && options.chooseNativeZip) {
            try {
                const path = await options.chooseNativeZip();
                return path
                    ? { status: 'ready', mode: 'zip', handle: path }
                    : { status: 'cancelled', mode: 'zip' };
            } catch {
                return { status: 'cancelled', mode: 'zip' };
            }
        }
        return { status: 'ready', mode: 'zip', handle: null };
    }
    if (!options.isNative && !options.supportsBrowserFolder) return { status: 'fallback', mode: 'zip' };
    try {
        if (options.isNative) {
            const path = await options.chooseNativeFolder();
            if (!path) return { status: 'cancelled', mode: 'folder' };
            return { status: 'ready', mode: 'folder', handle: path };
        }
        return { status: 'ready', mode: 'folder', handle: await options.chooseBrowserFolder() };
    } catch {
        return { status: 'cancelled', mode: 'folder' };
    }
}
