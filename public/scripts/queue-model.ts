/**
 * In-memory input queue.
 *
 * The model owns queue state but has no knowledge of the UI or the platform.
 * Files are intentionally kept as the original objects so browser File and
 * Neutralino file descriptors continue through the existing pipeline intact.
 */
export interface NativeQueueFile {
    path: string;
    name: string;
    relativePath: string;
    buffer?: ArrayBuffer;
}

export type QueueFile = (File | NativeQueueFile) & { folderId?: string };

export interface QueueFolder {
    id: string;
    name: string;
    displayName: string;
    files: QueueFile[];
}

export class QueueModel {
    folderQueue: QueueFolder[] = [];
    directFiles: QueueFile[] = [];

    get batchFiles(): QueueFile[] {
        return [...this.directFiles, ...this.folderQueue.flatMap(folder => folder.files)];
    }

    addDirectFiles(files: QueueFile[]): void {
        this.directFiles.push(...files);
    }

    addFolder(files: QueueFile[], name: string, displayName = name): QueueFolder | null {
        if (!files.length) return null;
        const folder: QueueFolder = {
            id: `folder-${Date.now()}-${this.folderQueue.length}`,
            name,
            displayName,
            files
        };
        files.forEach(file => { file.folderId = folder.id; });
        this.folderQueue.push(folder);
        return folder;
    }

    removeFolder(id: string): void {
        this.folderQueue = this.folderQueue.filter(folder => folder.id !== id);
    }

    clearDirectFiles(): void {
        this.directFiles = [];
    }

    clear(): void {
        this.folderQueue = [];
        this.directFiles = [];
    }
}

export const queue = new QueueModel();
