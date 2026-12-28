import { type BoardState, TUBE_CAPACITY } from './state';
import {
    COLORBLIND_SYMBOLS,
    isEvolutionMoveValid,
    isTubeComplete,
    isTubeVaultLocked,
    type BallPackConfig,
    type EvolutionMechanicsState,
    type ThemeConfig,
    type TubeStyleConfig,
} from './evolutionEngine';
import {
    drawLivingCharacterOverlay,
    isCharacterPackStyle,
    type CharacterMood,
} from './v2Characters';

export interface BallPaletteEntry {
    light: string;
    main: string;
    dark: string;
    glow: string;
}

export const BALL_PALETTE: Record<number, BallPaletteEntry> = {
    1: { light: '#FFC994', main: '#FF6B00', dark: '#962E00', glow: '#FF8A2B' },
    2: { light: '#FFA3E0', main: '#FF1E96', dark: '#8F004B', glow: '#FF4EB6' },
    3: { light: '#FFF9AD', main: '#FFD000', dark: '#9E6B00', glow: '#FFE452' },
    4: { light: '#94D0FF', main: '#0068FF', dark: '#002570', glow: '#459AFF' },
    5: { light: '#EBB0FF', main: '#9B1FE8', dark: '#430075', glow: '#C76BFF' },
    6: { light: '#9EFFAC', main: '#00C82B', dark: '#00590F', glow: '#36F05E' },
    7: { light: '#B5FFFF', main: '#00D2E6', dark: '#005E6E', glow: '#4DF4FF' },
    8: { light: '#FFA6A6', main: '#FF1726', dark: '#8A0007', glow: '#FF5460' },
    9: { light: '#F5D6B8', main: '#BA7648', dark: '#542D14', glow: '#DE9A6A' },
    10: { light: '#D0FF85', main: '#64DD17', dark: '#266E2A', glow: '#8BFF2B' },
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
    shape: 'spark' | 'shard' | 'ribbon';
    rotation: number;
    vRot: number;
}

export interface ShockwaveRing {
    x: number;
    y: number;
    radius: number;
    maxRadius: number;
    color: string;
    alpha: number;
    lineWidth: number;
}

export interface InnerSplashRing {
    x: number;
    y: number;
    maxRx: number;
    color: string;
    startTime: number;
    durationMs: number;
}

export interface MagnetBeamFX {
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    color: string;
    startTime: number;
    durationMs: number;
}

export interface TubeTiltFX {
    tubeIdx: number;
    direction: number;
    startTime: number;
    durationMs: number;
}

export interface CorkDropFX {
    tubeIdx: number;
    startTime: number;
    durationMs: number;
}

