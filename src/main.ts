import './style.css';
import {
    type BoardState,
    type SavedGameProgress,
    TUBE_CAPACITY,
    DEFAULT_UNDOS,
    DEFAULT_HINTS,
    LEVEL_CLEAR_REWARD,
    LOCKED_LEVEL_MESSAGE,
    cloneBoard,
    loadSavedProgress,
    saveProgress,
    canContinueSavedGame,
    continueSavedGameProgress,
    startNewGameProgress,
    validateLevelNavigation,
    recordLevelCompletion,
} from './state';
import {
    generateEvolutionLevel,
    generateDailyChallenge,
    generateCustomSeedLevel,
    getTodayDateKey,
    type LevelBlueprint,
} from './generator';
import { isGameWon } from './logic';
import {
    findBestVerifiedMove,
    findAutoFinishStep,
    isAutoFinishReady,
    solveEvolutionBoard,
} from './evolutionSolver';
import { audioHaptics } from './audioHaptics';
import {
    type EvolutionMechanicsState,
    type ComboState,
    type EvolutionMetaState,
    STAR_CHEST_TARGET,
    STAR_CHEST_REWARD_COINS,
    VAULT_UNLOCK_BONUS_COINS,
    MAGNET_BOOSTER_COST,
    GOLDEN_ORB_BONUS_COINS,
    incrementDailyQuest,
    createEvolutionMechanics,
    cloneMechanics,
    saveActiveCampaignMech,
    loadActiveCampaignMech,
    clearActiveCampaignMech,
    isTubeVaultLocked,
    isEvolutionMoveValid,
    countBatchMovable,
    syncMechanicsAfterMove,
    hasAnyUsefulMove,
    isTopBallFrozen,
    countSolvedTubes,
    isTubeComplete,
    createComboState,
    registerComboMove,
    registerWinStreak,
    getFreeLabCoinsRemaining,
    recordFreeLabCoinsClaim,
    calculateStarRating,
    getNextCuriosityUnlock,
    recordLevelStarsAndChest,
    claimStarChestReward,
    loadEvolutionMeta,
    saveEvolutionMeta,
    getActiveTheme,
    getActiveBallPack,
    getActiveTubeStyle,
    buildViralShareText,
    shareViralResult,
} from './evolutionEngine';
import {
    EvolutionCanvasFX,
    computeTubeRects,
    getSlotCenter,
    renderEvolutionScene,
    BALL_PALETTE,
    type TubeRect,
    type FlyingBallAnim,
    type DragGhostBall,
} from './v2Renderer';
import {
    openDeadlockRescueModal,
    openSettingsModal,
    openConfirmModal,
    openInteractiveChestModal,
} from './v2Modals';
import {
    createAAAHomeHub,
    type HomeTabId,
} from './v2HomeHub';
import {
    initAdShieldBanner,
    maybeShowWinInterstitial,
    showSafeRewardedAd,
} from './adShield';
import { svgIcon, type IconName } from './v2Icons';

type ActiveMode = 'campaign' | 'daily' | 'seed';

const EXTRA_TUBE_COST = 900;
const MAX_MAGNETS_PER_LEVEL = 2;
const app = document.getElementById('app') as HTMLDivElement;

// --- Runtime State ---
let savedProgress: SavedGameProgress = loadSavedProgress();
let meta: EvolutionMetaState = loadEvolutionMeta();

let activeMode: ActiveMode = 'campaign';
let currentLevel = savedProgress.currentLevel;
let activeBlueprint: LevelBlueprint = generateEvolutionLevel(currentLevel).blueprint;
let board: BoardState = [];
let initialBoard: BoardState = [];
let mech: EvolutionMechanicsState = createEvolutionMechanics([], 'classic', 1, false);
let initialMech: EvolutionMechanicsState = cloneMechanics(mech);

let history: BoardState[] = [];
let mechHistory: EvolutionMechanicsState[] = [];

let coins = savedProgress.coins;
let displayedCoins = coins;
let lastCoinTickAt = 0;
let undosLeft = savedProgress.undosLeft;
let hintsLeft = savedProgress.hintsLeft;
let extraTubeAdded = savedProgress.extraTubeAdded;
let isLevelCompleted = false;

let movesCount = 0;
let undosUsedThisRun = 0;
let maxComboThisRun = 1;
let solvedTubesThisRun = 0;
let magnetsUsedThisRun = 0;
let dragSourceIdx: number | null = null;
let dragStartX = 0;
let dragStartY = 0;
let isDraggingBall = false;
let dragGhost: DragGhostBall | null = null;
let combo: ComboState = createComboState();

let selectedTubeIdx: number | null = null;
let hintMove: { from: number; to: number } | null = null;
let isAnimating = false;
let isAutoFinishing = false;
let flyingBalls: FlyingBallAnim[] = [];
let hiddenSlots = new Set<string>();
let lastWinShareText = '';
let lastWinReward = 0;
let multiplierClaimed = false;
let liveMultiplierValue = 2;
let multiplierRafId: number | null = null;

let tubeRects: TubeRect[] = [];
let canvasCssW = 360;
let canvasCssH = 520;
const fx = new EvolutionCanvasFX();

// --- Collision-Free Top Notification Pill (Never covers tubes, status strip, or Lab tabs) ---
const toastEl = document.createElement('div');
toastEl.style.cssText = `
    position: fixed; bottom: calc(154px + env(safe-area-inset-bottom, 0px));
    left: 50%; transform: translate(-50%, 8px);
    background: linear-gradient(135deg, rgba(22, 13, 58, 0.97), rgba(11, 6, 34, 0.97));
    color: #FFE680;
    padding: 7px 15px; border-radius: 999px; font-weight: 900; font-size: 11.5px;
    border: 1.5px solid rgba(255, 224, 102, 0.55);
    box-shadow: 0 10px 26px rgba(0, 0, 0, 0.68);
    z-index: 99999; opacity: 0; pointer-events: none;
    transition: opacity 0.18s ease, transform 0.18s ease; white-space: nowrap; max-width: 90vw;
    overflow: hidden; text-overflow: ellipsis;
`;
document.body.appendChild(toastEl);

let toastTimer: number | null = null;
function showToast(msg: string): void {
    const winOpen = winModal.style.display !== 'none';
    let bottomMode = false;
    if (winOpen) {
        toastEl.style.top = 'calc(max(24px, env(safe-area-inset-top, 0px)) + 6px)';
        toastEl.style.bottom = 'auto';
    } else if (homeHub.isOpen()) {
        if (homeHub.getCurrentTab() === 'home') {
            toastEl.style.top = 'calc(max(24px, env(safe-area-inset-top, 0px)) + 132px)';
            toastEl.style.bottom = 'auto';
        } else {
            // Lab / Levels / Daily: sits cleanly above bottom tabBar & never touches pinned Lab Showcase!
            toastEl.style.top = 'auto';
            toastEl.style.bottom = 'calc(140px + env(safe-area-inset-bottom, 0px))';
            bottomMode = true;
        }
    } else {
        // Gameplay: sits in top air-lane (strictly clear of Center-Stage Praise Banner & tubes)
        toastEl.style.top = 'calc(max(24px, env(safe-area-inset-top, 0px)) + 102px)';
        toastEl.style.bottom = 'auto';
    }
    toastEl.innerText = msg;
    toastEl.style.opacity = '1';
    toastEl.style.transform = 'translate(-50%, 0px)';
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
        toastEl.style.opacity = '0';
        toastEl.style.transform = bottomMode ? 'translate(-50%, 8px)' : 'translate(-50%, -8px)';
    }, 1850);
}

// --- Clean 4-Item Vector Gameplay Top HUD ---
const topBar = document.createElement('div');
topBar.style.cssText = `
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 6px 12px 5px; z-index: 10; flex-shrink: 0;
`;

const leftGroup = document.createElement('div');
leftGroup.style.cssText = 'display:flex;align-items:center;gap:8px;';

function makeIconBtn(icon: IconName, title: string, bg: string = 'rgba(255,255,255,0.11)'): HTMLButtonElement {
    const b = document.createElement('button');
    b.innerHTML = svgIcon(icon, 19);
    b.title = title;
    b.style.cssText = `
        width: 40px; height: 40px; border-radius: 13px;
        border: 1px solid rgba(255,255,255,0.2);
        background: ${bg}; color: #fff;
        display: flex; align-items: center; justify-content: center;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        cursor: pointer; flex-shrink: 0;
    `;
    return b;
}

const homeHudBtn = makeIconBtn('home', 'Home Hub', 'rgba(61, 240, 255, 0.16)');
const coinPill = document.createElement('button');
coinPill.title = 'Open Evolution Lab';
coinPill.style.cssText = `
    height: 40px; padding: 0 11px; border-radius: 999px;
    border: 1px solid rgba(255, 215, 0, 0.48);
    background: linear-gradient(135deg, rgba(96, 62, 220, 0.88), rgba(50, 28, 128, 0.94));
    color: #FFE680; font-size: 13px; font-weight: 900;
    display: inline-flex; align-items: center; gap: 5px; cursor: pointer;
    box-shadow: 0 4px 14px rgba(0,0,0,0.32);
`;
leftGroup.append(homeHudBtn, coinPill);

const levelPill = document.createElement('div');
levelPill.style.cssText = `
    height: 40px; padding: 0 8px; border-radius: 999px;
    background: rgba(14, 10, 38, 0.82);
    border: 1px solid rgba(170, 150, 255, 0.34);
    display: flex; align-items: center; gap: 4px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
`;

const prevLvlBtn = document.createElement('button');
prevLvlBtn.innerText = '◀';
prevLvlBtn.style.cssText = 'width:26px;height:26px;border:none;background:transparent;color:#C8BCFF;font-size:12px;cursor:pointer;';

const levelLabel = document.createElement('span');
levelLabel.style.cssText = 'font-size:13px;font-weight:900;color:#fff;min-width:74px;display:inline-flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;';

const nextLvlBtn = document.createElement('button');
nextLvlBtn.innerText = '▶';
nextLvlBtn.style.cssText = 'width:26px;height:26px;border:none;background:transparent;color:#C8BCFF;font-size:12px;cursor:pointer;';

levelPill.append(prevLvlBtn, levelLabel, nextLvlBtn);

const settingsHudBtn = makeIconBtn('settings', 'Settings');

topBar.append(leftGroup, levelPill, settingsHudBtn);
app.appendChild(topBar);

// --- Sub-HUD Status Strip (Twist + Live Draining Fever Meter + Moves) ---
const statusStrip = document.createElement('div');
statusStrip.style.cssText = `
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 2px 14px 2px; z-index: 10; flex-shrink: 0;
`;

const twistBadge = document.createElement('div');
twistBadge.style.cssText = `
    display: inline-flex; align-items: center; gap: 5px;
    font-size: 11px; font-weight: 900; padding: 4px 10px; border-radius: 999px;
    background: rgba(255,255,255,0.09); border: 1px solid rgba(255,255,255,0.18);
    color: #E2D9FF; letter-spacing: 0.3px; white-space: nowrap;
`;

const feverBox = document.createElement('div');
feverBox.style.cssText = `
    display: flex; flex-direction: column; align-items: center; gap: 2px;
    padding: 3px 10px 4px; border-radius: 999px; min-width: 96px;
    background: rgba(255, 196, 0, 0.16); border: 1px solid rgba(255, 196, 0, 0.5);
    opacity: 0; transition: opacity 0.18s ease, transform 0.18s ease;
`;
const feverText = document.createElement('span');
feverText.style.cssText = 'display:inline-flex;align-items:center;gap:3px;font-size:10px;font-weight:900;color:#FFE066;line-height:1;';
const feverTrack = document.createElement('div');
feverTrack.style.cssText = 'width:76px;height:4px;border-radius:999px;background:rgba(0,0,0,0.45);overflow:hidden;';
const feverFill = document.createElement('div');
feverFill.style.cssText = 'height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#FF7A00,#FFE066);';
feverTrack.appendChild(feverFill);
feverBox.append(feverText, feverTrack);

