// Bare Kit 3.1 exposes IPC on Bare. The WDK beta.15 JSON-RPC entry uses BareKit.IPC.
if (!globalThis.BareKit && globalThis.Bare?.IPC) globalThis.BareKit = { IPC: Bare.IPC };

const { Buffer } = require('buffer');

// Public Testnet vector from packages/sdk/test/ci/HdWallet.test.ts.
const seed =
    'efa5e27326f8fa0902e647b52449bf335b7b605adc387015ec903f41d95080eb71361cbc7fb78721dcd4f3926a337340aa1406df83332c44c1cdcfe100603860';
const expectedPublicKey = 'ef6fd561ca0291a57cdfee896245db9803a86da74c9a6c1bf0252b18f8033003';

function check(condition, message) {
    if (!condition) throw new Error(message);
}

async function measure(operation) {
    const start = performance.now();
    try {
        return { ok: true, value: await operation(), ms: performance.now() - start };
    } catch (error) {
        return { ok: false, error: { name: error.name, message: error.message }, ms: performance.now() - start };
    }
}

module.exports = function createProbe() {
    return {
        async run({ transport = false, offlinePort } = {}) {
            const platform = {
                os: Bare.platform,
                arch: Bare.arch,
                versions: Bare.versions,
                bareKitVersions: globalThis.BareKit?.versions ?? null,
                webAssembly: typeof globalThis.WebAssembly,
                webAssemblyModule: typeof globalThis.WebAssembly?.Module,
                encoding: [typeof globalThis.TextEncoder, typeof globalThis.TextDecoder],
                cryptoRandomValues: typeof globalThis.crypto?.getRandomValues,
                cryptoSubtle: typeof globalThis.crypto?.subtle,
                fetch: typeof globalThis.fetch,
                readableStream: typeof globalThis.ReadableStream,
            };

            let wallet;
            let dapp;
            const walletLoad = await measure(() => {
                wallet = require('@concordium/rust-bindings/uniffi/wallet');
                return require.resolve('@concordium/rust-bindings/uniffi/wallet');
            });
            const dappLoad = await measure(() => {
                dapp = require('@concordium/rust-bindings/uniffi/dapp');
                return require.resolve('@concordium/rust-bindings/uniffi/dapp');
            });

            const result = { platform, walletLoad, dappLoad };
            if (wallet) {
                result.derivation = await measure(() => {
                    const key = wallet.getAccountPublicKey(
                        { seed, network: 'Testnet' },
                        { provider: 1, index: 341 },
                        9
                    );
                    check(
                        Buffer.from(key).toString('hex') === expectedPublicKey,
                        'Public key differs from the SDK vector'
                    );
                });
                result.randomness = await measure(() => {
                    const first = Buffer.from(wallet.generateMnemonicEntropy());
                    const second = Buffer.from(wallet.generateMnemonicEntropy());
                    check(
                        first.length === 32 && second.length === 32 && !first.equals(second),
                        'Invalid wallet entropy'
                    );
                });
            }
            if (dapp) {
                result.schema = await measure(() => {
                    const serialized = dapp.serializeTypeValue('42', '05');
                    check(serialized === '2a00000000000000', 'Incorrect U64 serialization');
                    check(dapp.deserializeTypeValue(serialized, '05') === '42', 'Incorrect U64 deserialization');
                });
                result.invalidSchema = await measure(() => {
                    try {
                        dapp.serializeTypeValue('"test"', '');
                    } catch (error) {
                        check(/Unable to serialize value/.test(error.message), 'Unexpected invalid schema error');
                        return;
                    }
                    throw new Error('Accepted an invalid schema');
                });
            }
            if (transport || offlinePort !== undefined) {
                result.sdk = await measure(checkSdk);
            }
            if (transport) {
                result.transport = await measure(() => probeTransport());
            }
            if (offlinePort !== undefined) {
                result.offlineTransport = await measure(() => checkOfflineTransport(offlinePort));
            }
            return result;
        },
    };
};

