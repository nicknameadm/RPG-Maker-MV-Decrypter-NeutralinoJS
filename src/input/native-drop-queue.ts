import type { QueueFile } from '../domain/queue-model.ts';

export interface NativeDropGroups {
    directoryGroups: Array<{ name: string; files: QueueFile[] }>;
    droppedFiles: QueueFile[];
}

export interface NativeDropQueueActions {
    addFolder(files: QueueFile[], name: string): void;
    addDirectFiles(files: QueueFile[]): void;
}

export interface NativeDropQueueResult {
    addedFolderCount: number;
    addedDirectFileCount: number;
    hasUnsupportedPaths: boolean;
}

function getRelativePath(file: QueueFile): string | undefined {
    return 'relativePath' in file ? file.relativePath : file.webkitRelativePath || undefined;
}

/** Adds collected native drop entries while merging FileList fallbacks into their directory groups. */
export function queueNativeDrop(
    groups: NativeDropGroups,
    actions: NativeDropQueueActions
): NativeDropQueueResult {
    const standaloneFiles: QueueFile[] = [];
    let addedFolderCount = 0;

    for (const file of groups.droppedFiles) {
        const relativePath = getRelativePath(file) || file.name;
        const root = relativePath.split('/')[0];
        const folder = groups.directoryGroups.find(item => item.name === root);
        if (folder) {
            const exists = folder.files.some(item => item.name === file.name
                && getRelativePath(item) === getRelativePath(file));
            if (!exists) folder.files.push(file);
        } else {
            standaloneFiles.push(file);
        }
    }

    if (groups.directoryGroups.length === 0) {
        if (groups.droppedFiles.length > 0) actions.addDirectFiles(groups.droppedFiles);
    } else {
        for (const group of groups.directoryGroups) {
            if (group.files.length > 0) {
                actions.addFolder(group.files, group.name);
                addedFolderCount++;
            }
        }
        if (standaloneFiles.length > 0) actions.addDirectFiles(standaloneFiles);
    }

    return {
        addedFolderCount,
        addedDirectFileCount: groups.directoryGroups.length === 0
            ? groups.droppedFiles.length
            : standaloneFiles.length,
        hasUnsupportedPaths: groups.directoryGroups.length === 0 && groups.droppedFiles.length === 0
    };
}
