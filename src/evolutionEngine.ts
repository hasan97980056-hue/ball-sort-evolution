import { type BoardState, TUBE_CAPACITY } from './state';
import { createSeededRng, getTodayDateKey, type TwistKind } from './generator';

export interface EvolutionMechanicsState {
    twist: TwistKind;
    isBoss: boolean;
    mysteryHidden: boolean[][];
    iceLocked: boolean[][];
    portalTubeColors: Record<number, number>;
    bombColor: number | null;
    bombMovesLeft: number;
    bombDefused: boolean;
}

export interface MoveOutcomeEvents {
    revealedCount: number;
    shatteredCount: number;
    newlySolvedTubes: number;
    bombExploded: boolean;
    bombDefused: boolean;
}

export interface ComboState {
    count: number;
    multiplier: number;
    lastMoveAt: number;
    windowMs: number;
}

export interface ThemeConfig {
    id: string;
    name: string;
    cost: number;
    bgTop: string;
    bgMid: string;
    bgBottom: string;
    tubeGlass: string;
    tubeRim: string;
    accent: string;
}

export interface BallPackConfig {
    id: string;
    name: string;
    cost: number;
    style: 'glossy' | 'planet' | 'gem' | 'billiard' | 'neon';
}

export interface TubeStyleConfig {
    id: string;
    name: string;
    cost: number;
    style: 'glass' | 'cyber' | 'gold' | 'prism';
}

export interface EvolutionMetaState {
    ownedThemes: string[];
    activeTheme: string;
    ownedBallPacks: string[];
    activeBallPack: string;
    ownedTubeStyles: string[];
    activeTubeStyle: string;
    colorblindMode: boolean;
    streakDays: number;
    lastStreakDate: string;
    dailyCompletedDates: string[];
    bestDailyMoves: Record<string, number>;
    totalWins: number;
    levelStars: Record<number, number>;
    starChestProgress: number;
    starChestsOpened: number;
    bestComboEver: number;
}

export const STAR_CHEST_TARGET = 5;
export const STAR_CHEST_REWARD_COINS = 300;

export const COLORBLIND_SYMBOLS: Record<number, string> = {
    1: '▲',
    2: '●',
    3: '★',
    4: '■',
    5: '◆',
    6: '✚',
    7: '⬟',
    8: '⬢',
    9: '✦',
    10: '▼',
};

export const STUDIO_THEMES: ThemeConfig[] = [
    { id: 'cyber_neon', name: 'Cyber Neon', cost: 0, bgTop: '#160B3B', bgMid: '#1C1048', bgBottom: '#0B0620', tubeGlass: 'rgba(255,255,255,0.08)', tubeRim: '#9888FF', accent: '#33ECFF' },
    { id: 'obsidian_gold', name: 'Obsidian Gold', cost: 600, bgTop: '#17130C', bgMid: '#241D12', bgBottom: '#0A0805', tubeGlass: 'rgba(255,215,128,0.09)', tubeRim: '#FFD166', accent: '#FFB703' },
    { id: 'kyoto_zen', name: 'Kyoto Zen', cost: 900, bgTop: '#122620', bgMid: '#19382F', bgBottom: '#091512', tubeGlass: 'rgba(180,255,225,0.08)', tubeRim: '#80ED99', accent: '#57CC99' },
    { id: 'deep_ocean', name: 'Deep Ocean', cost: 1200, bgTop: '#061A3A', bgMid: '#0B2B5C', bgBottom: '#030E21', tubeGlass: 'rgba(130,220,255,0.09)', tubeRim: '#48CAE4', accent: '#00B4D8' },
    { id: 'retro_synth', name: 'Retro Synth', cost: 1500, bgTop: '#2B093B', bgMid: '#440D54', bgBottom: '#14051F', tubeGlass: 'rgba(255,120,210,0.09)', tubeRim: '#FF4ECD', accent: '#00F5D4' },
    { id: 'frosted_glass', name: 'Arctic Prism', cost: 1800, bgTop: '#141E30', bgMid: '#243B55', bgBottom: '#0D1522', tubeGlass: 'rgba(220,240,255,0.12)', tubeRim: '#CAF0F8', accent: '#90E0EF' },
];

