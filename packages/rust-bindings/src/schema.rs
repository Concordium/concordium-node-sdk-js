use super::IdentityError;
use crate::schema_helpers::*;

fn schema_error(error: anyhow::Error) -> IdentityError {
    IdentityError::SchemaFailed(error.to_string())
}

#[uniffi::export]
pub fn get_init_contract_parameter_schema(
    schema: String,
    contract_name: String,
    version: Option<u8>,
) -> Result<String, IdentityError> {
    get_init_contract_parameter_schema_aux(schema, &contract_name, version).map_err(schema_error)
}

#[uniffi::export]
pub fn get_receive_contract_parameter_schema(
    schema: String,
    contract_name: String,
    entrypoint: String,
    version: Option<u8>,
) -> Result<String, IdentityError> {
    get_receive_contract_parameter_schema_aux(schema, &contract_name, &entrypoint, version)
        .map_err(schema_error)
}

#[uniffi::export]
pub fn serialize_init_contract_parameters(
    value: String,
    schema: String,
    contract_name: String,
    version: Option<u8>,
    verbose: Option<bool>,
) -> Result<String, IdentityError> {
    serialize_init_contract_parameters_aux(
        value,
        schema,
        &contract_name,
        version,
        verbose.unwrap_or(false),
    )
    .map_err(schema_error)
}

#[uniffi::export]
pub fn serialize_receive_contract_parameters(
    value: String,
    schema: String,
    contract_name: String,
    entrypoint: String,
    version: Option<u8>,
    verbose: Option<bool>,
) -> Result<String, IdentityError> {
    serialize_receive_contract_parameters_aux(
        value,
        schema,
        &contract_name,
        &entrypoint,
        version,
        verbose.unwrap_or(false),
    )
    .map_err(schema_error)
}

#[uniffi::export]
pub fn serialize_type_value(
    value: String,
    schema: String,
    verbose: Option<bool>,
) -> Result<String, IdentityError> {
    serialize_type_value_aux(value, schema, verbose.unwrap_or(false))
        .map_err(|e| IdentityError::SchemaFailed(format!("Unable to serialize value due to: {e}")))
}
#[uniffi::export]
pub fn deserialize_type_value(
    value: String,
    schema: String,
    verbose: Option<bool>,
) -> Result<String, IdentityError> {
    deserialize_type_value_aux(value, schema, verbose.unwrap_or(false)).map_err(schema_error)
}

#[uniffi::export]
pub fn display_type_schema_template(schema: String) -> Result<String, IdentityError> {
    display_type_schema_template_aux(schema).map_err(schema_error)
}

#[uniffi::export]
pub fn deserialize_state(
    contract_name: String,
    value: String,
    schema: String,
    verbose: Option<bool>,
) -> Result<String, IdentityError> {
    deserialize_state_aux(&contract_name, value, schema, verbose.unwrap_or(false))
        .map_err(schema_error)
}

#[uniffi::export]
pub fn deserialize_receive_return_value(
    value: String,
    schema: String,
    contract_name: String,
    entrypoint: String,
    version: Option<u8>,
    verbose: Option<bool>,
) -> Result<String, IdentityError> {
    deserialize_receive_return_value_aux(
        value,
        schema,
        &contract_name,
        &entrypoint,
        version,
        verbose.unwrap_or(false),
    )
    .map_err(schema_error)
}

#[uniffi::export]
pub fn deserialize_init_error(
    value: String,
    schema: String,
    contract_name: String,
    verbose: Option<bool>,
) -> Result<String, IdentityError> {
    deserialize_init_error_aux(value, schema, &contract_name, verbose.unwrap_or(false))
        .map_err(schema_error)
}

#[uniffi::export]
pub fn deserialize_receive_error(
    value: String,
    schema: String,
    contract_name: String,
    entrypoint: String,
    verbose: Option<bool>,
) -> Result<String, IdentityError> {
    deserialize_receive_error_aux(
        value,
        schema,
        &contract_name,
        &entrypoint,
        verbose.unwrap_or(false),
    )
    .map_err(schema_error)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn u64_schema_round_trip_preserves_all_bytes() {
        let schema = "05"; // U64
        let value = "18446744073709551615";
        let bytes = serialize_type_value(value.into(), schema.into(), None).unwrap();
        assert_eq!(bytes, "ffffffffffffffff");
        assert_eq!(
            deserialize_type_value(bytes, schema.into(), None).unwrap(),
            value
        );
        assert!(
            serialize_type_value("18446744073709551616".into(), schema.into(), Some(false))
                .is_err()
        );
    }
}
