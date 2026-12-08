import { Buffer } from 'buffer/index.js';

import type { NativeWorkOptions } from './nativeBridge.js';

export async function loadBindings(options?: NativeWorkOptions) {
    throwIfAborted(options);
    return (await import('./nativeBridge.js')).getBindings();
}

/** Validates indices before UniFFI converts JS numbers to fixed-width Rust integers. */
export function indexInRange(value: number, label: string, max = 0x7fff_ffff): number {
    if (!Number.isInteger(value) || value < 0 || value > max) {
        throw new RangeError(`${label} must be an integer between 0 and ${max}`);
    }
    return value;
}

/** Encode an ArrayBuffer or the bytes within a Uint8Array view as lowercase hexadecimal. */
export function bytesToHex(bytes: ArrayBuffer | Uint8Array): string {
    const view = ArrayBuffer.isView(bytes)
        ? Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
        : Buffer.from(bytes);
    return view.toString('hex');
}

/** Checks cancellation immediately before the Promise API enters native code. */
export function throwIfAborted(options?: NativeWorkOptions): void {
    if (options?.signal.aborted) {
        const error = new Error('A Rust future was aborted');
        error.name = 'AbortError';
        throw error;
    }
}
