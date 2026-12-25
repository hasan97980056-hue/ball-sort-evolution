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

interface BokehOrb {
    nx: number;
    ny: number;
    radius: number;
    speedY: number;
    phase: number;
    alpha: number;
}

const AMBIENT_BOKEH: BokehOrb[] = Array.from({ length: 16 }, (_, i) => ({
    nx: ((i * 37) % 97) / 100,
    ny: ((i * 53) % 97) / 100,
    radius: 14 + (i % 5) * 10,
    speedY: 0.004 + (i % 4) * 0.0018,
    phase: i * 1.1,
    alpha: 0.035 + (i % 3) * 0.018,
}));

function fillRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
    ctx.fill();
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
        // Keep floating text strictly away from screen edges
        const safeX = Math.max(76, Math.min(window.innerWidth - 76, x));
        const safeY = Math.max(32, y);
        this.floatingTexts.push({
            x: safeX,
            y: safeY,
            text,
            color,
            alpha: 1,
            vy: -1.1,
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
        const cy = rect.y + 4;
        this.spawnBurst(cx, cy, pal.glow, 22, 'star');
        this.spawnBurst(cx, cy, '#FFFFFF', 12, 'circle');
        this.triggerShake(4.2);
    }

    public spawnIceShatter(rect: TubeRect): void {
        const cx = rect.x + rect.width / 2;
        const cy = rect.y + rect.height * 0.55;
        this.spawnBurst(cx, cy, '#B8F3FF', 22, 'shard');
        this.spawnFloatingText(cx, rect.y - 16, '❄️ ICE SHATTERED!', '#9BF6FF', 0.95);
        this.triggerShake(5.5);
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
            ctx.strokeStyle = 'rgba(10, 6, 28, 0.88)';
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

    const sidePad = maxCols >= 6 ? 10 : Math.max(14, width * 0.04);
    const usableW = Math.max(200, width - sidePad * 2);
    const gapX = maxCols >= 6
        ? Math.max(8, Math.min(12, usableW * 0.024))
        : Math.max(12, Math.min(20, usableW * 0.036));
    const maxTubeWByWidth = (usableW - gapX * (maxCols - 1)) / maxCols;

    const topClearance = 44; // Space for lifted hovering ball + seal cork
    const usableH = Math.max(240, height - topClearance - 18);
    const rowGapY = rows === 2 ? Math.max(38, Math.min(54, usableH * 0.11)) : 0;
    const maxTubeHByHeight = rows === 1 ? usableH * 0.64 : (usableH - rowGapY) / 2;

    const tubeW = Math.max(38, Math.min(62, maxTubeWByWidth, maxTubeHByHeight / 3.4));
    const tubeH = Math.min(maxTubeHByHeight, tubeW * 3.5);
    const ballRadius = Math.min((tubeW - 9) / 2, (tubeH - 16) / (TUBE_CAPACITY * 2 + 0.35));

    const totalGridH = rows === 1 ? tubeH : tubeH * 2 + rowGapY;
    const startY = Math.max(topClearance, (height - totalGridH) / 2 + 12);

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
        return { x: cx, y: rect.y - rect.ballRadius - 12 };
    }
    const bottomPad = rect.ballRadius + 7;
    const stepY = rect.ballRadius * 2.02;
    return {
        x: cx,
        y: rect.y + rect.height - bottomPad - slotIdx * stepY,
    };
}

