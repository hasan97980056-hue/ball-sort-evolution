import {
    ACHIEVEMENTS,
    BALL_PACKS,
    FREE_LAB_COINS_DAILY_CAP,
    FREE_LAB_COINS_PER_AD,
    STAR_CHEST_REWARD_COINS,
    STAR_CHEST_TARGET,
    STREAK_REWARDS,
    STUDIO_THEMES,
    TUBE_STYLES,
    canClaimChapterChest,
    canClaimDailyStreak,
    claimAchievement,
    claimChapterChest,
    claimDailyStreak,
    claimStarChestReward,
    countClaimableDailyQuests,
    countUnclaimedAchievements,
    getActiveBallPack,
    getActiveTheme,
    getActiveTubeStyle,
    getBiomeChapterForLevel,
    getFreeLabCoinsRemaining,
    getGlobalLeagueStandings,
    getMasteryRank,
    getNextCuriosityUnlock,
    getTotalStarsEarned,
    getWheelStatus,
    getWinStreakBonusPct,
    saveEvolutionMeta,
    type CosmeticRarity,
    type EvolutionMetaState,
} from './evolutionEngine';
import { getLevelBlueprint, getTodayDateKey } from './generator';
import { audioHaptics } from './audioHaptics';
import { AD_TEST_MODE } from './adShield';
import {
    renderLabHeroStage,
    renderLabPreviewCanvas,
    renderLobbyAmbientScene,
    renderThemePreviewCanvas,
} from './v2Renderer';
import { svgIcon, type IconName } from './v2Icons';
import { openDailyQuestsModal, openGlobalLeagueModal, openInteractiveChestModal, openLuckyWheelModal } from './v2Modals';

export type HomeTabId = 'home' | 'levels' | 'daily' | 'lab';

export interface HomeHubHostHooks {
    getCoins: () => number;
    addCoins: (delta: number) => void;
    getHighestUnlockedLevel: () => number;
    getLastPlayedLevel: () => number;
    canContinueCampaign: () => boolean;
    getActiveRunInfo: () => { mode: 'campaign' | 'daily' | 'seed'; label: string; inProgress: boolean };
    getMeta: () => EvolutionMetaState;
    onResumeActiveRun: () => void;
    onPlayCampaignContinue: () => void;
    onSelectLevel: (level: number) => void;
    onStartDailyChallenge: () => void;
    onStartCustomSeed: (seedText: string) => void;
    onRequestResetCampaign: () => void;
    onOpenSettings: () => void;
    onVisualConfigChanged: () => void;
    onWatchDoubleStreakAd: (bonusCoins: number) => void;
    onWatchFreeLabCoinsAd: () => void;
    onAddHints: (delta: number) => void;
    onWatchWheelAd: (onGranted: () => void) => void;
    onToast: (msg: string) => void;
}

export interface HomeHubController {
    open: (tab?: HomeTabId) => void;
    close: () => void;
    isOpen: () => boolean;
    getCurrentTab: () => HomeTabId;
    refresh: () => void;
}

const RARITY_BORDER: Record<CosmeticRarity, string> = {
    STARTER: 'rgba(165, 180, 210, 0.24)',
    RARE: 'rgba(56, 189, 248, 0.44)',
    EPIC: 'rgba(192, 132, 252, 0.52)',
    LEGENDARY: 'rgba(251, 191, 36, 0.62)',
    MYTHIC: 'rgba(255, 115, 225, 0.72)',
};

const TWIST_STAGE_NAMES: Record<string, string> = {
    classic: 'Classic Flow',
    mystery: 'Mystery Orbs Twist',
    ice: 'Ice Lock Twist',
    portal: 'Portal Filter Twist',
    bomb: 'Bomb Defuse Twist',
    key: 'Golden Vault Twist',
};

