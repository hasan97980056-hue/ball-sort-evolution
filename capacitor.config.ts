import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
    appId: 'com.hasan.ballsort',
    appName: 'Ball Sort Evo',
    webDir: 'dist',
    android: {
        webContentsDebuggingEnabled: false,
        allowMixedContent: false,
    },
};

export default config;