const movesPill = document.createElement('div');
movesPill.style.cssText = 'font-size:11px;font-weight:800;color:#BEB2EB;white-space:nowrap;';

statusStrip.append(twistBadge, feverBox, movesPill);
app.appendChild(statusStrip);

// --- Solved-Tube Micro Progress Dots ---
const progressDotsBar = document.createElement('div');
progressDotsBar.style.cssText = `
    display: flex; align-items: center; justify-content: center; gap: 5px;
    padding: 3px 14px 2px; min-height: 14px; z-index: 10; flex-shrink: 0;
`;
app.appendChild(progressDotsBar);

// --- Canvas Area ---
const canvasWrap = document.createElement('div');
canvasWrap.style.cssText = 'flex:1;position:relative;min-height:220px;width:100%;overflow:hidden;';
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d');
canvasWrap.appendChild(canvas);
app.appendChild(canvasWrap);

// --- 5-Orb AAA Action Dock (Restart | Undo | Hint | Color Magnet | +Tube) ---
const bottomBar = document.createElement('div');
bottomBar.style.cssText = `
    display: flex; align-items: center; justify-content: space-around; gap: 6px;
    padding: 6px 10px 10px; z-index: 10; flex-shrink: 0;
`;

function createActionControl(icon: IconName, label: string, bg: string) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;min-width:56px;';

    const btn = document.createElement('button');
    btn.className = 'bse-orb-btn';
    btn.style.cssText = `
        width: 50px; height: 50px; border-radius: 50%;
        border: 2px solid rgba(255,255,255,0.36);
        background: ${bg}; color: #fff;
        position: relative; display: flex; align-items: center; justify-content: center;
        cursor: pointer;
    `;
    btn.innerHTML = svgIcon(icon, 21);

    const badge = document.createElement('span');
    badge.style.cssText = `
        position: absolute; top: -4px; right: -5px;
        min-width: 21px; height: 21px; padding: 0 4px; border-radius: 999px;
        background: #00E58A; color: #041E0F; font-size: 10.5px; font-weight: 900;
        display: none; align-items: center; justify-content: center;
        border: 2px solid #160B3B; box-shadow: 0 3px 8px rgba(0,0,0,0.45);
    `;
    btn.appendChild(badge);

    const caption = document.createElement('span');
    caption.innerText = label;
    caption.style.cssText = 'display:inline-flex;align-items:center;gap:2px;font-size:9.5px;font-weight:900;color:#DCD4FA;letter-spacing:0.2px;';

    wrap.append(btn, caption);
    return { wrap, btn, badge, caption };
}

const restartCtrl = createActionControl('restart', 'Restart', 'linear-gradient(180deg,#9A76FF 0%,#683CE8 65%,#4920BF 100%)');
const undoCtrl = createActionControl('undo', 'Undo', 'linear-gradient(180deg,#9A76FF 0%,#683CE8 65%,#4920BF 100%)');
const hintCtrl = createActionControl('hint', 'Hint', 'linear-gradient(180deg,#FFC44D 0%,#F5820D 65%,#C45400 100%)');
const magnetCtrl = createActionControl('magnet', 'Magnet', 'linear-gradient(180deg,#FF74F6 0%,#D826D9 65%,#8B12A6 100%)');
const addTubeCtrl = createActionControl('addTube', `${EXTRA_TUBE_COST}`, 'linear-gradient(180deg,#5CEBFF 0%,#00A8E8 65%,#0068B8 100%)');

bottomBar.append(restartCtrl.wrap, undoCtrl.wrap, hintCtrl.wrap, magnetCtrl.wrap, addTubeCtrl.wrap);
app.appendChild(bottomBar);

// --- AAA Win Modal with Royal Match / Block Blast Live 1.5x-3x Sliding Multiplier Meter ---
const winModal = document.createElement('div');
winModal.style.cssText = `
    position: fixed; inset: 0; z-index: 9500;
    background: rgba(8, 5, 22, 0.95);
    display: none; align-items: center; justify-content: center; padding: 16px;
`;

const winCard = document.createElement('div');
winCard.className = 'bse-panel-3d';
winCard.style.cssText = `
    position: relative; width: 100%; max-width: 368px; max-height: 90vh; overflow-y: auto; overflow-x: hidden;
    border-radius: 26px; padding: 18px 18px 16px; text-align: center;
`;
winCard.innerHTML = `
    <div class="bse-sunburst" aria-hidden="true"></div>
    <div style="position:relative;z-index:2;">
    <div id="v2WinBadge" style="display:flex;justify-content:center;margin-bottom:2px;filter:drop-shadow(0 0 14px rgba(255,208,0,0.55));">${svgIcon('trophy', 44)}</div>
    <div id="v2WinStars" style="display:flex;justify-content:center;gap:6px;margin-bottom:5px;"></div>
    <h2 id="v2WinTitle" style="font-size:21px;font-weight:900;color:#fff;margin-bottom:2px;">Level Cleared!</h2>
    <p id="v2WinStats" style="font-size:11px;color:#C4B8F0;margin-bottom:7px;"></p>
    <div id="v2WinReward" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;font-size:16px;font-weight:900;color:#FFE066;margin-bottom:7px;"></div>
    <div id="v2WinCuriosity" style="display:none;font-size:10.5px;font-weight:800;color:#3DF0FF;background:rgba(61,240,255,0.1);border:1px solid rgba(61,240,255,0.28);border-radius:999px;padding:3px 10px;margin-bottom:10px;"></div>

    <div id="v2WinChestBox" style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,215,100,0.28);border-radius:14px;padding:8px 11px;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:900;color:#FFE066;margin-bottom:5px;">
            <span style="display:inline-flex;align-items:center;gap:5px;">${svgIcon('chest', 15)} Star Chest</span>
            <span id="v2WinChestText">0 / 5</span>
        </div>
        <div style="height:6px;border-radius:999px;background:rgba(0,0,0,0.45);overflow:hidden;">
            <div id="v2WinChestFill" style="height:100%;width:0%;background:linear-gradient(90deg,#FFB703,#FFE066);border-radius:999px;transition:width 0.3s ease;"></div>
        </div>
        <button id="v2WinClaimChestBtn" class="bse-btn-3d-gold" style="display:none;width:100%;margin-top:8px;padding:9px;border-radius:11px;font-weight:900;font-size:12px;cursor:pointer;">Open Star Chest (+300)</button>
    </div>

    <div id="v2MultiplierWrap" style="margin-bottom:10px;padding:9px 10px;border-radius:15px;background:rgba(0,0,0,0.28);border:1px solid rgba(255,205,70,0.34);">
        <div style="position:relative;height:24px;border-radius:999px;overflow:hidden;display:grid;grid-template-columns:22% 18% 20% 18% 22%;margin-bottom:9px;border:1.5px solid rgba(255,255,255,0.22);font-size:10px;font-weight:900;line-height:21px;">
            <div style="background:#7C3AED;color:#EDE9FE;">1.5x</div>
            <div style="background:#EA580C;color:#FFEDD5;">2x</div>
            <div style="background:linear-gradient(180deg,#FFE45E,#F59E0B);color:#1E1100;">3x</div>
            <div style="background:#EA580C;color:#FFEDD5;">2x</div>
            <div style="background:#7C3AED;color:#EDE9FE;">1.5x</div>
            <div id="v2MultiplierNeedle" style="position:absolute;top:0;bottom:0;left:50%;width:5px;transform:translateX(-50%);background:#FFFFFF;border-radius:999px;box-shadow:0 0 10px #FFFFFF, 0 0 4px #000000;"></div>
        </div>
        <button id="v2DoubleCoinsBtn" class="bse-btn-3d-gold bse-sheen" style="width:100%;padding:11px;border-radius:13px;display:flex;align-items:center;justify-content:center;gap:6px;font-weight:900;font-size:13px;cursor:pointer;"></button>
    </div>

    <button id="v2NextLevelBtn" class="bse-btn-3d-green bse-sheen" style="width:100%;padding:13px;border-radius:14px;margin-bottom:9px;font-weight:900;font-size:15px;cursor:pointer;">Next Level ▶</button>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:7px;">
        <button id="v2WinHomeBtn" style="padding:9px 4px;border-radius:12px;border:1px solid rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;gap:4px;background:rgba(255,255,255,0.08);color:#fff;font-weight:800;font-size:11px;cursor:pointer;">${svgIcon('home', 13)} Home</button>
        <button id="v2WinReplayBtn" style="padding:9px 4px;border-radius:12px;border:1px solid rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;gap:4px;background:rgba(255,255,255,0.08);color:#fff;font-weight:800;font-size:11px;cursor:pointer;">${svgIcon('restart', 13)} Replay</button>
        <button id="v2ShareWinBtn" style="padding:9px 4px;border-radius:12px;border:1px solid rgba(61,240,255,0.4);display:flex;align-items:center;justify-content:center;gap:4px;background:rgba(61,240,255,0.14);color:#3DF0FF;font-weight:800;font-size:11px;cursor:pointer;">${svgIcon('share', 13)} Share</button>
    </div>
    </div>
`;
winModal.appendChild(winCard);
document.body.appendChild(winModal);

// --- Multiplier Needle Controller ---
function stopMultiplierMeter(): void {
    if (multiplierRafId !== null) {
        window.cancelAnimationFrame(multiplierRafId);
        multiplierRafId = null;
    }
}

function getMultiplierForPos(pos01: number): number {
    if (pos01 >= 0.40 && pos01 <= 0.60) return 3;
    if (pos01 >= 0.22 && pos01 <= 0.78) return 2;
    return 1.5;
}

function startMultiplierMeter(): void {
    stopMultiplierMeter();
    const wrap = document.getElementById('v2MultiplierWrap');
    const needle = document.getElementById('v2MultiplierNeedle');
    const btn = document.getElementById('v2DoubleCoinsBtn') as HTMLButtonElement | null;

    if (!wrap || !needle || !btn) return;
    if (lastWinReward <= 0 || multiplierClaimed) {
        wrap.style.display = 'none';
        return;
    }

    wrap.style.display = 'block';
    const startTs = performance.now();

    const step = (now: number) => {
        if (winModal.style.display === 'none' || multiplierClaimed) {
            stopMultiplierMeter();
            return;
        }
        const pos = 0.5 + 0.48 * Math.sin((now - startTs) * 0.0042);
        liveMultiplierValue = getMultiplierForPos(pos);
        needle.style.left = `${(pos * 100).toFixed(1)}%`;

        const extraBonus = Math.round(lastWinReward * (liveMultiplierValue - 1));
        btn.innerHTML = `${svgIcon('video', 15)} Claim ${liveMultiplierValue}x (+${extraBonus} ${svgIcon('coin', 14)})`;
        multiplierRafId = window.requestAnimationFrame(step);
    };
    multiplierRafId = window.requestAnimationFrame(step);
}

// --- Persistence & Helpers ---
function persistState(): void {
    savedProgress = {
        ...savedProgress,
        coins,
    };

    if (activeMode === 'campaign' && board.length > 0 && initialBoard.length > 0) {
        savedProgress = {
            ...savedProgress,
            currentLevel,
            lastPlayedLevel: currentLevel,
            currentBoard: cloneBoard(board),
            initialBoard: cloneBoard(initialBoard),
            history: history.map(cloneBoard),
            undosLeft,
            hintsLeft,
            extraTubeAdded,
            isLevelCompleted,
            hasSavedSession: true,
        };
        saveActiveCampaignMech(currentLevel, mech, initialMech);
    }

    saveProgress(savedProgress);
}

function addCoins(delta: number): void {
    coins = Math.max(0, Math.floor(coins + delta));
    if (delta < 0) displayedCoins = coins;
    persistState();
    updateHUD();
    homeHub.refresh();
}

function applyThemeToAppShell(): void {
    const theme = getActiveTheme(meta);
    app.style.background = `linear-gradient(180deg, ${theme.bgTop} 0%, ${theme.bgBottom} 100%)`;
}

