/** Build safe relative path parts for a generated output file. */
export function getOutputPathParts(relativePath: string, outputFileName: string): string[] {
    const parts = relativePath.split(/[\\/]/);
    parts.pop();
    parts.push(outputFileName);
    return parts.filter(part => part && part !== '.' && part !== '..');
}

/** Join normalized output path parts with ZIP's platform-independent separator. */
export function getZipEntryPath(relativePath: string, outputFileName: string): string {
    return getOutputPathParts(relativePath, outputFileName).join('/');
}
