import {
    DAILY_QUESTS,
    LUCKY_WHEEL_SLICES,
    claimDailyQuest,
    ensureTodayQuests,
    getGlobalLeagueStandings,
    getWheelStatus,
    recordWheelSpinUsed,
    saveEvolutionMeta,
    type EvolutionMetaState,
    type WheelSlice,
} from './evolutionEngine';
import { audioHaptics } from './audioHaptics';
import { AD_TEST_MODE, openPrivacyConsentOptions } from './adShield';
import { svgIcon } from './v2Icons';

export interface RescueModalHooks {
    onRescueTube: () => void;
    onRescueUndo: () => void;
    onRestartLevel: () => void;
}

export interface SettingsModalHooks {
    getMeta: () => EvolutionMetaState;
    onVisualConfigChanged: () => void;
    onToast: (msg: string) => void;
    onRequestResetCampaign?: () => void;
}

export interface ConfirmModalOptions {
    id?: string;
    titleHtml: string;
    message: string;
    confirmLabelHtml: string;
    confirmColor?: string;
    altLabelHtml?: string;
    onConfirm: () => void;
    onAlt?: () => void;
}

export interface InteractiveChestOptions {
    title: string;
    subtitle: string;
    rewardCoins: number;
    bonusMagnets?: number;
    onClaimed: () => void;
    onDoubleCoinsAd?: (extraCoins: number) => void;
}

function createBackdrop(id: string): HTMLDivElement {
    const existing = document.getElementById(id);
    if (existing) existing.remove();
    const el = document.createElement('div');
    el.id = id;
    el.style.cssText = `
        position: fixed; inset: 0; z-index: 9990;
        background: rgba(6, 3, 18, 0.86);
        backdrop-filter: blur(10px);
        display: flex; align-items: center; justify-content: center;
        padding: 16px; box-sizing: border-box;
        font-family: 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif;
    `;
    el.addEventListener('click', (e) => {
        if (e.target === el) {
            audioHaptics.playClick();
            el.remove();
        }
    });
    return el;
}

function createCard(maxWidth: number = 365, gold: boolean = false): HTMLDivElement {
    const card = document.createElement('div');
    card.className = gold ? 'bse-panel-gold' : 'bse-panel-3d';
    card.style.cssText = `
        width: 100%; max-width: ${maxWidth}px; max-height: 84vh;
        overflow-y: auto; border-radius: 26px; padding: 18px;
        color: #FFFFFF; box-sizing: border-box;
    `;
    return card;
}

