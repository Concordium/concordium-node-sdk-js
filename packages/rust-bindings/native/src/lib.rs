//! Shared UniFFI bindings for wallet and contract-schema operations.

#[cfg(feature = "wallet")]
mod credential;
#[cfg(feature = "wallet")]
mod derivation;
#[cfg(feature = "wallet")]
mod presentation;
mod schema;
#[cfg(feature = "wallet")]
mod wallet;

uniffi::setup_scaffolding!();

// Keep the retired worker error tags in the generated bindings for compatibility.
#[derive(Debug, thiserror::Error, uniffi::Error)]
#[uniffi(flat_error)]
pub enum IdentityError {
    #[error("Expected a 64-byte seed encoded as hex")]
    InvalidSeed,
    #[error("Expected Mainnet or Testnet")]
    InvalidNetwork,
    #[error("Invalid identity request input: {0}")]
    InvalidInput(String),
    #[error("Could not derive the identity keys: {0}")]
    DerivationFailed(String),
    #[error("Could not create the identity request: {0}")]
    RequestFailed(String),
    #[error("Could not run the identity request on a background thread")]
    WorkerFailed,
    #[error("Could not generate a random seed")]
    RandomnessUnavailable,
    #[error("All native wallet workers are busy")]
    WorkerBusy,
    #[error("The native wallet operation failed")]
    OperationFailed,
    #[error("Invalid contract schema input: {0}")]
    SchemaFailed(String),
}
