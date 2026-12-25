import { type BoardState, TUBE_CAPACITY } from './state';
import {
    COLORBLIND_SYMBOLS,
    isTubeComplete,
    type BallPackConfig,
    type EvolutionMechanicsState,
    type ThemeConfig,
    type TubeStyleConfig,
} from './evolutionEngine';

export interface BallPaletteEntry {
    light: string;
    main: string;
    dark: string;
    glow: string;
}

export const BALL_PALETTE: Record<number, BallPaletteEntry> = {
    1: { light: '#FFB578', main: '#FF6B00', dark: '#A83800', glow: '#FF8524' },
    2: { light: '#FF8AD4', main: '#FF1E96', dark: '#9E0054', glow: '#FF45B0' },
    3: { light: '#FFF58C', main: '#FFD000', dark: '#AD7A00', glow: '#FFE142' },
    4: { light: '#78BEFF', main: '#0066FF', dark: '#002B80', glow: '#3890FF' },
    5: { light: '#DF96FF', main: '#9B1FE8', dark: '#4A0082', glow: '#BF5CFF' },
    6: { light: '#85FF95', main: '#00C82B', dark: '#006411', glow: '#29EB52' },
    7: { light: '#99FFFF', main: '#00D2E6', dark: '#006B7A', glow: '#3DF0FF' },
    8: { light: '#FF8C8C', main: '#FF1726', dark: '#990009', glow: '#FF4754' },
    9: { light: '#D1B399', main: '#946141', dark: '#4D2D19', glow: '#B37E5D' },
    10: { light: '#BCFF66', main: '#64DD17', dark: '#2E7D32', glow: '#7EFF1A' },
};

export interface TubeRect {
    x: number;
    y: number;
    width: number;
    height: number;
    ballRadius: number;
}

export interface FlyingBallAnim {
    colorId: number;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    ctrlX: number;
    ctrlY: number;
    startTime: number;
    durationMs: number;
    toTubeIdx: number;
    toSlotIdx: number;
}

export interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    color: string;
    alpha: number;
    decay: number;
    shape: 'circle' | 'shard' | 'star';
    rotation: number;
    vRot: number;
}

export interface FloatingText {
    x: number;
    y: number;
    text: string;
    color: string;
    alpha: number;
    vy: number;
    scale: number;
}

export interface SquashEffect {
    tubeIdx: number;
    slotIdx: number;
    startTime: number;
    durationMs: number;
}

export interface RenderContextState {
    board: BoardState;
    mech: EvolutionMechanicsState;
    theme: ThemeConfig;
    ballPack: BallPackConfig;
    tubeStyle: TubeStyleConfig;
    colorblindMode: boolean;
    selectedTubeIdx: number | null;
    hintMove: { from: number; to: number } | null;
    comboMultiplier: number;
    flyingBalls: FlyingBallAnim[];
    hiddenSlots: Set<string>;
}

export class EvolutionCanvasFX {
    public particles: Particle[] = [];
    public floatingTexts: FloatingText[] = [];
    public squashes: SquashEffect[] = [];
    private shakePower = 0;

    public triggerShake(power: number): void {
        this.shakePower = Math.max(this.shakePower, power);
    }

    public addSquash(tubeIdx: number, slotIdx: number): void {
        this.squashes.push({
            tubeIdx,
            slotIdx,
            startTime: performance.now(),
            durationMs: 170,
        });
    }

    public spawnFloatingText(x: number, y: number, text: string, color: string = '#FFE066', scale: number = 1): void {
        this.floatingTexts.push({
            x,
            y,
            text,
            color,
            alpha: 1,
            vy: -1.15,
            scale,
        });
    }

