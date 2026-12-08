# Concordium SDK example for React Native

This app uses React Native 0.83.10, Hermes, and the New Architecture. It derives a Testnet account public key through
`@concordium/web-sdk/react-native` and displays a contract schema through `Native` from `@concordium/web-sdk`.
Both Promise APIs call the linked UniFFI module. The app displays these results without a network connection. Its
gRPC-Web and message-signing examples write to the Metro console.

## Build and run

Use Node.js 20.19.4 or later and set up the
[React Native development environment](https://reactnative.dev/docs/set-up-your-environment).
Install the Rust toolchain and targets for your platform as described in the
[Concordium native build instructions](../../packages/react-native/README.md#build-and-pack-from-source).

From the repository root:

```sh
yarn install --immutable
yarn workspace @concordium/rust-bindings build:uniffi-wasm
yarn workspace @concordium/web-sdk build
yarn workspace @concordium/rust-bindings build:native ios,android
```

Pass `ios` or `android` to `build:native` to build for one platform. For iOS, install the pods after building the bindings:

```sh
cd examples/reactnative/ios
pod install
```

From the repository root, start Metro with `yarn workspace reactnative start`. In a second terminal, run
`yarn workspace reactnative ios` or `yarn workspace reactnative android` with a simulator, emulator, or device
available. The displayed account public key should be
`6c6b7a0959ccd32cc7e4e4fa5df35aac7c622c6a52fd74d338d45e833a3429ce`.