export interface PraiseCallout {
    text: string;
    subtext: string;
    color: string;
    startTime: number;
    durationMs: number;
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

export interface FlyingCoinParticle {
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    ctrlX: number;
    ctrlY: number;
    startTime: number;
    durationMs: number;
}

export interface SquashEffect {
    tubeIdx: number;
    slotIdx: number;
    startTime: number;
    durationMs: number;
}

export interface DragGhostBall {
    colorId: number;
    x: number;
    y: number;
    radius: number;
    isBomb: boolean;
    isKeyColor: boolean;
}

export interface RenderContextState {
    board: BoardState;
    mech: EvolutionMechanicsState;
    theme: ThemeConfig;
    ballPack: BallPackConfig;
    tubeStyle: TubeStyleConfig;
    colorblindMode: boolean;
    smartAssistGlow?: boolean;
    selectedTubeIdx: number | null;
    hintMove: { from: number; to: number } | null;
    comboMultiplier: number;
    flyingBalls: FlyingBallAnim[];
    hiddenSlots: Set<string>;
    dragGhost?: DragGhostBall | null;
}

interface EnvParticle {
    nx: number;
    ny: number;
    size: number;
    speedY: number;
    driftX: number;
    phase: number;
    alpha: number;
}

const ENV_PARTICLES: EnvParticle[] = Array.from({ length: 28 }, (_, i) => ({
    nx: ((i * 41 + 13) % 97) / 100,
    ny: ((i * 59 + 7) % 97) / 100,
    size: 4 + (i % 5) * 2.4,
    speedY: 0.008 + (i % 4) * 0.004,
    driftX: ((i % 2 === 0 ? 1 : -1) * (0.012 + (i % 3) * 0.006)),
    phase: i * 0.9,
    alpha: 0.18 + (i % 4) * 0.06,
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
    public shockwaves: ShockwaveRing[] = [];
    public splashRings: InnerSplashRing[] = [];
    public magnetBeams: MagnetBeamFX[] = [];
    public tubeTilts: TubeTiltFX[] = [];
    public corkDrops: CorkDropFX[] = [];
    public praiseCallout: PraiseCallout | null = null;
    public floatingTexts: FloatingText[] = [];
    public flyingCoins: FlyingCoinParticle[] = [];
    public squashes: SquashEffect[] = [];
    public tubeRecoils: Array<{ tubeIdx: number; startTime: number; durationMs: number }> = [];
    private shakePower = 0;

    public triggerShake(power: number): void {
        this.shakePower = Math.max(this.shakePower, power);
    }

    public triggerTubeTilt(tubeIdx: number, direction: number): void {
        this.tubeTilts.push({
            tubeIdx,
            direction: direction >= 0 ? 1 : -1,
            startTime: performance.now(),
            durationMs: 240,
        });
    }

    public triggerCorkDrop(tubeIdx: number): void {
        this.corkDrops.push({
            tubeIdx,
            startTime: performance.now(),
            durationMs: 360,
        });
    }

    public getCorkDropOffset(tubeIdx: number, now: number): number {
        for (const c of this.corkDrops) {
            if (c.tubeIdx === tubeIdx) {
                const p = Math.min(1, (now - c.startTime) / c.durationMs);
                // Elastic gravity bounce drop from -28px into seated 0px
                if (p < 0.65) {
                    const t = p / 0.65;
                    return -28 * (1 - t * t);
                }
                const bt = (p - 0.65) / 0.35;
                return -Math.sin(bt * Math.PI) * 5.5;
            }
        }
        return 0;
    }

    public spawnImpactRing(x: number, y: number, maxRx: number, color: string): void {
        this.splashRings.push({
            x,
            y,
            maxRx,
            color,
            startTime: performance.now(),
            durationMs: 260,
        });
    }

    public spawnMagnetBeams(sources: Array<{ x: number; y: number }>, toX: number, toY: number, color: string): void {
        const now = performance.now();
        sources.forEach((s, idx) => {
            this.magnetBeams.push({
                fromX: s.x,
                fromY: s.y,
                toX,
                toY,
                color,
                startTime: now + idx * 35,
                durationMs: 420,
            });
        });
    }

    public addSquash(tubeIdx: number, slotIdx: number): void {
        const now = performance.now();
        this.squashes.push({
            tubeIdx,
            slotIdx,
            startTime: now,
            durationMs: 240,
        });
        this.tubeRecoils.push({
            tubeIdx,
            startTime: now,
            durationMs: 220,
        });
    }

    public getTubeRecoilY(tubeIdx: number, now: number): number {
        let offset = 0;
        for (const r of this.tubeRecoils) {
            if (r.tubeIdx === tubeIdx) {
                const p = Math.min(1, (now - r.startTime) / r.durationMs);
                offset += Math.sin(p * Math.PI) * (1 - p * 0.45) * 4.4;
            }
        }
        return offset;
    }

    public getTubeTiltAngle(tubeIdx: number, now: number): number {
        let angle = 0;
        for (const t of this.tubeTilts) {
            if (t.tubeIdx === tubeIdx) {
                const p = Math.min(1, (now - t.startTime) / t.durationMs);
                angle += Math.sin(p * Math.PI) * t.direction * 0.085;
            }
        }
        return angle;
    }

    public spawnShockwave(x: number, y: number, color: string, maxRadius: number = 68): void {
        this.shockwaves.push({
            x,
            y,
            radius: 10,
            maxRadius,
            color,
            alpha: 0.95,
            lineWidth: 4.2,
        });
    }

    public triggerPraise(text: string, subtext: string = '', color: string = '#FFE066'): void {
        this.praiseCallout = {
            text,
            subtext,
            color,
            startTime: performance.now(),
            durationMs: 1180,
        };
    }

    public spawnFloatingText(x: number, y: number, text: string, color: string = '#FFE066', scale: number = 1): void {
        const safeX = Math.max(72, Math.min(window.innerWidth - 72, x));
        const safeY = Math.max(46, y);
        this.floatingTexts.push({
            x: safeX,
            y: safeY,
            text,
            color,
            alpha: 1,
            vy: -1.15,
            scale,
        });
    }

    public spawnCoinPop(fromX: number, fromY: number, amount: number, coinCount: number = 4): void {
        const now = performance.now();
        this.spawnFloatingText(fromX, fromY - 14, `+${amount} 🪙`, '#FFE66D', 1.04);
        const targetX = 96;
        const targetY = 14;
        for (let i = 0; i < coinCount; i++) {
            const spreadX = (Math.random() - 0.5) * 60;
            this.flyingCoins.push({
                fromX: fromX + (Math.random() - 0.5) * 20,
                fromY: fromY + (Math.random() - 0.5) * 14,
                toX: targetX,
                toY: targetY,
                ctrlX: (fromX + targetX) * 0.5 + spreadX,
                ctrlY: Math.min(fromY, targetY) - 45 - i * 10,
                startTime: now + i * 55,
                durationMs: 520,
            });
        }
    }

    public spawnBurst(x: number, y: number, color: string, count: number = 14, shape: Particle['shape'] = 'spark'): void {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
            const speed = 1.9 + Math.random() * 4.8;
            this.particles.push({
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 1.6,
                size: 3.5 + Math.random() * 4.6,
                color,
                alpha: 1,
                decay: 0.02 + Math.random() * 0.016,
                shape,
                rotation: Math.random() * Math.PI * 2,
                vRot: (Math.random() - 0.5) * 0.28,
            });
        }
    }

    public spawnTubeCelebration(rect: TubeRect, colorId: number, tubeIdx?: number): void {
        if (typeof tubeIdx === 'number') this.triggerCorkDrop(tubeIdx);
        const pal = BALL_PALETTE[colorId] || BALL_PALETTE[1];
        const cx = rect.x + rect.width / 2;
        const cy = rect.y + 6;
        this.spawnShockwave(cx, cy, pal.glow, 82);
        this.spawnShockwave(cx, cy, '#FFFFFF', 48);
        this.spawnBurst(cx, cy, pal.glow, 24, 'ribbon');
        this.spawnBurst(cx, cy, '#FFF7CC', 14, 'spark');
        this.triggerShake(4.8);
    }

    public spawnIceShatter(rect: TubeRect): void {
        const cx = rect.x + rect.width / 2;
        const cy = rect.y + rect.height * 0.5;
        this.spawnShockwave(cx, cy, '#9BF6FF', 82);
        this.spawnBurst(cx, cy, '#B8F3FF', 26, 'shard');
        this.triggerPraise('ICE SHATTERED!', 'All Frozen Orbs Freed', '#9BF6FF');
        this.triggerShake(5.5);
    }

    public spawnVaultUnlock(rect: TubeRect): void {
        const cx = rect.x + rect.width / 2;
        const cy = rect.y + rect.height * 0.45;
        this.spawnShockwave(cx, cy, '#FFE066', 92);
        this.spawnBurst(cx, cy, '#FFE066', 28, 'ribbon');
        this.spawnBurst(cx, cy, '#FFFFFF', 14, 'spark');
        this.triggerPraise('VAULT UNLOCKED!', '+75 Coins & Tube Open!', '#FFE066');
        this.triggerShake(5.5);
    }

    public spawnVictoryConfetti(width: number): void {
        const colors = ['#FFE066', '#3DF0FF', '#FF45B0', '#52FFA8', '#BF5CFF'];
        for (let i = 0; i < 60; i++) {
            this.particles.push({
                x: width * (0.08 + Math.random() * 0.84),
                y: 8 + Math.random() * 35,
                vx: (Math.random() - 0.5) * 5.4,
                vy: 1.5 + Math.random() * 4.2,
                size: 5 + Math.random() * 5,
                color: colors[i % colors.length],
                alpha: 1,
                decay: 0.011 + Math.random() * 0.008,
                shape: 'ribbon',
                rotation: Math.random() * Math.PI * 2,
                vRot: (Math.random() - 0.5) * 0.35,
            });
        }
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

    public getSquashScale(tubeIdx: number, slotIdx: number, now: number): { sx: number; sy: number; dy: number } {
        for (const s of this.squashes) {
            if (s.tubeIdx === tubeIdx && s.slotIdx === slotIdx) {
                const p = Math.min(1, (now - s.startTime) / s.durationMs);
                const damped = Math.exp(-3.4 * p) * Math.sin(p * Math.PI * 2.5);
                return {
                    sx: 1 + damped * 0.22,
                    sy: 1 - damped * 0.18,
                    dy: -Math.abs(damped) * 3.5,
                };
            }
        }
        return { sx: 1, sy: 1, dy: 0 };
    }

    public stepAndDraw(ctx: CanvasRenderingContext2D, width: number, now: number, height: number = 460): void {
        this.squashes = this.squashes.filter(s => now - s.startTime < s.durationMs);
        this.tubeRecoils = this.tubeRecoils.filter(r => now - r.startTime < r.durationMs);
        this.tubeTilts = this.tubeTilts.filter(t => now - t.startTime < t.durationMs);
        this.corkDrops = this.corkDrops.filter(c => now - c.startTime < c.durationMs);

        // 0. Sleek Magnet Energy Ribbons (soft glowing gradient arc + pulsing orb pulse)
        for (let i = this.magnetBeams.length - 1; i >= 0; i--) {
            const b = this.magnetBeams[i];
            if (now < b.startTime) continue;
            const p = (now - b.startTime) / b.durationMs;
            if (p >= 1) {
                this.magnetBeams.splice(i, 1);
                continue;
            }
            const alpha = Math.sin(p * Math.PI);
            const midX = (b.fromX + b.toX) / 2;
            const midY = Math.min(b.fromY, b.toY) - 48;
            ctx.save();
            const g = ctx.createLinearGradient(b.fromX, b.fromY, b.toX, b.toY);
            g.addColorStop(0, 'rgba(255,255,255,0)');
            g.addColorStop(0.5, b.color);
            g.addColorStop(1, '#FFFFFF');
            ctx.globalAlpha = alpha * 0.72;
            ctx.strokeStyle = g;
            ctx.lineWidth = 6 * (1 - p * 0.5);
            ctx.lineCap = 'round';
            ctx.shadowColor = b.color;
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.moveTo(b.fromX, b.fromY);
            ctx.quadraticCurveTo(midX, midY, b.toX, b.toY);
            ctx.stroke();
            ctx.restore();
        }

        // 0.5 Inner-Tube Splash Impact Rings
        for (let i = this.splashRings.length - 1; i >= 0; i--) {
            const sr = this.splashRings[i];
            const p = (now - sr.startTime) / sr.durationMs;
            if (p >= 1) {
                this.splashRings.splice(i, 1);
                continue;
            }
            const rx = sr.maxRx * (0.35 + p * 0.72);
            const ry = rx * 0.34;
            ctx.save();
            ctx.globalAlpha = (1 - p) * 0.85;
            ctx.strokeStyle = sr.color;
            ctx.lineWidth = 2.4 * (1 - p * 0.5);
            ctx.shadowColor = sr.color;
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.ellipse(sr.x, sr.y, rx, ry, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // 1. Expanding neon shockwaves
        for (let i = this.shockwaves.length - 1; i >= 0; i--) {
            const sw = this.shockwaves[i];
            sw.radius += (sw.maxRadius - sw.radius) * 0.16 + 1.8;
            sw.alpha -= 0.044;
            sw.lineWidth = Math.max(0.8, sw.lineWidth * 0.94);

            if (sw.alpha <= 0 || sw.radius >= sw.maxRadius) {
                this.shockwaves.splice(i, 1);
                continue;
            }
            ctx.save();
            ctx.globalAlpha = Math.max(0, sw.alpha);
            ctx.strokeStyle = sw.color;
            ctx.lineWidth = sw.lineWidth;
            ctx.shadowColor = sw.color;
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // 2. Particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.13;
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
                ctx.lineTo(p.size * 0.65, 0);
                ctx.lineTo(0, p.size);
                ctx.lineTo(-p.size * 0.5, 0);
                ctx.closePath();
                ctx.fill();
            } else if (p.shape === 'ribbon') {
                ctx.fillRect(-p.size * 0.72, -p.size * 0.34, p.size * 1.44, p.size * 0.68);
            } else {
                ctx.beginPath();
                ctx.moveTo(0, -p.size);
                ctx.lineTo(p.size * 0.32, -p.size * 0.32);
                ctx.lineTo(p.size, 0);
                ctx.lineTo(p.size * 0.32, p.size * 0.32);
                ctx.lineTo(0, p.size);
                ctx.lineTo(-p.size * 0.32, p.size * 0.32);
                ctx.lineTo(-p.size, 0);
                ctx.lineTo(-p.size * 0.32, -p.size * 0.32);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();
        }

        // 3. Flying Gold Coins arcing to HUD wallet
        for (let i = this.flyingCoins.length - 1; i >= 0; i--) {
            const fc = this.flyingCoins[i];
            if (now < fc.startTime) continue;
            const rawT = (now - fc.startTime) / fc.durationMs;
            if (rawT >= 1) {
                this.flyingCoins.splice(i, 1);
                continue;
            }
            const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
            const inv = 1 - t;
            const x = inv * inv * fc.fromX + 2 * inv * t * fc.ctrlX + t * t * fc.toX;
            const y = inv * inv * fc.fromY + 2 * inv * t * fc.ctrlY + t * t * fc.toY;
            const spinScale = Math.max(0.35, Math.abs(Math.cos(rawT * Math.PI * 3.5)));

            ctx.save();
            ctx.translate(x, y);
            ctx.scale(spinScale, 1);
            ctx.shadowColor = '#FFD000';
            ctx.shadowBlur = 0;
            const g = ctx.createRadialGradient(-2, -2, 1, 0, 0, 8);
            g.addColorStop(0, '#FFF6B3');
            g.addColorStop(0.6, '#FFC400');
            g.addColorStop(1, '#B86E00');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FFF5B8';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.restore();
        }

        // 4. Floating Texts
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i];
            ft.y += ft.vy;
            ft.alpha -= 0.02;
            if (ft.alpha <= 0) {
                this.floatingTexts.splice(i, 1);
                continue;
            }

            ctx.save();
            ctx.globalAlpha = Math.max(0, ft.alpha);
            ctx.font = `900 ${Math.round(14 * ft.scale)}px Fredoka, Nunito, system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.lineWidth = 4;
            ctx.strokeStyle = 'rgba(10, 6, 28, 0.92)';
            ctx.strokeText(ft.text, ft.x, ft.y);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, ft.x, ft.y);
            ctx.restore();
        }

        // 5. AAA Zero-Clip Sculpted Praise Ribbon Banner
        if (this.praiseCallout) {
            const elapsed = now - this.praiseCallout.startTime;
            if (elapsed >= this.praiseCallout.durationMs) {
                this.praiseCallout = null;
            } else {
                const p = elapsed / this.praiseCallout.durationMs;
                const scale = p < 0.18
                    ? 0.55 + Math.sin((p / 0.18) * (Math.PI / 2)) * 0.55
                    : p < 0.28
                        ? 1.1 - ((p - 0.18) / 0.1) * 0.1
                        : 1;
                const alpha = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
                const y = height * 0.49 - p * 18;

                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.translate(width / 2, y);
                ctx.scale(scale, scale);

                const pillW = Math.min(width - 36, 250);
                const pillH = this.praiseCallout.subtext ? 48 : 34;
                const bg = ctx.createLinearGradient(0, -pillH / 2, 0, pillH / 2);
                bg.addColorStop(0, 'rgba(42, 24, 102, 0.94)');
                bg.addColorStop(1, 'rgba(14, 8, 42, 0.96)');
                ctx.fillStyle = bg;
                fillRoundedRect(ctx, -pillW / 2, -pillH / 2, pillW, pillH, pillH / 2);

                ctx.strokeStyle = this.praiseCallout.color;
                ctx.lineWidth = 2;
                ctx.shadowColor = this.praiseCallout.color;
                ctx.shadowBlur = 0;
                ctx.stroke();
                ctx.shadowBlur = 0;

                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.font = '700 20px Fredoka, Nunito, system-ui, sans-serif';
                ctx.fillStyle = this.praiseCallout.color;
                ctx.fillText(this.praiseCallout.text, 0, this.praiseCallout.subtext ? -7 : 1);

                if (this.praiseCallout.subtext) {
                    ctx.font = '800 11px Nunito, system-ui, sans-serif';
                    ctx.fillStyle = '#F5F0FF';
                    ctx.fillText(this.praiseCallout.subtext, 0, 11.5);
                }
                ctx.restore();
            }
        }
    }
}

/**
 * Full Layered Illustrated Scenic Game Worlds (100% Procedural Canvas 2D — 0 KB external images!)
 * Replaces generic dark gradients with rich architectural & natural silhouettes per Theme.
 */
function renderScenicWorldBackdrop(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    theme: ThemeConfig,
    now: number
): void {
    const tSec = now * 0.001;

    // Base rich sky gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, theme.bgTop);
    bgGrad.addColorStop(0.55, theme.bgMid);
    bgGrad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    if (theme.envEffect === 'palace') {
        // ROYAL PALACE: Bright ivory marble pillars, royal golden arches & warm chandelier radiance
        const archCount = 3;
        const archW = width / archCount;
        for (let i = 0; i < archCount; i++) {
            const cx = archW * i + archW / 2;
            const r = archW * 0.42;
            const archFill = ctx.createLinearGradient(0, height * 0.1, 0, height);
            archFill.addColorStop(0, 'rgba(255, 226, 140, 0.16)');
            archFill.addColorStop(1, 'rgba(30, 8, 28, 0.22)');
            ctx.fillStyle = archFill;
            ctx.strokeStyle = 'rgba(255, 222, 118, 0.34)';
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.moveTo(cx - r, height);
            ctx.lineTo(cx - r, height * 0.22);
            ctx.arc(cx, height * 0.22, r, Math.PI, 0);
            ctx.lineTo(cx + r, height);
            ctx.fill();
            ctx.stroke();
        }
        // Overhead royal golden chandelier glow + warm floor reflection
        const chand = ctx.createRadialGradient(width * 0.5, 10, 8, width * 0.5, height * 0.2, width * 0.78);
        chand.addColorStop(0, 'rgba(255, 236, 150, 0.42)');
        chand.addColorStop(0.45, 'rgba(255, 190, 80, 0.14)');
        chand.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = chand;
        ctx.fillRect(0, 0, width, height);
    } else if (theme.envEffect === 'sakura') {
        // KYOTO BLOSSOM: Glowing pastel full moon + distant Fuji mountain + layered temple pagoda silhouette
        const moonX = width * 0.76;
        const moonY = height * 0.18;
        const moonR = Math.min(width, height) * 0.11;
        const moonHalo = ctx.createRadialGradient(moonX, moonY, moonR * 0.5, moonX, moonY, moonR * 3.1);
        moonHalo.addColorStop(0, 'rgba(255, 210, 232, 0.34)');
        moonHalo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = moonHalo;
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = 'rgba(255, 238, 248, 0.85)';
        ctx.beginPath();
        ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
        ctx.fill();

        // Distant mountain ridge
        ctx.fillStyle = 'rgba(20, 10, 38, 0.55)';
        ctx.beginPath();
        ctx.moveTo(0, height * 0.78);
        ctx.lineTo(width * 0.28, height * 0.58);
        ctx.lineTo(width * 0.56, height * 0.72);
        ctx.lineTo(width * 0.82, height * 0.56);
        ctx.lineTo(width, height * 0.74);
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fill();

        // Pagoda silhouette on right hill
        const px = width * 0.82;
        const py = height * 0.69;
        ctx.fillStyle = 'rgba(14, 7, 28, 0.72)';
        for (let tier = 0; tier < 3; tier++) {
            const tw = 34 - tier * 7;
            const ty = py - tier * 15;
            ctx.beginPath();
            ctx.moveTo(px - tw, ty);
            ctx.quadraticCurveTo(px, ty - 7, px + tw, ty);
            ctx.lineTo(px + tw * 0.7, ty + 6);
            ctx.lineTo(px - tw * 0.7, ty + 6);
            ctx.closePath();
            ctx.fill();
            ctx.fillRect(px - tw * 0.45, ty + 6, tw * 0.9, 9);
        }
        // Illustrated hanging cherry blossom branch in top-left corner
        ctx.strokeStyle = 'rgba(42, 16, 36, 0.62)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-4, 18);
        ctx.quadraticCurveTo(width * 0.18, 34, width * 0.34, 14);
        ctx.stroke();
        const blossoms = [[0.06, 22, 8], [0.14, 30, 10], [0.22, 24, 9], [0.3, 16, 7], [0.1, 14, 7]];
        for (const [bx, by, br] of blossoms) {
            ctx.fillStyle = 'rgba(255, 182, 222, 0.65)';
            ctx.beginPath();
            ctx.arc(width * bx, by, br, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (theme.envEffect === 'ocean') {
        // ATLANTIS REEF: Diagonal sunlit underwater shafts + bioluminescent coral silhouettes
        for (let i = 0; i < 4; i++) {
            const sx = width * (0.12 + i * 0.26) + Math.sin(tSec * 0.5 + i) * 18;
            const ray = ctx.createLinearGradient(sx, 0, sx + 70, height * 0.85);
            ray.addColorStop(0, 'rgba(130, 240, 255, 0.22)');
            ray.addColorStop(0.65, 'rgba(0, 190, 230, 0.05)');
            ray.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = ray;
            ctx.beginPath();
            ctx.moveTo(sx - 18, 0);
            ctx.lineTo(sx + 24, 0);
            ctx.lineTo(sx + 100, height);
            ctx.lineTo(sx + 22, height);
            ctx.closePath();
            ctx.fill();
        }
        // Coral & seabed silhouettes
        ctx.fillStyle = 'rgba(3, 18, 42, 0.68)';
        ctx.beginPath();
        ctx.moveTo(0, height * 0.84);
        ctx.quadraticCurveTo(width * 0.25, height * 0.74, width * 0.5, height * 0.82);
        ctx.quadraticCurveTo(width * 0.78, height * 0.9, width, height * 0.78);
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fill();
    } else if (theme.envEffect === 'embers') {
        // PHARAOH VAULT: Golden desert sun halo + twin monumental pyramids
        const sunX = width * 0.5;
        const sunY = height * 0.26;
        const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, width * 0.55);
        sunGlow.addColorStop(0, 'rgba(255, 212, 92, 0.34)');
        sunGlow.addColorStop(0.5, 'rgba(255, 140, 25, 0.09)');
        sunGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sunGlow;
        ctx.fillRect(0, 0, width, height);

        // Pyramids
        ctx.fillStyle = 'rgba(28, 15, 5, 0.72)';
        ctx.beginPath();
        ctx.moveTo(width * 0.04, height * 0.84);
        ctx.lineTo(width * 0.32, height * 0.52);
        ctx.lineTo(width * 0.6, height * 0.84);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(20, 10, 3, 0.82)';
        ctx.beginPath();
        ctx.moveTo(width * 0.44, height * 0.86);
        ctx.lineTo(width * 0.76, height * 0.48);
        ctx.lineTo(width * 1.04, height * 0.86);
        ctx.closePath();
        ctx.fill();

        // Sunlit gold edge on pyramid right slope
        ctx.strokeStyle = 'rgba(255, 210, 95, 0.28)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(width * 0.32, height * 0.52);
        ctx.lineTo(width * 0.6, height * 0.84);
        ctx.moveTo(width * 0.76, height * 0.48);
        ctx.lineTo(width * 0.44, height * 0.86);
        ctx.stroke();
    } else if (theme.envEffect === 'snow') {
        // ARCTIC AURORA: Waving northern lights ribbon + jagged snow-capped mountain range
        for (let band = 0; band < 2; band++) {
            const baseY = height * (0.16 + band * 0.11);
            const aurGrad = ctx.createLinearGradient(0, baseY - 30, width, baseY + 55);
            aurGrad.addColorStop(0, 'rgba(60, 255, 200, 0.04)');
            aurGrad.addColorStop(0.45, band === 0 ? 'rgba(66, 255, 210, 0.22)' : 'rgba(130, 175, 255, 0.18)');
            aurGrad.addColorStop(1, 'rgba(160, 90, 255, 0.04)');
            ctx.fillStyle = aurGrad;
            ctx.beginPath();
            ctx.moveTo(0, baseY);
            for (let x = 0; x <= width; x += 24) {
                const wave = Math.sin(x * 0.014 + tSec * 0.8 + band * 2.1) * 18;
                ctx.lineTo(x, baseY + wave);
            }
            ctx.lineTo(width, baseY + 54);
            ctx.lineTo(0, baseY + 54);
            ctx.closePath();
            ctx.fill();
        }
        // Jagged Alpine Peaks
        ctx.fillStyle = 'rgba(8, 22, 40, 0.75)';
        ctx.beginPath();
        ctx.moveTo(0, height * 0.82);
        ctx.lineTo(width * 0.18, height * 0.58);
        ctx.lineTo(width * 0.36, height * 0.73);
        ctx.lineTo(width * 0.58, height * 0.52);
        ctx.lineTo(width * 0.8, height * 0.72);
        ctx.lineTo(width * 0.94, height * 0.6);
        ctx.lineTo(width, height * 0.7);
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fill();
    } else if (theme.envEffect === 'forest') {
        // MYSTIC FOREST: Glowing moonlit forest canopy + enchanted firefly mist
        const mist = ctx.createRadialGradient(width * 0.5, height * 0.32, 10, width * 0.5, height * 0.36, width * 0.65);
        mist.addColorStop(0, 'rgba(90, 255, 170, 0.2)');
        mist.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mist;
        ctx.fillRect(0, 0, width, height);

        // Rolling moss hills & silhouetted pine trees
        ctx.fillStyle = 'rgba(5, 22, 16, 0.74)';
        ctx.beginPath();
        ctx.moveTo(0, height * 0.8);
        ctx.quadraticCurveTo(width * 0.3, height * 0.7, width * 0.6, height * 0.8);
        ctx.quadraticCurveTo(width * 0.84, height * 0.86, width, height * 0.74);
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fill();

        // Sunlit canopy rays filtering from upper-left
        for (let rIdx = 0; rIdx < 3; rIdx++) {
            const rx = width * (0.14 + rIdx * 0.32) + Math.sin(tSec * 0.4 + rIdx) * 14;
            const ray = ctx.createLinearGradient(rx, 0, rx + 70, height * 0.8);
            ray.addColorStop(0, 'rgba(180, 255, 190, 0.18)');
            ray.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = ray;
            ctx.beginPath();
            ctx.moveTo(rx - 18, 0);
            ctx.lineTo(rx + 20, 0);
            ctx.lineTo(rx + 95, height);
            ctx.lineTo(rx + 25, height);
            ctx.closePath();
            ctx.fill();
        }
        // Layered 3-tier illustrated evergreen pines on both flanks
        const trees: Array<[number, number, number]> = [
            [0.06, 0.78, 1.1], [0.15, 0.81, 0.85], [0.85, 0.81, 0.9], [0.94, 0.77, 1.15],
        ];
        for (const [nx, ny, sc] of trees) {
            const tx = width * nx;
            const ty = height * ny;
            ctx.fillStyle = 'rgba(4, 24, 17, 0.84)';
            for (let tier = 0; tier < 3; tier++) {
                const wHalf = (22 - tier * 4.5) * sc;
                const yBot = ty - tier * 17 * sc;
                const yTop = yBot - 24 * sc;
                ctx.beginPath();
                ctx.moveTo(tx, yTop);
                ctx.lineTo(tx - wHalf, yBot);
                ctx.quadraticCurveTo(tx, yBot - 4 * sc, tx + wHalf, yBot);
                ctx.closePath();
                ctx.fill();
            }
        }
    } else if (theme.envEffect === 'synth') {
        // COSMIC HORIZON: Striped retro sunset sun + glowing horizon perspective grid
        const sunX = width * 0.5;
        const sunY = height * 0.44;
        const sunR = Math.min(width, height) * 0.18;
        const sunGrad = ctx.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
        sunGrad.addColorStop(0, 'rgba(255, 230, 100, 0.55)');
        sunGrad.addColorStop(0.55, 'rgba(255, 80, 190, 0.45)');
        sunGrad.addColorStop(1, 'rgba(130, 40, 255, 0.1)');
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 92, 224, 0.16)';
        ctx.lineWidth = 1;
        const horizonY = height * 0.66;
        const stepY = 24;
        const scroll = (tSec * 14) % stepY;
        for (let y = horizonY + scroll; y < height; y += stepY) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
        }
        for (let i = -8; i <= 8; i++) {
            ctx.beginPath();
            ctx.moveTo(width / 2 + i * (width / 10), horizonY);
            ctx.lineTo(width / 2 + i * (width / 3.2), height);
            ctx.stroke();
        }
    } else {
        // CYBER SKYLINE: Futuristic neon city towers + volumetric sky beams
        const towers = [0.06, 0.14, 0.24, 0.35, 0.66, 0.77, 0.87, 0.94];
        const heights = [0.22, 0.3, 0.19, 0.25, 0.27, 0.2, 0.32, 0.23];
        ctx.fillStyle = 'rgba(12, 6, 36, 0.65)';
        towers.forEach((nx, i) => {
            const bw = width * 0.085;
            const bh = height * heights[i];
            const bx = width * nx - bw / 2;
            const by = height - bh;
            ctx.fillRect(bx, by, bw, bh);
            ctx.fillStyle = 'rgba(61, 240, 255, 0.14)';
            ctx.fillRect(bx + 3, by + 6, bw - 6, 2);
            ctx.fillRect(bx + 3, by + 16, bw * 0.55, 2);
            ctx.fillStyle = 'rgba(12, 6, 36, 0.65)';
        });

        for (let i = 0; i < 3; i++) {
            const bx = width * (0.22 + i * 0.28) + Math.sin(tSec * 0.45 + i * 1.9) * 30;
            const beamGrad = ctx.createLinearGradient(bx - 40, 0, bx + 80, height * 0.85);
            beamGrad.addColorStop(0, `${theme.accent}1B`);
            beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = beamGrad;
            ctx.beginPath();
            ctx.moveTo(bx - 36, 0);
            ctx.lineTo(bx + 36, 0);
            ctx.lineTo(bx + 120, height);
            ctx.lineTo(bx - 12, height);
            ctx.closePath();
            ctx.fill();
        }
    }
    ctx.restore();

    // Soft center focal halo + cinematic edge vignette
    const spot = ctx.createRadialGradient(width * 0.5, height * 0.38, 12, width * 0.5, height * 0.45, Math.max(width, height) * 0.72);
    spot.addColorStop(0, `${theme.accent}1A`);
    spot.addColorStop(0.58, 'rgba(0,0,0,0)');
    spot.addColorStop(1, 'rgba(2, 1, 12, 0.46)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, width, height);

    // Floating Atmospheric Particles
    for (const p of ENV_PARTICLES) {
        const falling = theme.envEffect === 'sakura' || theme.envEffect === 'snow';
        const pyNorm = falling
            ? (((p.ny + tSec * p.speedY) % 1) + 1) % 1
            : (((p.ny - tSec * p.speedY) % 1) + 1) % 1;
        const pxNorm = (((p.nx + Math.sin(tSec * 0.6 + p.phase) * p.driftX) % 1) + 1) % 1;
        const x = pxNorm * width;
        const y = pyNorm * height;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        if (theme.envEffect === 'sakura') {
            ctx.translate(x, y);
            ctx.rotate(tSec * 0.8 + p.phase);
            ctx.fillStyle = '#FFC2DE';
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size * 0.72, p.size * 0.38, 0, 0, Math.PI * 2);
            ctx.fill();
        } else if (theme.envEffect === 'ocean') {
            ctx.strokeStyle = '#A8F0FF';
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.arc(x, y, p.size * 0.62, 0, Math.PI * 2);
            ctx.stroke();
        } else if (theme.envEffect === 'embers' || theme.envEffect === 'palace') {
            ctx.fillStyle = '#FFE07A';
            ctx.beginPath();
            ctx.arc(x, y, p.size * 0.38, 0, Math.PI * 2);
            ctx.fill();
        } else if (theme.envEffect === 'forest') {
            const twinkle = 0.5 + 0.5 * Math.sin(tSec * 3.2 + p.phase);
            ctx.globalAlpha = p.alpha * (0.4 + twinkle * 0.9);
            ctx.fillStyle = '#B8FF78';
            ctx.shadowColor = '#78FF6B';
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.arc(x, y, p.size * 0.36, 0, Math.PI * 2);
            ctx.fill();
        } else if (theme.envEffect === 'snow') {
            ctx.fillStyle = '#E8FCFF';
            ctx.beginPath();
            ctx.arc(x, y, p.size * 0.42, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.fillStyle = theme.accent;
            ctx.beginPath();
            ctx.arc(x, y, p.size * 0.34, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
}

/**
 * Theme-Matched 3D Pedestal Stage Shelf (Marble & Gold, Cedar Wood, Ice Crystal, Stone, Cyber Alloy)
 */
function drawFloatingPedestalShelf(
    ctx: CanvasRenderingContext2D,
    rowRects: TubeRect[],
    theme: ThemeConfig
): void {
    if (rowRects.length === 0) return;
    const first = rowRects[0];
    const last = rowRects[rowRects.length - 1];
    const shelfX = first.x - 14;
    const shelfW = last.x + last.width - first.x + 28;
    const shelfY = first.y + first.height + 1;
    const shelfH = 19;

    ctx.save();
    const drop = ctx.createRadialGradient(
        shelfX + shelfW / 2,
        shelfY + shelfH + 5,
        12,
        shelfX + shelfW / 2,
        shelfY + shelfH + 5,
        shelfW * 0.58
    );
    drop.addColorStop(0, 'rgba(0, 0, 0, 0.66)');
    drop.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = drop;
    ctx.fillRect(shelfX - 20, shelfY + 4, shelfW + 40, 26);

    // Lower 3D thickness extrusion
    ctx.fillStyle = theme.shelfStyle === 'wood' ? '#241208' : theme.shelfStyle === 'marble' ? '#3B2518' : 'rgba(6, 4, 22, 0.95)';
    fillRoundedRect(ctx, shelfX + 2, shelfY + 5, shelfW - 4, shelfH - 2, 8);

    // Theme-matched deck material gradient
    const deckGrad = ctx.createLinearGradient(shelfX, shelfY, shelfX, shelfY + shelfH);
    if (theme.shelfStyle === 'wood') {
        deckGrad.addColorStop(0, '#9C633B');
        deckGrad.addColorStop(0.35, '#6B3D20');
        deckGrad.addColorStop(1, '#3D200E');
    } else if (theme.shelfStyle === 'marble') {
        deckGrad.addColorStop(0, '#FFF5DF');
        deckGrad.addColorStop(0.3, '#D8C2A8');
        deckGrad.addColorStop(0.75, '#8A6F5A');
        deckGrad.addColorStop(1, '#4E392C');
    } else if (theme.shelfStyle === 'gold') {
        deckGrad.addColorStop(0, '#FFE48A');
        deckGrad.addColorStop(0.32, '#B87618');
        deckGrad.addColorStop(1, '#4A2804');
    } else if (theme.shelfStyle === 'ice') {
        deckGrad.addColorStop(0, 'rgba(210, 248, 255, 0.72)');
        deckGrad.addColorStop(0.4, 'rgba(84, 178, 224, 0.58)');
        deckGrad.addColorStop(1, 'rgba(20, 62, 108, 0.85)');
    } else if (theme.shelfStyle === 'stone') {
        deckGrad.addColorStop(0, '#3C6E96');
        deckGrad.addColorStop(0.4, '#1D4366');
        deckGrad.addColorStop(1, '#0C2138');
    } else {
        deckGrad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
        deckGrad.addColorStop(0.28, 'rgba(42, 28, 96, 0.9)');
        deckGrad.addColorStop(1, 'rgba(10, 6, 30, 0.98)');
    }
    ctx.fillStyle = deckGrad;
    fillRoundedRect(ctx, shelfX, shelfY, shelfW, shelfH - 3, 8);

    ctx.strokeStyle = theme.shelfStyle === 'marble' || theme.shelfStyle === 'gold' ? 'rgba(255, 226, 128, 0.75)' : `${theme.accent}66`;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Tactile material surface grain & end-cap hardware
    if (theme.shelfStyle === 'wood') {
        ctx.strokeStyle = 'rgba(255, 210, 165, 0.15)';
        ctx.lineWidth = 1;
        for (let g = 1; g <= 3; g++) {
            const gy = shelfY + g * 3.8;
            ctx.beginPath();
            ctx.moveTo(shelfX + 12, gy);
            ctx.quadraticCurveTo(shelfX + shelfW * 0.5, gy + (g % 2 === 0 ? 1.5 : -1.5), shelfX + shelfW - 12, gy);
            ctx.stroke();
        }
        // Polished brass corner rivets
        ctx.fillStyle = '#FFE07A';
        for (const rx of [shelfX + 7, shelfX + shelfW - 7]) {
            ctx.beginPath();
            ctx.arc(rx, shelfY + 8, 2.5, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (theme.shelfStyle === 'marble' || theme.shelfStyle === 'gold') {
        ctx.strokeStyle = 'rgba(255, 232, 150, 0.42)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(shelfX + 6, shelfY + 3.5, shelfW - 12, shelfH - 10);
    }

    // Top luminous highlight strip
    const edgeGrad = ctx.createLinearGradient(shelfX, 0, shelfX + shelfW, 0);
    edgeGrad.addColorStop(0, 'rgba(255,255,255,0)');
    edgeGrad.addColorStop(0.18, `${theme.accent}99`);
    edgeGrad.addColorStop(0.5, '#FFFFFFDD');
    edgeGrad.addColorStop(0.82, `${theme.accent}99`);
    edgeGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(shelfX + 10, shelfY + 0.8, shelfW - 20, 2);

    for (const r of rowRects) {
        const cx = r.x + r.width / 2;
        ctx.beginPath();
        ctx.ellipse(cx, shelfY + 5.5, r.width * 0.44, 3.6, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(4, 2, 14, 0.58)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();
    }
    ctx.restore();
}

export function computeTubeRects(totalTubes: number, width: number, height: number): TubeRect[] {
    const rects: TubeRect[] = [];
    const rows = totalTubes <= 5 ? 1 : 2;
    const row1Count = rows === 1 ? totalTubes : Math.ceil(totalTubes / 2);
    const row2Count = rows === 1 ? 0 : totalTubes - row1Count;
    const maxCols = Math.max(row1Count, row2Count, 3);

    const sidePad = maxCols >= 6 ? 12 : Math.max(16, width * 0.045);
    const usableW = Math.max(200, width - sidePad * 2);
    const gapX = maxCols >= 6
        ? Math.max(8, Math.min(12, usableW * 0.025))
        : Math.max(12, Math.min(20, usableW * 0.038));
    const maxTubeWByWidth = (usableW - gapX * (maxCols - 1)) / maxCols;

    const topClearance = 66;
    const usableH = Math.max(220, height - topClearance - 28);
    const rowGapY = rows === 2 ? Math.max(62, Math.min(74, usableH * 0.16)) : 0;
    const maxTubeHByHeight = rows === 1 ? usableH * 0.64 : (usableH - rowGapY) / 2;

    const tubeW = Math.max(38, Math.min(62, maxTubeWByWidth, maxTubeHByHeight / 3.35));
    const tubeH = Math.min(maxTubeHByHeight, tubeW * 3.42);
    const ballRadius = Math.min((tubeW - 10.5) / 2, (tubeH - 22) / (TUBE_CAPACITY * 2 + 0.42));

    const totalGridH = rows === 1 ? tubeH : tubeH * 2 + rowGapY;
    const startY = Math.max(topClearance, (height - totalGridH) / 2 + 8);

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
        return { x: cx, y: rect.y - rect.ballRadius - 7 };
    }
    const bottomPad = rect.ballRadius + 7;
    const stepY = rect.ballRadius * 2.01;
    return {
        x: cx,
        y: rect.y + rect.height - bottomPad - slotIdx * stepY,
    };
}

/**
 * 8 Truly Distinct AAA Sculpted Ball Shaders:
 * Cat's-Eye Glass Marbles, 3D Wrapped Saturn Planets, Cut Royal Jewels, Striped Billiard Pro,
 * Frosted Candy Swirls, Cyber Holo Meridians, Dragon Plasma Cores & Imperial Gold Filigree Pearls!
 */
const _orbSpriteCache = new Map<string, { canvas: HTMLCanvasElement; size: number }>();
let _inOrbCacheBuild = false;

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
        isKeyColor?: boolean;
        isGoldenBonus?: boolean;
        bombMovesLeft: number;
        colorblindMode: boolean;
        sx?: number;
        sy?: number;
        liftedHalo?: boolean;
        mood?: CharacterMood;
        now: number;
    }
): void {
    const sx = opts.sx ?? 1;
    const sy = opts.sy ?? 1;

    const canUseOrbCache =
        !_inOrbCacheBuild &&
        !opts.liftedHalo &&
        !opts.isBomb &&
        !opts.isGoldenBonus &&
        pack.style !== 'plasma' &&
        !isCharacterPackStyle(pack.style) &&
        radius >= 4 &&
        radius <= 64;

    if (canUseOrbCache) {
        const rKey = Math.round(radius * 2) / 2;
        const spriteDpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const key = `${pack.id}|${pack.style}|${colorId}|${rKey}|${opts.isMystery ? 1 : 0}|${opts.isIce ? 1 : 0}|${opts.isKeyColor ? 1 : 0}|${opts.colorblindMode ? 1 : 0}|${spriteDpr}`;
        let entry = _orbSpriteCache.get(key);
        if (!entry) {
            if (_orbSpriteCache.size >= 180) {
                _orbSpriteCache.clear();
            }
            const pad = Math.ceil(rKey * 0.45) + 4;
            const cssSize = Math.ceil((rKey + pad) * 2);
            const half = cssSize * 0.5;
            const oc = document.createElement('canvas');
            oc.width = Math.ceil(cssSize * spriteDpr);
            oc.height = Math.ceil(cssSize * spriteDpr);
            const octx = oc.getContext('2d');
            if (octx) {
                octx.setTransform(spriteDpr, 0, 0, spriteDpr, 0, 0);
                _inOrbCacheBuild = true;
                try {
                    drawStylizedBall(octx, half, half, rKey, colorId, pack, {
                        ...opts,
                        sx: 1,
                        sy: 1,
                        liftedHalo: false,
                    });
                } finally {
                    _inOrbCacheBuild = false;
                }
                entry = { canvas: oc, size: cssSize };
                _orbSpriteCache.set(key, entry);
            }
        }
        if (entry) {
            const half = entry.size * 0.5;
            if (sx === 1 && sy === 1) {
                ctx.drawImage(entry.canvas, cx - half, cy - half, entry.size, entry.size);
            } else {
                ctx.save();
                ctx.translate(cx, cy);
                ctx.scale(sx, sy);
                ctx.drawImage(entry.canvas, -half, -half, entry.size, entry.size);
                ctx.restore();
            }
            return;
        }
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);

    if (opts.isMystery) {
        const grad = ctx.createRadialGradient(-radius * 0.3, -radius * 0.32, radius * 0.1, 0, 0, radius);
        grad.addColorStop(0, '#8169CC');
        grad.addColorStop(0.6, '#2F215C');
        grad.addColorStop(1, '#110B26');
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 1.7;
        ctx.strokeStyle = 'rgba(216, 194, 255, 0.85)';
        ctx.stroke();

        ctx.fillStyle = '#F5EEFF';
        ctx.font = `700 ${Math.round(radius * 1.18)}px Fredoka, Nunito, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, 1);
        ctx.restore();
        return;
    }

    const pal = BALL_PALETTE[colorId] || BALL_PALETTE[1];

    if (opts.liftedHalo) {
        const pulse = 0.48 + 0.26 * Math.sin(opts.now * 0.011);
        ctx.beginPath();
        ctx.arc(0, 0, radius + 5.2, 0, Math.PI * 2);
        ctx.strokeStyle = pal.glow;
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.globalAlpha = 1;
    }

    // Back half of 3D Saturn ring (wraps behind the planet sphere!)
    if (pack.style === 'planet') {
        ctx.save();
        ctx.rotate(-0.36);
        ctx.strokeStyle = 'rgba(255, 240, 200, 0.58)';
        ctx.lineWidth = Math.max(2.2, radius * 0.18);
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.12, radius * 0.34, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    // Grounded ambient occlusion shadow onto ball/floor below
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.86, radius * 0.68, radius * 0.24, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fill();

    // Base 3D sphere shading
    const grad = ctx.createRadialGradient(-radius * 0.34, -radius * 0.38, radius * 0.06, 0, 0, radius);
    if (pack.style === 'pearl') {
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.28, pal.light);
        grad.addColorStop(0.68, pal.main);
        grad.addColorStop(1, pal.dark);
    } else {
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.18, pal.light);
        grad.addColorStop(0.58, pal.main);
        grad.addColorStop(1, pal.dark);
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Clipped internal surface textures per Ball Pack
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius - 0.4, 0, Math.PI * 2);
    ctx.clip();

    if (pack.style === 'glossy') {
        // Cat's-Eye Glass Marble internal ribbon swirl
        ctx.strokeStyle = 'rgba(255,255,255,0.34)';
        ctx.lineWidth = radius * 0.28;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-radius * 0.7, radius * 0.45);
        ctx.bezierCurveTo(-radius * 0.2, -radius * 0.55, radius * 0.3, radius * 0.55, radius * 0.75, -radius * 0.4);
        ctx.stroke();
    } else if (pack.style === 'planet') {
        // Atmospheric cloud bands across planet
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.rotate(-0.24);
        ctx.fillRect(-radius, -radius * 0.35, radius * 2, radius * 0.18);
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(-radius, radius * 0.12, radius * 2, radius * 0.2);
    } else if (pack.style === 'gem') {
        // Multi-faceted brilliant-cut Royal Gemstone (crown table + 6 radial pavilion facets)
        const rIn = radius * 0.54;
        for (let i = 0; i < 6; i++) {
            const a1 = (Math.PI / 3) * i - Math.PI / 6;
            const a2 = (Math.PI / 3) * (i + 1) - Math.PI / 6;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a1) * rIn, Math.sin(a1) * rIn);
            ctx.lineTo(Math.cos(a2) * rIn, Math.sin(a2) * rIn);
            ctx.lineTo(Math.cos(a2) * radius, Math.sin(a2) * radius);
            ctx.lineTo(Math.cos(a1) * radius, Math.sin(a1) * radius);
            ctx.closePath();
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.24)' : 'rgba(0,0,0,0.18)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.45)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        // Center table facet highlight
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 3) * i - Math.PI / 6;
            if (i === 0) ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
            else ctx.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
    } else if (pack.style === 'billiard') {
        // Authentic Striped Pool Ball band + Ivory Number Disc
        if (colorId >= 6) {
            ctx.fillStyle = 'rgba(255,255,255,0.88)';
            ctx.fillRect(-radius, -radius, radius * 2, radius * 0.42);
            ctx.fillRect(-radius, radius * 0.58, radius * 2, radius * 0.42);
        }
        ctx.beginPath();
        ctx.arc(0, 0.8, radius * 0.46, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.fill();
        const discGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, radius * 0.45);
        discGrad.addColorStop(0, '#FFFFFF');
        discGrad.addColorStop(1, '#E2E8F0');
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = discGrad;
        ctx.fill();
        ctx.fillStyle = '#18142C';
        ctx.font = `700 ${Math.round(radius * 0.68)}px Fredoka, Nunito, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(colorId), 0, 0.8);
    } else if (pack.style === 'candy') {
        // Frosted Peppermint / Gummy Pinwheel Candy Swirl!
        ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
        for (let i = 0; i < 4; i++) {
            ctx.save();
            ctx.rotate((Math.PI / 2) * i + 0.3);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(radius * 0.5, -radius * 0.25, radius, -radius * 0.1);
            ctx.arc(0, 0, radius, -0.1, 0.42);
            ctx.quadraticCurveTo(radius * 0.4, radius * 0.1, 0, 0);
            ctx.fill();
            ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
    } else if (pack.style === 'neon') {
        // Cyber Holo Core: dark equatorial tech band + glowing meridian circuit lines
        ctx.fillStyle = 'rgba(8, 5, 24, 0.45)';
        ctx.fillRect(-radius, -radius * 0.22, radius * 2, radius * 0.44);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-radius, -radius * 0.22);
        ctx.lineTo(radius, -radius * 0.22);
        ctx.moveTo(-radius, radius * 0.22);
        ctx.lineTo(radius, radius * 0.22);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
        ctx.fillStyle = pal.light;
        ctx.fill();
        ctx.stroke();
    } else if (pack.style === 'plasma') {
        // Dragon Orb: glowing star energy core + animated swirling plasma flares
        const core = ctx.createRadialGradient(0, 0, 1, 0, 0, radius * 0.72);
        core.addColorStop(0, '#FFFFFF');
        core.addColorStop(0.45, pal.light);
        core.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 2);
        ctx.fillStyle = core;
        ctx.fill();

        ctx.save();
        ctx.rotate((opts.now * 0.0022) % (Math.PI * 2));
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.72, 0.1, 1.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.72, Math.PI + 0.1, Math.PI + 1.9);
        ctx.stroke();
        ctx.restore();
    } else if (pack.style === 'pearl') {
        // Imperial Pearl: iridescent sheen + delicate golden filigree equator & center crown star
        ctx.strokeStyle = '#FFE484';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 0.94, radius * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#FFF0A8';
        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.36);
        ctx.lineTo(radius * 0.14, -radius * 0.1);
        ctx.lineTo(radius * 0.38, 0);
        ctx.lineTo(radius * 0.14, radius * 0.1);
        ctx.lineTo(0, radius * 0.36);
        ctx.lineTo(-radius * 0.14, radius * 0.1);
        ctx.lineTo(-radius * 0.38, 0);
        ctx.lineTo(-radius * 0.14, -radius * 0.1);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();

    // Inner subsurface bounce light
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.88, 0.35, Math.PI - 0.35);
    ctx.strokeStyle = `${pal.light}66`;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Dual studio glass specular highlights
    ctx.beginPath();
    ctx.ellipse(-radius * 0.3, -radius * 0.36, radius * 0.34, radius * 0.18, -0.58, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.64)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-radius * 0.52, -radius * 0.08, radius * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.fill();

    // Expressive Living Character Pack Layer (blinking, smiling, excited, flying!)
    if (isCharacterPackStyle(pack.style)) {
        drawLivingCharacterOverlay(
            ctx,
            radius,
            colorId,
            pack.style,
            pal.main,
            pal.light,
            pal.dark,
            opts.mood || 'idle',
            opts.now
        );
    }

    // Front half of 3D Saturn ring (wraps cleanly IN FRONT of the planet sphere!)
    if (pack.style === 'planet') {
        ctx.save();
        ctx.rotate(-0.36);
        ctx.strokeStyle = '#FFF5D1';
        ctx.lineWidth = Math.max(2.3, radius * 0.19);
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.12, radius * 0.34, 0, 0, Math.PI);
        ctx.stroke();
        ctx.strokeStyle = pal.glow;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.0, radius * 0.28, 0, 0.1, Math.PI - 0.1);
        ctx.stroke();
        ctx.restore();
    }

    if (opts.colorblindMode) {
        const sym = COLORBLIND_SYMBOLS[colorId] || '●';
        ctx.font = `900 ${Math.round(radius * 0.9)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.78)';
        ctx.strokeText(sym, 0, 1);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(sym, 0, 1);
    }

    // Shimmering Golden Bonus Orb Aura (+50 Coins Curiosity Target!)
    if (opts.isGoldenBonus && !opts.isBomb && !opts.isKeyColor) {
        const gPulse = 0.65 + 0.35 * Math.sin(opts.now * 0.01);
        ctx.beginPath();
        ctx.arc(0, 0, radius + 1.5, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 224, 102, ${gPulse.toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Tiny gleaming gold star coin dot on top-left corner
        const gx = -radius * 0.62;
        const gy = -radius * 0.58;
        ctx.fillStyle = '#FFD000';
        ctx.beginPath();
        ctx.arc(gx, gy, Math.max(4.5, radius * 0.26), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFF9C4';
        ctx.lineWidth = 1.2;
        ctx.stroke();
    }

    if (opts.isKeyColor && !opts.isBomb) {
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(18, 12, 34, 0.88)';
        ctx.fill();
        ctx.strokeStyle = '#FFE066';
        ctx.lineWidth = 1.7;
        ctx.stroke();

        ctx.strokeStyle = '#FFE066';
        ctx.lineWidth = 1.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-radius * 0.13, 0, radius * 0.13, 0, Math.PI * 2);
        ctx.moveTo(0, 0);
        ctx.lineTo(radius * 0.25, 0);
        ctx.moveTo(radius * 0.14, 0);
        ctx.lineTo(radius * 0.14, radius * 0.12);
        ctx.moveTo(radius * 0.24, 0);
        ctx.lineTo(radius * 0.24, radius * 0.09);
        ctx.stroke();
    }

    if (opts.isBomb) {
        const urgent = opts.bombMovesLeft <= 5;
        const pulse = 0.55 + 0.45 * Math.sin(opts.now * (urgent ? 0.022 : 0.011));
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.94, 0, Math.PI * 2);
        ctx.strokeStyle = urgent ? `rgba(255, 56, 76, ${pulse.toFixed(2)})` : `rgba(255, 224, 102, ${pulse.toFixed(2)})`;
        ctx.lineWidth = urgent ? 2.8 : 2.1;
        ctx.stroke();

        ctx.strokeStyle = '#FFE066';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(radius * 0.46, -radius * 0.58);
        ctx.quadraticCurveTo(radius * 0.72, -radius * 0.88, radius * 0.84, -radius * 0.72);
        ctx.stroke();

        ctx.fillStyle = urgent ? '#FF4D5E' : '#FFF3A8';
        ctx.beginPath();
        ctx.arc(radius * 0.84, -radius * 0.72, 2.2 + pulse * 1.4, 0, Math.PI * 2);
        ctx.fill();

        // Crisp top-right bomb medal (100% readable, zero face obstruction!)
        const bx = radius * 0.56;
        const by = -radius * 0.54;
        const br = Math.max(7.5, radius * 0.42);
        ctx.fillStyle = urgent ? '#DC2626' : '#181036';
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = urgent ? '#FFF5B8' : '#FFE066';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = urgent ? '#FFFFFF' : '#FFE066';
        ctx.font = `700 ${Math.max(8.5, Math.round(br * 1.1))}px Fredoka, Nunito, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(opts.bombMovesLeft), bx, by + 0.5);
    }

    if (opts.isIce) {
        const iceGrad = ctx.createLinearGradient(-radius, -radius, radius, radius);
        iceGrad.addColorStop(0, 'rgba(222, 252, 255, 0.78)');
        iceGrad.addColorStop(0.5, 'rgba(128, 224, 255, 0.48)');
        iceGrad.addColorStop(1, 'rgba(235, 252, 255, 0.82)');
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
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }

    ctx.restore();
}

/**
 * 8 Truly Distinct 3D Vessel Silhouettes (not just recolored outlines!)
 */
function traceTubePath(ctx: CanvasRenderingContext2D, rect: TubeRect, style: TubeStyleConfig['style'] = 'glass'): void {
    const r = rect.width / 2;
    const lipY = rect.y + 5;
    const botY = rect.y + rect.height;

    ctx.beginPath();
    if (style === 'cyber' || style === 'obsidian') {
        // Chamfered octagonal sci-fi cryo-capsule
        const ch = Math.min(11, rect.width * 0.26);
        ctx.moveTo(rect.x, lipY);
        ctx.lineTo(rect.x, botY - ch);
        ctx.lineTo(rect.x + ch, botY);
        ctx.lineTo(rect.x + rect.width - ch, botY);
        ctx.lineTo(rect.x + rect.width, botY - ch);
        ctx.lineTo(rect.x + rect.width, lipY);
    } else if (style === 'prism') {
        // Fixed Faceted Diamond Spire: straight walls protect bottom ball, crystal point extends cleanly below!
        const fac = Math.min(9, rect.width * 0.2);
        ctx.moveTo(rect.x, lipY);
        ctx.lineTo(rect.x, botY - fac);
        ctx.lineTo(rect.x + r * 0.45, botY + 2);
        ctx.lineTo(rect.x + r, botY + 6);
        ctx.lineTo(rect.x + rect.width - r * 0.45, botY + 2);
        ctx.lineTo(rect.x + rect.width, botY - fac);
        ctx.lineTo(rect.x + rect.width, lipY);
    } else if (style === 'alchemy') {
        // Tapered Apothecary Potion Flask (cinched collar neck + wide rounded belly)
        const neck = rect.width * 0.1;
        const neckY = rect.y + 18;
        ctx.moveTo(rect.x + neck, lipY);
        ctx.lineTo(rect.x + neck, neckY);
        ctx.quadraticCurveTo(rect.x - 2, neckY + 12, rect.x - 1, botY - r);
        ctx.arc(rect.x + r, botY - r, r + 1, Math.PI, 0, true);
        ctx.quadraticCurveTo(rect.x + rect.width + 2, neckY + 12, rect.x + rect.width - neck, neckY);
        ctx.lineTo(rect.x + rect.width - neck, lipY);
    } else if (style === 'bamboo') {
        // Flat-base Zen Jade Bamboo Cylinder with soft rounded corners
        const cr = 9;
        ctx.moveTo(rect.x, lipY);
        ctx.lineTo(rect.x, botY - cr);
        ctx.quadraticCurveTo(rect.x, botY, rect.x + cr, botY);
        ctx.lineTo(rect.x + rect.width - cr, botY);
        ctx.quadraticCurveTo(rect.x + rect.width, botY, rect.x + rect.width, botY - cr);
        ctx.lineTo(rect.x + rect.width, lipY);
    } else {
        // Classic Flared Crystal Lab Vial / Royal Chalice / Dragon Reactor
        ctx.moveTo(rect.x, lipY);
        ctx.lineTo(rect.x, botY - r);
        ctx.arc(rect.x + r, botY - r, r, Math.PI, 0, true);
        ctx.lineTo(rect.x + rect.width, lipY);
    }
}

function drawPortalVortexInsideTube(ctx: CanvasRenderingContext2D, rect: TubeRect, colorId: number, now: number): void {
    const pal = BALL_PALETTE[colorId] || BALL_PALETTE[1];
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height * 0.52;
    const r = rect.width * 0.34;
    const rot = (now * 0.0028) % (Math.PI * 2);

    ctx.save();
    const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 1.65);
    aura.addColorStop(0, `${pal.glow}70`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.strokeStyle = pal.light;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI, Math.PI * 1.85);
    ctx.stroke();

    ctx.rotate(-rot * 1.8);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.52, 0.2, Math.PI * 1.15);
    ctx.stroke();

    ctx.fillStyle = 'rgba(10, 6, 28, 0.78)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
}

function drawTubeArchitectureOverlay(
    ctx: CanvasRenderingContext2D,
    rect: TubeRect,
    style: TubeStyleConfig['style'],
    accent: string,
    now: number = 0
): void {
    ctx.save();
    if (style === 'glass') {
        // Scientific lab graduation ticks
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1.1;
        for (let i = 1; i <= 3; i++) {
            const y = rect.y + rect.height * (0.22 * i);
            ctx.beginPath();
            ctx.moveTo(rect.x + rect.width - 7, y);
            ctx.lineTo(rect.x + rect.width - 2, y);
            ctx.stroke();
        }
    } else if (style === 'cyber') {
        // Cryo Pod side thruster fins & neon level gauges
        ctx.fillStyle = accent;
        ctx.fillRect(rect.x - 2.5, rect.y + 18, 2.5, 16);
        ctx.fillRect(rect.x + rect.width, rect.y + 18, 2.5, 16);
        ctx.strokeStyle = `${accent}AA`;
        ctx.lineWidth = 1.4;
        for (let i = 1; i <= 3; i++) {
            const y = rect.y + (rect.height * 0.22) * i;
            ctx.beginPath();
            ctx.moveTo(rect.x + 2, y);
            ctx.lineTo(rect.x + 8, y);
            ctx.moveTo(rect.x + rect.width - 8, y);
            ctx.lineTo(rect.x + rect.width - 2, y);
            ctx.stroke();
        }
    } else if (style === 'gold') {
        // Royal Chalice: sculpted gold crown collar + ornate gilded pedestal foot
        const rimGrad = ctx.createLinearGradient(rect.x, 0, rect.x + rect.width, 0);
        rimGrad.addColorStop(0, '#A85F08');
        rimGrad.addColorStop(0.5, '#FFF5C2');
        rimGrad.addColorStop(1, '#A85F08');
        ctx.strokeStyle = rimGrad;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(rect.x + rect.width / 2, rect.y + 5.5, rect.width / 2 + 2.5, 5.2, 0, 0, Math.PI);
        ctx.stroke();

        // Ornate gold cradle base
        ctx.fillStyle = rimGrad;
        fillRoundedRect(ctx, rect.x + 4, rect.y + rect.height - 4, rect.width - 8, 6, 3);
    } else if (style === 'alchemy') {
        // Potion Flask: woven antique brass neck collar + glowing amber gem clasp
        const neck = rect.width * 0.1;
        const brass = ctx.createLinearGradient(rect.x, 0, rect.x + rect.width, 0);
        brass.addColorStop(0, '#7A4912');
        brass.addColorStop(0.5, '#FFE099');
        brass.addColorStop(1, '#7A4912');
        ctx.fillStyle = brass;
        fillRoundedRect(ctx, rect.x + neck - 2, rect.y + 13, rect.width - neck * 2 + 4, 6, 3);
        ctx.beginPath();
        ctx.arc(rect.x + rect.width / 2, rect.y + 16, 3.3, 0, Math.PI * 2);
        ctx.fillStyle = '#3DF0FF';
        ctx.fill();
        ctx.strokeStyle = '#FFF5C2';
        ctx.lineWidth = 1;
        ctx.stroke();
    } else if (style === 'bamboo') {
        // Fixed Jade Bamboo: carved gold-jade side-wall bamboo joints (ZERO bar across character faces!)
        ctx.fillStyle = '#8AFFC1';
        ctx.strokeStyle = '#144D34';
        ctx.lineWidth = 1;
        for (const frac of [0.34, 0.67]) {
            const y = rect.y + rect.height * frac;
            fillRoundedRect(ctx, rect.x - 3, y - 2.5, 6.5, 5, 2.2);
            ctx.stroke();
            fillRoundedRect(ctx, rect.x + rect.width - 3.5, y - 2.5, 6.5, 5, 2.2);
            ctx.stroke();
        }
        // Subtle curved golden rim trim hugging tube mouth
        ctx.strokeStyle = '#FFE066';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(rect.x + rect.width / 2, rect.y + 5.5, rect.width / 2 + 2.2, 4.8, 0, 0, Math.PI);
        ctx.stroke();
    } else if (style === 'prism') {
        // Diamond Spire: faceted crystal bevel lines + prism light glints
        ctx.strokeStyle = 'rgba(224, 251, 255, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(rect.x + 4, rect.y + rect.height * 0.28);
        ctx.lineTo(rect.x + rect.width - 4, rect.y + rect.height * 0.14);
        ctx.moveTo(rect.x + 4, rect.y + rect.height * 0.62);
        ctx.lineTo(rect.x + rect.width - 4, rect.y + rect.height * 0.48);
        ctx.stroke();
    } else if (style === 'obsidian') {
        // Titan Carbon: brushed steel outer clamps + glowing cyan energy vents
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(rect.x + rect.width / 2, rect.y + 5.5, rect.width / 2 + 2.2, 4.8, 0, 0, Math.PI);
        ctx.stroke();
        ctx.fillStyle = '#38BDF8';
        fillRoundedRect(ctx, rect.x - 2.5, rect.y + 20, 3, 18, 1.5);
        fillRoundedRect(ctx, rect.x + rect.width - 0.5, rect.y + 20, 3, 18, 1.5);
    } else if (style === 'plasma') {
        // Dragon Reactor: dual cyan power conduits + pulsing magenta energy coils
        const pulse = 0.65 + 0.35 * Math.sin(now * 0.008);
        ctx.strokeStyle = `rgba(255, 90, 241, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        for (const frac of [0.24, 0.5, 0.76]) {
            const y = rect.y + rect.height * frac;
            ctx.beginPath();
            ctx.moveTo(rect.x - 1, y);
            ctx.lineTo(rect.x + 7, y);
            ctx.moveTo(rect.x + rect.width - 7, y);
            ctx.lineTo(rect.x + rect.width + 1, y);
            ctx.stroke();
        }
        ctx.fillStyle = '#3DF0FF';
        fillRoundedRect(ctx, rect.x - 2.2, rect.y + 12, 3, rect.height * 0.56, 1.5);
        fillRoundedRect(ctx, rect.x + rect.width - 0.8, rect.y + 12, 3, rect.height * 0.56, 1.5);
    }
    ctx.restore();
}

function drawSolvedTubeSeal(
    ctx: CanvasRenderingContext2D,
    rect: TubeRect,
    colorId: number,
    tubeStyle: TubeStyleConfig['style'],
    dropOffsetY: number = 0
): void {
    const pal = BALL_PALETTE[colorId] || BALL_PALETTE[1];
    const capW = tubeStyle === 'alchemy' ? rect.width * 0.64 : rect.width * 0.82;
    const capH = 14.5;
    const capX = rect.x + (rect.width - capW) / 2;
    const capY = rect.y - 10.5 + dropOffsetY;

    ctx.save();
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 0;

    if (tubeStyle === 'alchemy') {
        // Authentic apothecary wooden cork stopper with wax seal glow
        const corkGrad = ctx.createLinearGradient(capX, capY, capX + capW, capY + capH);
        corkGrad.addColorStop(0, '#E2B27C');
        corkGrad.addColorStop(0.5, '#B87B44');
        corkGrad.addColorStop(1, '#75461E');
        ctx.fillStyle = corkGrad;
        fillRoundedRect(ctx, capX, capY, capW, capH, 5);
    } else if (tubeStyle === 'gold') {
        // Golden imperial cap with colored jewel center
        const gGrad = ctx.createLinearGradient(capX, capY, capX + capW, capY + capH);
        gGrad.addColorStop(0, '#FFF4B8');
        gGrad.addColorStop(0.5, '#FFB703');
        gGrad.addColorStop(1, '#B36200');
        ctx.fillStyle = gGrad;
        fillRoundedRect(ctx, capX, capY, capW, capH, 7);
    } else {
        const grad = ctx.createLinearGradient(capX, capY, capX + capW, capY + capH);
        grad.addColorStop(0, pal.light);
        grad.addColorStop(0.5, pal.main);
        grad.addColorStop(1, pal.dark);
        ctx.fillStyle = grad;
        fillRoundedRect(ctx, capX, capY, capW, capH, 7);
    }

    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const cx = rect.x + rect.width / 2;
    const cy = capY + capH / 2;
    ctx.beginPath();
    ctx.moveTo(cx - 4.5, cy);
    ctx.lineTo(cx - 1.2, cy + 3.1);
    ctx.lineTo(cx + 4.8, cy - 3.1);
    ctx.strokeStyle = tubeStyle === 'gold' ? '#241200' : '#FFFFFF';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
}

function drawVaultPadlock(ctx: CanvasRenderingContext2D, rect: TubeRect, keyColorId: number | null, now: number): void {
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height * 0.48;
    const pal = keyColorId ? (BALL_PALETTE[keyColorId] || BALL_PALETTE[3]) : BALL_PALETTE[3];
    const pulse = 0.7 + 0.3 * Math.sin(now * 0.008);
    void pulse;

    ctx.save();
    ctx.fillStyle = 'rgba(255, 209, 102, 0.16)';
    ctx.fillRect(rect.x + 2, cy - 17, rect.width - 4, 34);

    ctx.strokeStyle = '#FFE066';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx, cy - 8, 8, Math.PI, 0);
    ctx.stroke();

    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#FFD166';
    fillRoundedRect(ctx, cx - 12, cy - 5, 24, 20, 5);

    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = pal.main;
    ctx.fill();
    ctx.strokeStyle = '#1B1100';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
}