function triggerResetCampaignConfirm(): void {
    openConfirmModal({
        id: 'bse-reset-campaign-modal',
        titleHtml: `${svgIcon('restart', 18, 'color:#FF5E73;')} Reset Campaign?`,
        message: 'Campaign restarts at Level 1. Your coins, Evolution Lab unlocks, and daily streak stay 100% safe.',
        confirmLabelHtml: 'Reset to Level 1',
        confirmColor: '#FF3B5C',
        onConfirm: () => {
            clearActiveCampaignMech();
            const lvl1 = generateEvolutionLevel(1);
            savedProgress = startNewGameProgress(savedProgress, lvl1.board);
            coins = savedProgress.coins;
            loadGeneratedRun('campaign', 1);
            enterGameplayView();
            showToast('Fresh Campaign Started!');
        },
    });
}

function openSettingsDialog(): void {
    openSettingsModal({
        getMeta: () => meta,
        onVisualConfigChanged: () => {
            applyThemeToAppShell();
            updateHUD();
            homeHub.refresh();
        },
        onToast: showToast,
        onRequestResetCampaign: () => triggerResetCampaignConfirm(),
    });
}

function hideToastNow(): void {
    if (toastTimer !== null) {
        window.clearTimeout(toastTimer);
        toastTimer = null;
    }
    toastEl.style.opacity = '0';
}

function openHomeHub(tab?: HomeTabId): void {
    isAutoFinishing = false;
    stopMultiplierMeter();
    hideToastNow();
    winModal.style.display = 'none';
    homeHub.open(tab);
}

function enterGameplayView(): void {
    homeHub.close();
    resizeCanvas();
    updateHUD();
    try {
        window.history.pushState({ bseGame: true }, '');
    } catch {
        // ignore restricted history
    }
}

// --- AAA Home Hub Initialization ---
const homeHub = createAAAHomeHub({
    getCoins: () => coins,
    addCoins,
    getHighestUnlockedLevel: () => savedProgress.highestUnlockedLevel,
    getLastPlayedLevel: () => savedProgress.lastPlayedLevel,
    canContinueCampaign: () => canContinueSavedGame(savedProgress) && !savedProgress.isLevelCompleted && savedProgress.lastPlayedLevel === savedProgress.highestUnlockedLevel && savedProgress.history.length > 0,
    getActiveRunInfo: () => ({
        mode: activeMode,
        label: activeMode === 'daily' ? 'Global Daily' : activeMode === 'seed' ? `Seed ${activeBlueprint.seedCode}` : `Level ${currentLevel}`,
        inProgress: board.length > 0 && !isLevelCompleted,
    }),
    getMeta: () => meta,
    onResumeActiveRun: () => {
        enterGameplayView();
    },
    onPlayCampaignContinue: () => {
        if (
            activeMode === 'campaign' &&
            board.length > 0 &&
            !isLevelCompleted &&
            currentLevel === savedProgress.highestUnlockedLevel &&
            history.length > 0
        ) {
            enterGameplayView();
            return;
        }
        const res = continueSavedGameProgress(savedProgress);
        if (
            res.allowed &&
            !res.progress.isLevelCompleted &&
            res.progress.lastPlayedLevel === savedProgress.highestUnlockedLevel &&
            res.progress.history.length > 0
        ) {
            restoreSavedCampaignSession(res.progress);
        } else {
            loadGeneratedRun('campaign', savedProgress.highestUnlockedLevel);
        }
        enterGameplayView();
    },
    onSelectLevel: (lvl: number) => {
        loadGeneratedRun('campaign', lvl);
        enterGameplayView();
    },
    onStartDailyChallenge: () => {
        loadGeneratedRun('daily', currentLevel);
        enterGameplayView();
    },
    onStartCustomSeed: (seedText: string) => {
        loadGeneratedRun('seed', currentLevel, { customSeed: seedText });
        enterGameplayView();
    },
    onRequestResetCampaign: () => {
        openConfirmModal({
            id: 'bse-reset-campaign-modal',
            titleHtml: `${svgIcon('restart', 18, 'color:#FF5E73;')} Reset Campaign?`,
            message: 'Campaign restarts at Level 1. Your coins, Evolution Lab unlocks, and daily streak stay 100% safe.',
            confirmLabelHtml: 'Reset to Level 1',
            confirmColor: '#FF3B5C',
            onConfirm: () => {
                clearActiveCampaignMech();
                const lvl1 = generateEvolutionLevel(1);
                savedProgress = startNewGameProgress(savedProgress, lvl1.board);
                coins = savedProgress.coins;
                loadGeneratedRun('campaign', 1);
                enterGameplayView();
                showToast('Fresh Campaign Started!');
            },
        });
    },
    onOpenSettings: () => openSettingsDialog(),
    onVisualConfigChanged: () => {
        applyThemeToAppShell();
        updateHUD();
        homeHub.refresh();
    },
    onWatchDoubleStreakAd: (bonusCoins: number) => {
        showSafeRewardedAd(
            'double_coins',
            showToast,
            () => {
                addCoins(bonusCoins);
                audioHaptics.playWin(false);
                showToast(`2x Streak Bonus: +${bonusCoins} Coins!`);
            },
            showToast
        );
    },
    onWatchFreeLabCoinsAd: () => {
        if (getFreeLabCoinsRemaining(meta) <= 0) {
            showToast('Daily Free Lab Coins limit reached! Come back tomorrow.');
            return;
        }
        showSafeRewardedAd(
            'double_coins',
            showToast,
            () => {
                const granted = recordFreeLabCoinsClaim(meta);
                addCoins(granted);
                audioHaptics.playWin(false);
                showToast(`Free Lab Vault: +${granted} Coins!`);
            },
            showToast
        );
    },
    onAddHints: (delta: number) => {
        hintsLeft = Math.max(0, hintsLeft + delta);
        persistState();
        updateHUD();
    },
    onWatchWheelAd: (onGranted: () => void) => {
        showSafeRewardedAd('double_coins', showToast, onGranted, showToast);
    },
    onToast: showToast,
});

function syncSolvedProgressDots(): void {
    const solvedColors: number[] = [];
    for (const tube of board) {
        if (isTubeComplete(tube)) solvedColors.push(tube[0]);
    }
    const totalColors = activeBlueprint.numColors;
    progressDotsBar.innerHTML = '';

    for (let i = 0; i < totalColors; i++) {
        const dot = document.createElement('span');
        const cid = solvedColors[i];
        if (cid !== undefined) {
            const pal = BALL_PALETTE[cid] || BALL_PALETTE[1];
            dot.style.cssText = `width:9px;height:9px;border-radius:999px;background:${pal.main};box-shadow:0 0 8px ${pal.glow};border:1px solid #fff;`;
        } else {
            dot.style.cssText = 'width:8px;height:8px;border-radius:999px;background:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.22);';
        }
        progressDotsBar.appendChild(dot);
    }
}

function updateHUD(): void {
    const nextCoinVal = Math.round(displayedCoins);
        if (nextCoinVal !== lastRenderedCoinVal || displayedCoins === coins) {
            lastRenderedCoinVal = displayedCoins === coins ? -1 : nextCoinVal;
            coinPill.innerHTML = `${svgIcon('coin', 16)} ${nextCoinVal}`;
        }

    if (activeMode === 'daily') {
        levelLabel.innerHTML = `${svgIcon('daily', 14, 'color:#3DF0FF;')} DAILY`;
        prevLvlBtn.style.opacity = '0.25';
        nextLvlBtn.style.opacity = '0.25';
    } else if (activeMode === 'seed') {
        levelLabel.innerHTML = `${svgIcon('share', 13, 'color:#C682FF;')} SEED`;
        prevLvlBtn.style.opacity = '0.25';
        nextLvlBtn.style.opacity = '0.25';
    } else {
        levelLabel.innerHTML = activeBlueprint.isBoss
            ? `${svgIcon('crown', 14)} Lv ${currentLevel}`
            : `Level ${currentLevel}`;
        prevLvlBtn.style.opacity = currentLevel > 1 ? '1' : '0.3';
        nextLvlBtn.style.opacity = currentLevel < savedProgress.highestUnlockedLevel ? '1' : '0.35';
    }

    if (mech.twist === 'mystery') {
        const hiddenLeft = mech.mysteryHidden.flat().filter(Boolean).length;
        twistBadge.innerHTML = `${svgIcon('mystery', 13)} ${hiddenLeft > 0 ? `MYSTERY (${hiddenLeft})` : 'ALL REVEALED'}`;
        twistBadge.style.color = '#DFB8FF';
    } else if (mech.twist === 'ice') {
        const remainingIce = mech.iceLocked.flat().filter(Boolean).length;
        twistBadge.innerHTML = `${svgIcon('ice', 13)} ${remainingIce > 0 ? `ICE LOCK (${remainingIce})` : 'ICE SHATTERED'}`;
        twistBadge.style.color = '#9BF6FF';
    } else if (mech.twist === 'portal') {
        twistBadge.innerHTML = `${svgIcon('portal', 13)} PORTAL FILTER`;
        twistBadge.style.color = '#78FFCB';
    } else if (mech.twist === 'bomb') {
        twistBadge.innerHTML = `${svgIcon('bomb', 13)} ${mech.bombDefused ? 'BOMB DEFUSED' : `DEFUSE IN ${mech.bombMovesLeft}`}`;
        twistBadge.style.color = !mech.bombDefused && mech.bombMovesLeft <= 5 ? '#FF5E73' : '#FFE066';
    } else if (mech.twist === 'key') {
        if (mech.vaultUnlocked) {
            twistBadge.innerHTML = `${svgIcon('key', 13)} VAULT UNLOCKED`;
        } else {
            const keyPal = mech.vaultKeyColor ? (BALL_PALETTE[mech.vaultKeyColor] || BALL_PALETTE[3]) : BALL_PALETTE[3];
            const swatch = `<span style="display:inline-block;width:11px;height:11px;border-radius:999px;background:${keyPal.main};border:1.5px solid #fff;box-shadow:0 0 8px ${keyPal.glow};"></span>`;
            twistBadge.innerHTML = `${svgIcon('key', 13)} KEY ${swatch} VAULT`;
        }
        twistBadge.style.color = '#FFE066';
    } else {
        twistBadge.innerHTML = activeBlueprint.isBoss
            ? `${svgIcon('crown', 13)} BOSS STAGE (2X)`
            : `${svgIcon('bolt', 13)} ${activeBlueprint.difficultyLabel.toUpperCase()}`;
        twistBadge.style.color = activeBlueprint.isBoss ? '#FFE066' : '#C8BCFF';
    }

    if (combo.multiplier >= 2) {
        feverText.innerHTML = `${svgIcon('flame', 12)} x${combo.multiplier} FEVER`;
        feverBox.style.opacity = '1';
        feverBox.style.transform = 'scale(1.04)';
    } else {
        feverBox.style.opacity = '0';
        feverBox.style.transform = 'scale(0.95)';
    }

    movesPill.innerText = `Moves: ${movesCount}`;
    syncSolvedProgressDots();

    undoCtrl.badge.style.display = 'flex';
    undoCtrl.badge.innerText = undosLeft > 0 ? String(undosLeft) : 'AD';
    undoCtrl.badge.style.fontSize = undosLeft > 0 ? '10.5px' : '8.5px';
    undoCtrl.badge.style.background = undosLeft > 0 ? '#00E58A' : '#FFB703';

    hintCtrl.badge.style.display = 'flex';
    hintCtrl.badge.innerText = hintsLeft > 0 ? String(hintsLeft) : 'AD';
    hintCtrl.badge.style.fontSize = hintsLeft > 0 ? '10.5px' : '8.5px';
    hintCtrl.badge.style.background = hintsLeft > 0 ? '#00E58A' : '#FFB703';

    magnetCtrl.badge.style.display = 'flex';
    magnetCtrl.badge.innerText = meta.magnetBoosters > 0 ? String(meta.magnetBoosters) : 'AD';
    magnetCtrl.badge.style.fontSize = meta.magnetBoosters > 0 ? '10.5px' : '8.5px';
    magnetCtrl.badge.style.background = meta.magnetBoosters > 0 ? '#FF6BF3' : '#FFB703';
    magnetCtrl.badge.style.color = meta.magnetBoosters > 0 ? '#1F0429' : '#1B1100';

    if (extraTubeAdded) {
        addTubeCtrl.caption.innerText = 'Maxed';
        addTubeCtrl.btn.style.opacity = '0.45';
    } else if (coins >= EXTRA_TUBE_COST) {
        addTubeCtrl.caption.innerHTML = `${EXTRA_TUBE_COST} ${svgIcon('coin', 11)}`;
        addTubeCtrl.btn.style.opacity = '1';
    } else {
        addTubeCtrl.caption.innerHTML = `${svgIcon('video', 11)} Free`;
        addTubeCtrl.btn.style.opacity = '1';
    }
}

