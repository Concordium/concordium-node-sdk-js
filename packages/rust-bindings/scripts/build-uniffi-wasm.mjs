import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { moduleDir, npm, prepareGenerator } from '../../react-native/scripts/prepare-generator.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const wasmOpt = join(dirname(require.resolve('binaryen/package.json')), 'bin/wasm-opt');
const buildRoot = join(root, 'target/uniffi-wasm');
const toolchain = process.env.CONCORDIUM_NATIVE_RUST_TOOLCHAIN ?? '1.89';
const env = { ...process.env, RUSTUP_TOOLCHAIN: toolchain };
const components = process.argv.slice(2);
if (components.some((name) => name !== 'dapp' && name !== 'wallet')) {
    throw new Error('Expected dapp or wallet');
}

function run(command, args, cwd = root, stdio = 'inherit') {
    return execFileSync(command, args, { cwd, env, stdio, encoding: 'utf8' });
}

const runtime = prepareGenerator(() => run(npm, ['ci', '--legacy-peer-deps'], moduleDir));
const generator = join(runtime, 'crates/ubrn_cli/Cargo.toml');

const wasmBindgenVersion = '0.2.130';
let wasmBindgen = process.env.CONCORDIUM_WASM_BINDGEN ?? 'wasm-bindgen';
function correctVersion(executable) {
    try {
        return (
            run(executable, ['--version'], root, ['ignore', 'pipe', 'ignore']).trim() ===
            `wasm-bindgen ${wasmBindgenVersion}`
        );
    } catch {
        return false;
    }
}
if (!correctVersion(wasmBindgen)) {
    const tools = join(buildRoot, 'tools');
    wasmBindgen = join(tools, 'bin', process.platform === 'win32' ? 'wasm-bindgen.exe' : 'wasm-bindgen');
    if (!correctVersion(wasmBindgen)) {
        run('cargo', [
            '+stable',
            'install',
            'wasm-bindgen-cli',
            '--locked',
            '--version',
            wasmBindgenVersion,
            '--root',
            tools,
        ]);
    }
}

function ubrn(args, cwd) {
    run('cargo', ['run', '--quiet', '--locked', '--manifest-path', generator, '--', ...args], cwd);
}

function optimize(binary) {
    run(process.execPath, [
        wasmOpt,
        binary,
        '--enable-bulk-memory',
        '--enable-reference-types',
        '--enable-multivalue',
        '-O',
        '-o',
        binary,
    ]);
}

const nativeLibrary = {
    darwin: 'libconcordium_native.dylib',
    linux: 'libconcordium_native.so',
    win32: 'concordium_native.dll',
}[process.platform];
if (!nativeLibrary) throw new Error(`Unsupported UniFFI WASM build host: ${process.platform}`);

