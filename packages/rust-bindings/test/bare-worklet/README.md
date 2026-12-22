# Packaged WDK worklet probe

This fixture checks whether the byte-backed UniFFI modules in the npm tarball
run under the WDK compatibility layer. It uses the SDK's public Testnet wallet
vector, round-trips a U64 through the dapp schema bindings, checks that invalid
schema input raises a UniFFI error, and calls the Rust wallet entropy API. The
report contains timings and pass/fail results. The fixture uses public test
material and emits no seed, derived key, or generated entropy.

The probe targets `COR-2749-bare-runtime-support`. The reference wallet at
`8cc6253` imports the SDK root, `/plt`, and `/nodejs`. Its account flows use
account info, nonce, chain parameters, transaction submission, finalization and
status, and the streamed `getTokenList` query. The optional transport probe uses
the current SDK gRPC-Web client on the wallet's Testnet endpoint. It checks
consensus decoding, `NOT_FOUND` for an unknown transaction, and the token stream.
It sends no transactions.

## Build and pack

Run from the repository root with the existing Rust and SDK build prerequisites.
Use Node 22.21.x or newer in the 22.x line, or Node 24.9 or newer, for the
WDK bundler.

```sh
yarn workspace @concordium/rust-bindings build:uniffi-wasm
yarn workspace @concordium/web-sdk build

probe_dir=$(mktemp -d)
cp -R packages/rust-bindings/test/bare-worklet/. "$probe_dir"
yarn workspace @concordium/rust-bindings pack --out "$probe_dir/rust-bindings.tgz"
yarn workspace @concordium/web-sdk pack --out "$probe_dir/web-sdk.tgz"

cd "$probe_dir"
npm install --install-links ./rust-bindings.tgz ./web-sdk.tgz
npm run bundle
```

