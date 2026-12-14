## Examples for the Concordium NodeJS-SDK

This is a collection of scripts/examples that utilizes the SDK. There are
three directories with examples:

- `ccd-js-gen` containing examples with generate and using smart contract clients.
- `client` containing examples that utilize the client to interact with
a Concordium node.
- `cis2`  containing examples that helps interact with CIS-2 compliant smart contracts.
- `cis4`  containing examples that helps interact with CIS-4 compliant smart contracts.
- `common` that use various general functions from the library.

### Building

Install the [UniFFI WebAssembly prerequisites](../../packages/rust-bindings/README.md#build-from-source).
From the repository root, build the SDK and contract client generator:

```shell
yarn install --immutable
yarn workspace @concordium/rust-bindings build:uniffi-wasm
yarn workspace @concordium/web-sdk build
yarn workspace @concordium/ccd-js-gen build
```

The SDK loads the packaged UniFFI WebAssembly synchronously when a Node.js script imports it.

### Skip building

An alternative to building all of the packages in the project, you can change the code base to use the builds already published on NPM, note that this might not work for unreleased changes:

- Remove packages from the workspace i.e remove the line with `"./packages/*",` from `package.json` in the project root.
- Replace `workspace:^` in `package.json` found in this example with `*`:

  ```json
  ...
  "@concordium/ccd-js-gen": "*",
  "@concordium/web-sdk": "*",
  ```

Then run:

```shell
yarn workspaces focus @concordium/examples
```

to only install dependencies related to examples.

### Run an example

From `examples/nodejs`, run:

```shell
yarn run-example /path/to/example.ts [opts]
```

Where opts are any arguments that the example script takes.

Default endpoint for node is 'localhost:20000',
but instead of installing local node,
can be used testnet node <https://grpc.testnet.concordium.com:20000>
