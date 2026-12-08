export function createSchemaBindings(getBindings) {
    const schemaErrorPrefix = 'IdentityError.SchemaFailed: Invalid contract schema input: ';

    function schemaOperation(name, errorPrefix = '') {
        return (...args) => {
            const bindings = getBindings();
            try {
                return bindings[name](...args);
            } catch (error) {
                // Preserve the synchronous API's Error type and WASM error messages.
                if (
                    error instanceof Error &&
                    error.tag === 'SchemaFailed' &&
                    error.message.startsWith(schemaErrorPrefix)
                ) {
                    throw new Error(errorPrefix + error.message.slice(schemaErrorPrefix.length));
                }
                throw error;
            }
        };
    }

    const getInitContractParameterSchema = schemaOperation(
        'getInitContractParameterSchema',
        'unable to get parameter schema, due to: '
    );
    const getReceiveContractParameterSchema = schemaOperation(
        'getReceiveContractParameterSchema',
        'Unable to get parameter schema, due to: '
    );
    const serializeInitContractParameters = schemaOperation(
        'serializeInitContractParameters',
        'Unable to serialize parameters, due to: '
    );
    const serializeReceiveContractParameters = schemaOperation(
        'serializeReceiveContractParameters',
        'Unable to serialize parameters, due to: '
    );
    const serializeTypeValue = schemaOperation('serializeTypeValue');
    const deserializeTypeValue = schemaOperation('deserializeTypeValue', 'Unable to deserialize value due to: ');
    const displayTypeSchemaTemplate = schemaOperation(
        'displayTypeSchemaTemplate',
        'Unable to get template of schema: '
    );
    const deserializeState = schemaOperation('deserializeState');
    const deserializeReceiveReturnValue = schemaOperation('deserializeReceiveReturnValue');
    const deserializeInitError = schemaOperation('deserializeInitError');
    const deserializeReceiveError = schemaOperation('deserializeReceiveError');

    return {
        getInitContractParameterSchema,
        getReceiveContractParameterSchema,
        serializeInitContractParameters,
        serializeReceiveContractParameters,
        serializeTypeValue,
        deserializeTypeValue,
        displayTypeSchemaTemplate,
        deserializeState,
        deserializeReceiveReturnValue,
        deserializeInitError,
        deserializeReceiveError,
    };
}
