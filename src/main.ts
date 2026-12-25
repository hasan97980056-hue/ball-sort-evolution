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
import { solveBoard } from './solver';
import { audioHaptics } from './audioHaptics';
import {
    type EvolutionMechanicsState,
    type ComboState,
    type EvolutionMetaState,
    STAR_CHEST_TARGET,
    STAR_CHEST_REWARD_COINS,
    createEvolutionMechanics,
    cloneMechanics,
    saveActiveCampaignMech,
    loadActiveCampaignMech,
    clearActiveCampaignMech,
    isEvolutionMoveValid,
    countBatchMovable,
    syncMechanicsAfterMove,
    hasAnyUsefulMove,
    isTopBallFrozen,
    countSolvedTubes,
    isTubeComplete,
    createComboState,
    registerComboMove,
    calculateStarRating,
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
} from './v2Renderer';
import {
    openDeadlockRescueModal,
    openSettingsModal,
    openConfirmModal,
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

type ActiveMode = 'campaign' | 'daily' | 'seed';

const EXTRA_TUBE_COST = 900;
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
let undosLeft = savedProgress.undosLeft;
let hintsLeft = savedProgress.hintsLeft;
let extraTubeAdded = savedProgress.extraTubeAdded;
let isLevelCompleted = false;

let movesCount = 0;
let undosUsedThisRun = 0;
let maxComboThisRun = 1;
let combo: ComboState = createComboState();

let selectedTubeIdx: number | null = null;
let hintMove: { from: number; to: number } | null = null;
let isAnimating = false;
let flyingBalls: FlyingBallAnim[] = [];
let hiddenSlots = new Set<string>();
let lastWinShareText = '';
let lastWinReward = 0;
let doubledWinUsed = false;

let tubeRects: TubeRect[] = [];
let canvasCssW = 360;
let canvasCssH = 520;
const fx = new EvolutionCanvasFX();

// --- Non-Overlapping Toast Banner (Placed Below Status Strip) ---
const toastEl = document.createElement('div');
toastEl.style.cssText = `
    position: fixed; top: 128px; left: 50%; transform: translateX(-50%);
    background: rgba(18, 12, 48, 0.96); color: #FFE066;
    padding: 9px 18px; border-radius: 999px; font-weight: 800; font-size: 12px;
    border: 1px solid rgba(255, 224, 102, 0.48);
    box-shadow: 0 10px 26px rgba(0, 0, 0, 0.58);
    z-index: 99999; opacity: 0; pointer-events: none;
    transition: opacity 0.22s ease; white-space: nowrap; max-width: 92vw;
    overflow: hidden; text-overflow: ellipsis;
`;
document.body.appendChild(toastEl);

let toastTimer: number | null = null;
function showToast(msg: string): void {
    toastEl.innerText = msg;
    toastEl.style.opacity = '1';
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
        toastEl.style.opacity = '0';
    }, 2300);
}

// --- Clean 4-Item Gameplay Top HUD ---
const topBar = document.createElement('div');
topBar.style.cssText = `
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 6px 12px 6px; z-index: 10; flex-shrink: 0;
`;

const leftGroup = document.createElement('div');
leftGroup.style.cssText = 'display:flex;align-items:center;gap:8px;';

function makeIconBtn(icon: string, title: string, bg: string = 'rgba(255,255,255,0.11)'): HTMLButtonElement {
    const b = document.createElement('button');
    b.innerText = icon;
    b.title = title;
    b.style.cssText = `
        width: 40px; height: 40px; border-radius: 13px;
        border: 1px solid rgba(255,255,255,0.18);
        background: ${bg}; color: #fff; font-size: 18px; font-weight: 800;
        display: flex; align-items: center; justify-content: center;
        cursor: pointer; flex-shrink: 0;
    `;
    return b;
}

const homeHudBtn = makeIconBtn('🏠', 'Home Hub', 'rgba(61, 240, 255, 0.16)');
const coinPill = document.createElement('button');
coinPill.title = 'Open Evolution Lab';
coinPill.style.cssText = `
    height: 40px; padding: 0 12px; border-radius: 999px;
    border: 1px solid rgba(255, 215, 0, 0.45);
    background: linear-gradient(135deg, rgba(96, 62, 220, 0.85), rgba(50, 28, 128, 0.92));
    color: #FFE680; font-size: 13px; font-weight: 900;
    display: flex; align-items: center; gap: 5px; cursor: pointer;
`;
leftGroup.append(homeHudBtn, coinPill);

