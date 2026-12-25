import { type BoardState, TUBE_CAPACITY } from './state';
import { solveBoard } from './solver';

export type TwistKind = 'classic' | 'mystery' | 'ice' | 'portal' | 'bomb';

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

export function hashSeedString(input: string): number {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1337;
}

export function createSeededRng(seed: number): () => number {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6D2B79F5) >>> 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function getTodayDateKey(date: Date = new Date()): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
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
        // Sawtooth progression: Relief -> Medium -> Tricky -> Hard -> Relief
        const cycle = (safeLevel - 1) % 5;
        const base = Math.min(8, 5 + Math.floor(safeLevel / 12));
        const offsets = [-1, 0, 1, 2, 0];
        const labels: LevelBlueprint['difficultyLabel'][] = ['Flow', 'Medium', 'Tricky', 'Expert', 'Medium'];
        numColors = Math.max(5, Math.min(10, base + offsets[cycle]));
        difficultyLabel = labels[cycle];
    }

    let twist: TwistKind = 'classic';
    if (isDaily) {
        const dateHash = hashSeedString(options?.customSeed || getTodayDateKey());
        const dailyTwists: TwistKind[] = ['mystery', 'ice', 'portal', 'bomb'];
        twist = dailyTwists[dateHash % dailyTwists.length];
    } else if (safeLevel <= 5) {
        twist = 'classic';
    } else if (safeLevel < 12) {
        twist = safeLevel % 2 === 0 ? 'mystery' : 'classic';
    } else if (safeLevel < 20) {
        const mod = safeLevel % 3;
        twist = mod === 0 ? 'ice' : mod === 1 ? 'mystery' : 'classic';
    } else if (safeLevel < 30) {
        const mod = safeLevel % 4;
        twist = mod === 0 ? 'portal' : mod === 1 ? 'ice' : mod === 2 ? 'mystery' : 'classic';
    } else {
        const mod = safeLevel % 5;
        twist = mod === 0 ? 'bomb' : mod === 1 ? 'portal' : mod === 2 ? 'ice' : mod === 3 ? 'mystery' : 'classic';
    }

    const seedCode = options?.customSeed
        ? options.customSeed.trim().toUpperCase()
        : isDaily
            ? `DAILY-${getTodayDateKey().replace(/-/g, '')}`
            : `BSE-L${safeLevel}`;

    const seed = hashSeedString(`BALLSORT_EVOLUTION_V2_${seedCode}`);
    const numEmpty = 2;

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

function scoreBoardEntropy(board: BoardState, numColors: number): number {
    let score = 0;
    for (let t = 0; t < numColors; t++) {
        const tube = board[t];
        if (tube.length !== TUBE_CAPACITY) return -1000;
        const unique = new Set(tube).size;
        if (unique === 1) return -1000; // Already solved tube not allowed
        score += unique * 4;
        for (let i = 1; i < tube.length; i++) {
            if (tube[i] !== tube[i - 1]) score += 3;
        }
    }
    return score;
}

/**
 * Mathematically 100% Solvable Reverse-Shuffle Generator.
 * Starts from solved tubes + 2 pure-buffer empty tubes and applies strictly reversible
 * backward moves, then drains buffers cleanly so final layout has `numColors` full tubes + 2 empty tubes.
 */
