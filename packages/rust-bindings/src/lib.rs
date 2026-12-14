//! Shared UniFFI bindings for wallet and contract-schema operations.

#[cfg(feature = "wallet")]
mod credential;
#[cfg(feature = "wallet")]
mod derivation;
#[cfg(feature = "wallet")]
mod presentation;
#[cfg(feature = "wallet")]
mod presentation_helpers;
#[cfg(feature = "schema")]
mod schema;
#[cfg(feature = "schema")]
mod schema_helpers;
#[cfg(any(feature = "schema", feature = "wallet"))]
mod types;
#[cfg(feature = "wallet")]
mod wallet;
#[cfg(feature = "wallet")]
mod wallet_helpers;

uniffi::setup_scaffolding!();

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
    #[error("Could not generate a random seed")]
    RandomnessUnavailable,
    #[error("The native wallet operation failed")]
    OperationFailed,
    #[error("Could not {0}: {1}")]
    CredentialFailed(&'static str, String),
    #[error("Could not {0}: {1}")]
    PresentationFailed(&'static str, String),
    #[error("Invalid contract schema input: {0}")]
    SchemaFailed(String),
}
