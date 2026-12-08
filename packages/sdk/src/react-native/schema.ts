import { Buffer } from 'buffer/index.js';
import JSONbig from 'json-bigint';

import type { SchemaVersion, SmartContractTypeValues } from '../types.js';
import * as ContractName from '../types/ContractName.js';
import * as EntrypointName from '../types/EntrypointName.js';
import * as Parameter from '../types/ParameterValue.js';
import { bytesToHex, indexInRange, loadBindings } from './bindings.js';

type Bytes = ArrayBuffer | Uint8Array;
const parse = JSONbig({ alwaysParseAsBig: true, useNativeBigInt: true }).parse;

function schemaVersion(version?: number): number | undefined {
    return version === undefined ? undefined : indexInRange(version, 'schemaVersion', 255);
}

export async function getInitContractParameterSchema(
    schema: Bytes,
    contract: ContractName.Type,
    version?: SchemaVersion
): Promise<Uint8Array> {
    const native = await loadBindings();
    const encoded = native.getInitContractParameterSchema(
        bytesToHex(schema),
        ContractName.toString(contract),
        schemaVersion(version)
    );
    return Uint8Array.from(Buffer.from(encoded, 'hex'));
}

export async function getUpdateContractParameterSchema(
    schema: Bytes,
    contract: ContractName.Type,
    entrypoint: EntrypointName.Type,
    version?: SchemaVersion
): Promise<Uint8Array> {
    const native = await loadBindings();
    const encoded = native.getReceiveContractParameterSchema(
        bytesToHex(schema),
        ContractName.toString(contract),
        EntrypointName.toString(entrypoint),
        schemaVersion(version)
    );
    return Uint8Array.from(Buffer.from(encoded, 'hex'));
}

export async function displayTypeSchemaTemplate(schema: Bytes): Promise<string> {
    return (await loadBindings()).displayTypeSchemaTemplate(bytesToHex(schema));
}

export async function serializeTypeValue(value: unknown, schema: Bytes, verbose = false): Promise<Parameter.Type> {
    const native = await loadBindings();
    const encoded = native.serializeTypeValue(JSONbig.stringify(value), bytesToHex(schema), verbose);
    return Parameter.fromBuffer(Buffer.from(encoded, 'hex'));
}

export async function serializeInitContractParameters(
    contract: ContractName.Type,
    value: unknown,
    schema: Bytes,
    version?: SchemaVersion,
    verbose = false
): Promise<Parameter.Type> {
    const native = await loadBindings();
    const encoded = native.serializeInitContractParameters(
        JSONbig.stringify(value),
        bytesToHex(schema),
        ContractName.toString(contract),
        schemaVersion(version),
        verbose
    );
    return Parameter.fromBuffer(Buffer.from(encoded, 'hex'));
}

export async function serializeUpdateContractParameters(
    contract: ContractName.Type,
    entrypoint: EntrypointName.Type,
    value: unknown,
    schema: Bytes,
    version?: SchemaVersion,
    verbose = false
): Promise<Parameter.Type> {
    const native = await loadBindings();
    const encoded = native.serializeReceiveContractParameters(
        JSONbig.stringify(value),
        bytesToHex(schema),
        ContractName.toString(contract),
        EntrypointName.toString(entrypoint),
        schemaVersion(version),
        verbose
    );
    return Parameter.fromBuffer(Buffer.from(encoded, 'hex'));
}

export async function deserializeTypeValue(
    value: Bytes,
    schema: Bytes,
    verbose = false
): Promise<SmartContractTypeValues> {
    const native = await loadBindings();
    return parse(native.deserializeTypeValue(bytesToHex(value), bytesToHex(schema), verbose));
}

export async function deserializeContractState(
    contract: ContractName.Type,
    schema: Bytes,
    state: Bytes,
    verbose = false
): Promise<SmartContractTypeValues> {
    const native = await loadBindings();
    return parse(
        native.deserializeState(ContractName.toString(contract), bytesToHex(state), bytesToHex(schema), verbose)
    );
}

export async function deserializeReceiveReturnValue(
    value: Bytes,
    schema: Bytes,
    contract: ContractName.Type,
    entrypoint: EntrypointName.Type,
    version?: number,
    verbose = false
): Promise<SmartContractTypeValues> {
    const native = await loadBindings();
    return parse(
        native.deserializeReceiveReturnValue(
            bytesToHex(value),
            bytesToHex(schema),
            ContractName.toString(contract),
            EntrypointName.toString(entrypoint),
            schemaVersion(version),
            verbose
        )
    );
}

export async function deserializeReceiveError(
    value: Bytes,
    schema: Bytes,
    contract: ContractName.Type,
    entrypoint: EntrypointName.Type,
    verbose = false
): Promise<SmartContractTypeValues> {
    const native = await loadBindings();
    return parse(
        native.deserializeReceiveError(
            bytesToHex(value),
            bytesToHex(schema),
            ContractName.toString(contract),
            EntrypointName.toString(entrypoint),
            verbose
        )
    );
}

export async function deserializeInitError(
    value: Bytes,
    schema: Bytes,
    contract: ContractName.Type,
    verbose = false
): Promise<SmartContractTypeValues> {
    const native = await loadBindings();
    return parse(
        native.deserializeInitError(bytesToHex(value), bytesToHex(schema), ContractName.toString(contract), verbose)
    );
}
