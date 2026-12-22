/**
 * In-memory input queue.
 *
 * The model owns queue state but has no knowledge of the UI or the platform.
 * Files are intentionally kept as the original objects so browser File and
 * Neutralino file descriptors continue through the existing pipeline intact.
 */
export class QueueModel {
    constructor() {
        this.folderQueue = [];
        this.directFiles = [];
    }

    get batchFiles() {
        return [...this.directFiles, ...this.folderQueue.flatMap(folder => folder.files)];
    }

    addDirectFiles(files) {
        this.directFiles.push(...files);
    }

    addFolder(files, name, displayName = name) {
        if (!files.length) return null;
        const folder = {
            id: `folder-${Date.now()}-${this.folderQueue.length}`,
            name,
            displayName,
            files
        };
        files.forEach(file => { file.folderId = folder.id; });
        this.folderQueue.push(folder);
        return folder;
    }

    removeFolder(id) {
        this.folderQueue = this.folderQueue.filter(folder => folder.id !== id);
    }

    clearDirectFiles() {
        this.directFiles = [];
    }

    clear() {
        this.folderQueue = [];
        this.directFiles = [];
    }
}

export const queue = new QueueModel();
