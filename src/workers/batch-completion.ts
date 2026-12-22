export interface BatchCompletionOptions {
    hasZip: boolean;
    failed: number;
    doneLabel: string;
    runner: { terminate(): void } | null;
    setStartDisabled(disabled: boolean): void;
    setStatus(status: string): void;
    log(message: string): void;
    saveZip(): Promise<void>;
}

/** Coordinates terminal worker cleanup and hands ZIP runs to the save lifecycle. */
export function completeBatch(options: BatchCompletionOptions): void {
    const detail = options.failed ? ` (${options.failed} failed)` : '';
    options.setStartDisabled(options.hasZip);
    options.setStatus(options.hasZip ? 'Saving ZIP: 0%' : `${options.doneLabel}${detail}`);
    options.log(options.hasZip ? 'Generating ZIP...' : `${options.doneLabel}${detail}`);
    options.runner?.terminate();
    if (options.hasZip) void options.saveZip();
}
