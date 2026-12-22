import type { QueueFolder } from '../domain/queue-model.ts';

export interface QueueListLabels {
    singleFiles: string;
    remove: string;
}

export interface QueueListEntry extends QueueFolder {
    onRemove: () => void;
}

/** Render folder and loose-file queue entries into the selected-items list. */
export function renderQueueList(
    container: HTMLElement | null,
    folders: QueueFolder[],
    directFiles: QueueFolder['files'],
    labels: QueueListLabels,
    removeFolder: (id: string) => void,
    removeDirectFiles: () => void
): void {
    if (!container) return;
    container.innerHTML = '';
    const entries: QueueListEntry[] = folders.map(folder => ({ ...folder, onRemove: () => removeFolder(folder.id) }));
    if (directFiles.length > 0) {
        entries.push({
            id: 'direct-files',
            name: labels.singleFiles,
            displayName: labels.singleFiles,
            files: directFiles,
            onRemove: removeDirectFiles
        });
    }

    for (const entry of entries) {
        const row = document.createElement('div');
        row.className = 'folder-queue-item';
        const icon = document.createElement('md-icon');
        icon.textContent = 'folder';
        const name = document.createElement('span');
        name.className = 'folder-name';
        name.textContent = entry.displayName;
        name.title = entry.displayName;
        const count = document.createElement('span');
        count.className = 'folder-count';
        count.textContent = `${entry.files.length} files`;
        const remove = document.createElement('md-icon-button');
        remove.title = labels.remove;
        remove.innerHTML = '<md-icon>close</md-icon>';
        remove.addEventListener('click', entry.onRemove);
        row.append(icon, name, count, remove);
        container.appendChild(row);
    }
}
