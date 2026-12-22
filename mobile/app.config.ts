import type { ConfigContext, ExpoConfig } from 'expo/config';
import { AndroidConfig, withAndroidStyles, type ConfigPlugin } from 'expo/config-plugins';

const TEXT_VIEW_STYLE = { name: 'Widget.Thekra.TextView', parent: 'Widget.AppCompat.TextView' };

/**
 * Android 15+ (target SDK 35+) lays a TextView out by glyph bounds, but React Native measures text by glyph advances.
 * Arabic glyphs in Plex overhang their advance, so a short label measured as one line wraps when drawn and its last
 * word falls on a clipped second line («بعد الظهر» showed as «بعد», «كل أسبوعين» as «كل»). The views go back to
 * advance widths, as React Native measured them (react-native#53286; the upstream fix is react-native#58280).
 * A native change: it reaches users with the next build, not with an OTA update.
 */
const withAdvanceWidthText: ConfigPlugin = (config) =>
  withAndroidStyles(config, (mod) => {
    const { assignStylesValue, getAppThemeGroup } = AndroidConfig.Styles;
    let xml = mod.modResults;
    for (const name of ['android:useBoundsForWidth', 'android:shiftDrawingOffsetForStartOverhang']) {
      xml = assignStylesValue(xml, { add: true, name, value: 'false', targetApi: '35', parent: TEXT_VIEW_STYLE });
    }
    mod.modResults = assignStylesValue(xml, {
      add: true,
      name: 'android:textViewStyle',
      value: `@style/${TEXT_VIEW_STYLE.name}`,
      parent: getAppThemeGroup(),
    });
    return mod;
  });

/**
 * Dynamic Expo config.
 * - `runtimeVersion` follows appVersion so OTA updates stay binary-compatible.
 * - `updates.url` is set only when `EAS_PROJECT_ID` is present, so Expo Go /
 *   local `expo start` still work without an EAS project.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const projectId = process.env.EAS_PROJECT_ID?.trim();

  return withAdvanceWidthText({
    ...config,
    name: 'Thekra',
    slug: 'thekra',
    version: '0.1.0',
    scheme: 'thekra',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'automatic',
    // Native accents (system dialog buttons, text selection) in the website's primary.
    primaryColor: '#326C59',
    // The launcher name in Arabic on Arabic devices («ذكرى»); «Thekra» elsewhere.
    locales: { ar: './locales/ar.json' },
    runtimeVersion: {
      policy: 'appVersion',
    },
    updates: projectId
      ? {
          url: `https://u.expo.dev/${projectId}`,
        }
      : {
          // Local / Expo Go: no OTA endpoint. Channel wiring lives in eas.json.
          enabled: false,
        },
    ios: {
      supportsTablet: true,
      bundleIdentifier: 'com.thekra.app',
    },
    android: {
      package: 'com.thekra.app',
      // The website's mark (frontend/src/app/icon.svg), rendered to assets/*icon*.png.
      adaptiveIcon: {
        backgroundColor: '#326C59',
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
      // expo-screen-capture (no capture of the «تخفَّف» screens, owner round 10) brings photo-access permissions in its
      // manifest for listening to screenshots; the app only blocks them, so the permissions stay removed from the build.
      blockedPermissions: ['android.permission.READ_EXTERNAL_STORAGE', 'android.permission.READ_MEDIA_IMAGES'],
    },
    web: {
      output: 'static',
      favicon: './assets/favicon.png',
    },
    plugins: [
      'expo-router',
      [
        'expo-splash-screen',
        {
          // Android's generated styles always point at `splashscreen_logo`; without an image the release build fails
          // («resource drawable/splashscreen_logo not found»).
          image: './assets/splash-icon.png',
          imageWidth: 96,
          // The website's page colour in each theme, so the first frame matches the app behind it.
          backgroundColor: '#fbfcfb',
          dark: { backgroundColor: '#101010' },
          resizeMode: 'contain',
        },
      ],
      'expo-secure-store',
      'expo-localization',
      // The optional lock on a private page. Generic on purpose: it never says what the page holds.
      // Arabic devices read the Arabic line from locales/ar.json.
      [
        'expo-local-authentication',
        { faceIDPermission: 'Thekra uses Face ID to unlock the private pages you choose to lock.' },
      ],
      '@react-native-community/datetimepicker',
      // Android home-screen widgets (redesign §4.6). The plugin writes the providers, their XML and the manifest
      // receivers during `expo prebuild`; the widgets are drawn by the JS task registered in index.ts. iOS: next step.
      [
        'react-native-android-widget',
        {
          widgets: [
            {
              name: 'StreakWidget',
              label: 'المداومة',
              description: 'المداومة وما بقي من ورد اليوم',
              minWidth: '110dp',
              minHeight: '110dp',
              targetCellWidth: 2,
              targetCellHeight: 2,
              resizeMode: 'horizontal|vertical',
              updatePeriodMillis: 1800000,
            },
            {
              name: 'WirdWidget',
              label: 'ورد اليوم',
              description: 'أعمال اليوم وما تمّ منها',
              minWidth: '250dp',
              minHeight: '110dp',
              targetCellWidth: 4,
              targetCellHeight: 2,
              resizeMode: 'horizontal|vertical',
              updatePeriodMillis: 1800000,
            },
            {
              name: 'DailyTextWidget',
              label: 'نص اليوم',
              description: 'نص واحد كل يوم من المصدر الذي تختاره',
              minWidth: '250dp',
              minHeight: '110dp',
              targetCellWidth: 4,
              targetCellHeight: 2,
              resizeMode: 'horizontal|vertical',
              updatePeriodMillis: 1800000,
            },
          ],
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
    },
    extra: {
      apiUrl:
        process.env.EXPO_PUBLIC_API_URL?.trim() || 'http://localhost:3001',
      eas: projectId ? { projectId } : undefined,
    },
  });
};
