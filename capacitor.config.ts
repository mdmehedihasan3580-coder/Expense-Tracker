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
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: '#F4F6FA',
    },
  },
  ios: {
    contentInset: 'automatic',
  },
};

export default config;
