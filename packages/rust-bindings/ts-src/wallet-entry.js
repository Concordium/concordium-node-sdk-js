import { getBindings } from '@concordium/rust-bindings/react-native.js';

import { createWalletBindings } from './wallet-adapter.js';

const bindings = createWalletBindings(getBindings);
export default bindings;
export const {
    getAccountSigningKey,
    getAccountPublicKey,
    getCredentialId,
    getPrfKey,
    getIdCredSec,
    getSignatureBlindingRandomness,
    getAttributeCommitmentRandomness,
    getVerifiableCredentialSigningKey,
    getVerifiableCredentialPublicKey,
    getVerifiableCredentialBackupEncryptionKey,
    createIdRequestV1,
    createIdentityRecoveryRequest,
    generateUnsignedCredential,
    createUnsignedCredentialV1,
    getDeploymentDetails,
    getDeploymentInfo,
    serializeCredentialDeploymentPayload,
    deserializeCredentialDeployment,
    createIdProof,
    verifyIdProof,
    createWeb3IdProof,
    verifyWeb3IdCredentialSignature,
    verifyPresentation,
    createPresentationV1,
    verifyPresentationV1,
    createVerificationRequestV1Anchor,
    computeVerificationRequestV1AnchorHash,
    createVerificationAuditV1Anchor,
    computeVerificationAuditV1AnchorHash,
    generateBakerKeys,
    generateIdentitySeed,
    generateMnemonicEntropy,
} = bindings;
