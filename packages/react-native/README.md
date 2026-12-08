# Concordium SDK for React Native

Use the Concordium SDK to add wallet functionality to iOS and Android apps
running Hermes and the New Architecture. UniFFI connects the TypeScript API
to Rust for mnemonic generation, HD key derivation, identity issuance and
recovery, credential deployment, proofs, and contract schema operations.

## Install in an app

Use React Native 0.76 or later with Hermes and the New Architecture. The
migration was exercised with React Native 0.76.9. The packed validation app
uses React Native 0.83.10 and was run on iOS 27.2 and Android.

When upgrading an app on the old architecture, upgrade React Native first.
For versions with an architecture toggle, set `newArchEnabled=true` and
`hermesEnabled=true` in `android/gradle.properties`. On iOS, remove
`RCT_NEW_ARCH_ENABLED=0` and enable Hermes in `use_react_native!`. Then
install the SDK, rerun CocoaPods, and rebuild both apps.

```sh
npm install @concordium/web-sdk
```

The SDK installs `@concordium/rust-bindings` as a dependency. If your app uses
the React Native Community CLI, add this entry to the app's
`react-native.config.js` so autolinking and Codegen use the SDK's copy.

```js
module.exports = {
    dependencies: {
        '@concordium/rust-bindings': {},
    },
};
```

With a package manager that keeps the binding nested under the SDK, set
`root` to the directory of the binding package resolved from
`@concordium/web-sdk/package.json`.

Run `pod install` in the app's `ios/` directory and rebuild the app for each
platform. To check the synchronous schema path with a linked native module,
run this in the app.

```ts
import { Parameter } from '@concordium/web-sdk';

const parameter = Parameter.fromBase64SchemaType('BQ==', 18446744073709551615n);
console.log(Parameter.toHexString(parameter)); // ffffffffffffffff
```

Schema operations, HD wallet derivation, identity request generation, credential
deployment, proof and presentation operations, and validator key generation run
on the calling JavaScript thread. The `/react-native` entrypoint still returns
promises for its synchronous native calls.

Use the default Metro configuration. The SDK bundles its own UTF-8 support.
If a binding call reports that `ConcordiumNative` is missing, check the
autolinking entry, reinstall the iOS pods if applicable, and rebuild the app.

## Derive an account public key

Import the async wallet from `@concordium/web-sdk/react-native`.

```ts
import { ConcordiumHdWallet } from '@concordium/web-sdk/react-native';

async function deriveAccountPublicKey(importedPhrase: string, providerIndex: number) {
    const wallet = ConcordiumHdWallet.fromSeedPhrase(importedPhrase, 'Testnet');
    const publicKey = await wallet.getAccountPublicKey(providerIndex, 0, 0);
    return publicKey.toString('hex');
}
```

The example uses identity index `0` and credential counter `0`. Use
`generateSeedPhrase()` to create a 24-word English BIP-39 mnemonic from
device randomness. Use `fromHex` when the app already has a hex-encoded
64-byte seed.
Keep mnemonics and seeds in OS-backed storage if the wallet must survive
app restarts.

See the SDK's [identity request example](../sdk/README.md#native-wallet-bindings)
for fetching provider and chain parameters. For smart contracts, use
`Parameter.fromSchemaType` from the native subpath to encode a parameter,
and `ReturnValue.parseWithSchemaType` or `ContractEvent.parseWithSchemaType`
to decode a result.

## Async operations

Identity and proof generation Promise APIs accept an `AbortSignal` and check
it before entering the synchronous native call. Native errors expose a stable
`tag` for error handling.

Both React Native entry points call the linked native module. The root import
exposes the async APIs through `Native` alongside the synchronous SDK APIs.

## Build and pack from source

Use Node.js 22 or 24, the repository's Yarn version, and Rust 1.89. Install
Xcode for iOS builds. For Android, install NDK 27.1.12297006 and set
`ANDROID_NDK_HOME` or `ANDROID_HOME`.

From the repository root, build and pack both npm packages for both platforms.

```sh
git submodule update --init --recursive
rustup toolchain install 1.89 --profile minimal --target wasm32-unknown-unknown
rustup target add --toolchain 1.89 \
  aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios \
  aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
cargo +1.89 install cargo-ndk --version 3.5.4 --locked
yarn install --immutable
CONCORDIUM_NATIVE_TARGETS=ios,android yarn workspace @concordium/rust-bindings build
yarn workspace @concordium/web-sdk build
mkdir -p packages/react-native/artifacts
yarn workspace @concordium/rust-bindings pack --out "$PWD/packages/react-native/artifacts/rust-bindings.tgz"
yarn workspace @concordium/web-sdk pack --out "$PWD/packages/react-native/artifacts/web-sdk.tgz"
node packages/react-native/scripts/verify-package.mjs bindings packages/react-native/artifacts/rust-bindings.tgz
node packages/react-native/scripts/verify-package.mjs sdk packages/react-native/artifacts/web-sdk.tgz
```

For a local npm install, set an app-level override for
`@concordium/rust-bindings` to `file:/absolute/path/to/rust-bindings.tgz` and
run `npm install /absolute/path/to/web-sdk.tgz`. Then repeat the platform
setup above.
Set `CONCORDIUM_NATIVE_TARGETS` to `ios` or `android` for a single-platform
local archive. The package verifier checks for artifacts from both
platforms.

For an existing SDK build, regenerate only the native artifacts with
`yarn workspace @concordium/rust-bindings build:native ios,android`.
