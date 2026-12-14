# Concordium Rust bindings

[![Contributor Covenant](https://img.shields.io/badge/Contributor%20Covenant-2.0-4baaaa.svg)](https://github.com/Concordium/.github/blob/main/.github/CODE_OF_CONDUCT.md)

The Concordium SDK uses UniFFI to call Rust. Node reads the packaged WASM
binaries. Browser modules embed the binaries and initialize them during import,
including in Web Workers. Calls are synchronous on both platforms. React Native
uses the linked native module on Hermes with the New Architecture.

## Imports

Use `@concordium/rust-bindings` or `@concordium/rust-bindings/dapp` for contract
schemas, and `@concordium/rust-bindings/wallet` for wallet operations. Named
imports and CommonJS `require` are supported on desktop. The
`@concordium/rust-bindings/uniffi/dapp` and
`@concordium/rust-bindings/uniffi/wallet` paths are aliases for the same modules.

```js
import { serializeTypeValue } from '@concordium/rust-bindings/dapp';

const hex = serializeTypeValue('256', '05', undefined); // 0001000000000000
```

## Upgrade to 5.0

- Binding functions use UniFFI signatures. Wallet derivation takes seed and path
  records and returns `ArrayBuffer` values. Use the SDK to retain the existing
  SDK-level signatures and types when upgrading.
- Replace `/bundler` and `/bundler/dapp` with `/dapp`, and `/bundler/wallet`
  with `/wallet`. Remove aliases pointing to those bundler paths. The browser
  entries include their WASM, so remove WASM plugins and async WebAssembly
  configuration if they were only used for this package.
- Direct script-tag or CDN consumers of the old Rust bindings UMD files can
  bundle the ES module imports or switch to the corresponding SDK APIs using
  the `@concordium/web-sdk/lib/min/concordium.web.min.js` UMD file on a CDN.
- For new account deployments, use the SDK's `createCredentialPayload` and
  `signCredentialTransaction` in place of `createCredentialV1`.
- The wallet's ISO lookups and WASM classes have been removed. Use a dedicated
  ISO 3166 data library. Replace `from_alpha2`, `from_alpha3`, `from_numeric`,
  and `from_numeric_str` with ISO 3166-1 lookups by alpha-2, alpha-3, or numeric
  code. Use ISO 3166-2 data for `from_code_iso_3166_2` and
  `CountryCode.subdivisions()`, and ISO 3166-3 data for `from_code_iso_3166_3`.
  Use the library's records in place of `CountryCode`, `Subdivision`, and
  `CountryCode3`. For plain JavaScript records, drop `.free()` calls and use
  `String(numeric).padStart(3, '0')` for `CountryCode.numeric_str()`.
- React Native consumers must build and link the native module. Follow the
  [React Native installation and upgrade instructions](./react-native/README.md#install-in-an-app).

## Build from source

After installing the workspace dependencies, use Rust 1.89 with the
`wasm32-unknown-unknown` target. Run these commands from the repository root.

```sh
rustup toolchain install 1.89 --profile minimal --target wasm32-unknown-unknown
yarn workspace @concordium/rust-bindings build:uniffi-wasm
```

Pass `dapp` or `wallet` to rebuild one component. The build uses Bash, Binaryen,
and wasm-bindgen 0.2.130. It can install the matching wasm-bindgen CLI with stable
Rust. Set `CONCORDIUM_WASM_BINDGEN` to use an existing executable of that version.
The browser build enables only `schema` for `dapp` and only `wallet` for the wallet
entry. Run `yarn workspace @concordium/rust-bindings check:browser-bundles`
after building both entries. Mobile builds enable both Cargo features.

The [mobile build instructions](./react-native/README.md#build-and-pack-from-source)
cover building and packaging the iOS and Android artifacts.
