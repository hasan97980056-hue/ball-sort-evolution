import { type BoardState, TUBE_CAPACITY } from './state';
import { decodeSignedPayload, encodeSignedPayload } from './saveGuard';
import { createSeededRng, getTodayDateKey, type TwistKind } from './seedUtils';

export interface EvolutionMechanicsState {
    twist: TwistKind;
    isBoss: boolean;
    mysteryHidden: boolean[][];
    iceLocked: boolean[][];
    portalTubeColors: Record<number, number>;
    bombColor: number | null;
    bombMovesLeft: number;
    bombDefused: boolean;
    vaultLockedTube: number | null;
    vaultKeyColor: number | null;
    vaultUnlocked: boolean;
    goldenOrbColor: number | null;
    goldenOrbClaimed: boolean;
}

export interface MoveOutcomeEvents {
    revealedCount: number;
    shatteredCount: number;
    newlySolvedTubes: number;
    bombExploded: boolean;
    bombDefused: boolean;
    vaultUnlocked: boolean;
    goldenOrbClaimed: boolean;
}

export interface ComboState {
    count: number;
    multiplier: number;
    lastMoveAt: number;
    windowMs: number;
}

export type CosmeticRarity = 'STARTER' | 'RARE' | 'EPIC' | 'LEGENDARY' | 'MYTHIC';

export interface ThemeConfig {
    id: string;
    name: string;
    subtitle: string;
    rarity: CosmeticRarity;
    cost: number;
    bgTop: string;
    bgMid: string;
    bgBottom: string;
    tubeGlass: string;
    tubeRim: string;
    accent: string;
    shelfStyle: 'cyber' | 'gold' | 'wood' | 'stone' | 'ice' | 'marble';
    envEffect: 'grid' | 'embers' | 'sakura' | 'ocean' | 'synth' | 'snow' | 'palace' | 'forest';
}

export interface BallPackConfig {
    id: string;
    name: string;
    subtitle: string;
    category: 'character' | 'orb';
    rarity: CosmeticRarity;
    cost: number;
    style: 'glossy' | 'planet' | 'gem' | 'billiard' | 'neon' | 'plasma' | 'candy' | 'pearl' | 'critters' | 'heroes' | 'desi' | 'monsters';
}

export interface TubeStyleConfig {
    id: string;
    name: string;
    subtitle: string;
    rarity: CosmeticRarity;
    cost: number;
    style: 'glass' | 'cyber' | 'gold' | 'prism' | 'obsidian' | 'plasma' | 'alchemy' | 'bamboo';
}

export interface AchievementDef {
    id: string;
    title: string;
    desc: string;
    reward: number;
    check: (meta: EvolutionMetaState, highestLevel: number) => { done: boolean; progressText: string };
}

export interface EvolutionMetaState {
    ownedThemes: string[];
    activeTheme: string;
    ownedBallPacks: string[];
    activeBallPack: string;
    ownedTubeStyles: string[];
    activeTubeStyle: string;
    colorblindMode: boolean;
    smartAssistGlow: boolean;
    streakDays: number;
    lastStreakDate: string;
    dailyCompletedDates: string[];
    bestDailyMoves: Record<string, number>;
    totalWins: number;
    levelStars: Record<number, number>;
    starChestProgress: number;
    starChestsOpened: number;
    bestComboEver: number;
    iceShatteredTotal: number;
    mysteryRevealedTotal: number;
    claimedAchievements: string[];
    winStreak: number;
    bestWinStreak: number;
    freeLabCoinsDate: string;
    freeLabCoinsUsed: number;
    magnetBoosters: number;
    claimedChapters: number[];
    lastWheelDate: string;
    wheelSpinsUsedToday: number;
    dailyQuestsDate: string;
    dailyQuestProgress: Record<string, number>;
    dailyQuestsClaimed: string[];
}

export interface DailyQuestDef {
    id: 'seal_tubes' | 'fever_hits' | 'win_levels';
    title: string;
    target: number;
    rewardCoins: number;
    rewardMagnets: number;
}

export interface WheelSlice {
    label: string;
    color: string;
    coins: number;
    magnets: number;
    hints: number;
    jackpot?: boolean;
}

export interface BiomeChapter {
    chapter: number;
    name: string;
    startLevel: number;
    endLevel: number;
    accent: string;
    bg: string;
    rewardCoins: number;
}

export interface LeagueEntry {
    rank: number;
    name: string;
    country: string;
    trophies: number;
    isPlayer: boolean;
}

export const STAR_CHEST_TARGET = 5;
export const STAR_CHEST_REWARD_COINS = 300;
export const VAULT_UNLOCK_BONUS_COINS = 75;
export const GOLDEN_ORB_BONUS_COINS = 50;

export const DAILY_QUESTS: DailyQuestDef[] = [
    { id: 'seal_tubes', title: 'Seal 8 Color Tubes', target: 8, rewardCoins: 150, rewardMagnets: 0 },
    { id: 'fever_hits', title: 'Hit x3 Fever 3 Times', target: 3, rewardCoins: 200, rewardMagnets: 0 },
    { id: 'win_levels', title: 'Clear 3 Levels Today', target: 3, rewardCoins: 100, rewardMagnets: 1 },
];

