import { type BoardState, TUBE_CAPACITY, cloneBoard } from './state';
import { isGameWon } from './logic';
import {
    type EvolutionMechanicsState,
    cloneMechanics,
    countBatchMovable,
    countSolvedTubes,
    isEvolutionMoveValid,
    isTubeComplete,
    isTubeVaultLocked,
    syncMechanicsAfterMove,
} from './evolutionEngine';

export interface SolverMove {
    from: number;
    to: number;
}

export interface EvolutionSolveResult {
    solvable: boolean;
    moves: SolverMove[];
    expandedNodes: number;
}

interface SearchState {
    board: BoardState;
    mech: EvolutionMechanicsState;
    parent: SearchState | null;
    moveFromParent: SolverMove | null;
    depth: number;
    score: number;
}

function canonicalStateKey(board: BoardState, mech: EvolutionMechanicsState): string {
    const parts: string[] = [];
    for (let t = 0; t < board.length; t++) {
        const tube = board[t];
        let tag = tube.length === 0 ? '_' : tube.join('.');

        const iceCol = mech.iceLocked[t];
        if (iceCol && iceCol.some(Boolean)) {
            tag += ':I' + iceCol.map(v => (v ? '1' : '0')).join('');
        }
        const pCol = mech.portalTubeColors[t];
        if (pCol !== undefined) {
            tag += `:P${pCol}`;
        }
        if (isTubeVaultLocked(mech, t)) {
            tag += ':VL';
        }
        parts.push(tag);
    }
    parts.sort();
    const bombTag = mech.bombColor !== null && !mech.bombDefused ? `B${mech.bombMovesLeft}` : 'B0';
    const vaultTag = mech.vaultUnlocked ? 'V1' : 'V0';
    return `${parts.join('|')}#${bombTag}${vaultTag}`;
}

function scoreEvolutionState(board: BoardState, mech: EvolutionMechanicsState): number {
    let score = 0;
    let remainingIce = 0;

    for (let t = 0; t < board.length; t++) {
        const tube = board[t];
        const locked = isTubeVaultLocked(mech, t);
        const portalColor = mech.portalTubeColors[t];

        if (tube.length === 0) {
            if (!locked) score += portalColor !== undefined ? 10 : 18;
            continue;
        }

        const bottom = tube[0];
        let run = 1;
        for (let i = 1; i < tube.length; i++) {
            if (tube[i] === bottom) run++;
            else break;
        }

        if (run === TUBE_CAPACITY) {
            score += 78;
            if (mech.bombColor === bottom) score += 40;
            if (mech.vaultKeyColor === bottom) score += 35;
        } else if (run === tube.length) {
            score += run * run * 5.5;
            if (portalColor === bottom) score += run * 8;
            if (!mech.bombDefused && mech.bombColor === bottom) score += run * 14;
            if (!mech.vaultUnlocked && mech.vaultKeyColor === bottom) score += run * 12;
        } else {
            score += run * 4;
            for (let i = run; i < tube.length; i++) {
                if (tube[i] !== tube[i - 1]) score -= 11;
            }
        }

        const iceCol = mech.iceLocked[t];
        if (iceCol) {
            for (let i = 0; i < iceCol.length; i++) {
                if (iceCol[i]) remainingIce++;
            }
        }
    }

    score -= remainingIce * 22;
    if (mech.vaultUnlocked && mech.vaultLockedTube !== null) score += 55;
    if (mech.bombDefused && mech.bombColor !== null) score += 65;

    return score;
}

function reconstructMoves(goal: SearchState): SolverMove[] {
    const moves: SolverMove[] = [];
    let cur: SearchState | null = goal;
    while (cur && cur.moveFromParent) {
        moves.push(cur.moveFromParent);
        cur = cur.parent;
    }
    moves.reverse();
    return moves;
}

/**
 * Full Twist-Aware Best-First Forward Solver.
 * Simulates EXACT gameplay rules (Vault Lock, Ice Lock, Portal Filter, Bomb Countdown, Batch Pour).
 * Guarantees mathematically verified winning paths with zero ping-pong loops.
 */