function drawHintGuideArrow(
    ctx: CanvasRenderingContext2D,
    fromRect: TubeRect,
    toRect: TubeRect,
    now: number
): void {
    const sx = fromRect.x + fromRect.width / 2;
    const sy = fromRect.y - 8;
    const ex = toRect.x + toRect.width / 2;
    const ey = toRect.y - 8;
    const cx = (sx + ex) / 2;
    const cy = Math.min(sy, ey) - 34;

    ctx.save();
    // Sleek animated luminous bead trail along arc (much cleaner than jagged dashed line!)
    const phase = (now * 0.0014) % 1;
    for (let i = 0; i < 6; i++) {
        const t = (phase + i / 6) % 1;
        const inv = 1 - t;
        const bx = inv * inv * sx + 2 * inv * t * cx + t * t * ex;
        const by = inv * inv * sy + 2 * inv * t * cy + t * t * ey;
        ctx.globalAlpha = Math.sin(t * Math.PI) * 0.92;
        ctx.fillStyle = t < 0.5 ? '#FFE066' : '#52FFA8';
        ctx.shadowColor = '#52FFA8';
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(bx, by, 2.8 + Math.sin(t * Math.PI) * 1.8, 0, Math.PI * 2);
        ctx.fill();
    }

    // Pulsing target drop-ring on destination rim
    const ringPulse = 0.65 + 0.35 * Math.sin(now * 0.012);
    ctx.globalAlpha = ringPulse;
    ctx.strokeStyle = '#52FFA8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(ex, toRect.y + 5, toRect.width * 0.56, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
}

