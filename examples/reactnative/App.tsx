import { ConcordiumGRPCWebClient, Native, getSignature } from '@concordium/web-sdk';
import { ConcordiumHdWallet } from '@concordium/web-sdk/react-native';
import * as ed from '@noble/ed25519';
import { Buffer } from 'buffer/';
import React, { useEffect, useState } from 'react';
// React Native's JavaScript entrypoint uses Flow syntax.
// eslint-disable-next-line import/namespace
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

// Public fixture for the example. Never use this seed for a funded account.
const WALLET_SEED =
    'c70040111e6f32891c142ce7ce35fb5e52d5c5a97e1afc5e5628f032c65c288e5fd737432910ed1870ba818025813e4bab0dff727b9b6709ae7ed1264dae3b46';
const SCHEMA = Buffer.from('FAACAAAABAAAAGtleXMQAR4gAAAADgAAAGF1eGlsaWFyeV9kYXRhEAEC', 'base64');

async function runNativeExamples() {
    const wallet = ConcordiumHdWallet.fromHex(WALLET_SEED, 'Testnet');
    const publicKey = await wallet.getAccountPublicKey(0, 0, 0);
    const schemaTemplate = await Native.displayTypeSchemaTemplate(SCHEMA);
    return { publicKey: publicKey.toString('hex'), schemaTemplate };
}

async function logTestnetExamples() {
    const fetchInit: RequestInit & { reactNative: { textStreaming: boolean } } = {
        reactNative: { textStreaming: true },
    };
    const client = new ConcordiumGRPCWebClient('https://grpc.testnet.concordium.com', 20000, { fetchInit });
    console.log('Block info', await client.getBlockInfo());
    for await (const bakerId of client.getBakerList()) {
        console.log('Baker ID', bakerId);
    }
}

async function logSignatureExample() {
    const key = ed.utils.randomPrivateKey();
    const message = Uint8Array.from(Buffer.from('This is a message to be signed.')).buffer;
    console.log('Signature', await getSignature(message, Buffer.from(key).toString('hex')));
}

function App() {
    const [result, setResult] = useState<Awaited<ReturnType<typeof runNativeExamples>>>();
    const [error, setError] = useState<string>();

    useEffect(() => {
        let active = true;
        runNativeExamples()
            .then((value) => {
                if (active) setResult(value);
            })
            .catch((reason: unknown) => {
                if (active) setError(reason instanceof Error ? reason.message : String(reason));
            });
        logTestnetExamples().catch(console.error);
        logSignatureExample().catch(console.error);
        return () => {
            active = false;
        };
    }, []);

    return (
        <SafeAreaProvider>
            <SafeAreaView style={styles.screen}>
                <ScrollView contentContainerStyle={styles.content}>
                    <Text style={styles.heading}>Concordium UniFFI</Text>
                    {error && <Text>Native call failed: {error}</Text>}
                    {!result && !error && <Text>Loading native wallet and schema…</Text>}
                    {result && (
                        <>
                            <Text style={styles.label}>Account public key</Text>
                            <Text selectable>{result.publicKey}</Text>
                            <Text style={styles.label}>Contract schema template</Text>
                            <Text selectable>{result.schemaTemplate}</Text>
                        </>
                    )}
                </ScrollView>
            </SafeAreaView>
        </SafeAreaProvider>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    content: { padding: 24 },
    heading: { fontSize: 24, fontWeight: '600', marginBottom: 16 },
    label: { fontWeight: '600', marginTop: 12 },
});

export default App;