function createHeader(titleHtml: string, subtitle: string, onClose: () => void): HTMLDivElement {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:14px;';
    const left = document.createElement('div');
    left.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;font-size:18px;font-weight:900;letter-spacing:0.2px;">${titleHtml}</div>
        <div style="font-size:11.5px;color:#C4B8F0;margin-top:3px;">${subtitle}</div>
    `;
    const closeBtn = document.createElement('button');
    closeBtn.innerText = '✕';
    closeBtn.style.cssText = `
        width:34px;height:34px;border-radius:12px;border:1.5px solid rgba(255,255,255,0.2);
        background:rgba(255,255,255,0.1);color:#fff;font-size:15px;font-weight:900;cursor:pointer;flex-shrink:0;
    `;
    closeBtn.onclick = () => {
        audioHaptics.playClick();
        onClose();
    };
    row.append(left, closeBtn);
    return row;
}

export function openInteractiveChestModal(opts: InteractiveChestOptions): void {
    const backdrop = createBackdrop('bse-interactive-chest-modal');
    const card = createCard(350, true);
    card.style.textAlign = 'center';

    let opened = false;
    const magnets = opts.bonusMagnets ?? 0;

    const renderPhase = () => {
        card.innerHTML = '';
        if (!opened) {
            card.innerHTML = `
                <div class="bse-ribbon-title" style="font-size:12px;margin-bottom:12px;">${svgIcon('chest', 15)} ${opts.title}</div>
                <div style="font-size:12px;color:#FFEBC2;margin-bottom:16px;">${opts.subtitle}</div>
                <div id="bseChestTapTarget" class="bse-chest-shake" style="width:116px;height:116px;margin:6px auto 16px;border-radius:28px;background:radial-gradient(circle,rgba(255,214,102,0.34) 0%,rgba(255,140,0,0.08) 70%);border:2px solid rgba(255,224,102,0.65);display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 0 34px rgba(255,196,0,0.45);">
                    ${svgIcon('chest', 68)}
                </div>
                <button id="bseCrackChestBtn" class="bse-btn-3d-gold bse-sheen" style="width:100%;padding:13px;border-radius:15px;font-size:15px;font-weight:900;cursor:pointer;">TAP TO OPEN CHEST!</button>
            `;
            const crackOpen = () => {
                if (opened) return;
                opened = true;
                audioHaptics.playWin(true);
                opts.onClaimed();
                renderPhase();
            };
            card.querySelector('#bseChestTapTarget')?.addEventListener('click', crackOpen);
            card.querySelector('#bseCrackChestBtn')?.addEventListener('click', crackOpen);
        } else {
            card.innerHTML = `
                <div class="bse-ribbon-title" style="font-size:12px;margin-bottom:10px;">${svgIcon('crown', 15)} TREASURE UNLOCKED!</div>
                <div style="display:grid;grid-template-columns:${magnets > 0 ? '1fr 1fr' : '1fr'};gap:12px;margin:14px 0 16px;">
                    <div class="bse-reward-pop" style="padding:13px 8px;border-radius:16px;background:rgba(0,0,0,0.36);border:1.5px solid rgba(255,214,102,0.58);display:flex;flex-direction:column;align-items:center;gap:5px;">
                        ${svgIcon('coin', 32)}
                        <div class="bse-display" style="font-size:19px;font-weight:700;color:#FFE680;">+${opts.rewardCoins}</div>
                        <div style="font-size:10px;color:#E6D4B8;">Coins</div>
                    </div>
                    ${magnets > 0 ? `
                    <div class="bse-reward-pop" style="animation-delay:0.14s;padding:13px 8px;border-radius:16px;background:rgba(0,0,0,0.36);border:1.5px solid rgba(255,90,241,0.62);display:flex;flex-direction:column;align-items:center;gap:5px;">
                        ${svgIcon('magnet', 32, 'color:#FF6BF3;')}
                        <div class="bse-display" style="font-size:19px;font-weight:700;color:#FF8CF5;">+${magnets}</div>
                        <div style="font-size:10px;color:#E6D4B8;">Color Magnet</div>
                    </div>` : ''}
                </div>
                ${opts.onDoubleCoinsAd ? `<button id="bseChestDoubleBtn" class="bse-btn-3d-purple bse-sheen" style="width:100%;padding:11px;border-radius:14px;margin-bottom:9px;display:flex;align-items:center;justify-content:center;gap:6px;font-size:13px;font-weight:900;cursor:pointer;">${svgIcon('video', 15)} Watch Ad: +${opts.rewardCoins} Bonus Coins (2x)</button>` : ''}
                <button id="bseChestDoneBtn" class="bse-btn-3d-green" style="width:100%;padding:12px;border-radius:14px;font-size:14px;font-weight:900;cursor:pointer;">AWESOME!</button>
            `;
            card.querySelector('#bseChestDoubleBtn')?.addEventListener('click', () => {
                const cb = opts.onDoubleCoinsAd;
                backdrop.remove();
                if (cb) cb(opts.rewardCoins);
            });
            card.querySelector('#bseChestDoneBtn')?.addEventListener('click', () => {
                audioHaptics.playClick();
                backdrop.remove();
            });
        }
    };

    renderPhase();
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
}

export function openGlobalLeagueModal(meta: EvolutionMetaState, highestLevel: number): void {
    const backdrop = createBackdrop('bse-league-modal');
    const card = createCard(380);
    const league = getGlobalLeagueStandings(meta, highestLevel);

    card.appendChild(
        createHeader(
            `${svgIcon('trophy', 22)} ${league.leagueName}`,
            league.nextRivalName
                ? `Rank #${league.playerRank} • Earn ${league.trophiesToNext} more trophies to pass ${league.nextRivalName}`
                : `Rank #1 Champion • ${league.playerTrophies} Trophies!`,
            () => backdrop.remove()
        )
    );

    const hintBar = document.createElement('div');
    hintBar.style.cssText = 'font-size:10.5px;font-weight:800;color:#8CF6FF;background:rgba(61,240,255,0.1);border:1px solid rgba(61,240,255,0.28);border-radius:12px;padding:7px 10px;margin-bottom:10px;text-align:center;';
    hintBar.innerText = 'Earn Trophies: +10 per Star • +5 per Win • +40 per Global Daily';
    card.appendChild(hintBar);

    const list = document.createElement('div');
    list.style.cssText = 'display:flex;flex-direction:column;gap:6px;';

    for (const row of league.entries) {
        const el = document.createElement('div');
        const medal = row.rank === 1 ? '#FFD000' : row.rank === 2 ? '#E2E8F0' : row.rank === 3 ? '#F59E0B' : '#9B90C8';
        el.style.cssText = `
            display: flex; align-items: center; justify-content: space-between; gap: 8px;
            padding: 8px 11px; border-radius: 13px;
            background: ${row.isPlayer ? 'linear-gradient(90deg, rgba(61,240,255,0.24), rgba(130,80,255,0.24))' : 'rgba(255,255,255,0.05)'};
            border: 1.5px solid ${row.isPlayer ? '#3DF0FF' : 'rgba(255,255,255,0.09)'};
        `;
        el.innerHTML = `
            <div style="display:flex;align-items:center;gap:9px;">
                <span style="min-width:24px;font-size:13px;font-weight:900;color:${medal};">#${row.rank}</span>
                <span style="font-size:10px;font-weight:900;padding:2px 6px;border-radius:6px;background:rgba(0,0,0,0.35);color:#C8BCFF;">${row.country}</span>
                <span style="font-size:13px;font-weight:900;color:${row.isPlayer ? '#3DF0FF' : '#FFFFFF'};">${row.name}</span>
            </div>
            <div style="display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:900;color:#FFE066;">
                ${svgIcon('trophy', 13)} ${row.trophies}
            </div>
        `;
        list.appendChild(el);
    }

    card.appendChild(list);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
}

