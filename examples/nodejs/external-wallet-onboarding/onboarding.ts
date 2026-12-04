// SPDX-License-Identifier: Apache-2.0
import {
    AccountAddress,
    ArInfo,
    BlockHash,
    ConcordiumHdWallet,
    IdentityObjectV1,
    TransactionExpiry,
    createCredentialPayload,
    createIdentityRequest,
    getAccountAddress,
    serializeCredentialDeploymentPayload,
    signCredentialTransaction,
    streamToList,
} from '@concordium/web-sdk';
import { ConcordiumGRPCNodeClient, credentials } from '@concordium/web-sdk/nodejs';
import meow from 'meow';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { parseEndpoint, validateNetwork } from '../shared/util.js';
import { runDeterministicHandoffSelfCheck, sha256Hex } from './handoffClient.js';

const cli = meow(
    `
  Usage
    $ yarn run-example ./external-wallet-onboarding/onboarding.ts [options]

  Options
    --fixture-only,   -f  Run deterministic signer-binding self-checks without a live node. Defaults to false.
    --endpoint,       -e  gRPCv2 endpoint of the local Concordium node ("host:port"). Defaults to 'localhost:20100'.
    --bridge-url,     -b  URL of the Local Stack external-wallet-verifier bridge. Defaults to 'http://localhost:7022'.
    --network,        -n  Network ('Testnet' or 'Mainnet'). Defaults to 'Testnet'.
    --profile,        -p  Evidence profile ('eudi-pid-sd-jwt' or 'google-mdl-openid4vp'). Defaults to 'eudi-pid-sd-jwt'.
    --id-object-file, -o  Optional path to an issued IdentityObjectV1 JSON to exercise credential deployment + readback.
    --seed-hex,       -k  Optional 64-byte hex seed for local test wallet derivation (ephemeral test seed if omitted).
    --secure,         -s  Use TLS for gRPC connection. Defaults to false.
`,
    {
        importMeta: import.meta,
        flags: {
            fixtureOnly: {
                type: 'boolean',
                alias: 'f',
                default: false,
            },
            endpoint: {
                type: 'string',
                alias: 'e',
                default: 'localhost:20100',
            },
            bridgeUrl: {
                type: 'string',
                alias: 'b',
                default: 'http://localhost:7022',
            },
            network: {
                type: 'string',
                alias: 'n',
                default: 'Testnet',
                choices: ['Testnet', 'Mainnet'],
            },
            profile: {
                type: 'string',
                alias: 'p',
                default: 'eudi-pid-sd-jwt',
                choices: ['eudi-pid-sd-jwt', 'google-mdl-openid4vp'],
            },
            idObjectFile: {
                type: 'string',
                alias: 'o',
            },
            seedHex: {
                type: 'string',
                alias: 'k',
            },
            secure: {
                type: 'boolean',
                alias: 's',
                default: false,
            },
        },
    }
);

