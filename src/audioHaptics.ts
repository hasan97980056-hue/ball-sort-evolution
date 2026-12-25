const SOUND_KEY = 'bse_sound_v2';
const HAPTICS_KEY = 'bse_haptics_v2';

type WebkitWindow = Window & {
    webkitAudioContext?: typeof AudioContext;
};

class ProceduralAudioHaptics {
    private ctx: AudioContext | null = null;
    private soundEnabled: boolean = true;
    private hapticsEnabled: boolean = true;

    constructor() {
        try {
            const s = localStorage.getItem(SOUND_KEY);
            const h = localStorage.getItem(HAPTICS_KEY);
            if (s !== null) this.soundEnabled = s === '1';
            if (h !== null) this.hapticsEnabled = h === '1';
        } catch {
            // ignore storage errors in restricted environments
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
        delaySec: number = 0
    ): void {
        const ctx = this.ensureContext();
        if (!ctx) return;

        const now = ctx.currentTime + delaySec;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, now);
        if (freqEnd !== freqStart) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
        }

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(volume, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + durationSec + 0.02);
    }

    public playPickup(): void {
        this.playTone(520, 740, 0.075, 0.14, 'sine');
        this.playTone(1040, 1240, 0.045, 0.05, 'triangle');
        this.vibrate(10);
    }

    public playDrop(comboCount: number = 1): void {
        // Pentatonic scale ASMR rise (C5, D5, E5, G5, A5, C6, D6, E6)
        const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
        const note = scale[Math.min(scale.length - 1, Math.max(0, comboCount - 1))];

        // Soft glass clink + tactile bass thump
        this.playTone(note, note * 1.03, 0.14, 0.16, 'sine');
        this.playTone(note * 2, note * 2.02, 0.08, 0.05, 'triangle');
        this.playTone(150, 78, 0.07, 0.11, 'sine');
        this.vibrate(comboCount >= 3 ? [12, 18, 12] : 16);
    }

    public playTubeComplete(): void {
        const chord = [523.25, 659.25, 783.99, 1046.5];
        chord.forEach((f, idx) => {
            this.playTone(f, f * 1.01, 0.24, 0.14, 'triangle', idx * 0.055);
        });
        this.vibrate([18, 30, 26]);
    }

    public playIceBreak(): void {
        this.playTone(1850, 620, 0.12, 0.13, 'sawtooth');
        this.playTone(2400, 980, 0.09, 0.09, 'triangle', 0.03);
        this.vibrate([22, 20, 18]);
    }

    public playMysteryReveal(): void {
        this.playTone(620, 980, 0.11, 0.1, 'sine');
        this.vibrate(12);
    }

    public playError(): void {
        this.playTone(210, 135, 0.11, 0.14, 'triangle');
        this.vibrate([15, 25, 15]);
    }

    public playClick(): void {
        this.playTone(680, 520, 0.045, 0.09, 'sine');
        this.vibrate(8);
    }

    public playWin(isBoss: boolean = false): void {
        const notes = isBoss
            ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
            : [523.25, 659.25, 783.99, 1046.5, 1318.51];
        notes.forEach((n, idx) => {
            this.playTone(n, n * 1.015, 0.34, 0.16, 'sine', idx * 0.075);
            this.playTone(n * 1.5, n * 1.5, 0.22, 0.05, 'triangle', idx * 0.075);
        });
        this.vibrate([25, 40, 25, 40, 55]);
    }
}

export const audioHaptics = new ProceduralAudioHaptics();
