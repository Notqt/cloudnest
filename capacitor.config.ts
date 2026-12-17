import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cloudnest.app',
  appName: 'Cloudnest',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_cloudnest',
      iconColor: '#6B1D2F',
    },
  },
};

export default config;