export function drawStylizedBall(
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
        liftedHalo?: boolean;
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
        grad.addColorStop(0, '#625096');
        grad.addColorStop(0.65, '#271E47');
        grad.addColorStop(1, '#110C24');
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = 'rgba(192, 165, 255, 0.75)';
        ctx.stroke();

        ctx.fillStyle = '#EAE0FF';
        ctx.font = `900 ${Math.round(radius * 1.15)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, 1);
        ctx.restore();
        return;
    }

    const pal = BALL_PALETTE[colorId] || BALL_PALETTE[1];

    if (opts.liftedHalo) {
        const pulse = 0.38 + 0.22 * Math.sin(opts.now * 0.01);
        ctx.beginPath();
        ctx.arc(0, 0, radius + 5, 0, Math.PI * 2);
        ctx.strokeStyle = pal.glow;
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.globalAlpha = 1;
    }

    // Contact shadow for 3D depth
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.78, radius * 0.65, radius * 0.22, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fill();

    // Base 3D sphere gradient
    const grad = ctx.createRadialGradient(-radius * 0.32, -radius * 0.34, radius * 0.08, 0, 0, radius);
    grad.addColorStop(0, pal.light);
    grad.addColorStop(0.55, pal.main);
    grad.addColorStop(1, pal.dark);

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    if (pack.style === 'planet') {
        ctx.save();
        ctx.rotate(-0.35);
        ctx.strokeStyle = 'rgba(255,255,255,0.72)';
        ctx.lineWidth = Math.max(1.5, radius * 0.12);
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.05, radius * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    } else if (pack.style === 'gem') {
        ctx.strokeStyle = 'rgba(255,255,255,0.62)';
        ctx.lineWidth = 1.3;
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
        ctx.arc(0, 0, radius * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.94)';
        ctx.fill();
        ctx.fillStyle = '#181826';
        ctx.font = `900 ${Math.round(radius * 0.66)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(colorId), 0, 0.5);
    } else if (pack.style === 'neon') {
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.68, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.82)';
        ctx.lineWidth = Math.max(1.6, radius * 0.13);
        ctx.stroke();
    }

    // Specular glossy highlight
    ctx.beginPath();
    ctx.ellipse(-radius * 0.3, -radius * 0.34, radius * 0.32, radius * 0.18, -0.55, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.54)';
    ctx.fill();

    if (opts.colorblindMode) {
        const sym = COLORBLIND_SYMBOLS[colorId] || '●';
        ctx.font = `900 ${Math.round(radius * 0.9)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.75)';
        ctx.strokeText(sym, 0, 1);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(sym, 0, 1);
    }

    if (opts.isBomb) {
        const pulse = 0.55 + 0.45 * Math.sin(opts.now * 0.012);
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.92, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 56, 76, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.48, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(20, 6, 14, 0.88)';
        ctx.fill();
        ctx.fillStyle = opts.bombMovesLeft <= 5 ? '#FF4D5E' : '#FFE066';
        ctx.font = `900 ${Math.round(radius * 0.68)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(opts.bombMovesLeft), 0, 1);
    }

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

        ctx.beginPath();
        ctx.moveTo(-radius * 0.55, -radius * 0.35);
        ctx.lineTo(0, -radius * 0.05);
        ctx.lineTo(radius * 0.45, -radius * 0.4);
        ctx.moveTo(0, -radius * 0.05);
        ctx.lineTo(-radius * 0.25, radius * 0.52);
        ctx.strokeStyle = 'rgba(255,255,255,0.88)';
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

