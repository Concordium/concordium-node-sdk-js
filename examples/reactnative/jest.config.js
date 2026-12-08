const esModules = ['react-native', '@react-native'].join('|');

module.exports = {
    preset: 'react-native',
    setupFiles: ['./jest/setup.ts'],
    transformIgnorePatterns: [`node_modules/(?!${esModules})`],
};
