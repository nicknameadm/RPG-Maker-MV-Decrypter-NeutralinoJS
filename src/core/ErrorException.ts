/** Error raised while processing an RPG Maker resource. */
export class ErrorException extends Error {
    readonly code: number;

    constructor(message: string, code?: number | null) {
        super(message);
        this.name = 'ErrorException';
        this.code = code === undefined || code === null || Number.isNaN(code) ? 0 : code;
    }

    override toString(): string {
        return `${this.name}: (Error-Code ${this.code}) ${this.message}`;
    }
}