export const LUCKY_WHEEL_SLICES: WheelSlice[] = [
    { label: '+150', color: '#6D28D9', coins: 150, magnets: 0, hints: 0 },
    { label: '1x MAG', color: '#DB2777', coins: 0, magnets: 1, hints: 0 },
    { label: '+300', color: '#0284C7', coins: 300, magnets: 0, hints: 0 },
    { label: '+200', color: '#059669', coins: 200, magnets: 0, hints: 0 },
    { label: '1000!', color: '#D97706', coins: 1000, magnets: 0, hints: 0, jackpot: true },
    { label: '+250', color: '#7C3AED', coins: 250, magnets: 0, hints: 0 },
    { label: '2x HINT', color: '#EA580C', coins: 0, magnets: 0, hints: 2 },
    { label: '+500', color: '#0891B2', coins: 500, magnets: 0, hints: 0 },
];
export const FREE_LAB_COINS_PER_AD = 250;
export const FREE_LAB_COINS_DAILY_CAP = 3;
export const MAGNET_BOOSTER_COST = 450;

export const BIOME_CHAPTERS: BiomeChapter[] = [
    { chapter: 1, name: 'Neon Genesis Lab', startLevel: 1, endLevel: 10, accent: '#3DF0FF', bg: 'rgba(61,240,255,0.12)', rewardCoins: 350 },
    { chapter: 2, name: 'Frost Citadel', startLevel: 11, endLevel: 20, accent: '#9BF6FF', bg: 'rgba(155,246,255,0.12)', rewardCoins: 450 },
    { chapter: 3, name: 'Portal Sanctum', startLevel: 21, endLevel: 30, accent: '#52FFA8', bg: 'rgba(82,255,168,0.12)', rewardCoins: 550 },
    { chapter: 4, name: 'Obsidian Vault', startLevel: 31, endLevel: 40, accent: '#FFD166', bg: 'rgba(255,209,102,0.12)', rewardCoins: 650 },
    { chapter: 5, name: 'Plasma Reactor', startLevel: 41, endLevel: 50, accent: '#FF5AF1', bg: 'rgba(255,90,241,0.12)', rewardCoins: 800 },
    { chapter: 6, name: 'Astral Apex', startLevel: 51, endLevel: 60, accent: '#C682FF', bg: 'rgba(198,130,255,0.12)', rewardCoins: 1000 },
];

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
    { id: 'cyber_neon', name: 'Cyber Skyline', subtitle: 'Neon City & Holo Grid', rarity: 'STARTER', cost: 0, bgTop: '#16114D', bgMid: '#261D73', bgBottom: '#0C082B', tubeGlass: 'rgba(255,255,255,0.11)', tubeRim: '#B0A0FF', accent: '#3DF0FF', shelfStyle: 'cyber', envEffect: 'grid' },
    { id: 'obsidian_gold', name: 'Pharaoh Oasis', subtitle: 'Sunlit Pyramids & Gold', rarity: 'RARE', cost: 600, bgTop: '#6B3410', bgMid: '#A6561A', bgBottom: '#2B1306', tubeGlass: 'rgba(255,235,175,0.13)', tubeRim: '#FFE07A', accent: '#FFC42E', shelfStyle: 'gold', envEffect: 'embers' },
    { id: 'kyoto_zen', name: 'Kyoto Blossom', subtitle: 'Moon Pagoda & Sakura', rarity: 'RARE', cost: 900, bgTop: '#3B1C54', bgMid: '#7D3B6D', bgBottom: '#1F1033', tubeGlass: 'rgba(255,228,242,0.12)', tubeRim: '#FFB8DD', accent: '#FF85C4', shelfStyle: 'wood', envEffect: 'sakura' },
    { id: 'deep_ocean', name: 'Coral Lagoon', subtitle: 'Turquoise Rays & Reef', rarity: 'EPIC', cost: 1200, bgTop: '#0B5C8A', bgMid: '#0D3F73', bgBottom: '#051A36', tubeGlass: 'rgba(175,244,255,0.14)', tubeRim: '#7AEBFF', accent: '#2BF2FF', shelfStyle: 'stone', envEffect: 'ocean' },
    { id: 'retro_synth', name: 'Sunset Horizon', subtitle: 'Golden Sun & Synth', rarity: 'EPIC', cost: 1500, bgTop: '#3E1263', bgMid: '#8C2368', bgBottom: '#1B0730', tubeGlass: 'rgba(255,170,235,0.12)', tubeRim: '#FF70E6', accent: '#00F5D4', shelfStyle: 'cyber', envEffect: 'synth' },
    { id: 'frosted_glass', name: 'Arctic Aurora', subtitle: 'Alpine Peaks & Lights', rarity: 'LEGENDARY', cost: 1800, bgTop: '#104469', bgMid: '#1C6382', bgBottom: '#0A223B', tubeGlass: 'rgba(232,250,255,0.16)', tubeRim: '#D6F7FF', accent: '#75F7FF', shelfStyle: 'ice', envEffect: 'snow' },
    { id: 'royal_palace', name: 'Royal Palace', subtitle: 'Marble Hall & Velvet', rarity: 'MYTHIC', cost: 2400, bgTop: '#5E1848', bgMid: '#8A2B4C', bgBottom: '#2B0D29', tubeGlass: 'rgba(255,245,220,0.15)', tubeRim: '#FFE68A', accent: '#FFD438', shelfStyle: 'marble', envEffect: 'palace' },
    { id: 'emerald_glade', name: 'Sunlit Forest', subtitle: 'Emerald Canopy & Glow', rarity: 'MYTHIC', cost: 2800, bgTop: '#135E44', bgMid: '#1F7A52', bgBottom: '#092B20', tubeGlass: 'rgba(205,255,225,0.13)', tubeRim: '#8AFFBF', accent: '#52FFA8', shelfStyle: 'wood', envEffect: 'forest' },
];