for (const component of components.length ? components : ['dapp', 'wallet']) {
    const dir = join(buildRoot, component);
    const crate = join(dir, 'wasm');
    const generated = join(dir, 'generated');
    const nativeTarget = join(buildRoot, 'host');
    mkdirSync(dir, { recursive: true });
    writeFileSync(
        join(dir, 'package.json'),
        JSON.stringify({
            name: 'concordium-uniffi-wasm',
            version: '0.0.0',
            private: true,
            repository: { type: 'git', url: 'https://github.com/Concordium/concordium-node-sdk-js' },
        })
    );
    const config = 'ubrn.config.yaml';
    writeFileSync(
        join(dir, config),
        `
name: concordium-uniffi-wasm
rust:
  directory: ${relative(dir, join(root, 'native'))}
web:
  manifestPath: wasm/Cargo.toml
  manifestPatchFile: wasm-patch.toml
  wasmCrateName: concordium_uniffi_wasm
  tsBindings: generated
`
    );
    writeFileSync(
        join(dir, 'wasm-patch.toml'),
        `
[dependencies]
wasm-bindgen = "=${wasmBindgenVersion}"
getrandom = { version = "0.2", features = ["js"] }

[dependencies.concordium_native]
default-features = false

[features]
default = ["wallet"]
wallet = ["concordium_native/wallet"]

[dependencies.uniffi-runtime-javascript]
path = '${relative(crate, join(runtime, 'crates/uniffi-runtime-javascript'))}'
`
    );
    ubrn(['generate', 'wasm', 'wasm-crate', '--config', config, 'concordium_native'], dir);
    run('cargo', [
        'build',
        '--locked',
        '--lib',
        '-p',
        'concordium_native',
        '--target-dir',
        nativeTarget,
        ...(component === 'dapp' ? ['--no-default-features'] : []),
    ]);
    ubrn(
        [
            'generate',
            'wasm',
            'bindings',
            '--library',
            '--no-format',
            '--ts-dir',
            generated,
            '--cpp-dir',
            join(crate, 'src'),
            join(nativeTarget, 'debug', nativeLibrary),
        ],
        root
    );

    copyFileSync(join(root, 'scripts/uniffi-wasm.Cargo.lock'), join(crate, 'Cargo.lock'));
    const wasmTarget = join(buildRoot, 'target');
    run('cargo', [
        'build',
        '--manifest-path',
        join(crate, 'Cargo.toml'),
        '--release',
        '--target',
        'wasm32-unknown-unknown',
        '--target-dir',
        wasmTarget,
        ...(component === 'dapp' ? ['--no-default-features'] : []),
        '--locked',
    ]);

    const wasm = join(wasmTarget, 'wasm32-unknown-unknown/release/concordium_uniffi_wasm.wasm');
    const glue = join(generated, 'wasm-bindgen');
    const nativeFile = join(generated, 'concordium_native.ts');
    const bridge = '@concordium/rust-bindings/react-native.js';
    const entry = join(root, `ts-src/${component}-entry.js`);
    const types = readFileSync(join(root, `ts-src/${component}-uniffi.d.ts`), 'utf8');
    const componentOutput = join(root, `lib/${component}`);
    const output = join(componentOutput, 'uniffi');
    const mobileOutput = join(componentOutput, 'react-native');
    rmSync(componentOutput, { recursive: true, force: true });
    mkdirSync(output, { recursive: true });
    mkdirSync(mobileOutput, { recursive: true });
    writeFileSync(join(output, 'index.d.ts'), types);
    writeFileSync(join(output, 'index.d.cts'), types.slice(0, types.indexOf('\ndeclare const bindings:')));
    writeFileSync(join(mobileOutput, 'index.native.d.ts'), types);

    const { metafile } = await build({
        entryPoints: [entry],
        bundle: true,
        metafile: true,
        platform: 'neutral',
        format: 'esm',
        external: [bridge],
        outfile: join(mobileOutput, 'index.native.js'),
    });

    // All platforms use the same facade. Keep its named exports in sync with the public types.
    const [mobileEntry] = Object.values(metafile.outputs);
    const declaredNames = Array.from(types.matchAll(/^export function (\w+)\(/gm), ([, name]) => name);
    const namedExports = mobileEntry.exports.filter((name) => name !== 'default');
    if (namedExports.sort().join() !== declaredNames.sort().join()) {
        throw new Error(`The ${component} binding exports do not match their TypeScript declarations.`);
    }

    const provider = join(dir, 'bindings.ts');
    const setup = `import * as bindings from ${JSON.stringify(nativeFile)};
bindings.default.initialize();
export const getBindings = () => bindings;
`;
    run(wasmBindgen, ['--target', 'nodejs', '--out-name', 'index', '--out-dir', glue, wasm]);
    optimize(join(glue, 'index_bg.wasm'));
    copyFileSync(join(glue, 'index_bg.wasm'), join(output, 'index_bg.wasm'));
    for (const [platform, format, filename] of [
        ['node', 'cjs', 'index.cjs'],
        ['browser', 'esm', 'index.js'],
        ['browser', 'cjs', 'index.browser.cjs'],
    ]) {
        const browser = platform === 'browser';
        if (format === 'esm') {
            run(wasmBindgen, [
                '--target',
                'web',
                '--omit-default-module-path',
                '--out-name',
                'index',
                '--out-dir',
                glue,
                wasm,
            ]);
            optimize(join(glue, 'index_bg.wasm'));
        }
        const initialization = browser
            ? `import { initSync } from ${JSON.stringify(join(glue, 'index.js'))};\n` +
              `import bytes from ${JSON.stringify(join(glue, 'index_bg.wasm'))};\ninitSync({ module: bytes });\n`
            : '';
        writeFileSync(provider, initialization + setup);
        await build({
            entryPoints: [entry],
            bundle: true,
            platform,
            format,
            minify: true,
            alias: {
                [bridge]: provider,
                'uniffi-bindgen-react-native': join(runtime, 'typescript/src/index.ts'),
            },
            loader: { '.wasm': 'binary' },
            outfile: join(output, filename),
            // esbuild annotates Node's named exports. Return the same object from require() and an ESM default import.
            ...(format === 'cjs' ? { footer: { js: 'module.exports = module.exports.default;' } } : {}),
        });
    }
}
