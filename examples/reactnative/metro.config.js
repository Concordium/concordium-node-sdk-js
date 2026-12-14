const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://facebook.github.io/metro/docs/configuration
 *
 * @type {import('metro-config').MetroConfig}
 */
const config = {
    resolver: {
        unstable_enablePackageExports: true,
        resolveRequest(context, moduleName, platform) {
            // Workspace packages resolve through their real paths. Keep the
            // app and the UniFFI bridge on the same React Native runtime.
            if (/^(react|react-native)(\/|$)/.test(moduleName)) {
                context = { ...context, originModulePath: path.join(__dirname, 'index.js') };
            }
            return context.resolveRequest(context, moduleName, platform);
        },
    },
    watchFolders: [path.resolve(__dirname, '../..')],
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