async function run(): Promise<void> {
    const { fixtureOnly, endpoint, bridgeUrl, network, profile, idObjectFile, seedHex, secure } = cli.flags;

    if (!validateNetwork(network)) {
        throw new Error(`Invalid network: ${network}`);
    }

    // Always run deterministic signer-binding & anti-substitution self-checks first.
    runDeterministicHandoffSelfCheck();
    console.log('[1/5] Deterministic signer-binding and anti-substitution checks passed.');

    if (fixtureOnly) {
        console.log('Fixture-only mode complete.');
        return;
    }

    const [host, port] = parseEndpoint(endpoint);
    const grpc = new ConcordiumGRPCNodeClient(
        host,
        Number(port),
        secure ? credentials.createSsl() : credentials.createInsecure()
    );

    const consensus = await grpc.getConsensusStatus();
    const genesisHash = BlockHash.toHexString(consensus.genesisBlock);
    const globalContext = await grpc.getCryptographicParameters();
    const identityProviders = await streamToList(grpc.getIdentityProviders());
    const anonymityRevokers = await streamToList(grpc.getAnonymityRevokers());

    if (identityProviders.length === 0) {
        throw new Error('No identity providers found on target node');
    }

    const ipInfo = identityProviders[0];
    const arsInfos: Record<string, ArInfo> = {};
    for (const ar of anonymityRevokers) {
        arsInfos[String(ar.arIdentity)] = ar;
    }

    const walletSeedHex = seedHex ?? crypto.randomBytes(64).toString('hex');
    const hdWallet = ConcordiumHdWallet.fromHex(walletSeedHex, network);
    const identityIndex = 0;
    const credNumber = 0;
    const intendedSignerPublicKey = hdWallet
        .getAccountPublicKey(ipInfo.ipIdentity, identityIndex, credNumber)
        .toString('hex');
    const intendedSignerPrivateKey = hdWallet
        .getAccountSigningKey(ipInfo.ipIdentity, identityIndex, credNumber)
        .toString('hex');

    // Step 2: Build standard V1 pre-identity request locally inside the user signer.
    const idObjectRequest = createIdentityRequest({
        seed: walletSeedHex,
        net: network,
        identityIndex,
        ipInfo,
        globalContext,
        arsInfos,
        arThreshold: Math.min(2, anonymityRevokers.length),
    });
    const idObjectRequestHash = sha256Hex(JSON.stringify(idObjectRequest));
    console.log(`[2/5] Built standard IdentityRequestV1 (digest=${idObjectRequestHash.slice(0, 16)}...)`);

    // Step 3: Request a single-use challenge from the Local Stack external-wallet-verifier bridge
    // and execute one verified external wallet presentation handoff.
    const challengeRes = await fetch(`${bridgeUrl.replace(/\/$/, '')}/api/v1/challenges`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            genesisHash,
            idObjectRequestHash,
            intendedSignerPublicKey,
            relyingPartyOrigin: 'https://demo.local',
            profile,
        }),
    });
    const challengeBody = (await challengeRes.json()) as {
        ok: boolean;
        challenge?: { challengeId: string; nonce: string };
        code?: string;
    };
    if (!challengeBody.ok || !challengeBody.challenge) {
        throw new Error(`Bridge challenge creation failed: ${challengeBody.code ?? challengeRes.status}`);
    }

    let verifyPayload: Record<string, unknown>;
    if (profile === 'eudi-pid-sd-jwt') {
        const mintRes = await fetch(`${bridgeUrl.replace(/\/$/, '')}/api/v1/test-fixture/mint-sd-jwt`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                nonce: challengeBody.challenge.nonce,
                audience: 'https://demo.local',
            }),
        });
        const minted = (await mintRes.json()) as { sdJwt: string };
        verifyPayload = {
            challengeId: challengeBody.challenge.challengeId,
            sdJwt: minted.sdJwt,
            expectedIntendedSignerPublicKey: intendedSignerPublicKey,
        };
    } else {
        verifyPayload = {
            challengeId: challengeBody.challenge.challengeId,
            syntheticMdlEvidence: {
                nonce: challengeBody.challenge.nonce,
                audience: 'https://demo.local',
                claims: {
                    given_name: 'Alice',
                    family_name: 'Example',
                    birth_date: '1992-04-15',
                    issuing_country: 'US',
                },
            },
            expectedIntendedSignerPublicKey: intendedSignerPublicKey,
        };
    }

    const handoffRes = await fetch(`${bridgeUrl.replace(/\/$/, '')}/api/v1/verify-and-handoff`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(verifyPayload),
    });
    const handoffBody = (await handoffRes.json()) as { ok: boolean; handoffJwt?: string; code?: string };
    if (!handoffBody.ok || !handoffBody.handoffJwt) {
        throw new Error(`External wallet handoff failed: ${handoffBody.code ?? handoffRes.status}`);
    }

    const consumeRes = await fetch(`${bridgeUrl.replace(/\/$/, '')}/api/v1/idp-handoff/consume`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            handoffJwt: handoffBody.handoffJwt,
            expectedGenesisHash: genesisHash,
            expectedIdObjectRequestHash: idObjectRequestHash,
            expectedIntendedSignerPublicKey: intendedSignerPublicKey,
            expectedRelyingPartyOrigin: 'https://demo.local',
            expectedProfile: profile,
        }),
    });
    const consumeBody = (await consumeRes.json()) as { ok: boolean; issuanceDecision?: { decisionId: string } };
    if (!consumeBody.ok || !consumeBody.issuanceDecision) {
        throw new Error(`Handoff consumption failed: HTTP ${consumeRes.status}`);
    }
    console.log(
        `[3/5] Verified and consumed external wallet handoff (decision=${consumeBody.issuanceDecision.decisionId}).`
    );

    // Step 4 & 5: If an issued IdentityObjectV1 file is provided (from the local test IDP),
    // deploy the ordinary account credential and confirm finalized readback on-chain.
    if (!idObjectFile) {
        console.log(
            '[4/5] No --id-object-file supplied; pass an issued IdentityObjectV1 JSON from local IDP to deploy the credential and verify finalized account readback.'
        );
        return;
    }

    const idObject = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), idObjectFile), 'utf8')) as IdentityObjectV1;
    const expiry = TransactionExpiry.futureMinutes(10);
    const credPayload = createCredentialPayload(
        {
            ipInfo,
            globalContext,
            arsInfos,
            idObject,
            revealedAttributes: [],
            credNumber,
            seedAsHex: walletSeedHex,
            net: network,
            identityIndex,
        },
        expiry
    );

    const signature = await signCredentialTransaction(credPayload, intendedSignerPrivateKey);
    const rawPayload = serializeCredentialDeploymentPayload([signature], credPayload);
    const txHash = await grpc.sendCredentialDeploymentTransaction(rawPayload, expiry);
    console.log(`[4/5] Submitted standard credential deployment tx=${txHash.toString()}`);

    await grpc.waitForTransactionFinalization(txHash);
    const accountAddress = getAccountAddress(credPayload.unsignedCdi.credId);
    const accountInfo = await grpc.getAccountInfo(accountAddress);
    console.log(
        `[5/5] Finalized account readback verified: address=${AccountAddress.toBase58(accountInfo.accountAddress)}, credentials=${Object.keys(accountInfo.accountCredentials).length}`
    );
}

run().catch((err: unknown) => {
    console.error(err);
    process.exit(1);
});