export function createAAAHomeHub(hooks: HomeHubHostHooks): HomeHubController {
    let currentTab: HomeTabId = 'home';
    let labSubTab: 'themes' | 'chars' | 'orbs' | 'tubes' = 'chars';
    let previewThemeId: string | null = null;
    let previewBallPackId: string | null = null;
    let previewTubeStyleId: string | null = null;
    let lastClaimedStreakBonus = 0;
    let lobbyRafId: number | null = null;
    let labHeroRafId: number | null = null;

    function stopLobbyAnim(): void {
        if (lobbyRafId !== null) {
            window.cancelAnimationFrame(lobbyRafId);
            lobbyRafId = null;
        }
    }

    function stopLabHeroAnim(): void {
        if (labHeroRafId !== null) {
            window.cancelAnimationFrame(labHeroRafId);
            labHeroRafId = null;
        }
    }

    const overlay = document.createElement('div');
    overlay.id = 'bse-aaa-home-hub';
    overlay.style.cssText = `
        position: fixed; inset: 0; z-index: 9000;
        display: none; flex-direction: column;
        padding-top: max(24px, env(safe-area-inset-top, 0px));
        padding-bottom: calc(70px + env(safe-area-inset-bottom, 0px));
        color: #FFFFFF; box-sizing: border-box;
        font-family: 'Nunito', 'Fredoka', system-ui, sans-serif;
    `;

    // --- Hub Top Header ---
    const header = document.createElement('div');
    header.style.cssText = `
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 8px 14px 10px; flex-shrink: 0; z-index: 5;
        background: rgba(10, 6, 28, 0.52);
        border-bottom: 1px solid rgba(255,255,255,0.1);
    `;

    const rankChip = document.createElement('div');
    rankChip.style.cssText = `
        display: flex; align-items: center; gap: 6px;
        padding: 6px 11px; border-radius: 999px;
        background: rgba(255,255,255,0.1); border: 1.5px solid rgba(255,255,255,0.2);
        font-size: 12px; font-weight: 900; color: #EFE8FF;
    `;

    const headerRight = document.createElement('div');
    headerRight.style.cssText = 'display:flex;align-items:center;gap:8px;';

    const coinChip = document.createElement('button');
    coinChip.style.cssText = `
        height: 36px; padding: 0 11px; border-radius: 999px;
        border: 1.5px solid rgba(255,215,0,0.52);
        background: linear-gradient(135deg, rgba(102,68,230,0.92), rgba(50,28,128,0.96));
        color: #FFE680; font-size: 12px; font-weight: 900; cursor: pointer;
        display: inline-flex; align-items: center; gap: 5px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.34);
    `;
    coinChip.onclick = () => {
        audioHaptics.playClick();
        currentTab = 'lab';
        renderAll();
    };

    const settingsBtn = document.createElement('button');
    settingsBtn.innerHTML = svgIcon('settings', 18);
    settingsBtn.style.cssText = `
        width: 36px; height: 36px; border-radius: 12px;
        border: 1.5px solid rgba(255,255,255,0.22);
        background: rgba(255,255,255,0.11); color: #fff; cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
    `;
    settingsBtn.onclick = () => {
        audioHaptics.playClick();
        hooks.onOpenSettings();
    };

    headerRight.append(coinChip, settingsBtn);
    header.append(rankChip, headerRight);

    // --- Main Body ---
    const body = document.createElement('div');
    body.style.cssText = 'flex:1;position:relative;overflow-y:auto;padding:12px 14px 18px;box-sizing:border-box;';

    // --- Bottom Studio Tab Bar ---
    const tabBar = document.createElement('div');
    tabBar.style.cssText = `
        display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;
        padding: 8px 10px 8px; flex-shrink: 0; z-index: 5;
        background: rgba(10, 6, 28, 0.96);
        border-top: 1.5px solid rgba(165, 145, 255, 0.28);
        `;

    const tabDefs: Array<{ id: HomeTabId; icon: IconName; label: string }> = [
        { id: 'home', icon: 'home', label: 'Home' },
        { id: 'levels', icon: 'levels', label: 'Levels' },
        { id: 'daily', icon: 'daily', label: 'Daily' },
        { id: 'lab', icon: 'lab', label: 'Lab' },
    ];

    const tabButtons = new Map<HomeTabId, { btn: HTMLButtonElement; dot: HTMLSpanElement }>();

    for (const def of tabDefs) {
        const btn = document.createElement('button');
        btn.style.cssText = `
            position: relative; display: flex; flex-direction: column;
            align-items: center; justify-content: center; gap: 3px;
            padding: 7px 4px; border-radius: 14px; border: 1.5px solid transparent;
            background: transparent; color: #A99DD8; font-size: 11px; font-weight: 800; cursor: pointer;
        `;
        btn.innerHTML = `${svgIcon(def.icon, 19)}<span>${def.label}</span>`;

        const dot = document.createElement('span');
        dot.style.cssText = `
            position: absolute; top: 5px; right: 18px; width: 8px; height: 8px;
            border-radius: 999px; background: #FF3B5C; display: none;
        `;
        btn.appendChild(dot);

        btn.onclick = () => {
            if (currentTab === def.id) return;
            audioHaptics.playClick();
            previewThemeId = null;
            previewBallPackId = null;
            previewTubeStyleId = null;
            currentTab = def.id;
            renderAll();
        };

        tabBar.appendChild(btn);
        tabButtons.set(def.id, { btn, dot });
    }

    overlay.append(header, body, tabBar);
    document.body.appendChild(overlay);

    function openAchievementsModal(): void {
        const existing = document.getElementById('bse-achievements-modal');
        if (existing) existing.remove();

        const backdrop = document.createElement('div');
        backdrop.id = 'bse-achievements-modal';
        backdrop.style.cssText = `
            position: fixed; inset: 0; z-index: 9985;
            background: rgba(8, 5, 22, 0.94); display: flex; align-items: center; justify-content: center; padding: 16px;
        `;
        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) {
                audioHaptics.playClick();
                backdrop.remove();
            }
        });

        const card = document.createElement('div');
        card.className = 'bse-panel-3d';
        card.style.cssText = `
            width: 100%; max-width: 370px; max-height: 82vh; overflow-y: auto;
            border-radius: 24px; padding: 18px; color: #fff;
        `;

        const renderModalContent = () => {
            card.innerHTML = '';
            const meta = hooks.getMeta();
            const highest = hooks.getHighestUnlockedLevel();

            const head = document.createElement('div');
            head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:13px;';
            head.innerHTML = `
                <div>
                    <div class="bse-display" style="display:flex;align-items:center;gap:7px;font-size:18px;font-weight:700;">${svgIcon('award', 20, 'color:#FFE066;')} Mastery Badges</div>
                    <div style="font-size:11px;color:#B8ACE8;margin-top:2px;">${meta.claimedAchievements.length} / ${ACHIEVEMENTS.length} Completed</div>
                </div>
            `;
            const closeBtn = document.createElement('button');
            closeBtn.innerText = '✕';
            closeBtn.style.cssText = 'width:34px;height:34px;border-radius:12px;border:1.5px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.09);color:#fff;font-size:15px;font-weight:800;cursor:pointer;';
            closeBtn.onclick = () => {
                audioHaptics.playClick();
                backdrop.remove();
            };
            head.appendChild(closeBtn);
            card.appendChild(head);

            const list = document.createElement('div');
            list.style.cssText = 'display:flex;flex-direction:column;gap:8px;';

            for (const ach of ACHIEVEMENTS) {
                const status = ach.check(meta, highest);
                const claimed = meta.claimedAchievements.includes(ach.id);
                const row = document.createElement('div');
                row.style.cssText = `
                    display: flex; align-items: center; justify-content: space-between; gap: 10px;
                    padding: 10px 11px; border-radius: 14px;
                    background: ${status.done && !claimed ? 'rgba(255, 196, 0, 0.14)' : 'rgba(255,255,255,0.06)'};
                    border: 1.5px solid ${status.done && !claimed ? 'rgba(255,214,102,0.55)' : 'rgba(255,255,255,0.12)'};
                `;
                row.innerHTML = `
                    <div>
                        <div style="font-size:13px;font-weight:900;color:#fff;">${ach.title} <span style="font-size:10px;color:#3DF0FF;">(${status.progressText})</span></div>
                        <div style="font-size:11px;color:#BEB2EB;margin-top:1px;">${ach.desc}</div>
                    </div>
                `;
                const btn = document.createElement('button');
                if (claimed) {
                    btn.innerHTML = `${svgIcon('check', 13)} Done`;
                    btn.disabled = true;
                    btn.style.cssText = 'padding:7px 10px;border-radius:10px;border:none;background:rgba(82,255,168,0.16);color:#52FFA8;font-size:11px;font-weight:800;display:inline-flex;align-items:center;gap:4px;';
                } else if (status.done) {
                    btn.className = 'bse-btn-3d-gold';
                    btn.innerHTML = `Claim +${ach.reward}`;
                    btn.style.cssText = 'padding:7px 11px;border-radius:10px;font-size:11px;font-weight:900;cursor:pointer;white-space:nowrap;';
                    btn.onclick = () => {
                        const res = claimAchievement(meta, ach.id, highest);
                        if (res.claimed) {
                            hooks.addCoins(res.reward);
                            audioHaptics.playWin(false);
                            hooks.onToast(`Badge Claimed: +${res.reward} Coins!`);
                            renderModalContent();
                            renderAll();
                        }
                    };
                } else {
                    btn.innerHTML = `${svgIcon('coin', 12)} ${ach.reward}`;
                    btn.disabled = true;
                    btn.style.cssText = 'padding:7px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.05);color:#B8ACE8;font-size:11px;font-weight:800;display:inline-flex;align-items:center;gap:4px;';
                }
                row.appendChild(btn);
                list.appendChild(row);
            }
            card.appendChild(list);
        };

        renderModalContent();
        backdrop.appendChild(card);
        document.body.appendChild(backdrop);
    }

    function startLobbyCanvasLoop(canvas: HTMLCanvasElement, meta: EvolutionMetaState): void {
        stopLobbyAnim();
        const theme = getActiveTheme(meta);
        const pack = getActiveBallPack(meta);
        const tubeStyle = getActiveTubeStyle(meta);

        const isLowEnd = (navigator.hardwareConcurrency || 4) <= 4 || (((navigator as unknown as { deviceMemory?: number }).deviceMemory) || 4) <= 4;
        const dpr = Math.min(window.devicePixelRatio || 1, isLowEnd ? 1.1 : 1.35);
        const ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
        let cachedW = 0;
        let cachedH = 0;
        let lastMeasureAt = 0;
        let lastDrawAt = 0;

        const tick = (now: number) => {
            if (!isOpen() || currentTab !== 'home') {
                stopLobbyAnim();
                return;
            }
            if (document.hidden || now - lastDrawAt < 42) {
                lobbyRafId = window.requestAnimationFrame(tick);
                return;
            }
            lastDrawAt = now;
            if (cachedW === 0 || now - lastMeasureAt > 600) {
                lastMeasureAt = now;
                const rect = body.getBoundingClientRect();
                cachedW = Math.max(280, Math.floor(rect.width));
                cachedH = Math.max(360, Math.floor(rect.height));
                const targetW = Math.floor(cachedW * dpr);
                const targetH = Math.floor(cachedH * dpr);
                if (canvas.width !== targetW || canvas.height !== targetH) {
                    canvas.width = targetW;
                    canvas.height = targetH;
                }
            }
            if (ctx) {
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                renderLobbyAmbientScene(ctx, cachedW, cachedH, theme, pack, tubeStyle, now);
            }
            lobbyRafId = window.requestAnimationFrame(tick);
        };
        lobbyRafId = window.requestAnimationFrame(tick);
    }

    function startLabHeroLoop(canvas: HTMLCanvasElement): void {
        stopLabHeroAnim();
        let lastDrawAt = 0;
        const tick = (now: number) => {
            if (!isOpen() || currentTab !== 'lab') {
                stopLabHeroAnim();
                return;
            }
            if (document.hidden || now - lastDrawAt < 33) {
                labHeroRafId = window.requestAnimationFrame(tick);
                return;
            }
            lastDrawAt = now;
            const meta = hooks.getMeta();
            const theme = STUDIO_THEMES.find(t => t.id === (previewThemeId || meta.activeTheme)) || getActiveTheme(meta);
            const pack = BALL_PACKS.find(p => p.id === (previewBallPackId || meta.activeBallPack)) || getActiveBallPack(meta);
            const tube = TUBE_STYLES.find(s => s.id === (previewTubeStyleId || meta.activeTubeStyle)) || getActiveTubeStyle(meta);
            renderLabHeroStage(canvas, theme, pack, tube, now);
            labHeroRafId = window.requestAnimationFrame(tick);
        };
        labHeroRafId = window.requestAnimationFrame(tick);
    }

    function renderHomeTab(): void {
        stopLabHeroAnim();
        const meta = hooks.getMeta();
        const highest = hooks.getHighestUnlockedLevel();
        const lastPlayed = hooks.getLastPlayedLevel();
        const hasUnfinishedCampaign = hooks.canContinueCampaign();
        const playTargetLevel = hasUnfinishedCampaign ? lastPlayed : highest;
        const targetBp = getLevelBlueprint(playTargetLevel);
        const rank = getMasteryRank(highest);
        const totalStars = getTotalStarsEarned(meta);
        const activeRun = hooks.getActiveRunInfo();
        const today = getTodayDateKey();
        const wheelSt = getWheelStatus(meta, today);
        const claimableQuests = countClaimableDailyQuests(meta);
        const nextUnlock = getNextCuriosityUnlock(highest);
        const unclaimedAch = countUnclaimedAchievements(meta, highest);
        const chestReady = meta.starChestProgress >= STAR_CHEST_TARGET;
        const streakBonusPct = getWinStreakBonusPct(meta.winStreak);

        body.style.padding = '0';
        body.style.overflow = 'hidden';

        const bgCanvas = document.createElement('canvas');
        bgCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;';
        body.appendChild(bgCanvas);
        startLobbyCanvasLoop(bgCanvas, meta);

        const stage = document.createElement('div');
        stage.style.cssText = `
            position: relative; z-index: 2; height: 100%;
            display: flex; flex-direction: column; justify-content: space-between;
            padding: 12px 12px 14px; box-sizing: border-box;
        `;

        const topArea = document.createElement('div');
        topArea.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:8px;';

        const leftRail = document.createElement('div');
        leftRail.style.cssText = 'display:flex;flex-direction:column;gap:10px;';

        const chestRailBtn = document.createElement('button');
        chestRailBtn.className = 'bse-rail-btn';
        if (chestReady) {
            chestRailBtn.style.borderColor = '#FFD166';
            chestRailBtn.style.boxShadow = '0 0 18px rgba(255, 209, 102, 0.55)';
        }
        chestRailBtn.innerHTML = `
            ${chestReady ? '<span style="position:absolute;top:-3px;right:-3px;width:11px;height:11px;border-radius:999px;background:#FF3B5C;border:2px solid #140938;"></span>' : ''}
            ${svgIcon('chest', 22)}
            <span style="font-size:9.5px;font-weight:900;color:${chestReady ? '#FFE066' : '#D5CCF5'};">${chestReady ? 'OPEN!' : `${meta.starChestProgress}/${STAR_CHEST_TARGET}`}</span>
        `;
        chestRailBtn.onclick = () => {
            if (chestReady) {
                audioHaptics.playClick();
                openInteractiveChestModal({
                    title: 'EVOLUTION STAR CHEST',
                    subtitle: '5-Level Mastery Reward Ready!',
                    rewardCoins: STAR_CHEST_REWARD_COINS,
                    bonusMagnets: 1,
                    onClaimed: () => {
                        const res = claimStarChestReward(meta);
                        if (res.claimed) {
                            hooks.addCoins(res.rewardCoins);
                            renderAll();
                        }
                    },
                    onDoubleCoinsAd: (extra) => hooks.onWatchDoubleStreakAd(extra),
                });
            } else {
                audioHaptics.playClick();
                hooks.onToast(`Star Chest: Clear ${STAR_CHEST_TARGET - meta.starChestProgress} more level(s) for +${STAR_CHEST_REWARD_COINS} Coins + 1 Magnet!`);
            }
        };

        const wheelRailBtn = document.createElement('button');
        wheelRailBtn.className = 'bse-rail-btn';
        if (wheelSt.freeAvailable) {
            wheelRailBtn.style.borderColor = '#FFE066';
            wheelRailBtn.style.boxShadow = '0 0 16px rgba(255, 224, 102, 0.45)';
        }
        wheelRailBtn.innerHTML = `
            ${wheelSt.freeAvailable ? '<span style="position:absolute;top:-3px;right:-3px;width:11px;height:11px;border-radius:999px;background:#FF3B5C;border:2px solid #140938;"></span>' : ''}
            ${svgIcon('wheel', 22)}
            <span style="font-size:9.5px;font-weight:900;color:${wheelSt.freeAvailable ? '#FFE066' : '#D5CCF5'};">${wheelSt.freeAvailable ? 'SPIN!' : 'Wheel'}</span>
        `;
        wheelRailBtn.onclick = () => {
            audioHaptics.playClick();
            openLuckyWheelModal({
                getMeta: hooks.getMeta,
                onAddCoins: hooks.addCoins,
                onAddHints: hooks.onAddHints,
                onWatchAdSpin: hooks.onWatchWheelAd,
                onUpdated: () => renderAll(),
                onToast: hooks.onToast,
            });
        };

        const questRailBtn = document.createElement('button');
        questRailBtn.className = 'bse-rail-btn';
        if (claimableQuests > 0) {
            questRailBtn.style.borderColor = '#52FFA8';
            questRailBtn.style.boxShadow = '0 0 16px rgba(82, 255, 168, 0.48)';
        }
        questRailBtn.innerHTML = `
            ${claimableQuests > 0 ? `<span style="position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;padding:0 4px;border-radius:999px;background:#FF3B5C;color:#fff;font-size:10px;font-weight:900;display:flex;align-items:center;justify-content:center;border:2px solid #140938;">${claimableQuests}</span>` : ''}
            ${svgIcon('quest', 21, 'color:#52FFA8;')}
            <span style="font-size:9.5px;font-weight:900;color:#A6FFD0;">Quests</span>
        `;
        questRailBtn.onclick = () => {
            audioHaptics.playClick();
            openDailyQuestsModal({
                getMeta: hooks.getMeta,
                onAddCoins: hooks.addCoins,
                onUpdated: () => renderAll(),
                onToast: hooks.onToast,
            });
        };

        leftRail.append(chestRailBtn, wheelRailBtn, questRailBtn);

        const brandCenter = document.createElement('div');
        brandCenter.style.cssText = 'display:flex;flex-direction:column;align-items:center;flex:1;padding-top:0;';
        brandCenter.innerHTML = `
            <div style="display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border-radius:20px;background:linear-gradient(170deg,rgba(54,34,126,0.94),rgba(18,10,52,0.96));border:2px solid rgba(190,166,255,0.48);box-shadow:0 6px 0 rgba(7,4,24,0.78),0 14px 28px rgba(0,0,0,0.52),inset 0 2px 0 rgba(255,255,255,0.36);">
                <span style="filter:drop-shadow(0 0 8px rgba(61,240,255,0.58));">${svgIcon('logo', 32)}</span>
                <div style="text-align:left;">
                    <div class="bse-display" style="font-size:17px;font-weight:700;line-height:1.05;letter-spacing:0.3px;background:linear-gradient(180deg,#FFFFFF 0%,#8AF7FF 52%,#FFE270 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;">BALL SORT</div>
                    <div class="bse-display" style="font-size:11px;font-weight:700;letter-spacing:1.8px;color:#DEC0FF;margin-top:1px;">EVOLUTION</div>
                </div>
            </div>
            ${AD_TEST_MODE ? `<div style="display:inline-flex;align-items:center;gap:4px;margin-top:6px;font-size:9px;font-weight:800;color:#52FFA8;background:rgba(10, 22, 34, 0.84);border:1px solid rgba(82,255,168,0.42);border-radius:999px;padding:2px 8px;">${svgIcon('shield', 10)} Closed Test Ads</div>` : ''}
        `;

        const rightRail = document.createElement('div');
        rightRail.style.cssText = 'display:flex;flex-direction:column;gap:10px;';

        const leagueInfo = getGlobalLeagueStandings(meta, highest);
        const leagueRailBtn = document.createElement('button');
        leagueRailBtn.className = 'bse-rail-btn';
        leagueRailBtn.style.borderColor = 'rgba(255, 214, 102, 0.5)';
        leagueRailBtn.innerHTML = `
            ${svgIcon('trophy', 20)}
            <span style="font-size:9.5px;font-weight:900;color:#FFE066;">#${leagueInfo.playerRank}</span>
        `;
        leagueRailBtn.onclick = () => {
            audioHaptics.playClick();
            openGlobalLeagueModal(meta, highest);
        };

        const achRailBtn = document.createElement('button');
        achRailBtn.className = 'bse-rail-btn';
        if (unclaimedAch > 0) {
            achRailBtn.style.borderColor = '#52FFA8';
            achRailBtn.style.boxShadow = '0 0 16px rgba(82, 255, 168, 0.45)';
        }
        achRailBtn.innerHTML = `
            ${unclaimedAch > 0 ? `<span style="position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;padding:0 4px;border-radius:999px;background:#FF3B5C;color:#fff;font-size:10px;font-weight:900;display:flex;align-items:center;justify-content:center;border:2px solid #140938;">${unclaimedAch}</span>` : ''}
            ${svgIcon('award', 21, 'color:#FFE066;')}
            <span style="font-size:9.5px;font-weight:900;color:#EFE8FF;">Badges</span>
        `;
        achRailBtn.onclick = () => {
            audioHaptics.playClick();
            openAchievementsModal();
        };

        const streakRailBtn = document.createElement('button');
        streakRailBtn.className = 'bse-rail-btn';
        if (meta.winStreak >= 2) {
            streakRailBtn.style.borderColor = '#FF9E44';
            streakRailBtn.style.boxShadow = '0 0 16px rgba(255, 140, 36, 0.45)';
        }
        streakRailBtn.innerHTML = `
            ${svgIcon('flame', 21)}
            <span style="font-size:9.5px;font-weight:900;color:${meta.winStreak >= 2 ? '#FFE066' : '#D5CCF5'};">${meta.winStreak >= 2 ? `+${streakBonusPct}%` : `x${meta.winStreak}`}</span>
        `;
        streakRailBtn.onclick = () => {
            audioHaptics.playClick();
            hooks.onToast(
                meta.winStreak >= 2
                    ? `Win Streak ${meta.winStreak}: +${streakBonusPct}% Bonus Coins per win!`
                    : 'Win 2 levels in a row to activate Streak Bonus Coins!'
            );
        };

        rightRail.append(leagueRailBtn, achRailBtn, streakRailBtn);
        topArea.append(leftRail, brandCenter, rightRail);

        const bottomStage = document.createElement('div');
        bottomStage.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:9px;width:100%;max-width:356px;margin:0 auto;';

        const miniStats = document.createElement('div');
        miniStats.style.cssText = `
            width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px;
            padding: 8px 12px; border-radius: 15px;
            background: rgba(14, 9, 40, 0.78); border: 1.5px solid rgba(175, 155, 255, 0.32);
            font-size: 11px; font-weight: 900;
        `;
        miniStats.innerHTML = `
            <span style="display:inline-flex;align-items:center;gap:4px;color:#FFE066;">${svgIcon('star', 13)} ${totalStars} Stars</span>
            <span style="display:inline-flex;align-items:center;gap:4px;color:#C8BCFF;">${svgIcon('crown', 13)} ${rank.title} (${rank.progressPct}%)</span>
            <span style="display:inline-flex;align-items:center;gap:4px;color:#3DF0FF;">${svgIcon('bolt', 13)} x${meta.bestComboEver}</span>
        `;
        bottomStage.appendChild(miniStats);

        if (nextUnlock) {
            const curiosity = document.createElement('div');
            curiosity.style.cssText = `
                width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px;
                padding: 7px 12px; border-radius: 999px;
                background: linear-gradient(90deg, rgba(140, 75, 255, 0.36), rgba(0, 210, 230, 0.22));
                border: 1.5px solid rgba(175, 140, 255, 0.45);
                font-size: 11px; font-weight: 800;
            `;
            curiosity.innerHTML = `
                <span style="display:inline-flex;align-items:center;gap:5px;color:#F3EEFF;">${svgIcon('bolt', 13, 'color:#FFE066;')} Unlock <strong style="color:#6BF6FF;">${nextUnlock.label}</strong></span>
                <span style="color:#FFE066;white-space:nowrap;">in ${nextUnlock.levelsAway} Lv</span>
            `;
            bottomStage.appendChild(curiosity);
        }

        if (activeRun.inProgress && activeRun.mode !== 'campaign') {
            const resumeSpecialBtn = document.createElement('button');
            resumeSpecialBtn.className = 'bse-btn-3d-cyan';
            resumeSpecialBtn.innerHTML = `${svgIcon('daily', 16)} Resume ${activeRun.label}`;
            resumeSpecialBtn.style.cssText = `
                width: 100%; padding: 11px; border-radius: 15px;
                display: flex; align-items: center; justify-content: center; gap: 7px;
                font-size: 14px; font-weight: 900; cursor: pointer;
            `;
            resumeSpecialBtn.onclick = () => {
                audioHaptics.playClick();
                close();
                hooks.onResumeActiveRun();
            };
            bottomStage.appendChild(resumeSpecialBtn);
        }

        const playBtn = document.createElement('button');
        playBtn.className = 'bse-btn-3d-green bse-sheen bse-float-crest';
        const targetChapter = getBiomeChapterForLevel(playTargetLevel);
        const stageType = targetBp.isBoss
            ? `CH ${targetChapter.chapter} BOSS • 2x COINS`
            : `${targetChapter.name} • ${TWIST_STAGE_NAMES[targetBp.twist] || 'Classic'}`;
        const mainActionLabel = hasUnfinishedCampaign
            ? `▶ CONTINUE LEVEL ${playTargetLevel}`
            : `▶ PLAY LEVEL ${playTargetLevel}`;
        playBtn.innerHTML = `
            <div style="font-size:18px;font-weight:700;letter-spacing:0.4px;line-height:1.15;">${mainActionLabel}</div>
            <div style="font-size:10.5px;font-weight:900;opacity:0.84;margin-top:2px;letter-spacing:0.35px;">${stageType.toUpperCase()} • ${targetBp.numColors} COLORS</div>
        `;
        playBtn.style.cssText = `
            width: 100%; padding: 14px 16px 13px; border-radius: 20px;
            display: flex; flex-direction: column; align-items: center; justify-content: center;
            cursor: pointer;
        `;
        playBtn.onclick = () => {
            audioHaptics.playClick();
            close();
            hooks.onPlayCampaignContinue();
        };
        bottomStage.appendChild(playBtn);

        stage.append(topArea, bottomStage);
        body.appendChild(stage);
    }

    function renderLevelsTab(): void {
        stopLobbyAnim();
        stopLabHeroAnim();
        body.style.padding = '12px 14px 18px';
        body.style.overflow = 'hidden auto';

        const meta = hooks.getMeta();
        const highest = hooks.getHighestUnlockedLevel();
        const numChapters = Math.max(4, Math.ceil((highest + 8) / 10));

        const intro = document.createElement('div');
        intro.className = 'bse-panel-3d';
        intro.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:11px 13px;border-radius:16px;margin-bottom:12px;';
        intro.innerHTML = `
            <div>
                <div class="bse-display" style="display:flex;align-items:center;gap:7px;font-size:16px;font-weight:700;">${svgIcon('levels', 18, 'color:#3DF0FF;')} Evolution Chapters</div>
                <div style="font-size:11px;color:#B8ACE8;margin-top:2px;">Master every 10-stage Biome to unlock Chapter Treasure Chests</div>
            </div>
            <div style="display:inline-flex;align-items:center;gap:4px;font-size:13px;font-weight:900;color:#FFE066;">${svgIcon('star', 15)} ${getTotalStarsEarned(meta)}</div>
        `;
        body.appendChild(intro);

        const twistIconMap: Record<string, IconName> = {
            mystery: 'mystery',
            ice: 'ice',
            portal: 'portal',
            bomb: 'bomb',
            key: 'key',
        };

        for (let chIdx = 1; chIdx <= numChapters; chIdx++) {
            const chapter = getBiomeChapterForLevel(chIdx * 10);
            const chClaimable = canClaimChapterChest(meta, chapter.chapter, highest);
            const chClaimed = meta.claimedChapters.includes(chapter.chapter);
            let chStars = 0;
            for (let l = chapter.startLevel; l <= chapter.endLevel; l++) {
                chStars += meta.levelStars[l] || 0;
            }

            const chCard = document.createElement('div');
            chCard.className = 'bse-panel-3d';
            chCard.style.cssText = `border-radius:18px;padding:12px;margin-bottom:12px;border-color:${chapter.accent}55 !important;`;

            const chHead = document.createElement('div');
            chHead.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;';
            chHead.innerHTML = `
                <div>
                    <div style="font-size:10px;font-weight:900;letter-spacing:0.6px;color:${chapter.accent};">CHAPTER ${chapter.chapter} • LV ${chapter.startLevel}–${chapter.endLevel}</div>
                    <div class="bse-display" style="font-size:14.5px;font-weight:700;color:#fff;">${chapter.name}</div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                    <span style="display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:900;color:#FFE066;">${svgIcon('star', 12)} ${chStars}/30</span>
                </div>
            `;

            const chestPill = document.createElement('button');
            if (chClaimable) {
                chestPill.className = 'bse-btn-3d-gold bse-sheen';
                chestPill.innerHTML = `${svgIcon('chest', 13)} Claim`;
                chestPill.style.cssText = 'padding:5px 9px;border-radius:10px;font-size:10.5px;font-weight:900;display:inline-flex;align-items:center;gap:4px;cursor:pointer;';
                chestPill.onclick = () => {
                    audioHaptics.playClick();
                    openInteractiveChestModal({
                        title: `CHAPTER ${chapter.chapter} CHEST`,
                        subtitle: `${chapter.name} Cleared!`,
                        rewardCoins: chapter.rewardCoins,
                        bonusMagnets: 1,
                        onClaimed: () => {
                            const res = claimChapterChest(meta, chapter.chapter, highest);
                            if (res.claimed) {
                                hooks.addCoins(res.rewardCoins);
                                renderAll();
                            }
                        },
                        onDoubleCoinsAd: (extra) => hooks.onWatchDoubleStreakAd(extra),
                    });
                };
            } else {
                chestPill.innerHTML = chClaimed
                    ? `${svgIcon('check', 11)} Done`
                    : `${svgIcon('chest', 12)} +${chapter.rewardCoins}`;
                chestPill.style.cssText = `padding:5px 8px;border-radius:10px;border:1px solid rgba(255,255,255,0.16);background:rgba(0,0,0,0.26);color:${chClaimed ? '#52FFA8' : '#C8BCFF'};font-size:10px;font-weight:800;display:inline-flex;align-items:center;gap:4px;cursor:default;`;
            }
            chHead.lastElementChild?.appendChild(chestPill);
            chCard.appendChild(chHead);

            const grid = document.createElement('div');
            grid.style.cssText = 'display:grid;grid-template-columns:repeat(5,1fr);gap:7px;';

            for (let lvl = chapter.startLevel; lvl <= chapter.endLevel; lvl++) {
                const unlocked = lvl <= highest;
                const isCurrent = lvl === highest;
                const bp = getLevelBlueprint(lvl);
                const stars = meta.levelStars[lvl] || 0;
                const iconKey: IconName | null = bp.isBoss ? 'crown' : (twistIconMap[bp.twist] || null);

                const cell = document.createElement('button');
                cell.style.cssText = `
                    position: relative; padding: 10px 2px 7px; border-radius: 13px;
                    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
                    cursor: ${unlocked ? 'pointer' : 'default'};
                    border: 1.5px solid ${isCurrent ? '#3DF0FF' : bp.isBoss && unlocked ? '#FFD166' : unlocked ? 'rgba(165,145,255,0.34)' : 'rgba(255,255,255,0.08)'};
                    background: ${isCurrent ? 'rgba(61,240,255,0.22)' : bp.isBoss && unlocked ? 'rgba(255,196,0,0.16)' : unlocked ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.32)'};
                    color: ${unlocked ? '#FFFFFF' : '#6A618C'};
                    box-shadow: ${unlocked ? '0 3px 0 rgba(0,0,0,0.45)' : 'none'};
                `;

                const starHtml = unlocked
                    ? (stars > 0
                        ? `<span style="display:inline-flex;gap:1px;">${svgIcon('star', 10).repeat(stars)}${svgIcon('starEmpty', 10).repeat(3 - stars)}</span>`
                        : `<span style="font-size:9px;font-weight:900;color:${isCurrent ? '#3DF0FF' : '#8A80B5'};">${isCurrent ? 'NEXT' : 'PLAY'}</span>`)
                    : svgIcon('lock', 11, 'color:#6A618C;');

                cell.innerHTML = `
                    ${iconKey ? `<span style="position:absolute;top:3px;right:4px;color:${bp.isBoss ? '#FFE066' : '#3DF0FF'};">${svgIcon(iconKey, 10.5)}</span>` : ''}
                    <span class="bse-display" style="font-size:15px;font-weight:700;">${lvl}</span>
                    ${starHtml}
                `;

                cell.onclick = () => {
                    if (!unlocked) {
                        audioHaptics.playError();
                        hooks.onToast(`Clear Level ${highest} to unlock further stages`);
                        return;
                    }
                    audioHaptics.playClick();
                    close();
                    hooks.onSelectLevel(lvl);
                };

                grid.appendChild(cell);
            }

            chCard.appendChild(grid);
            body.appendChild(chCard);
        }
    }

    function renderDailyTab(): void {
        stopLobbyAnim();
        stopLabHeroAnim();
        body.style.padding = '12px 14px 18px';
        body.style.overflow = 'hidden auto';

        const meta = hooks.getMeta();
        const today = getTodayDateKey();
        const canClaim = canClaimDailyStreak(meta, today);
        const dailyDone = meta.dailyCompletedDates.includes(today);
        const bestMoves = meta.bestDailyMoves[today];
        const todayBp = getLevelBlueprint(25, { isDaily: true, customSeed: `DAILY-${today.replace(/-/g, '')}` });

        const streakCard = document.createElement('div');
        streakCard.className = 'bse-panel-3d';
        streakCard.style.cssText = 'border-radius:18px;padding:13px;margin-bottom:13px;';
        streakCard.innerHTML = `<div class="bse-display" style="display:flex;align-items:center;gap:6px;font-size:14.5px;font-weight:700;margin-bottom:9px;">${svgIcon('chest', 17)} 7-Day Login Chest <span style="color:#3DF0FF;">(Day ${meta.streakDays})</span></div>`;

        const grid6 = document.createElement('div');
        grid6.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-bottom:7px;';
        for (let idx = 0; idx < 6; idx++) {
            const day = idx + 1;
            const amt = STREAK_REWARDS[idx];
            const done = day <= meta.streakDays;
            const cell = document.createElement('div');
            cell.style.cssText = `
                padding: 8px 4px; border-radius: 11px; text-align: center; font-size: 11px; font-weight: 800;
                background: ${done ? 'rgba(82,255,168,0.18)' : 'rgba(255,255,255,0.05)'};
                border: 1px solid ${done ? '#52FFA8' : 'rgba(255,255,255,0.12)'};
                color: ${done ? '#52FFA8' : '#E5DCFF'};
            `;
            cell.innerHTML = `Day ${day}<div style="display:inline-flex;align-items:center;gap:3px;margin-top:2px;">${svgIcon('coin', 12)} ${amt}</div>`;
            grid6.appendChild(cell);
        }
        streakCard.appendChild(grid6);

        const day7Done = meta.streakDays >= 7;
        const day7Bar = document.createElement('div');
        day7Bar.style.cssText = `
            padding: 10px 12px; border-radius: 12px; margin-bottom: 10px;
            display: flex; align-items: center; justify-content: space-between;
            background: ${day7Done ? 'rgba(82,255,168,0.2)' : 'linear-gradient(90deg,rgba(255,196,0,0.22),rgba(255,115,0,0.16))'};
            border: 1.5px solid ${day7Done ? '#52FFA8' : '#FFD166'};
            font-size: 12px; font-weight: 900; color: ${day7Done ? '#52FFA8' : '#FFE066'};
        `;
        day7Bar.innerHTML = `<span style="display:inline-flex;align-items:center;gap:6px;">${svgIcon('crown', 16)} DAY 7 MEGA CHEST</span><span style="display:inline-flex;align-items:center;gap:4px;">${svgIcon('coin', 14)} ${STREAK_REWARDS[6]}</span>`;
        streakCard.appendChild(day7Bar);

        const claimBtn = document.createElement('button');
        if (canClaim) claimBtn.className = 'bse-btn-3d-gold bse-sheen';
        claimBtn.innerHTML = canClaim ? `${svgIcon('chest', 15)} Claim Today’s Reward` : `${svgIcon('check', 15)} Today’s Chest Claimed`;
        claimBtn.disabled = !canClaim;
        claimBtn.style.cssText = `
            width: 100%; padding: 11px; border-radius: 13px; border: none;
            display: flex; align-items: center; justify-content: center; gap: 6px;
            font-weight: 900; font-size: 13px; cursor: ${canClaim ? 'pointer' : 'default'};
            background: rgba(255,255,255,0.1);
            color: #9B90C8;
        `;
        claimBtn.onclick = () => {
            const res = claimDailyStreak(meta, today);
            if (res.claimed) {
                lastClaimedStreakBonus = res.reward;
                hooks.addCoins(res.reward);
                audioHaptics.playWin(false);
                hooks.onToast(`Day ${res.dayNumber} Chest: +${res.reward} Coins!`);
                renderAll();
            }
        };
        streakCard.appendChild(claimBtn);

        if (lastClaimedStreakBonus > 0) {
            const dblBtn = document.createElement('button');
            dblBtn.className = 'bse-btn-3d-purple';
            dblBtn.innerHTML = `${svgIcon('video', 15)} Watch Ad for +${lastClaimedStreakBonus} Bonus (2x)`;
            dblBtn.style.cssText = 'width:100%;margin-top:9px;padding:10px;border-radius:12px;display:flex;align-items:center;justify-content:center;gap:6px;font-weight:900;font-size:12px;cursor:pointer;';
            dblBtn.onclick = () => {
                const bonus = lastClaimedStreakBonus;
                lastClaimedStreakBonus = 0;
                hooks.onWatchDoubleStreakAd(bonus);
                renderAll();
            };
            streakCard.appendChild(dblBtn);
        }
        body.appendChild(streakCard);

        const dailyCard = document.createElement('div');
        dailyCard.className = 'bse-panel-3d';
        dailyCard.style.cssText = 'border-radius:18px;padding:13px;margin-bottom:13px;border-color:rgba(61,240,255,0.48) !important;';
        dailyCard.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
                <span class="bse-display" style="display:inline-flex;align-items:center;gap:6px;font-size:15px;font-weight:700;color:#3DF0FF;">${svgIcon('daily', 17)} Global Daily Trap</span>
                <span style="font-size:10px;font-weight:900;padding:3px 8px;border-radius:999px;background:rgba(0,0,0,0.35);color:#FFE066;">${todayBp.twist.toUpperCase()}</span>
            </div>
            <div style="font-size:12px;color:#D6CEFA;margin-bottom:10px;">
                ${dailyDone ? `Solved today in ${bestMoves ?? '-'} moves! Replay to beat your record.` : `Seed DAILY-${today.replace(/-/g, '')} • Same exact puzzle worldwide!`}
            </div>
        `;
        const playDaily = document.createElement('button');
        playDaily.className = 'bse-btn-3d-cyan bse-sheen';
        playDaily.innerHTML = dailyDone ? `${svgIcon('restart', 15)} Replay Global Daily` : `${svgIcon('bolt', 15)} Play Global Daily (+250 ${svgIcon('coin', 13)})`;
        playDaily.style.cssText = 'width:100%;padding:12px;border-radius:13px;display:flex;align-items:center;justify-content:center;gap:6px;font-weight:900;font-size:14px;cursor:pointer;';
        playDaily.onclick = () => {
            audioHaptics.playClick();
            close();
            hooks.onStartDailyChallenge();
        };
        dailyCard.appendChild(playDaily);
        body.appendChild(dailyCard);

        const seedCard = document.createElement('div');
        seedCard.className = 'bse-panel-3d';
        seedCard.style.cssText = 'border-radius:18px;padding:13px;';
        seedCard.innerHTML = `<div class="bse-display" style="display:flex;align-items:center;gap:6px;font-size:14px;font-weight:700;margin-bottom:8px;">${svgIcon('share', 14, 'color:#C682FF;')} Friend Seed Challenge</div>`;
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:8px;';
        const input = document.createElement('input');
        input.type = 'text';
        input.placeholder = 'Enter seed (e.g. BSE-L12)';
        input.maxLength = 24;
        input.style.cssText = 'flex:1;padding:10px;border-radius:11px;border:1px solid rgba(255,255,255,0.2);background:rgba(0,0,0,0.35);color:#fff;font-size:13px;outline:none;';
        const goBtn = document.createElement('button');
        goBtn.className = 'bse-btn-3d-purple';
        goBtn.innerText = 'Play';
        goBtn.style.cssText = 'padding:10px 16px;border-radius:11px;font-weight:900;font-size:13px;cursor:pointer;';
        goBtn.onclick = () => {
            const clean = input.value.replace(/[^a-zA-Z0-9_-]/g, '').trim();
            if (!clean) {
                audioHaptics.playError();
                hooks.onToast('Enter a valid seed code first');
                return;
            }
            audioHaptics.playClick();
            close();
            hooks.onStartCustomSeed(clean);
        };
        row.append(input, goBtn);
        seedCard.appendChild(row);
        body.appendChild(seedCard);
    }

    function renderLabTab(): void {
        stopLobbyAnim();
        body.style.padding = '0';
        body.style.overflow = 'hidden';

        const meta = hooks.getMeta();
        const theme = STUDIO_THEMES.find(t => t.id === (previewThemeId || meta.activeTheme)) || getActiveTheme(meta);
        const pack = BALL_PACKS.find(p => p.id === (previewBallPackId || meta.activeBallPack)) || getActiveBallPack(meta);
        const tube = TUBE_STYLES.find(s => s.id === (previewTubeStyleId || meta.activeTubeStyle)) || getActiveTubeStyle(meta);
        const freeLeft = getFreeLabCoinsRemaining(meta);

        const charPacks = BALL_PACKS.filter(p => p.category === 'character');
        const orbPacks = BALL_PACKS.filter(p => p.category === 'orb');
        const ownsAnyChar = charPacks.some(c => meta.ownedBallPacks.includes(c.id));

        // 2-Zone Flex Layout: Pinned Live Showcase Header + Smooth Scrollable Catalog Below
        const shell = document.createElement('div');
        shell.style.cssText = 'height:100%;display:flex;flex-direction:column;overflow:hidden;';

        const pinnedTop = document.createElement('div');
        pinnedTop.style.cssText = 'flex-shrink:0;padding:10px 12px 8px;background:rgba(10,6,28,0.42);border-bottom:1px solid rgba(255,255,255,0.1);';

        // 1. Pinned Live Interactive Showcase Stage
        const heroBox = document.createElement('div');
        heroBox.className = 'bse-panel-3d';
        heroBox.style.cssText = 'position:relative;border-radius:18px;overflow:hidden;margin-bottom:9px;padding:0;';

        const heroCanvas = document.createElement('canvas');
        heroCanvas.style.cssText = 'display:block;width:100%;height:114px;';
        heroBox.appendChild(heroCanvas);
        startLabHeroLoop(heroCanvas);

        const isPreviewingLocked = Boolean(previewThemeId || previewBallPackId || previewTubeStyleId);
        const heroCaption = document.createElement('div');
        heroCaption.style.cssText = `
            position: absolute; top: 7px; left: 8px; right: 8px;
            display: flex; align-items: center; justify-content: space-between; gap: 6px;
            pointer-events: none;
        `;
        heroCaption.innerHTML = `
            <span style="font-size:9px;font-weight:900;padding:3px 8px;border-radius:999px;background:rgba(10,6,28,0.84);border:1px solid ${isPreviewingLocked ? '#FFE066' : 'rgba(61,240,255,0.48)'};color:${isPreviewingLocked ? '#FFE066' : '#8CF6FF'};">
                ${isPreviewingLocked ? 'LIVE PREVIEW' : 'EQUIPPED'}
            </span>
            <span style="font-size:9.5px;font-weight:800;padding:3px 8px;border-radius:999px;background:rgba(10,6,28,0.8);color:#EFE8FF;max-width:68%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                ${theme.name} • ${pack.name} • ${tube.name}
            </span>
        `;
        heroBox.appendChild(heroCaption);

        const heroControls = document.createElement('div');
        heroControls.style.cssText = 'position:absolute;bottom:7px;right:8px;display:flex;gap:6px;z-index:3;';

        if (isPreviewingLocked) {
            const resetPrevBtn = document.createElement('button');
            resetPrevBtn.innerText = 'Reset';
            resetPrevBtn.style.cssText = 'padding:4px 9px;border-radius:999px;border:1px solid rgba(255,255,255,0.28);background:rgba(10,6,28,0.86);color:#E5DCFF;font-size:9.5px;font-weight:900;cursor:pointer;';
            resetPrevBtn.onclick = () => {
                audioHaptics.playClick();
                previewThemeId = null;
                previewBallPackId = null;
                previewTubeStyleId = null;
                renderAll();
            };
            heroControls.appendChild(resetPrevBtn);
        }

        const randBtn = document.createElement('button');
        randBtn.innerHTML = `${svgIcon('bolt', 11, 'color:#FFE066;')} Try Random`;
        randBtn.style.cssText = 'padding:4px 10px;border-radius:999px;border:1px solid rgba(255,214,102,0.55);background:rgba(18,10,48,0.88);color:#FFE680;font-size:9.5px;font-weight:900;display:inline-flex;align-items:center;gap:4px;cursor:pointer;';
        randBtn.onclick = () => {
            audioHaptics.playClick();
            previewThemeId = STUDIO_THEMES[Math.floor(Math.random() * STUDIO_THEMES.length)].id;
            previewBallPackId = BALL_PACKS[Math.floor(Math.random() * BALL_PACKS.length)].id;
            previewTubeStyleId = TUBE_STYLES[Math.floor(Math.random() * TUBE_STYLES.length)].id;
            renderAll();
        };
        heroControls.appendChild(randBtn);
        heroBox.appendChild(heroControls);
        pinnedTop.appendChild(heroBox);

        // 2. 4-Category Sub-Tabs (Chars | Worlds | Orbs | Vessels)
        const subRow = document.createElement('div');
        subRow.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:6px;';
        const subs: Array<{ id: 'chars' | 'themes' | 'orbs' | 'tubes'; label: string; hot?: boolean }> = [
            { id: 'chars', label: `Chars (${charPacks.length})`, hot: !ownsAnyChar },
            { id: 'themes', label: `Worlds (${STUDIO_THEMES.length})` },
            { id: 'orbs', label: `Orbs (${orbPacks.length})` },
            { id: 'tubes', label: `Tubes (${TUBE_STYLES.length})` },
        ];
        for (const s of subs) {
            const b = document.createElement('button');
            b.style.cssText = `
                position: relative; padding: 8px 3px; border-radius: 11px; font-weight: 900; font-size: 10.5px; cursor: pointer;
                border: 1.5px solid ${labSubTab === s.id ? '#3DF0FF' : 'rgba(255,255,255,0.16)'};
                background: ${labSubTab === s.id ? 'rgba(61,240,255,0.22)' : 'rgba(255,255,255,0.06)'};
                color: ${labSubTab === s.id ? '#7DF9FF' : '#D2C8F8'};
            `;
            b.innerHTML = `${s.label}${s.hot ? '<span style="position:absolute;top:-4px;right:-2px;font-size:7.5px;font-weight:900;padding:1px 4px;border-radius:999px;background:#FF3B7F;color:#fff;">NEW</span>' : ''}`;
            b.onclick = () => {
                audioHaptics.playClick();
                labSubTab = s.id;
                renderAll();
            };
            subRow.appendChild(b);
        }
        pinnedTop.appendChild(subRow);
        shell.appendChild(pinnedTop);

        // 3. Scrollable Catalog Container
        const scrollArea = document.createElement('div');
        scrollArea.style.cssText = 'flex:1;overflow-y:auto;padding:10px 12px 18px;box-sizing:border-box;';

        const coinVault = document.createElement('div');
        coinVault.className = 'bse-panel-gold';
        coinVault.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 11px;border-radius:14px;margin-bottom:10px;';
        coinVault.innerHTML = `
            <div>
                <div class="bse-display" style="display:flex;align-items:center;gap:5px;font-size:13px;font-weight:700;color:#FFE680;">${svgIcon('coin', 15)} Free Vault Coins</div>
                <div style="font-size:10px;color:#FFEBC2;">+${FREE_LAB_COINS_PER_AD} Coins per short ad • ${freeLeft}/${FREE_LAB_COINS_DAILY_CAP} left today</div>
            </div>
        `;
        const vaultBtn = document.createElement('button');
        if (freeLeft > 0) vaultBtn.className = 'bse-btn-3d-gold';
        vaultBtn.disabled = freeLeft <= 0;
        vaultBtn.innerHTML = freeLeft > 0 ? `${svgIcon('video', 13)} +${FREE_LAB_COINS_PER_AD}` : 'Done';
        vaultBtn.style.cssText = `
            padding: 7px 11px; border-radius: 10px; border: none; font-size: 11.5px; font-weight: 900;
            display: inline-flex; align-items: center; gap: 4px; white-space: nowrap;
            cursor: ${freeLeft > 0 ? 'pointer' : 'default'};
            background: rgba(255,255,255,0.1); color: #9B90C8;
        `;
        vaultBtn.onclick = () => {
            if (freeLeft <= 0) return;
            audioHaptics.playClick();
            hooks.onWatchFreeLabCoinsAd();
        };
        coinVault.appendChild(vaultBtn);
        scrollArea.appendChild(coinVault);

        const grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:9px;';

        const makeCardShell = (rarity: CosmeticRarity, equipped: boolean, previewed: boolean) => {
            const tile = document.createElement('div');
            tile.className = (rarity === 'MYTHIC' || rarity === 'LEGENDARY') ? 'bse-panel-3d bse-mythic-card' : 'bse-panel-3d';
            const borderCol = equipped ? '#3DF0FF' : previewed ? '#FFE066' : RARITY_BORDER[rarity];
            tile.style.cssText = `
                border-radius: 17px; padding: 9px; cursor: pointer;
                border-color: ${borderCol} !important;
                display: flex; flex-direction: column; align-items: center; gap: 5px;
                ${equipped ? 'box-shadow: 0 0 18px rgba(61,240,255,0.34), inset 0 2px 0 rgba(255,255,255,0.28) !important;' : ''}
            `;
            return tile;
        };

        const renderBallPackCards = (packs: typeof BALL_PACKS) => {
            for (const item of packs) {
                const owned = meta.ownedBallPacks.includes(item.id);
                const equipped = meta.activeBallPack === item.id;
                const previewed = previewBallPackId === item.id;
                const tile = makeCardShell(item.rarity, equipped, previewed);

                tile.addEventListener('click', () => {
                    previewBallPackId = item.id;
                    audioHaptics.playClick();
                    renderAll();
                });

                const topMeta = document.createElement('div');
                topMeta.style.cssText = 'width:100%;display:flex;align-items:center;justify-content:space-between;';
                topMeta.innerHTML = `<span class="bse-rarity-pill bse-rarity-${item.rarity}">${item.rarity}</span><span style="font-size:9px;font-weight:900;color:${equipped ? '#3DF0FF' : previewed ? '#FFE066' : '#B8ACE8'};">${equipped ? 'ACTIVE' : previewed ? 'TRYING' : 'TAP TRY'}</span>`;
                tile.appendChild(topMeta);

                const preview = document.createElement('canvas');
                preview.style.cssText = 'border-radius:10px;';
                renderLabPreviewCanvas(preview, 'ball', item, theme);
                tile.appendChild(preview);

                const info = document.createElement('div');
                info.style.cssText = 'width:100%;text-align:center;';
                info.innerHTML = `
                    <div class="bse-display" style="font-size:13.5px;font-weight:700;line-height:1.15;">${item.name}</div>
                    <div style="font-size:9.5px;color:#BEB2EB;margin-top:1px;">${item.subtitle}</div>
                `;
                tile.appendChild(info);

                const act = document.createElement('button');
                if (!equipped && !owned) act.className = 'bse-btn-3d-gold';
                else if (!equipped && owned) act.className = 'bse-btn-3d-purple';
                act.innerHTML = equipped ? `${svgIcon('check', 13)} Equipped` : owned ? 'Equip' : `Unlock ${svgIcon('coin', 12)} ${item.cost}`;
                act.style.cssText = `
                    width: 100%; padding: 7.5px; border-radius: 10px; border: none; font-size: 11.5px; font-weight: 900; cursor: pointer;
                    display: inline-flex; align-items: center; justify-content: center; gap: 4px;
                    background: rgba(61,240,255,0.22); color: #3DF0FF;
                `;
                act.onclick = (e) => {
                    e.stopPropagation();
                    if (equipped) return;
                    if (owned) {
                        meta.activeBallPack = item.id;
                        previewBallPackId = null;
                        saveEvolutionMeta(meta);
                        audioHaptics.playClick();
                        hooks.onVisualConfigChanged();
                        renderAll();
                    } else if (hooks.getCoins() >= item.cost) {
                        hooks.addCoins(-item.cost);
                        meta.ownedBallPacks.push(item.id);
                        meta.activeBallPack = item.id;
                        previewBallPackId = null;
                        saveEvolutionMeta(meta);
                        audioHaptics.playTubeComplete();
                        hooks.onVisualConfigChanged();
                        hooks.onToast(`${item.name} Unlocked!`);
                        renderAll();
                    } else {
                        audioHaptics.playError();
                        hooks.onToast(`Need ${item.cost - hooks.getCoins()} more coins`);
                    }
                };
                tile.appendChild(act);
                grid.appendChild(tile);
            }
        };

        if (labSubTab === 'chars') {
            renderBallPackCards(charPacks);
        } else if (labSubTab === 'orbs') {
            renderBallPackCards(orbPacks);
        } else if (labSubTab === 'themes') {
            for (const item of STUDIO_THEMES) {
                const owned = meta.ownedThemes.includes(item.id);
                const equipped = meta.activeTheme === item.id;
                const previewed = previewThemeId === item.id;
                const tile = makeCardShell(item.rarity, equipped, previewed);

                tile.addEventListener('click', () => {
                    previewThemeId = item.id;
                    audioHaptics.playClick();
                    renderAll();
                });

                const topMeta = document.createElement('div');
                topMeta.style.cssText = 'width:100%;display:flex;align-items:center;justify-content:space-between;';
                topMeta.innerHTML = `<span class="bse-rarity-pill bse-rarity-${item.rarity}">${item.rarity}</span><span style="font-size:9px;font-weight:900;color:${equipped ? '#3DF0FF' : previewed ? '#FFE066' : '#B8ACE8'};">${equipped ? 'ACTIVE' : previewed ? 'TRYING' : 'TAP TRY'}</span>`;
                tile.appendChild(topMeta);

                const preview = document.createElement('canvas');
                preview.style.cssText = 'border-radius:10px;border:1px solid rgba(255,255,255,0.18);width:100%;height:auto;';
                renderThemePreviewCanvas(preview, item);
                tile.appendChild(preview);

                const info = document.createElement('div');
                info.style.cssText = 'width:100%;text-align:center;';
                info.innerHTML = `
                    <div class="bse-display" style="font-size:13.5px;font-weight:700;line-height:1.15;">${item.name}</div>
                    <div style="font-size:9.5px;color:#BEB2EB;margin-top:1px;">${item.subtitle}</div>
                `;
                tile.appendChild(info);

                const act = document.createElement('button');
                if (!equipped && !owned) act.className = 'bse-btn-3d-gold';
                else if (!equipped && owned) act.className = 'bse-btn-3d-purple';
                act.innerHTML = equipped ? `${svgIcon('check', 13)} Equipped` : owned ? 'Equip' : `Unlock ${svgIcon('coin', 12)} ${item.cost}`;
                act.style.cssText = `
                    width: 100%; padding: 7.5px; border-radius: 10px; border: none; font-size: 11.5px; font-weight: 900; cursor: pointer;
                    display: inline-flex; align-items: center; justify-content: center; gap: 4px;
                    background: rgba(61,240,255,0.22); color: #3DF0FF;
                `;
                act.onclick = (e) => {
                    e.stopPropagation();
                    if (equipped) return;
                    if (owned) {
                        meta.activeTheme = item.id;
                        previewThemeId = null;
                        saveEvolutionMeta(meta);
                        audioHaptics.playClick();
                        hooks.onVisualConfigChanged();
                        renderAll();
                    } else if (hooks.getCoins() >= item.cost) {
                        hooks.addCoins(-item.cost);
                        meta.ownedThemes.push(item.id);
                        meta.activeTheme = item.id;
                        previewThemeId = null;
                        saveEvolutionMeta(meta);
                        audioHaptics.playTubeComplete();
                        hooks.onVisualConfigChanged();
                        hooks.onToast(`${item.name} World Unlocked!`);
                        renderAll();
                    } else {
                        audioHaptics.playError();
                        hooks.onToast(`Need ${item.cost - hooks.getCoins()} more coins`);
                    }
                };
                tile.appendChild(act);
                grid.appendChild(tile);
            }
        } else {
            for (const item of TUBE_STYLES) {
                const owned = meta.ownedTubeStyles.includes(item.id);
                const equipped = meta.activeTubeStyle === item.id;
                const previewed = previewTubeStyleId === item.id;
                const tile = makeCardShell(item.rarity, equipped, previewed);

                tile.addEventListener('click', () => {
                    previewTubeStyleId = item.id;
                    audioHaptics.playClick();
                    renderAll();
                });

                const topMeta = document.createElement('div');
                topMeta.style.cssText = 'width:100%;display:flex;align-items:center;justify-content:space-between;';
                topMeta.innerHTML = `<span class="bse-rarity-pill bse-rarity-${item.rarity}">${item.rarity}</span><span style="font-size:9px;font-weight:900;color:${equipped ? '#3DF0FF' : previewed ? '#FFE066' : '#B8ACE8'};">${equipped ? 'ACTIVE' : previewed ? 'TRYING' : 'TAP TRY'}</span>`;
                tile.appendChild(topMeta);

                const preview = document.createElement('canvas');
                preview.style.cssText = 'border-radius:10px;';
                renderLabPreviewCanvas(preview, 'tube', item, theme);
                tile.appendChild(preview);

                const info = document.createElement('div');
                info.style.cssText = 'width:100%;text-align:center;';
                info.innerHTML = `
                    <div class="bse-display" style="font-size:13.5px;font-weight:700;line-height:1.15;">${item.name}</div>
                    <div style="font-size:9.5px;color:#BEB2EB;margin-top:1px;">${item.subtitle}</div>
                `;
                tile.appendChild(info);

                const act = document.createElement('button');
                if (!equipped && !owned) act.className = 'bse-btn-3d-gold';
                else if (!equipped && owned) act.className = 'bse-btn-3d-purple';
                act.innerHTML = equipped ? `${svgIcon('check', 13)} Equipped` : owned ? 'Equip' : `Unlock ${svgIcon('coin', 12)} ${item.cost}`;
                act.style.cssText = `
                    width: 100%; padding: 7.5px; border-radius: 10px; border: none; font-size: 11.5px; font-weight: 900; cursor: pointer;
                    display: inline-flex; align-items: center; justify-content: center; gap: 4px;
                    background: rgba(61,240,255,0.22); color: #3DF0FF;
                `;
                act.onclick = (e) => {
                    e.stopPropagation();
                    if (equipped) return;
                    if (owned) {
                        meta.activeTubeStyle = item.id;
                        previewTubeStyleId = null;
                        saveEvolutionMeta(meta);
                        audioHaptics.playClick();
                        hooks.onVisualConfigChanged();
                        renderAll();
                    } else if (hooks.getCoins() >= item.cost) {
                        hooks.addCoins(-item.cost);
                        meta.ownedTubeStyles.push(item.id);
                        meta.activeTubeStyle = item.id;
                        previewTubeStyleId = null;
                        saveEvolutionMeta(meta);
                        audioHaptics.playTubeComplete();
                        hooks.onVisualConfigChanged();
                        hooks.onToast(`${item.name} Unlocked!`);
                        renderAll();
                    } else {
                        audioHaptics.playError();
                        hooks.onToast(`Need ${item.cost - hooks.getCoins()} more coins`);
                    }
                };
                tile.appendChild(act);
                grid.appendChild(tile);
            }
        }

        scrollArea.appendChild(grid);
        shell.appendChild(scrollArea);
        body.appendChild(shell);
    }

    function renderAll(): void {
        const meta = hooks.getMeta();
        const theme = getActiveTheme(meta);
        const highest = hooks.getHighestUnlockedLevel();
        const rank = getMasteryRank(highest);

        overlay.style.background = `linear-gradient(180deg, ${theme.bgTop} 0%, ${theme.bgMid} 55%, ${theme.bgBottom} 100%)`;
        rankChip.innerHTML = `${svgIcon('crown', 15)} ${rank.title} • Lv ${highest}`;
        coinChip.innerHTML = `${svgIcon('coin', 16)} ${hooks.getCoins()}`;

        const dailyUnclaimed = canClaimDailyStreak(meta);
        const homeHasAlert = meta.starChestProgress >= STAR_CHEST_TARGET || countUnclaimedAchievements(meta, highest) > 0 || getWheelStatus(meta).freeAvailable || countClaimableDailyQuests(meta) > 0;

        tabButtons.forEach(({ btn, dot }, id) => {
            const active = id === currentTab;
            btn.style.background = active ? 'rgba(61,240,255,0.18)' : 'transparent';
            btn.style.borderColor = active ? 'rgba(61,240,255,0.45)' : 'transparent';
            btn.style.color = active ? '#6BF6FF' : '#A99DD8';

            if (id === 'daily') dot.style.display = dailyUnclaimed ? 'block' : 'none';
            else if (id === 'home') dot.style.display = homeHasAlert ? 'block' : 'none';
            else dot.style.display = 'none';
        });

        body.innerHTML = '';
        if (currentTab === 'home') renderHomeTab();
        else if (currentTab === 'levels') renderLevelsTab();
        else if (currentTab === 'daily') renderDailyTab();
        else renderLabTab();
    }

    function open(tab?: HomeTabId): void {
        if (tab) currentTab = tab;
        previewThemeId = null;
        previewBallPackId = null;
        previewTubeStyleId = null;
        overlay.style.display = 'flex';
        renderAll();
    }

    function close(): void {
        stopLobbyAnim();
        stopLabHeroAnim();
        overlay.style.display = 'none';
    }

    function isOpen(): boolean {
        return overlay.style.display !== 'none';
    }

    return {
        open,
        close,
        isOpen,
        getCurrentTab: () => currentTab,
        refresh: () => {
            if (isOpen()) renderAll();
        },
    };
}
