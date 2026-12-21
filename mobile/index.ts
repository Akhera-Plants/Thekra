/**
 * App entry: expo-router's entry, plus the Android home-screen widget task (react-native-android-widget registers a
 * headless JS task that draws the widgets from the saved snapshot; see src/widget/). A no-op off Android.
 *
 * Hermes on Android has no Intl.PluralRules, so i18next could only pick `_one` and `_other`: «3 نص», «5 يوم».
 * The polyfill (installed only where it is missing) must load before i18n, hence first.
 */
import '@formatjs/intl-pluralrules/polyfill.js';
import '@formatjs/intl-pluralrules/locale-data/ar.js';
import '@formatjs/intl-pluralrules/locale-data/en.js';
import 'expo-router/entry';
import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from './src/widget/task-handler';

// The headless task exists only on Android (AppRegistry.registerHeadlessTask throws on web).
if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTaskHandler);
