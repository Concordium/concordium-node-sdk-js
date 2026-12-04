// SPDX-License-Identifier: Apache-2.0
import { AccountAddress, AccountInfo, BlockHash } from '@concordium/web-sdk';
import { ConcordiumGRPCNodeClient, credentials } from '@concordium/web-sdk/nodejs';
import meow from 'meow';

import { parseEndpoint } from '../shared/util.js';
import {
    AuthorityFingerprintInput,
    CredentialAuthoritySnapshot,
    computeAccountAuthorityFingerprint,
    runDeterministicConformanceChecks,
} from './fingerprint.js';

export function extractAuthoritySnapshotFromAccountInfo(
    genesisHash: string,
    info: AccountInfo
): AuthorityFingerprintInput {
    const creds: CredentialAuthoritySnapshot[] = Object.entries(info.accountCredentials).map(([idx, cred]) => {
        const contents = cred.value.contents as {
            regId?: string;
            credentialPublicKeys?: {
                threshold: number;
                keys: Record<string, { verifyKey: string }>;
            };
        };
        const keyMap = contents.credentialPublicKeys?.keys ?? {};
        const keys = Object.entries(keyMap).map(([kIdx, kObj]) => ({
            keyIndex: Number(kIdx),
            verifyKey: kObj.verifyKey,
        }));
        return {
            credIndex: Number(idx),
            credId: String(contents.regId ?? idx),
            threshold: contents.credentialPublicKeys?.threshold ?? 1,
            keys,
        };
    });

    return {
        genesisHash,
        accountAddress: AccountAddress.toBase58(info.accountAddress),
        accountThreshold: info.accountThreshold,
        credentials: creds,
    };
}

const cli = meow(
    `
  Usage
    $ yarn run-example ./origin-id-recovery-conformance/conformance.ts [options]

  Options
    --fixture-only, -f  Run deterministic conformance checks without a live node. Defaults to true.
    --endpoint,     -e  Optional gRPCv2 endpoint ("host:port") to inspect a live account's credentials.
    --account,      -a  Optional base58 AccountAddress to inspect live credential layout and fingerprint.
    --secure,       -s  Use TLS for gRPC connection. Defaults to false.
`,
    {
        importMeta: import.meta,
        flags: {
            fixtureOnly: {
                type: 'boolean',
                alias: 'f',
                default: true,
            },
            endpoint: {
                type: 'string',
                alias: 'e',
                default: 'localhost:20100',
            },
            account: {
                type: 'string',
                alias: 'a',
            },
            secure: {
                type: 'boolean',
                alias: 's',
                default: false,
            },
        },
    }
);

async function main(): Promise<void> {
    const results = runDeterministicConformanceChecks();
    for (const item of results) {
        console.log(`[${item.status.toUpperCase()}] ${item.id}: ${item.title} (${item.observed})`);
    }

    if (!cli.flags.fixtureOnly && cli.flags.account) {
        const [host, port] = parseEndpoint(cli.flags.endpoint);
        const grpc = new ConcordiumGRPCNodeClient(
            host,
            Number(port),
            cli.flags.secure ? credentials.createSsl() : credentials.createInsecure()
        );
        const consensus = await grpc.getConsensusStatus();
        const genesisHash = BlockHash.toHexString(consensus.genesisBlock);
        const accountAddress = AccountAddress.fromBase58(cli.flags.account);
        const accountInfo = await grpc.getAccountInfo(accountAddress);
        const snapshot = extractAuthoritySnapshotFromAccountInfo(genesisHash, accountInfo);
        const fingerprint = computeAccountAuthorityFingerprint(snapshot);

        console.log(
            JSON.stringify(
                {
                    accountAddress: snapshot.accountAddress,
                    accountThreshold: snapshot.accountThreshold,
                    credentialCount: snapshot.credentials.length,
                    hasIndexZeroCredential: snapshot.credentials.some((c) => c.credIndex === 0),
                    authorityFingerprint: fingerprint,
                    identityProofReadiness: 'requires-local-identity-object-material',
                },
                null,
                2
            )
        );
    }
}

main().catch((err: unknown) => {
    console.error(err);
    process.exit(1);
});