export const BALL_PACKS: BallPackConfig[] = [
    { id: 'kawaii_critters', name: 'Kawaii Critters', subtitle: 'Blinking Cute Animals', category: 'character', rarity: 'RARE', cost: 650, style: 'critters' },
    { id: 'chibi_heroes', name: 'Chibi Heroes', subtitle: 'Masked Squad & Bots', category: 'character', rarity: 'EPIC', cost: 1200, style: 'heroes' },
    { id: 'desi_legends', name: 'Desi Legends', subtitle: 'Royal Tiger & Ladoo Squad', category: 'character', rarity: 'LEGENDARY', cost: 1600, style: 'desi' },
    { id: 'monster_squad', name: 'Monster Buddies', subtitle: 'Goofy Animated Monsters', category: 'character', rarity: 'MYTHIC', cost: 2100, style: 'monsters' },
    { id: 'glossy_3d', name: 'Glass Marbles', subtitle: 'Cat-Eye Crystal Swirl', category: 'orb', rarity: 'STARTER', cost: 0, style: 'glossy' },
    { id: 'neon_planets', name: 'Saturn Planets', subtitle: '3D Wrapped Rings', category: 'orb', rarity: 'RARE', cost: 700, style: 'planet' },
    { id: 'crystal_gems', name: 'Royal Jewels', subtitle: 'Multi-Facet Cut Gems', category: 'orb', rarity: 'RARE', cost: 1100, style: 'gem' },
    { id: 'billiard_pro', name: 'Billiard Pro', subtitle: 'Striped Lacquer Pool', category: 'orb', rarity: 'EPIC', cost: 1400, style: 'billiard' },
    { id: 'candy_swirl', name: 'Candy Drops', subtitle: 'Frosted Sugar Swirls', category: 'orb', rarity: 'EPIC', cost: 1650, style: 'candy' },
    { id: 'neon_rings', name: 'Cyber Holo', subtitle: 'Circuit Meridian Core', category: 'orb', rarity: 'LEGENDARY', cost: 1900, style: 'neon' },
    { id: 'solar_plasma', name: 'Dragon Orbs', subtitle: 'Pulsing Star Core', category: 'orb', rarity: 'MYTHIC', cost: 2300, style: 'plasma' },
    { id: 'pearl_filigree', name: 'Imperial Pearl', subtitle: 'Gold Crown Filigree', category: 'orb', rarity: 'MYTHIC', cost: 2700, style: 'pearl' },
];

export const TUBE_STYLES: TubeStyleConfig[] = [
    { id: 'lab_glass', name: 'Crystal Vial', subtitle: 'Flared Borosilicate', rarity: 'STARTER', cost: 0, style: 'glass' },
    { id: 'cyber_hex', name: 'Cryo Pod', subtitle: 'Chamfered Tech Shell', rarity: 'RARE', cost: 800, style: 'cyber' },
    { id: 'gold_trim', name: 'Royal Chalice', subtitle: 'Gilded Crown & Base', rarity: 'RARE', cost: 1300, style: 'gold' },
    { id: 'alchemy_flask', name: 'Potion Flask', subtitle: 'Brass Collar & Cork', rarity: 'EPIC', cost: 1500, style: 'alchemy' },
    { id: 'crystal_prism', name: 'Diamond Spire', subtitle: 'Faceted Prism Cut', rarity: 'EPIC', cost: 1750, style: 'prism' },
    { id: 'bamboo_zen', name: 'Jade Bamboo', subtitle: 'Zen Gold Segments', rarity: 'LEGENDARY', cost: 2000, style: 'bamboo' },
    { id: 'obsidian_carbon', name: 'Titan Carbon', subtitle: 'Stealth Gunmetal Rig', rarity: 'LEGENDARY', cost: 2300, style: 'obsidian' },
    { id: 'plasma_core', name: 'Dragon Reactor', subtitle: 'Arc Coils & Core Cap', rarity: 'MYTHIC', cost: 2700, style: 'plasma' },
];