    public spawnBurst(x: number, y: number, color: string, count: number = 14, shape: Particle['shape'] = 'circle'): void {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
            const speed = 1.6 + Math.random() * 4.4;
            this.particles.push({
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 1.2,
                size: 3 + Math.random() * 4.5,
                color,
                alpha: 1,
                decay: 0.02 + Math.random() * 0.018,
                shape,
                rotation: Math.random() * Math.PI * 2,
                vRot: (Math.random() - 0.5) * 0.25,
            });
        }
    }

    public spawnTubeCelebration(rect: TubeRect, colorId: number): void {
        const pal = BALL_PALETTE[colorId] || BALL_PALETTE[1];
        const cx = rect.x + rect.width / 2;
        const cy = rect.y + rect.height * 0.25;
        this.spawnBurst(cx, cy, pal.glow, 18, 'star');
        this.spawnBurst(cx, cy, '#FFFFFF', 10, 'circle');
        this.triggerShake(4.5);
    }

    public spawnIceShatter(rect: TubeRect): void {
        const cx = rect.x + rect.width / 2;
        const cy = rect.y + rect.height * 0.55;
        this.spawnBurst(cx, cy, '#B8F3FF', 20, 'shard');
        this.spawnFloatingText(cx, rect.y - 8, '❄️ ICE SHATTERED!', '#9BF6FF', 0.95);
        this.triggerShake(5.5);
    }

    public hasActiveFX(): boolean {
        return this.particles.length > 0 || this.floatingTexts.length > 0 || this.squashes.length > 0 || this.shakePower > 0.25;
    }

    public getShakeOffset(): { ox: number; oy: number } {
        if (this.shakePower <= 0.25) {
            this.shakePower = 0;
            return { ox: 0, oy: 0 };
        }
        const ox = (Math.random() - 0.5) * 2 * this.shakePower;
        const oy = (Math.random() - 0.5) * 2 * this.shakePower;
        this.shakePower *= 0.84;
        return { ox, oy };
    }

    public getSquashScale(tubeIdx: number, slotIdx: number, now: number): { sx: number; sy: number } {
        for (const s of this.squashes) {
            if (s.tubeIdx === tubeIdx && s.slotIdx === slotIdx) {
                const p = Math.min(1, (now - s.startTime) / s.durationMs);
                const wave = Math.sin(p * Math.PI) * (1 - p * 0.35);
                return { sx: 1 + wave * 0.2, sy: 1 - wave * 0.17 };
            }
        }
        return { sx: 1, sy: 1 };
    }

    public stepAndDraw(ctx: CanvasRenderingContext2D, now: number): void {
        this.squashes = this.squashes.filter(s => now - s.startTime < s.durationMs);

        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.14;
            p.alpha -= p.decay;
            p.rotation += p.vRot;

            if (p.alpha <= 0) {
                this.particles.splice(i, 1);
                continue;
            }

            ctx.save();
            ctx.globalAlpha = Math.max(0, p.alpha);
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            ctx.fillStyle = p.color;

            if (p.shape === 'shard') {
                ctx.beginPath();
                ctx.moveTo(0, -p.size);
                ctx.lineTo(p.size * 0.7, 0);
                ctx.lineTo(0, p.size);
                ctx.lineTo(-p.size * 0.5, 0);
                ctx.closePath();
                ctx.fill();
            } else if (p.shape === 'star') {
                ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
            } else {
                ctx.beginPath();
                ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i];
            ft.y += ft.vy;
            ft.alpha -= 0.018;
            if (ft.alpha <= 0) {
                this.floatingTexts.splice(i, 1);
                continue;
            }

            ctx.save();
            ctx.globalAlpha = Math.max(0, ft.alpha);
            ctx.font = `900 ${Math.round(16 * ft.scale)}px system-ui, -apple-system, sans-serif`;
            ctx.textAlign = 'center';
            ctx.lineWidth = 4;
            ctx.strokeStyle = 'rgba(10, 6, 28, 0.85)';
            ctx.strokeText(ft.text, ft.x, ft.y);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, ft.x, ft.y);
            ctx.restore();
        }
    }
}

