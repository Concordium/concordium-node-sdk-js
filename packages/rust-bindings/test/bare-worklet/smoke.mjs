import { generateJsonRpcEntryPoint, loadConfig, packBundle, writeBundleFile } from '@tetherto/wdk-worklet-bundler';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const outputDir = join(root, '.wdk');
const bundlePath = join(root, 'probe-offline.bundle');
await mkdir(outputDir, { recursive: true });
const config = await loadConfig(join(root, 'wdk.jsc.config.js'));
const entry = await generateJsonRpcEntryPoint(config, outputDir);
const { bundle } = await packBundle({
    entry,
    packOptions: {
        base: pathToFileURL(root + '/'),
        hosts: [`${process.platform}-${process.arch}`],
        offload: { addons: true },
    },
    convertEsmToCjs: config.options.convertEsmToCjs,
});
writeBundleFile(bundlePath, bundle);

// Fixed protobuf payloads and gRPC-Web frames keep the server independent of
// the SDK encoder and exercise the worklet's real HTTP fetch implementation.
function frame(payload, flag = 0) {
    const header = Buffer.alloc(5);
    header[0] = flag;
    header.writeUInt32BE(payload.length, 1);
    return Buffer.concat([header, payload]);
}

function message(hex) {
    return frame(Buffer.from(hex, 'hex'));
}

function trailer(status) {
    return frame(Buffer.from(`grpc-status: ${status}\r\n`), 0x80);
}

const methods = new Map([
    [
        'GetNextAccountSequenceNumber',
        { request: '0a20' + '15'.repeat(32), frames: [message('0a0208071001'), trailer(0)] },
    ],
    ['GetBlockItemStatus', { request: '0a20' + '00'.repeat(32), frames: [trailer(5)] }],
    ['GetTokenList', { request: '1200', frames: [message('0a03444b4b'), message('0a03455552'), trailer(0)] }],
    ['GetConsensusInfo', { request: '', status: 503, frames: [] }],
]);
const requests = [];
const contentType = 'application/grpc-web-text';
let serverError;
const server = createServer(async (req, res) => {
    try {
        const prefix = '/concordium.v2.Queries/';
        assert(req.url.startsWith(prefix), `Unexpected gRPC-Web URL ${req.url}`);
        const method = req.url.slice(prefix.length);
        const fixture = methods.get(method);
        assert(fixture, `Unexpected RPC ${method}`);
        assert.equal(req.method, 'POST');
        assert.equal(req.headers['content-type'], contentType);
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        assert.equal(
            Buffer.concat(chunks).toString(),
            message(fixture.request).toString('base64'),
            `Unexpected request body for ${method}`
        );
        requests.push(method);
        res.writeHead(fixture.status ?? 200, { 'content-type': contentType });
        res.end(Buffer.concat(fixture.frames).toString('base64'));
    } catch (error) {
        serverError ??= error;
        res.statusCode = 500;
        res.end();
    }
});

try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const child = spawn('bare', ['cli.cjs', bundlePath, `--offline-port=${server.address().port}`], {
        stdio: 'inherit',
    });
    const [status, signal] = await once(child, 'exit');
    if (serverError) throw serverError;
    assert.equal(status, 0, `Bare smoke probe failed (${signal ?? `exit ${status}`})`);
    assert.deepEqual(requests, [...methods.keys()]);
} finally {
    server.close();
    server.closeAllConnections();
}
