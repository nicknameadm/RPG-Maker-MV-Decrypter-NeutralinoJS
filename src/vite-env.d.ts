/// <reference types="vite/client" />

import type * as NeutralinoApi from '@neutralinojs/lib';

declare module '*.css' {
    const css: string;
    export default css;
}

declare global {
    var Neutralino: typeof NeutralinoApi;
    interface GlobalThis {
        Neutralino: typeof NeutralinoApi;
    }
    interface Window {
        Neutralino: typeof NeutralinoApi;
    }
}

export {};