function resizeCanvas(): void {
    const rect = canvasWrap.getBoundingClientRect();
    canvasCssW = Math.max(280, Math.floor(rect.width));
    canvasCssH = Math.max(240, Math.floor(rect.height));
    const isLowEndDevice = (navigator.hardwareConcurrency || 4) <= 4 || (((navigator as unknown as { deviceMemory?: number }).deviceMemory) || 4) <= 4;
    const dpr = Math.min(window.devicePixelRatio || 1, isLowEndDevice ? 1.15 : 1.5);

    canvas.width = Math.floor(canvasCssW * dpr);
    canvas.height = Math.floor(canvasCssH * dpr);
    if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    tubeRects = computeTubeRects(board.length || 5, canvasCssW, canvasCssH);
}

// --- Level Loading ---
function loadGeneratedRun(mode: ActiveMode, lvl: number, options?: { customSeed?: string }): void {
    isAutoFinishing = false;
    stopMultiplierMeter();
    activeMode = mode;
    currentLevel = lvl;

    const generated = mode === 'daily'
        ? generateDailyChallenge()
        : mode === 'seed'
            ? generateCustomSeedLevel(options?.customSeed || 'EVOLUTION')
            : generateEvolutionLevel(lvl);

    activeBlueprint = generated.blueprint;
    board = cloneBoard(generated.board);
    initialBoard = cloneBoard(generated.board);
    mech = createEvolutionMechanics(board, activeBlueprint.twist, activeBlueprint.seed, activeBlueprint.isBoss);
    initialMech = cloneMechanics(mech);

    history = [];
    mechHistory = [];
    undosLeft = DEFAULT_UNDOS;
    hintsLeft = DEFAULT_HINTS;
    extraTubeAdded = false;
    isLevelCompleted = false;
    movesCount = 0;
    undosUsedThisRun = 0;
    maxComboThisRun = 1;
    solvedTubesThisRun = 0;
    magnetsUsedThisRun = 0;
    dragSourceIdx = null;
    isDraggingBall = false;
    dragGhost = null;
    combo = createComboState();
    selectedTubeIdx = null;
    hintMove = null;
    flyingBalls = [];
    hiddenSlots.clear();
    isAnimating = false;
    winModal.style.display = 'none';

    tubeRects = computeTubeRects(board.length, canvasCssW, canvasCssH);
    persistState();
    updateHUD();

    if (activeBlueprint.twist !== 'classic') {
        const tipMap: Record<string, string> = {
            mystery: 'Mystery Twist: Uncover top balls to reveal hidden colors!',
            ice: 'Ice Lock: Complete any tube to shatter all frozen balls!',
            portal: 'Portal Tube: Glowing tube only accepts its matching color!',
            bomb: `Bomb Alert: Solve the glowing bomb color within ${mech.bombMovesLeft} moves!`,
            key: 'Golden Vault: Complete the Key-icon color to unlock the padlocked tube!',
        };
        showToast(tipMap[activeBlueprint.twist] || 'Evolution Twist Active!');
    } else if (activeBlueprint.isBoss) {
        showToast('Boss Stage! Clear for 2x Coins!');
    }
}

function restoreSavedCampaignSession(progress: SavedGameProgress): void {
    stopMultiplierMeter();
    activeMode = 'campaign';
    currentLevel = progress.currentLevel;
    const bp = generateEvolutionLevel(currentLevel).blueprint;
    activeBlueprint = bp;

    board = cloneBoard(progress.currentBoard!);
    initialBoard = cloneBoard(progress.initialBoard!);

    isAutoFinishing = false;
    const restoredMech = loadActiveCampaignMech(currentLevel, board);
    if (restoredMech) {
        mech = restoredMech.mech;
        initialMech = restoredMech.initialMech;
    } else if (progress.history.length === 0) {
        // Fresh unplayed level from an older save -> upgrade cleanly to v3.2 twist-verified board
        loadGeneratedRun('campaign', currentLevel);
        return;
    } else {
        mech = createEvolutionMechanics(board, 'classic', bp.seed, bp.isBoss);
        initialMech = cloneMechanics(mech);
    }

    history = progress.history.map(cloneBoard);
    mechHistory = history.map(b => createEvolutionMechanics(b, 'classic', bp.seed, bp.isBoss));

    coins = progress.coins;
    undosLeft = progress.undosLeft;
    hintsLeft = progress.hintsLeft;
    extraTubeAdded = progress.extraTubeAdded;
    isLevelCompleted = progress.isLevelCompleted;
    movesCount = history.length;
    undosUsedThisRun = 0;
    maxComboThisRun = 1;
    solvedTubesThisRun = countSolvedTubes(board);
    magnetsUsedThisRun = 0;
    dragSourceIdx = null;
    isDraggingBall = false;
    dragGhost = null;
    combo = createComboState();
    selectedTubeIdx = null;
    hintMove = null;
    flyingBalls = [];
    hiddenSlots.clear();
    isAnimating = false;
    winModal.style.display = 'none';

    tubeRects = computeTubeRects(board.length, canvasCssW, canvasCssH);
    updateHUD();
}

function restartCurrentBoard(): void {
    if (isAnimating || isAutoFinishing) return;
    stopMultiplierMeter();
    audioHaptics.playClick();
    if (!isLevelCompleted && movesCount >= 4 && meta.winStreak > 0) {
        registerWinStreak(meta, false);
        showToast('Level restarted (Win Streak reset)');
    }
    winModal.style.display = 'none';
    board = cloneBoard(initialBoard);
    mech = cloneMechanics(initialMech);
    history = [];
    mechHistory = [];
    undosLeft = DEFAULT_UNDOS;
    extraTubeAdded = false;
    isLevelCompleted = false;
    movesCount = 0;
    undosUsedThisRun = 0;
    maxComboThisRun = 1;
    solvedTubesThisRun = 0;
    magnetsUsedThisRun = 0;
    dragSourceIdx = null;
    isDraggingBall = false;
    dragGhost = null;
    combo = createComboState();
    selectedTubeIdx = null;
    hintMove = null;
    flyingBalls = [];
    hiddenSlots.clear();
    tubeRects = computeTubeRects(board.length, canvasCssW, canvasCssH);
    persistState();
    updateHUD();
}

// --- AAA Verified Solver Helpers, Trap Recovery & Auto-Finish ---
function findRecoveryUndoSteps(): number {
    const maxCheck = Math.min(history.length, 6);
    for (let steps = 1; steps <= maxCheck; steps++) {
        const idx = history.length - steps;
        const pastBoard = history[idx];
        const pastMech = mechHistory[idx];
        if (!pastBoard || !pastMech) continue;
        const check = solveEvolutionBoard(pastBoard, pastMech, 1300);
        if (check.solvable) return steps;
    }
    return 0;
}

function rewindHistoryFree(steps: number): void {
    let targetBoard: BoardState | undefined;
    let targetMech: EvolutionMechanicsState | undefined;
    for (let i = 0; i < steps && history.length > 0; i++) {
        targetBoard = history.pop();
        targetMech = mechHistory.pop();
    }
    if (!targetBoard) return;
    board = targetBoard;
    if (targetMech) mech = targetMech;
    selectedTubeIdx = null;
    hintMove = null;
    combo = createComboState();
    audioHaptics.playClick();
    tubeRects = computeTubeRects(board.length, canvasCssW, canvasCssH);
    persistState();
    updateHUD();
    showToast(`Rewound ${steps} move(s) back to winning path!`);
}

function runAutoFinishStep(): void {
    if (isLevelCompleted || homeHub.isOpen()) {
        isAutoFinishing = false;
        return;
    }
    const step = findAutoFinishStep(board, mech);
    if (!step) {
        isAutoFinishing = false;
        return;
    }
    executeEvolutionAnimatedMove(step.from, step.to, true);
}

function getRescueHooks() {
    return {
        onRescueTube: () => grantFreeExtraTubeViaAd(),
        onRescueUndo: () => {
            showSafeRewardedAd(
                'rescue_undo',
                showToast,
                () => {
                    undosLeft += 3;
                    if (!mech.bombDefused && mech.bombColor !== null && mech.bombMovesLeft === 0) {
                        mech.bombMovesLeft = 5;
                    }
                    updateHUD();
                    if (history.length > 0) performUndo();
                    showToast('+3 Free Undos Unlocked!');
                },
                showToast
            );
        },
        onRestartLevel: () => restartCurrentBoard(),
    };
}

