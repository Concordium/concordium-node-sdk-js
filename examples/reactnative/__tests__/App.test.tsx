import { afterEach, expect, it, jest } from '@jest/globals';
import React from 'react';
import { act, create } from 'react-test-renderer';

import App from '../App';

jest.mock('@concordium/web-sdk', () => ({
    ConcordiumGRPCWebClient: class {
        getBlockInfo() {
            return Promise.resolve({});
        }
        getBakerList() {
            return [];
        }
    },
    Native: {
        displayTypeSchemaTemplate: () => Promise.resolve('{"keys":[]}'),
    },
    getSignature: () => Promise.resolve('test signature'),
}));

jest.mock('@concordium/web-sdk/react-native', () => ({
    ConcordiumHdWallet: {
        fromHex: () => ({
            getAccountPublicKey: () => Promise.resolve(Buffer.from('aabb', 'hex')),
        }),
    },
}));

jest.mock('@noble/ed25519', () => ({
    utils: { randomPrivateKey: () => new Uint8Array(32) },
}));

jest.mock('react-native-safe-area-context', () => {
    const { View } = require('react-native');
    return { SafeAreaProvider: View, SafeAreaView: View };
});

afterEach(() => {
    jest.restoreAllMocks();
});

it('displays the results of the asynchronous wallet and schema calls', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    let app: ReturnType<typeof create>;
    await act(async () => {
        app = create(<App />);
    });

    const output = JSON.stringify(app!.toJSON());
    expect(output).toContain('aabb');
    expect(output).toContain(JSON.stringify('{"keys":[]}'));

    await act(async () => app.unmount());
});