function drawSolvedTubeSeal(ctx: CanvasRenderingContext2D, rect: TubeRect, colorId: number): void {
    const pal = BALL_PALETTE[colorId] || BALL_PALETTE[1];
    const capW = rect.width * 0.74;
    const capH = 12;
    const capX = rect.x + (rect.width - capW) / 2;
    const capY = rect.y - 6;

    ctx.save();
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 12;
    const grad = ctx.createLinearGradient(capX, capY, capX + capW, capY + capH);
    grad.addColorStop(0, pal.light);
    grad.addColorStop(0.5, pal.main);
    grad.addColorStop(1, pal.dark);
    ctx.fillStyle = grad;
    fillRoundedRect(ctx, capX, capY, capW, capH, 5);

    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Crisp white checkmark on the seal
    const cx = rect.x + rect.width / 2;
    const cy = capY + capH / 2;
    ctx.beginPath();
    ctx.moveTo(cx - 4.5, cy);
    ctx.lineTo(cx - 1.2, cy + 3);
    ctx.lineTo(cx + 4.8, cy - 3);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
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

    // 1. Studio Theme Gradient Background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, state.theme.bgTop);
    bgGrad.addColorStop(0.55, state.theme.bgMid);
    bgGrad.addColorStop(1, state.theme.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle AAA Ambient Drifting Bokeh
    const tSec = now * 0.001;
    for (const orb of AMBIENT_BOKEH) {
        const bx = ((orb.nx + Math.sin(tSec * 0.25 + orb.phase) * 0.025) % 1) * width;
        const by = (((orb.ny - tSec * orb.speedY) % 1) + 1) % 1 * height;
        ctx.save();
        ctx.globalAlpha = orb.alpha;
        ctx.fillStyle = state.theme.accent;
        ctx.beginPath();
        ctx.arc(bx, by, orb.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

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

        ctx.save();
        traceTubePath(ctx, rect);
        ctx.fillStyle = state.theme.tubeGlass;
        ctx.fill();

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

        for (let b = 0; b < tube.length; b++) {
            if (state.hiddenSlots.has(`${t}:${b}`)) continue;
            const isTop = b === tube.length - 1;
            const lifted = isSelected && isTop;
            const pos = getSlotCenter(rect, b, lifted);
            const hoverY = lifted ? Math.sin(now * 0.008) * 3.5 : 0;
            const { sx, sy } = fx.getSquashScale(t, b, now);

            const colorId = tube[b];
            const isMystery = Boolean(state.mech.mysteryHidden[t]?.[b]);
            const isIce = Boolean(state.mech.iceLocked[t]?.[b]);
            const isBomb = !state.mech.bombDefused && state.mech.bombColor === colorId && !isMystery;

            drawStylizedBall(ctx, pos.x, pos.y + hoverY, rect.ballRadius, colorId, state.ballPack, {
                isMystery,
                isIce,
                isBomb,
                bombMovesLeft: state.mech.bombMovesLeft,
                colorblindMode: state.colorblindMode,
                sx,
                sy,
                liftedHalo: lifted,
                now,
            });
        }

        // Specular glass streak
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rect.x + 6, rect.y + 16);
        ctx.lineTo(rect.x + 6, rect.y + rect.height - rect.width * 0.55);
        ctx.stroke();
        ctx.restore();

        // 3D Glowing Cork Seal when tube is solved
        if (isSolved && tube.length > 0 && !state.hiddenSlots.has(`${t}:${TUBE_CAPACITY - 1}`)) {
            drawSolvedTubeSeal(ctx, rect, tube[0]);
        }

        if (isHintFrom || isHintTo) {
            ctx.save();
            ctx.font = '900 11px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = isHintFrom ? '#FFE066' : '#52FFA8';
            ctx.fillText(isHintFrom ? 'PICK' : 'DROP', rect.x + rect.width / 2, rect.y - 12);
            ctx.restore();
        }
    }

    // 3. Flying Parabolic Arc Balls
    for (const fly of state.flyingBalls) {
        const rawT = Math.max(0, Math.min(1, (now - fly.startTime) / fly.durationMs));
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

    fx.stepAndDraw(ctx, now);
    ctx.restore();
}

export function renderLabPreviewCanvas(
    canvas: HTMLCanvasElement,
    kind: 'ball' | 'tube',
    config: BallPackConfig | TubeStyleConfig,
    theme: ThemeConfig
): void {
    const w = 132;
    const h = 58;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (kind === 'ball') {
        const pack = config as BallPackConfig;
        const sampleColors = [1, 2, 4, 3];
        sampleColors.forEach((cid, idx) => {
            drawStylizedBall(ctx, 20 + idx * 30, 30, 12.5, cid, pack, {
                isMystery: false,
                isIce: false,
                isBomb: false,
                bombMovesLeft: 0,
                colorblindMode: false,
                now: 0,
            });
        });
    } else {
        const styleCfg = config as TubeStyleConfig;
        const previewRect: TubeRect = { x: 52, y: 6, width: 28, height: 48, ballRadius: 9 };
        let stroke = theme.tubeRim;
        if (styleCfg.style === 'gold') stroke = '#FFD166';
        else if (styleCfg.style === 'cyber') stroke = '#3DF0FF';
        else if (styleCfg.style === 'prism') stroke = '#E0FBFC';

        ctx.save();
        traceTubePath(ctx, previewRect);
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fill();
        ctx.shadowColor = stroke;
        ctx.shadowBlur = 10;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.beginPath();
        ctx.ellipse(previewRect.x + previewRect.width / 2, previewRect.y + 5, previewRect.width / 2 + 1, 3.2, 0, 0, Math.PI * 2);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        const defaultPack: BallPackConfig = { id: 'glossy_3d', name: '', cost: 0, style: 'glossy' };
        drawStylizedBall(ctx, 66, 43, 8.5, 4, defaultPack, {
            isMystery: false, isIce: false, isBomb: false, bombMovesLeft: 0, colorblindMode: false, now: 0,
        });
        drawStylizedBall(ctx, 66, 26, 8.5, 2, defaultPack, {
            isMystery: false, isIce: false, isBomb: false, bombMovesLeft: 0, colorblindMode: false, now: 0,
        });
        ctx.restore();
    }
}