// --- Move Execution with Multi-Ball Parabolic Chain + Block Blast / Candy Crush Dopamine Juice ---
function executeEvolutionAnimatedMove(fromIdx: number, toIdx: number, isAutoStep: boolean = false): void {
    const batchCount = countBatchMovable(board, mech, fromIdx, toIdx);
    if (batchCount <= 0) return;

    const prevSolved = countSolvedTubes(board);
    const prevComboMult = combo.multiplier;
    history.push(cloneBoard(board));
    mechHistory.push(cloneMechanics(mech));

    const fromRect = tubeRects[fromIdx];
    const toRect = tubeRects[toIdx];
    const movingColor = board[fromIdx][board[fromIdx].length - 1];
    const now = performance.now();

    const startFromLen = board[fromIdx].length;
    const startToLen = board[toIdx].length;

    for (let k = 0; k < batchCount; k++) {
        const b = board[fromIdx].pop();
        if (b !== undefined) board[toIdx].push(b);
    }

    const events = syncMechanicsAfterMove(board, mech, fromIdx, toIdx, batchCount, prevSolved);

    combo = registerComboMove(combo);
    if (combo.multiplier > maxComboThisRun) maxComboThisRun = combo.multiplier;
    movesCount++;
    hintMove = null;
    selectedTubeIdx = null;
    isAnimating = true;
    flyingBalls = [];
    hiddenSlots.clear();

    fx.triggerTubeTilt(fromIdx, toRect.x >= fromRect.x ? 1 : -1);
    const staggerMs = isAutoStep ? 26 : 44;
    const flightMs = isAutoStep ? 128 : 185;

    for (let k = 0; k < batchCount; k++) {
        const srcSlot = startFromLen - 1 - k;
        const dstSlot = startToLen + k;
        const fromPos = getSlotCenter(fromRect, srcSlot, k === 0);
        const toPos = getSlotCenter(toRect, dstSlot, false);
        const arcPeakY = Math.min(fromRect.y, toRect.y) - 40 - k * 8;

        hiddenSlots.add(`${toIdx}:${dstSlot}`);
        flyingBalls.push({
            colorId: movingColor,
            fromX: fromPos.x,
            fromY: fromPos.y,
            toX: toPos.x,
            toY: toPos.y,
            ctrlX: (fromPos.x + toPos.x) / 2,
            ctrlY: arcPeakY,
            startTime: now + k * staggerMs,
            durationMs: flightMs,
            toTubeIdx: toIdx,
            toSlotIdx: dstSlot,
        });
    }

    const totalMs = flightMs + (batchCount - 1) * staggerMs;
    window.setTimeout(() => {
        flyingBalls = [];
        hiddenSlots.clear();
        isAnimating = false;

        for (let k = 0; k < batchCount; k++) {
            fx.addSquash(toIdx, startToLen + k);
        }
        const topLandPos = getSlotCenter(toRect, startToLen + batchCount - 1, false);
        const landPal = BALL_PALETTE[movingColor] || BALL_PALETTE[1];
        fx.spawnImpactRing(topLandPos.x, topLandPos.y + toRect.ballRadius * 0.48, toRect.width * 0.44, landPal.glow);
        audioHaptics.playDrop(combo.count);

        let triggeredBigPraise = false;

        if (events.revealedCount > 0) {
            meta.mysteryRevealedTotal += events.revealedCount;
            saveEvolutionMeta(meta);
            audioHaptics.playMysteryReveal();
        }

        if (events.newlySolvedTubes > 0 && isTubeComplete(board[toIdx])) {
            solvedTubesThisRun += events.newlySolvedTubes;
            if (incrementDailyQuest(meta, 'seal_tubes', events.newlySolvedTubes)) {
                showToast('Daily Quest Ready! Claim +150 Coins on Home!');
            }
            const microBonus = combo.multiplier >= 2 ? 10 : 5;
            addCoins(microBonus);
            audioHaptics.playTubeComplete();
            fx.spawnTubeCelebration(toRect, movingColor, toIdx);
            fx.spawnCoinPop(toRect.x + toRect.width / 2, toRect.y + 8, microBonus, combo.multiplier >= 2 ? 5 : 3);

            const praiseWords = [
                { t: 'SWEET!', c: '#52FFA8', tier: 1 as const },
                { t: 'BRILLIANT!', c: '#3DF0FF', tier: 2 as const },
                { t: 'AMAZING!', c: '#FFE066', tier: 2 as const },
                { t: 'UNSTOPPABLE!', c: '#FF6BD6', tier: 3 as const },
                { t: 'GENIUS!', c: '#FFD166', tier: 3 as const },
            ];
            const pick = praiseWords[Math.min(praiseWords.length - 1, Math.max(0, solvedTubesThisRun - 1))];
            fx.triggerPraise(pick.t, combo.multiplier >= 2 ? `x${combo.multiplier} FEVER CHAIN` : 'TUBE SEALED!', pick.c);
            audioHaptics.playPraiseChime(pick.tier);
            triggeredBigPraise = true;
        }

        if (events.shatteredCount > 0) {
            meta.iceShatteredTotal += events.shatteredCount;
            saveEvolutionMeta(meta);
            audioHaptics.playIceBreak();
            fx.spawnIceShatter(toRect);
            triggeredBigPraise = true;
        }

        if (events.vaultUnlocked && mech.vaultLockedTube !== null) {
            const vRect = tubeRects[mech.vaultLockedTube];
            if (vRect) fx.spawnVaultUnlock(vRect);
            addCoins(VAULT_UNLOCK_BONUS_COINS);
            if (vRect) fx.spawnCoinPop(vRect.x + vRect.width / 2, vRect.y + vRect.height * 0.4, VAULT_UNLOCK_BONUS_COINS, 7);
            audioHaptics.playVaultUnlock();
            showToast(`Golden Vault Opened! +${VAULT_UNLOCK_BONUS_COINS} Bonus Coins!`);
            triggeredBigPraise = true;
        }

        if (events.bombDefused) {
            audioHaptics.playPraiseChime(3);
            fx.triggerPraise('BOMB DEFUSED!', 'Clutch Save!', '#52FFA8');
            triggeredBigPraise = true;
        }

        if (events.goldenOrbClaimed) {
            addCoins(GOLDEN_ORB_BONUS_COINS);
            fx.spawnCoinPop(toRect.x + toRect.width / 2, toRect.y + 6, GOLDEN_ORB_BONUS_COINS, 7);
            fx.triggerPraise('GOLDEN ORB!', `+${GOLDEN_ORB_BONUS_COINS} Bonus Coins!`, '#FFE066');
            audioHaptics.playVaultUnlock();
            triggeredBigPraise = true;
        }

        if (combo.multiplier >= 3 && prevComboMult < 3) {
            if (incrementDailyQuest(meta, 'fever_hits', 1)) {
                showToast('Daily Quest Ready! Claim +200 Coins on Home!');
            }
        }

        if (!triggeredBigPraise) {
            if (combo.multiplier >= 5 && prevComboMult < 5) {
                fx.triggerPraise('MAX FEVER x5!', 'On Fire!', '#FFE066');
                audioHaptics.playPraiseChime(3);
            } else if (combo.multiplier >= 3 && prevComboMult < 3) {
                fx.triggerPraise('SUPER COMBO x3!', 'Keep Going!', '#3DF0FF');
                audioHaptics.playPraiseChime(2);
            } else if (batchCount >= 3) {
                fx.triggerPraise('TRIPLE POUR!', '+Momentum', '#C682FF');
                audioHaptics.playPraiseChime(1);
            }
        }

        persistState();
        updateHUD();

        if (isGameWon(board)) {
            isAutoFinishing = false;
            handleLevelWon();
            return;
        }

        if (events.bombExploded) {
            isAutoFinishing = false;
            audioHaptics.playError();
            fx.triggerShake(9);
            openDeadlockRescueModal('bomb', getRescueHooks());
            return;
        }

        if (isAutoFinishing) {
            window.setTimeout(runAutoFinishStep, 42);
            return;
        }

        if (isAutoFinishReady(board, mech)) {
            isAutoFinishing = true;
            fx.triggerPraise('AUTO-FINISH!', 'Victory Cascade!', '#52FFA8');
            audioHaptics.playPraiseChime(3);
            window.setTimeout(runAutoFinishStep, 180);
            return;
        }

        if (!hasAnyUsefulMove(board, mech)) {
            audioHaptics.playError();
            openDeadlockRescueModal('deadlock', getRescueHooks());
        }
    }, totalMs + 16);

    updateHUD();
}

function syncWinChestUI(): void {
    const chestText = document.getElementById('v2WinChestText');
    const chestFill = document.getElementById('v2WinChestFill') as HTMLDivElement | null;
    const claimBtn = document.getElementById('v2WinClaimChestBtn') as HTMLButtonElement | null;
    const pct = Math.min(100, Math.round((meta.starChestProgress / STAR_CHEST_TARGET) * 100));
    const ready = meta.starChestProgress >= STAR_CHEST_TARGET;

    if (chestText) chestText.innerText = `${meta.starChestProgress} / ${STAR_CHEST_TARGET}`;
    if (chestFill) chestFill.style.width = `${pct}%`;
    if (claimBtn) {
        claimBtn.style.display = ready ? 'block' : 'none';
        claimBtn.innerText = `Open Star Chest (+${STAR_CHEST_REWARD_COINS} Coins!)`;
    }
}

function handleLevelWon(): void {
    isLevelCompleted = true;
    multiplierClaimed = false;
    audioHaptics.playWin(activeBlueprint.isBoss);
    fx.spawnVictoryConfetti(canvasCssW);

    const starsEarned = calculateStarRating(movesCount, activeBlueprint.numColors, undosUsedThisRun, extraTubeAdded);
    const streakInfo = registerWinStreak(meta, true);
    const comboBonus = maxComboThisRun > 1 ? (maxComboThisRun - 1) * 15 : 0;
    const bossMultiplier = activeBlueprint.isBoss ? 2 : 1;
    const streakMultiplier = 1 + streakInfo.bonusPct / 100;
    let grantedCoins = 0;

    if (activeMode === 'daily') {
        const today = getTodayDateKey();
        const firstToday = !meta.dailyCompletedDates.includes(today);
        const rawBase = firstToday ? 250 : 50;
        if (firstToday) {
            meta.dailyCompletedDates.push(today);
            meta.starChestProgress = Math.min(STAR_CHEST_TARGET, meta.starChestProgress + 1);
        }
        grantedCoins = Math.round((rawBase + comboBonus) * streakMultiplier);
        const prevBest = meta.bestDailyMoves[today];
        if (!prevBest || movesCount < prevBest) {
            meta.bestDailyMoves[today] = movesCount;
        }
        if (maxComboThisRun > meta.bestComboEver) meta.bestComboEver = maxComboThisRun;
        meta.totalWins++;
        incrementDailyQuest(meta, 'win_levels', 1);
        saveEvolutionMeta(meta);
        addCoins(grantedCoins);
    } else if (activeMode === 'seed') {
        grantedCoins = Math.round((60 + comboBonus) * streakMultiplier);
        if (maxComboThisRun > meta.bestComboEver) meta.bestComboEver = maxComboThisRun;
        meta.totalWins++;
        saveEvolutionMeta(meta);
        addCoins(grantedCoins);
    } else {
        clearActiveCampaignMech();
        const baseReward = Math.round((LEVEL_CLEAR_REWARD * bossMultiplier + comboBonus) * streakMultiplier);
        const result = recordLevelCompletion(savedProgress, currentLevel, board, baseReward);
        savedProgress = result.progress;
        coins = savedProgress.coins;
        grantedCoins = result.rewardGranted ? result.rewardAmount : 0;
        recordLevelStarsAndChest(meta, currentLevel, starsEarned, result.rewardGranted, maxComboThisRun);
        meta.totalWins++;
        incrementDailyQuest(meta, 'win_levels', 1);
        saveEvolutionMeta(meta);
    }

    lastWinReward = grantedCoins;
    lastWinShareText = buildViralShareText({
        seedCode: activeBlueprint.seedCode,
        isDaily: activeMode === 'daily',
        level: currentLevel,
        moves: movesCount,
        undosUsed: undosUsedThisRun,
        maxCombo: maxComboThisRun,
        twist: activeBlueprint.twist,
        stars: starsEarned,
    });

    const badge = document.getElementById('v2WinBadge');
    const starsEl = document.getElementById('v2WinStars');
    const title = document.getElementById('v2WinTitle');
    const stats = document.getElementById('v2WinStats');
    const reward = document.getElementById('v2WinReward');
    const curiosityEl = document.getElementById('v2WinCuriosity');
    const nextBtn = document.getElementById('v2NextLevelBtn') as HTMLButtonElement | null;

    if (badge) {
        badge.innerHTML = activeMode === 'daily'
            ? svgIcon('daily', 42, 'color:#3DF0FF;')
            : activeBlueprint.isBoss
                ? svgIcon('crown', 44)
                : svgIcon('trophy', 44);
    }
    if (starsEl) {
        let html = '';
        for (let s = 0; s < 3; s++) {
            const earned = s < starsEarned;
            const delay = (0.14 + s * 0.2).toFixed(2);
            html += earned
                ? `<span class="bse-star-pop" style="animation-delay:${delay}s;filter:drop-shadow(0 0 10px rgba(255,208,0,0.65));">${svgIcon('star', 32)}</span>`
                : `<span style="opacity:0.55;">${svgIcon('starEmpty', 30)}</span>`;
        }
        starsEl.innerHTML = html;
    }
    if (title) {
        title.innerText = activeMode === 'daily'
            ? 'Global Daily Cleared!'
            : activeMode === 'seed'
                ? 'Seed Challenge Won!'
                : activeBlueprint.isBoss
                    ? `Boss Level ${currentLevel} Cleared!`
                    : `Level ${currentLevel} Cleared!`;
    }
    if (stats) {
        const streakPart = streakInfo.winStreak >= 2 ? ` • 🔥 Streak ${streakInfo.winStreak} (+${streakInfo.bonusPct}%)` : '';
        stats.innerText = `${movesCount} Moves • ${undosUsedThisRun} Undos • Max Fever x${maxComboThisRun}${streakPart}`;
    }
    if (reward) {
        reward.innerHTML = grantedCoins > 0
            ? `+${grantedCoins} Coins Earned ${svgIcon('coin', 16)}`
            : 'Level Mastered! (Replay)';
    }

    const nextUnlock = getNextCuriosityUnlock(savedProgress.highestUnlockedLevel);
    if (curiosityEl) {
        if (nextUnlock && activeMode === 'campaign') {
            curiosityEl.style.display = 'inline-block';
            curiosityEl.innerText = `Next Unlock: ${nextUnlock.label} in ${nextUnlock.levelsAway} Lv`;
        } else {
            curiosityEl.style.display = 'none';
        }
    }

    if (nextBtn) {
        nextBtn.innerText = activeMode === 'campaign' ? `Next Level ${currentLevel + 1} ▶` : 'Back to Campaign ▶';
    }

    syncWinChestUI();
    updateHUD();
    window.setTimeout(() => {
        winModal.style.display = 'flex';
        startMultiplierMeter();
    }, 340);
}

