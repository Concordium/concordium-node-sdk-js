import { execFileSync } from 'node:child_process';

const [kind, tarball] = process.argv.slice(2);
if (!tarball || !['sdk', 'bindings'].includes(kind)) {
    throw new Error('Usage: node verify-package.mjs <sdk|bindings> <package.tgz>');
}

const files = execFileSync('tar', ['-tzf', tarball], { encoding: 'utf8' });
const entries = new Set(files.split('\n'));
const metroIndex = 'lib/min/react-native/index.js';
const bindingsOutputs = ['dapp', 'wallet'].flatMap((component) => [
    ...['index.cjs', 'index.js', 'index.browser.cjs', 'index.d.ts', 'index.d.cts', 'index_bg.wasm'].map(
        (file) => `lib/${component}/uniffi/${file}`
    ),
    `lib/${component}/react-native/index.native.js`,
    `lib/${component}/react-native/index.native.d.ts`,
]);
const sdkFiles = [
    'lib/esm/index.js',
    'lib/esm/index.d.ts',
    'lib/esm/index.react-native.js',
    'lib/esm/index.react-native.d.ts',
    metroIndex,
    'lib/min/react-native/LICENSE.exodus-bytes.txt',
    'lib/esm/shims/ed25519/portable.js',
    'lib/esm/shims/ed25519/default.d.ts',
    ...['grpc', 'plt', 'schema', 'wasm'].flatMap((name) => [`lib/esm/pub/${name}.js`, `lib/esm/pub/${name}.d.ts`]),
];
const bindingsFiles = [
    'react-native.js',
    ...bindingsOutputs,
    'lib/react-native/spec/NativeConcordiumNative.ts',
    'lib/react-native/runtime/LICENSE',
    'lib/react-native/runtime/include/UniffiJsiTypes.h',
    'lib/react-native/cpp/generated/concordium_native.cpp',
    'lib/react-native/ios/ConcordiumNative.mm',
    'lib/react-native/ConcordiumReactNativeFramework.xcframework/Info.plist',
    'lib/react-native/ConcordiumReactNativeFramework.xcframework/ios-arm64/libconcordium_native.a',
    'lib/react-native/ConcordiumReactNativeFramework.xcframework/ios-arm64_x86_64-simulator/libconcordium_native.a',
    'ConcordiumNative.podspec',
    'android/CMakeLists.txt',
    'android/build.gradle',
    'android/src/main/AndroidManifestNew.xml',
    'android/src/main/java/com/concordium/sdk/reactnative/ConcordiumNativeModule.kt',
    'android/src/main/java/com/concordium/sdk/reactnative/ConcordiumNativePackage.kt',
    'android/cpp-adapter.cpp',
    ...['arm64-v8a', 'armeabi-v7a', 'x86', 'x86_64'].map(
        (abi) => `android/src/main/jniLibs/${abi}/libconcordium_native.a`
    ),
];
const expected = kind === 'sdk' ? sdkFiles : bindingsFiles;
const missing = expected.filter((path) => !entries.has(`package/${path}`));
if (missing.length) {
    throw new Error(`Incomplete React Native ${kind} release:\n${missing.join('\n')}`);
}
function readEntry(path) {
    return execFileSync('tar', ['-xOzf', tarball, `package/${path}`], {
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
    });
}

