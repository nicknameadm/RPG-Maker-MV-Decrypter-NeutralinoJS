export type BatchWorkerOutput =
    | { status: 'success'; blob: Blob; fileName: string; relativePath: string }
    | { status: 'error'; error: string; fileName: string; relativePath?: string };
