import {
    BALL_PACKS,
    STREAK_REWARDS,
    STUDIO_THEMES,
    TUBE_STYLES,
    canClaimDailyStreak,
    claimDailyStreak,
    getMasteryRank,
    saveEvolutionMeta,
    type EvolutionMetaState,
} from './evolutionEngine';
import { getTodayDateKey } from './generator';
import { audioHaptics } from './audioHaptics';
import { AD_TEST_MODE, openPrivacyConsentOptions } from './adShield';

export interface ModalHostHooks {
    getCoins: () => number;
    addCoins: (delta: number) => void;
    getHighestLevel: () => number;
    getMeta: () => EvolutionMetaState;
    onVisualConfigChanged: () => void;
    onStartDailyChallenge: () => void;
    onStartCustomSeed: (seedText: string) => void;
    onToast: (msg: string) => void;
    onWatchDoubleStreakAd: (bonusCoins: number) => void;
    onRescueTube: () => void;
    onRescueUndo: () => void;
    onRestartLevel: () => void;
}

function createBackdrop(id: string): HTMLDivElement {
    const existing = document.getElementById(id);
    if (existing) existing.remove();
    const el = document.createElement('div');
    el.id = id;
    el.style.cssText = `
        position: fixed; inset: 0; z-index: 9990;
        background: rgba(8, 5, 22, 0.82);
        backdrop-filter: blur(8px);
        display: flex; align-items: center; justify-content: center;
        padding: 16px; box-sizing: border-box;
        font-family: system-ui, -apple-system, sans-serif;
    `;
    el.addEventListener('click', (e) => {
        if (e.target === el) {
            audioHaptics.playClick();
            el.remove();
        }
    });
    return el;
}

function createCard(maxWidth: number = 380): HTMLDivElement {
    const card = document.createElement('div');
    card.style.cssText = `
        width: 100%; max-width: ${maxWidth}px; max-height: 84vh;
        overflow-y: auto; border-radius: 22px; padding: 18px;
        background: linear-gradient(160deg, #1E1348 0%, #110B2B 100%);
        border: 1px solid rgba(145, 125, 255, 0.38);
        box-shadow: 0 20px 50px rgba(0,0,0,0.65);
        color: #FFFFFF; box-sizing: border-box;
    `;
    return card;
}

function createHeader(title: string, subtitle: string, onClose: () => void): HTMLDivElement {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:14px;';
    const left = document.createElement('div');
    left.innerHTML = `
        <div style="font-size:19px;font-weight:900;letter-spacing:0.2px;">${title}</div>
        <div style="font-size:12px;color:#B8ACE8;margin-top:2px;">${subtitle}</div>
    `;
    const closeBtn = document.createElement('button');
    closeBtn.innerText = '✕';
    closeBtn.style.cssText = `
        width:34px;height:34px;border-radius:12px;border:1px solid rgba(255,255,255,0.18);
        background:rgba(255,255,255,0.08);color:#fff;font-size:15px;font-weight:800;cursor:pointer;
    `;
    closeBtn.onclick = () => {
        audioHaptics.playClick();
        onClose();
    };
    row.append(left, closeBtn);
    return row;
}

