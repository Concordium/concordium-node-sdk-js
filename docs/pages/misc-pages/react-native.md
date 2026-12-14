## Using the SDK with React Native

Use React Native 0.76 or later with Hermes and the New Architecture. Install the
SDK and configure the native bindings package for autolinking.

```sh
npm install @concordium/web-sdk
```

For apps using the React Native Community CLI, add the SDK's transitive
dependency to your app's `react-native.config.js`.

```js
module.exports = {
    dependencies: {
        '@concordium/rust-bindings': {},
    },
};
```

If your package manager installs the bindings under the SDK, set `root` in
that entry to the bindings package directory resolved from
`@concordium/web-sdk/package.json`. Run `pod install` in the app's `ios/`
directory and rebuild the app.

### Using the native bindings

Import the same synchronous SDK API used in Node.js and browsers. Metro selects
the native backend for wallet, proof, and contract schema operations. The SDK
bundles UTF-8 support for Hermes.

```ts
import { ConcordiumHdWallet } from '@concordium/web-sdk';

const wallet = ConcordiumHdWallet.fromSeedPhrase(phrase, 'Testnet');
const key = wallet.getAccountPublicKey(providerIndex, 0, 0);
```

The React Native example also uses polyfills for its gRPC-Web streaming and
JavaScript signing examples. See its [setup instructions](https://github.com/Concordium/concordium-node-sdk-js/tree/main/examples/reactnative).
