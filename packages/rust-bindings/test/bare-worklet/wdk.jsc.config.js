const config = require('./wdk.config.js');

module.exports = {
    ...config,
    output: { bundle: './probe-jsc.bundle' },
    options: { ...config.options, convertEsmToCjs: true },
};
