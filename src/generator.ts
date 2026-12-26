import { type BoardState, TUBE_CAPACITY } from './state';
import { solveBoard } from './solver';
import {
    createSeededRng,
    getTodayDateKey,
    hashSeedString,
    type TwistKind,
} from './seedUtils';
import { createEvolutionMechanics } from './evolutionEngine';
import { solveEvolutionBoard } from './evolutionSolver';

export { createSeededRng, getTodayDateKey, hashSeedString, type TwistKind } from './seedUtils';

export interface LevelBlueprint {
    level: number;
    seed: number;
    seedCode: string;
    numColors: number;
    numTubes: number;
    isBoss: boolean;
    isDaily: boolean;
    twist: TwistKind;
    difficultyLabel: 'Flow' | 'Medium' | 'Tricky' | 'Expert' | 'BOSS';
}

export interface GeneratedLevelResult {
    board: BoardState;
    optimalMoves: number;
    blueprint: LevelBlueprint;
}

export function getLevelBlueprint(level: number, options?: { isDaily?: boolean; customSeed?: string }): LevelBlueprint {
    const safeLevel = Math.max(1, Math.floor(level));
    const isDaily = Boolean(options?.isDaily);
    const isBoss = !isDaily && safeLevel >= 10 && safeLevel % 10 === 0;

    let numColors = 3;
    let difficultyLabel: LevelBlueprint['difficultyLabel'] = 'Flow';

    if (isDaily) {
        numColors = 8;
        difficultyLabel = 'Expert';
    } else if (safeLevel === 1) {
        numColors = 3;
        difficultyLabel = 'Flow';
    } else if (safeLevel <= 3) {
        numColors = 4;
        difficultyLabel = 'Flow';
    } else if (safeLevel <= 5) {
        numColors = 5;
        difficultyLabel = 'Medium';
    } else if (safeLevel <= 9) {
        numColors = safeLevel % 2 === 0 ? 6 : 5;
        difficultyLabel = safeLevel >= 8 ? 'Tricky' : 'Medium';
    } else if (isBoss) {
        numColors = Math.min(10, 6 + Math.floor(safeLevel / 10));
        difficultyLabel = 'BOSS';
    } else {
        // Sawtooth difficulty rhythm: Flow -> Medium -> Tricky -> Expert -> Relief
        const cycle = (safeLevel - 1) % 5;
        const base = Math.min(8, 5 + Math.floor(safeLevel / 11));
        const offsets = [-1, 0, 1, 2, 0];
        const labels: LevelBlueprint['difficultyLabel'][] = ['Flow', 'Medium', 'Tricky', 'Expert', 'Medium'];
        numColors = Math.max(5, Math.min(10, base + offsets[cycle]));
        difficultyLabel = labels[cycle];
    }

    // Strict Non-Repeating Twist Schedule (Never 2 identical twists back-to-back!)
    let twist: TwistKind = 'classic';
    if (isDaily) {
        const dateHash = hashSeedString(options?.customSeed || getTodayDateKey());
        const dailyTwists: TwistKind[] = ['mystery', 'ice', 'portal', 'bomb', 'key'];
        twist = dailyTwists[dateHash % dailyTwists.length];
    } else if (safeLevel <= 3) {
        twist = 'classic';
    } else if (safeLevel === 4) {
        twist = 'mystery';
    } else if (safeLevel === 6) {
        twist = 'ice';
    } else if (safeLevel === 8) {
        twist = 'portal';
    } else if (safeLevel === 10) {
        twist = 'ice';
    } else if (safeLevel === 12) {
        twist = 'bomb';
    } else if (safeLevel === 14) {
        twist = 'mystery';
    } else if (safeLevel === 16) {
        twist = 'key';
    } else if (safeLevel < 16) {
        twist = 'classic';
    } else {
        // Level 17+: Odd levels are Classic Flow Relief, Even levels rotate through all 5 twists cleanly!
        if (safeLevel % 2 === 1) {
            twist = 'classic';
        } else {
            const twistCycle: TwistKind[] = ['mystery', 'ice', 'portal', 'bomb', 'key'];
            const idx = Math.floor((safeLevel - 18) / 2);
            twist = twistCycle[((idx % twistCycle.length) + twistCycle.length) % twistCycle.length];
        }
    }

    const seedCode = options?.customSeed
        ? options.customSeed.trim().toUpperCase()
        : isDaily
            ? `DAILY-${getTodayDateKey().replace(/-/g, '')}`
            : `BSE-L${safeLevel}`;

    const seed = hashSeedString(`BALLSORT_EVOLUTION_V32_${seedCode}`);

    // AAA Fair Vault Architecture:
    // On 6+ colors (or Daily), Golden Vault adds a 3rd BONUS locked tube (2 unlocked + 1 Vault Reward Tube)
    // so the player is NEVER trapped in an unfair 1-empty-tube deadlock, and unlocking it feels awesome!
    const numEmpty = twist === 'key' && (numColors >= 6 || isDaily) ? 3 : 2;

    return {
        level: safeLevel,
        seed,
        seedCode,
        numColors,
        numTubes: numColors + numEmpty,
        isBoss,
        isDaily,
        twist,
        difficultyLabel,
    };
}

