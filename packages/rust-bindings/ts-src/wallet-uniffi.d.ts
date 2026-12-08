export function computeVerificationAuditV1AnchorHash(input: string): Uint8Array;
export function computeVerificationRequestV1AnchorHash(input: string): Uint8Array;
export function createIdProof(rawInput: string): string;
export function createIdRequestV1(input: string): string;
export function createIdentityRecoveryRequest(input: string): string;
export function createPresentationV1(input: string): string;
export function createUnsignedCredentialV1(input: string): string;
export function createVerificationAuditV1Anchor(input: string): Uint8Array;
export function createVerificationRequestV1Anchor(input: string): Uint8Array;
export function createWeb3IdProof(rawInput: string): string;
export function deserializeCredentialDeployment(serialized: string): string;
export function generateBakerKeys(sender: string): string;
export function generateIdentitySeed(): string;
export function generateMnemonicEntropy(): Uint8Array;
export function generateUnsignedCredential(input: string): string;
export function getAccountPublicKey(
    seedAsHex: string,
    rawNet: string,
    identityProviderIndex: number,
    identityIndex: number,
    credentialCounter: number
): string;
export function getAccountSigningKey(
    seedAsHex: string,
    rawNet: string,
    identityProviderIndex: number,
    identityIndex: number,
    credentialCounter: number
): string;
export function getAttributeCommitmentRandomness(
    seedAsHex: string,
    rawNet: string,
    identityProviderIndex: number,
    identityIndex: number,
    credentialCounter: number,
    attribute: number
): string;
export function getCredentialId(
    seedAsHex: string,
    rawNet: string,
    identityProviderIndex: number,
    identityIndex: number,
    credentialCounter: number,
    rawOnChainCommitmentKey: string
): string;
export function getDeploymentDetails(signatures: string[], unsignedInfo: string, expiry: bigint): string;
export function getDeploymentInfo(signatures: string[], unsignedInfo: string): string;
export function getIdCredSec(
    seedAsHex: string,
    rawNet: string,
    identityProviderIndex: number,
    identityIndex: number
): string;
export function getPrfKey(
    seedAsHex: string,
    rawNet: string,
    identityProviderIndex: number,
    identityIndex: number
): string;
export function getSignatureBlindingRandomness(
    seedAsHex: string,
    rawNet: string,
    identityProviderIndex: number,
    identityIndex: number
): string;
export function getVerifiableCredentialBackupEncryptionKey(seedAsHex: string, rawNet: string): string;
export function getVerifiableCredentialPublicKey(
    seedAsHex: string,
    rawNet: string,
    issuerIndex: bigint,
    issuerSubindex: bigint,
    verifiableCredentialIndex: number
): string;
export function getVerifiableCredentialSigningKey(
    seedAsHex: string,
    rawNet: string,
    issuerIndex: bigint,
    issuerSubindex: bigint,
    verifiableCredentialIndex: number
): string;
export function serializeCredentialDeploymentPayload(signatures: string[], unsignedInfo: string): Uint8Array;
export function verifyIdProof(input: string): boolean;
export function verifyPresentation(input: string): string;
export function verifyPresentationV1(input: string): string;
export function verifyWeb3IdCredentialSignature(rawInput: string): boolean;

declare const bindings: {
    computeVerificationAuditV1AnchorHash: typeof computeVerificationAuditV1AnchorHash;
    computeVerificationRequestV1AnchorHash: typeof computeVerificationRequestV1AnchorHash;
    createIdProof: typeof createIdProof;
    createIdRequestV1: typeof createIdRequestV1;
    createIdentityRecoveryRequest: typeof createIdentityRecoveryRequest;
    createPresentationV1: typeof createPresentationV1;
    createUnsignedCredentialV1: typeof createUnsignedCredentialV1;
    createVerificationAuditV1Anchor: typeof createVerificationAuditV1Anchor;
    createVerificationRequestV1Anchor: typeof createVerificationRequestV1Anchor;
    createWeb3IdProof: typeof createWeb3IdProof;
    deserializeCredentialDeployment: typeof deserializeCredentialDeployment;
    generateBakerKeys: typeof generateBakerKeys;
    generateIdentitySeed: typeof generateIdentitySeed;
    generateMnemonicEntropy: typeof generateMnemonicEntropy;
    generateUnsignedCredential: typeof generateUnsignedCredential;
    getAccountPublicKey: typeof getAccountPublicKey;
    getAccountSigningKey: typeof getAccountSigningKey;
    getAttributeCommitmentRandomness: typeof getAttributeCommitmentRandomness;
    getCredentialId: typeof getCredentialId;
    getDeploymentDetails: typeof getDeploymentDetails;
    getDeploymentInfo: typeof getDeploymentInfo;
    getIdCredSec: typeof getIdCredSec;
    getPrfKey: typeof getPrfKey;
    getSignatureBlindingRandomness: typeof getSignatureBlindingRandomness;
    getVerifiableCredentialBackupEncryptionKey: typeof getVerifiableCredentialBackupEncryptionKey;
    getVerifiableCredentialPublicKey: typeof getVerifiableCredentialPublicKey;
    getVerifiableCredentialSigningKey: typeof getVerifiableCredentialSigningKey;
    serializeCredentialDeploymentPayload: typeof serializeCredentialDeploymentPayload;
    verifyIdProof: typeof verifyIdProof;
    verifyPresentation: typeof verifyPresentation;
    verifyPresentationV1: typeof verifyPresentationV1;
    verifyWeb3IdCredentialSignature: typeof verifyWeb3IdCredentialSignature;
};
export default bindings;
