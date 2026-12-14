use super::{wallet::parse_input, IdentityError};
use crate::{presentation_helpers, wallet_helpers};
use anyhow::Context;

// These helpers attach fixed descriptions before returning errors. Display only
// the description, since the underlying parser or proof errors can contain inputs.
fn presentation_error(operation: &'static str, error: anyhow::Error) -> IdentityError {
    IdentityError::PresentationFailed(operation, error.to_string())
}

#[uniffi::export]
pub fn create_id_proof(input: String) -> Result<String, IdentityError> {
    let input = serde_json::from_str(&input)
        .context("invalid identity proof JSON")
        .map_err(|error| presentation_error("create the identity proof", error))?;
    wallet_helpers::create_id_proof_aux(input)
        .map_err(|error| presentation_error("create the identity proof", error))
}

#[uniffi::export]
pub fn create_web3_id_proof(input: String) -> Result<String, IdentityError> {
    let input = serde_json::from_str(&input)
        .context("invalid presentation request or commitment inputs")
        .map_err(|error| presentation_error("create the Web3 ID presentation", error))?;
    wallet_helpers::create_web3_id_proof_aux(input)
        .map_err(|error| presentation_error("create the Web3 ID presentation", error))
}

#[uniffi::export]
pub fn verify_web3_id_credential_signature(input: String) -> Result<bool, IdentityError> {
    let input = serde_json::from_str(&input)
        .context("invalid attributes or commitment randomness")
        .map_err(|error| presentation_error("verify the Web3 ID credential signature", error))?;
    wallet_helpers::verify_web3_id_credential_signature_aux(input)
        .map_err(|error| presentation_error("verify the Web3 ID credential signature", error))
}

#[uniffi::export]
pub fn verify_presentation(input: String) -> Result<String, IdentityError> {
    presentation_helpers::verify_presentation(input)
        .map_err(|error| presentation_error("verify the Web3 ID presentation", error))
}

#[uniffi::export]
pub fn create_presentation_v1(input: String) -> Result<String, IdentityError> {
    presentation_helpers::create_presentation_v1(input)
        .map_err(|error| presentation_error("create the V1 presentation", error))
}

#[uniffi::export]
pub fn verify_presentation_v1(input: String) -> Result<String, IdentityError> {
    presentation_helpers::verify_presentation_v1(input)
        .map_err(|error| presentation_error("verify the V1 presentation", error))
}

#[uniffi::export]
pub fn create_verification_request_v1_anchor(input: String) -> Result<Vec<u8>, IdentityError> {
    presentation_helpers::create_verification_request_v1_anchor(input)
        .map_err(|error| presentation_error("encode the V1 verification request anchor", error))
}

#[uniffi::export]
pub fn compute_verification_request_v1_anchor_hash(
    input: String,
) -> Result<Vec<u8>, IdentityError> {
    presentation_helpers::compute_verification_request_v1_anchor_hash(input).map_err(|error| {
        presentation_error("compute the V1 verification request anchor hash", error)
    })
}

#[uniffi::export]
pub fn create_verification_audit_v1_anchor(input: String) -> Result<Vec<u8>, IdentityError> {
    presentation_helpers::create_verification_audit_v1_anchor(input)
        .map_err(|error| presentation_error("encode the V1 verification audit anchor", error))
}

#[uniffi::export]
pub fn compute_verification_audit_v1_anchor_hash(input: String) -> Result<Vec<u8>, IdentityError> {
    presentation_helpers::compute_verification_audit_v1_anchor_hash(input)
        .map_err(|error| presentation_error("compute the V1 verification audit anchor hash", error))
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct VerifyIdProofInput {
    #[serde(deserialize_with = "concordium_base::common::base16_decode")]
    credential: concordium_base::id::constants::ArCurve,
    statement: concordium_base::id::id_proof_types::Statement<
        concordium_base::id::constants::ArCurve,
        concordium_base::id::constants::AttributeKind,
    >,
    global_context:
        concordium_base::id::types::GlobalContext<concordium_base::id::constants::ArCurve>,
    challenge: String,
    commitments: concordium_base::id::types::CredentialDeploymentCommitments<
        concordium_base::id::constants::ArCurve,
    >,
    proof: concordium_base::common::Versioned<
        concordium_base::id::id_proof_types::Proof<
            concordium_base::id::constants::ArCurve,
            concordium_base::id::constants::AttributeKind,
        >,
    >,
}

#[uniffi::export]
pub fn verify_id_proof(input: String) -> Result<bool, IdentityError> {
    use concordium_base::{
        common::VERSION_0,
        id::id_proof_types::{ProofVersion, StatementWithContext},
    };
    let input: VerifyIdProofInput = parse_input(&input)?;
    let challenge = hex::decode(input.challenge)
        .map_err(|_| IdentityError::InvalidInput("expected a hex challenge".into()))?;
    if input.proof.version != VERSION_0 {
        return Err(IdentityError::InvalidInput(
            "unsupported identity proof version".into(),
        ));
    }
    let statement = StatementWithContext {
        credential: input.credential,
        statement: input.statement,
    };
    Ok(statement.verify(
        ProofVersion::Version1,
        &challenge,
        &input.global_context,
        &input.commitments,
        &input.proof.value,
    ))
}
