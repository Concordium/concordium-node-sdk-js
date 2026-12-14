// #region documentation-snippet
// Requires peer dependency `text-encoding`
import '@azure/core-asynciterator-polyfill';
import '@stardazed/streams-polyfill';
// @ts-ignore
import { polyfill as polyfillCrypto } from 'react-native-polyfill-globals/src/crypto';
// @ts-ignore
import { polyfill as polyfillEncoding } from 'react-native-polyfill-globals/src/encoding';
// @ts-ignore
import { polyfill as polyfillFetch } from 'react-native-polyfill-globals/src/fetch';

// Requires peer dependency `react-native-get-random-values`

polyfillEncoding();
polyfillCrypto();
// The gRPC-Web examples consume the fetch response as a stream.
polyfillFetch();
// #endregion documentation-snippet
