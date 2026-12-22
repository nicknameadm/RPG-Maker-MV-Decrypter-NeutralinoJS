import type { QueueFile } from '../domain/queue-model.ts';

/** Group files selected through a browser directory picker by root folder. */
export function groupBrowserFolders(files: QueueFile[]): Array<{ name: string; files: QueueFile[] }> {
    const groups = new Map<string, QueueFile[]>();
    for (const file of files) {
        const browserFile = file as File & { relativePath?: string };
        const relativePath = browserFile.relativePath || browserFile.webkitRelativePath || file.name;
        browserFile.relativePath = relativePath;
        const name = relativePath.includes('/') ? relativePath.split('/')[0] : 'Selected files';
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name)!.push(file);
    }
    return [...groups].map(([name, groupedFiles]) => ({ name, files: groupedFiles }));
}
