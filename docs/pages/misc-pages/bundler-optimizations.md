## Bundling the SDK for browsers

The SDK's usual imports work with Webpack, Vite, and other bundlers that
support package exports. The browser bindings embed the WASM and initialize
it during import, so SDK calls are synchronous on the main thread and in
module workers.

If you are upgrading to Rust bindings 5, remove aliases to
`@concordium/rust-bindings/bundler` or its subpaths. Remove WASM plugins or
Webpack's `asyncWebAssembly` setting if you only enabled them for this SDK.
Direct Rust bindings users can import `@concordium/rust-bindings/dapp` for
schemas or `@concordium/rust-bindings/wallet` for wallet operations. If your
app only needs schema operations, the SDK's `@concordium/web-sdk/schema`
entry point loads only the schema bindings. The SDK's `@concordium/web-sdk/wasm` entry point exposes
wallet operations independently of the schema bindings.
