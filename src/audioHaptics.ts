const SOUND_KEY = 'bse_sound_v2';
const HAPTICS_KEY = 'bse_haptics_v2';

type WebkitWindow = Window & {
    webkitAudioContext?: typeof AudioContext;
};

/**
 * Studio-Grade Procedural ASMR Audio Engine:
 * Layered Crystal-Glass Bell + Warm Wooden Marimba + Sub-Bass Thump + Soft Echo Tail.
 * Zero external audio assets needed (0 KB bundle bloat, 100% offline).
 */
class ProceduralAudioHaptics {
    private ctx: AudioContext | null = null;
    private masterBus: GainNode | null = null;
    private delaySend: GainNode | null = null;
    private soundEnabled: boolean = true;
    private hapticsEnabled: boolean = true;

    constructor() {
        try {
            const s = localStorage.getItem(SOUND_KEY);
            const h = localStorage.getItem(HAPTICS_KEY);
            if (s !== null) this.soundEnabled = s === '1';
            if (h !== null) this.hapticsEnabled = h === '1';
        } catch {
            // ignore storage errors
        }
    }

    public isSoundEnabled(): boolean {
        return this.soundEnabled;
    }

    public isHapticsEnabled(): boolean {
        return this.hapticsEnabled;
    }

    public toggleSound(): boolean {
        this.soundEnabled = !this.soundEnabled;
        try {
            localStorage.setItem(SOUND_KEY, this.soundEnabled ? '1' : '0');
        } catch {
            // ignore
        }
        if (this.soundEnabled) this.playClick();
        return this.soundEnabled;
    }

    public toggleHaptics(): boolean {
        this.hapticsEnabled = !this.hapticsEnabled;
        try {
            localStorage.setItem(HAPTICS_KEY, this.hapticsEnabled ? '1' : '0');
        } catch {
            // ignore
        }
        if (this.hapticsEnabled) this.vibrate(14);
        return this.hapticsEnabled;
    }

    private ensureContext(): AudioContext | null {
        if (!this.soundEnabled || typeof window === 'undefined') return null;
        if (!this.ctx) {
            const Ctx = window.AudioContext || (window as WebkitWindow).webkitAudioContext;
            if (!Ctx) return null;
            this.ctx = new Ctx();

            // Warm master limiter + studio glass-room echo tail
            const master = this.ctx.createGain();
            master.gain.value = 0.88;
            master.connect(this.ctx.destination);
            this.masterBus = master;

            const delay = this.ctx.createDelay(0.5);
            delay.delayTime.value = 0.135;
            const feedback = this.ctx.createGain();
            feedback.gain.value = 0.24;
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 2600;
            const send = this.ctx.createGain();
            send.gain.value = 0.26;

            send.connect(delay);
            delay.connect(filter);
            filter.connect(master);
            filter.connect(feedback);
            feedback.connect(delay);
            this.delaySend = send;
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    }

    public vibrate(pattern: number | number[]): void {
        if (!this.hapticsEnabled) return;
        try {
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                navigator.vibrate(pattern);
            }
        } catch {
            // ignore unsupported devices
        }
    }

