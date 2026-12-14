module.exports = {
    dependencies: {
        // A source checkout may still have generated native files from older SDK builds.
        '@concordium/web-sdk': {
            platforms: { android: null, ios: null },
        },
    },
};
