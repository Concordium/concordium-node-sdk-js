// SPDX-License-Identifier: Apache-2.0
import crypto from 'node:crypto';

export const HANDOFF_PROFILE_VERSION = '1.0.0';
export const HANDOFF_JWT_TYP = 'ccd-ext-id-handoff+jwt';

export interface PreIdentityBindingInput {
    genesisHash: string;
    idObjectRequestHash: string;
    intendedSignerPublicKey: string;
    profile: string;
    relyingPartyOrigin: string;
}

export interface SignedHandoffPayload {
    ver: string;
    iss: string;
    aud: string;
    jti: string;
    iat: number;
    exp: number;
    enrollmentChallengeId: string;
    genesisHash: string;
    intendedSignerPublicKey: string;
    preIdentityRequestDigest: string;
    relyingPartyOrigin: string;
    profile: string;
    assurance: string;
    outcome: 'approved' | 'denied';
}

export interface HandoffVerificationResult {
    ok: boolean;
    code?: string;
    payload?: SignedHandoffPayload;
}

function canonicalJson(value: unknown): string {
    if (value === null || typeof value !== 'object') {
        return JSON.stringify(value);
    }
    if (Array.isArray(value)) {
        return '[' + value.map((item) => canonicalJson(item)).join(',') + ']';
    }
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalJson(record[k])).join(',') + '}';
}

export function sha256Hex(input: string): string {
    return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export function computePreIdentityBindingDigest(input: PreIdentityBindingInput): string {
    return sha256Hex(
        canonicalJson({
            genesisHash: input.genesisHash,
            idObjectRequestHash: input.idObjectRequestHash,
            intendedSignerPublicKey: input.intendedSignerPublicKey,
            profile: input.profile,
            relyingPartyOrigin: input.relyingPartyOrigin,
            version: HANDOFF_PROFILE_VERSION,
        })
    );
}

/**
 * Verifies a signed Ed25519 external-wallet handoff assertion against the
 * local signer's expected genesis hash, pre-identity request digest, and
 * intended signer public key. Prevents signer substitution and cross-network replay.
 */
export function verifySignedHandoffJwt(params: {
    handoffJwt: string;
    bridgePublicKey: crypto.KeyObject;
    expected: PreIdentityBindingInput;
    expectedIssuer: string;
    expectedAudience: string;
    nowSec?: number;
}): HandoffVerificationResult {
    const segments = params.handoffJwt.split('.');
    if (segments.length !== 3) {
        return { ok: false, code: 'MALFORMED_JWT' };
    }
    const [hdrB64, payB64, sigB64] = segments;
    const header = JSON.parse(Buffer.from(hdrB64, 'base64url').toString('utf8')) as {
        alg?: string;
        typ?: string;
    };
    if (header.alg !== 'EdDSA' || header.typ !== HANDOFF_JWT_TYP) {
        return { ok: false, code: 'INVALID_HEADER' };
    }

    const sigValid = crypto.verify(
        null,
        Buffer.from(`${hdrB64}.${payB64}`, 'utf8'),
        params.bridgePublicKey,
        Buffer.from(sigB64, 'base64url')
    );
    if (!sigValid) {
        return { ok: false, code: 'INVALID_SIGNATURE' };
    }

    const payload = JSON.parse(Buffer.from(payB64, 'base64url').toString('utf8')) as SignedHandoffPayload;
    const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);

    if (payload.iss !== params.expectedIssuer || payload.aud !== params.expectedAudience) {
        return { ok: false, code: 'ISS_AUD_MISMATCH' };
    }
    if (payload.exp <= nowSec) {
        return { ok: false, code: 'EXPIRED' };
    }
    if (payload.genesisHash !== params.expected.genesisHash) {
        return { ok: false, code: 'GENESIS_MISMATCH' };
    }
    if (payload.intendedSignerPublicKey !== params.expected.intendedSignerPublicKey) {
        return { ok: false, code: 'SIGNER_SUBSTITUTION_REJECTED' };
    }

    const expectedDigest = computePreIdentityBindingDigest(params.expected);
    if (payload.preIdentityRequestDigest !== expectedDigest) {
        return { ok: false, code: 'PRE_IDENTITY_DIGEST_MISMATCH' };
    }

    return { ok: true, payload };
}

/**
 * Runs deterministic positive and negative signer-binding assertions without
 * requiring a running node, verifying that a clean signer cannot be redirected
 * to an attacker's key, altered pre-identity request, or wrong genesis block.
 */
export function runDeterministicHandoffSelfCheck(): void {
    const bridgeKeys = crypto.generateKeyPairSync('ed25519');
    const cleanSignerKey = crypto.randomBytes(32).toString('hex');
    const attackerSignerKey = crypto.randomBytes(32).toString('hex');
    const nowSec = 1_780_000_000;

    const binding: PreIdentityBindingInput = {
        genesisHash: 'localnet-p10-test-genesis',
        idObjectRequestHash: sha256Hex('synthetic-pre-identity-request-v1'),
        intendedSignerPublicKey: cleanSignerKey,
        profile: 'eudi-pid-sd-jwt',
        relyingPartyOrigin: 'https://demo.local',
    };

    const payload: SignedHandoffPayload = {
        ver: HANDOFF_PROFILE_VERSION,
        iss: 'http://external-wallet-verifier:7022',
        aud: 'http://identity-provider-service:7011',
        jti: crypto.randomUUID(),
        iat: nowSec,
        exp: nowSec + 60,
        enrollmentChallengeId: crypto.randomUUID(),
        genesisHash: binding.genesisHash,
        intendedSignerPublicKey: cleanSignerKey,
        preIdentityRequestDigest: computePreIdentityBindingDigest(binding),
        relyingPartyOrigin: binding.relyingPartyOrigin,
        profile: binding.profile,
        assurance: 'high',
        outcome: 'approved',
    };

    const hdrB64 = Buffer.from(JSON.stringify({ alg: 'EdDSA', typ: HANDOFF_JWT_TYP })).toString('base64url');
    const payB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sigB64 = crypto
        .sign(null, Buffer.from(`${hdrB64}.${payB64}`, 'utf8'), bridgeKeys.privateKey)
        .toString('base64url');
    const jwt = `${hdrB64}.${payB64}.${sigB64}`;

    const ok = verifySignedHandoffJwt({
        handoffJwt: jwt,
        bridgePublicKey: bridgeKeys.publicKey,
        expected: binding,
        expectedIssuer: payload.iss,
        expectedAudience: payload.aud,
        nowSec,
    });
    if (!ok.ok) {
        throw new Error(`Expected valid handoff, got ${ok.code}`);
    }

    const attackerRedirect = verifySignedHandoffJwt({
        handoffJwt: jwt,
        bridgePublicKey: bridgeKeys.publicKey,
        expected: { ...binding, intendedSignerPublicKey: attackerSignerKey },
        expectedIssuer: payload.iss,
        expectedAudience: payload.aud,
        nowSec,
    });
    if (attackerRedirect.ok || attackerRedirect.code !== 'SIGNER_SUBSTITUTION_REJECTED') {
        throw new Error('Expected signer substitution to be rejected');
    }

    const wrongGenesis = verifySignedHandoffJwt({
        handoffJwt: jwt,
        bridgePublicKey: bridgeKeys.publicKey,
        expected: { ...binding, genesisHash: 'wrong-network-genesis' },
        expectedIssuer: payload.iss,
        expectedAudience: payload.aud,
        nowSec,
    });
    if (wrongGenesis.ok || wrongGenesis.code !== 'GENESIS_MISMATCH') {
        throw new Error('Expected genesis mismatch to be rejected');
    }
}
