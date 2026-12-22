#!/usr/bin/env bash
set -euo pipefail

fixture="$(cd "$(dirname "$0")" && pwd)"
cd "$fixture/../../../.."
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT

# Keep the install outside the workspace so the probe cannot resolve workspace packages.
cp "$fixture"/{package.json,wdk.config.js,wdk.jsc.config.js,cli.cjs,client.cjs,requests.cjs,smoke.mjs,inspect.mjs} "$stage/"
mkdir "$stage/probe"
cp "$fixture"/probe/{package.json,index.cjs} "$stage/probe/"
yarn workspace @concordium/rust-bindings pack --out "$stage/rust-bindings.tgz"
yarn workspace @concordium/web-sdk pack --out "$stage/web-sdk.tgz"

cd "$stage"
npm install --install-links --no-audit --no-fund ./rust-bindings.tgz ./web-sdk.tgz
npm run test:offline