const levelPill = document.createElement('div');
levelPill.style.cssText = `
    height: 40px; padding: 0 8px; border-radius: 999px;
    background: rgba(14, 10, 38, 0.78);
    border: 1px solid rgba(170, 150, 255, 0.3);
    display: flex; align-items: center; gap: 4px;
`;

const prevLvlBtn = document.createElement('button');
prevLvlBtn.innerText = '◀';
prevLvlBtn.style.cssText = 'width:26px;height:26px;border:none;background:transparent;color:#C8BCFF;font-size:12px;cursor:pointer;';

const levelLabel = document.createElement('span');
levelLabel.style.cssText = 'font-size:13px;font-weight:900;color:#fff;min-width:74px;text-align:center;white-space:nowrap;';

const nextLvlBtn = document.createElement('button');
nextLvlBtn.innerText = '▶';
nextLvlBtn.style.cssText = 'width:26px;height:26px;border:none;background:transparent;color:#C8BCFF;font-size:12px;cursor:pointer;';

levelPill.append(prevLvlBtn, levelLabel, nextLvlBtn);

const settingsHudBtn = makeIconBtn('⚙️', 'Settings');

topBar.append(leftGroup, levelPill, settingsHudBtn);
app.appendChild(topBar);

// --- Sub-HUD Status Strip (Twist + Live Draining Fever Meter + Moves) ---
const statusStrip = document.createElement('div');
statusStrip.style.cssText = `
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 3px 14px 4px; z-index: 10; flex-shrink: 0;
`;

const twistBadge = document.createElement('div');
twistBadge.style.cssText = `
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
feverText.style.cssText = 'font-size:10px;font-weight:900;color:#FFE066;line-height:1;';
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

// --- Canvas Area ---
const canvasWrap = document.createElement('div');
canvasWrap.style.cssText = 'flex:1;position:relative;min-height:220px;width:100%;overflow:hidden;';
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d');
canvasWrap.appendChild(canvas);
app.appendChild(canvasWrap);

// --- Bottom Action Bar (Safe dead-zone above AdMob Banner) ---
const bottomBar = document.createElement('div');
bottomBar.style.cssText = `
    display: flex; align-items: center; justify-content: space-between;
    padding: 8px 18px 10px; z-index: 10; flex-shrink: 0;
`;

function createActionControl(icon: string, label: string, bg: string) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;';

    const btn = document.createElement('button');
    btn.style.cssText = `
        width: 54px; height: 54px; border-radius: 50%;
        border: 2px solid rgba(255,255,255,0.22);
        background: ${bg}; color: #fff; font-size: 21px; font-weight: 900;
        position: relative; display: flex; align-items: center; justify-content: center;
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.42); cursor: pointer;
    `;
    btn.innerText = icon;

    const badge = document.createElement('span');
    badge.style.cssText = `
        position: absolute; top: -4px; right: -5px;
        min-width: 22px; height: 22px; padding: 0 5px; border-radius: 999px;
        background: #00D964; color: #041E0F; font-size: 11px; font-weight: 900;
        display: none; align-items: center; justify-content: center;
        border: 2px solid #160B3B;
    `;
    btn.appendChild(badge);

    const caption = document.createElement('span');
    caption.innerText = label;
    caption.style.cssText = 'font-size:10px;font-weight:800;color:#CFC5F7;letter-spacing:0.2px;';

    wrap.append(btn, caption);
    return { wrap, btn, badge, caption };
}

const restartCtrl = createActionControl('↻', 'Restart', 'linear-gradient(145deg,#7A54FF,#5432D4)');
const undoCtrl = createActionControl('↩', 'Undo', 'linear-gradient(145deg,#7A54FF,#5432D4)');
const hintCtrl = createActionControl('💡', 'Hint', 'linear-gradient(145deg,#FF9B26,#E66400)');
const addTubeCtrl = createActionControl('+🧪', `${EXTRA_TUBE_COST} 🪙`, 'linear-gradient(145deg,#2BC4FF,#007CE0)');

const rightActions = document.createElement('div');
rightActions.style.cssText = 'display:flex;align-items:center;gap:14px;';
rightActions.append(undoCtrl.wrap, hintCtrl.wrap, addTubeCtrl.wrap);

bottomBar.append(restartCtrl.wrap, rightActions);
app.appendChild(bottomBar);

// --- AAA Win Modal (3-Stars + Star Chest Bar + Home + Replay + 2x + Share + Next) ---
const winModal = document.createElement('div');
winModal.style.cssText = `
    position: fixed; inset: 0; z-index: 9500;
    background: rgba(8, 5, 22, 0.86); backdrop-filter: blur(8px);
    display: none; align-items: center; justify-content: center; padding: 18px;
