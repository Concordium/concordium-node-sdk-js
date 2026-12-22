# Offline WDK worklet smoke test

From the SDK checkout, build the bindings and SDK workspaces, then run the
same command used by CI.

```sh
bash packages/rust-bindings/test/bare-worklet/run-smoke.sh
```

The script packs both workspaces and installs the tarballs in a temporary
directory. It uses the WDK bundler to generate a CommonJS worklet, then runs
the worklet in Bare CLI. The CLI provides in-process IPC and a local HTTP
server supplies fixed gRPC-Web responses. Installing the fixture's npm
dependencies requires registry access or a populated npm cache.

The checks cover the packed Bare export graph, byte-backed UniFFI bindings,
public SDK imports, key derivation and signing, schema validation, PLT and
CIS-2 encoding, and gRPC-Web response decoding, error codes, and streaming.
