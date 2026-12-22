export type WorkerMode = 'decrypt' | 'encrypt' | 'restore';

export interface WorkerTaskFile {
    name: string;
    relativePath?: string;
    path?: string;
    buffer?: ArrayBuffer;
}

export interface WorkerTaskConfig {
    mode: WorkerMode;
    key: string;
    header: { len: number; signature: string; version: string; remain: string; ignoreFake: boolean };
    isMz: boolean;
}

export interface WorkerTaskMessage<TFile extends WorkerTaskFile = WorkerTaskFile> extends WorkerTaskConfig {
    file: TFile;
    relativePath: string;
}
