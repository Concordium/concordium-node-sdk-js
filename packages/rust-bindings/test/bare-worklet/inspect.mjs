import Bundle from 'bare-bundle';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const bytes = readFileSync(new URL(process.argv[2] ?? './probe-offline.bundle', import.meta.url));
const bundle = Bundle.from(bytes);
const bindings = Object.fromEntries(
    [...bundle.keys()]
        .filter((path) => path.includes('/@concordium/rust-bindings/'))
        .map((path) => [path, bundle.size(path)])
);
for (const component of ['dapp', 'wallet']) {
    assert(
        Object.keys(bindings).some((path) => path.endsWith(`/${component}/uniffi/index.js`)),
        `Missing ${component} ESM`
    );
}
assert(!Object.keys(bindings).some((path) => /\.cjs$|\.wasm$|react-native/.test(path)));
assert(
    [...bundle.keys()].some((path) => path.endsWith('/web-sdk/lib/esm/shims/ed25519/portable.js')),
    'Missing the portable ed25519 implementation'
);
assert(
    ![...bundle.keys()].some((path) =>
        /\/@concordium\/web-sdk\/lib\/esm\/(?:pub\/nodejs\.js|nodejs\/|shims\/ed25519\/node\.js)/.test(path)
    ),
    'Found a Node-only SDK module in the worklet'
);
const resolutions = Object.fromEntries(
    Object.entries(bundle.resolutions).filter(
        ([path]) =>
            path.endsWith('/concordium-bare-probe/index.cjs') || path.endsWith('/web-sdk/lib/esm/types/errors.js')
    )
);

console.log(JSON.stringify({ bundleBytes: bytes.length, bindings, assets: bundle.assets, resolutions }, null, 4));
