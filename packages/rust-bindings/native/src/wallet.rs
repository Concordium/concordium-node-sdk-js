use concordium_base::common::base16_encode_string;
use key_derivation::{ConcordiumHdWallet, Net};
use serde_json::{json, Value};

use wallet_library::identity::{
    create_identity_object_request_v1_aux, create_identity_recovery_request_aux,
};

use crate::IdentityError;

#[uniffi::export]
pub fn generate_identity_seed() -> Result<String, IdentityError> {
    let mut seed = [0u8; 64];
    getrandom::getrandom(&mut seed).map_err(|_| IdentityError::RandomnessUnavailable)?;
    Ok(hex::encode(seed))
}

#[uniffi::export]
pub fn create_identity_request(
    seed: String,
    network: String,
    identity_index: u32,
    parameters_json: String,
) -> Result<String, IdentityError> {
    build_request(&seed, &network, identity_index, &parameters_json)
}

#[uniffi::export]
pub fn create_identity_request_with_keys(input: String) -> Result<String, IdentityError> {
    issue(parse_input(&input)?)
}

#[uniffi::export]
pub fn create_identity_recovery_request(
    seed: String,
    network: String,
    identity_index: u32,
    input: String,
) -> Result<String, IdentityError> {
    build_recovery(&seed, &network, identity_index, &input)
}

#[uniffi::export]
pub fn create_identity_recovery_request_with_keys(input: String) -> Result<String, IdentityError> {
    recover(parse_input(&input)?)
}

fn build_recovery(
    seed: &str,
    network: &str,
    identity_index: u32,
    input: &str,
) -> Result<String, IdentityError> {
    let wallet = wallet(seed, network)?;
    let mut parameters = parse_input(input)?;
    let provider = provider_index(&parameters)?;
    let secret = wallet
        .get_id_cred_sec(provider, identity_index)
        .map_err(derivation_error)?;
    parameters.insert("idCredSec".into(), json!(base16_encode_string(&secret)));
    recover(parse_value(Value::Object(parameters))?)
}

fn recover(
    input: wallet_library::identity::IdentityRecoveryRequestInput,
) -> Result<String, IdentityError> {
    create_identity_recovery_request_aux(input).map_err(|_| IdentityError::OperationFailed)
}

fn issue(
    input: wallet_library::identity::IdentityObjectRequestInput,
) -> Result<String, IdentityError> {
    create_identity_object_request_v1_aux(input)
        .map_err(|error| IdentityError::RequestFailed(error.to_string()))
}

pub(crate) fn parse_input<T: serde::de::DeserializeOwned>(input: &str) -> Result<T, IdentityError> {
    serde_json::from_str(input)
        .map_err(|_| IdentityError::InvalidInput("unexpected JSON format".into()))
}

fn parse_value<T: serde::de::DeserializeOwned>(input: Value) -> Result<T, IdentityError> {
    serde_json::from_value(input)
        .map_err(|_| IdentityError::InvalidInput("unexpected JSON format".into()))
}

pub(crate) fn wallet(seed: &str, network: &str) -> Result<ConcordiumHdWallet, IdentityError> {
    let mut seed_bytes = [0; 64];
    hex::decode_to_slice(seed, &mut seed_bytes).map_err(|_| IdentityError::InvalidSeed)?;
    let net = network
        .parse::<Net>()
        .map_err(|_| IdentityError::InvalidNetwork)?;
    Ok(ConcordiumHdWallet {
        seed: seed_bytes,
        net,
    })
}

fn provider_index(parameters: &serde_json::Map<String, Value>) -> Result<u32, IdentityError> {
    parameters
        .get("ipInfo")
        .and_then(|info| info.get("ipIdentity"))
        .and_then(Value::as_u64)
        .and_then(|index| u32::try_from(index).ok())
        .ok_or_else(|| IdentityError::InvalidInput("ipInfo.ipIdentity must be a u32".into()))
}

pub(crate) fn derivation_error(error: key_derivation::DeriveError) -> IdentityError {
    IdentityError::DerivationFailed(error.to_string())
}