export const ACHIEVEMENTS: AchievementDef[] = [
    {
        id: 'ach_first_5',
        title: 'Flow Initiate',
        desc: 'Win 5 levels',
        reward: 200,
        check: (m) => ({ done: m.totalWins >= 5, progressText: `${Math.min(5, m.totalWins)}/5` }),
    },
    {
        id: 'ach_fever_5',
        title: 'Fever Speedster',
        desc: 'Hit a x5 Fever Combo',
        reward: 250,
        check: (m) => ({ done: m.bestComboEver >= 5, progressText: `x${m.bestComboEver}/x5` }),
    },
    {
        id: 'ach_streak_5',
        title: 'Unstoppable Streak',
        desc: 'Win 5 levels in a row',
        reward: 350,
        check: (m) => ({ done: m.bestWinStreak >= 5, progressText: `${Math.min(5, m.bestWinStreak)}/5` }),
    },
    {
        id: 'ach_stars_30',
        title: 'Star Tactician',
        desc: 'Collect 30 total stars',
        reward: 400,
        check: (m) => {
            const total = getTotalStarsEarned(m);
            return { done: total >= 30, progressText: `${Math.min(30, total)}/30` };
        },
    },
    {
        id: 'ach_boss_10',
        title: 'Boss Slayer',
        desc: 'Reach Level 11',
        reward: 350,
        check: (_m, highest) => ({ done: highest >= 11, progressText: `Lv ${Math.min(11, highest)}/11` }),
    },
    {
        id: 'ach_daily_1',
        title: 'Global Contender',
        desc: 'Clear a Global Daily Trap',
        reward: 300,
        check: (m) => ({ done: m.dailyCompletedDates.length >= 1, progressText: `${Math.min(1, m.dailyCompletedDates.length)}/1` }),
    },
    {
        id: 'ach_collector',
        title: 'Lab Collector',
        desc: 'Own 4+ Lab cosmetics',
        reward: 450,
        check: (m) => {
            const count = m.ownedThemes.length + m.ownedBallPacks.length + m.ownedTubeStyles.length - 3;
            return { done: count >= 4, progressText: `${Math.min(4, count)}/4` };
        },
    },
];

export const STREAK_REWARDS = [150, 250, 400, 600, 850, 1200, 2000];

const META_STORAGE_KEY = 'bse_evolution_meta_v2';
const MECH_SESSION_KEY = 'bse_campaign_mech_v32';

export function getWinStreakBonusPct(winStreak: number): number {
    if (winStreak <= 1) return 0;
    return Math.min(100, (winStreak - 1) * 20);
}

export function registerWinStreak(meta: EvolutionMetaState, won: boolean): { winStreak: number; bonusPct: number } {
    if (won) {
        meta.winStreak = (meta.winStreak || 0) + 1;
        if (meta.winStreak > meta.bestWinStreak) {
            meta.bestWinStreak = meta.winStreak;
        }
    } else {
        meta.winStreak = 0;
    }
    saveEvolutionMeta(meta);
    return {
        winStreak: meta.winStreak,
        bonusPct: getWinStreakBonusPct(meta.winStreak),
    };
}

export function getFreeLabCoinsRemaining(meta: EvolutionMetaState, today: string = getTodayDateKey()): number {
    if (meta.freeLabCoinsDate !== today) return FREE_LAB_COINS_DAILY_CAP;
    return Math.max(0, FREE_LAB_COINS_DAILY_CAP - meta.freeLabCoinsUsed);
}

export function recordFreeLabCoinsClaim(meta: EvolutionMetaState, today: string = getTodayDateKey()): number {
    if (meta.freeLabCoinsDate !== today) {
        meta.freeLabCoinsDate = today;
        meta.freeLabCoinsUsed = 0;
    }
    meta.freeLabCoinsUsed++;
    saveEvolutionMeta(meta);
    return FREE_LAB_COINS_PER_AD;
}

