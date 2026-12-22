const requests = require('./requests.cjs');

module.exports = function runProbe(Buffer, ipc, options) {
    const frames = requests(Buffer, options);
    return new Promise((resolve, reject) => {
        let pending = Buffer.alloc(0);
        const deadline = setTimeout(() => finish(new Error('Timed out waiting for the WDK probe')), 45000);

        function finish(error, result) {
            clearTimeout(deadline);
            ipc.off('data', accept);
            if (error) reject(error);
            else resolve(result);
        }

        function accept(chunk) {
            try {
                pending = Buffer.concat([pending, Buffer.from(chunk)]);
                while (pending.length >= 4) {
                    const frameSize = pending.readUInt32BE() + 4;
                    if (pending.length < frameSize) break;
                    const message = JSON.parse(pending.subarray(4, frameSize).toString());
                    pending = pending.subarray(frameSize);
                    if (message.error) {
                        finish(new Error(message.error.message));
                        return;
                    }
                    if (message.id === 1) {
                        ipc.write(frames.run);
                    } else if (message.id === 2) {
                        finish(null, message.result.result);
                        return;
                    }
                }
            } catch (error) {
                finish(error);
            }
        }

        ipc.on('data', accept);
        try {
            ipc.write(frames.initialize);
        } catch (error) {
            finish(error);
        }
    });
};
