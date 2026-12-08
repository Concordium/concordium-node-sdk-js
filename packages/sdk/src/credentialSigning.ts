// eslint-disable-next-line import/no-extraneous-dependencies
import { signAsync } from '@concordium/web-sdk/shims/ed25519';
import { Buffer } from 'buffer/index.js';

import { getCredentialDeploymentSignDigest } from './credentialSerialization.js';
import type { CredentialDeploymentDetails, HexString } from './types.js';

/** Signs a new-account credential deployment with the supplied Ed25519 key. */
export async function signCredentialTransaction(
    deployment: CredentialDeploymentDetails,
    signingKey: HexString
): Promise<HexString> {
    return Buffer.from(await signAsync(getCredentialDeploymentSignDigest(deployment), signingKey)).toString('hex');
}
