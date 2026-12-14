import { type IdentityPath, type WalletSeed } from '@concordium/rust-bindings/uniffi/wallet';
import * as wallet from '@concordium/rust-bindings/uniffi/wallet';
import { Buffer } from 'buffer/index.js';

import { getKeyDerivationNetwork } from '../networkHelpers.js';
import { AttributesKeys, CryptographicParameters, Network } from '../types.js';
import type * as ContractAddress from '../types/ContractAddress.js';
import { isHex } from '../util.js';
import { seedFromPhrase } from './seedPhrase.js';

/**
 * Class for Hierarchical Deterministic key derivation for Concordium identities and accounts.
 */
export class ConcordiumHdWallet {
    static fromSeedPhrase(seedPhrase: string, network: Network): ConcordiumHdWallet {
        return new ConcordiumHdWallet(seedFromPhrase(seedPhrase), network);
    }

    static fromHex(seedAsHex: string, network: Network): ConcordiumHdWallet {
        if (seedAsHex.length !== 128) {
            throw new Error('The seed must contain 128 hex characters');
        }
        if (!isHex(seedAsHex)) {
            throw new Error('The seed must be encoded as hex');
        }
        return new ConcordiumHdWallet(seedAsHex, network);
    }
    private readonly seed: WalletSeed;

    private constructor(seed: string, network: Network) {
        this.seed = { seed, network: getKeyDerivationNetwork(network) };
    }

    private static identityPath(provider: number, index: number): IdentityPath {
        return { provider: provider >>> 0, index: index >>> 0 };
    }

    getAccountSigningKey(identityProviderIndex: number, identityIndex: number, credentialCounter: number): Buffer {
        return Buffer.from(
            wallet.getAccountSigningKey(
                this.seed,
                ConcordiumHdWallet.identityPath(identityProviderIndex, identityIndex),
                credentialCounter >>> 0
            )
        );
    }
    getAccountPublicKey(identityProviderIndex: number, identityIndex: number, credentialCounter: number): Buffer {
        return Buffer.from(
            wallet.getAccountPublicKey(
                this.seed,
                ConcordiumHdWallet.identityPath(identityProviderIndex, identityIndex),
                credentialCounter >>> 0
            )
        );
    }

    getCredentialId(
        identityProviderIndex: number,
        identityIndex: number,
        credentialCounter: number,
        { onChainCommitmentKey }: Pick<CryptographicParameters, 'onChainCommitmentKey'>
    ): Buffer {
        return Buffer.from(
            wallet.getCredentialId(
                this.seed,
                ConcordiumHdWallet.identityPath(identityProviderIndex, identityIndex),
                credentialCounter & 255,
                onChainCommitmentKey
            )
        );
    }

    getPrfKey(identityProviderIndex: number, identityIndex: number): Buffer {
        return Buffer.from(
            wallet.getPrfKey(this.seed, ConcordiumHdWallet.identityPath(identityProviderIndex, identityIndex))
        );
    }

    getIdCredSec(identityProviderIndex: number, identityIndex: number): Buffer {
        return Buffer.from(
            wallet.getIdCredSec(this.seed, ConcordiumHdWallet.identityPath(identityProviderIndex, identityIndex))
        );
    }

    getSignatureBlindingRandomness(identityProviderIndex: number, identityIndex: number): Buffer {
        return Buffer.from(
            wallet.getSignatureBlindingRandomness(
                this.seed,
                ConcordiumHdWallet.identityPath(identityProviderIndex, identityIndex)
            )
        );
    }
    getAttributeCommitmentRandomness(
        identityProviderIndex: number,
        identityIndex: number,
        credentialCounter: number,
        attribute: AttributesKeys
    ): Buffer {
        return Buffer.from(
            wallet.getAttributeCommitmentRandomness(
                this.seed,
                ConcordiumHdWallet.identityPath(identityProviderIndex, identityIndex),
                credentialCounter >>> 0,
                attribute & 255
            )
        );
    }

    getVerifiableCredentialSigningKey(issuer: ContractAddress.Type, verifiableCredentialIndex: number): Buffer {
        return Buffer.from(
            wallet.getVerifiableCredentialSigningKey(
                this.seed,
                { index: BigInt.asUintN(64, issuer.index), subindex: BigInt.asUintN(64, issuer.subindex) },
                verifiableCredentialIndex >>> 0
            )
        );
    }

    getVerifiableCredentialPublicKey(issuer: ContractAddress.Type, verifiableCredentialIndex: number): Buffer {
        return Buffer.from(
            wallet.getVerifiableCredentialPublicKey(
                this.seed,
                { index: BigInt.asUintN(64, issuer.index), subindex: BigInt.asUintN(64, issuer.subindex) },
                verifiableCredentialIndex >>> 0
            )
        );
    }

    getVerifiableCredentialBackupEncryptionKey(): Buffer {
        return Buffer.from(wallet.getVerifiableCredentialBackupEncryptionKey(this.seed));
    }
}
