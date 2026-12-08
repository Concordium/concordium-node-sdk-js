import { TurboModuleRegistry } from 'react-native';

export function getBindings(): typeof import('./native') {
    if (!TurboModuleRegistry.get('ConcordiumNative')) {
        throw new Error(
            'ConcordiumNative is not linked. Use React Native 0.76 or later with Hermes and the New Architecture. ' +
                'Add "@concordium/rust-bindings": {} to dependencies in react-native.config.js, ' +
                'run pod install for iOS, and rebuild the app.'
        );
    }
    return require('./native');
}