export function getNextCuriosityUnlock(highestLevel: number): { label: string; levelsAway: number } | null {
    const milestones: Array<{ level: number; label: string }> = [
        { level: 4, label: 'Mystery (?) Twist' },
        { level: 6, label: 'Ice Lock Twist' },
        { level: 8, label: 'Portal Filter Twist' },
        { level: 10, label: 'Boss Evolution Stage (2x)' },
        { level: 12, label: 'Bomb Defuse Twist' },
        { level: 16, label: 'Golden Key & Vault Twist' },
        { level: 20, label: 'Gold Rank & Boss #2' },
        { level: 35, label: 'Platinum Mastery Rank' },
        { level: 60, label: 'Diamond Mastery Rank' },
        { level: 100, label: 'Grandmaster Crown' },
    ];
    for (const m of milestones) {
        if (highestLevel < m.level) {
            return { label: m.label, levelsAway: m.level - highestLevel };
        }
    }
    return null;
}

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
    let vaultLockedTube: number | null = null;
    let vaultKeyColor: number | null = null;

    if (twist === 'mystery') {
        const nonEmptyIdx = board
            .map((t, idx) => (t.length >= 3 ? idx : -1))
            .filter(idx => idx >= 0);

        for (let i = nonEmptyIdx.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [nonEmptyIdx[i], nonEmptyIdx[j]] = [nonEmptyIdx[j], nonEmptyIdx[i]];
        }

        const targetTubes = Math.max(2, Math.min(4, Math.ceil(nonEmptyIdx.length * 0.58)));
        let totalHidden = 0;
        const maxHiddenCap = isBoss ? 8 : 6;

        for (let k = 0; k < targetTubes && k < nonEmptyIdx.length && totalHidden < maxHiddenCap; k++) {
            const tIdx = nonEmptyIdx[k];
            const maxDepth = k < 2 ? 2 : 1;
            for (let i = 0; i < Math.min(maxDepth, board[tIdx].length - 1) && totalHidden < maxHiddenCap; i++) {
                mysteryHidden[tIdx][i] = true;
                totalHidden++;
            }
        }
    } else if (twist === 'ice') {
        const nonEmpty = board
            .map((t, idx) => ({ idx, len: t.length }))
            .filter(x => x.len >= 3);
        let frozen = 0;
        for (let k = 0; k < nonEmpty.length * 2 && frozen < 2; k++) {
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
            // Prefer a color that already appears on top of at least 1 tube so the portal feels immediately strategic
            const topColors = board.filter(t => t.length > 0).map(t => t[t.length - 1]);
            const portalIdx = emptyIndices[emptyIndices.length - 1];
            const pickPool = topColors.length > 0 ? topColors : colors;
            portalTubeColors[portalIdx] = pickPool[Math.floor(rng() * pickPool.length)];
        }
    } else if (twist === 'bomb') {
        const colors = Array.from(new Set(board.flat()));
        if (colors.length > 0) {
            // Pick a bomb color with high accessibility (at least 1 ball in top 2 slots)
            const accessible = colors.filter(c =>
                board.some(t => t.length >= 2 && (t[t.length - 1] === c || t[t.length - 2] === c))
            );
            const pool = accessible.length > 0 ? accessible : colors;
            bombColor = pool[Math.floor(rng() * pool.length)];
            bombMovesLeft = Math.max(18, colors.length * 3 + (isBoss ? 6 : 4));
        }
    } else if (twist === 'key') {
        const emptyIndices = board
            .map((t, idx) => (t.length === 0 ? idx : -1))
            .filter(idx => idx >= 0);
        const colors = Array.from(new Set(board.flat()));
        if (emptyIndices.length >= 2 && colors.length > 0) {
            // Pick a Key Color with good upper-layer reachability so sorting it first is an exciting, fair goal
            const colorReachScore = (c: number) => {
                let s = 0;
                for (const t of board) {
                    for (let i = 0; i < t.length; i++) {
                        if (t[i] === c) s += (i + 1);
                    }
                }
                return s;
            };
            const ranked = [...colors].sort((a, b) => colorReachScore(b) - colorReachScore(a));
            const topPool = ranked.slice(0, Math.min(3, ranked.length));
            vaultLockedTube = emptyIndices[emptyIndices.length - 1];
            vaultKeyColor = topPool[Math.floor(rng() * topPool.length)];
        }
    }

    // Golden Bonus Orb (+50 Coins Curiosity Hook): spawns on 4+ color boards on a non-bomb/non-key color!
    const allColors = Array.from(new Set(board.flat()));
    let goldenOrbColor: number | null = null;
    if (allColors.length >= 4) {
        const candidates = allColors.filter(c => c !== bombColor && c !== vaultKeyColor);
        const pool = candidates.length > 0 ? candidates : allColors;
        goldenOrbColor = pool[Math.floor(rng() * pool.length)];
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
        vaultLockedTube,
        vaultKeyColor,
        vaultUnlocked: vaultLockedTube === null,
        goldenOrbColor,
        goldenOrbClaimed: goldenOrbColor === null,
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
        vaultLockedTube: mech.vaultLockedTube,
        vaultKeyColor: mech.vaultKeyColor,
        vaultUnlocked: mech.vaultUnlocked,
        goldenOrbColor: mech.goldenOrbColor,
        goldenOrbClaimed: mech.goldenOrbClaimed,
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
        const parsed = JSON.parse(raw) as { level?: number; mech?: Partial<EvolutionMechanicsState>; initialMech?: Partial<EvolutionMechanicsState> };
        if (parsed.level !== level || !parsed.mech || !parsed.initialMech) return null;
        if (!Array.isArray(parsed.mech.mysteryHidden) || parsed.mech.mysteryHidden.length !== board.length) return null;
        for (let t = 0; t < board.length; t++) {
            if ((parsed.mech.mysteryHidden[t]?.length ?? -1) !== board[t].length) return null;
            if ((parsed.mech.iceLocked?.[t]?.length ?? -1) !== board[t].length) return null;
        }
        const hydrate = (src: Partial<EvolutionMechanicsState>): EvolutionMechanicsState => ({
            twist: src.twist || 'classic',
            isBoss: Boolean(src.isBoss),
            mysteryHidden: (src.mysteryHidden || []).map(col => [...col]),
            iceLocked: (src.iceLocked || []).map(col => [...col]),
            portalTubeColors: { ...(src.portalTubeColors || {}) },
            bombColor: src.bombColor ?? null,
            bombMovesLeft: src.bombMovesLeft ?? 0,
            bombDefused: src.bombDefused ?? true,
            vaultLockedTube: src.vaultLockedTube ?? null,
            vaultKeyColor: src.vaultKeyColor ?? null,
            vaultUnlocked: src.vaultUnlocked ?? true,
            goldenOrbColor: src.goldenOrbColor ?? null,
            goldenOrbClaimed: src.goldenOrbClaimed ?? true,
        });
        return {
            mech: hydrate(parsed.mech),
            initialMech: hydrate(parsed.initialMech),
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

export function isTubeVaultLocked(mech: EvolutionMechanicsState, tubeIdx: number): boolean {
    return !mech.vaultUnlocked && mech.vaultLockedTube === tubeIdx;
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
    if (isTubeVaultLocked(mech, toIdx)) return false;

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
        if (isTubeComplete(board[t]) && mech.mysteryHidden[t]) {
            for (let i = 0; i < mech.mysteryHidden[t].length; i++) {
                if (mech.mysteryHidden[t][i]) {
                    mech.mysteryHidden[t][i] = false;
                    revealedCount++;
                }
            }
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

    let vaultUnlocked = false;
    if (!mech.vaultUnlocked && mech.vaultKeyColor !== null) {
        const keySolved = board.some(t => isTubeComplete(t) && t[0] === mech.vaultKeyColor);
        if (keySolved || newlySolvedTubes >= 2) {
            mech.vaultUnlocked = true;
            vaultUnlocked = true;
        }
    }

    let goldenOrbClaimed = false;
    if (!mech.goldenOrbClaimed && mech.goldenOrbColor !== null) {
        const goldSolved = board.some(t => isTubeComplete(t) && t[0] === mech.goldenOrbColor);
        if (goldSolved) {
            mech.goldenOrbClaimed = true;
            goldenOrbClaimed = true;
        }
    }

    return {
        revealedCount,
        shatteredCount,
        newlySolvedTubes,
        bombExploded,
        bombDefused,
        vaultUnlocked,
        goldenOrbClaimed,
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

export function createComboState(windowMs: number = 3200): ComboState {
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
    const threeStarLimit = Math.max(10, numColors * 4 + 6);
    const twoStarLimit = Math.max(16, numColors * 6 + 8);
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
        smartAssistGlow: true,
        streakDays: 0,
        lastStreakDate: '',
        dailyCompletedDates: [],
        bestDailyMoves: {},
        totalWins: 0,
        levelStars: {},
        starChestProgress: 0,
        starChestsOpened: 0,
        bestComboEver: 1,
        iceShatteredTotal: 0,
        mysteryRevealedTotal: 0,
        claimedAchievements: [],
        winStreak: 0,
        bestWinStreak: 0,
        freeLabCoinsDate: '',
        freeLabCoinsUsed: 0,
        magnetBoosters: 2,
        claimedChapters: [],
        lastWheelDate: '',
        wheelSpinsUsedToday: 0,
        dailyQuestsDate: '',
        dailyQuestProgress: {},
        dailyQuestsClaimed: [],
    };
}

export function loadEvolutionMeta(): EvolutionMetaState {
    const defaults = createDefaultMetaState();
    try {
        const raw = localStorage.getItem(META_STORAGE_KEY);
        if (!raw) return defaults;
        const decoded = decodeSignedPayload<Partial<EvolutionMetaState>>(raw);
        if (!decoded.ok || !decoded.data) return defaults;
        const parsed = decoded.data;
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
            smartAssistGlow: typeof parsed.smartAssistGlow === 'boolean' ? parsed.smartAssistGlow : true,
            iceShatteredTotal: typeof parsed.iceShatteredTotal === 'number' ? parsed.iceShatteredTotal : 0,
            mysteryRevealedTotal: typeof parsed.mysteryRevealedTotal === 'number' ? parsed.mysteryRevealedTotal : 0,
            claimedAchievements: Array.isArray(parsed.claimedAchievements) ? parsed.claimedAchievements : [],
            winStreak: typeof parsed.winStreak === 'number' ? parsed.winStreak : 0,
            bestWinStreak: typeof parsed.bestWinStreak === 'number' ? parsed.bestWinStreak : 0,
            freeLabCoinsDate: typeof parsed.freeLabCoinsDate === 'string' ? parsed.freeLabCoinsDate : '',
            freeLabCoinsUsed: typeof parsed.freeLabCoinsUsed === 'number' ? parsed.freeLabCoinsUsed : 0,
            magnetBoosters: typeof parsed.magnetBoosters === 'number' ? parsed.magnetBoosters : 2,
            claimedChapters: Array.isArray(parsed.claimedChapters) ? parsed.claimedChapters : [],
            lastWheelDate: typeof parsed.lastWheelDate === 'string' ? parsed.lastWheelDate : '',
            wheelSpinsUsedToday: typeof parsed.wheelSpinsUsedToday === 'number' ? parsed.wheelSpinsUsedToday : 0,
            dailyQuestsDate: typeof parsed.dailyQuestsDate === 'string' ? parsed.dailyQuestsDate : '',
            dailyQuestProgress: parsed.dailyQuestProgress && typeof parsed.dailyQuestProgress === 'object' ? parsed.dailyQuestProgress : {},
            dailyQuestsClaimed: Array.isArray(parsed.dailyQuestsClaimed) ? parsed.dailyQuestsClaimed : [],
        };
    } catch {
        return defaults;
    }
}

export function saveEvolutionMeta(meta: EvolutionMetaState): void {
    try {
        localStorage.setItem(META_STORAGE_KEY, encodeSignedPayload(meta));
    } catch {
        // ignore quota errors
    }
}

export function countUnclaimedAchievements(meta: EvolutionMetaState, highestLevel: number): number {
    let count = 0;
    for (const a of ACHIEVEMENTS) {
        if (!meta.claimedAchievements.includes(a.id) && a.check(meta, highestLevel).done) {
            count++;
        }
    }
    return count;
}

export function claimAchievement(meta: EvolutionMetaState, id: string, highestLevel: number): { claimed: boolean; reward: number; title: string } {
    const def = ACHIEVEMENTS.find(a => a.id === id);
    if (!def || meta.claimedAchievements.includes(id)) {
        return { claimed: false, reward: 0, title: '' };
    }
    if (!def.check(meta, highestLevel).done) {
        return { claimed: false, reward: 0, title: def.title };
    }
    meta.claimedAchievements.push(id);
    saveEvolutionMeta(meta);
    return { claimed: true, reward: def.reward, title: def.title };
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

export function claimStarChestReward(meta: EvolutionMetaState): { claimed: boolean; rewardCoins: number; bonusMagnets: number } {
    if (meta.starChestProgress < STAR_CHEST_TARGET) {
        return { claimed: false, rewardCoins: 0, bonusMagnets: 0 };
    }
    meta.starChestProgress = 0;
    meta.starChestsOpened++;
    const bonusMagnets = 1;
    meta.magnetBoosters = (meta.magnetBoosters || 0) + bonusMagnets;
    saveEvolutionMeta(meta);
    return { claimed: true, rewardCoins: STAR_CHEST_REWARD_COINS, bonusMagnets };
}

export function getBiomeChapterForLevel(level: number): BiomeChapter {
    const idx = Math.floor((Math.max(1, level) - 1) / 10);
    if (idx < BIOME_CHAPTERS.length) return BIOME_CHAPTERS[idx];
    const start = idx * 10 + 1;
    return {
        chapter: idx + 1,
        name: `Grandmaster Tier ${idx - 4}`,
        startLevel: start,
        endLevel: start + 9,
        accent: '#FFE066',
        bg: 'rgba(255,224,102,0.12)',
        rewardCoins: 1000,
    };
}

export function canClaimChapterChest(meta: EvolutionMetaState, chapter: number, highestUnlocked: number): boolean {
    const endLevel = chapter * 10;
    return highestUnlocked > endLevel && !meta.claimedChapters.includes(chapter);
}

export function claimChapterChest(meta: EvolutionMetaState, chapter: number, highestUnlocked: number): { claimed: boolean; rewardCoins: number; bonusMagnets: number; chapterName: string } {
    if (!canClaimChapterChest(meta, chapter, highestUnlocked)) {
        return { claimed: false, rewardCoins: 0, bonusMagnets: 0, chapterName: '' };
    }
    const ch = getBiomeChapterForLevel(chapter * 10);
    meta.claimedChapters.push(chapter);
    meta.magnetBoosters = (meta.magnetBoosters || 0) + 1;
    saveEvolutionMeta(meta);
    return { claimed: true, rewardCoins: ch.rewardCoins, bonusMagnets: 1, chapterName: ch.name };
}

export function getGlobalLeagueStandings(meta: EvolutionMetaState, highestLevel: number): {
    leagueName: string;
    playerRank: number;
    playerTrophies: number;
    trophiesToNext: number;
    nextRivalName: string | null;
    entries: LeagueEntry[];
} {
    const rankInfo = getMasteryRank(highestLevel);
    const totalStars = getTotalStarsEarned(meta);
    const playerTrophies = totalStars * 10 + meta.totalWins * 5 + meta.dailyCompletedDates.length * 40;

    // Deterministic global league bracket calibrated tightly around the player's tier
    const tierBase = Math.max(0, Math.floor(playerTrophies / 300) * 300);
    const rivals: Array<{ name: string; country: string; offset: number }> = [
        { name: 'Sora K.', country: 'JP', offset: 410 },
        { name: 'Liam V.', country: 'US', offset: 345 },
        { name: 'Aarav M.', country: 'IN', offset: 285 },
        { name: 'Elena R.', country: 'DE', offset: 225 },
        { name: 'Lucas B.', country: 'BR', offset: 175 },
        { name: 'Maya T.', country: 'UK', offset: 120 },
        { name: 'Kai W.', country: 'CA', offset: 70 },
        { name: 'Nadia S.', country: 'FR', offset: 35 },
        { name: 'Rohan P.', country: 'IN', offset: 10 },
    ];

    const pool: Array<{ name: string; country: string; trophies: number; isPlayer: boolean }> = rivals.map(r => ({
        name: r.name,
        country: r.country,
        trophies: tierBase + r.offset,
        isPlayer: false,
    }));
    pool.push({ name: 'YOU', country: 'PRO', trophies: playerTrophies, isPlayer: true });
    pool.sort((a, b) => b.trophies - a.trophies);

    const entries: LeagueEntry[] = pool.map((e, idx) => ({
        rank: idx + 1,
        ...e,
    }));
    const playerIdx = entries.findIndex(e => e.isPlayer);
    const above = playerIdx > 0 ? entries[playerIdx - 1] : null;

    return {
        leagueName: `${rankInfo.title} League`,
        playerRank: playerIdx + 1,
        playerTrophies,
        trophiesToNext: above ? Math.max(1, above.trophies - playerTrophies + 1) : 0,
        nextRivalName: above ? above.name : null,
        entries,
    };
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
        ? `Ball Sort Evolution • Global Daily ${getTodayDateKey()}`
        : `Ball Sort Evolution • Level ${params.level}`;
    const starLine = params.stars ? '★'.repeat(params.stars) + '☆'.repeat(3 - params.stars) : '★★★';
    const twistBadge = params.twist === 'classic' ? 'Classic' : `Twist: ${params.twist.toUpperCase()}`;
    return [
        header,
        `${starLine} • ${twistBadge}`,
        `${params.moves} Moves | ${params.undosUsed} Undos | Max Fever x${params.maxCombo}`,
        `Can you beat my seed? #${params.seedCode}`,
    ].join('\n');
}

function legacyCopyText(text: string): boolean {
    if (typeof document === 'undefined') return false;
    try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
    } catch {
        return false;
    }
}

export async function shareViralResult(text: string): Promise<'shared' | 'copied' | 'failed'> {
    try {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
            await navigator.share({ title: 'Ball Sort Evolution', text });
            return 'shared';
        }
    } catch {
        // Fall through to clipboard copy
    }
    try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return 'copied';
        }
    } catch {
        // Fall through to legacy textarea copy (for HTTP / localhost / older WebViews)
    }
    return legacyCopyText(text) ? 'copied' : 'failed';
}