const manifest = JSON.parse(readEntry('package.json'));
const allowedWasm = new Set(kind === 'bindings' ? bindingsOutputs.filter((path) => path.endsWith('.wasm')) : []);
for (const entry of entries) {
    if (!entry.startsWith('package/') || entry.endsWith('/')) continue;
    const path = entry.slice('package/'.length);
    if (
        /(?:^|\/)(?:wasm2js|index\.wasm\.js|index_bg\.js|src\/legacy)(?:[./_-]|$)/.test(path) ||
        (path.endsWith('.wasm') && !allowedWasm.has(path)) ||
        path.startsWith('lib/react-native/runtime/typescript/') ||
        ((path.startsWith('lib/dapp/') || path.startsWith('lib/wallet/')) && !bindingsOutputs.includes(path))
    ) {
        throw new Error(`Unexpected binding artifact in the ${kind} tarball: ${entry}`);
    }
}
if (kind === 'sdk') {
    if (
        manifest.exports?.['./nodejs']?.bare !== null ||
        manifest.exports?.['./shims/ed25519']?.bare !== './lib/esm/shims/ed25519/portable.js'
    ) {
        throw new Error('The SDK package manifest is missing its Bare runtime conditions.');
    }
    if (bindingsFiles.some((path) => entries.has(`package/${path}`))) {
        throw new Error('The SDK tarball contains Rust bindings artifacts.');
    }
    if (manifest.codegenConfig || !manifest.dependencies?.['@concordium/rust-bindings']) {
        throw new Error('The SDK package must depend on rust-bindings for React Native Codegen.');
    }
    if (
        manifest['react-native'] !== metroIndex ||
        manifest.exports?.['.']?.['react-native']?.default !== `./${metroIndex}` ||
        manifest.exports?.['./shims/ed25519']?.['react-native'] !== './lib/esm/shims/ed25519/portable.js' ||
        manifest.exports?.['./react-native'] ||
        entries.has('package/lib/esm/pub/react-native.js') ||
        entries.has('package/lib/min/react-native/pub/react-native.js')
    ) {
        throw new Error('The SDK package manifest must use the built Metro root entry.');
    }
    for (const entry of entries) {
        if (!entry.startsWith('package/lib/min/react-native/') || !entry.endsWith('.js')) continue;
        if (
            /getBindingsIfAvailable|wasm2js|index\.wasm\.js|new WebAssembly\.(?:Module|Instance)/.test(
                readEntry(entry.slice('package/'.length))
            )
        ) {
            throw new Error(`The Metro bundle contains a WASM binding: ${entry}`);
        }
    }
    console.log('Verified the SDK tarball uses the separate React Native bindings package.');
    process.exit(0);
}
if (
    manifest.exports?.['./package.json'] !== './package.json' ||
    manifest['react-native'] !== 'lib/dapp/react-native/index.native.js' ||
    manifest.exports?.['./react-native.js'] !== './react-native.js' ||
    manifest.codegenConfig?.name !== 'ConcordiumNativeSpec' ||
    manifest.codegenConfig?.jsSrcsDir !== 'lib/react-native/spec' ||
    manifest.codegenConfig?.android?.javaPackageName !== 'com.concordium.sdk.reactnative'
) {
    throw new Error('The bindings package manifest is missing its React Native exports or Codegen metadata.');
}
for (const [component, subpaths] of [
    ['dapp', ['.', './dapp', './uniffi/dapp']],
    ['wallet', ['./wallet', './uniffi/wallet']],
]) {
    const prefix = `./lib/${component}`;
    const types = `${prefix}/uniffi/index.d`;
    for (const subpath of subpaths) {
        const entry = manifest.exports?.[subpath];
        if (
            Object.keys(entry ?? {})[0] !== 'bare' ||
            entry.bare?.types !== `${types}.ts` ||
            entry.bare?.default !== `${prefix}/uniffi/index.js` ||
            entry?.['react-native'] !== `${prefix}/react-native/index.native.js` ||
            entry?.node?.types !== `${types}.cts` ||
            entry?.node?.default !== `${prefix}/uniffi/index.cjs` ||
            entry?.import?.types !== `${types}.ts` ||
            entry?.import?.default !== `${prefix}/uniffi/index.js` ||
            entry?.default?.types !== `${types}.cts` ||
            entry?.default?.default !== `${prefix}/uniffi/index.browser.cjs`
        ) {
            throw new Error(`Missing synchronous UniFFI exports for ${subpath}.`);
        }
    }
}
if (
    Object.keys(manifest.exports).some((key) => key === './bundler' || key.startsWith('./bundler/')) ||
    manifest.main !== 'lib/dapp/uniffi/index.cjs' ||
    manifest.browser !== 'lib/dapp/uniffi/index.browser.cjs' ||
    manifest.types !== 'lib/dapp/uniffi/index.d.cts'
) {
    throw new Error('The bindings package entrypoints must use UniFFI.');
}
for (const path of bindingsOutputs.filter((path) => !path.endsWith('.wasm'))) {
    if (/createCredentialV1|getBindingsIfAvailable|index\.wasm\.js/.test(readEntry(path))) {
        throw new Error(`Legacy bindings referenced by ${path}.`);
    }
}
const bridge = readEntry('react-native.js');
if (
    !bridge.includes('ConcordiumNative') ||
    !bridge.includes('installRustCrate') ||
    !bridge.includes('react-native.config.js') ||
    bridge.includes('getBindingsIfAvailable') ||
    bridge.includes('This rust-bindings build has no React Native artifacts')
) {
    throw new Error('The bindings contain no UniFFI JavaScript bridge.');
}
for (const operation of [
    'generateMnemonicEntropy',
    'generateIdentitySeed',
    'getInitContractParameterSchema',
    'getReceiveContractParameterSchema',
    'displayTypeSchemaTemplate',
    'serializeTypeValue',
    'serializeInitContractParameters',
    'serializeReceiveContractParameters',
    'deserializeTypeValue',
    'deserializeState',
    'deserializeReceiveReturnValue',
    'deserializeInitError',
    'deserializeReceiveError',
    'getAccountSigningKey',
    'getAccountPublicKey',
    'getCredentialId',
    'getPrfKey',
    'getIdCredSec',
    'getSignatureBlindingRandomness',
    'getAttributeCommitmentRandomness',
    'getVerifiableCredentialSigningKey',
    'getVerifiableCredentialPublicKey',
    'getVerifiableCredentialBackupEncryptionKey',
    'createIdentityRequest',
    'createIdentityRequestWithKeys',
    'createIdentityRecoveryRequest',
    'createIdentityRecoveryRequestWithKeys',
    'generateUnsignedCredential',
    'createUnsignedCredentialV1',
    'getDeploymentInfo',
    'getDeploymentDetails',
    'serializeCredentialDeploymentPayload',
    'deserializeCredentialDeployment',
    'createIdProof',
    'verifyIdProof',
    'createWeb3IdProof',
    'verifyWeb3IdCredentialSignature',
    'verifyPresentation',
    'createPresentationV1',
    'verifyPresentationV1',
    'createVerificationRequestV1Anchor',
    'computeVerificationRequestV1AnchorHash',
    'createVerificationAuditV1Anchor',
    'computeVerificationAuditV1AnchorHash',
    'generateBakerKeys',
    'generateValidatorKeyFixture',
]) {
    if (!bridge.includes(`\nfunction ${operation}(`)) {
        throw new Error(`Missing synchronous native binding ${operation}`);
    }
}
console.log('Verified the Rust bindings tarball contains the iOS and Android React Native artifacts.');