// --- Controls & Actions ---
function performUndo(): void {
    if (isAnimating || isAutoFinishing || isLevelCompleted) return;
    if (history.length === 0) {
        audioHaptics.playError();
        showToast('Nothing to undo yet');
        return;
    }
    if (undosLeft <= 0) {
        showSafeRewardedAd(
            'undo',
            showToast,
            () => {
                undosLeft = DEFAULT_UNDOS;
                updateHUD();
                performUndo();
                showToast('+5 Free Undos Unlocked!');
            },
            showToast
        );
        return;
    }

    const prevBoard = history.pop();
    const prevMech = mechHistory.pop();
    if (!prevBoard) return;

    // Detect clean single-pour diff for smooth reverse-arc Undo flight animation
    let revFrom = -1;
    let revTo = -1;
    let revCount = 0;
    let revColor = 0;
    let canAnimateUndo = board.length === prevBoard.length;
    if (canAnimateUndo) {
        const lost: number[] = [];
        const gained: number[] = [];
        for (let i = 0; i < board.length; i++) {
            if (board[i].length > prevBoard[i].length) lost.push(i);
            else if (prevBoard[i].length > board[i].length) gained.push(i);
        }
        if (lost.length === 1 && gained.length === 1) {
            revFrom = lost[0];
            revTo = gained[0];
            const diffL = board[revFrom].length - prevBoard[revFrom].length;
            const diffG = prevBoard[revTo].length - board[revTo].length;
            if (diffL > 0 && diffL === diffG) {
                revCount = diffL;
                revColor = board[revFrom][board[revFrom].length - 1];
            } else {
                canAnimateUndo = false;
            }
        } else {
            canAnimateUndo = false;
        }
    }

    const oldFromLen = revFrom >= 0 ? board[revFrom].length : 0;
    const oldToLen = revTo >= 0 ? board[revTo].length : 0;

    board = prevBoard;
    if (prevMech) mech = prevMech;
    undosLeft--;
    undosUsedThisRun++;
    selectedTubeIdx = null;
    hintMove = null;
    combo = createComboState();
    tubeRects = computeTubeRects(board.length, canvasCssW, canvasCssH);

    if (canAnimateUndo && revFrom >= 0 && revTo >= 0 && tubeRects[revFrom] && tubeRects[revTo]) {
        const fromRect = tubeRects[revFrom];
        const toRect = tubeRects[revTo];
        const now = performance.now();
        const flightMs = 165;
        const staggerMs = 30;

        isAnimating = true;
        flyingBalls = [];
        hiddenSlots.clear();
        fx.triggerTubeTilt(revFrom, toRect.x >= fromRect.x ? 1 : -1);
        audioHaptics.playPickup();

        for (let k = 0; k < revCount; k++) {
            const srcSlot = oldFromLen - 1 - k;
            const dstSlot = oldToLen + k;
            const fromPos = getSlotCenter(fromRect, srcSlot, false);
            const toPos = getSlotCenter(toRect, dstSlot, false);
            hiddenSlots.add(`${revTo}:${dstSlot}`);
            flyingBalls.push({
                colorId: revColor,
                fromX: fromPos.x,
                fromY: fromPos.y,
                toX: toPos.x,
                toY: toPos.y,
                ctrlX: (fromPos.x + toPos.x) * 0.5,
                ctrlY: Math.min(fromRect.y, toRect.y) - 38 - k * 8,
                startTime: now + k * staggerMs,
                durationMs: flightMs,
                toTubeIdx: revTo,
                toSlotIdx: dstSlot,
            });
        }

        const totalMs = flightMs + (revCount - 1) * staggerMs;
        window.setTimeout(() => {
            flyingBalls = [];
            hiddenSlots.clear();
            isAnimating = false;
            for (let k = 0; k < revCount; k++) {
                fx.addSquash(revTo, oldToLen + k);
            }
            const pal = BALL_PALETTE[revColor] || BALL_PALETTE[1];
            const landPos = getSlotCenter(toRect, oldToLen + revCount - 1, false);
            fx.spawnImpactRing(landPos.x, landPos.y + toRect.ballRadius * 0.45, toRect.width * 0.42, pal.glow);
            audioHaptics.playClick();
            persistState();
            updateHUD();
        }, totalMs + 16);

        updateHUD();
        return;
    }

    audioHaptics.playClick();
    persistState();
    updateHUD();
}

function triggerSmartHint(): void {
    if (isAnimating || isAutoFinishing || isLevelCompleted) return;
    if (hintMove && isEvolutionMoveValid(board, mech, hintMove.from, hintMove.to)) {
        const autoMove = hintMove;
        executeEvolutionAnimatedMove(autoMove.from, autoMove.to);
        return;
    }
    if (hintsLeft <= 0) {
        showSafeRewardedAd(
            'hint',
            showToast,
            () => {
                hintsLeft = 2;
                updateHUD();
                triggerSmartHint();
                showToast('+2 Smart Hints Unlocked!');
            },
            showToast
        );
        return;
    }

    const result = findBestVerifiedMove(board, mech, 2200);
    if (result.status === 'move') {
        hintsLeft--;
        hintMove = result.move;
        selectedTubeIdx = result.move.from;
        audioHaptics.playPickup();
        showToast(`Best Move (${result.remainingMoves} left) • Tap Hint again to auto-move`);
        persistState();
        updateHUD();
        return;
    }

    // Player entered a dead-end trap: do NOT waste their hint or give a ping-pong move!
    audioHaptics.playError();
    const stepsBack = findRecoveryUndoSteps();
    if (stepsBack > 0) {
        openConfirmModal({
            id: 'bse-trap-recovery-modal',
            titleHtml: `${svgIcon('undo', 19, 'color:#FFE066;')} Trap Detected!`,
            message: `Your last ${stepsBack} move(s) led to a dead-end. Rewind ${stepsBack} step(s) for FREE to get back on a winning path, or add an Extra Tube.`,
            confirmLabelHtml: `${svgIcon('undo', 15)} Rewind ${stepsBack} Step(s) (Free)`,
            altLabelHtml: !extraTubeAdded ? `${svgIcon('video', 15)} Watch Ad (+1 Free Tube)` : undefined,
            onConfirm: () => rewindHistoryFree(stepsBack),
            onAlt: !extraTubeAdded ? () => grantFreeExtraTubeViaAd() : undefined,
        });
    } else {
        openDeadlockRescueModal('deadlock', getRescueHooks());
    }
}

function addExtraTubeNow(): void {
    if (extraTubeAdded) return;
    board.push([]);
    mech.mysteryHidden.push([]);
    mech.iceLocked.push([]);
    extraTubeAdded = true;
    selectedTubeIdx = null;
    hintMove = null;
    tubeRects = computeTubeRects(board.length, canvasCssW, canvasCssH);
    audioHaptics.playTubeComplete();
    persistState();
    updateHUD();
    showToast('Extra Tube Added!');
}

function grantFreeExtraTubeViaAd(): void {
    if (extraTubeAdded) {
        showToast('Extra tube already added on this level');
        return;
    }
    showSafeRewardedAd(
        'rescue_tube',
        showToast,
        () => {
            addExtraTubeNow();
        },
        showToast
    );
}

