export type IconName =
    | 'logo'
    | 'coin'
    | 'home'
    | 'levels'
    | 'daily'
    | 'lab'
    | 'settings'
    | 'restart'
    | 'undo'
    | 'hint'
    | 'addTube'
    | 'magnet'
    | 'wheel'
    | 'quest'
    | 'users'
    | 'trophy'
    | 'crown'
    | 'chest'
    | 'star'
    | 'starEmpty'
    | 'lock'
    | 'key'
    | 'flame'
    | 'share'
    | 'video'
    | 'bolt'
    | 'check'
    | 'shield'
    | 'award'
    | 'mystery'
    | 'ice'
    | 'portal'
    | 'bomb';

const SVG_MAP: Record<IconName, string> = {
    logo: `<svg viewBox="0 0 64 64" fill="none"><defs><linearGradient id="lg1" x1="0" y1="0" x2="64" y2="64"><stop stop-color="#3DF0FF"/><stop offset="0.55" stop-color="#9B5CFF"/><stop offset="1" stop-color="#FFE066"/></linearGradient></defs><rect x="20" y="10" width="24" height="46" rx="12" fill="rgba(255,255,255,0.1)" stroke="url(#lg1)" stroke-width="3.2"/><ellipse cx="32" cy="11" rx="13" ry="3.5" stroke="#3DF0FF" stroke-width="2.5"/><circle cx="32" cy="44" r="7.2" fill="#FF3B9A"/><circle cx="30" cy="41.8" r="2.2" fill="rgba(255,255,255,0.65)"/><circle cx="32" cy="29" r="7.2" fill="#FFD000"/><circle cx="30" cy="26.8" r="2.2" fill="rgba(255,255,255,0.65)"/><circle cx="32" cy="5.5" r="4.5" fill="#3DF0FF"/><path d="M49 16l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5z" fill="#FFE066"/></svg>`,
    coin: `<svg viewBox="0 0 24 24" fill="none"><defs><radialGradient id="cg1" cx="35%" cy="30%" r="70%"><stop stop-color="#FFF4A3"/><stop offset="0.55" stop-color="#FFC400"/><stop offset="1" stop-color="#C97A00"/></radialGradient></defs><circle cx="12" cy="12" r="10" fill="url(#cg1)" stroke="#FFF0A8" stroke-width="1.4"/><circle cx="12" cy="12" r="7" stroke="#9E5E00" stroke-width="1.2" stroke-opacity="0.55"/><path d="M12 7.5v9M14.3 9.7c0-1-1-1.7-2.3-1.7s-2.3.7-2.3 1.7c0 2.1 4.6 1.2 4.6 3.5 0 1.1-1 1.8-2.3 1.8s-2.3-.7-2.3-1.8" stroke="#6E3D00" stroke-width="1.6" stroke-linecap="round"/></svg>`,
    home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5.5 9.5V20a1 1 0 001 1h4v-5.5h3V21h4a1 1 0 001-1V9.5"/></svg>`,
    levels: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>`,
    daily: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a13.5 13.5 0 010 18M12 3a13.5 13.5 0 000 18"/></svg>`,
    lab: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v5.5L4.8 18a2.2 2.2 0 001.9 3.3h10.6a2.2 2.2 0 001.9-3.3L14 8.5V3"/><path d="M7.5 15h9"/></svg>`,
    settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33h.08a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82v.08a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>`,
    restart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 103-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
    undo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/></svg>`,
    hint: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4"/><path d="M12 2a7 7 0 00-4 12.7V16h8v-1.3A7 7 0 0012 2z"/><path d="M12 6v3M9.5 8.5l2.5 1.5 2.5-1.5"/></svg>`,
    addTube: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h6v12a3 3 0 01-6 0V4z"/><path d="M6 4h8"/><path d="M18 9v6M15 12h6"/></svg>`,
    magnet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4v8a6 6 0 0012 0V4"/><path d="M6 8h3M15 8h3"/><path d="M4.5 4h4v4h-4zM15.5 4h4v4h-4z" fill="currentColor" fill-opacity="0.35"/></svg>`,
    users: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2"/><circle cx="9.5" cy="7" r="4"/><path d="M22 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>`,
    trophy: `<svg viewBox="0 0 24 24" fill="none"><defs><linearGradient id="tg1" x1="0" y1="0" x2="24" y2="24"><stop stop-color="#FFF2A6"/><stop offset="0.5" stop-color="#FFB703"/><stop offset="1" stop-color="#D97706"/></linearGradient></defs><path d="M6 4h12v5a6 6 0 01-12 0V4z" fill="url(#tg1)" stroke="#FFF5C0" stroke-width="1.3"/><path d="M6 6H3v2a3 3 0 003 3M18 6h3v2a3 3 0 01-3 3" stroke="#FFD166" stroke-width="1.8" stroke-linecap="round"/><path d="M12 15v4M8 21h8l-1-2H9l-1 2z" fill="#FFB703" stroke="#FFF2A6" stroke-width="1.2"/></svg>`,
    crown: `<svg viewBox="0 0 24 24" fill="none"><path d="M3 18L5 7l5 4 2-6 2 6 5-4 2 11H3z" fill="#FFC400" stroke="#FFF3B0" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
    chest: `<svg viewBox="0 0 64 64" fill="none"><defs><linearGradient id="chWood" x1="0" y1="18" x2="0" y2="56"><stop stop-color="#C96F1C"/><stop offset="0.5" stop-color="#8C3E0A"/><stop offset="1" stop-color="#4D1E04"/></linearGradient><linearGradient id="chGold" x1="0" y1="10" x2="64" y2="56"><stop stop-color="#FFF4B0"/><stop offset="0.48" stop-color="#FFB703"/><stop offset="1" stop-color="#B86200"/></linearGradient></defs><ellipse cx="32" cy="56" rx="23" ry="4.5" fill="rgba(0,0,0,0.42)"/><path d="M10 26C10 17 17 12 32 12C47 12 54 17 54 26V31H10V26Z" fill="url(#chWood)" stroke="url(#chGold)" stroke-width="3"/><rect x="10" y="30" width="44" height="23" rx="6" fill="url(#chWood)" stroke="url(#chGold)" stroke-width="3"/><path d="M18 14V52M46 14V52" stroke="url(#chGold)" stroke-width="4.2"/><rect x="9" y="27" width="46" height="6.5" rx="2" fill="url(#chGold)"/><rect x="25.5" y="25" width="13" height="14" rx="3.5" fill="url(#chGold)" stroke="#6B3400" stroke-width="1.8"/><circle cx="32" cy="31.5" r="3.4" fill="#3DF0FF" stroke="#FFFFFF" stroke-width="1.2"/><path d="M17 19C22 15.5 28 15 35 15.5" stroke="rgba(255,255,255,0.48)" stroke-width="2.5" stroke-linecap="round"/><path d="M51 9l2 4 4 2-4 2-2 4-2-4-4-2 4-2 2-4z" fill="#FFF3A8"/></svg>`,
    wheel: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" fill="#2A1666" stroke="#FFE066" stroke-width="2"/><path d="M12 2.5V21.5M2.5 12H21.5M5.3 5.3L18.7 18.7M18.7 5.3L5.3 18.7" stroke="#FFE066" stroke-width="1.4" stroke-opacity="0.8"/><circle cx="12" cy="12" r="3.2" fill="#FF3B8D" stroke="#FFF4B0" stroke-width="1.5"/><path d="M12 1L14.2 4.5H9.8L12 1Z" fill="#52FFA8"/></svg>`,
    quest: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>`,
    star: `<svg viewBox="0 0 24 24" fill="#FFD000"><path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3 6.2 20.4l1.1-6.5L2.6 9.3l6.5-.9L12 2.5z" stroke="#FFF3B0" stroke-width="1.2" stroke-linejoin="round"/></svg>`,
    starEmpty: `<svg viewBox="0 0 24 24" fill="rgba(255,255,255,0.12)"><path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3 6.2 20.4l1.1-6.5L2.6 9.3l6.5-.9L12 2.5z" stroke="rgba(255,255,255,0.3)" stroke-width="1.2" stroke-linejoin="round"/></svg>`,
    lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 018 0v4"/></svg>`,
    key: `<svg viewBox="0 0 24 24" fill="none" stroke="#FFE066" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3M21 12v2"/></svg>`,
    flame: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 2c.5 3.5-2 5.5-2 8.5 0 1.4 1 2.5 2 2.5s2.5-1 2.5-3c1.8 1.5 3.5 4 3.5 6.8A6 6 0 116 16.5C6 12.2 9.5 8.5 12 2z" fill="#FF8C24" stroke="#FFE066" stroke-width="1.3"/></svg>`,
    share: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>`,
    video: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M10 9l5 3-5 3V9z" fill="currentColor"/></svg>`,
    bolt: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V7l8-4z"/></svg>`,
    award: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="6"/><path d="M8.5 14l-1.5 7 5-3 5 3-1.5-7"/></svg>`,
    mystery: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 015 .8c0 1.7-2.5 2-2.5 3.7"/><circle cx="12" cy="17.2" r="0.9" fill="currentColor"/></svg>`,
    ice: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"/></svg>`,
    portal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>`,
    bomb: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="11" cy="14" r="7"/><path d="M15.5 9.5l2.5-2.5M18 4l2 2M20 7l1 1"/></svg>`,
};

export function svgIcon(name: IconName, size: number = 18, extraStyle: string = ''): string {
    const raw = SVG_MAP[name] || SVG_MAP.bolt;
    return `<span style="display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;flex-shrink:0;vertical-align:middle;${extraStyle}">${raw.replace('<svg ', `<svg width="${size}" height="${size}" `)}</span>`;
}
