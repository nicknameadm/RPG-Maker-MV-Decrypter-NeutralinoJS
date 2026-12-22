import type { QueueFile, QueueModel } from '../domain/queue-model.ts';

export interface QueueActionsOptions {
    queue: QueueModel;
    isProcessing(): boolean;
    refresh(): void;
}

/** Coordinates queue mutations with the batch lock and refreshes the queue view after changes. */
export function createQueueActions(options: QueueActionsOptions) {
    const mutate = (action: () => void): boolean => {
        if (options.isProcessing()) return false;
        action();
        options.refresh();
        return true;
    };

    return {
        addDirectFiles(files: QueueFile[]): boolean {
            return mutate(() => options.queue.addDirectFiles(files));
        },
        addFolder(files: QueueFile[], name: string, displayName = name): boolean {
            return mutate(() => { options.queue.addFolder(files, name, displayName); });
        },
        removeFolder(id: string): boolean {
            return mutate(() => options.queue.removeFolder(id));
        },
        clearDirectFiles(): boolean {
            return mutate(() => options.queue.clearDirectFiles());
        },
        clear(): boolean {
            return mutate(() => options.queue.clear());
        }
    };
}