export function computeTubeRects(totalTubes: number, width: number, height: number): TubeRect[] {
    const rects: TubeRect[] = [];
    const rows = totalTubes <= 5 ? 1 : 2;
    const row1Count = rows === 1 ? totalTubes : Math.ceil(totalTubes / 2);
    const row2Count = rows === 1 ? 0 : totalTubes - row1Count;
    const maxCols = Math.max(row1Count, row2Count, 3);

    const sidePad = Math.max(14, width * 0.04);
    const usableW = Math.max(200, width - sidePad * 2);
    const gapX = Math.max(10, Math.min(20, usableW * 0.032));
    const maxTubeWByWidth = (usableW - gapX * (maxCols - 1)) / maxCols;

    const usableH = Math.max(240, height - 36);
    const rowGapY = rows === 2 ? Math.max(28, Math.min(48, usableH * 0.09)) : 0;
    const maxTubeHByHeight = rows === 1 ? usableH * 0.62 : (usableH - rowGapY - 34) / 2;

    const tubeW = Math.max(38, Math.min(64, maxTubeWByWidth, maxTubeHByHeight / 3.45));
    const tubeH = Math.min(maxTubeHByHeight, tubeW * 3.55);
    const ballRadius = Math.min((tubeW - 10) / 2, (tubeH - 18) / (TUBE_CAPACITY * 2 + 0.35));

    const totalGridH = rows === 1 ? tubeH : tubeH * 2 + rowGapY;
    const startY = Math.max(28, (height - totalGridH) / 2 + 8);

    const placeRow = (count: number, y: number) => {
        const rowW = count * tubeW + (count - 1) * gapX;
        const startX = (width - rowW) / 2;
        for (let i = 0; i < count; i++) {
            rects.push({
                x: startX + i * (tubeW + gapX),
                y,
                width: tubeW,
                height: tubeH,
                ballRadius,
            });
        }
    };

    placeRow(row1Count, startY);
    if (row2Count > 0) {
        placeRow(row2Count, startY + tubeH + rowGapY);
    }

    return rects;
}

export function getSlotCenter(rect: TubeRect, slotIdx: number, lifted: boolean = false): { x: number; y: number } {
    const cx = rect.x + rect.width / 2;
    if (lifted) {
        return { x: cx, y: rect.y - rect.ballRadius - 10 };
    }
    const bottomPad = rect.ballRadius + 7;
    const stepY = rect.ballRadius * 2.02;
    return {
        x: cx,
        y: rect.y + rect.height - bottomPad - slotIdx * stepY,
    };
}

function drawStylizedBall(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    colorId: number,
    pack: BallPackConfig,
    opts: {
        isMystery: boolean;
        isIce: boolean;
        isBomb: boolean;
        bombMovesLeft: number;
        colorblindMode: boolean;
        sx?: number;
        sy?: number;
        now: number;
    }
): void {
    const sx = opts.sx ?? 1;
    const sy = opts.sy ?? 1;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);

    if (opts.isMystery) {
        const grad = ctx.createRadialGradient(-radius * 0.3, -radius * 0.3, radius * 0.1, 0, 0, radius);
        grad.addColorStop(0, '#5A4A8A');
        grad.addColorStop(0.65, '#271E47');
        grad.addColorStop(1, '#110C24');
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = 'rgba(180, 150, 255, 0.7)';
        ctx.stroke();

        ctx.fillStyle = '#E6D6FF';
        ctx.font = `900 ${Math.round(radius * 1.15)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, 1);
        ctx.restore();
        return;
    }

    const pal = BALL_PALETTE[colorId] || BALL_PALETTE[1];

    // Base 3D sphere gradient
    const grad = ctx.createRadialGradient(-radius * 0.32, -radius * 0.34, radius * 0.08, 0, 0, radius);
    grad.addColorStop(0, pal.light);
    grad.addColorStop(0.55, pal.main);
    grad.addColorStop(1, pal.dark);

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Pack-specific AAA polish
    if (pack.style === 'planet') {
        ctx.save();
        ctx.rotate(-0.35);
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = Math.max(1.5, radius * 0.11);
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.04, radius * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    } else if (pack.style === 'gem') {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 3) * i - Math.PI / 6;
            const px = Math.cos(a) * radius * 0.62;
            const py = Math.sin(a) * radius * 0.62;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
    } else if (pack.style === 'billiard') {
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.44, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.fill();
        ctx.fillStyle = '#181826';
        ctx.font = `900 ${Math.round(radius * 0.65)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(colorId), 0, 0.5);
    } else if (pack.style === 'neon') {
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.68, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = Math.max(1.5, radius * 0.12);
        ctx.stroke();
    }

    // Specular glossy highlight
    ctx.beginPath();
    ctx.ellipse(-radius * 0.3, -radius * 0.34, radius * 0.32, radius * 0.18, -0.55, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.fill();

    // Colorblind high-contrast symbol
    if (opts.colorblindMode) {
        const sym = COLORBLIND_SYMBOLS[colorId] || '●';
        ctx.font = `900 ${Math.round(radius * 0.9)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.72)';
        ctx.strokeText(sym, 0, 1);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(sym, 0, 1);
    }

    // Bomb countdown overlay
    if (opts.isBomb) {
        const pulse = 0.55 + 0.45 * Math.sin(opts.now * 0.012);
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.92, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 56, 76, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.48, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(20, 6, 14, 0.86)';
        ctx.fill();
        ctx.fillStyle = opts.bombMovesLeft <= 5 ? '#FF4D5E' : '#FFE066';
        ctx.font = `900 ${Math.round(radius * 0.68)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(opts.bombMovesLeft), 0, 1);
    }

    // Ice-locked frost overlay
    if (opts.isIce) {
        const iceGrad = ctx.createLinearGradient(-radius, -radius, radius, radius);
        iceGrad.addColorStop(0, 'rgba(210, 250, 255, 0.72)');
        iceGrad.addColorStop(0.5, 'rgba(130, 225, 255, 0.45)');
        iceGrad.addColorStop(1, 'rgba(230, 252, 255, 0.78)');
        ctx.beginPath();
        ctx.arc(0, 0, radius + 1, 0, Math.PI * 2);
        ctx.fillStyle = iceGrad;
        ctx.fill();
        ctx.strokeStyle = '#E0FBFF';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Frost crack lines
        ctx.beginPath();
        ctx.moveTo(-radius * 0.55, -radius * 0.35);
        ctx.lineTo(0, -radius * 0.05);
        ctx.lineTo(radius * 0.45, -radius * 0.4);
        ctx.moveTo(0, -radius * 0.05);
        ctx.lineTo(-radius * 0.25, radius * 0.52);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
    }

    ctx.restore();
}

