import {
    saveEvolutionMeta,
    type EvolutionMetaState,
} from './evolutionEngine';
import { audioHaptics } from './audioHaptics';
import { AD_TEST_MODE, openPrivacyConsentOptions } from './adShield';

export interface RescueModalHooks {
    onRescueTube: () => void;
    onRescueUndo: () => void;
    onRestartLevel: () => void;
}

export interface SettingsModalHooks {
    getMeta: () => EvolutionMetaState;
    onVisualConfigChanged: () => void;
    onToast: (msg: string) => void;
}

export interface ConfirmModalOptions {
    id?: string;
    title: string;
    message: string;
    confirmLabel: string;
    confirmColor?: string;
    altLabel?: string;
    onConfirm: () => void;
    onAlt?: () => void;
}

function createBackdrop(id: string): HTMLDivElement {
    const existing = document.getElementById(id);
    if (existing) existing.remove();
    const el = document.createElement('div');
    el.id = id;
    el.style.cssText = `
        position: fixed; inset: 0; z-index: 9990;
        background: rgba(8, 5, 22, 0.84);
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

function createCard(maxWidth: number = 360): HTMLDivElement {
    const card = document.createElement('div');
    card.style.cssText = `
        width: 100%; max-width: ${maxWidth}px; max-height: 84vh;
        overflow-y: auto; border-radius: 22px; padding: 18px;
        background: linear-gradient(160deg, #1E1348 0%, #110B2B 100%);
        border: 1px solid rgba(155, 135, 255, 0.42);
        box-shadow: 0 22px 54px rgba(0, 0, 0, 0.7);
        color: #FFFFFF; box-sizing: border-box;
    `;
    return card;
}

function createHeader(title: string, subtitle: string, onClose: () => void): HTMLDivElement {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:14px;';
    const left = document.createElement('div');
    left.innerHTML = `
        <div style="font-size:18px;font-weight:900;letter-spacing:0.2px;">${title}</div>
        <div style="font-size:12px;color:#B8ACE8;margin-top:2px;">${subtitle}</div>
    `;
    const closeBtn = document.createElement('button');
    closeBtn.innerText = '✕';
    closeBtn.style.cssText = `
        width:34px;height:34px;border-radius:12px;border:1px solid rgba(255,255,255,0.18);
        background:rgba(255,255,255,0.08);color:#fff;font-size:15px;font-weight:800;cursor:pointer;flex-shrink:0;
    `;
    closeBtn.onclick = () => {
        audioHaptics.playClick();
        onClose();
    };
    row.append(left, closeBtn);
    return row;
}

export function openConfirmModal(opts: ConfirmModalOptions): void {
    const backdrop = createBackdrop(opts.id || 'bse-confirm-modal');
    const card = createCard(340);

    const titleEl = document.createElement('div');
    titleEl.style.cssText = 'font-size:18px;font-weight:900;margin-bottom:6px;text-align:center;';
    titleEl.innerText = opts.title;

    const msgEl = document.createElement('p');
    msgEl.style.cssText = 'font-size:12px;color:#C8BCFF;margin-bottom:16px;text-align:center;line-height:1.45;';
    msgEl.innerText = opts.message;

    const confirmBtn = document.createElement('button');
    confirmBtn.innerText = opts.confirmLabel;
    confirmBtn.style.cssText = `
        width:100%;padding:12px;border-radius:13px;border:none;margin-bottom:8px;
        background:${opts.confirmColor || 'linear-gradient(90deg,#FFB703,#FB8500)'};
        color:${opts.confirmColor ? '#FFFFFF' : '#1B1100'};
        font-size:13px;font-weight:900;cursor:pointer;
    `;
    confirmBtn.onclick = () => {
        audioHaptics.playClick();
        backdrop.remove();
        opts.onConfirm();
    };

    card.append(titleEl, msgEl, confirmBtn);

    if (opts.altLabel && opts.onAlt) {
        const altBtn = document.createElement('button');
        altBtn.innerText = opts.altLabel;
        altBtn.style.cssText = `
            width:100%;padding:11px;border-radius:13px;border:none;margin-bottom:8px;
            background:linear-gradient(90deg,#00E5A0,#00C853);color:#042412;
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
        width:100%;padding:10px;border-radius:13px;border:1px solid rgba(255,255,255,0.16);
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

export function openSettingsModal(hooks: SettingsModalHooks): void {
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
            AD_TEST_MODE ? 'Build Mode: Closed Testing (Test Ads Active)' : 'Build Mode: Production v2.1.0',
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