export function getWheelStatus(meta: EvolutionMetaState, today: string = getTodayDateKey()): { freeAvailable: boolean; adSpinAvailable: boolean } {
    const used = meta.lastWheelDate === today ? meta.wheelSpinsUsedToday : 0;
    return {
        freeAvailable: used === 0,
        adSpinAvailable: used === 1,
    };
}

export function recordWheelSpinUsed(meta: EvolutionMetaState, today: string = getTodayDateKey()): void {
    if (meta.lastWheelDate !== today) {
        meta.lastWheelDate = today;
        meta.wheelSpinsUsedToday = 0;
    }
    meta.wheelSpinsUsedToday++;
    saveEvolutionMeta(meta);
}

export function ensureTodayQuests(meta: EvolutionMetaState, today: string = getTodayDateKey()): void {
    if (meta.dailyQuestsDate !== today) {
        meta.dailyQuestsDate = today;
        meta.dailyQuestProgress = { seal_tubes: 0, fever_hits: 0, win_levels: 0 };
        meta.dailyQuestsClaimed = [];
        saveEvolutionMeta(meta);
    }
}

export function incrementDailyQuest(meta: EvolutionMetaState, id: DailyQuestDef['id'], delta: number = 1): boolean {
    ensureTodayQuests(meta);
    const def = DAILY_QUESTS.find(q => q.id === id);
    if (!def) return false;
    const prev = meta.dailyQuestProgress[id] || 0;
    const next = Math.min(def.target, prev + delta);
    meta.dailyQuestProgress[id] = next;
    saveEvolutionMeta(meta);
    return prev < def.target && next >= def.target;
}

