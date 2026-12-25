import {
    BALL_PACKS,
    STAR_CHEST_REWARD_COINS,
    STAR_CHEST_TARGET,
    STREAK_REWARDS,
    STUDIO_THEMES,
    TUBE_STYLES,
    canClaimDailyStreak,
    claimDailyStreak,
    claimStarChestReward,
    getActiveTheme,
    getMasteryRank,
    getTotalStarsEarned,
    saveEvolutionMeta,
    type EvolutionMetaState,
} from './evolutionEngine';
import { getLevelBlueprint, getTodayDateKey } from './generator';
import { audioHaptics } from './audioHaptics';
import { AD_TEST_MODE } from './adShield';
import { renderLabPreviewCanvas } from './v2Renderer';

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
    onToast: (msg: string) => void;
}

export interface HomeHubController {
    open: (tab?: HomeTabId) => void;
    close: () => void;
    isOpen: () => boolean;
    refresh: () => void;
}

export function createAAAHomeHub(hooks: HomeHubHostHooks): HomeHubController {
    let currentTab: HomeTabId = 'home';
    let labSubTab: 'themes' | 'balls' | 'tubes' = 'themes';
    let lastClaimedStreakBonus = 0;

    const overlay = document.createElement('div');
    overlay.id = 'bse-aaa-home-hub';
    overlay.style.cssText = `
        position: fixed; inset: 0; z-index: 9000;
        display: none; flex-direction: column;
        padding-top: max(28px, env(safe-area-inset-top, 0px));
        padding-bottom: calc(70px + env(safe-area-inset-bottom, 0px));
        color: #FFFFFF; box-sizing: border-box;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    `;

    // --- Hub Top Header ---
    const header = document.createElement('div');
    header.style.cssText = `
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 8px 14px 10px; flex-shrink: 0;
        border-bottom: 1px solid rgba(255,255,255,0.08);
    `;

    const rankChip = document.createElement('div');
    rankChip.style.cssText = `
        display: flex; align-items: center; gap: 6px;
        padding: 6px 11px; border-radius: 999px;
        background: rgba(255,255,255,0.09); border: 1px solid rgba(255,255,255,0.16);
        font-size: 12px; font-weight: 900; color: #EAE2FF;
    `;

    const headerRight = document.createElement('div');
    headerRight.style.cssText = 'display:flex;align-items:center;gap:8px;';

    const coinChip = document.createElement('button');
    coinChip.style.cssText = `
        height: 34px; padding: 0 11px; border-radius: 999px;
        border: 1px solid rgba(255,215,0,0.45);
        background: linear-gradient(135deg, rgba(102,68,230,0.85), rgba(50,28,128,0.92));
        color: #FFE680; font-size: 12px; font-weight: 900; cursor: pointer;
    `;
    coinChip.onclick = () => {
        audioHaptics.playClick();
        currentTab = 'lab';
        renderAll();
    };

    const settingsBtn = document.createElement('button');
    settingsBtn.innerText = '⚙️';
    settingsBtn.style.cssText = `
        width: 34px; height: 34px; border-radius: 12px;
        border: 1px solid rgba(255,255,255,0.18);
        background: rgba(255,255,255,0.1); color: #fff; font-size: 16px; cursor: pointer;
    `;
    settingsBtn.onclick = () => {
        audioHaptics.playClick();
        hooks.onOpenSettings();
    };

    headerRight.append(coinChip, settingsBtn);
    header.append(rankChip, headerRight);

    // --- Scrollable Main Body ---
    const body = document.createElement('div');
    body.style.cssText = 'flex:1;overflow-y:auto;padding:12px 14px 16px;box-sizing:border-box;';

    // --- Bottom Studio Tab Bar ---
    const tabBar = document.createElement('div');
    tabBar.style.cssText = `
        display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;
        padding: 8px 10px 8px; flex-shrink: 0;
        background: rgba(10, 6, 28, 0.92);
        border-top: 1px solid rgba(155, 135, 255, 0.22);
        backdrop-filter: blur(10px);
    `;

    const tabDefs: Array<{ id: HomeTabId; icon: string; label: string }> = [
        { id: 'home', icon: '🏠', label: 'Home' },
        { id: 'levels', icon: '🗺️', label: 'Levels' },
        { id: 'daily', icon: '🌍', label: 'Daily' },
        { id: 'lab', icon: '🧪', label: 'Lab' },
    ];

    const tabButtons = new Map<HomeTabId, { btn: HTMLButtonElement; dot: HTMLSpanElement }>();

    for (const def of tabDefs) {
        const btn = document.createElement('button');
        btn.style.cssText = `
            position: relative; display: flex; flex-direction: column;
            align-items: center; justify-content: center; gap: 2px;
            padding: 7px 4px; border-radius: 14px; border: 1px solid transparent;
            background: transparent; color: #A99DD8; font-size: 11px; font-weight: 800; cursor: pointer;
        `;
        btn.innerHTML = `<span style="font-size:18px;line-height:1.1;">${def.icon}</span><span>${def.label}</span>`;

        const dot = document.createElement('span');
        dot.style.cssText = `
            position: absolute; top: 4px; right: 16px; width: 8px; height: 8px;
            border-radius: 999px; background: #FF3B5C; display: none;
        `;
        btn.appendChild(dot);

        btn.onclick = () => {
            if (currentTab === def.id) return;
            audioHaptics.playClick();
            currentTab = def.id;
            renderAll();
        };

        tabBar.appendChild(btn);
        tabButtons.set(def.id, { btn, dot });
    }

    overlay.append(header, body, tabBar);
    document.body.appendChild(overlay);

    function renderHomeTab(): void {
        const meta = hooks.getMeta();
        const highest = hooks.getHighestUnlockedLevel();
        const lastPlayed = hooks.getLastPlayedLevel();
        const rank = getMasteryRank(highest);
        const totalStars = getTotalStarsEarned(meta);
        const activeRun = hooks.getActiveRunInfo();
        const today = getTodayDateKey();
        const dailyDone = meta.dailyCompletedDates.includes(today);

        // Hero Banner
        const hero = document.createElement('div');
        hero.style.cssText = 'text-align:center;padding:6px 0 12px;';
        hero.innerHTML = `
            <div style="font-size:40px;line-height:1;margin-bottom:4px;">🧪</div>
            <h1 style="font-size:24px;font-weight:900;letter-spacing:0.3px;background:linear-gradient(90deg,#3DF0FF,#C682FF,#FFE066);-webkit-background-clip:text;-webkit-text-fill-color:transparent;">Ball Sort Evolution</h1>
            ${AD_TEST_MODE ? '<div style="display:inline-block;margin-top:6px;font-size:10px;font-weight:800;color:#52FFA8;background:rgba(82,255,168,0.12);border:1px solid rgba(82,255,168,0.32);border-radius:999px;padding:3px 10px;">🧪 Closed Testing Build • Google Test Ads</div>' : ''}
        `;
        body.appendChild(hero);

        // Mastery & Stats Card
        const statsCard = document.createElement('div');
        statsCard.style.cssText = `
            border-radius: 18px; padding: 13px; margin-bottom: 12px;
            background: rgba(255,255,255,0.06); border: 1px solid rgba(165,145,255,0.24);
        `;
        statsCard.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <span style="font-size:13px;font-weight:900;">${rank.badge} ${rank.title} Rank</span>
                <span style="font-size:11px;font-weight:800;color:#BEB2EB;">Lv ${highest} / ${rank.nextAt}</span>
            </div>
            <div style="height:7px;border-radius:999px;background:rgba(0,0,0,0.4);overflow:hidden;margin-bottom:10px;">
                <div style="height:100%;width:${rank.progressPct}%;background:linear-gradient(90deg,#3DF0FF,#9B5CFF);border-radius:999px;"></div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">
                <div style="padding:7px 4px;border-radius:12px;background:rgba(0,0,0,0.24);">
                    <div style="font-size:14px;font-weight:900;color:#FFE066;">⭐ ${totalStars}</div>
                    <div style="font-size:10px;color:#B8ACE8;">Total Stars</div>
                </div>
                <div style="padding:7px 4px;border-radius:12px;background:rgba(0,0,0,0.24);">
                    <div style="font-size:14px;font-weight:900;color:#FF9E44;">🔥 ${meta.streakDays}d</div>
                    <div style="font-size:10px;color:#B8ACE8;">Login Streak</div>
                </div>
                <div style="padding:7px 4px;border-radius:12px;background:rgba(0,0,0,0.24);">
                    <div style="font-size:14px;font-weight:900;color:#3DF0FF;">⚡ x${meta.bestComboEver}</div>
                    <div style="font-size:10px;color:#B8ACE8;">Best Fever</div>
                </div>
            </div>
        `;
        body.appendChild(statsCard);

        // 5-Level Star Chest Card
        const chestReady = meta.starChestProgress >= STAR_CHEST_TARGET;
        const chestPct = Math.min(100, Math.round((meta.starChestProgress / STAR_CHEST_TARGET) * 100));
        const chestCard = document.createElement('div');
        chestCard.style.cssText = `
            border-radius: 18px; padding: 12px 13px; margin-bottom: 14px;
            background: ${chestReady ? 'linear-gradient(135deg,rgba(255,196,0,0.22),rgba(255,105,0,0.16))' : 'rgba(255,255,255,0.05)'};
            border: 1px solid ${chestReady ? '#FFD166' : 'rgba(255,255,255,0.14)'};
        `;
        chestCard.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <span style="font-size:13px;font-weight:900;color:${chestReady ? '#FFE066' : '#fff'};">🎁 Evolution Star Chest</span>
                <span style="font-size:11px;font-weight:900;color:#FFE066;">${meta.starChestProgress} / ${STAR_CHEST_TARGET} Levels</span>
            </div>
            <div style="height:7px;border-radius:999px;background:rgba(0,0,0,0.4);overflow:hidden;">
                <div style="height:100%;width:${chestPct}%;background:linear-gradient(90deg,#FFB703,#FFE066);border-radius:999px;"></div>
            </div>
        `;
        if (chestReady) {
            const openChestBtn = document.createElement('button');
            openChestBtn.innerText = `🎁 Open Chest (+${STAR_CHEST_REWARD_COINS} Coins 🪙)`;
            openChestBtn.style.cssText = `
                width: 100%; margin-top: 9px; padding: 10px; border-radius: 12px; border: none;
                background: linear-gradient(90deg,#FFB703,#FB8500); color: #1B1100;
                font-size: 13px; font-weight: 900; cursor: pointer;
            `;
            openChestBtn.onclick = () => {
                const res = claimStarChestReward(meta);
                if (res.claimed) {
                    hooks.addCoins(res.rewardCoins);
                    audioHaptics.playWin(true);
                    hooks.onToast(`🎁 Star Chest Opened: +${res.rewardCoins} Coins!`);
                    renderAll();
                }
            };
            chestCard.appendChild(openChestBtn);
        }
        body.appendChild(chestCard);

        // Smart Primary Play CTAs
        if (activeRun.inProgress && activeRun.mode !== 'campaign') {
            const resumeSpecialBtn = document.createElement('button');
            resumeSpecialBtn.innerText = `▶ Resume ${activeRun.label}`;
            resumeSpecialBtn.style.cssText = `
                width: 100%; padding: 14px; border-radius: 16px; border: none; margin-bottom: 10px;
                background: linear-gradient(90deg,#00D2E6,#3890FF); color: #041226;
                font-size: 15px; font-weight: 900; cursor: pointer;
                box-shadow: 0 10px 24px rgba(0, 210, 230, 0.28);
            `;
            resumeSpecialBtn.onclick = () => {
                audioHaptics.playClick();
                close();
                hooks.onResumeActiveRun();
            };
            body.appendChild(resumeSpecialBtn);
        }

        const playBtn = document.createElement('button');
        const hasCont = hooks.canContinueCampaign();
        playBtn.innerText = hasCont ? `▶ Continue Level ${lastPlayed}` : `🚀 Play Level ${highest}`;
        playBtn.style.cssText = `
            width: 100%; padding: 15px; border-radius: 17px; border: none; margin-bottom: 10px;
            background: linear-gradient(90deg,#00E5A0,#00C853); color: #042412;
            font-size: 17px; font-weight: 900; cursor: pointer;
            box-shadow: 0 12px 28px rgba(0, 229, 160, 0.3);
        `;
        playBtn.onclick = () => {
            audioHaptics.playClick();
            close();
            hooks.onPlayCampaignContinue();
        };
        body.appendChild(playBtn);

        // Quick 2-Column Shortcuts
        const quickRow = document.createElement('div');
        quickRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:14px;';

        const dailyQuick = document.createElement('button');
        dailyQuick.innerHTML = `<div style="font-size:13px;font-weight:900;">🌍 Global Daily</div><div style="font-size:10px;opacity:0.85;margin-top:2px;">${dailyDone ? '✅ Cleared Today' : 'Tap to Play (+250 🪙)'}</div>`;
        dailyQuick.style.cssText = `
            padding: 11px 8px; border-radius: 15px; cursor: pointer;
            border: 1px solid rgba(61,240,255,0.4); background: rgba(61,240,255,0.12); color: #3DF0FF;
        `;
        dailyQuick.onclick = () => {
            audioHaptics.playClick();
            currentTab = 'daily';
            renderAll();
        };

        const levelsQuick = document.createElement('button');
        levelsQuick.innerHTML = `<div style="font-size:13px;font-weight:900;">🗺️ Level Map</div><div style="font-size:10px;opacity:0.85;margin-top:2px;">Unlocked: ${highest}</div>`;
        levelsQuick.style.cssText = `
            padding: 11px 8px; border-radius: 15px; cursor: pointer;
            border: 1px solid rgba(190,145,255,0.4); background: rgba(155,80,255,0.14); color: #E2C8FF;
        `;
        levelsQuick.onclick = () => {
            audioHaptics.playClick();
            currentTab = 'levels';
            renderAll();
        };

        quickRow.append(dailyQuick, levelsQuick);
        body.appendChild(quickRow);

        // Subtle Reset Campaign Button
        const resetBtn = document.createElement('button');
        resetBtn.innerText = '↻ Reset Campaign Progress';
        resetBtn.style.cssText = `
            width: 100%; padding: 9px; border-radius: 12px;
            border: 1px solid rgba(255,100,120,0.28); background: rgba(255,60,90,0.08);
            color: #FF94A6; font-size: 11px; font-weight: 800; cursor: pointer;
        `;
        resetBtn.onclick = () => {
            audioHaptics.playClick();
            hooks.onRequestResetCampaign();
        };
        body.appendChild(resetBtn);
    }

    function renderLevelsTab(): void {
        const meta = hooks.getMeta();
        const highest = hooks.getHighestUnlockedLevel();
        const totalToShow = Math.max(40, Math.ceil((highest + 10) / 5) * 5);

        const intro = document.createElement('div');
        intro.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;';
        intro.innerHTML = `
            <div>
                <div style="font-size:17px;font-weight:900;">🗺️ Campaign Roadmap</div>
                <div style="font-size:11px;color:#B8ACE8;">Tap any unlocked stage to replay or push 3-Star mastery</div>
            </div>
            <div style="font-size:12px;font-weight:900;color:#FFE066;">⭐ ${getTotalStarsEarned(meta)}</div>
        `;
        body.appendChild(intro);

        const grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(5,1fr);gap:8px;';

        const twistGlyph: Record<string, string> = {
            mystery: '❓',
            ice: '❄️',
            portal: '🌀',
            bomb: '💣',
        };

        for (let lvl = 1; lvl <= totalToShow; lvl++) {
            const unlocked = lvl <= highest;
            const isCurrent = lvl === highest;
            const bp = getLevelBlueprint(lvl);
            const stars = meta.levelStars[lvl] || 0;
            const badge = bp.isBoss ? '👑' : (twistGlyph[bp.twist] || '');

            const cell = document.createElement('button');
            cell.style.cssText = `
                position: relative; padding: 10px 2px 7px; border-radius: 14px;
                display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
                cursor: ${unlocked ? 'pointer' : 'default'};
                border: 1.5px solid ${isCurrent ? '#3DF0FF' : bp.isBoss && unlocked ? '#FFD166' : unlocked ? 'rgba(165,145,255,0.34)' : 'rgba(255,255,255,0.08)'};
                background: ${isCurrent ? 'rgba(61,240,255,0.18)' : bp.isBoss && unlocked ? 'rgba(255,196,0,0.14)' : unlocked ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.28)'};
                color: ${unlocked ? '#FFFFFF' : '#6A618C'};
            `;

            const starStr = unlocked
                ? (stars > 0 ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : (isCurrent ? 'NEXT' : '☆☆☆'))
                : '🔒';

            cell.innerHTML = `
                ${badge ? `<span style="position:absolute;top:2px;right:4px;font-size:9px;">${badge}</span>` : ''}
                <span style="font-size:15px;font-weight:900;">${lvl}</span>
                <span style="font-size:9px;font-weight:800;color:${stars > 0 ? '#FFE066' : isCurrent ? '#3DF0FF' : '#8A80B5'};">${starStr}</span>
            `;

            cell.onclick = () => {
                if (!unlocked) {
                    audioHaptics.playError();
                    hooks.onToast(`🔒 Clear Level ${highest} to unlock further stages`);
                    return;
                }
                audioHaptics.playClick();
                close();
                hooks.onSelectLevel(lvl);
            };

            grid.appendChild(cell);
        }

        body.appendChild(grid);
    }

    function renderDailyTab(): void {
        const meta = hooks.getMeta();
        const today = getTodayDateKey();
        const canClaim = canClaimDailyStreak(meta, today);
        const dailyDone = meta.dailyCompletedDates.includes(today);
        const bestMoves = meta.bestDailyMoves[today];
        const todayBp = getLevelBlueprint(25, { isDaily: true, customSeed: `DAILY-${today.replace(/-/g, '')}` });

        // 7-Day Streak Card (Symmetrical 3x2 + Full-Width Day 7 Mega Chest)
        const streakCard = document.createElement('div');
        streakCard.style.cssText = 'border-radius:18px;padding:13px;margin-bottom:13px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.14);';
        streakCard.innerHTML = `<div style="font-size:14px;font-weight:900;margin-bottom:9px;">🎁 7-Day Login Chest (Streak: Day ${meta.streakDays})</div>`;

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
            cell.innerHTML = `Day ${day}<br/>🪙 ${amt}`;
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
        day7Bar.innerHTML = `<span>👑 DAY 7 MEGA CHEST</span><span>🪙 ${STREAK_REWARDS[6]}</span>`;
        streakCard.appendChild(day7Bar);

        const claimBtn = document.createElement('button');
        claimBtn.innerText = canClaim ? '🎁 Claim Today’s Streak Reward' : '✅ Today’s Chest Claimed';
        claimBtn.disabled = !canClaim;
        claimBtn.style.cssText = `
            width: 100%; padding: 11px; border-radius: 12px; border: none;
            font-weight: 900; font-size: 13px; cursor: ${canClaim ? 'pointer' : 'default'};
            background: ${canClaim ? 'linear-gradient(90deg,#FFB703,#FB8500)' : 'rgba(255,255,255,0.1)'};
            color: ${canClaim ? '#1B1100' : '#9B90C8'};
        `;
        claimBtn.onclick = () => {
            const res = claimDailyStreak(meta, today);
            if (res.claimed) {
                lastClaimedStreakBonus = res.reward;
                hooks.addCoins(res.reward);
                audioHaptics.playWin(false);
                hooks.onToast(`🎁 Day ${res.dayNumber} Chest: +${res.reward} Coins!`);
                renderAll();
            }
        };
        streakCard.appendChild(claimBtn);

        if (lastClaimedStreakBonus > 0) {
            const dblBtn = document.createElement('button');
            dblBtn.innerText = `🎬 Watch Ad for +${lastClaimedStreakBonus} Bonus (2x)`;
            dblBtn.style.cssText = 'width:100%;margin-top:8px;padding:10px;border-radius:12px;border:none;font-weight:900;font-size:12px;background:#6C4BFF;color:#fff;cursor:pointer;';
            dblBtn.onclick = () => {
                const bonus = lastClaimedStreakBonus;
                lastClaimedStreakBonus = 0;
                hooks.onWatchDoubleStreakAd(bonus);
                renderAll();
            };
            streakCard.appendChild(dblBtn);
        }
        body.appendChild(streakCard);

        // Global Daily Challenge Card
        const dailyCard = document.createElement('div');
        dailyCard.style.cssText = 'border-radius:18px;padding:13px;margin-bottom:13px;background:rgba(61,240,255,0.08);border:1px solid rgba(61,240,255,0.32);';
        dailyCard.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                <span style="font-size:15px;font-weight:900;color:#3DF0FF;">🌍 Global Daily Trap</span>
                <span style="font-size:10px;font-weight:900;padding:3px 8px;border-radius:999px;background:rgba(0,0,0,0.35);color:#FFE066;">${todayBp.twist.toUpperCase()}</span>
            </div>
            <div style="font-size:12px;color:#D6CEFA;margin-bottom:10px;">
                ${dailyDone ? `✅ Solved today in ${bestMoves ?? '-'} moves! Replay to improve your record.` : `Seed DAILY-${today.replace(/-/g, '')} • Same exact puzzle worldwide!`}
            </div>
        `;
        const playDaily = document.createElement('button');
        playDaily.innerText = dailyDone ? '↻ Replay Global Daily' : '⚡ Play Global Daily (+250 🪙)';
        playDaily.style.cssText = 'width:100%;padding:12px;border-radius:13px;border:none;font-weight:900;font-size:14px;background:linear-gradient(90deg,#00D2E6,#3890FF);color:#041226;cursor:pointer;';
        playDaily.onclick = () => {
            audioHaptics.playClick();
            close();
            hooks.onStartDailyChallenge();
        };
        dailyCard.appendChild(playDaily);
        body.appendChild(dailyCard);

        // Friend Seed Card
        const seedCard = document.createElement('div');
        seedCard.style.cssText = 'border-radius:18px;padding:13px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.14);';
        seedCard.innerHTML = '<div style="font-size:13px;font-weight:900;margin-bottom:8px;">🎯 Friend Seed Challenge</div>';
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:8px;';
        const input = document.createElement('input');
        input.type = 'text';
        input.placeholder = 'Enter seed (e.g. BSE-L12)';
        input.maxLength = 24;
        input.style.cssText = 'flex:1;padding:10px;border-radius:11px;border:1px solid rgba(255,255,255,0.2);background:rgba(0,0,0,0.35);color:#fff;font-size:13px;outline:none;';
        const goBtn = document.createElement('button');
        goBtn.innerText = 'Play';
        goBtn.style.cssText = 'padding:10px 16px;border-radius:11px;border:none;background:#9B1FE8;color:#fff;font-weight:900;font-size:13px;cursor:pointer;';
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
        const meta = hooks.getMeta();
        const theme = getActiveTheme(meta);

        const subRow = document.createElement('div');
        subRow.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;';
        const subs: Array<{ id: 'themes' | 'balls' | 'tubes'; label: string }> = [
            { id: 'themes', label: '🎨 Themes' },
            { id: 'balls', label: '🔮 Balls' },
            { id: 'tubes', label: '🧪 Tubes' },
        ];
        for (const s of subs) {
            const b = document.createElement('button');
            b.innerText = s.label;
            const active = labSubTab === s.id;
            b.style.cssText = `
                padding: 9px 6px; border-radius: 12px; font-weight: 800; font-size: 12px; cursor: pointer;
                border: 1px solid ${active ? '#3DF0FF' : 'rgba(255,255,255,0.14)'};
                background: ${active ? 'rgba(61,240,255,0.18)' : 'rgba(255,255,255,0.06)'};
                color: ${active ? '#3DF0FF' : '#D2C8F8'};
            `;
            b.onclick = () => {
                audioHaptics.playClick();
                labSubTab = s.id;
                renderAll();
            };
            subRow.appendChild(b);
        }
        body.appendChild(subRow);

        const grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px;';

        if (labSubTab === 'themes') {
            for (const item of STUDIO_THEMES) {
                const owned = meta.ownedThemes.includes(item.id);
                const equipped = meta.activeTheme === item.id;
                const tile = document.createElement('div');
                tile.style.cssText = `
                    border-radius: 16px; padding: 12px;
                    background: linear-gradient(155deg, ${item.bgTop}, ${item.bgBottom});
                    border: 2px solid ${equipped ? '#3DF0FF' : 'rgba(255,255,255,0.16)'};
                    display: flex; flex-direction: column; gap: 8px;
                `;
                tile.innerHTML = `
                    <div style="display:flex;align-items:center;justify-content:space-between;">
                        <span style="width:18px;height:18px;border-radius:999px;background:${item.accent};box-shadow:0 0 10px ${item.accent};"></span>
                        <span style="font-size:10px;font-weight:900;color:${equipped ? '#3DF0FF' : '#D0C6F5'};">${equipped ? 'ACTIVE' : owned ? 'OWNED' : `🪙 ${item.cost}`}</span>
                    </div>
                    <div style="font-size:13px;font-weight:900;">${item.name}</div>
                `;
                const act = document.createElement('button');
                act.innerText = equipped ? 'Equipped' : owned ? 'Equip' : `Buy ${item.cost}`;
                act.style.cssText = `
                    padding: 8px; border-radius: 10px; border: none; font-size: 12px; font-weight: 900; cursor: pointer;
                    background: ${equipped ? 'rgba(61,240,255,0.22)' : owned ? '#6C4BFF' : '#FFB703'};
                    color: ${equipped ? '#3DF0FF' : owned ? '#fff' : '#1B1100'};
                `;
                act.onclick = () => {
                    if (equipped) return;
                    if (owned) {
                        meta.activeTheme = item.id;
                        saveEvolutionMeta(meta);
                        audioHaptics.playClick();
                        hooks.onVisualConfigChanged();
                        renderAll();
                    } else if (hooks.getCoins() >= item.cost) {
                        hooks.addCoins(-item.cost);
                        meta.ownedThemes.push(item.id);
                        meta.activeTheme = item.id;
                        saveEvolutionMeta(meta);
                        audioHaptics.playTubeComplete();
                        hooks.onVisualConfigChanged();
                        hooks.onToast(`🎨 ${item.name} Unlocked!`);
                        renderAll();
                    } else {
                        audioHaptics.playError();
                        hooks.onToast(`Need ${item.cost - hooks.getCoins()} more coins!`);
                    }
                };
                tile.appendChild(act);
                grid.appendChild(tile);
            }
        } else if (labSubTab === 'balls') {
            for (const item of BALL_PACKS) {
                const owned = meta.ownedBallPacks.includes(item.id);
                const equipped = meta.activeBallPack === item.id;
                const tile = document.createElement('div');
                tile.style.cssText = `
                    border-radius: 16px; padding: 11px; background: rgba(255,255,255,0.06);
                    border: 2px solid ${equipped ? '#3DF0FF' : 'rgba(255,255,255,0.14)'};
                    display: flex; flex-direction: column; align-items: center; gap: 6px;
                `;
                const preview = document.createElement('canvas');
                renderLabPreviewCanvas(preview, 'ball', item, theme);
                tile.appendChild(preview);

                const titleEl = document.createElement('div');
                titleEl.style.cssText = 'font-size:13px;font-weight:900;text-align:center;';
                titleEl.innerText = item.name;
                tile.appendChild(titleEl);

                const act = document.createElement('button');
                act.innerText = equipped ? 'Equipped' : owned ? 'Equip' : `Buy 🪙 ${item.cost}`;
                act.style.cssText = `
                    width: 100%; padding: 8px; border-radius: 10px; border: none; font-size: 12px; font-weight: 900; cursor: pointer;
                    background: ${equipped ? 'rgba(61,240,255,0.22)' : owned ? '#6C4BFF' : '#FFB703'};
                    color: ${equipped ? '#3DF0FF' : owned ? '#fff' : '#1B1100'};
                `;
                act.onclick = () => {
                    if (equipped) return;
                    if (owned) {
                        meta.activeBallPack = item.id;
                        saveEvolutionMeta(meta);
                        audioHaptics.playClick();
                        hooks.onVisualConfigChanged();
                        renderAll();
                    } else if (hooks.getCoins() >= item.cost) {
                        hooks.addCoins(-item.cost);
                        meta.ownedBallPacks.push(item.id);
                        meta.activeBallPack = item.id;
                        saveEvolutionMeta(meta);
                        audioHaptics.playTubeComplete();
                        hooks.onVisualConfigChanged();
                        hooks.onToast(`🔮 ${item.name} Unlocked!`);
                        renderAll();
                    } else {
                        audioHaptics.playError();
                        hooks.onToast(`Need ${item.cost - hooks.getCoins()} more coins!`);
                    }
                };
                tile.appendChild(act);
                grid.appendChild(tile);
            }
        } else {
            for (const item of TUBE_STYLES) {
                const owned = meta.ownedTubeStyles.includes(item.id);
                const equipped = meta.activeTubeStyle === item.id;
                const tile = document.createElement('div');
                tile.style.cssText = `
                    border-radius: 16px; padding: 11px; background: rgba(255,255,255,0.06);
                    border: 2px solid ${equipped ? '#3DF0FF' : 'rgba(255,255,255,0.14)'};
                    display: flex; flex-direction: column; align-items: center; gap: 6px;
                `;
                const preview = document.createElement('canvas');
                renderLabPreviewCanvas(preview, 'tube', item, theme);
                tile.appendChild(preview);

                const titleEl = document.createElement('div');
                titleEl.style.cssText = 'font-size:13px;font-weight:900;text-align:center;';
                titleEl.innerText = item.name;
                tile.appendChild(titleEl);

                const act = document.createElement('button');
                act.innerText = equipped ? 'Equipped' : owned ? 'Equip' : `Buy 🪙 ${item.cost}`;
                act.style.cssText = `
                    width: 100%; padding: 8px; border-radius: 10px; border: none; font-size: 12px; font-weight: 900; cursor: pointer;
                    background: ${equipped ? 'rgba(61,240,255,0.22)' : owned ? '#6C4BFF' : '#FFB703'};
                    color: ${equipped ? '#3DF0FF' : owned ? '#fff' : '#1B1100'};
                `;
                act.onclick = () => {
                    if (equipped) return;
                    if (owned) {
                        meta.activeTubeStyle = item.id;
                        saveEvolutionMeta(meta);
                        audioHaptics.playClick();
                        hooks.onVisualConfigChanged();
                        renderAll();
                    } else if (hooks.getCoins() >= item.cost) {
                        hooks.addCoins(-item.cost);
                        meta.ownedTubeStyles.push(item.id);
                        meta.activeTubeStyle = item.id;
                        saveEvolutionMeta(meta);
                        audioHaptics.playTubeComplete();
                        hooks.onVisualConfigChanged();
                        hooks.onToast(`🧪 ${item.name} Unlocked!`);
                        renderAll();
                    } else {
                        audioHaptics.playError();
                        hooks.onToast(`Need ${item.cost - hooks.getCoins()} more coins!`);
                    }
                };
                tile.appendChild(act);
                grid.appendChild(tile);
            }
        }

        body.appendChild(grid);
    }

    function renderAll(): void {
        const meta = hooks.getMeta();
        const theme = getActiveTheme(meta);
        const rank = getMasteryRank(hooks.getHighestUnlockedLevel());

        overlay.style.background = `linear-gradient(180deg, ${theme.bgTop} 0%, ${theme.bgMid} 55%, ${theme.bgBottom} 100%)`;
        rankChip.innerText = `${rank.badge} ${rank.title} • Lv ${hooks.getHighestUnlockedLevel()}`;
        coinChip.innerText = `🪙 ${hooks.getCoins()}`;

        const dailyUnclaimed = canClaimDailyStreak(meta);
        const chestReady = meta.starChestProgress >= STAR_CHEST_TARGET;

        tabButtons.forEach(({ btn, dot }, id) => {
            const active = id === currentTab;
            btn.style.background = active ? 'rgba(61,240,255,0.16)' : 'transparent';
            btn.style.borderColor = active ? 'rgba(61,240,255,0.42)' : 'transparent';
            btn.style.color = active ? '#3DF0FF' : '#A99DD8';

            if (id === 'daily') dot.style.display = dailyUnclaimed ? 'block' : 'none';
            else if (id === 'home') dot.style.display = chestReady ? 'block' : 'none';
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
        renderAll();
        overlay.style.display = 'flex';
    }

    function close(): void {
        overlay.style.display = 'none';
    }

    function isOpen(): boolean {
        return overlay.style.display !== 'none';
    }

    return {
        open,
        close,
        isOpen,
        refresh: () => {
            if (isOpen()) renderAll();
        },
    };
}
