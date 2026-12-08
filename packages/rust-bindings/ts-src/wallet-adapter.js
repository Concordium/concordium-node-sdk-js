export function createWalletBindings(getBindings) {
    function walletOperation(operation) {
        return (...args) => {
            const bindings = getBindings();
            try {
                return operation(bindings, ...args);
            } catch (error) {
                if (error instanceof Error && error.tag) {
                    const prefix = `IdentityError.${error.tag}: `;
                    if (error.message.startsWith(prefix)) {
                        const message = error.message.slice(prefix.length);
                        throw new Error(
                            error.tag === 'RequestFailed'
                                ? message.replace(/^Could not create the identity request: /, '')
                                : message
                        );
                    }
                }
                throw error;
            }
        };
    }

    function toHex(buffer) {
        let hex = '';
        for (const byte of new Uint8Array(buffer)) {
            hex += byte.toString(16).padStart(2, '0');
        }
        return hex;
    }

    function derive(name, convertPath) {
        return walletOperation((native, seed, network, ...path) =>
            toHex(native[name]({ seed, network }, ...convertPath(...path)))
        );
    }

    // Preserve the integer conversions used by the WASM wallet bindings.
    function identityPath(provider, index) {
        return { provider: provider >>> 0, index: index >>> 0 };
    }

    function accountPath(provider, index, counter) {
        return [identityPath(provider, index), counter >>> 0];
    }

    function identityArgs(provider, index) {
        return [identityPath(provider, index)];
    }

    function credentialPath(issuerIndex, issuerSubindex, index) {
        return [{ index: BigInt.asUintN(64, issuerIndex), subindex: BigInt.asUintN(64, issuerSubindex) }, index >>> 0];
    }

    const getAccountSigningKey = derive('getAccountSigningKey', accountPath);
    const getAccountPublicKey = derive('getAccountPublicKey', accountPath);
    const getCredentialId = derive('getCredentialId', (provider, index, counter, commitmentKey) => [
        identityPath(provider, index),
        counter & 255,
        commitmentKey,
    ]);
    const getPrfKey = derive('getPrfKey', identityArgs);
    const getIdCredSec = derive('getIdCredSec', identityArgs);
    const getSignatureBlindingRandomness = derive('getSignatureBlindingRandomness', identityArgs);
    const getAttributeCommitmentRandomness = derive(
        'getAttributeCommitmentRandomness',
        (provider, index, counter, attribute) => [...accountPath(provider, index, counter), attribute & 255]
    );
    const getVerifiableCredentialSigningKey = derive('getVerifiableCredentialSigningKey', credentialPath);
    const getVerifiableCredentialPublicKey = derive('getVerifiableCredentialPublicKey', credentialPath);
    const getVerifiableCredentialBackupEncryptionKey = derive('getVerifiableCredentialBackupEncryptionKey', () => []);

    const createIdRequestV1 = walletOperation((native, input) => native.createIdentityRequestWithKeys(input));
    const createIdentityRecoveryRequest = walletOperation((native, input) =>
        native.createIdentityRecoveryRequestWithKeys(input)
    );

    function nativeOperation(name) {
        return walletOperation((native, ...args) => native[name](...args));
    }

    function nativeBytes(name) {
        return walletOperation((native, ...args) => new Uint8Array(native[name](...args)));
    }

    const generateUnsignedCredential = nativeOperation('generateUnsignedCredential');
    const createUnsignedCredentialV1 = nativeOperation('createUnsignedCredentialV1');
    const getDeploymentDetails = walletOperation((native, signatures, unsigned, expiry) =>
        native.getDeploymentDetails(signatures, unsigned, BigInt.asUintN(64, expiry))
    );
    const getDeploymentInfo = nativeOperation('getDeploymentInfo');
    const serializeCredentialDeploymentPayload = nativeBytes('serializeCredentialDeploymentPayload');
    const deserializeCredentialDeployment = nativeOperation('deserializeCredentialDeployment');

    const createIdProof = nativeOperation('createIdProof');
    const verifyIdProof = nativeOperation('verifyIdProof');
    const createWeb3IdProof = nativeOperation('createWeb3IdProof');
    const verifyWeb3IdCredentialSignature = nativeOperation('verifyWeb3IdCredentialSignature');
    const verifyPresentation = nativeOperation('verifyPresentation');
    const createPresentationV1 = nativeOperation('createPresentationV1');
    const verifyPresentationV1 = nativeOperation('verifyPresentationV1');
    const createVerificationRequestV1Anchor = nativeBytes('createVerificationRequestV1Anchor');
    const computeVerificationRequestV1AnchorHash = nativeBytes('computeVerificationRequestV1AnchorHash');
    const createVerificationAuditV1Anchor = nativeBytes('createVerificationAuditV1Anchor');
    const computeVerificationAuditV1AnchorHash = nativeBytes('computeVerificationAuditV1AnchorHash');

    const generateBakerKeys = nativeOperation('generateBakerKeys');
    const generateIdentitySeed = nativeOperation('generateIdentitySeed');
    const generateMnemonicEntropy = nativeBytes('generateMnemonicEntropy');

    return {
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
    };
}