let _bgCacheCanvas: HTMLCanvasElement | null = null;
let _bgCacheKey = '';

function drawCachedScenicBackdrop(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    theme: ThemeConfig
): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    const key = `${theme.id}:${w}x${h}`;
    if (!_bgCacheCanvas) {
        _bgCacheCanvas = document.createElement('canvas');
    }
    if (_bgCacheKey !== key || _bgCacheCanvas.width !== w || _bgCacheCanvas.height !== h) {
        _bgCacheCanvas.width = w;
        _bgCacheCanvas.height = h;
        const bctx = _bgCacheCanvas.getContext('2d', { alpha: false }) || _bgCacheCanvas.getContext('2d');
        if (bctx) {
            renderScenicWorldBackdrop(bctx, w, h, theme, 2400);
            _bgCacheKey = key;
        }
    }
    ctx.drawImage(_bgCacheCanvas, 0, 0, width, height);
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

    drawCachedScenicBackdrop(ctx, width, height, state.theme);

    if (state.comboMultiplier >= 2) {
        const intensity = state.comboMultiplier >= 5 ? 0.24 : state.comboMultiplier >= 3 ? 0.16 : 0.09;
        const pulse = intensity + 0.04 * Math.sin(now * 0.012);
        const rad = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.25, width / 2, height / 2, Math.max(width, height) * 0.72);
        rad.addColorStop(0, 'rgba(0,0,0,0)');
        rad.addColorStop(1, state.comboMultiplier >= 5 ? `rgba(255, 200, 30, ${pulse.toFixed(2)})` : `rgba(61, 240, 255, ${pulse.toFixed(2)})`);
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, width, height);
    }

    if (state.mech.bombColor !== null && !state.mech.bombDefused && state.mech.bombMovesLeft <= 5) {
        const beat = 0.14 + 0.1 * Math.abs(Math.sin(now * 0.008));
        const danger = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.3, width / 2, height / 2, Math.max(width, height) * 0.7);
        danger.addColorStop(0, 'rgba(0,0,0,0)');
        danger.addColorStop(1, `rgba(255, 36, 66, ${beat.toFixed(2)})`);
        ctx.fillStyle = danger;
        ctx.fillRect(0, 0, width, height);
    }

    const { ox, oy } = fx.getShakeOffset();
    ctx.translate(ox, oy);

    // Theme-Matched 3D Stage Pedestal Shelves
    if (rects.length > 0) {
        const row1Y = rects[0].y;
        const row1 = rects.filter(r => Math.abs(r.y - row1Y) < 4);
        const row2 = rects.filter(r => Math.abs(r.y - row1Y) >= 4);
        drawFloatingPedestalShelf(ctx, row1, state.theme);
        if (row2.length > 0) drawFloatingPedestalShelf(ctx, row2, state.theme);
    }

    // Draw Tubes + Balls
    for (let t = 0; t < state.board.length; t++) {
        const baseRect = rects[t];
        if (!baseRect) continue;
        const recoilY = fx.getTubeRecoilY(t, now);
        const tiltAngle = fx.getTubeTiltAngle(t, now);
        const rect: TubeRect = recoilY > 0.05 ? { ...baseRect, y: baseRect.y + recoilY } : baseRect;

        const tube = state.board[t];
        const isSelected = state.selectedTubeIdx === t;
        const isSolved = isTubeComplete(tube);
        const portalColor = state.mech.portalTubeColors[t];
        const isVaultLocked = isTubeVaultLocked(state.mech, t);
        const isHintFrom = state.hintMove?.from === t;
        const isHintTo = state.hintMove?.to === t;
        const isValidTarget =
            (state.smartAssistGlow ?? true) &&
            state.selectedTubeIdx !== null &&
            state.selectedTubeIdx !== t &&
            isEvolutionMoveValid(state.board, state.mech, state.selectedTubeIdx, t);

        if (tube.length > 0 && !state.mech.mysteryHidden[t]?.[0]) {
            const botPal = BALL_PALETTE[tube[0]] || BALL_PALETTE[1];
            ctx.save();
            ctx.globalAlpha = 0.28;
            ctx.fillStyle = botPal.glow;
            ctx.beginPath();
            ctx.ellipse(rect.x + rect.width / 2, rect.y + rect.height + 5.5, rect.width * 0.44, 4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        ctx.save();
        if (Math.abs(tiltAngle) > 0.002) {
            const pivotX = rect.x + rect.width / 2;
            const pivotY = rect.y + rect.height * 0.65;
            ctx.translate(pivotX, pivotY);
            ctx.rotate(tiltAngle);
            ctx.translate(-pivotX, -pivotY);
        }

        // Back Crystal Glass Fill
        ctx.save();
        traceTubePath(ctx, rect, state.tubeStyle.style);
        const glassGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.width, rect.y);
        if (state.tubeStyle.style === 'obsidian') {
            glassGrad.addColorStop(0, 'rgba(38, 52, 74, 0.7)');
            glassGrad.addColorStop(0.5, 'rgba(10, 16, 32, 0.8)');
            glassGrad.addColorStop(1, 'rgba(64, 80, 108, 0.54)');
        } else if (state.tubeStyle.style === 'bamboo') {
            glassGrad.addColorStop(0, 'rgba(110, 235, 165, 0.24)');
            glassGrad.addColorStop(0.45, 'rgba(20, 74, 50, 0.34)');
            glassGrad.addColorStop(1, 'rgba(160, 255, 200, 0.16)');
        } else if (state.tubeStyle.style === 'alchemy') {
            glassGrad.addColorStop(0, 'rgba(255, 224, 160, 0.22)');
            glassGrad.addColorStop(0.4, 'rgba(92, 52, 24, 0.24)');
            glassGrad.addColorStop(1, 'rgba(255, 240, 200, 0.16)');
        } else {
            glassGrad.addColorStop(0, 'rgba(255,255,255,0.22)');
            glassGrad.addColorStop(0.24, state.theme.tubeGlass);
            glassGrad.addColorStop(0.74, 'rgba(0,0,0,0.22)');
            glassGrad.addColorStop(1, 'rgba(255,255,255,0.16)');
        }
        ctx.fillStyle = glassGrad;
        ctx.fill();

        if (!isSolved && tube.length === TUBE_CAPACITY - 1 && tube.every(b => b === tube[0]) && !state.mech.mysteryHidden[t]?.some(Boolean)) {
            const nearPal = BALL_PALETTE[tube[0]] || BALL_PALETTE[1];
            const auraPulse = 0.24 + 0.14 * Math.sin(now * 0.01);
            const nearGrad = ctx.createLinearGradient(rect.x, rect.y + rect.height, rect.x, rect.y);
            nearGrad.addColorStop(0, nearPal.glow + Math.round(auraPulse * 255).toString(16).padStart(2, '0'));
            nearGrad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = nearGrad;
            traceTubePath(ctx, rect, state.tubeStyle.style);
            ctx.fill();
        }

        if (portalColor !== undefined && !isSolved) {
            drawPortalVortexInsideTube(ctx, rect, portalColor, now);
        }

        let strokeColor = state.theme.tubeRim;
        let lineWidth = 2.5;
        if (state.tubeStyle.style === 'gold') strokeColor = '#FFD166';
        else if (state.tubeStyle.style === 'cyber') strokeColor = state.theme.accent;
        else if (state.tubeStyle.style === 'prism') strokeColor = '#E0FBFC';
        else if (state.tubeStyle.style === 'obsidian') strokeColor = '#94A3B8';
        else if (state.tubeStyle.style === 'plasma') strokeColor = '#FF5AF1';
        else if (state.tubeStyle.style === 'alchemy') strokeColor = '#F4C16D';
        else if (state.tubeStyle.style === 'bamboo') strokeColor = '#74F2B3';

        if (isVaultLocked) {
            strokeColor = '#FFD166';
            lineWidth = 2.8;
            ctx.shadowColor = '#FFD166';
            ctx.shadowBlur = 0;
        }
        if (portalColor !== undefined) {
            const pPal = BALL_PALETTE[portalColor] || BALL_PALETTE[1];
            strokeColor = pPal.glow;
            lineWidth = 3.4;
            ctx.shadowColor = pPal.glow;
            ctx.shadowBlur = 0;
        }
        if (isValidTarget) {
            const pulse = 0.65 + 0.35 * Math.sin(now * 0.012);
            strokeColor = `rgba(82, 255, 168, ${pulse.toFixed(2)})`;
            lineWidth = 3.1;
            ctx.shadowColor = '#52FFA8';
            ctx.shadowBlur = 0;
        }
        if (isSolved && tube.length > 0) {
            const sPal = BALL_PALETTE[tube[0]] || BALL_PALETTE[1];
            strokeColor = sPal.glow;
            lineWidth = 3.4;
            ctx.shadowColor = sPal.glow;
            ctx.shadowBlur = 0;
        }
        if (isSelected) {
            strokeColor = '#3DF0FF';
            lineWidth = 3.6;
            ctx.shadowColor = '#3DF0FF';
            ctx.shadowBlur = 0;
        }
        if (isHintFrom || isHintTo) {
            const pulse = 0.65 + 0.35 * Math.sin(now * 0.015);
            strokeColor = isHintFrom ? `rgba(255, 224, 102, ${pulse})` : `rgba(82, 255, 168, ${pulse})`;
            lineWidth = 4;
            ctx.shadowColor = isHintFrom ? '#FFE066' : '#52FFA8';
            ctx.shadowBlur = 0;
        }

        traceTubePath(ctx, rect, state.tubeStyle.style);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = lineWidth;
        ctx.stroke();

        // Double-Bevel Sculpted Mouth Rim
        const lipRx = state.tubeStyle.style === 'alchemy' ? rect.width * 0.42 : rect.width / 2 + 2.2;
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.ellipse(rect.x + rect.width / 2, rect.y + 5, lipRx, 5, 0, 0, Math.PI * 2);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(rect.x + rect.width / 2, rect.y + 4.4, lipRx - 3, 2.8, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.48)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();

        // Balls inside tube
        for (let b = 0; b < tube.length; b++) {
            if (state.hiddenSlots.has(`${t}:${b}`)) continue;
            const isTop = b === tube.length - 1;
            const lifted = isSelected && isTop && !state.dragGhost;
            const pos = getSlotCenter(rect, b, lifted);
            const hoverY = lifted ? Math.sin(now * 0.008) * 3.0 : 0;
            const { sx, sy, dy } = fx.getSquashScale(t, b, now);

            const colorId = tube[b];
            const isMystery = Boolean(state.mech.mysteryHidden[t]?.[b]);
            const isIce = Boolean(state.mech.iceLocked[t]?.[b]);
            const isBomb = !state.mech.bombDefused && state.mech.bombColor === colorId && !isMystery;
            const isKeyColor = !state.mech.vaultUnlocked && state.mech.vaultKeyColor === colorId && !isMystery;
            const isGoldenBonus = !state.mech.goldenOrbClaimed && state.mech.goldenOrbColor === colorId && !isMystery && !isSolved;

            drawStylizedBall(ctx, pos.x, pos.y + hoverY + dy, rect.ballRadius, colorId, state.ballPack, {
                isMystery,
                isIce,
                isBomb,
                isKeyColor,
                isGoldenBonus,
                bombMovesLeft: state.mech.bombMovesLeft,
                colorblindMode: state.colorblindMode,
                sx,
                sy,
                liftedHalo: lifted,
                mood: isSolved ? 'happy' : lifted ? 'excited' : 'idle',
                now,
            });
        }

        // Solved Tube Shimmering Glass Light Sweep (pure Royal-Match polish!)
        if (isSolved && tube.length > 0) {
            const sweepPhase = ((now * 0.00055 + t * 0.23) % 1.8);
            if (sweepPhase < 1) {
                ctx.save();
                traceTubePath(ctx, rect, state.tubeStyle.style);
                ctx.clip();
                const sy = rect.y + rect.height - sweepPhase * (rect.height + 40);
                const shGrad = ctx.createLinearGradient(rect.x, sy, rect.x + rect.width, sy + 28);
                shGrad.addColorStop(0, 'rgba(255,255,255,0)');
                shGrad.addColorStop(0.5, 'rgba(255,255,255,0.28)');
                shGrad.addColorStop(1, 'rgba(255,255,255,0)');
                ctx.fillStyle = shGrad;
                ctx.fillRect(rect.x, sy - 6, rect.width, 36);
                ctx.restore();
            }
        }

        // Front specular crystal glass curved streaks
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rect.x + 6, rect.y + 18);
        ctx.lineTo(rect.x + 6, rect.y + rect.height - rect.width * 0.54);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255,255,255,0.11)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(rect.x + rect.width - 5, rect.y + 20);
        ctx.lineTo(rect.x + rect.width - 5, rect.y + rect.height - rect.width * 0.58);
        ctx.stroke();
        ctx.restore();

        drawTubeArchitectureOverlay(ctx, rect, state.tubeStyle.style, state.theme.accent, now);

        if (portalColor !== undefined) {
            const pPal = BALL_PALETTE[portalColor] || BALL_PALETTE[1];
            const cx = rect.x + rect.width / 2;
            const py = rect.y + rect.height + 9;
            ctx.save();
            ctx.shadowColor = pPal.glow;
            ctx.shadowBlur = 0;
            ctx.fillStyle = pPal.main;
            ctx.beginPath();
            ctx.arc(cx, py, 6.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.8;
            ctx.stroke();
            ctx.restore();
        }

        if (isVaultLocked) {
            drawVaultPadlock(ctx, rect, state.mech.vaultKeyColor, now);
        }

        if (isSolved && tube.length > 0 && !state.hiddenSlots.has(`${t}:${TUBE_CAPACITY - 1}`)) {
            drawSolvedTubeSeal(ctx, rect, tube[0], state.tubeStyle.style, fx.getCorkDropOffset(t, now));
        }

        if (isHintFrom || isHintTo) {
            const cx = rect.x + rect.width / 2;
            const py = rect.y + rect.height * 0.46;
            const pillW = Math.min(rect.width - 2, 42);
            const pillH = 18;
            const accent = isHintFrom ? '#FFE066' : '#52FFA8';
            ctx.save();
            ctx.shadowColor = accent;
            ctx.shadowBlur = 0;
            ctx.fillStyle = 'rgba(10, 6, 28, 0.94)';
            fillRoundedRect(ctx, cx - pillW / 2, py - pillH / 2, pillW, pillH, 9);
            ctx.shadowBlur = 0;
            ctx.strokeStyle = accent;
            ctx.lineWidth = 1.8;
            ctx.stroke();
            ctx.font = '700 9.5px Fredoka, Nunito, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = accent;
            ctx.fillText(isHintFrom ? 'PICK' : 'DROP', cx, py + 0.5);
            ctx.restore();
        }

        ctx.restore();
    }

    if (state.hintMove) {
        const fr = rects[state.hintMove.from];
        const tr = rects[state.hintMove.to];
        if (fr && tr) {
            drawHintGuideArrow(ctx, fr, tr, now);
        }
    }

    // Flying Parabolic Arc Balls with Luminous Comet Trail
    for (const fly of state.flyingBalls) {
        if (now < fly.startTime) continue;
        const rawT = Math.max(0, Math.min(1, (now - fly.startTime) / fly.durationMs));
        const targetRect = rects[fly.toTubeIdx];
        const radius = targetRect ? targetRect.ballRadius : 20;
        const pal = BALL_PALETTE[fly.colorId] || BALL_PALETTE[1];

        for (let step = 5; step >= 1; step--) {
            const trailRaw = Math.max(0, rawT - step * 0.055);
            if (trailRaw <= 0) continue;
            const tt = 1 - Math.pow(1 - trailRaw, 3);
            const tinv = 1 - tt;
            const tx = tinv * tinv * fly.fromX + 2 * tinv * tt * fly.ctrlX + tt * tt * fly.toX;
            const ty = tinv * tinv * fly.fromY + 2 * tinv * tt * fly.ctrlY + tt * tt * fly.toY;
            const frac = (6 - step) / 6;
            ctx.save();
            ctx.globalAlpha = frac * 0.36;
            ctx.fillStyle = pal.glow;
            ctx.beginPath();
            ctx.arc(tx, ty, radius * (0.35 + frac * 0.48), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        const t = 1 - Math.pow(1 - rawT, 3);
        const inv = 1 - t;
        const x = inv * inv * fly.fromX + 2 * inv * t * fly.ctrlX + t * t * fly.toX;
        const y = inv * inv * fly.fromY + 2 * inv * t * fly.ctrlY + t * t * fly.toY;
        const isBomb = !state.mech.bombDefused && state.mech.bombColor === fly.colorId;
        const isKeyColor = !state.mech.vaultUnlocked && state.mech.vaultKeyColor === fly.colorId;

        drawStylizedBall(ctx, x, y, radius, fly.colorId, state.ballPack, {
            isMystery: false,
            isIce: false,
            isBomb,
            isKeyColor,
            bombMovesLeft: state.mech.bombMovesLeft,
            colorblindMode: state.colorblindMode,
            sx: 1 + Math.sin(rawT * Math.PI) * 0.11,
            sy: 1 - Math.sin(rawT * Math.PI) * 0.08,
            mood: 'flying',
            now,
        });
    }

    if (state.dragGhost) {
        drawStylizedBall(
            ctx,
            state.dragGhost.x,
            state.dragGhost.y,
            state.dragGhost.radius * 1.12,
            state.dragGhost.colorId,
            state.ballPack,
            {
                isMystery: false,
                isIce: false,
                isBomb: state.dragGhost.isBomb,
                isKeyColor: state.dragGhost.isKeyColor,
                bombMovesLeft: state.mech.bombMovesLeft,
                colorblindMode: state.colorblindMode,
                liftedHalo: true,
                mood: 'excited',
                now,
            }
        );
    }

    fx.stepAndDraw(ctx, width, now, height);
    ctx.restore();
}

export function renderLobbyAmbientScene(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    theme: ThemeConfig,
    ballPack: BallPackConfig,
    tubeStyle: TubeStyleConfig,
    now: number
): void {
    drawCachedScenicBackdrop(ctx, width, height, theme);

    const tubeW = Math.min(54, Math.max(42, width * 0.13));
    const tubeH = tubeW * 3.02;
    const gap = Math.min(26, width * 0.062);
    const totalW = tubeW * 3 + gap * 2;
    const startX = (width - totalW) / 2;
    const baseY = Math.max(136, height * 0.26);
    const ballR = (tubeW - 10) / 2;

    const lobbyRects: TubeRect[] = [0, 1, 2].map(i => ({
        x: startX + i * (tubeW + gap),
        y: baseY + (i === 1 ? -10 : 4),
        width: tubeW,
        height: tubeH,
        ballRadius: ballR,
    }));

    drawFloatingPedestalShelf(ctx, [lobbyRects[0], lobbyRects[1], lobbyRects[2]], theme);

    const staticStacks = [
        [2, 2, 7],
        [3, 3, 3],
        [5, 5],
    ];

    const cycle = (now % 3400) / 3400;
    const movingRight = cycle < 0.5;
    const localP = movingRight ? cycle * 2 : (cycle - 0.5) * 2;
    const ease = 1 - Math.pow(1 - Math.min(1, localP * 1.25), 3);

    lobbyRects.forEach((rect, idx) => {
        ctx.save();
        ctx.globalAlpha = 0.94;
        traceTubePath(ctx, rect, tubeStyle.style);
        const gGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.width, rect.y);
        gGrad.addColorStop(0, 'rgba(255,255,255,0.2)');
        gGrad.addColorStop(0.3, theme.tubeGlass);
        gGrad.addColorStop(1, 'rgba(255,255,255,0.12)');
        ctx.fillStyle = gGrad;
        ctx.fill();

        ctx.strokeStyle = idx === 1 ? theme.accent : theme.tubeRim;
        ctx.lineWidth = idx === 1 ? 2.9 : 2.2;
        ctx.shadowColor = idx === 1 ? theme.accent : theme.tubeRim;
        ctx.shadowBlur = 0;
        ctx.stroke();
        ctx.shadowBlur = 0;

        const lipRx = tubeStyle.style === 'alchemy' ? rect.width * 0.42 : rect.width / 2 + 1.8;
        ctx.beginPath();
        ctx.ellipse(rect.x + rect.width / 2, rect.y + 5, lipRx, 4.2, 0, 0, Math.PI * 2);
        ctx.stroke();

        staticStacks[idx].forEach((cid, sIdx) => {
            const pos = getSlotCenter(rect, sIdx, false);
            drawStylizedBall(ctx, pos.x, pos.y, rect.ballRadius, cid, ballPack, {
                isMystery: false,
                isIce: false,
                isBomb: false,
                bombMovesLeft: 0,
                colorblindMode: false,
                now,
            });
        });

        drawTubeArchitectureOverlay(ctx, rect, tubeStyle.style, theme.accent, now);
        ctx.restore();
    });

    const fromRect = movingRight ? lobbyRects[0] : lobbyRects[2];
    const toRect = movingRight ? lobbyRects[2] : lobbyRects[0];
    const fromPos = getSlotCenter(fromRect, 3, true);
    const toPos = getSlotCenter(toRect, 2, true);
    const ctrlX = (fromPos.x + toPos.x) / 2;
    const ctrlY = baseY - 34;
    const inv = 1 - ease;
    const ax = inv * inv * fromPos.x + 2 * inv * ease * ctrlX + ease * ease * toPos.x;
    const ay = inv * inv * fromPos.y + 2 * inv * ease * ctrlY + ease * ease * toPos.y;

    ctx.save();
    ctx.globalAlpha = 0.96;
    drawStylizedBall(ctx, ax, ay, ballR, 7, ballPack, {
        isMystery: false,
        isIce: false,
        isBomb: false,
        bombMovesLeft: 0,
        colorblindMode: false,
        liftedHalo: true,
        now,
    });
    ctx.restore();

    const bottomFade = ctx.createLinearGradient(0, height * 0.5, 0, height);
    bottomFade.addColorStop(0, 'rgba(0,0,0,0)');
    bottomFade.addColorStop(0.55, `${theme.bgBottom}AA`);
    bottomFade.addColorStop(1, `${theme.bgBottom}F2`);
    ctx.fillStyle = bottomFade;
    ctx.fillRect(0, height * 0.5, width, height * 0.5);
}

