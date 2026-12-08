use super::IdentityError;
use concordium_rust_bindings_dapp::aux_functions::*;

// Match the WASM adapter's JSON and hex interface so the SDK can use either
// backend without changing its schema and parameter types.
macro_rules! schema_operation {
    ($name:ident ($($arg:ident: $ty:ty),*) => $call:expr) => {
        #[uniffi::export]
        pub fn $name($($arg: $ty),*) -> Result<String, IdentityError> {
            $call.map_err(|e| IdentityError::SchemaFailed(e.to_string()))
        }
    }
}

schema_operation!(
    get_init_contract_parameter_schema(
        schema: String,
        contract_name: String,
        version: Option<u8>
    ) =>
    get_init_contract_parameter_schema_aux(schema, &contract_name, version)
);
schema_operation!(
    get_receive_contract_parameter_schema(
        schema: String,
        contract_name: String,
        entrypoint: String,
        version: Option<u8>
    ) =>
    get_receive_contract_parameter_schema_aux(schema, &contract_name, &entrypoint, version)
);
schema_operation!(
    serialize_init_contract_parameters(
        value: String,
        schema: String,
        contract_name: String,
        version: Option<u8>,
        verbose: Option<bool>
    ) =>
    serialize_init_contract_parameters_aux(
        value,
        schema,
        &contract_name,
        version,
        verbose.unwrap_or(false),
    )
);
schema_operation!(
    serialize_receive_contract_parameters(
        value: String,
        schema: String,
        contract_name: String,
        entrypoint: String,
        version: Option<u8>,
        verbose: Option<bool>
    ) =>
    serialize_receive_contract_parameters_aux(
        value,
        schema,
        &contract_name,
        &entrypoint,
        version,
        verbose.unwrap_or(false),
    )
);
#[uniffi::export]
pub fn serialize_type_value(
    value: String,
    schema: String,
    verbose: Option<bool>,
) -> Result<String, IdentityError> {
    serialize_type_value_aux(value, schema, verbose.unwrap_or(false))
        .map_err(|e| IdentityError::SchemaFailed(format!("Unable to serialize value due to: {e}")))
}
schema_operation!(
    deserialize_type_value(value: String, schema: String, verbose: Option<bool>) =>
    deserialize_type_value_aux(value, schema, verbose.unwrap_or(false))
);
schema_operation!(
    display_type_schema_template(schema: String) =>
    display_type_schema_template_aux(schema)
);
schema_operation!(
    deserialize_state(
        contract_name: String,
        value: String,
        schema: String,
        verbose: Option<bool>
    ) =>
    deserialize_state_aux(&contract_name, value, schema, verbose.unwrap_or(false))
);
schema_operation!(
    deserialize_receive_return_value(
        value: String,
        schema: String,
        contract_name: String,
        entrypoint: String,
        version: Option<u8>,
        verbose: Option<bool>
    ) =>
    deserialize_receive_return_value_aux(
        value,
        schema,
        &contract_name,
        &entrypoint,
        version,
        verbose.unwrap_or(false),
    )
);
schema_operation!(
    deserialize_init_error(
        value: String,
        schema: String,
        contract_name: String,
        verbose: Option<bool>
    ) =>
    deserialize_init_error_aux(value, schema, &contract_name, verbose.unwrap_or(false))
);
schema_operation!(
    deserialize_receive_error(
        value: String,
        schema: String,
        contract_name: String,
        entrypoint: String,
        verbose: Option<bool>
    ) =>
    deserialize_receive_error_aux(
        value,
        schema,
        &contract_name,
        &entrypoint,
        verbose.unwrap_or(false),
    )
);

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
