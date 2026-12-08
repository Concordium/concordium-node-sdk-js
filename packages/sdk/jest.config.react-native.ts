import type { Config } from 'jest';

import nodeConfig, { esModules } from './jest.config.ts';

const rnEsModules = [...esModules, 'react-native', '@react-native'];

const config: Config = {
    preset: 'react-native',
    moduleNameMapper: {
        ...nodeConfig.moduleNameMapper,
        // Jest runs on Node without a TurboModule. Use the desktop implementations for
        // shared SDK tests. Native-specific tests mock the bridge at the call boundary.
        '^@concordium/rust-bindings/uniffi/(dapp|wallet)$': '<rootDir>/../rust-bindings/lib/$1/uniffi/index.cjs',
    },
    globals: {
        __ENV__: 'react-native',
    },
    transformIgnorePatterns: [`node_modules/(?!${rnEsModules.join('|')})`],
    transform: {
        '^.+\\.jsx$': 'babel-jest',
        '^.+\\.tsx?$': 'ts-jest',
    },
};

export default config;
