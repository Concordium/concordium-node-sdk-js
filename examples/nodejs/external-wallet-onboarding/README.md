# External Wallet 1-Click Onboarding Example

This example demonstrates how a user-controlled local signer can bind a standard Concordium `IdentityRequestV1` to a single verified external-wallet presentation (such as an EUDI PID SD-JWT VC or Google Wallet mDL fixture) via the opt-in Local Stack `external-wallet-verifier` bridge, deploy an ordinary account credential using existing `@concordium/web-sdk` APIs, and verify finalized on-chain account readback.

## Prerequisites

1. Run the deterministic signer-binding checks without a live node:

```bash
yarn run-example ./external-wallet-onboarding/onboarding.ts --fixture-only
```

2. Or run against a local Concordium P10 stack with the opt-in `external-wallet-verifier` profile enabled:

```bash
yarn run-example ./external-wallet-onboarding/onboarding.ts \
  --endpoint localhost:20100 \
  --bridge-url http://localhost:7022 \
  --profile eudi-pid-sd-jwt
```

3. To also execute credential deployment and independent finalized account readback, pass an issued `IdentityObjectV1` JSON returned by the local test IDP:

```bash
yarn run-example ./external-wallet-onboarding/onboarding.ts \
  --endpoint localhost:20100 \
  --bridge-url http://localhost:7022 \
  --id-object-file ./proofs/resources/id-object.json
```

## Security Properties Verified

- **Signer binding**: The signed handoff assertion commits to `intendedSignerPublicKey` and `preIdentityRequestDigest`, preventing redirection of a clean signer to an attacker key.
- **Genesis binding**: Mismatched genesis hashes are rejected before issuance or credential deployment.
- **Standard SDK APIs**: Uses `createIdentityRequest`, `createCredentialPayload`, `signCredentialTransaction`, `serializeCredentialDeploymentPayload`, `sendCredentialDeploymentTransaction`, and `getAccountInfo` with zero consensus changes.