fn build_request(
    seed: &str,
    network: &str,
    identity_index: u32,
    parameters_json: &str,
) -> Result<String, IdentityError> {
    let wallet = wallet(seed, network)?;
    let mut parameters = parse_input(parameters_json)?;
    let provider_index = provider_index(&parameters)?;
    let id_cred_sec = wallet
        .get_id_cred_sec(provider_index, identity_index)
        .map_err(derivation_error)?;
    let prf_key = wallet
        .get_prf_key(provider_index, identity_index)
        .map_err(derivation_error)?;
    let blinding = wallet
        .get_blinding_randomness(provider_index, identity_index)
        .map_err(derivation_error)?;
    parameters.insert(
        "idCredSec".into(),
        json!(base16_encode_string(&id_cred_sec)),
    );
    parameters.insert("prfKey".into(), json!(base16_encode_string(&prf_key)));
    parameters.insert(
        "blindingRandomness".into(),
        json!(base16_encode_string(&blinding)),
    );

    issue(parse_value(Value::Object(parameters))?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use concordium_base::{
        common::Versioned,
        id::{
            constants::{ArCurve, IpPairing},
            identity_provider::{validate_id_recovery_request, validate_request_v1},
            types::{IdRecoveryRequest, IpContext, PreIdentityObjectV1},
        },
    };

    const RESOURCES: &str = "../../../deps/concordium-base/rust-src/wallet_library/resources/";

    fn fixture(file: &str) -> Value {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join(RESOURCES)
            .join(file);
        let value: Value = serde_json::from_reader(std::fs::File::open(path).unwrap()).unwrap();
        value["value"].clone()
    }

    #[test]
    fn native_request_passes_provider_verification() {
        let parameters = json!({
            "ipInfo": fixture("ip_info.json"),
            "arsInfos": fixture("ars_infos.json"),
            "globalContext": fixture("global.json"),
            "arThreshold": 2,
        });
        let seed = "ab".repeat(64);
        let derived =
            create_identity_request(seed.clone(), "Testnet".into(), 0, parameters.to_string())
                .unwrap();
        let ip = serde_json::from_value(parameters["ipInfo"].clone()).unwrap();
        let ars = serde_json::from_value(parameters["arsInfos"].clone()).unwrap();
        let global = serde_json::from_value(parameters["globalContext"].clone()).unwrap();
        let provider = parameters["ipInfo"]["ipIdentity"].as_u64().unwrap() as u32;
        let wallet = wallet(&seed, "Testnet").unwrap();
        let mut explicit = parameters;
        explicit["idCredSec"] = json!(base16_encode_string(
            &wallet.get_id_cred_sec(provider, 0).unwrap()
        ));
        explicit["prfKey"] = json!(base16_encode_string(
            &wallet.get_prf_key(provider, 0).unwrap()
        ));
        explicit["blindingRandomness"] = json!(base16_encode_string(
            &wallet.get_blinding_randomness(provider, 0).unwrap()
        ));
        let explicit = create_identity_request_with_keys(explicit.to_string()).unwrap();
        for response in [derived, explicit] {
            let response: Value = serde_json::from_str(&response).unwrap();
            let request: Versioned<PreIdentityObjectV1<IpPairing, ArCurve>> =
                serde_json::from_value(response["idObjectRequest"].clone()).unwrap();
            assert_eq!(request.version, concordium_base::common::VERSION_0);
            assert!(
                validate_request_v1(&request.value, IpContext::new(&ip, &ars, &global)).is_ok()
            );
        }
    }

    #[test]
    fn both_recovery_inputs_match_issuance_and_pass_provider_verification() {
        let seed = "ab".repeat(64);
        let parameters = json!({
            "ipInfo": fixture("ip_info.json"),
            "globalContext": fixture("global.json"),
            "timestamp": 1_722_939_941,
        });
        let mut issuance = parameters.clone();
        issuance["arsInfos"] = fixture("ars_infos.json");
        issuance["arThreshold"] = json!(2);
        let issued: Value = serde_json::from_str(
            &build_request(&seed, "Testnet", 0, &issuance.to_string()).unwrap(),
        )
        .unwrap();
        let derived = create_identity_recovery_request(
            seed.clone(),
            "Testnet".into(),
            0,
            parameters.to_string(),
        )
        .unwrap();

        let provider = parameters["ipInfo"]["ipIdentity"].as_u64().unwrap() as u32;
        let mut explicit = parameters.clone();
        explicit["idCredSec"] = json!(base16_encode_string(
            &wallet(&seed, "Testnet")
                .unwrap()
                .get_id_cred_sec(provider, 0)
                .unwrap()
        ));
        let explicit = create_identity_recovery_request_with_keys(explicit.to_string()).unwrap();

        let ip = serde_json::from_value::<concordium_base::id::types::IpInfo<IpPairing>>(
            parameters["ipInfo"].clone(),
        )
        .unwrap();
        let global = serde_json::from_value(parameters["globalContext"].clone()).unwrap();
        for response in [derived, explicit] {
            let response: Value = serde_json::from_str(&response).unwrap();
            let request: Versioned<IdRecoveryRequest<ArCurve>> =
                serde_json::from_value(response["idRecoveryRequest"].clone()).unwrap();
            assert_eq!(request.version, concordium_base::common::VERSION_0);
            assert_eq!(
                response["idRecoveryRequest"]["value"]["idCredPub"],
                issued["idObjectRequest"]["value"]["idCredPub"]
            );
            assert!(validate_id_recovery_request(&ip, &global, &request.value));
        }
    }

    #[test]
    fn malformed_seed_error_omits_the_seed() {
        let error = build_request("bad seed", "Testnet", 0, "{}").unwrap_err();
        assert!(matches!(error, IdentityError::InvalidSeed));
        assert!(!error.to_string().contains("bad seed"));
    }
}

#[uniffi::export]
pub fn generate_mnemonic_entropy() -> Result<Vec<u8>, IdentityError> {
    let mut entropy = vec![0; 32];
    getrandom::getrandom(&mut entropy).map_err(|_| IdentityError::RandomnessUnavailable)?;
    Ok(entropy)
}
