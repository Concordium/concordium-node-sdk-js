#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
root="$PWD"
build_root="$root/target/uniffi-wasm"
export RUSTUP_TOOLCHAIN="${CONCORDIUM_NATIVE_RUST_TOOLCHAIN:-1.89}"
wasm_bindgen_version=0.2.130
wasm_bindgen="${CONCORDIUM_WASM_BINDGEN:-wasm-bindgen}"

if [[ $# -eq 0 ]]; then
    set -- dapp wallet
fi
for component in "$@"; do
    case "$component" in
        dapp|wallet) ;;
        *) echo "Expected dapp or wallet, got $component" >&2; exit 1 ;;
    esac
done

case "$(uname -s)" in
    Darwin) host_library=libconcordium_native.dylib; executable_suffix= ;;
    Linux) host_library=libconcordium_native.so; executable_suffix= ;;
    MINGW*|MSYS*|CYGWIN*) host_library=concordium_native.dll; executable_suffix=.exe ;;
    *) echo "Unsupported UniFFI WASM build host" >&2; exit 1 ;;
esac

has_bindgen_version() {
    [[ "$("$1" --version 2>/dev/null)" == "wasm-bindgen $wasm_bindgen_version" ]]
}
if ! has_bindgen_version "$wasm_bindgen"; then
    wasm_bindgen="$build_root/tools/bin/wasm-bindgen$executable_suffix"
    if ! has_bindgen_version "$wasm_bindgen"; then
        cargo +stable install wasm-bindgen-cli --locked --version "$wasm_bindgen_version" --root "$build_root/tools"
    fi
fi

runtime="$(node react-native/scripts/prepare-generator.mjs)"
generator="$runtime/crates/ubrn_cli/Cargo.toml"
wasm_opt="$(node -p "require('node:path').join(require('node:path').dirname(require.resolve('binaryen/package.json')), 'bin/wasm-opt')")"

ubrn() {
    cargo run --quiet --locked --manifest-path "$generator" -- "$@"
}

make_glue() {
    local wasm="$1" target="$2" glue="$3"
    shift 3
    "$wasm_bindgen" "$wasm" --target "$target" --out-name index --out-dir "$glue" "$@"
    node "$wasm_opt" "$glue/index_bg.wasm" --enable-bulk-memory --enable-reference-types --enable-multivalue -O -o "$glue/index_bg.wasm"
}

for component in "$@"; do
    feature="$component"
    if [[ "$component" == dapp ]]; then
        feature=schema
    fi
    dir="$build_root/$component"
    crate="$dir/wasm"
    generated="$dir/generated"
    mkdir -p "$dir"
    cat > "$dir/package.json" <<'JSON'
{
    "name": "concordium-uniffi-wasm",
    "version": "0.0.0",
    "private": true,
    "repository": { "type": "git", "url": "https://github.com/Concordium/concordium-node-sdk-js" }
}
JSON
    cat > "$dir/ubrn.config.yaml" <<'YAML'
name: concordium-uniffi-wasm
rust:
  directory: ../../..
web:
  manifestPath: wasm/Cargo.toml
  manifestPatchFile: wasm-patch.toml
  wasmCrateName: concordium_uniffi_wasm
  tsBindings: generated
YAML
    cat > "$dir/wasm-patch.toml" <<TOML
[dependencies]
wasm-bindgen = "=$wasm_bindgen_version"
getrandom = { version = "0.2", features = ["js"] }

[dependencies.concordium_native]
default-features = false

[features]
schema = ["concordium_native/schema"]
wallet = ["concordium_native/wallet"]

[dependencies.uniffi-runtime-javascript]
path = '../../../../react-native/module/node_modules/uniffi-bindgen-react-native/crates/uniffi-runtime-javascript'
TOML
    (
        cd "$dir"
        ubrn generate wasm wasm-crate --config ubrn.config.yaml concordium_native
    )
    cargo build --locked --lib --features "$feature" --target-dir "$build_root/host"
    ubrn generate wasm bindings --library --no-format --ts-dir "$generated" --cpp-dir "$crate/src" \
        "$build_root/host/debug/$host_library"
    cp scripts/uniffi-wasm.Cargo.lock "$crate/Cargo.lock"
    cargo build --locked --release --manifest-path "$crate/Cargo.toml" --target wasm32-unknown-unknown \
        --target-dir "$build_root/target" --features "$feature"

    wasm="$build_root/target/wasm32-unknown-unknown/release/concordium_uniffi_wasm.wasm"
    # Each generated wrapper imports the glue at this path. Bundle Node and web separately.
    make_glue "$wasm" nodejs "$generated/wasm-bindgen"
    node scripts/bundle-uniffi-wasm.mjs "$component" "$generated" "$runtime" node
    make_glue "$wasm" web "$generated/wasm-bindgen" --omit-default-module-path
    node scripts/bundle-uniffi-wasm.mjs "$component" "$generated" "$runtime" web
done
