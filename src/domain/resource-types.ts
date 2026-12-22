/**
 * Resource types accepted by the application.
 *
 * This module is deliberately free of browser and application state so it can
 * be reused by the input adapters, queue, and processing pipeline.
 */
export const SUPPORTED_RESOURCE_EXTENSIONS = Object.freeze([
    'rpgmvp',
    'rpgmvm',
    'rpgmvo',
    'png_',
    'ogg_',
    'm4a_',
    'png',
    'ogg',
    'm4a'
]) as readonly string[];

const supportedResourceExtensions = new Set(SUPPORTED_RESOURCE_EXTENSIONS);

export function isSupportedResource(name: string | null | undefined): boolean {
    if (!name || typeof name !== 'string') return false;
    const extension = name.split('.').pop()?.toLowerCase();
    return extension ? supportedResourceExtensions.has(extension) : false;
}