function generateReverseShuffledBoard(numColors: number, numTubes: number, rng: () => number, scrambleSteps: number): { board: BoardState; reverseMoves: number } {
    const board: BoardState = [];
    for (let c = 1; c <= numColors; c++) {
        board.push(Array(TUBE_CAPACITY).fill(c));
    }
    for (let e = numColors; e < numTubes; e++) {
        board.push([]);
    }

    let lastSrc = -1;
    let lastDst = -1;
    let effectiveMoves = 0;

    for (let step = 0; step < scrambleSteps; step++) {
        const candidates: Array<{ src: number; dst: number; weight: number }> = [];

        for (let src = 0; src < numTubes; src++) {
            const sTube = board[src];
            const len = sTube.length;
            if (len === 0) continue;

            // Strict reversibility invariant: after popping top ball, tube must be empty or expose same color
            const topColor = sTube[len - 1];
            const canReversePop = len === 1 || sTube[len - 2] === topColor;
            if (!canReversePop) continue;

            for (let dst = 0; dst < numTubes; dst++) {
                if (dst === src) continue;
                const dTube = board[dst];
                if (dTube.length >= TUBE_CAPACITY) continue;

                // Buffer purity invariant: empty buffer tubes (index >= numColors) hold only 1 color at a time
                // guaranteeing they can ALWAYS drain cleanly at the end via strictly reversible moves.
                if (dst >= numColors && dTube.length > 0 && dTube[dTube.length - 1] !== topColor) {
                    continue;
                }

                // Avoid immediate undo oscillation
                if (src === lastDst && dst === lastSrc) continue;

                let weight = 1;
                if (dst < numColors && dTube.length > 0 && dTube[dTube.length - 1] !== topColor) {
                    weight += 6; // Strongly encourage mixing colors
                }
                if (dst < numColors && dTube.length === 0) {
                    weight += 4; // Re-seeding an emptied tube scrambles bottom layers deeply
                }
                if (src < numColors && len <= 2) {
                    weight += 3; // Emptying main tubes helps break bottom monotony
                }
                if (src >= numColors && dst < numColors) {
                    weight += 2;
                }

                candidates.push({ src, dst, weight });
            }
        }

        if (candidates.length === 0) break;

        let totalWeight = 0;
        for (const c of candidates) totalWeight += c.weight;
        let pick = rng() * totalWeight;
        let chosen = candidates[candidates.length - 1];
        for (const c of candidates) {
            pick -= c.weight;
            if (pick <= 0) {
                chosen = c;
                break;
            }
        }

        const ball = board[chosen.src].pop();
        if (ball !== undefined) {
            board[chosen.dst].push(ball);
            lastSrc = chosen.src;
            lastDst = chosen.dst;
            effectiveMoves++;
        }
    }

    // Drain buffer tubes (numColors..numTubes-1) into main tubes (0..numColors-1).
    // Guaranteed possible because buffer tubes are pure-color and total main free slots === buffer balls.
    for (let buf = numColors; buf < numTubes; buf++) {
        while (board[buf].length > 0) {
            const ball = board[buf][board[buf].length - 1];
            const openMains: number[] = [];
            const mixedMains: number[] = [];

            for (let m = 0; m < numColors; m++) {
                if (board[m].length < TUBE_CAPACITY) {
                    openMains.push(m);
                    if (board[m].length === 0 || board[m][board[m].length - 1] !== ball) {
                        mixedMains.push(m);
                    }
                }
            }

            const pool = mixedMains.length > 0 ? mixedMains : openMains;
            if (pool.length === 0) break;

            const dst = pool[Math.floor(rng() * pool.length)];
            board[buf].pop();
            board[dst].push(ball);
            effectiveMoves++;
        }
    }

    return { board, reverseMoves: Math.max(numColors * 3, Math.round(effectiveMoves * 0.65)) };
}

export function generateEvolutionLevel(
    level: number = 1,
    options?: { isDaily?: boolean; customSeed?: string }
): GeneratedLevelResult {
    const blueprint = getLevelBlueprint(level, options);
    const { numColors, numTubes, seed } = blueprint;
    const scrambleSteps = 28 + numColors * 14 + (blueprint.isBoss ? 25 : 0);

    let bestBoard: BoardState | null = null;
    let bestScore = -9999;
    let bestMoves = numColors * 4;

    for (let attempt = 0; attempt < 24; attempt++) {
        const rng = createSeededRng((seed + Math.imul(attempt, 2654435761)) >>> 0);
        const { board, reverseMoves } = generateReverseShuffledBoard(numColors, numTubes, rng, scrambleSteps);
        const score = scoreBoardEntropy(board, numColors);
        if (score > bestScore) {
            bestScore = score;
            bestBoard = board;
            bestMoves = reverseMoves;
        }
    }

    if (!bestBoard) {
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
    }

    if (numColors <= 4) {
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