// --- ⚡ AAA Color Magnet Power-Up (Animated Plasma Beams + Parabolic Fly-In + Fair Cap) ---
function executeColorMagnetNow(): boolean {
    if (magnetsUsedThisRun >= MAX_MAGNETS_PER_LEVEL) {
        audioHaptics.playError();
        showToast(`Max ${MAX_MAGNETS_PER_LEVEL} Magnets per level — finish strong!`);
        return false;
    }

    const unsolvedColors = Array.from(
        new Set(board.filter(t => t.length > 0 && !isTubeComplete(t)).flat())
    );
    if (unsolvedColors.length === 0) {
        showToast('All colors are already solved!');
        return false;
    }

    // Smart priority: active Bomb -> active Vault Key -> strongest pure stack
    let chosenColor = unsolvedColors[0];
    if (!mech.bombDefused && mech.bombColor !== null && unsolvedColors.includes(mech.bombColor)) {
        chosenColor = mech.bombColor;
    } else if (!mech.vaultUnlocked && mech.vaultKeyColor !== null && unsolvedColors.includes(mech.vaultKeyColor)) {
        chosenColor = mech.vaultKeyColor;
    } else {
        let bestScore = -1;
        for (const c of unsolvedColors) {
            let maxPure = 0;
            for (const t of board) {
                if (t.length > 0 && t.every(b => b === c)) maxPure = Math.max(maxPure, t.length);
            }
            if (maxPure > bestScore) {
                bestScore = maxPure;
                chosenColor = c;
            }
        }
    }

    // Choose target tube
    let targetIdx = -1;
    let bestPureLen = 0;
    for (let t = 0; t < board.length; t++) {
        if (isTubeVaultLocked(mech, t)) continue;
        const pCol = mech.portalTubeColors[t];
        if (pCol !== undefined && pCol !== chosenColor) continue;
        if (board[t].length > 0 && board[t].every(b => b === chosenColor) && board[t].length > bestPureLen) {
            bestPureLen = board[t].length;
            targetIdx = t;
        }
    }
    if (targetIdx === -1) {
        for (let t = 0; t < board.length; t++) {
            if (isTubeVaultLocked(mech, t)) continue;
            const pCol = mech.portalTubeColors[t];
            if (pCol !== undefined && pCol !== chosenColor) continue;
            if (board[t].length === 0) {
                targetIdx = t;
                if (pCol === chosenColor) break;
            }
        }
    }
    if (targetIdx === -1) {
        let bestCount = -1;
        for (let t = 0; t < board.length; t++) {
            if (isTubeVaultLocked(mech, t) || isTubeComplete(board[t])) continue;
            const pCol = mech.portalTubeColors[t];
            if (pCol !== undefined && pCol !== chosenColor) continue;
            const cnt = board[t].filter(b => b === chosenColor).length;
            if (cnt > bestCount) {
                bestCount = cnt;
                targetIdx = t;
            }
        }
    }
    if (targetIdx === -1) return false;

    const prevSolved = countSolvedTubes(board);
    history.push(cloneBoard(board));
    mechHistory.push(cloneMechanics(mech));

    const targetRect = tubeRects[targetIdx];
    const pal = BALL_PALETTE[chosenColor] || BALL_PALETTE[1];

    // Capture exact visual origin positions of all pulled balls BEFORE updating logical board
    const pulledOrigins: Array<{ x: number; y: number }> = [];
    const existingKeptCount = board[targetIdx].filter(b => b === chosenColor).length;

    const displaced: Array<{ color: number; myst: boolean; ice: boolean }> = [];
    for (let i = 0; i < board[targetIdx].length; i++) {
        if (board[targetIdx][i] !== chosenColor) {
            displaced.push({
                color: board[targetIdx][i],
                myst: Boolean(mech.mysteryHidden[targetIdx]?.[i]),
                ice: Boolean(mech.iceLocked[targetIdx]?.[i]),
            });
        }
    }

    let dPtr = 0;
    for (let t = 0; t < board.length; t++) {
        if (t === targetIdx) continue;
        const srcRect = tubeRects[t];
        const newTube: number[] = [];
        const newMyst: boolean[] = [];
        const newIce: boolean[] = [];
        for (let i = 0; i < board[t].length; i++) {
            if (board[t][i] === chosenColor) {
                if (srcRect) {
                    pulledOrigins.push(getSlotCenter(srcRect, i, false));
                }
                if (dPtr < displaced.length) {
                    const rep = displaced[dPtr++];
                    newTube.push(rep.color);
                    newMyst.push(rep.myst);
                    newIce.push(rep.ice);
                }
            } else {
                newTube.push(board[t][i]);
                newMyst.push(Boolean(mech.mysteryHidden[t]?.[i]));
                newIce.push(Boolean(mech.iceLocked[t]?.[i]));
            }
        }
        board[t] = newTube;
        mech.mysteryHidden[t] = newMyst;
        mech.iceLocked[t] = newIce;
    }

    board[targetIdx] = Array.from({ length: TUBE_CAPACITY }, () => chosenColor);
    mech.mysteryHidden[targetIdx] = Array.from({ length: TUBE_CAPACITY }, () => false);
    mech.iceLocked[targetIdx] = Array.from({ length: TUBE_CAPACITY }, () => false);

    for (let t = 0; t < board.length; t++) {
        const len = board[t].length;
        if (len > 0 && mech.mysteryHidden[t]?.[len - 1]) {
            mech.mysteryHidden[t][len - 1] = false;
        }
    }

    const newlySolved = Math.max(1, countSolvedTubes(board) - prevSolved);
    let shattered = 0;
    if (newlySolved > 0) {
        for (let t = 0; t < mech.iceLocked.length; t++) {
            for (let i = 0; i < mech.iceLocked[t].length; i++) {
                if (mech.iceLocked[t][i]) {
                    mech.iceLocked[t][i] = false;
                    shattered++;
                }
            }
        }
    }
    if (!mech.bombDefused && mech.bombColor === chosenColor) {
        mech.bombDefused = true;
    }
    let vaultOpened = false;
    if (!mech.vaultUnlocked && mech.vaultKeyColor === chosenColor) {
        mech.vaultUnlocked = true;
        vaultOpened = true;
    }
    let goldenClaimed = false;
    if (!mech.goldenOrbClaimed && mech.goldenOrbColor === chosenColor) {
        mech.goldenOrbClaimed = true;
        goldenClaimed = true;
    }

    selectedTubeIdx = null;
    hintMove = null;
    movesCount++;
    magnetsUsedThisRun++;
    solvedTubesThisRun += newlySolved;

    // Launch real-time magnetic plasma beams + staggered parabolic fly-in orbs!
    isAnimating = true;
    flyingBalls = [];
    hiddenSlots.clear();
    const now = performance.now();
    const flightMs = 310;
    const staggerMs = 55;

    if (targetRect && pulledOrigins.length > 0) {
        const mouthX = targetRect.x + targetRect.width / 2;
        const mouthY = targetRect.y + 8;
        fx.spawnMagnetBeams(pulledOrigins, mouthX, mouthY, pal.glow);

        pulledOrigins.forEach((orig, idx) => {
            const dstSlot = Math.min(TUBE_CAPACITY - 1, existingKeptCount + idx);
            const dstPos = getSlotCenter(targetRect, dstSlot, false);
            hiddenSlots.add(`${targetIdx}:${dstSlot}`);
            fx.spawnBurst(orig.x, orig.y, pal.glow, 8, 'spark');

            flyingBalls.push({
                colorId: chosenColor,
                fromX: orig.x,
                fromY: orig.y,
                toX: dstPos.x,
                toY: dstPos.y,
                ctrlX: (orig.x + dstPos.x) * 0.5,
                ctrlY: Math.min(orig.y, targetRect.y) - 56 - idx * 8,
                startTime: now + idx * staggerMs,
                durationMs: flightMs,
                toTubeIdx: targetIdx,
                toSlotIdx: dstSlot,
            });
        });
    }

    audioHaptics.playMagnetBeam();
    updateHUD();

    const totalMs = pulledOrigins.length > 0 ? flightMs + (pulledOrigins.length - 1) * staggerMs : 80;
    window.setTimeout(() => {
        flyingBalls = [];
        hiddenSlots.clear();
        isAnimating = false;

        if (targetRect) {
            for (let s = 0; s < TUBE_CAPACITY; s++) fx.addSquash(targetIdx, s);
            const topPos = getSlotCenter(targetRect, TUBE_CAPACITY - 1, false);
            fx.spawnImpactRing(topPos.x, topPos.y + targetRect.ballRadius * 0.45, targetRect.width * 0.46, pal.glow);
            fx.spawnTubeCelebration(targetRect, chosenColor, targetIdx);
            fx.spawnCoinPop(targetRect.x + targetRect.width / 2, targetRect.y + 8, 10, 5);
        }

        incrementDailyQuest(meta, 'seal_tubes', newlySolved);
        addCoins(10);
        if (goldenClaimed) {
            addCoins(GOLDEN_ORB_BONUS_COINS);
            if (targetRect) fx.spawnCoinPop(targetRect.x + targetRect.width / 2, targetRect.y + 6, GOLDEN_ORB_BONUS_COINS, 7);
        }
        fx.triggerPraise('MAGNET SEAL!', goldenClaimed ? `+${10 + GOLDEN_ORB_BONUS_COINS} Golden Seal!` : 'Full Tube Locked!', '#FF74F6');
        audioHaptics.playTubeComplete();

        if (shattered > 0 && targetRect) {
            audioHaptics.playIceBreak();
            fx.spawnIceShatter(targetRect);
        }
        if (vaultOpened && mech.vaultLockedTube !== null) {
            const vRect = tubeRects[mech.vaultLockedTube];
            if (vRect) {
                fx.spawnVaultUnlock(vRect);
                fx.spawnCoinPop(vRect.x + vRect.width / 2, vRect.y + vRect.height * 0.4, VAULT_UNLOCK_BONUS_COINS, 7);
            }
            addCoins(VAULT_UNLOCK_BONUS_COINS);
            audioHaptics.playVaultUnlock();
        }

        persistState();
        updateHUD();

        if (isGameWon(board)) {
            handleLevelWon();
        } else if (isAutoFinishReady(board, mech)) {
            isAutoFinishing = true;
            fx.triggerPraise('AUTO-FINISH!', 'Victory Cascade!', '#52FFA8');
            window.setTimeout(runAutoFinishStep, 200);
        }
    }, totalMs + 20);

    return true;
}

function triggerColorMagnetBooster(): void {
    if (isAnimating || isAutoFinishing || isLevelCompleted) return;
    if (magnetsUsedThisRun >= MAX_MAGNETS_PER_LEVEL) {
        audioHaptics.playError();
        showToast(`Max ${MAX_MAGNETS_PER_LEVEL} Magnets per level — finish strong!`);
        return;
    }
    if (meta.magnetBoosters > 0) {
        meta.magnetBoosters--;
        saveEvolutionMeta(meta);
        if (!executeColorMagnetNow()) {
            meta.magnetBoosters++;
            saveEvolutionMeta(meta);
        }
        updateHUD();
        return;
    }

    openConfirmModal({
        id: 'bse-magnet-booster-modal',
        titleHtml: `${svgIcon('magnet', 20, 'color:#FF6BF3;')} Color Magnet Booster`,
        message: 'Instantly pulls and seals 1 complete color tube (even breaks Ice, Vaults & Bombs)!',
        confirmLabelHtml: coins >= MAGNET_BOOSTER_COST
            ? `Use Magnet (${MAGNET_BOOSTER_COST} ${svgIcon('coin', 14)})`
            : `${svgIcon('video', 15)} Watch Ad (Free Magnet)`,
        altLabelHtml: coins >= MAGNET_BOOSTER_COST ? `${svgIcon('video', 15)} Watch Ad (Free Magnet)` : undefined,
        onConfirm: () => {
            if (coins >= MAGNET_BOOSTER_COST) {
                addCoins(-MAGNET_BOOSTER_COST);
                executeColorMagnetNow();
            } else {
                showSafeRewardedAd('hint', showToast, () => { executeColorMagnetNow(); }, showToast);
            }
        },
        onAlt: coins >= MAGNET_BOOSTER_COST
            ? () => showSafeRewardedAd('hint', showToast, () => { executeColorMagnetNow(); }, showToast)
            : undefined,
    });
}

// --- Pointer Input (Both Crisp Tap-to-Pour & AAA Drag-to-Pour!) ---
function hitTestTube(px: number, py: number): number {
    for (let i = 0; i < tubeRects.length; i++) {
        const r = tubeRects[i];
        if (px >= r.x - 7 && px <= r.x + r.width + 7 && py >= r.y - 26 && py <= r.y + r.height + 18) {
            return i;
        }
    }
    return -1;
}

function clearDragState(): void {
    if (dragSourceIdx !== null && isDraggingBall) {
        const topIdx = board[dragSourceIdx]?.length - 1;
        if (topIdx >= 0) hiddenSlots.delete(`${dragSourceIdx}:${topIdx}`);
    }
    dragSourceIdx = null;
    isDraggingBall = false;
    dragGhost = null;
}

canvas.addEventListener('pointerdown', (e) => {
    if (isAnimating || isAutoFinishing || isLevelCompleted || homeHub.isOpen()) return;
    const bounds = canvas.getBoundingClientRect();
    const px = e.clientX - bounds.left;
    const py = e.clientY - bounds.top;

    const clickedIdx = hitTestTube(px, py);
    if (clickedIdx === -1) {
        selectedTubeIdx = null;
        clearDragState();
        return;
    }

    if (isTubeVaultLocked(mech, clickedIdx)) {
        audioHaptics.playError();
        fx.triggerShake(3.5);
        showToast('Vault Locked! Complete the Key-icon color to unlock.');
        return;
    }

    if (selectedTubeIdx === null) {
        if (board[clickedIdx].length === 0) return;
        if (isTopBallFrozen(board, mech, clickedIdx)) {
            audioHaptics.playError();
            fx.triggerShake(3);
            showToast('Frozen! Complete another tube to shatter ice.');
            return;
        }
        selectedTubeIdx = clickedIdx;
        dragSourceIdx = clickedIdx;
        dragStartX = px;
        dragStartY = py;
        isDraggingBall = false;
        audioHaptics.playPickup();
        return;
    }

    if (selectedTubeIdx === clickedIdx) {
        // Arm drag in case user starts dragging an already-selected top ball
        dragSourceIdx = clickedIdx;
        dragStartX = px;
        dragStartY = py;
        isDraggingBall = false;
        return;
    }

    if (isEvolutionMoveValid(board, mech, selectedTubeIdx, clickedIdx)) {
        clearDragState();
        executeEvolutionAnimatedMove(selectedTubeIdx, clickedIdx);
    } else {
        const requiredPortal = mech.portalTubeColors[clickedIdx];
        if (requiredPortal !== undefined) {
            showToast('Portal Tube only accepts its glowing color!');
        }
        audioHaptics.playError();
        if (board[clickedIdx].length > 0 && !isTopBallFrozen(board, mech, clickedIdx)) {
            selectedTubeIdx = clickedIdx;
            dragSourceIdx = clickedIdx;
            dragStartX = px;
            dragStartY = py;
            isDraggingBall = false;
        } else {
            selectedTubeIdx = null;
            clearDragState();
        }
    }
});