export function openEvolutionLabShop(hooks: ModalHostHooks): void {
    const backdrop = createBackdrop('bse-lab-shop-modal');
    const card = createCard(400);
    let activeTab: 'themes' | 'balls' | 'tubes' = 'themes';

    const renderContent = () => {
        card.innerHTML = '';
        const meta = hooks.getMeta();
        const coins = hooks.getCoins();
        const rank = getMasteryRank(hooks.getHighestLevel());

        card.appendChild(
            createHeader(
                '🧪 Evolution Lab',
                `${rank.badge} ${rank.title} • Balance: 🪙 ${coins}`,
                () => backdrop.remove()
            )
        );

        const tabsRow = document.createElement('div');
        tabsRow.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;';
        const tabs: Array<{ id: 'themes' | 'balls' | 'tubes'; label: string }> = [
            { id: 'themes', label: '🎨 Themes' },
            { id: 'balls', label: '🔮 Balls' },
            { id: 'tubes', label: '🧪 Tubes' },
        ];

        for (const t of tabs) {
            const btn = document.createElement('button');
            btn.innerText = t.label;
            const selected = activeTab === t.id;
            btn.style.cssText = `
                padding:9px 6px;border-radius:12px;font-weight:800;font-size:12px;cursor:pointer;
                border:1px solid ${selected ? '#3DF0FF' : 'rgba(255,255,255,0.14)'};
                background:${selected ? 'rgba(61,240,255,0.18)' : 'rgba(255,255,255,0.06)'};
                color:${selected ? '#3DF0FF' : '#D2C8F8'};
            `;
            btn.onclick = () => {
                audioHaptics.playClick();
                activeTab = t.id;
                renderContent();
            };
            tabsRow.appendChild(btn);
        }
        card.appendChild(tabsRow);

        const list = document.createElement('div');
        list.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px;';

        if (activeTab === 'themes') {
            for (const item of STUDIO_THEMES) {
                const owned = meta.ownedThemes.includes(item.id);
                const equipped = meta.activeTheme === item.id;
                const tile = document.createElement('div');
                tile.style.cssText = `
                    border-radius:16px;padding:12px;
                    background:linear-gradient(155deg, ${item.bgTop}, ${item.bgBottom});
                    border:2px solid ${equipped ? '#3DF0FF' : 'rgba(255,255,255,0.16)'};
                    display:flex;flex-direction:column;gap:8px;
                `;
                tile.innerHTML = `
                    <div style="display:flex;align-items:center;justify-content:space-between;">
                        <span style="width:18px;height:18px;border-radius:999px;background:${item.accent};display:inline-block;box-shadow:0 0 10px ${item.accent};"></span>
                        <span style="font-size:11px;font-weight:800;color:${equipped ? '#3DF0FF' : '#D0C6F5'};">${equipped ? 'ACTIVE' : owned ? 'OWNED' : `🪙 ${item.cost}`}</span>
                    </div>
                    <div style="font-size:13px;font-weight:800;">${item.name}</div>
                `;
                const act = document.createElement('button');
                act.innerText = equipped ? 'Equipped' : owned ? 'Equip' : `Buy ${item.cost}`;
                act.style.cssText = `
                    padding:7px;border-radius:10px;border:none;font-size:12px;font-weight:800;cursor:pointer;
                    background:${equipped ? 'rgba(61,240,255,0.22)' : owned ? '#6C4BFF' : '#FFB703'};
                    color:${equipped ? '#3DF0FF' : owned ? '#FFFFFF' : '#1B1100'};
                `;
                act.onclick = () => {
                    if (equipped) return;
                    if (owned) {
                        meta.activeTheme = item.id;
                        saveEvolutionMeta(meta);
                        audioHaptics.playClick();
                        hooks.onVisualConfigChanged();
                        renderContent();
                    } else if (hooks.getCoins() >= item.cost) {
                        hooks.addCoins(-item.cost);
                        meta.ownedThemes.push(item.id);
                        meta.activeTheme = item.id;
                        saveEvolutionMeta(meta);
                        audioHaptics.playTubeComplete();
                        hooks.onVisualConfigChanged();
                        hooks.onToast(`🎨 ${item.name} Unlocked!`);
                        renderContent();
                    } else {
                        audioHaptics.playError();
                        hooks.onToast(`Need ${item.cost - hooks.getCoins()} more coins!`);
                    }
                };
                tile.appendChild(act);
                list.appendChild(tile);
            }
        } else if (activeTab === 'balls') {
            for (const item of BALL_PACKS) {
                const owned = meta.ownedBallPacks.includes(item.id);
                const equipped = meta.activeBallPack === item.id;
                const tile = document.createElement('div');
                tile.style.cssText = `
                    border-radius:16px;padding:12px;background:rgba(255,255,255,0.06);
                    border:2px solid ${equipped ? '#3DF0FF' : 'rgba(255,255,255,0.14)'};
                    display:flex;flex-direction:column;gap:8px;
                `;
                tile.innerHTML = `
                    <div style="font-size:13px;font-weight:800;">${item.name}</div>
                    <div style="font-size:11px;color:#B8ACE8;">${equipped ? 'ACTIVE' : owned ? 'OWNED' : `🪙 ${item.cost}`}</div>
                `;
                const act = document.createElement('button');
                act.innerText = equipped ? 'Equipped' : owned ? 'Equip' : `Buy ${item.cost}`;
                act.style.cssText = `
                    padding:7px;border-radius:10px;border:none;font-size:12px;font-weight:800;cursor:pointer;
                    background:${equipped ? 'rgba(61,240,255,0.22)' : owned ? '#6C4BFF' : '#FFB703'};
                    color:${equipped ? '#3DF0FF' : owned ? '#FFFFFF' : '#1B1100'};
                `;
                act.onclick = () => {
                    if (equipped) return;
                    if (owned) {
                        meta.activeBallPack = item.id;
                        saveEvolutionMeta(meta);
                        audioHaptics.playClick();
                        hooks.onVisualConfigChanged();
                        renderContent();
                    } else if (hooks.getCoins() >= item.cost) {
                        hooks.addCoins(-item.cost);
                        meta.ownedBallPacks.push(item.id);
                        meta.activeBallPack = item.id;
                        saveEvolutionMeta(meta);
                        audioHaptics.playTubeComplete();
                        hooks.onVisualConfigChanged();
                        hooks.onToast(`🔮 ${item.name} Unlocked!`);
                        renderContent();
                    } else {
                        audioHaptics.playError();
                        hooks.onToast(`Need ${item.cost - hooks.getCoins()} more coins!`);
                    }
                };
                tile.appendChild(act);
                list.appendChild(tile);
            }
        } else {
            for (const item of TUBE_STYLES) {
                const owned = meta.ownedTubeStyles.includes(item.id);
                const equipped = meta.activeTubeStyle === item.id;
                const tile = document.createElement('div');
                tile.style.cssText = `
                    border-radius:16px;padding:12px;background:rgba(255,255,255,0.06);
                    border:2px solid ${equipped ? '#3DF0FF' : 'rgba(255,255,255,0.14)'};
                    display:flex;flex-direction:column;gap:8px;
                `;
                tile.innerHTML = `
                    <div style="font-size:13px;font-weight:800;">${item.name}</div>
                    <div style="font-size:11px;color:#B8ACE8;">${equipped ? 'ACTIVE' : owned ? 'OWNED' : `🪙 ${item.cost}`}</div>
                `;
                const act = document.createElement('button');
                act.innerText = equipped ? 'Equipped' : owned ? 'Equip' : `Buy ${item.cost}`;
                act.style.cssText = `
                    padding:7px;border-radius:10px;border:none;font-size:12px;font-weight:800;cursor:pointer;
                    background:${equipped ? 'rgba(61,240,255,0.22)' : owned ? '#6C4BFF' : '#FFB703'};
                    color:${equipped ? '#3DF0FF' : owned ? '#FFFFFF' : '#1B1100'};
                `;
                act.onclick = () => {
                    if (equipped) return;
                    if (owned) {
                        meta.activeTubeStyle = item.id;
                        saveEvolutionMeta(meta);
                        audioHaptics.playClick();
                        hooks.onVisualConfigChanged();
                        renderContent();
                    } else if (hooks.getCoins() >= item.cost) {
                        hooks.addCoins(-item.cost);
                        meta.ownedTubeStyles.push(item.id);
                        meta.activeTubeStyle = item.id;
                        saveEvolutionMeta(meta);
                        audioHaptics.playTubeComplete();
                        hooks.onVisualConfigChanged();
                        hooks.onToast(`🧪 ${item.name} Unlocked!`);
                        renderContent();
                    } else {
                        audioHaptics.playError();
                        hooks.onToast(`Need ${item.cost - hooks.getCoins()} more coins!`);
                    }
                };
                tile.appendChild(act);
                list.appendChild(tile);
            }
        }

        card.appendChild(list);
    };

    renderContent();
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
}

