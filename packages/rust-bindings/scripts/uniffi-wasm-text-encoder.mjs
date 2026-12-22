// UniFFI's string converter writes the entire backing buffer for record fields.
// Bare's TextEncoder can return a view into a larger allocation.
export class TextEncoder extends globalThis.TextEncoder {
    encode(value) {
        const bytes = super.encode(value);
        return bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength ? bytes : new Uint8Array(bytes);
    }
}