    private playTone(
        freqStart: number,
        freqEnd: number,
        durationSec: number,
        volume: number,
        type: OscillatorType = 'sine',
        delaySec: number = 0,
        withReverb: boolean = true
    ): void {
        const ctx = this.ensureContext();
        if (!ctx || !this.masterBus) return;

        const now = ctx.currentTime + delaySec;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, now);
        if (freqEnd !== freqStart) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
        }

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(volume, now + 0.009);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

        osc.connect(gain);
        gain.connect(this.masterBus);
        if (withReverb && this.delaySend) {
            gain.connect(this.delaySend);
        }

        osc.start(now);
        osc.stop(now + durationSec + 0.025);
    }

    private playCrystalMarimba(freq: number, volume: number = 0.16, delaySec: number = 0): void {
        // Fundamental warm wooden body + 2x crystal overtone + 3.98x glass shimmer
        this.playTone(freq, freq * 1.008, 0.21, volume, 'sine', delaySec, true);
        this.playTone(freq * 2, freq * 2.01, 0.12, volume * 0.42, 'triangle', delaySec, true);
        this.playTone(freq * 3.98, freq * 3.95, 0.065, volume * 0.18, 'sine', delaySec, false);
    }

    public playPickup(): void {
        // Tactile glass-pop suction lift
        this.playTone(460, 820, 0.075, 0.15, 'sine', 0, false);
        this.playTone(1180, 1520, 0.048, 0.065, 'triangle', 0.01, true);
        this.vibrate(10);
    }

    public playDrop(comboCount: number = 1): void {
        // Pentatonic ascending studio marimba + tactile velvet bass pop
        const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];
        const note = pentatonic[Math.min(pentatonic.length - 1, Math.max(0, comboCount - 1))];

        this.playCrystalMarimba(note, 0.17, 0);
        // Satisfying tactile glass bottom thud
        this.playTone(175, 72, 0.08, 0.14, 'sine', 0, false);
        this.vibrate(comboCount >= 3 ? [12, 16, 12] : 15);
    }

    public playMagnetBeam(): void {
        // Sci-fi harmonic magnetic pull swell + crystal lock
        this.playTone(260, 920, 0.36, 0.15, 'sine', 0, true);
        this.playTone(390, 1380, 0.34, 0.08, 'triangle', 0.03, true);
        this.playCrystalMarimba(1046.5, 0.16, 0.24);
        this.vibrate([16, 18, 22, 24]);
    }

    public playCoinTick(step: number = 0): void {
        const base = 1380 + Math.min(step, 8) * 80;
        this.playTone(base, base * 1.28, 0.08, 0.09, 'sine', 0, true);
        this.playTone(base * 2, base * 2.02, 0.05, 0.04, 'triangle', 0.012, false);
    }

    public playPraiseChime(tier: 1 | 2 | 3): void {
        const base = tier === 3 ? 783.99 : tier === 2 ? 659.25 : 523.25;
        const ratios = [1, 1.25, 1.5, 2];
        ratios.forEach((r, idx) => {
            this.playCrystalMarimba(base * r, 0.13, idx * 0.046);
        });
        this.vibrate(tier >= 2 ? [16, 22, 24] : 18);
    }

    public playTubeComplete(): void {
        // Sparkling Royal-Match style harp arpeggio
        const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        chord.forEach((f, idx) => {
            this.playCrystalMarimba(f, 0.15, idx * 0.048);
        });
        this.vibrate([18, 26, 28]);
    }

    public playVaultUnlock(): void {
        const notes = [440, 554.37, 659.25, 880, 1108.73, 1318.51];
        notes.forEach((f, idx) => {
            this.playCrystalMarimba(f, 0.14, idx * 0.05);
        });
        this.vibrate([22, 26, 36]);
    }

    public playIceBreak(): void {
        this.playTone(2200, 680, 0.11, 0.13, 'sawtooth', 0, true);
        this.playTone(2900, 1100, 0.085, 0.09, 'triangle', 0.025, true);
        this.playCrystalMarimba(1567.98, 0.12, 0.04);
        this.vibrate([22, 20, 18]);
    }

    public playMysteryReveal(): void {
        this.playCrystalMarimba(783.99, 0.12, 0);
        this.playCrystalMarimba(1174.66, 0.11, 0.045);
        this.vibrate(12);
    }

    public playError(): void {
        this.playTone(215, 125, 0.12, 0.14, 'triangle', 0, false);
        this.vibrate([15, 25, 15]);
    }

    public playClick(): void {
        this.playTone(760, 580, 0.048, 0.095, 'sine', 0, false);
        this.vibrate(8);
    }

    public playWin(isBoss: boolean = false): void {
        const notes = isBoss
            ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0]
            : [523.25, 659.25, 783.99, 1046.5, 1318.51];
        notes.forEach((n, idx) => {
            this.playCrystalMarimba(n, 0.16, idx * 0.068);
        });
        this.vibrate([25, 38, 25, 38, 55]);
    }
}

export const audioHaptics = new ProceduralAudioHaptics();