export function openDailyAndStreakHub(hooks: ModalHostHooks): void {
    const backdrop = createBackdrop('bse-daily-hub-modal');
    const card = createCard(390);
    const meta = hooks.getMeta();
    const today = getTodayDateKey();
    const canClaim = canClaimDailyStreak(meta, today);
    const dailyDone = meta.dailyCompletedDates.includes(today);
    const bestMoves = meta.bestDailyMoves[today];

    card.appendChild(
        createHeader(
            '🔥 Daily Challenge & Streak',
            `Global Seed: DAILY-${today.replace(/-/g, '')}`,
            () => backdrop.remove()
        )
    );

    // 7-Day Streak Grid
    const streakBox = document.createElement('div');
    streakBox.style.cssText = 'background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.14);border-radius:16px;padding:12px;margin-bottom:14px;';
    streakBox.innerHTML = `<div style="font-size:13px;font-weight:800;margin-bottom:8px;">🎁 7-Day Login Chest (Streak: Day ${meta.streakDays})</div>`;

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:10px;';
    STREAK_REWARDS.forEach((amt, idx) => {
        const day = idx + 1;
        const done = day <= meta.streakDays;
        const cell = document.createElement('div');
        cell.style.cssText = `
            padding:7px 4px;border-radius:10px;text-align:center;font-size:11px;font-weight:800;
            background:${done ? 'rgba(82,255,168,0.2)' : 'rgba(255,255,255,0.05)'};
            border:1px solid ${done ? '#52FFA8' : 'rgba(255,255,255,0.12)'};
            color:${done ? '#52FFA8' : '#E5DCFF'};
        `;
        cell.innerHTML = `D${day}<br/>🪙${amt}`;
        grid.appendChild(cell);
    });
    streakBox.appendChild(grid);

    const claimBtn = document.createElement('button');
    claimBtn.innerText = canClaim ? 'Claim Today’s Reward' : '✅ Today’s Chest Claimed';
    claimBtn.disabled = !canClaim;
    claimBtn.style.cssText = `
        width:100%;padding:10px;border-radius:12px;border:none;font-weight:900;font-size:13px;cursor:${canClaim ? 'pointer' : 'default'};
        background:${canClaim ? 'linear-gradient(90deg,#FFB703,#FB8500)' : 'rgba(255,255,255,0.1)'};
        color:${canClaim ? '#1B1100' : '#9B90C8'};
    `;
    claimBtn.onclick = () => {
        const res = claimDailyStreak(meta, today);
        if (res.claimed) {
            hooks.addCoins(res.reward);
            audioHaptics.playWin(false);
            hooks.onToast(`🎁 Day ${res.dayNumber} Chest: +${res.reward} Coins!`);
            claimBtn.innerText = `✅ Claimed +${res.reward} Coins`;
            claimBtn.disabled = true;

            const doubleBtn = document.createElement('button');
            doubleBtn.innerText = `🎬 Watch Ad for +${res.reward} Bonus (2x)`;
            doubleBtn.style.cssText = 'width:100%;margin-top:8px;padding:10px;border-radius:12px;border:none;font-weight:800;font-size:12px;background:#6C4BFF;color:#fff;cursor:pointer;';
            doubleBtn.onclick = () => {
                doubleBtn.remove();
                hooks.onWatchDoubleStreakAd(res.reward);
            };
            streakBox.appendChild(doubleBtn);
        }
    };
    streakBox.appendChild(claimBtn);
    card.appendChild(streakBox);

    // Daily Global Puzzle Section
    const dailyBox = document.createElement('div');
    dailyBox.style.cssText = 'background:rgba(61,240,255,0.08);border:1px solid rgba(61,240,255,0.3);border-radius:16px;padding:12px;margin-bottom:14px;';
    dailyBox.innerHTML = `
        <div style="font-size:14px;font-weight:900;color:#3DF0FF;">🌍 Today’s Global Puzzle</div>
        <div style="font-size:12px;color:#D6CEFA;margin:4px 0 10px;">
            ${dailyDone ? `✅ Solved today in ${bestMoves ?? '-'} moves! Replay to beat your record.` : 'Everyone worldwide gets the exact same trap today. Beat it & share your seed!'}
        </div>
    `;
    const playDailyBtn = document.createElement('button');
    playDailyBtn.innerText = dailyDone ? 'Replay Global Daily' : '⚡ Play Global Daily (+250 🪙)';
    playDailyBtn.style.cssText = 'width:100%;padding:11px;border-radius:12px;border:none;font-weight:900;font-size:13px;background:linear-gradient(90deg,#00D2E6,#3890FF);color:#061126;cursor:pointer;';
    playDailyBtn.onclick = () => {
        audioHaptics.playClick();
        backdrop.remove();
        hooks.onStartDailyChallenge();
    };
    dailyBox.appendChild(playDailyBtn);
    card.appendChild(dailyBox);

    // Custom Friend Seed Challenge
    const seedBox = document.createElement('div');
    seedBox.style.cssText = 'background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.14);border-radius:16px;padding:12px;';
    seedBox.innerHTML = '<div style="font-size:13px;font-weight:800;margin-bottom:8px;">🎯 Friend Seed Challenge</div>';
    const seedRow = document.createElement('div');
    seedRow.style.cssText = 'display:flex;gap:8px;';
    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Enter seed (e.g. BSE-L12)';
    input.maxLength = 24;
    input.style.cssText = 'flex:1;padding:9px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(0,0,0,0.35);color:#fff;font-size:13px;outline:none;';
    const goBtn = document.createElement('button');
    goBtn.innerText = 'Play';
    goBtn.style.cssText = 'padding:9px 14px;border-radius:10px;border:none;background:#9B1FE8;color:#fff;font-weight:800;font-size:13px;cursor:pointer;';
    goBtn.onclick = () => {
        const clean = input.value.replace(/[^a-zA-Z0-9_-]/g, '').trim();
        if (!clean) {
            audioHaptics.playError();
            hooks.onToast('Enter a valid seed code first');
            return;
        }
        audioHaptics.playClick();
        backdrop.remove();
        hooks.onStartCustomSeed(clean);
    };
    seedRow.append(input, goBtn);
    seedBox.appendChild(seedRow);
    card.appendChild(seedBox);

    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
}