`;

const winCard = document.createElement('div');
winCard.style.cssText = `
    width: 100%; max-width: 365px; border-radius: 24px; padding: 20px 18px;
    background: linear-gradient(165deg, #241659 0%, #110A2E 100%);
    border: 1px solid rgba(155, 130, 255, 0.45);
    box-shadow: 0 22px 54px rgba(0,0,0,0.72); text-align: center;
`;
winCard.innerHTML = `
    <div id="v2WinBadge" style="font-size:36px;margin-bottom:2px;">🏆</div>
    <div id="v2WinStars" style="font-size:26px;letter-spacing:4px;margin-bottom:4px;">⭐⭐⭐</div>
    <h2 id="v2WinTitle" style="font-size:22px;font-weight:900;color:#fff;margin-bottom:3px;">Level Cleared!</h2>
    <p id="v2WinStats" style="font-size:12px;color:#C4B8F0;margin-bottom:10px;"></p>
    <div id="v2WinReward" style="font-size:16px;font-weight:900;color:#FFE066;margin-bottom:12px;">+50 Coins 🪙</div>

    <div id="v2WinChestBox" style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,215,100,0.28);border-radius:14px;padding:9px 11px;margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:900;color:#FFE066;margin-bottom:5px;">
            <span>🎁 Star Chest</span>
            <span id="v2WinChestText">0 / 5</span>
        </div>
        <div style="height:6px;border-radius:999px;background:rgba(0,0,0,0.45);overflow:hidden;">
            <div id="v2WinChestFill" style="height:100%;width:0%;background:linear-gradient(90deg,#FFB703,#FFE066);border-radius:999px;transition:width 0.3s ease;"></div>
        </div>
        <button id="v2WinClaimChestBtn" style="display:none;width:100%;margin-top:8px;padding:9px;border-radius:11px;border:none;font-weight:900;font-size:12px;background:linear-gradient(90deg,#FFB703,#FB8500);color:#1B1100;cursor:pointer;">🎁 Claim +300 Coins!</button>
    </div>

    <button id="v2DoubleCoinsBtn" style="width:100%;padding:11px;border-radius:14px;border:none;margin-bottom:8px;font-weight:900;font-size:13px;background:linear-gradient(90deg,#FFB703,#FB8500);color:#1B1100;cursor:pointer;">🎬 Watch Ad: 2x Coins</button>
    <button id="v2ShareWinBtn" style="width:100%;padding:10px;border-radius:14px;border:1px solid rgba(61,240,255,0.4);margin-bottom:8px;font-weight:800;font-size:13px;background:rgba(61,240,255,0.14);color:#3DF0FF;cursor:pointer;">📤 Share Seed Challenge</button>
    <button id="v2NextLevelBtn" style="width:100%;padding:13px;border-radius:14px;border:none;margin-bottom:9px;font-weight:900;font-size:15px;background:linear-gradient(90deg,#00E5A0,#00C853);color:#042412;cursor:pointer;">Next Level ▶</button>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button id="v2WinHomeBtn" style="padding:10px;border-radius:12px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font-weight:800;font-size:12px;cursor:pointer;">🏠 Home</button>
        <button id="v2WinReplayBtn" style="padding:10px;border-radius:12px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font-weight:800;font-size:12px;cursor:pointer;">↻ Replay</button>
    </div>
