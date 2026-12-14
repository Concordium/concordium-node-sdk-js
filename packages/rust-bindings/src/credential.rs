use super::IdentityError;
use crate::wallet_helpers::*;
use anyhow::Context;
use wallet_library::credential::create_unsigned_credential_v1_aux;

// Report only the outer description. Parser and proof errors can contain key material.
fn credential_error(operation: &'static str, error: anyhow::Error) -> IdentityError {
    IdentityError::CredentialFailed(operation, error.to_string())
}

#[uniffi::export]
pub fn generate_unsigned_credential(input: String) -> Result<String, IdentityError> {
    generate_unsigned_credential_aux(&input)
        .map_err(|error| credential_error("generate an unsigned credential", error))
}

#[uniffi::export]
pub fn create_unsigned_credential_v1(input: String) -> Result<String, IdentityError> {
    let input = serde_json::from_str(&input)
        .context("invalid V1 credential JSON")
        .map_err(|error| credential_error("create an unsigned V1 credential", error))?;
    create_unsigned_credential_v1_aux(input)
        .context("could not form the credential with the supplied identity, keys, and randomness")
        .map_err(|error| credential_error("create an unsigned V1 credential", error))
}

#[uniffi::export]
pub fn get_deployment_details(
    signatures: Vec<String>,
    unsigned_info: String,
    expiry: u64,
) -> Result<String, IdentityError> {
    get_credential_deployment_details_aux(signatures, &unsigned_info, expiry)
        .map_err(|error| credential_error("build credential deployment details", error))
}

#[uniffi::export]
pub fn get_deployment_info(
    signatures: Vec<String>,
    unsigned_info: String,
) -> Result<String, IdentityError> {
    get_credential_deployment_info_aux(signatures, &unsigned_info)
        .map_err(|error| credential_error("build signed credential deployment information", error))
}

#[uniffi::export]
pub fn serialize_credential_deployment_payload(
    signatures: Vec<String>,
    unsigned_info: String,
) -> Result<Vec<u8>, IdentityError> {
    serialize_credential_deployment_payload_aux(signatures, &unsigned_info)
        .map_err(|error| credential_error("serialize the credential deployment payload", error))
}

#[uniffi::export]
pub fn deserialize_credential_deployment(serialized: String) -> Result<String, IdentityError> {
    deserialize_credential_deployment_aux(&serialized)
        .map_err(|error| credential_error("decode the credential deployment", error))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{json, Value};

    #[test]
    fn v1_credential_matches_the_sdk_fixture_and_round_trips() {
        let mut input: Value = serde_json::from_str(include_str!(
            "../../sdk/test/ci/resources/credential-input-no-seed.json"
        ))
        .unwrap();
        input["blindingRandomness"] = input["sigRetrievelRandomness"].take();

        let result = create_unsigned_credential_v1(input.to_string()).unwrap();
        let result: Value = serde_json::from_str(&result).unwrap();
        let unsigned = &result["unsignedCdi"];
        let credential_id = "930e1e148d2a08b14ed3b5569d4768c96dbea5f540822ee38a6c52ca6c172be408ca4b78d6e2956cfad157bd02804c2c";
        assert_eq!(unsigned["credId"], credential_id);

        let unsigned = unsigned.to_string();
        let signatures = vec!["00".repeat(64)];
        let expiry = u64::MAX;
        let details = get_deployment_details(signatures.clone(), unsigned.clone(), expiry).unwrap();
        let details: Value = serde_json::from_str(&details).unwrap();
        let serialized = hex::decode(details["serializedTransaction"].as_str().unwrap()).unwrap();
        let payload =
            serialize_credential_deployment_payload(signatures, unsigned.clone()).unwrap();
        assert_eq!(payload, serialized[10..]);
        let decoded = deserialize_credential_deployment(hex::encode(&serialized[2..])).unwrap();
        let decoded: Value = serde_json::from_str(&decoded).unwrap();
        assert_eq!(decoded["credential"]["contents"]["credId"], credential_id);
        assert_eq!(decoded["messageExpiry"], json!(expiry));

        input["address"] = json!("4hXCdgNTxgM7LNm8nFJEfjDhEcyjjqQnPSRyBS9QgmHKQVxKRf");
        let existing = create_unsigned_credential_v1(input.to_string()).unwrap();
        let existing: Value = serde_json::from_str(&existing).unwrap();
        assert_eq!(existing["unsignedCdi"]["credId"], credential_id);
        let invalid_signature = "secret-invalid-signature";
        let error = get_deployment_info(vec![invalid_signature.into()], unsigned)
            .unwrap_err()
            .to_string();
        assert!(error.contains("build signed credential deployment information"));
        assert!(error.contains("expected hex account ownership signatures"));
        assert!(!error.contains(invalid_signature));
    }
}