export function openDeadlockRescueModal(reason: 'deadlock' | 'bomb', hooks: ModalHostHooks): void {
    const backdrop = createBackdrop('bse-rescue-modal');
    const card = createCard(350);

    const title = reason === 'bomb' ? '💣 Bomb Countdown Expired!' : '⚠️ No Moves Left!';
    const subtitle = reason === 'bomb'
        ? 'Defuse the bomb color before the counter reaches 0.'
        : 'Save your streak right now without restarting the level.';

    card.appendChild(createHeader(title, subtitle, () => backdrop.remove()));

    const tubeBtn = document.createElement('button');
    tubeBtn.innerText = '🎬 Watch Ad: +1 Free Extra Tube';
    tubeBtn.style.cssText = 'width:100%;padding:12px;border-radius:14px;border:none;margin-bottom:9px;font-weight:900;font-size:13px;background:linear-gradient(90deg,#00E5A0,#00C853);color:#042412;cursor:pointer;';
    tubeBtn.onclick = () => {
        audioHaptics.playClick();
        backdrop.remove();
        hooks.onRescueTube();
    };

    const undoBtn = document.createElement('button');
    undoBtn.innerText = '🎬 Watch Ad: +3 Free Undos';
    undoBtn.style.cssText = 'width:100%;padding:12px;border-radius:14px;border:none;margin-bottom:9px;font-weight:800;font-size:13px;background:#6C4BFF;color:#fff;cursor:pointer;';
    undoBtn.onclick = () => {
        audioHaptics.playClick();
        backdrop.remove();
        hooks.onRescueUndo();
    };

    const restartBtn = document.createElement('button');
    restartBtn.innerText = '🔄 Restart Level';
    restartBtn.style.cssText = 'width:100%;padding:11px;border-radius:14px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#E5DCFF;font-weight:800;font-size:13px;cursor:pointer;';
    restartBtn.onclick = () => {
        audioHaptics.playClick();
        backdrop.remove();
        hooks.onRestartLevel();
    };

    if (reason === 'deadlock') {
        card.appendChild(tubeBtn);
    }
    card.append(undoBtn, restartBtn);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
}