export const BALL_PACKS: BallPackConfig[] = [
    { id: 'glossy_3d', name: '3D Glossy Orbs', cost: 0, style: 'glossy' },
    { id: 'neon_planets', name: 'Neon Planets', cost: 700, style: 'planet' },
    { id: 'crystal_gems', name: 'Crystal Gems', cost: 1100, style: 'gem' },
    { id: 'billiard_pro', name: 'Billiard Pro', cost: 1400, style: 'billiard' },
    { id: 'neon_rings', name: 'Cyber Rings', cost: 1700, style: 'neon' },
];

export const TUBE_STYLES: TubeStyleConfig[] = [
    { id: 'lab_glass', name: 'Lab Glass', cost: 0, style: 'glass' },
    { id: 'cyber_hex', name: 'Cyber Glow', cost: 800, style: 'cyber' },
    { id: 'gold_trim', name: 'Royal Gold', cost: 1300, style: 'gold' },
    { id: 'crystal_prism', name: 'Crystal Prism', cost: 1600, style: 'prism' },
];

export const STREAK_REWARDS = [150, 250, 400, 600, 850, 1200, 2000];

const META_STORAGE_KEY = 'bse_evolution_meta_v2';
const MECH_SESSION_KEY = 'bse_campaign_mech_v2';

export function isTubeComplete(tube: number[]): boolean {
    if (tube.length !== TUBE_CAPACITY) return false;
    const c = tube[0];
    return tube.every(b => b === c);
}

export function countSolvedTubes(board: BoardState): number {
    let count = 0;
    for (const tube of board) {
        if (isTubeComplete(tube)) count++;
    }
    return count;
}

export function createEvolutionMechanics(
    board: BoardState,
    twist: TwistKind,
    seed: number,
    isBoss: boolean
): EvolutionMechanicsState {
    const rng = createSeededRng((seed ^ 0x9E3779B9) >>> 0);
    const mysteryHidden = board.map(t => t.map(() => false));
    const iceLocked = board.map(t => t.map(() => false));
    const portalTubeColors: Record<number, number> = {};
    let bombColor: number | null = null;
    let bombMovesLeft = 0;

    if (twist === 'mystery') {
        for (let t = 0; t < board.length; t++) {
            const tube = board[t];
            if (tube.length <= 1) continue;
            for (let i = 0; i < Math.min(2, tube.length - 1); i++) {
                mysteryHidden[t][i] = true;
            }
        }
    } else if (twist === 'ice') {
        const nonEmpty = board
            .map((t, idx) => ({ idx, len: t.length }))
            .filter(x => x.len >= 3);
        let frozen = 0;
        for (let k = 0; k < nonEmpty.length && frozen < 2; k++) {
            const pick = nonEmpty[Math.floor(rng() * nonEmpty.length)];
            const pos = 1;
            if (!iceLocked[pick.idx][pos]) {
                iceLocked[pick.idx][pos] = true;
                frozen++;
            }
        }
    } else if (twist === 'portal') {
        const emptyIndices = board
            .map((t, idx) => (t.length === 0 ? idx : -1))
            .filter(idx => idx >= 0);
        const colors = Array.from(new Set(board.flat()));
        if (emptyIndices.length >= 2 && colors.length > 0) {
            const portalIdx = emptyIndices[emptyIndices.length - 1];
            portalTubeColors[portalIdx] = colors[Math.floor(rng() * colors.length)];
        }
    } else if (twist === 'bomb') {
        const colors = Array.from(new Set(board.flat()));
        if (colors.length > 0) {
            bombColor = colors[Math.floor(rng() * colors.length)];
            bombMovesLeft = Math.max(14, colors.length * 3 + (isBoss ? 4 : 2));
        }
    }

    return {
        twist,
        isBoss,
        mysteryHidden,
        iceLocked,
        portalTubeColors,
        bombColor,
        bombMovesLeft,
        bombDefused: bombColor === null,
    };
}

