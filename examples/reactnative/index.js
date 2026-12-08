/**
 * @format
 */
// #region documentation-snippet
import { AppRegistry } from 'react-native';

import { name as appName } from './app.json';
import './polyfill';

AppRegistry.registerComponent(appName, () => require('./App').default);
// #endregion documentation-snippet