export function openSettingsModal(hooks: ModalHostHooks): void {
    const backdrop = createBackdrop('bse-settings-modal');
    const card = createCard(360);
    const meta = hooks.getMeta();

    const makeToggleRow = (label: string, getVal: () => boolean, onToggle: () => void) => {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:11px 12px;border-radius:14px;background:rgba(255,255,255,0.06);margin-bottom:8px;';
        const lbl = document.createElement('span');
        lbl.innerText = label;
        lbl.style.cssText = 'font-size:13px;font-weight:800;';
        const btn = document.createElement('button');
        const sync = () => {
            const on = getVal();
            btn.innerText = on ? 'ON' : 'OFF';
            btn.style.cssText = `
                min-width:58px;padding:6px 12px;border-radius:999px;border:none;font-weight:900;font-size:12px;cursor:pointer;
                background:${on ? '#00E5A0' : 'rgba(255,255,255,0.16)'};
                color:${on ? '#042412' : '#D5CEF2'};
            `;
        };
        sync();
        btn.onclick = () => {
            onToggle();
            sync();
        };
        row.append(lbl, btn);
        return row;
    };

    card.appendChild(
        createHeader(
            '⚙️ Settings & Accessibility',
            AD_TEST_MODE ? 'Build Mode: Closed Testing (Test Ads Active)' : 'Build Mode: Production',
            () => backdrop.remove()
        )
    );

    card.appendChild(
        makeToggleRow('🔊 ASMR Glass Audio', () => audioHaptics.isSoundEnabled(), () => {
            audioHaptics.toggleSound();
        })
    );
    card.appendChild(
        makeToggleRow('📳 Tactile Haptics', () => audioHaptics.isHapticsEnabled(), () => {
            audioHaptics.toggleHaptics();
        })
    );
    card.appendChild(
        makeToggleRow('👁️ Colorblind Symbols (▲●★)', () => meta.colorblindMode, () => {
            meta.colorblindMode = !meta.colorblindMode;
            saveEvolutionMeta(meta);
            audioHaptics.playClick();
            hooks.onVisualConfigChanged();
        })
    );

    const privacyBtn = document.createElement('button');
    privacyBtn.innerText = '🛡️ Manage Ad Privacy & Consent';
    privacyBtn.style.cssText = 'width:100%;margin-top:6px;padding:11px;border-radius:12px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font-weight:800;font-size:12px;cursor:pointer;';
    privacyBtn.onclick = async () => {
        audioHaptics.playClick();
        const opened = await openPrivacyConsentOptions();
        if (!opened) {
            hooks.onToast('Privacy consent is already up to date for your region.');
        }
    };
    card.appendChild(privacyBtn);

    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
}
