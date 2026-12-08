import * as Native from './pub/react-native.js';

/* eslint-disable import/export -- Explicit exports take precedence over the shared star export. */
export * from './index.js';
export { generateIdentitySeed, generateSeedPhrase, verifyIdProof } from './pub/react-native.js';
/* eslint-enable import/export */

export { Native };
