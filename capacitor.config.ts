/// <reference types="@capacitor-firebase/authentication" />
import type { CapacitorConfig } from '@capacitor/cli';

const edition =
  process.env.VITE_APP_EDITION?.trim().toLowerCase() === 'personal'
    ? 'personal'
    : 'full';

const isPersonal = edition === 'personal';

const config: CapacitorConfig = {
  appId: isPersonal ? 'com.hishabkhata.personal' : 'com.hishabkhata.app',
  appName: isPersonal ? 'HishabKhata Personal' : 'HishabKhata',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'LIGHT',
      hidden: false,
    },
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: '#F4F6FA',
      overlaysWebView: false,
    },
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ['google.com'],
    },
  },
  ios: {
    contentInset: 'automatic',
  },
  experimental: {
    ios: {
      spm: {
        swiftToolsVersion: '6.1',
        packageTraits: {
          '@capacitor-firebase/authentication': ['Google'],
        },
      },
    },
  },
};

export default config;
