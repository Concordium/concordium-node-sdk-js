/** @type {import('@tetherto/wdk-worklet-bundler').WdkBundleConfig} */
module.exports = {
    // WDK requires a network entry. The probe does not register a wallet manager.
    networks: { probe: { package: 'concordium-bare-probe' } },
    modules: { concordiumProbe: { package: 'concordium-bare-probe' } },
    allowedModuleMethods: { concordiumProbe: { methods: ['run'] } },
    transport: 'jsonrpc',
    output: { bundle: './probe.bundle' },
    options: {
        convertEsmToCjs: false,
        targets: ['ios-arm64', 'ios-arm64-simulator', 'android-arm64'],
    },
};