/**
 * Interactive AAA Lab Showcase Banner (renders live selected Theme + Ball Pack + Tube Style!)
 */
export function renderLabHeroStage(
    canvas: HTMLCanvasElement,
    theme: ThemeConfig,
    ballPack: BallPackConfig,
    tubeStyle: TubeStyleConfig,
    now: number
): void {
    const w = 340;
    const h = 114;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
    }
    canvas.style.width = '100%';
    canvas.style.height = `${h}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    renderScenicWorldBackdrop(ctx, w, h, theme, now);

    const rects: TubeRect[] = [
        { x: 96, y: 18, width: 34, height: 76, ballRadius: 10 },
        { x: 153, y: 14, width: 34, height: 76, ballRadius: 10 },
        { x: 210, y: 18, width: 34, height: 76, ballRadius: 10 },
    ];
    drawFloatingPedestalShelf(ctx, rects, theme);

    const stacks = [
        [2, 2, 7],
        [3, 3, 3],
        [4, 5],
    ];

    rects.forEach((r, idx) => {
        ctx.save();
        traceTubePath(ctx, r, tubeStyle.style);
        ctx.fillStyle = theme.tubeGlass;
        ctx.fill();
        ctx.strokeStyle = idx === 1 ? theme.accent : theme.tubeRim;
        ctx.lineWidth = 2.1;
        ctx.shadowColor = idx === 1 ? theme.accent : theme.tubeRim;
        ctx.shadowBlur = 0;
        ctx.stroke();
        ctx.shadowBlur = 0;

        const lipRx = tubeStyle.style === 'alchemy' ? r.width * 0.42 : r.width / 2 + 1.2;
        ctx.beginPath();
        ctx.ellipse(r.x + r.width / 2, r.y + 5, lipRx, 3.2, 0, 0, Math.PI * 2);
        ctx.stroke();

        stacks[idx].forEach((cid, sIdx) => {
            const isHeroLifted = idx === 0 && sIdx === stacks[idx].length - 1;
            const p = getSlotCenter(r, sIdx, isHeroLifted);
            const bob = isHeroLifted ? Math.sin(now * 0.007) * 2.8 : 0;
            drawStylizedBall(ctx, p.x, p.y + bob, r.ballRadius, cid, ballPack, {
                isMystery: false,
                isIce: false,
                isBomb: false,
                bombMovesLeft: 0,
                colorblindMode: false,
                liftedHalo: isHeroLifted,
                mood: idx === 1 ? 'happy' : isHeroLifted ? 'excited' : 'idle',
                now,
            });
        });

        drawTubeArchitectureOverlay(ctx, r, tubeStyle.style, theme.accent, now);
        if (idx === 1) {
            drawSolvedTubeSeal(ctx, r, 3, tubeStyle.style, 0);
        }
        ctx.restore();
    });
}

export function renderLabPreviewCanvas(
    canvas: HTMLCanvasElement,
    kind: 'ball' | 'tube',
    config: BallPackConfig | TubeStyleConfig,
    theme: ThemeConfig
): void {
    const w = 140;
    const h = 68;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Velvet radial showcase spotlight behind preview item
    const spot = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.5);
    spot.addColorStop(0, `${theme.accent}28`);
    spot.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, w, h);

    if (kind === 'ball') {
        const pack = config as BallPackConfig;
        const sampleColors = [1, 2, 4, 7];
        sampleColors.forEach((cid, idx) => {
            drawStylizedBall(ctx, 22 + idx * 32, 34, 13.5, cid, pack, {
                isMystery: false,
                isIce: false,
                isBomb: false,
                bombMovesLeft: 0,
                colorblindMode: false,
                mood: idx === 1 ? 'excited' : idx === 3 ? 'happy' : 'idle',
                now: 500,
            });
        });
    } else {
        const styleCfg = config as TubeStyleConfig;
        const previewRect: TubeRect = { x: 52, y: 10, width: 36, height: 52, ballRadius: 10 };
        let stroke = theme.tubeRim;
        if (styleCfg.style === 'gold') stroke = '#FFD166';
        else if (styleCfg.style === 'cyber') stroke = '#3DF0FF';
        else if (styleCfg.style === 'prism') stroke = '#E0FBFC';
        else if (styleCfg.style === 'obsidian') stroke = '#94A3B8';
        else if (styleCfg.style === 'plasma') stroke = '#FF5AF1';
        else if (styleCfg.style === 'alchemy') stroke = '#F4C16D';
        else if (styleCfg.style === 'bamboo') stroke = '#74F2B3';

        ctx.save();
        traceTubePath(ctx, previewRect, styleCfg.style);
        ctx.fillStyle = styleCfg.style === 'obsidian' ? 'rgba(15,23,42,0.75)' : styleCfg.style === 'bamboo' ? 'rgba(30,90,62,0.38)' : 'rgba(255,255,255,0.13)';
        ctx.fill();
        ctx.shadowColor = stroke;
        ctx.shadowBlur = 0;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.shadowBlur = 0;

        const lipRx = styleCfg.style === 'alchemy' ? previewRect.width * 0.42 : previewRect.width / 2 + 1.2;
        ctx.beginPath();
        ctx.ellipse(previewRect.x + previewRect.width / 2, previewRect.y + 5, lipRx, 3.2, 0, 0, Math.PI * 2);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        const defaultPack: BallPackConfig = { id: 'glossy_3d', name: '', subtitle: '', rarity: 'STARTER', category: 'orb', cost: 0, style: 'glossy' };
        drawStylizedBall(ctx, 70, 48, 9.2, 4, defaultPack, {
            isMystery: false, isIce: false, isBomb: false, bombMovesLeft: 0, colorblindMode: false, now: 0,
        });
        drawStylizedBall(ctx, 70, 29, 9.2, 2, defaultPack, {
            isMystery: false, isIce: false, isBomb: false, bombMovesLeft: 0, colorblindMode: false, now: 0,
        });
        drawTubeArchitectureOverlay(ctx, previewRect, styleCfg.style, '#3DF0FF', 500);
        ctx.restore();
    }
}

export function renderThemePreviewCanvas(canvas: HTMLCanvasElement, theme: ThemeConfig): void {
    const w = 140;
    const h = 68;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(0, 0, w, h, 10) : ctx.rect(0, 0, w, h);
    ctx.clip();

    renderScenicWorldBackdrop(ctx, w, h, theme, 2400);

    const pack: BallPackConfig = { id: 'glossy_3d', name: '', subtitle: '', rarity: 'STARTER', category: 'orb', cost: 0, style: 'glossy' };
    const t1: TubeRect = { x: 40, y: 12, width: 22, height: 42, ballRadius: 7 };
    const t2: TubeRect = { x: 78, y: 12, width: 22, height: 42, ballRadius: 7 };
    drawFloatingPedestalShelf(ctx, [t1, t2], theme);

    [t1, t2].forEach((r, idx) => {
        ctx.save();
        traceTubePath(ctx, r, 'glass');
        ctx.fillStyle = theme.tubeGlass;
        ctx.fill();
        ctx.strokeStyle = theme.tubeRim;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        drawStylizedBall(ctx, r.x + r.width / 2, r.y + r.height - 9, 6.5, idx === 0 ? 2 : 7, pack, {
            isMystery: false, isIce: false, isBomb: false, bombMovesLeft: 0, colorblindMode: false, now: 0,
        });
        drawStylizedBall(ctx, r.x + r.width / 2, r.y + r.height - 22, 6.5, idx === 0 ? 3 : 5, pack, {
            isMystery: false, isIce: false, isBomb: false, bombMovesLeft: 0, colorblindMode: false, now: 0,
        });
        ctx.restore();
    });
    ctx.restore();
}