export function openConfirmModal(opts: ConfirmModalOptions): void {
    const backdrop = createBackdrop(opts.id || 'bse-confirm-modal');
    const card = createCard(345);

    const titleEl = document.createElement('div');
    titleEl.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:8px;font-size:18px;font-weight:900;margin-bottom:7px;';
    titleEl.innerHTML = opts.titleHtml;

    const msgEl = document.createElement('p');
    msgEl.style.cssText = 'font-size:12px;color:#C8BCFF;margin-bottom:16px;text-align:center;line-height:1.45;';
    msgEl.innerText = opts.message;

    const confirmBtn = document.createElement('button');
    if (!opts.confirmColor) confirmBtn.className = 'bse-btn-3d-gold';
    confirmBtn.innerHTML = opts.confirmLabelHtml;
    confirmBtn.style.cssText = `
        width:100%;padding:12px;border-radius:13px;border:none;margin-bottom:9px;
        display:flex;align-items:center;justify-content:center;gap:6px;
        ${opts.confirmColor ? `background:${opts.confirmColor};color:#FFFFFF;` : ''}
        font-size:13px;font-weight:900;cursor:pointer;
    `;
    confirmBtn.onclick = () => {
        audioHaptics.playClick();
        backdrop.remove();
        opts.onConfirm();
    };

    card.append(titleEl, msgEl, confirmBtn);

    if (opts.altLabelHtml && opts.onAlt) {
        const altBtn = document.createElement('button');
        altBtn.className = 'bse-btn-3d-green';
        altBtn.innerHTML = opts.altLabelHtml;
        altBtn.style.cssText = `
            width:100%;padding:11px;border-radius:13px;margin-bottom:9px;
            display:flex;align-items:center;justify-content:center;gap:6px;
            font-size:13px;font-weight:900;cursor:pointer;
        `;
        const altCb = opts.onAlt;
        altBtn.onclick = () => {
            audioHaptics.playClick();
            backdrop.remove();
            altCb();
        };
        card.appendChild(altBtn);
    }

    const cancelBtn = document.createElement('button');
    cancelBtn.innerText = 'Cancel';
    cancelBtn.style.cssText = `
        width:100%;padding:10px;border-radius:13px;border:1px solid rgba(255,255,255,0.18);
        background:rgba(255,255,255,0.08);color:#DDD6FA;font-size:12px;font-weight:800;cursor:pointer;
    `;
    cancelBtn.onclick = () => {
        audioHaptics.playClick();
        backdrop.remove();
    };
    card.appendChild(cancelBtn);

    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
}

export function openDeadlockRescueModal(reason: 'deadlock' | 'bomb', hooks: RescueModalHooks): void {
    const backdrop = createBackdrop('bse-rescue-modal');
    const card = createCard(355);

    const titleHtml = reason === 'bomb'
        ? `${svgIcon('bomb', 20, 'color:#FF5E73;')} Bomb Countdown Expired`
        : `${svgIcon('bolt', 20, 'color:#FFE066;')} Out of Moves`;
    const subtitle = reason === 'bomb'
        ? 'Defuse the glowing bomb color before the counter hits 0.'
        : 'Save your streak right now without restarting the level.';

    card.appendChild(createHeader(titleHtml, subtitle, () => backdrop.remove()));

    const tubeBtn = document.createElement('button');
    tubeBtn.className = 'bse-btn-3d-green';
    tubeBtn.innerHTML = `${svgIcon('video', 16)} Watch Ad: +1 Free Extra Tube`;
    tubeBtn.style.cssText = 'width:100%;padding:12px;border-radius:14px;margin-bottom:10px;display:flex;align-items:center;justify-content:center;gap:7px;font-weight:900;font-size:13px;cursor:pointer;';
    tubeBtn.onclick = () => {
        audioHaptics.playClick();
        backdrop.remove();
        hooks.onRescueTube();
    };

    const undoBtn = document.createElement('button');
    undoBtn.className = 'bse-btn-3d-purple';
    undoBtn.innerHTML = `${svgIcon('video', 16)} Watch Ad: +3 Free Undos`;
    undoBtn.style.cssText = 'width:100%;padding:12px;border-radius:14px;margin-bottom:10px;display:flex;align-items:center;justify-content:center;gap:7px;font-weight:800;font-size:13px;cursor:pointer;';
    undoBtn.onclick = () => {
        audioHaptics.playClick();
        backdrop.remove();
        hooks.onRescueUndo();
    };

    const restartBtn = document.createElement('button');
    restartBtn.innerHTML = `${svgIcon('restart', 15)} Restart Level`;
    restartBtn.style.cssText = 'width:100%;padding:11px;border-radius:14px;border:1px solid rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;gap:7px;background:rgba(255,255,255,0.08);color:#E5DCFF;font-weight:800;font-size:13px;cursor:pointer;';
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

export function openPrivacyPolicyModal(): void {
    const backdrop = createBackdrop('bse-privacy-policy-modal');
    const card = createCard(380);
    card.appendChild(
        createHeader(
            `${svgIcon('shield', 19, 'color:#52FFA8;')} Privacy Policy`,
            'Ball Sort Evolution: Color Puzzle • Effective 2026',
            () => backdrop.remove()
        )
    );
    const body = document.createElement('div');
    body.style.cssText = 'font-size:12px;line-height:1.55;color:#DCD5FA;display:flex;flex-direction:column;gap:10px;';
    body.innerHTML = `
        <p><strong style="color:#fff;">1. Local Offline Storage:</strong> Your level progress, coins, unlocked themes, and preferences are stored locally on your device. We do not collect personal names, emails, or account logins.</p>
        <p><strong style="color:#fff;">2. Advertising (Google AdMob):</strong> This app displays non-intrusive ads via Google AdMob. Depending on your region and consent choice, Google may process Advertising ID and coarse diagnostic data to serve and measure ads.</p>
        <p><strong style="color:#fff;">3. Consent & Controls:</strong> You can update your ad privacy preferences anytime via <em>Manage Ad Privacy &amp; Consent</em> in Settings, or reset your Advertising ID in Android Device Settings.</p>
        <p><strong style="color:#fff;">4. Audience:</strong> Designed as a general-audience brain puzzle (ages 13+). We do not knowingly collect personal data from children under 13.</p>
        <p><strong style="color:#fff;">5. Data Deletion:</strong> Clearing app storage or uninstalling the app permanently removes all local game data from your device.</p>
    `;
    const okBtn = document.createElement('button');
    okBtn.className = 'bse-btn-3d-cyan';
    okBtn.innerText = 'Got It';
    okBtn.style.cssText = 'width:100%;margin-top:12px;padding:11px;border-radius:12px;font-weight:900;font-size:13px;cursor:pointer;';
    okBtn.onclick = () => {
        audioHaptics.playClick();
        backdrop.remove();
    };
    card.append(body, okBtn);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
}

export function openSettingsModal(hooks: SettingsModalHooks): void {
    const backdrop = createBackdrop('bse-settings-modal');
    const card = createCard(365);
    const meta = hooks.getMeta();

    const makeToggleRow = (label: string, getVal: () => boolean, onToggle: () => void) => {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:11px 12px;border-radius:14px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);margin-bottom:8px;';
        const lbl = document.createElement('span');
        lbl.innerText = label;
        lbl.style.cssText = 'font-size:13px;font-weight:800;color:#EDE8FF;';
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
            `${svgIcon('settings', 19, 'color:#3DF0FF;')} Settings & Studio`,
            AD_TEST_MODE ? 'v10.0.0 • Closed Testing (Test Ads Active)' : 'v10.0.0 • AAA Studio Edition',
            () => backdrop.remove()
        )
    );

    card.appendChild(
        makeToggleRow('ASMR Glass Audio', () => audioHaptics.isSoundEnabled(), () => {
            audioHaptics.toggleSound();
        })
    );
    card.appendChild(
        makeToggleRow('Tactile Haptics', () => audioHaptics.isHapticsEnabled(), () => {
            audioHaptics.toggleHaptics();
        })
    );
    card.appendChild(
        makeToggleRow('Smart Target Rim Glow', () => meta.smartAssistGlow, () => {
            meta.smartAssistGlow = !meta.smartAssistGlow;
            saveEvolutionMeta(meta);
            audioHaptics.playClick();
            hooks.onVisualConfigChanged();
        })
    );
    card.appendChild(
        makeToggleRow('Colorblind Symbols (▲ ● ★)', () => meta.colorblindMode, () => {
            meta.colorblindMode = !meta.colorblindMode;
            saveEvolutionMeta(meta);
            audioHaptics.playClick();
            hooks.onVisualConfigChanged();
        })
    );

    const privacyBtn = document.createElement('button');
    privacyBtn.innerHTML = `${svgIcon('shield', 16, 'color:#3DF0FF;')} Manage Ad Privacy & Consent`;
    privacyBtn.style.cssText = 'width:100%;margin-top:6px;padding:11px;border-radius:12px;border:1px solid rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;gap:7px;background:rgba(255,255,255,0.08);color:#fff;font-weight:800;font-size:12px;cursor:pointer;';
    privacyBtn.onclick = async () => {
        audioHaptics.playClick();
        const opened = await openPrivacyConsentOptions();
        if (!opened) {
            hooks.onToast('Privacy consent is already up to date for your region.');
        }
    };
    card.appendChild(privacyBtn);

    const viewPolicyBtn = document.createElement('button');
    viewPolicyBtn.innerHTML = `${svgIcon('shield', 15, 'color:#52FFA8;')} View Privacy Policy`;
    viewPolicyBtn.style.cssText = 'width:100%;margin-top:8px;padding:10px;border-radius:12px;border:1px solid rgba(82,255,168,0.28);display:flex;align-items:center;justify-content:center;gap:7px;background:rgba(82,255,168,0.08);color:#B8FFE0;font-weight:800;font-size:12px;cursor:pointer;';
    viewPolicyBtn.onclick = () => {
        audioHaptics.playClick();
        openPrivacyPolicyModal();
    };
    card.appendChild(viewPolicyBtn);

    if (hooks.onRequestResetCampaign) {
        const resetCb = hooks.onRequestResetCampaign;
        const resetBtn = document.createElement('button');
        resetBtn.innerHTML = `${svgIcon('restart', 14)} Reset Campaign Progress`;
        resetBtn.style.cssText = 'width:100%;margin-top:8px;padding:10px;border-radius:12px;border:1px solid rgba(255,100,120,0.34);display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(255,60,90,0.1);color:#FF94A6;font-weight:800;font-size:12px;cursor:pointer;';
        resetBtn.onclick = () => {
            audioHaptics.playClick();
            backdrop.remove();
            resetCb();
        };
        card.appendChild(resetBtn);
    }

    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
}


export interface LuckyWheelModalHooks {
    getMeta: () => EvolutionMetaState;
    onAddCoins: (delta: number) => void;
    onAddHints: (delta: number) => void;
    onWatchAdSpin: (onGranted: () => void) => void;
    onUpdated: () => void;
    onToast: (msg: string) => void;
}

export function openLuckyWheelModal(hooks: LuckyWheelModalHooks): void {
    const backdrop = createBackdrop('bse-lucky-wheel-modal');
    const card = createCard(360, true);
    card.style.textAlign = 'center';

    let spinning = false;
    let currentAngle = 0;

    card.appendChild(
        createHeader(
            `${svgIcon('wheel', 22)} Lucky Spin Wheel`,
            '1 Free Daily Spin + 1 Bonus Ad Spin • Win up to 1,000 Coins!',
            () => {
                if (!spinning) backdrop.remove();
            }
        )
    );

    const wheelWrap = document.createElement('div');
    wheelWrap.style.cssText = 'position:relative;width:248px;height:248px;margin:4px auto 12px;';

    const pointer = document.createElement('div');
    pointer.style.cssText = `
        position: absolute; top: -8px; left: 50%; transform: translateX(-50%);
        width: 0; height: 0; z-index: 4;
        border-left: 11px solid transparent;
        border-right: 11px solid transparent;
        border-top: 22px solid #FFE066;
        filter: drop-shadow(0 3px 6px rgba(0,0,0,0.65));
    `;
    wheelWrap.appendChild(pointer);

    const canvas = document.createElement('canvas');
    const size = 248;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.cssText = `width:${size}px;height:${size}px;display:block;`;
    wheelWrap.appendChild(canvas);
    card.appendChild(wheelWrap);

    const resultLine = document.createElement('div');
    resultLine.className = 'bse-display';
    resultLine.style.cssText = 'min-height:24px;font-size:15px;font-weight:700;color:#FFE680;margin-bottom:10px;';
    card.appendChild(resultLine);

    const spinBtn = document.createElement('button');
    spinBtn.className = 'bse-btn-3d-gold bse-sheen';
    spinBtn.style.cssText = 'width:100%;padding:13px;border-radius:15px;font-size:15px;font-weight:900;display:flex;align-items:center;justify-content:center;gap:7px;cursor:pointer;';
    card.appendChild(spinBtn);

    const ctx = canvas.getContext('2d');
    const sliceCount = LUCKY_WHEEL_SLICES.length;
    const sliceArc = (Math.PI * 2) / sliceCount;

    function drawWheel(angle: number): void {
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, size, size);

        const cx = size / 2;
        const cy = size / 2;
        const r = size / 2 - 10;

        // Outer golden rim glow
        ctx.save();
        ctx.shadowColor = 'rgba(255, 196, 0, 0.45)';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFD166';
        ctx.fill();
        ctx.restore();

        // Slices
        for (let i = 0; i < sliceCount; i++) {
            const sl = LUCKY_WHEEL_SLICES[i];
            const a0 = angle + i * sliceArc - Math.PI / 2;
            const a1 = a0 + sliceArc;

            ctx.save();
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, r, a0, a1);
            ctx.closePath();
            ctx.fillStyle = sl.color;
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 240, 180, 0.58)';
            ctx.lineWidth = 1.6;
            ctx.stroke();

            // Slice label rotated radially
            ctx.translate(cx, cy);
            ctx.rotate(a0 + sliceArc / 2);
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.font = sl.jackpot
                ? '700 13.5px Fredoka, Nunito, system-ui, sans-serif'
                : '700 12px Fredoka, Nunito, system-ui, sans-serif';
            ctx.fillStyle = sl.jackpot ? '#FFF7B8' : '#FFFFFF';
            ctx.fillText(sl.label, r - 12, 0);
            ctx.restore();
        }

        // Outer stud bulbs
        for (let i = 0; i < 16; i++) {
            const a = (Math.PI * 2 * i) / 16;
            const bx = cx + Math.cos(a) * (r + 2.5);
            const by = cy + Math.sin(a) * (r + 2.5);
            ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#FFE066';
            ctx.beginPath();
            ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
            ctx.fill();
        }

        // Center jeweled hub
        const hubGrad = ctx.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, 24);
        hubGrad.addColorStop(0, '#FFF5B8');
        hubGrad.addColorStop(0.55, '#FFB703');
        hubGrad.addColorStop(1, '#9A4D00');
        ctx.fillStyle = hubGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#241200';
        ctx.font = '700 10.5px Fredoka, Nunito, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('SPIN', cx, cy + 0.5);
    }

    function syncButton(): void {
        const st = getWheelStatus(hooks.getMeta());
        if (spinning) {
            spinBtn.disabled = true;
            spinBtn.innerText = 'Spinning...';
            return;
        }
        if (st.freeAvailable) {
            spinBtn.disabled = false;
            spinBtn.className = 'bse-btn-3d-gold bse-sheen';
            spinBtn.innerHTML = `${svgIcon('wheel', 18)} FREE DAILY SPIN!`;
        } else if (st.adSpinAvailable) {
            spinBtn.disabled = false;
            spinBtn.className = 'bse-btn-3d-purple bse-sheen';
            spinBtn.innerHTML = `${svgIcon('video', 16)} WATCH AD FOR 2ND SPIN`;
        } else {
            spinBtn.disabled = true;
            spinBtn.className = '';
            spinBtn.style.background = 'rgba(255,255,255,0.12)';
            spinBtn.style.color = '#C8BCFF';
            spinBtn.style.border = 'none';
            spinBtn.innerText = 'Come Back Tomorrow for Free Spin!';
        }
    }

    function launchSpin(): void {
        if (spinning) return;
        spinning = true;
        resultLine.innerText = 'Good luck!';
        syncButton();

        // Weighted fair selection (Jackpot ~7%, High coins/boosters balanced)
        const weights = [18, 13, 16, 17, 7, 14, 10, 12];
        const totalW = weights.reduce((a, b) => a + b, 0);
        let roll = Math.random() * totalW;
        let winIdx = 0;
        for (let i = 0; i < weights.length; i++) {
            roll -= weights[i];
            if (roll <= 0) {
                winIdx = i;
                break;
            }
        }

        const startAngle = currentAngle;
        const targetSliceCenter = winIdx * sliceArc + sliceArc / 2;
        const fullSpins = Math.PI * 2 * (5 + Math.floor(Math.random() * 2));
        // Align winning slice center under top pointer (angle = 0 mod 2pi)
        const desiredMod = (Math.PI * 2 - (targetSliceCenter % (Math.PI * 2))) % (Math.PI * 2);
        const startMod = ((startAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const deltaMod = (desiredMod - startMod + Math.PI * 2) % (Math.PI * 2);
        const totalDelta = fullSpins + deltaMod;

        const durationMs = 3400;
        const t0 = performance.now();
        let lastTickSlice = -1;

        const animate = (now: number) => {
            const p = Math.min(1, (now - t0) / durationMs);
            const easeOut = 1 - Math.pow(1 - p, 4);
            currentAngle = startAngle + totalDelta * easeOut;
            drawWheel(currentAngle);

            const tickIdx = Math.floor(currentAngle / sliceArc);
            if (tickIdx !== lastTickSlice) {
                lastTickSlice = tickIdx;
                audioHaptics.playClick();
            }

            if (p < 1) {
                window.requestAnimationFrame(animate);
            } else {
                spinning = false;
                const won: WheelSlice = LUCKY_WHEEL_SLICES[winIdx];
                const meta = hooks.getMeta();
                recordWheelSpinUsed(meta);

                if (won.coins > 0) {
                    hooks.onAddCoins(won.coins);
                    resultLine.innerText = won.jackpot ? `JACKPOT! +${won.coins} Coins!` : `You Won +${won.coins} Coins!`;
                } else if (won.magnets > 0) {
                    meta.magnetBoosters = (meta.magnetBoosters || 0) + won.magnets;
                    saveEvolutionMeta(meta);
                    resultLine.innerText = `You Won +${won.magnets} Color Magnet!`;
                } else if (won.hints > 0) {
                    hooks.onAddHints(won.hints);
                    resultLine.innerText = `You Won +${won.hints} Smart Hints!`;
                }

                audioHaptics.playWin(Boolean(won.jackpot));
                hooks.onUpdated();
                syncButton();
            }
        };
        window.requestAnimationFrame(animate);
    }

    spinBtn.onclick = () => {
        if (spinning) return;
        const st = getWheelStatus(hooks.getMeta());
        if (st.freeAvailable) {
            launchSpin();
        } else if (st.adSpinAvailable) {
            audioHaptics.playClick();
            hooks.onWatchAdSpin(() => launchSpin());
        }
    };

    drawWheel(currentAngle);
    syncButton();
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
}

export interface DailyQuestsModalHooks {
    getMeta: () => EvolutionMetaState;
    onAddCoins: (delta: number) => void;
    onUpdated: () => void;
    onToast: (msg: string) => void;
}

export function openDailyQuestsModal(hooks: DailyQuestsModalHooks): void {
    const backdrop = createBackdrop('bse-daily-quests-modal');
    const card = createCard(370);

    const renderList = () => {
        card.innerHTML = '';
        const meta = hooks.getMeta();
        ensureTodayQuests(meta);

        card.appendChild(
            createHeader(
                `${svgIcon('quest', 21, 'color:#52FFA8;')} Daily Quests`,
                'Complete quick goals today for free Coins & Color Magnets',
                () => backdrop.remove()
            )
        );

        const list = document.createElement('div');
        list.style.cssText = 'display:flex;flex-direction:column;gap:9px;';

        for (const q of DAILY_QUESTS) {
            const prog = Math.min(q.target, meta.dailyQuestProgress[q.id] || 0);
            const done = prog >= q.target;
            const claimed = meta.dailyQuestsClaimed.includes(q.id);
            const pct = Math.round((prog / q.target) * 100);

            const row = document.createElement('div');
            row.style.cssText = `
                padding: 11px 12px; border-radius: 15px;
                background: ${done && !claimed ? 'rgba(82, 255, 168, 0.14)' : 'rgba(255, 255, 255, 0.06)'};
                border: 1.5px solid ${done && !claimed ? '#52FFA8' : 'rgba(255, 255, 255, 0.12)'};
            `;
            row.innerHTML = `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                    <span style="font-size:13px;font-weight:900;color:#fff;">${q.title}</span>
                    <span style="font-size:11px;font-weight:900;color:${done ? '#52FFA8' : '#3DF0FF'};">${prog}/${q.target}</span>
                </div>
                <div style="height:6px;border-radius:999px;background:rgba(0,0,0,0.42);overflow:hidden;margin-bottom:8px;">
                    <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#3DF0FF,#52FFA8);border-radius:999px;"></div>
                </div>
            `;

            const foot = document.createElement('div');
            foot.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';
            const rewardDesc = q.rewardMagnets > 0
                ? `${svgIcon('coin', 13)} +${q.rewardCoins} & ${svgIcon('magnet', 13, 'color:#FF6BF3;')} +${q.rewardMagnets}`
                : `${svgIcon('coin', 13)} +${q.rewardCoins} Coins`;
            foot.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:900;color:#FFE680;">${rewardDesc}</span>`;

            const btn = document.createElement('button');
            if (claimed) {
                btn.disabled = true;
                btn.innerHTML = `${svgIcon('check', 13)} Claimed`;
                btn.style.cssText = 'padding:6px 10px;border-radius:10px;border:none;background:rgba(82,255,168,0.16);color:#52FFA8;font-size:11px;font-weight:900;display:inline-flex;align-items:center;gap:4px;';
            } else if (done) {
                btn.className = 'bse-btn-3d-gold';
                btn.innerText = 'Claim!';
                btn.style.cssText = 'padding:6px 14px;border-radius:10px;font-size:11.5px;font-weight:900;cursor:pointer;';
                btn.onclick = () => {
                    const res = claimDailyQuest(meta, q.id);
                    if (res.claimed) {
                        if (res.coins > 0) hooks.onAddCoins(res.coins);
                        audioHaptics.playWin(false);
                        hooks.onToast(`Quest Reward: +${res.coins} Coins${res.magnets > 0 ? ' + 1 Magnet' : ''}!`);
                        hooks.onUpdated();
                        renderList();
                    }
                };
            } else {
                btn.disabled = true;
                btn.innerText = 'In Progress';
                btn.style.cssText = 'padding:6px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.05);color:#A89DD4;font-size:10.5px;font-weight:800;';
            }
            foot.appendChild(btn);
            row.appendChild(foot);
            list.appendChild(row);
        }

        card.appendChild(list);
    };

    renderList();
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
}
