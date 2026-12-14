import * as wasm from '@concordium/rust-bindings/uniffi/wallet';

import { BakerKeysWithProofs, GenerateBakerKeysOutput } from '../types.js';
import * as AccountAddress from '../types/AccountAddress.js';

/**
 * Generates random baker keys for the specified account, that can be used with the configureBaker transaction
 * @param account the address of the account that the keys should be added to.
 * @returns an object containing the public baker keys, their associated proofs and their associated private keys.
 */
export function generateBakerKeys(account: AccountAddress.Type): GenerateBakerKeysOutput {
    const rawKeys = wasm.generateBakerKeys(AccountAddress.toBase58(account));
    try {
        return JSON.parse(rawKeys);
    } catch (e) {
        throw new Error(rawKeys);
    }
}

/** Generates validator public keys and ownership proofs for a test fixture. */
export function generateValidatorKeyFixture(account: AccountAddress.Type): BakerKeysWithProofs {
    return JSON.parse(wasm.generateValidatorKeyFixture(AccountAddress.toBase58(account)));
}