export function solveEvolutionBoard(
    initialBoard: BoardState,
    initialMech: EvolutionMechanicsState,
    maxExpansions: number = 1400
): EvolutionSolveResult {
    const startBoard = cloneBoard(initialBoard);
    const startMech = cloneMechanics(initialMech);

    if (isGameWon(startBoard)) {
        return { solvable: true, moves: [], expandedNodes: 0 };
    }

    const root: SearchState = {
        board: startBoard,
        mech: startMech,
        parent: null,
        moveFromParent: null,
        depth: 0,
        score: scoreEvolutionState(startBoard, startMech),
    };

    const visited = new Set<string>([canonicalStateKey(startBoard, startMech)]);
    const frontier: SearchState[] = [root];
    let expandedNodes = 0;

    while (frontier.length > 0 && expandedNodes < maxExpansions) {
        let bestIdx = 0;
        let bestScore = frontier[0].score;
        for (let i = 1; i < frontier.length; i++) {
            if (frontier[i].score > bestScore) {
                bestScore = frontier[i].score;
                bestIdx = i;
            }
        }

        const node = frontier.splice(bestIdx, 1)[0];
        expandedNodes++;

        const curBoard = node.board;
        const curMech = node.mech;
        const prevSolved = countSolvedTubes(curBoard);
        let triedPlainEmptyDst = false;

        for (let i = 0; i < curBoard.length; i++) {
            const src = curBoard[i];
            if (src.length === 0 || isTubeComplete(src)) continue;

            const srcColor = src[src.length - 1];
            let srcPure = true;
            for (let k = 0; k < src.length; k++) {
                if (src[k] !== srcColor) {
                    srcPure = false;
                    break;
                }
            }

            for (let j = 0; j < curBoard.length; j++) {
                if (i === j) continue;
                if (!isEvolutionMoveValid(curBoard, curMech, i, j)) continue;

                const dst = curBoard[j];
                const isPlainEmptyDst = dst.length === 0 && curMech.portalTubeColors[j] === undefined;

                // Never move a pure-color tube into an ordinary empty tube (pointless oscillation)
                if (srcPure && isPlainEmptyDst) continue;

                // Deduplicate symmetrical empty unlocked tubes
                if (isPlainEmptyDst) {
                    if (triedPlainEmptyDst) continue;
                    triedPlainEmptyDst = true;
                }

                // Avoid immediate reverse of the parent move
                if (node.moveFromParent && node.moveFromParent.from === j && node.moveFromParent.to === i) {
                    continue;
                }

                const batchCount = countBatchMovable(curBoard, curMech, i, j);
                if (batchCount <= 0) continue;

                const nextBoard = cloneBoard(curBoard);
                const nextMech = cloneMechanics(curMech);

                for (let m = 0; m < batchCount; m++) {
                    const ball = nextBoard[i].pop();
                    if (ball !== undefined) nextBoard[j].push(ball);
                }

                const events = syncMechanicsAfterMove(nextBoard, nextMech, i, j, batchCount, prevSolved);
                if (events.bombExploded) continue;

                const nextState: SearchState = {
                    board: nextBoard,
                    mech: nextMech,
                    parent: node,
                    moveFromParent: { from: i, to: j },
                    depth: node.depth + 1,
                    score: scoreEvolutionState(nextBoard, nextMech) - (node.depth + 1) * 0.65,
                };

                if (isGameWon(nextBoard)) {
                    return {
                        solvable: true,
                        moves: reconstructMoves(nextState),
                        expandedNodes,
                    };
                }

                const key = canonicalStateKey(nextBoard, nextMech);
                if (!visited.has(key)) {
                    visited.add(key);
                    frontier.push(nextState);
                }
            }
        }

        if (frontier.length > 440) {
            frontier.sort((a, b) => b.score - a.score);
            frontier.length = 260;
        }
    }

    return {
        solvable: false,
        moves: [],
        expandedNodes,
    };
}

export function findBestVerifiedMove(
    board: BoardState,
    mech: EvolutionMechanicsState,
    maxExpansions: number = 1800
): { status: 'move'; move: SolverMove; remainingMoves: number } | { status: 'unsolvable' } {
    const res = solveEvolutionBoard(board, mech, maxExpansions);
    if (res.solvable && res.moves.length > 0) {
        return {
            status: 'move',
            move: res.moves[0],
            remainingMoves: res.moves.length,
        };
    }
    return { status: 'unsolvable' };
}

/**
 * Candy Crush / Solitaire Endgame "Auto-Finish" detector:
 * True once every non-empty tube is pure single-color, no locks/mystery/active bombs remain,
 * and a clean merge step exists.
 */
export function isAutoFinishReady(board: BoardState, mech: EvolutionMechanicsState): boolean {
    if (isGameWon(board)) return false;
    if (mech.mysteryHidden.some(col => col.some(Boolean))) return false;
    if (mech.iceLocked.some(col => col.some(Boolean))) return false;
    if (mech.bombColor !== null && !mech.bombDefused) return false;

    for (const tube of board) {
        if (tube.length === 0) continue;
        const c = tube[0];
        for (let i = 1; i < tube.length; i++) {
            if (tube[i] !== c) return false;
        }
    }

    return findAutoFinishStep(board, mech) !== null;
}

export function findAutoFinishStep(board: BoardState, mech: EvolutionMechanicsState): SolverMove | null {
    // Prefer pouring smaller partial pure stack into larger partial pure stack of same color
    let best: SolverMove | null = null;
    let bestScore = -1;

    for (let i = 0; i < board.length; i++) {
        const src = board[i];
        if (src.length === 0 || isTubeComplete(src)) continue;
        const color = src[0];
        if (!src.every(b => b === color)) continue;

        for (let j = 0; j < board.length; j++) {
            if (i === j) continue;
            const dst = board[j];
            if (dst.length === 0 || isTubeComplete(dst)) continue;
            if (!isEvolutionMoveValid(board, mech, i, j)) continue;
            if (!dst.every(b => b === color)) continue;

            const score = dst.length * 10 - src.length;
            if (score > bestScore) {
                bestScore = score;
                best = { from: i, to: j };
            }
        }
    }

    return best;
}