function traceTubePath(ctx: CanvasRenderingContext2D, rect: TubeRect): void {
    const r = rect.width / 2;
    const lipY = rect.y + 5;
    ctx.beginPath();
    ctx.moveTo(rect.x, lipY);
    ctx.lineTo(rect.x, rect.y + rect.height - r);
    ctx.arc(rect.x + r, rect.y + rect.height - r, r, Math.PI, 0, true);
    ctx.lineTo(rect.x + rect.width, lipY);
}

export function renderEvolutionScene(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    rects: TubeRect[],
    state: RenderContextState,
    fx: EvolutionCanvasFX,
    now: number
): void {
    ctx.save();

    // 1. Rich Studio Theme Background + Fever Pulse
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, state.theme.bgTop);
    bgGrad.addColorStop(0.55, state.theme.bgMid);
    bgGrad.addColorStop(1, state.theme.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    if (state.comboMultiplier >= 2) {
        const glowAlpha = 0.08 + 0.05 * Math.sin(now * 0.01);
        const rad = ctx.createRadialGradient(width / 2, height / 2, 20, width / 2, height / 2, Math.max(width, height) * 0.65);
        rad.addColorStop(0, state.theme.accent + Math.round(glowAlpha * 255).toString(16).padStart(2, '0'));
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, width, height);
    }

    const { ox, oy } = fx.getShakeOffset();
    ctx.translate(ox, oy);

    // 2. Draw Tubes + Balls
    for (let t = 0; t < state.board.length; t++) {
        const rect = rects[t];
        if (!rect) continue;

        const tube = state.board[t];
        const isSelected = state.selectedTubeIdx === t;
        const isSolved = isTubeComplete(tube);
        const portalColor = state.mech.portalTubeColors[t];
        const isHintFrom = state.hintMove?.from === t;
        const isHintTo = state.hintMove?.to === t;

        // Tube Glass Fill
        ctx.save();
        traceTubePath(ctx, rect);
        ctx.fillStyle = state.theme.tubeGlass;
        ctx.fill();

        // Solved tube aura or Portal glow or Selection glow
        let strokeColor = state.theme.tubeRim;
        let lineWidth = 2.2;
        if (state.tubeStyle.style === 'gold') strokeColor = '#FFD166';
        else if (state.tubeStyle.style === 'cyber') strokeColor = state.theme.accent;
        else if (state.tubeStyle.style === 'prism') strokeColor = '#E0FBFC';

        if (portalColor !== undefined) {
            const pPal = BALL_PALETTE[portalColor] || BALL_PALETTE[1];
            strokeColor = pPal.glow;
            lineWidth = 3.1;
            ctx.shadowColor = pPal.glow;
            ctx.shadowBlur = 14;
        }
        if (isSolved && tube.length > 0) {
            const sPal = BALL_PALETTE[tube[0]] || BALL_PALETTE[1];
            strokeColor = sPal.glow;
            lineWidth = 3.2;
            ctx.shadowColor = sPal.glow;
            ctx.shadowBlur = 16;
        }
        if (isSelected) {
            strokeColor = '#3DF0FF';
            lineWidth = 3.4;
            ctx.shadowColor = '#3DF0FF';
            ctx.shadowBlur = 18;
        }
        if (isHintFrom || isHintTo) {
            const pulse = 0.65 + 0.35 * Math.sin(now * 0.015);
            strokeColor = isHintFrom ? `rgba(255, 224, 102, ${pulse})` : `rgba(82, 255, 168, ${pulse})`;
            lineWidth = 4;
            ctx.shadowColor = isHintFrom ? '#FFE066' : '#52FFA8';
            ctx.shadowBlur = 20;
        }

        traceTubePath(ctx, rect);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = lineWidth;
        ctx.stroke();

        // Top glass rim ellipse
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.ellipse(rect.x + rect.width / 2, rect.y + 5, rect.width / 2 + 1.5, 4.5, 0, 0, Math.PI * 2);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Portal color filter dot indicator at bottom
        if (portalColor !== undefined) {
            const pPal = BALL_PALETTE[portalColor] || BALL_PALETTE[1];
            ctx.beginPath();
            ctx.arc(rect.x + rect.width / 2, rect.y + rect.height + 12, 5.5, 0, Math.PI * 2);
            ctx.fillStyle = pPal.main;
            ctx.fill();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.4;
            ctx.stroke();
        }
        ctx.restore();

        // Draw balls inside this tube
        for (let b = 0; b < tube.length; b++) {
            if (state.hiddenSlots.has(`${t}:${b}`)) continue;
            const isTop = b === tube.length - 1;
            const lifted = isSelected && isTop;
            const pos = getSlotCenter(rect, b, lifted);
            const { sx, sy } = fx.getSquashScale(t, b, now);

            const colorId = tube[b];
            const isMystery = Boolean(state.mech.mysteryHidden[t]?.[b]);
            const isIce = Boolean(state.mech.iceLocked[t]?.[b]);
            const isBomb = !state.mech.bombDefused && state.mech.bombColor === colorId && !isMystery;

            drawStylizedBall(ctx, pos.x, pos.y, rect.ballRadius, colorId, state.ballPack, {
                isMystery,
                isIce,
                isBomb,
                bombMovesLeft: state.mech.bombMovesLeft,
                colorblindMode: state.colorblindMode,
                sx,
                sy,
                now,
            });
        }

        // Specular vertical glass streak on top of balls
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rect.x + 6, rect.y + 16);
        ctx.lineTo(rect.x + 6, rect.y + rect.height - rect.width * 0.55);
        ctx.stroke();
        ctx.restore();

        // Hint badge above tube
        if (isHintFrom || isHintTo) {
            ctx.save();
            ctx.font = '900 11px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = isHintFrom ? '#FFE066' : '#52FFA8';
            ctx.fillText(isHintFrom ? 'PICK' : 'DROP', rect.x + rect.width / 2, rect.y - 10);
            ctx.restore();
        }
    }

    // 3. Draw Flying Parabolic Arc Balls
    for (const fly of state.flyingBalls) {
        const rawT = Math.max(0, Math.min(1, (now - fly.startTime) / fly.durationMs));
        // Smooth ease-out-cubic
        const t = 1 - Math.pow(1 - rawT, 3);
        const inv = 1 - t;
        const x = inv * inv * fly.fromX + 2 * inv * t * fly.ctrlX + t * t * fly.toX;
        const y = inv * inv * fly.fromY + 2 * inv * t * fly.ctrlY + t * t * fly.toY;
        const targetRect = rects[fly.toTubeIdx];
        const radius = targetRect ? targetRect.ballRadius : 20;
        const isBomb = !state.mech.bombDefused && state.mech.bombColor === fly.colorId;

        drawStylizedBall(ctx, x, y, radius, fly.colorId, state.ballPack, {
            isMystery: false,
            isIce: false,
            isBomb,
            bombMovesLeft: state.mech.bombMovesLeft,
            colorblindMode: state.colorblindMode,
            sx: 1 + Math.sin(rawT * Math.PI) * 0.08,
            sy: 1 - Math.sin(rawT * Math.PI) * 0.06,
            now,
        });
    }

    // 4. Particles & Floating Popups
    fx.stepAndDraw(ctx, now);
    ctx.restore();
}
