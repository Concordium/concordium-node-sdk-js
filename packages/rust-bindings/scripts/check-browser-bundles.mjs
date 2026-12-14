import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
function wasmOperations(component) {
    const binary = readFileSync(new URL(`../lib/${component}/uniffi/index_bg.wasm`, import.meta.url));
    return WebAssembly.Module.exports(new WebAssembly.Module(binary))
        .filter(({ name }) => name.startsWith('uniffi_concordium_native_fn_func_'))
        .map(({ name }) => name.replace('uniffi_concordium_native_fn_func_', ''));
}

const walletOperations = new Set(wasmOperations('wallet'));
const schemaOperations = wasmOperations('dapp');
assert(walletOperations.has('generate_identity_seed'));
assert(schemaOperations.includes('display_type_schema_template'));
assert.deepEqual(
    schemaOperations.filter((name) => walletOperations.has(name)),
    [],
    'The wallet and schema WASM each export their own operations'
);

for (const components of [['wallet'], ['wallet', 'dapp']]) {
    const includeSchema = components.includes('dapp');
    const label = components.join(' + ');
    const { outputFiles, metafile } = await build({
        absWorkingDir: root,
        stdin: {
            resolveDir: root,
            contents: `
import { generateIdentitySeed } from '@concordium/rust-bindings/wallet';
${includeSchema ? "import { displayTypeSchemaTemplate } from '@concordium/rust-bindings/dapp';" : ''}
globalThis.seed = generateIdentitySeed();
${includeSchema ? "globalThis.schema = displayTypeSchemaTemplate('05');" : ''}
`,
        },
        bundle: true,
        platform: 'browser',
        format: 'iife',
        minify: true,
        metafile: true,
        write: false,
    });
    const inputs = Object.keys(metafile.inputs)
        .filter((path) => /lib\/(dapp|wallet)\/uniffi\//.test(path))
        .sort();
    assert.deepEqual(inputs, components.map((component) => `lib/${component}/uniffi/index.js`).sort(), label);

    const context = { crypto: webcrypto, TextDecoder, TextEncoder, Uint8Array, ArrayBuffer };
    runInNewContext(outputFiles[0].text, context);
    assert.match(context.seed, /^[a-f\d]{128}$/, label);
    if (includeSchema) assert.equal(JSON.parse(context.schema), '<UInt64>');

    console.log(`Verified ${label} browser bundle (${outputFiles[0].contents.length.toLocaleString()} bytes)`);
}
