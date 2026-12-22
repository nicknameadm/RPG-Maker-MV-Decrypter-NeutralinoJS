import { isSupportedResource } from '../domain/resource-types.ts';
import type { QueueFile } from '../domain/queue-model.ts';
import { groupBrowserFolders } from './file-groups.ts';

export interface BrowserSelectionResult {
    folders: Array<{ name: string; files: QueueFile[] }>;
    directFiles: QueueFile[];
}

interface FileInputLike extends EventTarget {
    files: FileList | null;
    value: string;
}

/** Collects and classifies a browser input or drag event, then clears file inputs. */
export function collectBrowserSelection(
    event: Event,
    folderInput: HTMLInputElement
): BrowserSelectionResult | null {
    const target = event.target;
    const transfer = (event as DragEvent).dataTransfer ?? null;
    const isFileInput = (value: EventTarget | null): value is FileInputLike =>
        value !== null && 'files' in value && 'value' in value;
    if (!isFileInput(target) && !transfer) return null;
    const files = (transfer
        ? Array.from(transfer.files)
        : Array.from((target as FileInputLike).files ?? []))
        .filter(file => isSupportedResource(file.name)) as QueueFile[];
    let folders: BrowserSelectionResult['folders'] = [];
    let directFiles: QueueFile[] = [];
    if (target === folderInput) folders = groupBrowserFolders(files);
    else {
        files.forEach(file => {
            const browserFile = file as File & { relativePath: string };
            browserFile.relativePath = browserFile.webkitRelativePath || browserFile.name;
        });
        directFiles = files;
    }
    if (isFileInput(target) && target.value) target.value = '';
    return { folders, directFiles };
}
