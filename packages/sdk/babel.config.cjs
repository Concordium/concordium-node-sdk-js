/**
 * Used for react-native tests configured in `jest.config.react-native.ts`
 */

/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
    presets: ['module:@react-native/babel-preset'],
    plugins: [['@babel/plugin-transform-private-methods', { loose: true }]],
};
