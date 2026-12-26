import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
    appId: 'com.hasan.ballsort',
    appName: 'Ball Sort Evolution: Color Puzzle',
    webDir: 'dist',
    android: {
        webContentsDebuggingEnabled: false,
        allowMixedContent: false,
    },
};

export default config;