The bindings tarball exposes the existing byte-backed artifacts through its
`bare` export conditions. WDK emits `probe.bundle`, native addon directories for
iOS and Android, and a graph report that checks both resolved files and the
absence of the Node wrappers, Wasm sidecars, React Native bridge, and Node gRPC
entry. The fixture pins `bare-process` to 4.4.0 because the later version uses
`bare-posix`, whose package has no Android arm64 prebuild. The probe adapts
`Bare.IPC` to the property expected by the WDK JSON-RPC entry. [WDK bundler configuration](https://docs.wdk.tether.io/tools/worklet-bundler/configuration/)

## Desktop Bare

After building both workspaces, run the same offline smoke test as CI from
the repository root.

```sh
bash packages/rust-bindings/test/bare-worklet/run-smoke.sh
```

The script installs both tarballs in a fresh temporary directory. It packs the
WDK entry as CommonJS and executes it in the pinned Bare CLI. The checks cover
wallet derivation and a fixed Ed25519 signature, schema serialization, PLT and
CIS-2 transfer encoding, and the expected package graph. A loopback HTTP
server checks the gRPC-Web request bytes and serves a unary response,
a `NOT_FOUND` trailer, two streamed token messages, and an HTTP 503 failure.
Only the package install requires registry access.

### Diagnostic CLI run

Repack the generated WDK entry with filesystem addons for the desktop CLI.
The CLI driver routes the same framed requests in-process.

```sh
npm run bundle:cli
npm test
npm test -- --transport
```

## Native worklets

Run `node write-requests.cjs` in the fixture to create the offline request
frames. Pass `--transport` to enable the SDK entry point and signing checks
along with the Testnet checks. Native hosts print the
WDK initialization response and the probe response. Inspect the second
response's `result.result` for individual outcomes.

### iOS 27.2 arm64 simulator

For the working WebAssembly path, unpack
`BareKit.JavaScriptCore.xcframework.zip` from [Bare Kit Swift 2.6.1](https://github.com/holepunchto/bare-kit-swift/releases/tag/v2.6.1).
Run `npm run bundle:jsc` after `npm run bundle`. WDK bundler
1.0.0-beta.17 converts the graph to CommonJS during packing. The preceding
beta.15 release used a runtime `Module._extensions` hook that fails with
Bare's newer loader. The iOS run uses the linked addons from the first
bundling step.

```sh
sim_frameworks=/absolute/path/to/BareKit.JavaScriptCore.xcframework/ios-arm64_x86_64-simulator
mkdir -p .wdk/simulator-addons
for framework in ios-addons/*.xcframework/ios-arm64-simulator/*.framework; do
    cp -R "$framework" .wdk/simulator-addons/
done

xcrun --sdk iphonesimulator clang -target arm64-apple-ios27.2-simulator \
    -Wall -Wextra -Werror -F "$sim_frameworks" -I "$sim_frameworks/BareKit.framework/Headers" \
    -framework BareKit -Wl,-rpath,"$sim_frameworks" native.c -o .wdk/probe-host

SIMCTL_CHILD_DYLD_FRAMEWORK_PATH="$PWD/.wdk/simulator-addons" \
    xcrun simctl spawn <booted-simulator-udid> "$PWD/.wdk/probe-host" \
    "$PWD/probe-jsc.bundle" "$PWD/initialize.frame" "$PWD/run.frame"
```

To reproduce the V8 baseline, use `probe.bundle` with the simulator slice
of the V8 framework from [Bare Kit Swift 2.3.0](https://github.com/holepunchto/bare-kit-swift/releases/tag/v2.3.0),
[2.4.2](https://github.com/holepunchto/bare-kit-swift/releases/tag/v2.4.2) or [2.6.1](https://github.com/holepunchto/bare-kit-swift/releases/tag/v2.6.1).

### Android arm64 device or emulator

Use a JDK, Android platform 35, build-tools 36.0.0, and NDK 27.1.12297006.
Download the [Bare Kit Kotlin 0.2.3 prebuilds](https://github.com/holepunchto/bare-kit-kotlin/releases/tag/v0.2.3)
and use its Android arm64-v8a `libbare-kit.so`. Use the `bare-kit.h` header
from the matching Bare Kit Swift 2.3.0 framework above.

```sh
bash android/build.sh /absolute/path/to/bare-kit.h /absolute/path/to/libbare-kit.so
adb install -r probe.apk
adb shell am force-stop org.concordium.bareprobe
adb shell am start -W -n org.concordium.bareprobe/.ProbeActivity
adb logcat -d -s ConcordiumBareProbe
```

To run the CommonJS variant on Android, first run `npm run bundle:jsc` and
set `BARE_PROBE_BUNDLE=probe-jsc.bundle` when calling `android/build.sh`.

## Results on 2026-12-17

The local tarballs were SDK 12.1.1 and bindings 5.0.0. The initial probe used
WDK worklet bundler and Pear worklet runtime 1.0.0-beta.15, with
`bare-pack` 2.2.5 and `bare-node-runtime` 1.5.0. The initial linked ESM worklet
was approximately 8.86 MB,
including about 4.02 MB for the two byte-backed binding modules. The bundle
contained no Wasm sidecar assets. The CommonJS worklet built with WDK bundler
1.0.0-beta.17 and the package export conditions was approximately 6.72 MB.

| Host | Embedded runtime | Backend outcome |
| --- | --- | --- |
| Android 17, API 37 arm64 emulator | Bare Kit 3.1.0, Bare 1.37.1, V8 15.7.112.12 | The CommonJS worklet passed the binding and SDK entry checks, signing and verification, and the Testnet transport checks. |
| iOS 17.5 and 27.2 arm64 simulators | Bare Kit 3.1.0, Bare 1.37.1, V8 15.7.112.12 | WDK initialized. Both bindings failed to load because `WebAssembly` was absent. |
| iOS 27.2 arm64 simulator | Bare Kit 3.2.1, Bare 1.38.0, V8 15.7.112.12 | WDK initialized. Both bindings failed to load because `WebAssembly` was absent. |
| iOS 27.2 arm64 simulator | Bare Kit 3.5.2, Bare 1.40.1, V8 15.9.128.16 | The newer V8 framework also had no `WebAssembly`. |
| iOS 27.2 arm64 simulator | Bare Kit 3.5.2, Bare 1.40.1, JavaScriptCore 8625.2.8.10.7 | The CommonJS worklet passed the binding and SDK entry checks, signing and verification, and the Testnet transport checks. |
| iOS 17.5 arm64 simulator | Bare Kit 3.2.1 and 3.5.2, JavaScriptCore | Bare exited during startup when its built-in Wasm ABI tried to access `Float16Array`. |
| macOS 27.2 arm64, Bare CLI | Bare 1.37.1, V8 15.7.112.12 | Both bindings loaded. Derivation, entropy, schema round-trip, and invalid-schema handling passed. |

Bare Kit versions in the table come from the linked release artifacts. The
worklet reported its embedded Bare and V8 versions. Encoding, randomness,
`crypto.subtle`, fetch, and readable streams were present in every tested
environment. The clean-install Android run measured about 38 ms for the
first wallet import, 18 ms for the first dapp import, and 4 ms for derivation.
Desktop CLI measured about 10 ms, 2 ms, and 3 ms respectively. These are
operation timings after WDK initialization, with a fresh worklet per run.

Before the encoding fix, the desktop worklet loaded both modules and passed
schema and entropy checks, but failed wallet derivation while writing a UniFFI
record. Bare's `TextEncoder` can return a view of a larger backing buffer.
The generated UniFFI runtime writes that whole buffer for a string field. The
bindings build now makes a tightly sized copy only when the view requires one.
For Ed25519 signing, Bare shares the SDK's portable SHA-512 implementation
with React Native. Bare's Web Crypto digest implementation rejected the
`ArrayBuffer` passed by Noble in the probe.

The ESM bundle on Bare 1.37.1 reproduced the missing CommonJS named export
`RpcError` from `@protobuf-ts/runtime-rpc` 2.11.1. The CommonJS bundle on
JavaScriptCore decoded Testnet consensus status, classified the unknown
transaction as `NOT_FOUND`, and consumed a streamed token ID. The corrected
CommonJS bundle also passed these checks on Android.

The iOS V8 binaries contain the DrumBrake interpreter, but the tested simulator
worklets did not expose it. V8's bootstrap excludes WebAssembly in jitless
mode unless Wasm interpreter mode is enabled, and the published libjs
initialization path sets `--jitless` without enabling that interpreter.
Physical-device results are still needed. [V8 bootstrap](https://github.com/v8/v8/blob/15.7.112.12/src/wasm/wasm-js.cc) · [libjs platform initialization](https://github.com/holepunchto/libjs/blob/79b6aa0/src/js.cc)

iOS 27.2 arm64 with JavaScriptCore is the integration baseline. Physical iOS
arm64 and Android arm64 devices and the minimum supported Android OS remain
untested.
