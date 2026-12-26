const GUARD_PREFIX = 'bse1:';
const SALT = 'com.hasan.ballsort::v10::evo_guard_9x4k';

function dualHash(input: string): string {
    let h1 = 2166136261 >>> 0;
    let h2 = 3735928559 >>> 0;
    const full = `${SALT}|${input}|${input.length}`;
    for (let i = 0; i < full.length; i++) {
        const ch = full.charCodeAt(i);
        h1 ^= ch;
        h1 = Math.imul(h1, 16777619) >>> 0;
        h2 = Math.imul(h2 ^ ch, 2246822519) >>> 0;
        h2 = ((h2 << 13) | (h2 >>> 19)) >>> 0;
    }
    return `${h1.toString(36)}_${h2.toString(36)}`;
}

function xorHexEncode(plain: string): string {
    let out = '';
    for (let i = 0; i < plain.length; i++) {
        const code = plain.charCodeAt(i) ^ SALT.charCodeAt(i % SALT.length) ^ ((i * 31) & 0xff);
        out += code.toString(16).padStart(4, '0');
    }
    return out;
}

function xorHexDecode(hex: string): string | null {
    if (hex.length === 0 || hex.length % 4 !== 0) return null;
    let out = '';
    for (let i = 0; i < hex.length; i += 4) {
        const val = parseInt(hex.slice(i, i + 4), 16);
        if (Number.isNaN(val)) return null;
        const idx = i / 4;
        const code = val ^ SALT.charCodeAt(idx % SALT.length) ^ ((idx * 31) & 0xff);
        out += String.fromCharCode(code);
    }
    return out;
}

export function encodeSignedPayload(data: unknown): string {
    const json = JSON.stringify(data);
    const body = xorHexEncode(json);
    const sig = dualHash(json);
    return `${GUARD_PREFIX}${sig}:${body}`;
}

export function decodeSignedPayload<T>(raw: string | null): { ok: boolean; data: T | null; legacyMigrated: boolean } {
    if (!raw) return { ok: false, data: null, legacyMigrated: false };

    if (raw.startsWith(GUARD_PREFIX)) {
        const rest = raw.slice(GUARD_PREFIX.length);
        const sep = rest.indexOf(':');
        if (sep <= 0) return { ok: false, data: null, legacyMigrated: false };
        const sig = rest.slice(0, sep);
        const body = rest.slice(sep + 1);
        const decoded = xorHexDecode(body);
        if (!decoded || dualHash(decoded) !== sig) {
            return { ok: false, data: null, legacyMigrated: false };
        }
        try {
            return { ok: true, data: JSON.parse(decoded) as T, legacyMigrated: false };
        } catch {
            return { ok: false, data: null, legacyMigrated: false };
        }
    }

    if (raw.trim().startsWith('{')) {
        try {
            return { ok: true, data: JSON.parse(raw) as T, legacyMigrated: true };
        } catch {
            return { ok: false, data: null, legacyMigrated: false };
        }
    }

    return { ok: false, data: null, legacyMigrated: false };
}
