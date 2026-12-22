import type { QueueFile, QueueFolder } from '../domain/queue-model.ts';

export interface QueueControllerOptions {
    folders(): QueueFolder[];
    directFiles(): QueueFile[];
    render(folders: QueueFolder[], directFiles: QueueFile[]): void;
    setCount(count: number): void;
    log(message: string): void;
    resetProgress(): void;
    clearPreview(): void;
}

/** Coordinates queue mutations with their visible count, list, and dependent UI resets. */
export function createQueueController(options: QueueControllerOptions) {
    return {
        refresh(total: number): void {
            options.setCount(total);
            options.render(options.folders(), options.directFiles());
            options.log(`Selected ${total} valid files.`);
            options.resetProgress();
            options.clearPreview();
        },
        render(): void {
            options.render(options.folders(), options.directFiles());
        }
    };
}
