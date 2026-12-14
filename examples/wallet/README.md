# Wallet example for web applications

This example demonstrates how to utilize the Concordium web-sdk to build a web based wallet for interacting with the Concordium blockchain. In particular
it focuses on the creation of identities and accounts, and sending a simple transfer. As it just serves as a simple example everything is in-memory, and
nothing is persisted.

## Installing

Install the [UniFFI WebAssembly prerequisites](../../packages/rust-bindings/README.md#build-from-source).
Then run these commands from the repository root:

```console
yarn install --immutable
yarn workspace @concordium/rust-bindings build:uniffi-wasm
yarn workspace @concordium/web-sdk build
```

The SDK initializes UniFFI synchronously in the browser and in each wallet worker.
The account worker creates an unsigned payload with `createCredentialPayloadNoSeed` using the
wallet's derived keys and randomness. The main thread signs it with `signCredentialTransaction`.

### Skip building

An alternative to building all of the packages in the project, you can change the code base to use the builds already published on NPM, note that this might not work for unreleased changes:

- Remove packages from the workspace i.e remove the line with `"./packages/*",` from `package.json` in the project root.
- Replace `workspace:^` in `package.json` found in this example with `*`:

  ```json
  ...
  "@concordium/web-sdk": "*",
  ```

Then run:

```shell
yarn workspaces focus @concordium/examples-web-wallet
```

to only install dependencies related to examples.

## Running

From `examples/wallet`, build and run the example:

```console
yarn build && yarn start
```

The console will output the location where the example can be accessed.