export function cloneMechanics(mech: EvolutionMechanicsState): EvolutionMechanicsState {
    return {
        twist: mech.twist,
        isBoss: mech.isBoss,
        mysteryHidden: mech.mysteryHidden.map(col => [...col]),
        iceLocked: mech.iceLocked.map(col => [...col]),
        portalTubeColors: { ...mech.portalTubeColors },
        bombColor: mech.bombColor,
        bombMovesLeft: mech.bombMovesLeft,
        bombDefused: mech.bombDefused,
    };
}

export function saveActiveCampaignMech(level: number, mech: EvolutionMechanicsState, initialMech: EvolutionMechanicsState): void {
    try {
        localStorage.setItem(MECH_SESSION_KEY, JSON.stringify({ level, mech, initialMech }));
    } catch {
        // ignore
    }
}

export function loadActiveCampaignMech(level: number, board: BoardState): { mech: EvolutionMechanicsState; initialMech: EvolutionMechanicsState } | null {
    try {
        const raw = localStorage.getItem(MECH_SESSION_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as { level?: number; mech?: EvolutionMechanicsState; initialMech?: EvolutionMechanicsState };
        if (parsed.level !== level || !parsed.mech || !parsed.initialMech) return null;
        if (!Array.isArray(parsed.mech.mysteryHidden) || parsed.mech.mysteryHidden.length !== board.length) return null;
        for (let t = 0; t < board.length; t++) {
            if ((parsed.mech.mysteryHidden[t]?.length ?? -1) !== board[t].length) return null;
            if ((parsed.mech.iceLocked[t]?.length ?? -1) !== board[t].length) return null;
        }
        return {
            mech: cloneMechanics(parsed.mech),
            initialMech: cloneMechanics(parsed.initialMech),
        };
    } catch {
        return null;
    }
}

export function clearActiveCampaignMech(): void {
    try {
        localStorage.removeItem(MECH_SESSION_KEY);
    } catch {
        // ignore
    }
}

export function isTopBallFrozen(board: BoardState, mech: EvolutionMechanicsState, tubeIdx: number): boolean {
    const tube = board[tubeIdx];
    if (!tube || tube.length === 0) return false;
    const iceCol = mech.iceLocked[tubeIdx];
    if (!iceCol) return false;
    return Boolean(iceCol[tube.length - 1]);
}

export function isEvolutionMoveValid(
    board: BoardState,
    mech: EvolutionMechanicsState,
    fromIdx: number,
    toIdx: number
): boolean {
    if (fromIdx === toIdx) return false;
    const fromTube = board[fromIdx];
    const toTube = board[toIdx];
    if (!fromTube || !toTube) return false;
    if (fromTube.length === 0 || toTube.length >= TUBE_CAPACITY) return false;
    if (isTopBallFrozen(board, mech, fromIdx)) return false;

    const movingColor = fromTube[fromTube.length - 1];
    const requiredPortalColor = mech.portalTubeColors[toIdx];
    if (requiredPortalColor !== undefined && movingColor !== requiredPortalColor) {
        return false;
    }

    if (toTube.length === 0) return true;
    return toTube[toTube.length - 1] === movingColor;
}

export function countBatchMovable(
    board: BoardState,
    mech: EvolutionMechanicsState,
    fromIdx: number,
    toIdx: number
): number {
    if (!isEvolutionMoveValid(board, mech, fromIdx, toIdx)) return 0;
    const fromTube = board[fromIdx];
    const toTube = board[toIdx];
    const movingColor = fromTube[fromTube.length - 1];
    const freeSlots = TUBE_CAPACITY - toTube.length;

    let count = 0;
    for (let i = fromTube.length - 1; i >= 0 && count < freeSlots; i--) {
        if (fromTube[i] !== movingColor) break;
        if (mech.mysteryHidden[fromIdx]?.[i]) break;
        if (mech.iceLocked[fromIdx]?.[i]) break;
        count++;
    }
    return Math.max(1, count);
}

export function syncMechanicsAfterMove(
    board: BoardState,
    mech: EvolutionMechanicsState,
    fromIdx: number,
    toIdx: number,
    movedCount: number,
    prevSolvedCount: number
): MoveOutcomeEvents {
    for (let k = 0; k < movedCount; k++) {
        if (!mech.mysteryHidden[toIdx]) mech.mysteryHidden[toIdx] = [];
        if (!mech.iceLocked[toIdx]) mech.iceLocked[toIdx] = [];
        mech.mysteryHidden[fromIdx]?.pop();
        mech.iceLocked[fromIdx]?.pop();
        mech.mysteryHidden[toIdx].push(false);
        mech.iceLocked[toIdx].push(false);
    }

    let revealedCount = 0;
    for (let t = 0; t < board.length; t++) {
        const len = board[t].length;
        if (len > 0 && mech.mysteryHidden[t]?.[len - 1]) {
            mech.mysteryHidden[t][len - 1] = false;
            revealedCount++;
        }
    }

    const currentSolved = countSolvedTubes(board);
    const newlySolvedTubes = Math.max(0, currentSolved - prevSolvedCount);
    let shatteredCount = 0;

    if (newlySolvedTubes > 0) {
        for (let t = 0; t < mech.iceLocked.length; t++) {
            for (let i = 0; i < mech.iceLocked[t].length; i++) {
                if (mech.iceLocked[t][i]) {
                    mech.iceLocked[t][i] = false;
                    shatteredCount++;
                }
            }
        }
    }

    let bombDefused = false;
    let bombExploded = false;
    if (mech.bombColor !== null && !mech.bombDefused) {
        const bombSolved = board.some(t => isTubeComplete(t) && t[0] === mech.bombColor);
        if (bombSolved) {
            mech.bombDefused = true;
            bombDefused = true;
        } else {
            mech.bombMovesLeft = Math.max(0, mech.bombMovesLeft - 1);
            if (mech.bombMovesLeft === 0) {
                bombExploded = true;
            }
        }
    }

    return {
        revealedCount,
        shatteredCount,
        newlySolvedTubes,
        bombExploded,
        bombDefused,
    };
}

export function hasAnyUsefulMove(board: BoardState, mech: EvolutionMechanicsState): boolean {
    for (let i = 0; i < board.length; i++) {
        const src = board[i];
        if (src.length === 0 || isTubeComplete(src)) continue;
        const srcAllSame = src.every(b => b === src[0]);

        for (let j = 0; j < board.length; j++) {
            if (!isEvolutionMoveValid(board, mech, i, j)) continue;
            if (srcAllSame && board[j].length === 0 && mech.portalTubeColors[j] === undefined) {
                continue;
            }
            return true;
        }
    }
    return false;
}

export function createComboState(windowMs: number = 3000): ComboState {
    return { count: 0, multiplier: 1, lastMoveAt: 0, windowMs };
}

export function registerComboMove(combo: ComboState, nowMs: number = Date.now()): ComboState {
    const withinWindow = combo.lastMoveAt > 0 && (nowMs - combo.lastMoveAt) <= combo.windowMs;
    const count = withinWindow ? combo.count + 1 : 1;
    let multiplier = 1;
    if (count >= 7) multiplier = 5;
    else if (count >= 5) multiplier = 3;
    else if (count >= 3) multiplier = 2;

    return {
        count,
        multiplier,
        lastMoveAt: nowMs,
        windowMs: combo.windowMs,
    };
}

export function calculateStarRating(moves: number, numColors: number, undosUsed: number, extraTubeUsed: boolean): number {
    if (extraTubeUsed) return 1;
    const threeStarLimit = Math.max(8, numColors * 3 + 4);
    const twoStarLimit = Math.max(14, numColors * 5 + 6);
    if (undosUsed === 0 && moves <= threeStarLimit) return 3;
    if (undosUsed <= 2 && moves <= twoStarLimit) return 2;
    return 1;
}

export function getMasteryRank(highestLevel: number): { title: string; badge: string; minLvl: number; nextAt: number; progressPct: number } {
    const tiers = [
        { title: 'Bronze', badge: '🥉', minLvl: 1, nextAt: 10 },
        { title: 'Silver', badge: '🥈', minLvl: 10, nextAt: 20 },
        { title: 'Gold', badge: '🏆', minLvl: 20, nextAt: 35 },
        { title: 'Platinum', badge: '⚡', minLvl: 35, nextAt: 60 },
        { title: 'Diamond', badge: '💎', minLvl: 60, nextAt: 100 },
        { title: 'Grandmaster', badge: '👑', minLvl: 100, nextAt: 150 },
    ];
    let current = tiers[0];
    for (const t of tiers) {
        if (highestLevel >= t.minLvl) current = t;
    }
    const span = Math.max(1, current.nextAt - current.minLvl);
    const progressPct = Math.min(100, Math.max(6, Math.round(((highestLevel - current.minLvl) / span) * 100)));
    return { ...current, progressPct };
}

export function createDefaultMetaState(): EvolutionMetaState {
    return {
        ownedThemes: ['cyber_neon'],
        activeTheme: 'cyber_neon',
        ownedBallPacks: ['glossy_3d'],
        activeBallPack: 'glossy_3d',
        ownedTubeStyles: ['lab_glass'],
        activeTubeStyle: 'lab_glass',
        colorblindMode: false,
        streakDays: 0,
        lastStreakDate: '',
        dailyCompletedDates: [],
        bestDailyMoves: {},
        totalWins: 0,
        levelStars: {},
        starChestProgress: 0,
        starChestsOpened: 0,
        bestComboEver: 1,
    };
}

export function loadEvolutionMeta(): EvolutionMetaState {
    const defaults = createDefaultMetaState();
    try {
        const raw = localStorage.getItem(META_STORAGE_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw) as Partial<EvolutionMetaState>;
        return {
            ...defaults,
            ...parsed,
            ownedThemes: Array.isArray(parsed.ownedThemes) ? parsed.ownedThemes : defaults.ownedThemes,
            ownedBallPacks: Array.isArray(parsed.ownedBallPacks) ? parsed.ownedBallPacks : defaults.ownedBallPacks,
            ownedTubeStyles: Array.isArray(parsed.ownedTubeStyles) ? parsed.ownedTubeStyles : defaults.ownedTubeStyles,
            dailyCompletedDates: Array.isArray(parsed.dailyCompletedDates) ? parsed.dailyCompletedDates : [],
            bestDailyMoves: parsed.bestDailyMoves && typeof parsed.bestDailyMoves === 'object' ? parsed.bestDailyMoves : {},
            levelStars: parsed.levelStars && typeof parsed.levelStars === 'object' ? parsed.levelStars : {},
            starChestProgress: typeof parsed.starChestProgress === 'number' ? parsed.starChestProgress : 0,
            starChestsOpened: typeof parsed.starChestsOpened === 'number' ? parsed.starChestsOpened : 0,
            bestComboEver: typeof parsed.bestComboEver === 'number' ? parsed.bestComboEver : 1,
        };
    } catch {
        return defaults;
    }
}

export function saveEvolutionMeta(meta: EvolutionMetaState): void {
    try {
        localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
    } catch {
        // ignore quota errors
    }
}

export function recordLevelStarsAndChest(
    meta: EvolutionMetaState,
    level: number,
    starsEarned: number,
    isFirstClear: boolean,
    maxCombo: number
): { chestReady: boolean; progress: number } {
    const prev = meta.levelStars[level] || 0;
    if (starsEarned > prev) {
        meta.levelStars[level] = starsEarned;
    }
    if (maxCombo > meta.bestComboEver) {
        meta.bestComboEver = maxCombo;
    }
    if (isFirstClear) {
        meta.starChestProgress = Math.min(STAR_CHEST_TARGET, meta.starChestProgress + 1);
    }
    saveEvolutionMeta(meta);
    return {
        chestReady: meta.starChestProgress >= STAR_CHEST_TARGET,
        progress: meta.starChestProgress,
    };
}

export function claimStarChestReward(meta: EvolutionMetaState): { claimed: boolean; rewardCoins: number } {
    if (meta.starChestProgress < STAR_CHEST_TARGET) {
        return { claimed: false, rewardCoins: 0 };
    }
    meta.starChestProgress = 0;
    meta.starChestsOpened++;
    saveEvolutionMeta(meta);
    return { claimed: true, rewardCoins: STAR_CHEST_REWARD_COINS };
}

export function getTotalStarsEarned(meta: EvolutionMetaState): number {
    return Object.values(meta.levelStars).reduce((acc, s) => acc + (Number(s) || 0), 0);
}

export function getActiveTheme(meta: EvolutionMetaState): ThemeConfig {
    return STUDIO_THEMES.find(t => t.id === meta.activeTheme) || STUDIO_THEMES[0];
}

export function getActiveBallPack(meta: EvolutionMetaState): BallPackConfig {
    return BALL_PACKS.find(p => p.id === meta.activeBallPack) || BALL_PACKS[0];
}

export function getActiveTubeStyle(meta: EvolutionMetaState): TubeStyleConfig {
    return TUBE_STYLES.find(s => s.id === meta.activeTubeStyle) || TUBE_STYLES[0];
}

export function canClaimDailyStreak(meta: EvolutionMetaState, today: string = getTodayDateKey()): boolean {
    return meta.lastStreakDate !== today;
}

export function claimDailyStreak(meta: EvolutionMetaState, today: string = getTodayDateKey()): { claimed: boolean; reward: number; dayNumber: number } {
    if (meta.lastStreakDate === today) {
        return { claimed: false, reward: 0, dayNumber: meta.streakDays };
    }

    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterday = getTodayDateKey(yesterdayDate);

    const nextDay = meta.lastStreakDate === yesterday ? (meta.streakDays % 7) + 1 : 1;
    const reward = STREAK_REWARDS[nextDay - 1] || 150;

    meta.streakDays = nextDay;
    meta.lastStreakDate = today;
    saveEvolutionMeta(meta);

    return { claimed: true, reward, dayNumber: nextDay };
}

export function buildViralShareText(params: {
    seedCode: string;
    isDaily: boolean;
    level: number;
    moves: number;
    undosUsed: number;
    maxCombo: number;
    twist: TwistKind;
    stars?: number;
}): string {
    const header = params.isDaily
        ? `🧪 Ball Sort Evolution • Daily ${getTodayDateKey()}`
        : `🧪 Ball Sort Evolution • Level ${params.level}`;
    const starLine = params.stars ? '⭐'.repeat(params.stars) : (params.undosUsed === 0 ? '⭐⭐⭐' : '⭐⭐');
    const twistBadge = params.twist === 'classic' ? '⚡ Classic' : `🔥 ${params.twist.toUpperCase()}`;
    return [
        header,
        `${starLine} • ${twistBadge}`,
        `🎯 ${params.moves} Moves | ↩️ ${params.undosUsed} Undos | 🔥 x${params.maxCombo} Combo`,
        `Can you beat my seed? #${params.seedCode}`,
    ].join('\n');
}

export async function shareViralResult(text: string): Promise<'shared' | 'copied' | 'failed'> {
    try {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
            await navigator.share({ title: 'Ball Sort Evolution', text });
            return 'shared';
        }
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return 'copied';
        }
    } catch {
        try {
            if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(text);
                return 'copied';
            }
        } catch {
            return 'failed';
        }
    }
    return 'failed';
}
