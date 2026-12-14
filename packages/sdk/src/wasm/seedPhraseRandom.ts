import * as wallet from '@concordium/rust-bindings/uniffi/wallet';
import { entropyToMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';

/** Generates a 24-word English BIP-39 mnemonic using UniFFI wallet entropy. */
export function generateSeedPhrase(): string {
    return entropyToMnemonic(new Uint8Array(wallet.generateMnemonicEntropy()), wordlist);
}

/** Generates a 64-byte hex seed using the platform's cryptographic randomness. */
export function generateIdentitySeed(): string {
    return wallet.generateIdentitySeed();
}
