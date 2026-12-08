type WalletSeed = { seed: string; network: 'Mainnet' | 'Testnet' };
type IdentityPath = { provider: number; index: number };
type CredentialIssuer = { index: bigint; subindex: bigint };
type SchemaBindings = Omit<typeof import('@concordium/rust-bindings/dapp'), 'default'>;
type IdentityKey = (seed: WalletSeed, identity: IdentityPath) => ArrayBuffer;
type AccountKey = (seed: WalletSeed, identity: IdentityPath, counter: number) => ArrayBuffer;
type VerifiableCredentialKey = (seed: WalletSeed, issuer: CredentialIssuer, counter: number) => ArrayBuffer;
type JsonOperation<T = string> = (input: string) => T;

/** Cancels an operation before it enters native code. */
export type NativeWorkOptions = { signal: AbortSignal };

/** Stable tags attached to errors raised by the native bindings. */
export interface NativeError extends Error {
    readonly tag:
        | 'InvalidSeed'
        | 'InvalidNetwork'
        | 'InvalidInput'
        | 'DerivationFailed'
        | 'RequestFailed'
        | 'WorkerFailed'
        | 'RandomnessUnavailable'
        | 'WorkerBusy'
        | 'OperationFailed'
        | 'SchemaFailed';
}

export declare function getBindings(): {
    generateMnemonicEntropy(): ArrayBuffer;
    generateIdentitySeed(): string;
    generateBakerKeys(account: string): string;
    generateValidatorKeyFixture(account: string): string;

    createIdentityRequest(seed: string, network: string, identityIndex: number, input: string): string;
    createIdentityRequestWithKeys(input: string): string;
    createIdentityRecoveryRequest(seed: string, network: string, identityIndex: number, input: string): string;
    createIdentityRecoveryRequestWithKeys(input: string): string;
    getAccountSigningKey: AccountKey;
    getAccountPublicKey: AccountKey;
    getCredentialId(seed: WalletSeed, identity: IdentityPath, counter: number, commitmentKey: string): ArrayBuffer;
    getPrfKey: IdentityKey;
    getIdCredSec: IdentityKey;
    getSignatureBlindingRandomness: IdentityKey;
    getAttributeCommitmentRandomness(
        seed: WalletSeed,
        identity: IdentityPath,
        counter: number,
        attribute: number
    ): ArrayBuffer;
    getVerifiableCredentialSigningKey: VerifiableCredentialKey;
    getVerifiableCredentialPublicKey: VerifiableCredentialKey;
    getVerifiableCredentialBackupEncryptionKey(seed: WalletSeed): ArrayBuffer;
    generateUnsignedCredential: JsonOperation;
    createUnsignedCredentialV1: JsonOperation;
    getDeploymentDetails(signatures: string[], unsignedInfo: string, expiry: bigint): string;
    getDeploymentInfo(signatures: string[], unsignedInfo: string): string;
    serializeCredentialDeploymentPayload(signatures: string[], unsignedInfo: string): ArrayBuffer;
    deserializeCredentialDeployment(input: string): string;
    createIdProof: JsonOperation;
    verifyIdProof: JsonOperation<boolean>;
    createWeb3IdProof: JsonOperation;
    verifyWeb3IdCredentialSignature: JsonOperation<boolean>;
    verifyPresentation: JsonOperation;
    createPresentationV1: JsonOperation;
    verifyPresentationV1: JsonOperation;
    createVerificationRequestV1Anchor: JsonOperation<ArrayBuffer>;
    computeVerificationRequestV1AnchorHash: JsonOperation<ArrayBuffer>;
    createVerificationAuditV1Anchor: JsonOperation<ArrayBuffer>;
    computeVerificationAuditV1AnchorHash: JsonOperation<ArrayBuffer>;
} & SchemaBindings;
