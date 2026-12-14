export function computeVerificationAuditV1AnchorHash(input: string): ArrayBuffer;
export function computeVerificationRequestV1AnchorHash(input: string): ArrayBuffer;
export function createIdProof(rawInput: string): string;
export function createIdentityRequest(
    seed: string,
    network: string,
    identityIndex: number,
    parametersJson: string
): string;
export function createIdentityRequestWithKeys(input: string): string;
export function createIdentityRecoveryRequest(
    seed: string,
    network: string,
    identityIndex: number,
    input: string
): string;
export function createIdentityRecoveryRequestWithKeys(input: string): string;
export function createPresentationV1(input: string): string;
export function createUnsignedCredentialV1(input: string): string;
export function createVerificationAuditV1Anchor(input: string): ArrayBuffer;
export function createVerificationRequestV1Anchor(input: string): ArrayBuffer;
export function createWeb3IdProof(rawInput: string): string;
export function deserializeCredentialDeployment(serialized: string): string;
export function generateBakerKeys(sender: string): string;
export function generateIdentitySeed(): string;
export function generateMnemonicEntropy(): ArrayBuffer;
export function generateUnsignedCredential(input: string): string;
export function generateValidatorKeyFixture(account: string): string;
export interface WalletSeed {
    seed: string;
    network: string;
}
export interface IdentityPath {
    provider: number;
    index: number;
}
export interface CredentialIssuer {
    index: bigint;
    subindex: bigint;
}
export function getAccountPublicKey(seed: WalletSeed, path: IdentityPath, counter: number): ArrayBuffer;
export function getAccountSigningKey(seed: WalletSeed, path: IdentityPath, counter: number): ArrayBuffer;
export function getAttributeCommitmentRandomness(
    seed: WalletSeed,
    path: IdentityPath,
    counter: number,
    attribute: number
): ArrayBuffer;
export function getCredentialId(
    seed: WalletSeed,
    path: IdentityPath,
    counter: number,
    commitmentKey: string
): ArrayBuffer;
export function getDeploymentDetails(signatures: string[], unsignedInfo: string, expiry: bigint): string;
export function getDeploymentInfo(signatures: string[], unsignedInfo: string): string;
export function getIdCredSec(seed: WalletSeed, path: IdentityPath): ArrayBuffer;
export function getPrfKey(seed: WalletSeed, path: IdentityPath): ArrayBuffer;
export function getSignatureBlindingRandomness(seed: WalletSeed, path: IdentityPath): ArrayBuffer;
export function getVerifiableCredentialBackupEncryptionKey(seed: WalletSeed): ArrayBuffer;
export function getVerifiableCredentialPublicKey(
    seed: WalletSeed,
    issuer: CredentialIssuer,
    index: number
): ArrayBuffer;
export function getVerifiableCredentialSigningKey(
    seed: WalletSeed,
    issuer: CredentialIssuer,
    index: number
): ArrayBuffer;
export function serializeCredentialDeploymentPayload(signatures: string[], unsignedInfo: string): ArrayBuffer;
export function verifyIdProof(input: string): boolean;
export function verifyPresentation(input: string): string;
export function verifyPresentationV1(input: string): string;
export function verifyWeb3IdCredentialSignature(rawInput: string): boolean;
