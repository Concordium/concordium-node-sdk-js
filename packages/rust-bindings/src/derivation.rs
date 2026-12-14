use super::{wallet::wallet, IdentityError};
use wallet_library::wallet::*;

#[derive(uniffi::Record)]
pub struct WalletSeed {
    pub seed: String,
    pub network: String,
}

#[derive(uniffi::Record)]
pub struct IdentityPath {
    pub provider: u32,
    pub index: u32,
}

#[derive(uniffi::Record)]
pub struct CredentialIssuer {
    pub index: u64,
    pub subindex: u64,
}

fn derive(
    seed: WalletSeed,
    f: impl FnOnce(String, &str) -> anyhow::Result<String>,
) -> Result<Vec<u8>, IdentityError> {
    // Validate before passing the seed to shared routines that may report input values.
    wallet(&seed.seed, &seed.network)?;
    let key = f(seed.seed, &seed.network)
        .map_err(|_| IdentityError::DerivationFailed("invalid derivation input".into()))?;
    hex::decode(key).map_err(|_| IdentityError::OperationFailed)
}

#[uniffi::export]
pub fn get_account_signing_key(
    seed: WalletSeed,
    path: IdentityPath,
    counter: u32,
) -> Result<Vec<u8>, IdentityError> {
    derive(seed, |seed, network| {
        get_account_signing_key_aux(seed, network, path.provider, path.index, counter)
    })
}

#[uniffi::export]
pub fn get_account_public_key(
    seed: WalletSeed,
    path: IdentityPath,
    counter: u32,
) -> Result<Vec<u8>, IdentityError> {
    derive(seed, |seed, network| {
        get_account_public_key_aux(seed, network, path.provider, path.index, counter)
    })
}

#[uniffi::export]
pub fn get_credential_id(
    seed: WalletSeed,
    path: IdentityPath,
    counter: u8,
    commitment_key: String,
) -> Result<Vec<u8>, IdentityError> {
    derive(seed, |seed, network| {
        get_credential_id_aux(
            seed,
            network,
            path.provider,
            path.index,
            counter,
            &commitment_key,
        )
    })
}

#[uniffi::export]
pub fn get_prf_key(seed: WalletSeed, path: IdentityPath) -> Result<Vec<u8>, IdentityError> {
    derive(seed, |seed, network| {
        get_prf_key_aux(seed, network, path.provider, path.index)
    })
}

#[uniffi::export]
pub fn get_id_cred_sec(seed: WalletSeed, path: IdentityPath) -> Result<Vec<u8>, IdentityError> {
    derive(seed, |seed, network| {
        get_id_cred_sec_aux(seed, network, path.provider, path.index)
    })
}

#[uniffi::export]
pub fn get_signature_blinding_randomness(
    seed: WalletSeed,
    path: IdentityPath,
) -> Result<Vec<u8>, IdentityError> {
    derive(seed, |seed, network| {
        get_signature_blinding_randomness_aux(seed, network, path.provider, path.index)
    })
}

#[uniffi::export]
pub fn get_attribute_commitment_randomness(
    seed: WalletSeed,
    path: IdentityPath,
    counter: u32,
    attribute: u8,
) -> Result<Vec<u8>, IdentityError> {
    derive(seed, |seed, network| {
        get_attribute_commitment_randomness_aux(
            seed,
            network,
            path.provider,
            path.index,
            counter,
            attribute,
        )
    })
}

#[uniffi::export]
pub fn get_verifiable_credential_signing_key(
    seed: WalletSeed,
    issuer: CredentialIssuer,
    counter: u32,
) -> Result<Vec<u8>, IdentityError> {
    derive(seed, |seed, network| {
        get_verifiable_credential_signing_key_aux(
            seed,
            network,
            issuer.index,
            issuer.subindex,
            counter,
        )
    })
}

#[uniffi::export]
pub fn get_verifiable_credential_public_key(
    seed: WalletSeed,
    issuer: CredentialIssuer,
    counter: u32,
) -> Result<Vec<u8>, IdentityError> {
    derive(seed, |seed, network| {
        get_verifiable_credential_public_key_aux(
            seed,
            network,
            issuer.index,
            issuer.subindex,
            counter,
        )
    })
}

#[uniffi::export]
pub fn get_verifiable_credential_backup_encryption_key(
    seed: WalletSeed,
) -> Result<Vec<u8>, IdentityError> {
    derive(seed, get_verifiable_credential_backup_encryption_key_aux)
}

fn validator_account(
    account: &str,
) -> Result<concordium_base::contracts_common::AccountAddress, IdentityError> {
    account
        .parse()
        .map_err(|_| IdentityError::InvalidInput("invalid account address".into()))
}

/// Generates the same private keys and public proofs as the WASM wallet API.
#[uniffi::export]
pub fn generate_baker_keys(account: String) -> Result<String, IdentityError> {
    crate::wallet_helpers::generate_baker_keys(validator_account(&account)?)
        .map_err(|_| IdentityError::OperationFailed)
}

/// Generates a test fixture and discards the private validator keys in Rust.
#[uniffi::export]
pub fn generate_validator_key_fixture(account: String) -> Result<String, IdentityError> {
    let (_, payload) =
        crate::wallet_helpers::generate_baker_key_pairs(validator_account(&account)?);
    serde_json::to_string(&payload).map_err(|_| IdentityError::OperationFailed)
}