`;
winModal.appendChild(winCard);
document.body.appendChild(winModal);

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
    persistState();
    updateHUD();
    homeHub.refresh();
}

function applyThemeToAppShell(): void {
    const theme = getActiveTheme(meta);
    app.style.background = `linear-gradient(180deg, ${theme.bgTop} 0%, ${theme.bgBottom} 100%)`;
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
    });
}

function openHomeHub(tab?: HomeTabId): void {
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
    canContinueCampaign: () => canContinueSavedGame(savedProgress),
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
        if (activeMode === 'campaign' && board.length > 0 && !isLevelCompleted) {
            enterGameplayView();
            return;
        }
        const res = continueSavedGameProgress(savedProgress);
        if (res.allowed && !res.progress.isLevelCompleted) {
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
            title: 'Reset Campaign?',
            message: 'Campaign restarts at Level 1. Your coins, Evolution Lab unlocks, and daily streak stay 100% safe.',
            confirmLabel: 'Reset to Level 1',
            confirmColor: '#FF3B5C',
            onConfirm: () => {
                clearActiveCampaignMech();
                const lvl1 = generateEvolutionLevel(1);
                savedProgress = startNewGameProgress(savedProgress, lvl1.board);
                coins = savedProgress.coins;
                loadGeneratedRun('campaign', 1);
                enterGameplayView();
                showToast('🚀 Fresh Campaign Started!');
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
                showToast(`🎁 2x Streak Bonus: +${bonusCoins} Coins!`);
            },
            showToast
        );
    },
    onToast: showToast,
});

function updateHUD(): void {
    coinPill.innerText = `🪙 ${coins}`;

    if (activeMode === 'daily') {
        levelLabel.innerText = '🌍 DAILY';
        prevLvlBtn.style.opacity = '0.25';
        nextLvlBtn.style.opacity = '0.25';
    } else if (activeMode === 'seed') {
        levelLabel.innerText = '🎯 SEED';
        prevLvlBtn.style.opacity = '0.25';
        nextLvlBtn.style.opacity = '0.25';
    } else {
        levelLabel.innerText = activeBlueprint.isBoss ? `👑 Lv ${currentLevel}` : `Level ${currentLevel}`;
        prevLvlBtn.style.opacity = currentLevel > 1 ? '1' : '0.3';
        nextLvlBtn.style.opacity = currentLevel < savedProgress.highestUnlockedLevel ? '1' : '0.35';
    }

    if (mech.twist === 'mystery') {
        twistBadge.innerText = '❓ MYSTERY BALLS';
        twistBadge.style.color = '#DFB8FF';
    } else if (mech.twist === 'ice') {
        const remainingIce = mech.iceLocked.flat().filter(Boolean).length;
        twistBadge.innerText = remainingIce > 0 ? `❄️ ICE LOCK (${remainingIce})` : '❄️ ICE SHATTERED';
        twistBadge.style.color = '#9BF6FF';
    } else if (mech.twist === 'portal') {
        twistBadge.innerText = '🌀 PORTAL FILTER';
        twistBadge.style.color = '#78FFCB';
    } else if (mech.twist === 'bomb') {
        twistBadge.innerText = mech.bombDefused ? '💣 BOMB DEFUSED' : `💣 DEFUSE IN ${mech.bombMovesLeft}`;
        twistBadge.style.color = !mech.bombDefused && mech.bombMovesLeft <= 5 ? '#FF5E73' : '#FFE066';
    } else {
        twistBadge.innerText = activeBlueprint.isBoss ? '👑 BOSS STAGE (2X)' : `⚡ ${activeBlueprint.difficultyLabel.toUpperCase()}`;
        twistBadge.style.color = activeBlueprint.isBoss ? '#FFE066' : '#C8BCFF';
    }

    if (combo.multiplier >= 2) {
        feverText.innerText = `🔥 x${combo.multiplier} FEVER`;
        feverBox.style.opacity = '1';
        feverBox.style.transform = 'scale(1.04)';
    } else {
        feverBox.style.opacity = '0';
        feverBox.style.transform = 'scale(0.95)';
    }

    movesPill.innerText = `Moves: ${movesCount}`;

    undoCtrl.badge.style.display = 'flex';
    undoCtrl.badge.innerText = undosLeft > 0 ? String(undosLeft) : '🎬';
    undoCtrl.badge.style.background = undosLeft > 0 ? '#00D964' : '#FFB703';

    hintCtrl.badge.style.display = 'flex';
    hintCtrl.badge.innerText = hintsLeft > 0 ? String(hintsLeft) : '🎬';
    hintCtrl.badge.style.background = hintsLeft > 0 ? '#00D964' : '#FFB703';

    if (extraTubeAdded) {
        addTubeCtrl.caption.innerText = 'Maxed';
        addTubeCtrl.btn.style.opacity = '0.45';
    } else if (coins >= EXTRA_TUBE_COST) {
        addTubeCtrl.caption.innerText = `${EXTRA_TUBE_COST} 🪙`;
        addTubeCtrl.btn.style.opacity = '1';
    } else {
        addTubeCtrl.caption.innerText = '🎬 Free';
        addTubeCtrl.btn.style.opacity = '1';
    }
}

function resizeCanvas(): void {
    const rect = canvasWrap.getBoundingClientRect();
    canvasCssW = Math.max(280, Math.floor(rect.width));
    canvasCssH = Math.max(240, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(canvasCssW * dpr);
    canvas.height = Math.floor(canvasCssH * dpr);
    if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    tubeRects = computeTubeRects(board.length || 5, canvasCssW, canvasCssH);
}

// --- Level Loading ---
function loadGeneratedRun(mode: ActiveMode, lvl: number, options?: { customSeed?: string }): void {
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
            mystery: '❓ Mystery Balls: Uncover top balls to reveal hidden colors!',
            ice: '❄️ Ice Lock: Solve any tube to shatter the frozen balls!',
            portal: '🌀 Portal Tube: Glowing tube only accepts its matching color!',
            bomb: `💣 Bomb Alert: Solve the glowing bomb color within ${mech.bombMovesLeft} moves!`,
        };
        showToast(tipMap[activeBlueprint.twist] || '⚡ Evolution Twist Active!');
    } else if (activeBlueprint.isBoss) {
        showToast('👑 Boss Stage! Clear for 2x Coins!');
    }
}

function restoreSavedCampaignSession(progress: SavedGameProgress): void {
    activeMode = 'campaign';
    currentLevel = progress.currentLevel;
    const bp = generateEvolutionLevel(currentLevel).blueprint;
    activeBlueprint = bp;

    board = cloneBoard(progress.currentBoard!);
    initialBoard = cloneBoard(progress.initialBoard!);

    const restoredMech = loadActiveCampaignMech(currentLevel, board);
    if (restoredMech) {
        mech = restoredMech.mech;
        initialMech = restoredMech.initialMech;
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
    if (isAnimating) return;
    audioHaptics.playClick();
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
    combo = createComboState();
    selectedTubeIdx = null;
    hintMove = null;
    flyingBalls = [];
    hiddenSlots.clear();
    tubeRects = computeTubeRects(board.length, canvasCssW, canvasCssH);
    persistState();
    updateHUD();
}

// --- Smart BFS + Tactical Evolution Hint ---
function findSmartHintMove(): { from: number; to: number } | null {
    if (mech.twist === 'classic' && board.length <= 9) {
        const solution = solveBoard(board);
        if (solution && solution.length >= 2) {
            const cur = solution[0];
            const nxt = solution[1];
            let from = -1;
            let to = -1;
            for (let i = 0; i < cur.length; i++) {
                if (nxt[i].length < cur[i].length) from = i;
                if (nxt[i].length > cur[i].length) to = i;
            }
            if (from >= 0 && to >= 0 && isEvolutionMoveValid(board, mech, from, to)) {
                return { from, to };
            }
        }
    }

    let bestMove: { from: number; to: number } | null = null;
    let bestScore = -9999;

    for (let i = 0; i < board.length; i++) {
        const src = board[i];
        if (src.length === 0 || isTubeComplete(src)) continue;
        const srcAllSame = src.every(b => b === src[0]);

        for (let j = 0; j < board.length; j++) {
            if (!isEvolutionMoveValid(board, mech, i, j)) continue;
            const dst = board[j];
            const batch = countBatchMovable(board, mech, i, j);
            const movingColor = src[src.length - 1];
            let score = batch * 8;

            if (dst.length === 0) {
                if (srcAllSame && mech.portalTubeColors[j] === undefined) {
                    score -= 120;
                } else {
                    score += mech.portalTubeColors[j] === movingColor ? 65 : 14;
                }
            } else {
                const dstAllSame = dst.every(b => b === movingColor);
                if (dstAllSame && dst.length + batch === TUBE_CAPACITY) {
                    score += 130;
                    if (!mech.bombDefused && mech.bombColor === movingColor) score += 90;
                    if (mech.iceLocked.flat().some(Boolean)) score += 60;
                } else if (dstAllSame) {
                    score += 55 + dst.length * 10;
                } else {
                    score += 24;
                }
            }

            const remainingIdx = src.length - batch - 1;
            if (remainingIdx >= 0 && mech.mysteryHidden[i]?.[remainingIdx]) {
                score += 42;
            }

            if (score > bestScore) {
                bestScore = score;
                bestMove = { from: i, to: j };
            }
        }
    }

    return bestMove;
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
                    showToast('🎁 +3 Free Undos Unlocked!');
                },
                showToast
            );
        },
        onRestartLevel: () => restartCurrentBoard(),
    };
}

// --- Move Execution with Multi-Ball Parabolic Chain ---
function executeEvolutionAnimatedMove(fromIdx: number, toIdx: number): void {
    const batchCount = countBatchMovable(board, mech, fromIdx, toIdx);
    if (batchCount <= 0) return;

    const prevSolved = countSolvedTubes(board);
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

    const staggerMs = 46;
    const flightMs = 190;

    for (let k = 0; k < batchCount; k++) {
        const srcSlot = startFromLen - 1 - k;
        const dstSlot = startToLen + k;
        const fromPos = getSlotCenter(fromRect, srcSlot, k === 0);
        const toPos = getSlotCenter(toRect, dstSlot, false);
        const arcPeakY = Math.min(fromRect.y, toRect.y) - 44 - k * 9;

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
        audioHaptics.playDrop(combo.count);

        // Place floating combo text cleanly above the top margin so it never obscures balls
        if (combo.multiplier >= 2) {
            fx.spawnFloatingText(
                canvasCssW / 2,
                28,
                `🔥 x${combo.multiplier} FEVER!`,
                '#FFE066',
                1.05
            );
        }

        if (events.revealedCount > 0) {
            audioHaptics.playMysteryReveal();
        }

        if (events.newlySolvedTubes > 0 && isTubeComplete(board[toIdx])) {
            audioHaptics.playTubeComplete();
            fx.spawnTubeCelebration(toRect, movingColor);
        }

        if (events.shatteredCount > 0) {
            audioHaptics.playIceBreak();
            fx.spawnIceShatter(toRect);
        }

        if (events.bombDefused) {
            audioHaptics.playTubeComplete();
            showToast('💣 Bomb Defused! Awesome save!');
        }

        persistState();
        updateHUD();

        if (isGameWon(board)) {
            handleLevelWon();
            return;
        }

        if (events.bombExploded) {
            audioHaptics.playError();
            fx.triggerShake(9);
            openDeadlockRescueModal('bomb', getRescueHooks());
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
        claimBtn.innerText = `🎁 Open Star Chest (+${STAR_CHEST_REWARD_COINS} Coins 🪙)`;
    }
}

function handleLevelWon(): void {
    isLevelCompleted = true;
    doubledWinUsed = false;
    audioHaptics.playWin(activeBlueprint.isBoss);

    tubeRects.slice(0, 4).forEach((r, idx) => {
        const pal = BALL_PALETTE[(idx % 8) + 1] || BALL_PALETTE[1];
        fx.spawnBurst(r.x + r.width / 2, r.y + 10, pal.glow, 18, 'star');
    });

    const starsEarned = calculateStarRating(movesCount, activeBlueprint.numColors, undosUsedThisRun, extraTubeAdded);
    const comboBonus = maxComboThisRun > 1 ? (maxComboThisRun - 1) * 15 : 0;
    const bossMultiplier = activeBlueprint.isBoss ? 2 : 1;
    let grantedCoins = 0;

    if (activeMode === 'daily') {
        const today = getTodayDateKey();
        const firstToday = !meta.dailyCompletedDates.includes(today);
        if (firstToday) {
            meta.dailyCompletedDates.push(today);
            grantedCoins = 250 + comboBonus;
            meta.starChestProgress = Math.min(STAR_CHEST_TARGET, meta.starChestProgress + 1);
        } else {
            grantedCoins = 50 + comboBonus;
        }
        const prevBest = meta.bestDailyMoves[today];
        if (!prevBest || movesCount < prevBest) {
            meta.bestDailyMoves[today] = movesCount;
        }
        if (maxComboThisRun > meta.bestComboEver) meta.bestComboEver = maxComboThisRun;
        meta.totalWins++;
        saveEvolutionMeta(meta);
        addCoins(grantedCoins);
    } else if (activeMode === 'seed') {
        grantedCoins = 60 + comboBonus;
        if (maxComboThisRun > meta.bestComboEver) meta.bestComboEver = maxComboThisRun;
        meta.totalWins++;
        saveEvolutionMeta(meta);
        addCoins(grantedCoins);
    } else {
        clearActiveCampaignMech();
        const baseReward = LEVEL_CLEAR_REWARD * bossMultiplier + comboBonus;
        const result = recordLevelCompletion(savedProgress, currentLevel, board, baseReward);
        savedProgress = result.progress;
        coins = savedProgress.coins;
        grantedCoins = result.rewardGranted ? result.rewardAmount : 0;
        recordLevelStarsAndChest(meta, currentLevel, starsEarned, result.rewardGranted, maxComboThisRun);
        meta.totalWins++;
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
    const doubleBtn = document.getElementById('v2DoubleCoinsBtn') as HTMLButtonElement | null;
    const nextBtn = document.getElementById('v2NextLevelBtn') as HTMLButtonElement | null;

    if (badge) badge.innerText = activeMode === 'daily' ? '🌍' : activeBlueprint.isBoss ? '👑' : '🏆';
    if (starsEl) starsEl.innerText = '⭐'.repeat(starsEarned) + '☆'.repeat(3 - starsEarned);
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
        stats.innerText = `${movesCount} Moves • ${undosUsedThisRun} Undos • Max Fever x${maxComboThisRun}`;
    }
    if (reward) {
        reward.innerText = grantedCoins > 0
            ? `+${grantedCoins} Coins Earned 🪙`
            : 'Level Mastered! (Replay)';
    }
    if (doubleBtn) {
        doubleBtn.style.display = grantedCoins > 0 ? 'block' : 'none';
        doubleBtn.innerText = `🎬 Watch Ad: +${grantedCoins} Bonus (2x)`;
    }
    if (nextBtn) {
        nextBtn.innerText = activeMode === 'campaign' ? `Next Level ${currentLevel + 1} ▶` : 'Back to Campaign ▶';
    }

    syncWinChestUI();
    updateHUD();
    window.setTimeout(() => {
        winModal.style.display = 'flex';
    }, 340);
}

// --- Controls & Actions ---
function performUndo(): void {
    if (isAnimating || isLevelCompleted) return;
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
                showToast('🎁 +5 Free Undos Unlocked!');
            },
            showToast
        );
        return;
    }

    const prevBoard = history.pop();
    const prevMech = mechHistory.pop();
    if (!prevBoard) return;

    board = prevBoard;
    if (prevMech) mech = prevMech;
    undosLeft--;
    undosUsedThisRun++;
    selectedTubeIdx = null;
    hintMove = null;
    combo = createComboState();
    audioHaptics.playClick();
    tubeRects = computeTubeRects(board.length, canvasCssW, canvasCssH);
    persistState();
    updateHUD();
}

function triggerSmartHint(): void {
    if (isAnimating || isLevelCompleted) return;
    if (hintsLeft <= 0) {
        showSafeRewardedAd(
            'hint',
            showToast,
            () => {
                hintsLeft = 2;
                updateHUD();
                triggerSmartHint();
                showToast('🎁 +2 Smart Hints Unlocked!');
            },
            showToast
        );
        return;
    }

    const best = findSmartHintMove();
    if (!best) {
        audioHaptics.playError();
        openDeadlockRescueModal('deadlock', getRescueHooks());
        return;
    }

    hintsLeft--;
    hintMove = best;
    selectedTubeIdx = best.from;
    audioHaptics.playPickup();
    showToast('💡 Smart Move Highlighted (PICK → DROP)');
    persistState();
    updateHUD();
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
    showToast('🧪 Extra Tube Added!');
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

// --- Pointer Input ---
canvas.addEventListener('pointerdown', (e) => {
    if (isAnimating || isLevelCompleted || homeHub.isOpen()) return;
    const bounds = canvas.getBoundingClientRect();
    const px = e.clientX - bounds.left;
    const py = e.clientY - bounds.top;

    let clickedIdx = -1;
    for (let i = 0; i < tubeRects.length; i++) {
        const r = tubeRects[i];
        if (px >= r.x - 6 && px <= r.x + r.width + 6 && py >= r.y - 24 && py <= r.y + r.height + 14) {
            clickedIdx = i;
            break;
        }
    }

    if (clickedIdx === -1) {
        selectedTubeIdx = null;
        return;
    }

    if (selectedTubeIdx === null) {
        if (board[clickedIdx].length === 0) return;
        if (isTopBallFrozen(board, mech, clickedIdx)) {
            audioHaptics.playError();
            fx.triggerShake(3);
            showToast('❄️ Frozen! Complete another tube to shatter ice.');
            return;
        }
        selectedTubeIdx = clickedIdx;
        audioHaptics.playPickup();
        return;
    }

    if (selectedTubeIdx === clickedIdx) {
        selectedTubeIdx = null;
        audioHaptics.playClick();
        return;
    }

    if (isEvolutionMoveValid(board, mech, selectedTubeIdx, clickedIdx)) {
        executeEvolutionAnimatedMove(selectedTubeIdx, clickedIdx);
    } else {
        const requiredPortal = mech.portalTubeColors[clickedIdx];
        if (requiredPortal !== undefined) {
            showToast('🌀 Portal Tube only accepts its glowing color!');
        }
        audioHaptics.playError();
        if (board[clickedIdx].length > 0 && !isTopBallFrozen(board, mech, clickedIdx)) {
            selectedTubeIdx = clickedIdx;
        } else {
            selectedTubeIdx = null;
        }
    }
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
    if (activeMode !== 'campaign') {
        audioHaptics.playClick();
        loadGeneratedRun('campaign', savedProgress.lastPlayedLevel);
        return;
    }
    const target = currentLevel + 1;
    const nav = validateLevelNavigation(target, savedProgress.highestUnlockedLevel);
    if (!nav.allowed) {
        audioHaptics.playError();
        showToast(`🔒 ${nav.reason || LOCKED_LEVEL_MESSAGE}`);
        return;
    }
    audioHaptics.playClick();
    loadGeneratedRun('campaign', target);
};

restartCtrl.btn.onclick = () => restartCurrentBoard();
undoCtrl.btn.onclick = () => performUndo();
hintCtrl.btn.onclick = () => triggerSmartHint();

addTubeCtrl.btn.onclick = () => {
    if (isAnimating || isLevelCompleted) return;
    if (extraTubeAdded) {
        showToast('Max 1 extra tube per level');
        return;
    }
    if (coins >= EXTRA_TUBE_COST) {
        openConfirmModal({
            id: 'bse-extra-tube-confirm',
            title: '🧪 Add Extra Tube?',
            message: movesCount === 0
                ? `You haven't made a move yet! Spend ${EXTRA_TUBE_COST} 🪙 for +1 Tube, or watch a free ad instead.`
                : `Unlock +1 Extra Tube on this level for ${EXTRA_TUBE_COST} 🪙, or watch a short ad for free.`,
            confirmLabel: `Spend ${EXTRA_TUBE_COST} 🪙`,
            altLabel: '🎬 Watch Ad (Free Tube)',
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
    const res = claimStarChestReward(meta);
    if (res.claimed) {
        addCoins(res.rewardCoins);
        audioHaptics.playWin(true);
        showToast(`🎁 Star Chest Claimed: +${res.rewardCoins} Coins!`);
        syncWinChestUI();
    }
});

