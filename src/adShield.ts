import { Capacitor } from '@capacitor/core';
import { AdMob, BannerAdPosition, BannerAdSize } from '@capacitor-community/admob';

// CLOSED TESTING (12 Testers / 14 Days): Keep true so tester clicks never risk AdMob ban.
// FINAL PRODUCTION LAUNCH: Switch to false before building Production AAB.
export const AD_TEST_MODE = true;

export const GOOGLE_TEST_ADMOB_IDS = {
    banner: 'ca-app-pub-3940256099942544/6300978111',
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
} as const;

export const PROD_ADMOB_IDS = {
    banner: 'ca-app-pub-4326644127523914/1714609058',
    interstitial: 'ca-app-pub-4326644127523914/5542173423',
    rewarded: 'ca-app-pub-4326644127523914/2449106226',
} as const;

function getActiveAdIds() {
    return AD_TEST_MODE ? GOOGLE_TEST_ADMOB_IDS : PROD_ADMOB_IDS;
}

export type RewardAdReason = 'undo' | 'hint' | 'tube' | 'rescue_tube' | 'rescue_undo' | 'double_coins';

const INTERSTITIAL_COOLDOWN_MS = 100_000;
const MIN_LEVEL_FOR_INTERSTITIAL = 4;
const MIN_WINS_BETWEEN_INTERSTITIALS = 2;

type AdMobExtended = typeof AdMob & {
    requestConsentInfo?: (opts?: Record<string, unknown>) => Promise<{ isConsentFormAvailable?: boolean; status?: string }>;
    showConsentForm?: () => Promise<unknown>;
    showPrivacyOptionsForm?: () => Promise<unknown>;
};

let initialized = false;
let rewardBusy = false;
let lastInterstitialAt = 0;
let winsSinceLastInterstitial = 0;

async function ensureConsentFlow(): Promise<void> {
    const admob = AdMob as AdMobExtended;
    try {
        if (typeof admob.requestConsentInfo === 'function') {
            const info = await admob.requestConsentInfo({});
            if (info?.isConsentFormAvailable && info?.status === 'REQUIRED' && typeof admob.showConsentForm === 'function') {
                await admob.showConsentForm();
            }
        }
    } catch (err) {
        console.warn('UMP consent skipped/unavailable:', err);
    }
}

export async function openPrivacyConsentOptions(): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) return false;
    const admob = AdMob as AdMobExtended;
    try {
        if (typeof admob.showPrivacyOptionsForm === 'function') {
            await admob.showPrivacyOptionsForm();
            return true;
        }
        if (typeof admob.showConsentForm === 'function') {
            await admob.showConsentForm();
            return true;
        }
    } catch (err) {
        console.warn('Privacy options form unavailable:', err);
    }
    return false;
}

export async function initAdShieldBanner(): Promise<void> {
    if (initialized) return;
    initialized = true;
    if (!Capacitor.isNativePlatform()) return;
    const ids = getActiveAdIds();
    try {
        await ensureConsentFlow();
        await AdMob.initialize({
            initializeForTesting: AD_TEST_MODE,
        });
        await AdMob.showBanner({
            adId: ids.banner,
            adSize: BannerAdSize.BANNER,
            position: BannerAdPosition.BOTTOM_CENTER,
            margin: 0,
            isTesting: AD_TEST_MODE,
        });
        window.dispatchEvent(new Event('resize'));
    } catch (err) {
        console.error('AdShield init error:', err);
    }
}

export async function maybeShowWinInterstitial(completedLevel: number): Promise<boolean> {
    winsSinceLastInterstitial++;

    if (completedLevel < MIN_LEVEL_FOR_INTERSTITIAL) {
        return false;
    }
    if (winsSinceLastInterstitial < MIN_WINS_BETWEEN_INTERSTITIALS) {
        return false;
    }

    const now = Date.now();
    if (lastInterstitialAt > 0 && now - lastInterstitialAt < INTERSTITIAL_COOLDOWN_MS) {
        return false;
    }

    if (!Capacitor.isNativePlatform()) {
        lastInterstitialAt = Date.now();
        winsSinceLastInterstitial = 0;
        return false;
    }

    const ids = getActiveAdIds();
    try {
        await AdMob.prepareInterstitial({
            adId: ids.interstitial,
            isTesting: AD_TEST_MODE,
        });
        await AdMob.showInterstitial();
        lastInterstitialAt = Date.now();
        winsSinceLastInterstitial = 0;
        return true;
    } catch (err) {
        console.error('Interstitial error:', err);
        return false;
    }
}

export async function showSafeRewardedAd(
    _reason: RewardAdReason,
    onLoading: (msg: string) => void,
    onRewardGranted: () => void,
    onError: (msg: string) => void
): Promise<boolean> {
    if (rewardBusy) return false;
    rewardBusy = true;

    // In Chrome browser preview, grant quickly without lingering debug toast (Native APK runs real Google Test Ads)
    if (!Capacitor.isNativePlatform()) {
        await new Promise(resolve => window.setTimeout(resolve, 260));
        lastInterstitialAt = Date.now();
        winsSinceLastInterstitial = 0;
        onRewardGranted();
        rewardBusy = false;
        return true;
    }

    onLoading(AD_TEST_MODE ? 'Loading Test Reward Ad...' : 'Loading Free Reward Ad...');
    const ids = getActiveAdIds();
    try {
        await AdMob.prepareRewardVideoAd({
            adId: ids.rewarded,
            isTesting: AD_TEST_MODE,
        });
        await AdMob.showRewardVideoAd();
        lastInterstitialAt = Date.now();
        winsSinceLastInterstitial = 0;
        setTimeout(() => {
            onRewardGranted();
        }, 280);
        return true;
    } catch (err) {
        console.error('Rewarded Ad error:', err);
        onError('Ad not ready right now, try again in a moment');
        return false;
    } finally {
        rewardBusy = false;
    }
}