canvas.addEventListener('pointermove', (e) => {
    if (dragSourceIdx === null || isAnimating || isAutoFinishing || isLevelCompleted) return;
    const srcTube = board[dragSourceIdx];
    if (!srcTube || srcTube.length === 0) {
        clearDragState();
        return;
    }

    const bounds = canvas.getBoundingClientRect();
    const px = e.clientX - bounds.left;
    const py = e.clientY - bounds.top;

    if (!isDraggingBall) {
        if (Math.hypot(px - dragStartX, py - dragStartY) < 12) return;
        isDraggingBall = true;
        selectedTubeIdx = dragSourceIdx;
        hiddenSlots.add(`${dragSourceIdx}:${srcTube.length - 1}`);
    }

    const topColor = srcTube[srcTube.length - 1];
    const r = tubeRects[dragSourceIdx]?.ballRadius || 20;
    dragGhost = {
        colorId: topColor,
        x: px,
        y: py - 18,
        radius: r,
        isBomb: !mech.bombDefused && mech.bombColor === topColor,
        isKeyColor: !mech.vaultUnlocked && mech.vaultKeyColor === topColor,
    };
});

canvas.addEventListener('pointerup', (e) => {
    if (dragSourceIdx === null) return;
    const fromIdx = dragSourceIdx;
    const wasDragging = isDraggingBall;
    clearDragState();

    if (!wasDragging) return;

    const bounds = canvas.getBoundingClientRect();
    const px = e.clientX - bounds.left;
    const py = e.clientY - bounds.top;
    const dropIdx = hitTestTube(px, py);

    if (dropIdx !== -1 && dropIdx !== fromIdx) {
        if (isEvolutionMoveValid(board, mech, fromIdx, dropIdx)) {
            executeEvolutionAnimatedMove(fromIdx, dropIdx);
            return;
        }
        if (isTubeVaultLocked(mech, dropIdx)) {
            audioHaptics.playError();
            fx.triggerShake(3.5);
            showToast('Vault Locked! Complete the Key-icon color to unlock.');
        } else if (mech.portalTubeColors[dropIdx] !== undefined) {
            audioHaptics.playError();
            showToast('Portal Tube only accepts its glowing color!');
        } else {
            audioHaptics.playError();
        }
    }
    selectedTubeIdx = null;
});

canvas.addEventListener('pointercancel', () => {
    clearDragState();
});

// --- HUD Event Listeners ---
homeHudBtn.onclick = () => {
    audioHaptics.playClick();
    persistState();
    openHomeHub('home');
};

coinPill.onclick = () => {
    audioHaptics.playClick();
    persistState();
    openHomeHub('lab');
};

settingsHudBtn.onclick = () => {
    audioHaptics.playClick();
    openSettingsDialog();
};

prevLvlBtn.onclick = () => {
    if (isAnimating || isAutoFinishing) return;
    if (activeMode !== 'campaign') {
        audioHaptics.playClick();
        loadGeneratedRun('campaign', savedProgress.lastPlayedLevel);
        return;
    }
    if (currentLevel <= 1) return;
    audioHaptics.playClick();
    loadGeneratedRun('campaign', currentLevel - 1);
};

nextLvlBtn.onclick = () => {
    if (isAnimating || isAutoFinishing) return;
    if (activeMode !== 'campaign') {
        audioHaptics.playClick();
        loadGeneratedRun('campaign', savedProgress.lastPlayedLevel);
        return;
    }
    const target = currentLevel + 1;
    const nav = validateLevelNavigation(target, savedProgress.highestUnlockedLevel);
    if (!nav.allowed) {
        audioHaptics.playError();
        showToast(nav.reason || LOCKED_LEVEL_MESSAGE);
        return;
    }
    audioHaptics.playClick();
    loadGeneratedRun('campaign', target);
};

restartCtrl.btn.onclick = () => restartCurrentBoard();
undoCtrl.btn.onclick = () => performUndo();
hintCtrl.btn.onclick = () => triggerSmartHint();
magnetCtrl.btn.onclick = () => triggerColorMagnetBooster();

addTubeCtrl.btn.onclick = () => {
    if (isAnimating || isAutoFinishing || isLevelCompleted) return;
    if (extraTubeAdded) {
        showToast('Max 1 extra tube per level');
        return;
    }
    if (coins >= EXTRA_TUBE_COST) {
        openConfirmModal({
            id: 'bse-extra-tube-confirm',
            titleHtml: `${svgIcon('addTube', 19, 'color:#3DF0FF;')} Add Extra Tube?`,
            message: movesCount === 0
                ? `You haven't made a move yet! Spend ${EXTRA_TUBE_COST} coins for +1 Tube, or watch a free ad instead.`
                : `Unlock +1 Extra Tube on this level for ${EXTRA_TUBE_COST} coins, or watch a short ad for free.`,
            confirmLabelHtml: `Spend ${EXTRA_TUBE_COST} ${svgIcon('coin', 14)}`,
            altLabelHtml: `${svgIcon('video', 15)} Watch Ad (Free Tube)`,
            onConfirm: () => {
                if (coins >= EXTRA_TUBE_COST && !extraTubeAdded) {
                    addCoins(-EXTRA_TUBE_COST);
                    addExtraTubeNow();
                }
            },
            onAlt: () => grantFreeExtraTubeViaAd(),
        });
    } else {
        grantFreeExtraTubeViaAd();
    }
};

// --- Win Modal Listeners ---
document.getElementById('v2WinClaimChestBtn')?.addEventListener('click', () => {
    audioHaptics.playClick();
    openInteractiveChestModal({
        title: 'EVOLUTION STAR CHEST',
        subtitle: '5-Level Mastery Reward Ready!',
        rewardCoins: STAR_CHEST_REWARD_COINS,
        bonusMagnets: 1,
        onClaimed: () => {
            const res = claimStarChestReward(meta);
            if (res.claimed) {
                addCoins(res.rewardCoins);
                syncWinChestUI();
            }
        },
        onDoubleCoinsAd: (extra) => {
            showSafeRewardedAd('double_coins', showToast, () => {
                addCoins(extra);
                audioHaptics.playWin(false);
                showToast(`2x Chest Bonus: +${extra} Coins!`);
            }, showToast);
        },
    });
});

document.getElementById('v2DoubleCoinsBtn')?.addEventListener('click', () => {
    if (multiplierClaimed || lastWinReward <= 0) return;
    const lockedMult = liveMultiplierValue;
    const extraBonus = Math.round(lastWinReward * (lockedMult - 1));
    stopMultiplierMeter();
    audioHaptics.playClick();

    showSafeRewardedAd(
        'double_coins',
        showToast,
        () => {
            multiplierClaimed = true;
            addCoins(extraBonus);
            const wrap = document.getElementById('v2MultiplierWrap');
            if (wrap) wrap.style.display = 'none';
            const rewardEl = document.getElementById('v2WinReward');
            if (rewardEl) {
                rewardEl.innerHTML = `+${lastWinReward + extraBonus} Coins (${lockedMult}x Claimed!) ${svgIcon('coin', 16)}`;
            }
            audioHaptics.playWin(true);
            showToast(`${lockedMult}x Bonus Claimed: +${extraBonus} Coins!`);
        },
        (errMsg) => {
            showToast(errMsg);
            startMultiplierMeter();
        }
    );
});

document.getElementById('v2ShareWinBtn')?.addEventListener('click', async () => {
    audioHaptics.playClick();
    const res = await shareViralResult(lastWinShareText);
    if (res === 'shared') showToast('Challenge Shared!');
    else if (res === 'copied') showToast('Result Card Copied! Paste anywhere');
    else showToast('Could not share right now');
});

document.getElementById('v2NextLevelBtn')?.addEventListener('click', async () => {
    stopMultiplierMeter();
    hideToastNow();
    audioHaptics.playClick();
    winModal.style.display = 'none';

    const completedLvlForAd = activeMode === 'campaign' ? currentLevel : 10;
    await maybeShowWinInterstitial(completedLvlForAd);

    if (activeMode === 'campaign') {
        loadGeneratedRun('campaign', currentLevel + 1);
    } else {
        loadGeneratedRun('campaign', savedProgress.highestUnlockedLevel);
    }
});

document.getElementById('v2WinHomeBtn')?.addEventListener('click', () => {
    audioHaptics.playClick();
    openHomeHub('home');
});

document.getElementById('v2WinReplayBtn')?.addEventListener('click', () => {
    audioHaptics.playClick();
    restartCurrentBoard();
});

window.addEventListener('popstate', () => {
    if (winModal.style.display !== 'none') {
        stopMultiplierMeter();
        winModal.style.display = 'none';
        openHomeHub('home');
        return;
    }
    if (!homeHub.isOpen()) {
        persistState();
        openHomeHub('home');
    }
});

// --- Adaptive 60fps Main Render Loop (Zero-Lag Pacing) ---
let lastFrameRenderAt = 0;
let lastUserActiveAt = performance.now();
let lastRenderedCoinVal = -1;
const markActiveFrame = (): void => { lastUserActiveAt = performance.now(); };
window.addEventListener('pointerdown', markActiveFrame, { passive: true });
window.addEventListener('pointermove', markActiveFrame, { passive: true });
window.addEventListener('pointerup', markActiveFrame, { passive: true });

function frameLoop(now: number): void {
    if (document.hidden) {
        window.requestAnimationFrame(frameLoop);
        return;
    }
    if (homeHub.isOpen() && displayedCoins === coins && combo.multiplier <= 1) {
        if (now - lastFrameRenderAt < 120) {
            window.requestAnimationFrame(frameLoop);
            return;
        }
        lastFrameRenderAt = now;
        window.requestAnimationFrame(frameLoop);
        return;
    }
    const isActiveMotion =
        flyingBalls.length > 0 ||
        Boolean(dragGhost) ||
        selectedTubeIdx !== null ||
        hintMove !== null ||
        displayedCoins !== coins ||
        (performance.now() - lastUserActiveAt) < 1600;
    const minIntervalMs = isActiveMotion ? 15.5 : 50;
    if (now - lastFrameRenderAt < minIntervalMs) {
        window.requestAnimationFrame(frameLoop);
        return;
    }
    lastFrameRenderAt = now;
    if (displayedCoins !== coins) {
        const diff = coins - displayedCoins;
        if (Math.abs(diff) <= 1) {
            displayedCoins = coins;
            coinPill.style.transform = 'scale(1)';
        } else {
            displayedCoins += diff * 0.18;
            coinPill.style.transform = 'scale(1.07)';
            if (diff > 0 && now - lastCoinTickAt > 75) {
                lastCoinTickAt = now;
                audioHaptics.playCoinTick(Math.min(8, Math.floor(diff / 5)));
            }
        }
        coinPill.innerHTML = `${svgIcon('coin', 16)} ${Math.round(displayedCoins)}`;
    }
    if (combo.multiplier > 1 && combo.lastMoveAt > 0) {
        const elapsed = Date.now() - combo.lastMoveAt;
        if (elapsed > combo.windowMs) {
            combo = createComboState();
            feverFill.style.width = '0%';
            updateHUD();
        } else {
            const pct = Math.max(0, 1 - elapsed / combo.windowMs) * 100;
            feverFill.style.width = `${pct.toFixed(1)}%`;
        }
    }

    if (!homeHub.isOpen() && ctx && board.length > 0) {
        renderEvolutionScene(
            ctx,
            canvasCssW,
            canvasCssH,
            tubeRects,
            {
                board,
                mech,
                theme: getActiveTheme(meta),
                ballPack: getActiveBallPack(meta),
                tubeStyle: getActiveTubeStyle(meta),
                colorblindMode: meta.colorblindMode,
                smartAssistGlow: meta.smartAssistGlow,
                selectedTubeIdx,
                hintMove,
                comboMultiplier: combo.multiplier,
                flyingBalls,
                hiddenSlots,
                dragGhost,
            },
            fx,
            now
        );
    }

    window.requestAnimationFrame(frameLoop);
}

// --- Boot ---
window.addEventListener('resize', resizeCanvas);
applyThemeToAppShell();

if (canContinueSavedGame(savedProgress)) {
    restoreSavedCampaignSession(savedProgress);
} else {
    loadGeneratedRun('campaign', savedProgress.highestUnlockedLevel);
}

resizeCanvas();
openHomeHub('home');
window.requestAnimationFrame(frameLoop);

window.addEventListener('load', () => {
    window.setTimeout(() => {
        initAdShieldBanner();
    }, 1000);
});
