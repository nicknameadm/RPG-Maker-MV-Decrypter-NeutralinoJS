import { isSupportedResource } from '../domain/resource-types.ts';

export type DroppedFile = File & { path?: string; relativePath: string };
export interface DroppedDirectoryGroup {
    name: string;
    files: DroppedFile[];
}

interface EntryFile extends FileSystemEntry {
    file(success: (file: File) => void, error?: (error: DOMException) => void): void;
}
interface EntryDirectory extends FileSystemEntry {
    createReader(): { readEntries(success: (entries: FileSystemEntry[]) => void, error?: (error: DOMException) => void): void };
}
export interface NativeDropResult {
    directoryGroups: DroppedDirectoryGroup[];
    droppedFiles: DroppedFile[];
}

/** Read all native drag items before awaiting, then collect directory trees and standalone files. */
export async function collectNativeDrop(dataTransfer: DataTransfer): Promise<NativeDropResult> {
    const items: Array<{ entry: FileSystemEntry | null; file: File | null }> = [];
    const transferItems = dataTransfer.items;
    for (let index = 0; index < transferItems.length; index++) {
        const item = transferItems[index];
        const entry = item.webkitGetAsEntry();
        items.push({ entry, file: item.getAsFile() });
    }

    const directoryGroups: DroppedDirectoryGroup[] = [];
    const droppedFiles: DroppedFile[] = [];
    const knownFiles = new Set<string>();

    function addDroppedFile(file: File | null, relativePath: string): void {
        if (!file || !isSupportedResource(file.name)) return;
        const dropped = file as DroppedFile;
        const key = dropped.path || dropped.webkitRelativePath || relativePath || dropped.name;
        if (knownFiles.has(key)) return;
        dropped.relativePath = relativePath || dropped.webkitRelativePath || dropped.name;
        knownFiles.add(key);
        droppedFiles.push(dropped);
    }

    async function visitEntry(entry: FileSystemEntry, relativePath: string, files: DroppedFile[]): Promise<void> {
        if (entry.isFile) {
            await new Promise<void>((resolve, reject) => (entry as EntryFile).file(file => {
                if (isSupportedResource(file.name)) {
                    const dropped = file as DroppedFile;
                    const key = dropped.path || relativePath || dropped.name;
                    if (!files.some(item => (item.path || item.relativePath || item.name) === key)) {
                        dropped.relativePath = relativePath || dropped.name;
                        files.push(dropped);
                    }
                }
                resolve();
            }, reject));
            return;
        }
        if (!entry.isDirectory) return;

        const reader = (entry as EntryDirectory).createReader();
        let entries: FileSystemEntry[];
        do {
            entries = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
            for (const child of entries) {
                await visitEntry(child, relativePath ? `${relativePath}/${child.name}` : child.name, files);
            }
        } while (entries.length > 0);
    }

    for (const { entry, file } of items) {
        if (entry?.isDirectory) {
            const files: DroppedFile[] = [];
            await visitEntry(entry, entry.name, files);
            directoryGroups.push({ name: entry.name, files });
        } else if (entry?.isFile) {
            await new Promise<void>((resolve, reject) => (entry as EntryFile).file(file => {
                addDroppedFile(file, entry.name);
                resolve();
            }, reject));
        } else if (file) {
            addDroppedFile(file, file.webkitRelativePath || file.name);
        }
    }

    // Some WebViews expose a more complete FileList than DataTransfer.items.
    for (const file of Array.from(dataTransfer.files)) addDroppedFile(file, file.webkitRelativePath || file.name);

    return { directoryGroups, droppedFiles };
}