export function countClaimableDailyQuests(meta: EvolutionMetaState): number {
    ensureTodayQuests(meta);
    let count = 0;
    for (const q of DAILY_QUESTS) {
        if (!meta.dailyQuestsClaimed.includes(q.id) && (meta.dailyQuestProgress[q.id] || 0) >= q.target) {
            count++;
        }
    }
    return count;
}

export function claimDailyQuest(meta: EvolutionMetaState, id: DailyQuestDef['id']): { claimed: boolean; coins: number; magnets: number; title: string } {
    ensureTodayQuests(meta);
    const def = DAILY_QUESTS.find(q => q.id === id);
    if (!def || meta.dailyQuestsClaimed.includes(id)) {
        return { claimed: false, coins: 0, magnets: 0, title: '' };
    }
    if ((meta.dailyQuestProgress[id] || 0) < def.target) {
        return { claimed: false, coins: 0, magnets: 0, title: def.title };
    }
    meta.dailyQuestsClaimed.push(id);
    if (def.rewardMagnets > 0) {
        meta.magnetBoosters = (meta.magnetBoosters || 0) + def.rewardMagnets;
    }
    saveEvolutionMeta(meta);
    return { claimed: true, coins: def.rewardCoins, magnets: def.rewardMagnets, title: def.title };
}
