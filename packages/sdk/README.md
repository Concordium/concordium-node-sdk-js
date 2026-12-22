# concordium-web-sdk

[![Contributor Covenant](https://img.shields.io/badge/Contributor%20Covenant-2.0-4baaaa.svg)](https://github.com/Concordium/.github/blob/main/.github/CODE_OF_CONDUCT.md)

Wrappers for interacting with the Concordium node, for the web environment.

Please see the
[documentation](https://docs.concordium.com/concordium-node-sdk-js/latest/index.html)
for more information

**Table of Contents:**

<!--toc:start-->
- [concordium-web-sdk](#concordium-web-sdk)
  - [ConcordiumGRPCWebClient](#concordiumgrpcwebclient)
  - [ConcordiumGRPCNodeClient](#concordiumgrpcnodeclient)
  - [Bare worklets](#bare-worklets)
  - [React Native](#react-native)
<!--toc:end-->

## ConcordiumGRPCWebClient

The SDK provides a gRPC client, which can interact with the [Concordium
Node](https://github.com/Concordium/concordium-node) using gRPC-web.

For an overview of the endpoints, [click
here](https://docs.concordium.com/concordium-node-sdk-js/latest/classes/grpc.ConcordiumGRPCClient.html).

To create a client, the `ConcordiumGRPCWebClient` class can be used. It
requires the address and port of the concordium node.

```ts
import { ConcordiumGRPCWebClient } from '@concordium/web-sdk';
...
return new ConcordiumGRPCWebClient(
    address,
    port,
    { timeout: 15000 }
);
```

The fourth argument is additional options. In the example
above we sat the timeout for a call to the node to 15
seconds. The options allowed here are those allowed by the
[grpcweb-transport](https://www.npmjs.com/package/@protobuf-ts/grpcweb-transport).

## ConcordiumGRPCNodeClient

_Note that this can ONLY be used in a nodeJS environment_

The SDK provides a gRPC client, which can interact with the [Concordium
Node](https://github.com/Concordium/concordium-node) using gRPC.

For an overview of the endpoints, [click
here](https://docs.concordium.com/concordium-node-sdk-js/latest/classes/grpc.ConcordiumGRPCClient.html).

To create a client, the `ConcordiumGRPCNodeClient` class can be used. It
requires the address and port of the concordium node.

```ts
import { ConcordiumGRPCNodeClient, credentials } from '@concordium/web-sdk/nodejs';
...
const creds = ...; // e.g. credentias.createInsecure();
return new ConcordiumGRPCWebClient(
    address,
    port,
    creds,
    { timeout: 15000 }
);
```

Like with the grpc web client, the fourth argument is additional options.

## Bare worklets

Use the WDK worklet bundler 1.0.0-beta.17 with
`options.convertEsmToCjs: true` and the `bare-node-runtime` compatibility
layer. The SDK root and the `/plt`, `/wasm`, `/schema`, and `/grpc` entry
points use the byte-backed UniFFI bindings in a Bare worklet. For RPCs, use
`ConcordiumGRPCWebClient` with an endpoint that accepts gRPC-Web.

Verified on:

- Android — 10 (API 29), 17 (API 37)
- iOS — 27.2 (JavaScriptCore simulator)

The iOS integration baseline is iOS 27.2 arm64 with the JavaScriptCore variant
of Bare Kit Swift 2.6.1, which embeds Bare Kit 3.5.2 and Bare 1.40.1. The
packaged probe has passed on the iOS simulator and on an Android arm64 emulator
running Bare Kit 3.1.0 and Bare 1.37.1. See the
[worklet configuration and results](../rust-bindings/test/bare-worklet/README.md).

## React Native

### Native wallet bindings

Install `@concordium/web-sdk` in an app running React Native 0.76 or later,
Hermes, and the New Architecture. With the Community CLI, configure the transitive
`@concordium/rust-bindings` dependency for autolinking and Codegen. Then run
`pod install` for iOS and rebuild your app. See the
[React Native installation instructions](../rust-bindings/react-native/README.md#install-in-an-app).

Import from `@concordium/web-sdk` using the default Metro configuration. Metro
loads the native bindings, and the SDK bundles its own UTF-8 support for Hermes.

```ts
import { createIdentityRequest, generateSeedPhrase, seedFromPhrase } from '@concordium/web-sdk';
import type { CryptographicParameters, IdentityRequestInput, Versioned } from '@concordium/web-sdk';

type Provider = Pick<IdentityRequestInput, 'ipInfo' | 'arsInfos'>;

async function getTestnetProviderParameters(providerId: number, arThreshold: number) {
    const proxy = 'https://wallet-proxy.testnet.concordium.com';
    const [providersResponse, globalResponse] = await Promise.all([
        fetch(`${proxy}/v2/ip_info`),
        fetch(`${proxy}/v0/global`),
    ]);
    if (!providersResponse.ok || !globalResponse.ok) {
        throw new Error('Could not load Testnet identity parameters');
    }
    const providers: Provider[] = await providersResponse.json();
    const parameters: Versioned<CryptographicParameters> = await globalResponse.json();
    const provider = providers.find(({ ipInfo }) => ipInfo.ipIdentity === providerId);
    if (!provider || parameters.v !== 0 || !parameters.value) {
        throw new Error('Testnet provider or cryptographic parameters unavailable');
    }
    return { ipInfo: provider.ipInfo, arsInfos: provider.arsInfos, arThreshold, globalContext: parameters.value };
}

const phrase = generateSeedPhrase();
const seed = seedFromPhrase(phrase);
const parameters = await getTestnetProviderParameters(selectedProviderId, arThreshold);
const request = createIdentityRequest({ ...parameters, seed, net: 'Testnet', identityIndex: 0 });
```

`selectedProviderId` is the Testnet provider the user chooses. Set `arThreshold`
according to your wallet's policy, between 1 and the smaller of 255 and the
number of available anonymity revokers. Keep the wallet seed in OS-backed
storage if the identity must survive app restarts. The provider list, verification UI, and retrieving
the issued identity belong to the app. The native APIs use the device's
cryptographic randomness and run request generation synchronously on the
calling JavaScript thread.
