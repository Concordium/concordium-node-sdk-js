// Adapt the generated worklet's IPC to an in-process connection for Bare CLI.
const runProbe = require('./client.cjs');
let receiveRequest;
let receiveResponse;
globalThis.BareKit = {
    IPC: {
        on(event, fn) {
            receiveRequest = fn;
        },
        write(data) {
            receiveResponse?.(data);
        },
    },
};

require(Bare.argv[2] ?? './probe.bundle');

const host = {
    on(event, fn) {
        receiveResponse = fn;
    },
    off() {
        receiveResponse = undefined;
    },
    write(data) {
        receiveRequest(data);
    },
};
const transport = Bare.argv.includes('--transport');
const offlinePort = Bare.argv.find((arg) => arg.startsWith('--offline-port='))?.slice('--offline-port='.length);
runProbe(Buffer, host, { transport, offlinePort }).then(
    (result) => {
        console.log(JSON.stringify(result, null, 4));
        const bindingChecks = ['walletLoad', 'dappLoad', 'derivation', 'randomness', 'schema', 'invalidSchema'];
        const bindingsPassed = bindingChecks.every((name) => result[name]?.ok === true);
        const transportChecks = ['consensus', 'unknownTransaction', 'tokenStream'];
        const transportPassed =
            !transport ||
            (result.sdk?.ok &&
                result.transport?.ok &&
                transportChecks.every((name) => result.transport.value[name]?.ok === true));
        const offlinePassed = offlinePort === undefined || (result.sdk?.ok && result.offlineTransport?.ok);
        Bare.exit(bindingsPassed && transportPassed && offlinePassed ? 0 : 1);
    },
    (error) => {
        console.error(error);
        Bare.exit(1);
    }
);
