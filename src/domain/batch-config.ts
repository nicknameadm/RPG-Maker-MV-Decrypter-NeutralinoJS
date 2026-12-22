import type { WorkerTaskConfig } from './batch-task.ts';

export type BatchOutputMode = 'folder' | 'zip';

export interface BatchConfigInput {
    mode: WorkerTaskConfig['mode'];
    key: string;
    outputMode: BatchOutputMode;
    targetVersion: string;
    verifyHeader: boolean;
}

export interface BatchConfig {
    worker: WorkerTaskConfig;
    outputMode: BatchOutputMode;
}

/** Convert UI selections into the immutable options used by one batch run. */
export function createBatchConfig(input: BatchConfigInput): BatchConfig {
    return {
        outputMode: input.outputMode,
        worker: {
            key: input.key,
            mode: input.mode,
            isMz: input.mode === 'encrypt' && input.targetVersion === 'mz',
            header: {
                len: 16,
                signature: '5250474d56000000',
                version: '000301',
                remain: '0000000000',
                ignoreFake: !input.verifyHeader
            }
        }
    };
}
