# Origin-ID Recovery & Credential-Management Conformance Example

This provider-neutral example establishes the current-protocol credential-management baseline for Concordium accounts and computes the canonical **account-authority fingerprint** used to invalidate dependent delegated grants after credential additions or key rotations.

## Running the Conformance Checks

1. Deterministic fixture mode (no live node required):

```bash
yarn run-example ./origin-id-recovery-conformance/conformance.ts --fixture-only
```

2. Live node account inspection (computes finalized authority fingerprint and credential layout):

```bash
yarn run-example ./origin-id-recovery-conformance/conformance.ts \
  --no-fixture-only \
  --endpoint localhost:20100 \
  --account <BASE58_ACCOUNT_ADDRESS>
```

## Baseline Findings Documented

- **Index-0 removal rejection**: Current protocol rules reject removing credential index `0` (`RemoveFirstCredential`).
- **Key rotation signature check**: `UpdateCredentialKeys` requires a signature from the credential being updated (`CredentialHolderDidNotSign`).
- **Ordinary signer spending power**: Any credential enrolled under an ordinary account threshold of `1` can authorize CCD/PLT transfers directly.
- **Grant invalidation on rotation**: `computeAccountAuthorityFingerprint` binds dependent grants to finalized credential/key state so credential updates force explicit owner reauthorization.