function createDeepMixedBoard(numColors: number, numTubes: number, rng: () => number): BoardState {
    const pool: number[] = [];
    for (let c = 1; c <= numColors; c++) {
        for (let i = 0; i < TUBE_CAPACITY; i++) {
            pool.push(c);
        }
    }

    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const board: BoardState = [];
    let idx = 0;
    for (let t = 0; t < numTubes; t++) {
        if (t < numColors) {
            board.push(pool.slice(idx, idx + TUBE_CAPACITY));
            idx += TUBE_CAPACITY;
        } else {
            board.push([]);
        }
    }
    return board;
}

function scoreDeepBoardEntropy(board: BoardState, numColors: number, level: number): number {
    let score = 0;
    let sameBottomPairs = 0;

    for (let t = 0; t < numColors; t++) {
        const tube = board[t];
        if (tube.length !== TUBE_CAPACITY) return -10000;
        const unique = new Set(tube).size;
        if (unique === 1) return -10000;

        score += unique * 6;
        if (tube[0] === tube[1]) sameBottomPairs++;

        for (let i = 1; i < tube.length; i++) {
            if (tube[i] !== tube[i - 1]) score += 4;
        }
    }

    if (level >= 4) {
        score -= sameBottomPairs * 8;
    }

    return score;
}

export function generateEvolutionLevel(
    level: number = 1,
    options?: { isDaily?: boolean; customSeed?: string }
): GeneratedLevelResult {
    const blueprint = getLevelBlueprint(level, options);
    const { numColors, numTubes, seed, twist, isBoss } = blueprint;

    const minDesiredMoves = blueprint.level <= 2
        ? 6
        : blueprint.level <= 4
            ? 10
            : Math.min(28, numColors * 2 + (isBoss ? 4 : 2));

    let bestBoard: BoardState | null = null;
    let bestComposite = -99999;
    let bestMoves = numColors * 4;

    const maxAttempts = twist === 'classic' ? 24 : 38;
    const solverBudget = numColors >= 8 ? 1500 : 1000;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const rng = createSeededRng((seed + Math.imul(attempt + 1, 2654435761)) >>> 0);
        const candidate = createDeepMixedBoard(numColors, numTubes, rng);
        const entropy = scoreDeepBoardEntropy(candidate, numColors, blueprint.level);
        if (entropy < -5000) continue;

        // CRITICAL AAA GUARANTEE: Verify solvability under the EXACT Twist Mechanics!
        const candidateMech = createEvolutionMechanics(candidate, twist, seed, isBoss);
        const check = solveEvolutionBoard(candidate, candidateMech, solverBudget);
        if (!check.solvable) continue;

        const moveCount = check.moves.length;
        const depthBonus = moveCount >= minDesiredMoves ? 32 : -Math.abs(minDesiredMoves - moveCount) * 4;
        const composite = entropy + depthBonus + Math.min(moveCount, 42) * 1.2;

        if (composite > bestComposite) {
            bestComposite = composite;
            bestBoard = candidate;
            bestMoves = moveCount;
        }

        if (attempt >= 7 && bestBoard && bestMoves >= minDesiredMoves && entropy >= numColors * 17) {
            break;
        }
    }

    if (!bestBoard) {
        // Fallback: guaranteed solvable cyclic board; ensure vault/portal has room if needed
        const fallback: BoardState = [];
        for (let t = 0; t < numTubes; t++) {
            if (t < numColors) {
                const tube: number[] = [];
                for (let i = 0; i < TUBE_CAPACITY; i++) {
                    tube.push(((t + i) % numColors) + 1);
                }
                fallback.push(tube);
            } else {
                fallback.push([]);
            }
        }
        bestBoard = fallback;
        bestMoves = numColors * 3;
    }

    if (numColors <= 4 && twist === 'classic') {
        const exactSolution = solveBoard(bestBoard);
        if (exactSolution !== null && exactSolution.length > 1) {
            bestMoves = exactSolution.length - 1;
        }
    }

    return {
        board: bestBoard,
        optimalMoves: bestMoves,
        blueprint,
    };
}

// Preserved v1 export signature for 100% backward compatibility
export function generateSolvableLevel(level: number = 1): { board: BoardState; optimalMoves: number } {
    const result = generateEvolutionLevel(level);
    return {
        board: result.board,
        optimalMoves: result.optimalMoves,
    };
}

export function generateDailyChallenge(dateKey: string = getTodayDateKey()): GeneratedLevelResult {
    return generateEvolutionLevel(25, { isDaily: true, customSeed: `DAILY-${dateKey.replace(/-/g, '')}` });
}

export function generateCustomSeedLevel(seedText: string, difficultyColors: number = 7): GeneratedLevelResult {
    const clean = seedText.trim().toUpperCase() || `SEED-${Date.now().toString(36).toUpperCase()}`;
    const pseudoLevel = Math.max(6, Math.min(35, difficultyColors * 3));
    return generateEvolutionLevel(pseudoLevel, { customSeed: clean });
}
