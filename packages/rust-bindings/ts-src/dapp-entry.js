import { getBindings } from '@concordium/rust-bindings/react-native.js';

import { createSchemaBindings } from './dapp-adapter.js';

const bindings = createSchemaBindings(getBindings);
export default bindings;
export const {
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
} = bindings;