async function checkSdk() {
    const sdk = require('@concordium/web-sdk');
    const plt = require('@concordium/web-sdk/plt');
    const { ConcordiumHdWallet } = require('@concordium/web-sdk/wasm');
    const { serializeTypeValue } = require('@concordium/web-sdk/schema');
    const { ConcordiumGRPCWebClient } = require('@concordium/web-sdk/grpc');
    const ed25519 = require('@concordium/web-sdk/shims/ed25519');

    check(sdk.ConcordiumHdWallet === ConcordiumHdWallet, 'Wallet class differs between SDK entries');
    check(sdk.ConcordiumGRPCWebClient === ConcordiumGRPCWebClient, 'gRPC client class differs between SDK entries');
    const encoded = serializeTypeValue(42, Buffer.from([5]));
    check(sdk.Parameter.toHexString(encoded) === '2a00000000000000', 'Incorrect SDK schema serialization');

    const wallet = ConcordiumHdWallet.fromHex(seed, 'Testnet');
    const publicKey = wallet.getAccountPublicKey(1, 341, 9);
    check(publicKey.toString('hex') === expectedPublicKey, 'SDK public key differs from the SDK vector');
    const signingKey = wallet.getAccountSigningKey(1, 341, 9);
    const message = Buffer.from('Concordium Bare worklet probe');
    const signature = await ed25519.signAsync(message, signingKey);
    // Ed25519 signature for the SDK wallet vector and message above, generated with Node crypto.
    const expectedSignature =
        '3bc765887b353bd073501bcf366b629c5d62c2ceaa2b382f723837dfd03a730b0d16b08be4bed1a2d74a4d3f6f71a8d18ac683870a2f93c9699fa08d640d5b03';
    check(Buffer.from(signature).toString('hex') === expectedSignature, 'Signature differs from the Ed25519 vector');
    check(await ed25519.verifyAsync(signature, message, publicKey), 'SDK-derived key failed signature verification');

    const recipient = plt.CborAccountAddress.fromAccountAddress(sdk.AccountAddress.fromBuffer(Buffer.alloc(32, 0x15)));
    const payload = plt.createTokenUpdatePayload(plt.TokenId.fromString('DKK'), {
        [plt.TokenOperationType.Transfer]: { amount: plt.TokenAmount.create(123n, 4), recipient },
    });
    // Transfer transaction vector from packages/sdk/test/ci/plt/TokenOperation.test.ts.
    const expectedPlt =
        '1b03444b4b0000005281a1687472616e73666572a266616d6f756e74c48223187b69726563697069656e74d99d73a201d99d71a101190397035820' +
        '15'.repeat(32);
    const pltPayload = sdk.serializeAccountTransactionPayload({
        payload,
        type: sdk.AccountTransactionType.TokenUpdate,
    });
    check(Buffer.from(pltPayload).toString('hex') === expectedPlt, 'Incorrect PLT transfer encoding');

    const instance = {
        name: sdk.InitName.fromStringUnchecked('init_cis2-bridgeable'),
        methods: [sdk.ReceiveName.fromStringUnchecked('cis2-bridgeable.supports')],
    };
    const cis2 = await sdk.CIS2Contract.create(
        {
            getInstanceInfo: async () => instance,
            invokeContract: async () => ({ tag: 'success', returnValue: sdk.ReturnValue.fromHexString('010001') }),
        },
        sdk.ContractAddress.create(3496)
    );
    const transfer = cis2.createTransfer(
        { energy: sdk.Energy.create(1000000) },
        {
            tokenId: '',
            tokenAmount: 100n,
            from: sdk.AccountAddress.fromBase58('4UC8o4m8AgTxt5VBFMdLwMCwwJQVJwjesNzW7RPXkACynrULmd'),
            to: sdk.AccountAddress.fromBase58('3ybJ66spZ2xdWF3avgxQb2meouYa7mpvMWNPmUnczU8FoF8cGB'),
        }
    );
    // Transfer parameter vector from packages/sdk/test/client/CIS2Contract.test.ts.
    const expectedCis2 =
        '0100006400c8d4bb7106a96bfa6f069438270bf9748049c24798b13b08f88fc2f46afb435f0087e3bec61b8db2fb7389b57d2be4f7dd95d1088dfeb6ef7352c13d2b2d27bb490000';
    check(transfer.type === sdk.AccountTransactionType.Update, 'Incorrect CIS-2 transaction type');
    // Update tag, zero CCD, address (3496, 0), and length-prefixed receive name and parameter.
    const expectedCis2Payload =
        '0200000000000000000000000000000da800000000000000000018636973322d62726964676561626c652e7472616e736665720048' +
        expectedCis2;
    const cis2Payload = sdk.serializeAccountTransactionPayload(transfer);
    check(Buffer.from(cis2Payload).toString('hex') === expectedCis2Payload, 'Incorrect CIS-2 update encoding');
}

async function checkOfflineTransport(port) {
    const { AccountAddress, isRpcError, TransactionHash } = require('@concordium/web-sdk');
    const { ConcordiumGRPCWebClient } = require('@concordium/web-sdk/grpc');
    const client = new ConcordiumGRPCWebClient('http://127.0.0.1', Number(port), { timeout: 5000 });

    async function expectRpcError(promise, code) {
        try {
            await promise;
        } catch (error) {
            check(isRpcError(error) && error.code === code, `Expected ${code}, got ${error.code}: ${error.message}`);
            return;
        }
        throw new Error(`Expected RPC to fail with ${code}`);
    }

    const { nonce, allFinal } = await client.getNextAccountNonce(AccountAddress.fromBuffer(Buffer.alloc(32, 0x15)));
    check(nonce.value === 7n && allFinal === true, 'Incorrect decoded account nonce');
    await expectRpcError(client.getBlockItemStatus(TransactionHash.fromHexString('00'.repeat(32))), 'NOT_FOUND');
    const tokenIds = [];
    for await (const token of client.getTokenList()) tokenIds.push(token.toString());
    check(tokenIds.join(',') === 'DKK,EUR', 'Incorrect decoded token stream');
    await expectRpcError(client.getConsensusStatus(), 'UNAVAILABLE');
}

async function probeTransport() {
    const { ConcordiumGRPCWebClient } = require('@concordium/web-sdk/grpc');
    const { isRpcError, TransactionHash } = require('@concordium/web-sdk');
    const client = new ConcordiumGRPCWebClient('https://grpc.testnet.concordium.com', 20000, { timeout: 10000 });
    const consensus = await measure(() =>
        client.getConsensusStatus().then(({ lastFinalizedBlockHeight }) => {
            check(typeof lastFinalizedBlockHeight === 'bigint', 'Missing finalized block height');
            return lastFinalizedBlockHeight.toString();
        })
    );
    const unknownTransaction = await measure(async () => {
        try {
            await client.getBlockItemStatus(TransactionHash.fromHexString('00'.repeat(32)));
        } catch (error) {
            check(
                isRpcError(error) && error.code === 'NOT_FOUND',
                `Unexpected RPC error: ${error.code}: ${error.message}`
            );
            return error.code;
        }
        throw new Error('Received a status for the zero transaction hash');
    });
    const tokenStream = await measure(async () => {
        for await (const token of client.getTokenList()) {
            check(token !== undefined, 'Received an invalid token ID');
            return;
        }
        throw new Error('The Testnet token stream returned no items');
    });
    return { consensus, unknownTransaction, tokenStream };
}