document.getElementById('v2DoubleCoinsBtn')?.addEventListener('click', () => {
    if (doubledWinUsed || lastWinReward <= 0) return;
    audioHaptics.playClick();
    showSafeRewardedAd(
        'double_coins',
        showToast,
        () => {
            doubledWinUsed = true;
            addCoins(lastWinReward);
            const btn = document.getElementById('v2DoubleCoinsBtn') as HTMLButtonElement | null;
            if (btn) btn.style.display = 'none';
            const rewardEl = document.getElementById('v2WinReward');
            if (rewardEl) {
                rewardEl.innerText = `🎉 +${lastWinReward * 2} Coins (2x Claimed!) 🪙`;
            }
            audioHaptics.playWin(false);
            showToast(`🎁 2x Coins Claimed: +${lastWinReward} 🪙!`);
        },
        showToast
    );
});

document.getElementById('v2ShareWinBtn')?.addEventListener('click', async () => {
    audioHaptics.playClick();
    const res = await shareViralResult(lastWinShareText);
    if (res === 'shared') showToast('📤 Challenge Shared!');
    else if (res === 'copied') showToast('📋 Result Card Copied! Paste anywhere');
    else showToast('Could not share right now');
});

document.getElementById('v2NextLevelBtn')?.addEventListener('click', async () => {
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

// Android Hardware Back Guard: returns to Home Hub smoothly instead of abrupt exit
window.addEventListener('popstate', () => {
    if (winModal.style.display !== 'none') {
        winModal.style.display = 'none';
        openHomeHub('home');
        return;
    }
    if (!homeHub.isOpen()) {
        persistState();
        openHomeHub('home');
    }
});

// --- 60fps Main Render Loop ---
function frameLoop(now: number): void {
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
                selectedTubeIdx,
                hintMove,
                comboMultiplier: combo.multiplier,
                flyingBalls,
                hiddenSlots,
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
