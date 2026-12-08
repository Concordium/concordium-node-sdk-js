export function deserializeInitError(
    errorBytes: string,
    schema: string,
    contractName: string,
    verboseErrorMessage?: boolean
): string;
export function deserializeReceiveError(
    errorBytes: string,
    schema: string,
    contractName: string,
    functionName: string,
    verboseErrorMessage?: boolean
): string;
export function deserializeReceiveReturnValue(
    returnValueBytes: string,
    moduleSchema: string,
    contractName: string,
    functionName: string,
    schemaVersion?: number,
    verboseErrorMessage?: boolean
): string;
export function deserializeState(
    contractName: string,
    stateBytes: string,
    schema: string,
    verboseErrorMessage?: boolean
): string;
export function deserializeTypeValue(serializedValue: string, schema: string, verboseErrorMessage?: boolean): string;
export function displayTypeSchemaTemplate(schema: string): string;
export function getInitContractParameterSchema(schema: string, contractName: string, schemaVersion?: number): string;
export function getReceiveContractParameterSchema(
    schema: string,
    contractName: string,
    functionName: string,
    schemaVersion?: number
): string;
export function serializeInitContractParameters(
    parameters: string,
    schema: string,
    contractName: string,
    schemaVersion?: number,
    verboseErrorMessage?: boolean
): string;
export function serializeReceiveContractParameters(
    parameters: string,
    schema: string,
    contractName: string,
    functionName: string,
    schemaVersion?: number,
    verboseErrorMessage?: boolean
): string;
export function serializeTypeValue(value: string, schema: string, verboseErrorMessage?: boolean): string;

declare const bindings: {
    deserializeInitError: typeof deserializeInitError;
    deserializeReceiveError: typeof deserializeReceiveError;
    deserializeReceiveReturnValue: typeof deserializeReceiveReturnValue;
    deserializeState: typeof deserializeState;
    deserializeTypeValue: typeof deserializeTypeValue;
    displayTypeSchemaTemplate: typeof displayTypeSchemaTemplate;
    getInitContractParameterSchema: typeof getInitContractParameterSchema;
    getReceiveContractParameterSchema: typeof getReceiveContractParameterSchema;
    serializeInitContractParameters: typeof serializeInitContractParameters;
    serializeReceiveContractParameters: typeof serializeReceiveContractParameters;
    serializeTypeValue: typeof serializeTypeValue;
};
export default bindings;
