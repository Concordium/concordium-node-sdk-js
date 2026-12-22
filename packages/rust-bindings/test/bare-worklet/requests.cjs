// The WDK initialization ciphertext uses a disposable 64-byte fixture of 0x03,
// an AES-256-GCM key of 32 bytes of 0x01, and an IV of 12 bytes of 0x02.
const encryptedSeed =
    'AgICAgICAgICAgICBNXKSklUwv7Qz7/LX6TBsaG20uzoso5y3oTj+Hv4d3x0fB00bmyg7EQtUeqcJF94qXbd1KRZ3iXIQLCxYDdOiR1qB22q0FKxhUj/lmWg0z8=';

module.exports = function requests(Buffer, options = {}) {
    function frame(id, method, params) {
        const body = Buffer.from(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
        const length = Buffer.alloc(4);
        length.writeUInt32BE(body.length);
        return Buffer.concat([length, body]);
    }

    return {
        initialize: frame(1, 'initializeWDK', {
            encryptionKey: Buffer.alloc(32, 1).toString('base64'),
            encryptedSeed,
            config: JSON.stringify({ networks: { probe: { blockchain: 'probe' } }, modules: { concordiumProbe: {} } }),
        }),
        run: frame(2, 'callModule', {
            module: 'concordiumProbe',
            method: 'run',
            args: JSON.stringify([options]),
        }),
    };
};
