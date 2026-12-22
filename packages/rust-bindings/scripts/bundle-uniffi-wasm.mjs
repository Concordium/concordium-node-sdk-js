import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [component, generated, runtime, platform] = process.argv.slice(2);
const types = readFileSync(`ts-src/${component}-uniffi.d.ts`, 'utf8');
const names = Array.from(types.matchAll(/^export function (\w+)\(/gm), ([, name]) => name);
const output = `lib/${component}/uniffi`;
const mobile = `lib/${component}/react-native`;
const mobileBridge = '@concordium/rust-bindings/react-native.js';
const wasmGlue = './wasm-bindgen/index.js';
const wasmBinary = './wasm-bindgen/index_bg.wasm';

const entry = (contents) => ({ contents, resolveDir: generated });
const initialize =
    platform === 'web'
        ? `import { initSync } from '${wasmGlue}';
import bytes from '${wasmBinary}';
initSync({ module: bytes });`
        : '';
const options = {
    stdin: entry(`
import bindings from './concordium_native.ts';
${initialize}
bindings.initialize();
export { ${names.join(', ')} } from './concordium_native.ts';
`),
    bundle: true,
    minify: true,
    alias: { 'uniffi-bindgen-react-native': join(runtime, 'typescript/src/index.ts') },
    loader: { '.wasm': 'binary' },
    inject: [fileURLToPath(new URL('./uniffi-wasm-text-encoder.mjs', import.meta.url))],
};

if (platform === 'node') {
    // The Node glue reads the sidecar from the same directory as index.cjs.
    mkdirSync(output, { recursive: true });
    copyFileSync(join(generated, wasmBinary), join(output, 'index_bg.wasm'));
    await build({ ...options, platform: 'node', format: 'cjs', outfile: `${output}/index.cjs` });
} else {
    await build({ ...options, platform: 'browser', format: 'esm', outfile: `${output}/index.js` });
    await build({ ...options, platform: 'browser', format: 'cjs', outfile: `${output}/index.browser.cjs` });
    await build({
        stdin: entry(`
import { getBindings } from '${mobileBridge}';
${names.map((name) => `export const ${name} = (...args) => getBindings().${name}(...args);`).join('\n')}
`),
        bundle: true,
        format: 'esm',
        external: [mobileBridge],
        outfile: `${mobile}/index.native.js`,
    });

    copyFileSync(`ts-src/${component}-uniffi.d.ts`, `${output}/index.d.ts`);
    copyFileSync(`ts-src/${component}-uniffi.d.ts`, `${output}/index.d.cts`);
    copyFileSync(`ts-src/${component}-uniffi.d.ts`, `${mobile}/index.native.d.ts`);
}
