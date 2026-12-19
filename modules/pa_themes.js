// Pocket Artbook v1.0.0-beta — Curated Themes & Vector SVG Icons
// Strict rules: zero emojis, explicit width/height on every SVG, 6px-10px corners only.

export const PA_THEMES = [
    { id: 'dore', name: 'Гравюра Доре (Уголь и золото)', pill: 'Доре', color: '#c5a167', light: false },
    { id: 'tavern', name: 'Тема Таверны (Авто-наследование)', pill: 'Таверна', color: '#9ea8b8', light: false },
    { id: 'velvet', name: 'Полуночный Бархат', pill: 'Бархат', color: '#c06878', light: false },
    { id: 'krakoa', name: 'Люди Икс: Кракоа', pill: 'Кракоа', color: '#62a38d', light: false },
    { id: 'abyss', name: 'Океаническая Бездна', pill: 'Бездна', color: '#63a0b5', light: false },
    { id: 'cyber', name: 'Тихая Сталь', pill: 'Сталь', color: '#689cc2', light: false },
    { id: 'demonic', name: 'Демонический Гримуар', pill: 'Гримуар', color: '#b4545f', light: false },
    { id: 'apothecary', name: 'Изумрудный Гербарий', pill: 'Гербарий', color: '#5e997e', light: false },
    { id: 'calm', name: 'Бумага и Шалфей (Светлая)', pill: 'Бумага', color: '#4d7360', light: true },
    { id: 'scroll', name: 'Средневековый Свиток (Светлая)', pill: 'Свиток', color: '#8c383e', light: true },
    { id: 'rose', name: 'Розовый Кварц (Светлая)', pill: 'Кварц', color: '#9e536b', light: true },
    { id: 'olympus', name: 'Мрамор и Золото (Светлая)', pill: 'Мрамор', color: '#8f6c2e', light: true },
];

export const PA_ICONS = {
    artbook: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="M13.5 8h4.5M13.5 12h4.5M13.5 16h2.5"/></svg>`,
    gear: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    close: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>`,
    terminal: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><polyline points="7.5,9.5 10.5,12 7.5,14.5"/><line x1="12.5" y1="14.5" x2="16.5" y2="14.5"/></svg>`,
    home: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/></svg>`,
    pen: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`,
    cards: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="7" height="12" rx="1.5"/><rect x="13" y="4" width="7" height="12" rx="1.5"/><path d="M7 20h10"/></svg>`,
    spark: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/></svg>`,
    comic: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="11.5" x2="21" y2="11.5"/><line x1="12.5" y1="3" x2="11" y2="11.5"/><line x1="9.5" y1="11.5" x2="11" y2="21"/></svg>`,
    sheet: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="9.5" r="2.2"/><path d="M5.5 16.5c0-1.7 1.3-2.8 3-2.8s3 1.1 3 2.8"/><line x1="14" y1="8" x2="18.5" y2="8"/><line x1="14" y1="12" x2="18.5" y2="12"/><line x1="14" y1="16" x2="17" y2="16"/></svg>`,
    brush: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18.4 3.6a2.1 2.1 0 0 1 3 3L11.5 16.5l-4 1 1-4L18.4 3.6z"/><path d="M4 20c1.4 0 2.7-.5 3.4-1.6.5-.8.4-1.8-.3-2.5-.7-.7-1.7-.8-2.5-.3C3.5 16.3 3 17.6 3 19c0 .6.4 1 1 1z"/></svg>`,
    sliders: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>`,
    image: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>`,
    chevRight: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>`,
    chevLeft: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>`,
    expand: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>`,
    save: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17,21 17,13 7,13 7,21"/><polyline points="7,3 7,8 15,8"/></svg>`,
    refresh: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><polyline points="21,3 21,8 16,8"/></svg>`,
    trash: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>`,
    upload: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17,8 12,3 7,8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
    plus: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
    jump: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7"/><polyline points="8 7 17 7 17 16"/></svg>`,
    spinner: `<svg class="pa-spin" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 2a10 10 0 0 1 10 10"/><path d="M12 22a10 10 0 0 1-10-10" opacity="0.28"/></svg>`,
};

export const PA_FULL_CSS = `
#pa-dialog, #pa-lightbox {
    position: fixed;
    inset: 0;
    padding: 0;
    margin: 0;
    border: none;
    background: transparent;
    max-width: 100vw;
    max-height: 100dvh;
    width: 100vw;
    height: 100dvh;
    z-index: 2147483582;
}
#pa-dialog::backdrop, #pa-lightbox::backdrop {
    background: rgba(8, 8, 10, 0.85);
}
#pa-dialog[open], #pa-lightbox[open] {
    display: flex;
    align-items: stretch;
    justify-content: center;
}
@media (min-width: 760px) {
    #pa-dialog[open] {
        align-items: center;
        padding: 18px;
    }
}

#pa-window {
    color-scheme: dark;
    --pa-bg: #151416;
    --pa-surface: #1b1a1d;
    --pa-surface-2: #222024;
    --pa-field: #171619;
    --pa-text: #ede8df;
    --pa-muted: #9a9389;
    --pa-subtle: #78726a;
    --pa-line: rgba(235, 224, 205, 0.09);
    --pa-line-strong: rgba(235, 224, 205, 0.17);
    --pa-accent: #c5a167;
    --pa-accent-soft: rgba(197, 161, 103, 0.13);
    --pa-accent-line: rgba(197, 161, 103, 0.36);
    --pa-nav-active: rgba(197, 161, 103, 0.13);
    --pa-btn-fg: #151310;
    --pa-danger: #cf6b63;
    --pa-serif: Georgia, 'Times New Roman', serif;
    --pa-sans: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    --pa-mono: ui-monospace, 'SFMono-Regular', Menlo, monospace;

    position: relative;
    width: 100%;
    height: 100dvh;
    max-height: 100dvh;
    display: flex;
    flex-direction: column;
    background: linear-gradient(var(--pa-bg), var(--pa-bg)), #131317;
    color: var(--pa-text) !important;
    font-family: var(--pa-sans);
    font-size: 14px;
    line-height: 1.45;
    overflow: hidden;
    box-sizing: border-box;
    contain: layout paint style;
    text-shadow: none !important;
}
:where(#pa-window *, #pa-window *::before, #pa-window *::after) {
    box-sizing: border-box;
    text-shadow: none;
}
:where(#pa-window button) {
    cursor: pointer;
    touch-action: manipulation;
    background: none;
    border: none;
    padding: 0;
    font: inherit;
    color: var(--pa-text);
}
:where(#pa-window button:disabled) {
    opacity: 0.48;
    cursor: default;
}
@media (min-width: 760px) {
    #pa-window {
        max-width: 468px;
        height: 90dvh;
        max-height: 890px;
        border: 1px solid var(--pa-accent-line);
        border-radius: 10px;
        box-shadow: 0 24px 70px rgba(0, 0, 0, 0.72);
    }
}

/* THEMES */
#pa-window.pa-theme-tavern {
    color-scheme: dark;
    --pa-bg: color-mix(in srgb, var(--SmartThemeBlurTintColor, #14171d) 55%, #131418);
    --pa-surface: color-mix(in srgb, var(--SmartThemeBlurTintColor, #1c2028) 45%, #1b1c22);
    --pa-surface-2: color-mix(in srgb, var(--SmartThemeBlurTintColor, #242934) 40%, #24262f);
    --pa-field: color-mix(in srgb, var(--SmartThemeBlurTintColor, #12151b) 50%, #15161b);
    --pa-text: color-mix(in srgb, var(--SmartThemeBodyColor, #ebe8e1) 90%, #f0ede6);
    --pa-muted: color-mix(in srgb, var(--SmartThemeBodyColor, #ebe8e1) 58%, #9a968e);
    --pa-subtle: color-mix(in srgb, var(--SmartThemeBodyColor, #ebe8e1) 42%, #76726c);
    --pa-accent: color-mix(in srgb, var(--SmartThemeQuoteColor, #c5a167) 72%, #c2a06b);
    --pa-accent-soft: color-mix(in srgb, var(--pa-accent) 14%, transparent);
    --pa-accent-line: color-mix(in srgb, var(--pa-accent) 38%, transparent);
    --pa-nav-active: color-mix(in srgb, var(--pa-accent) 13%, transparent);
    --pa-line: rgba(225, 228, 236, 0.09);
    --pa-line-strong: rgba(225, 228, 236, 0.17);
    --pa-btn-fg: #141310;
}
#pa-window.pa-theme-velvet {
    color-scheme: dark;
    --pa-bg: #161014; --pa-surface: #1e161b; --pa-surface-2: #271d23; --pa-field: #181216;
    --pa-text: #f0e7ea; --pa-muted: #a6929a; --pa-subtle: #826e76;
    --pa-line: rgba(240, 210, 220, 0.09); --pa-line-strong: rgba(240, 210, 220, 0.17);
    --pa-accent: #c06878; --pa-accent-soft: rgba(192, 104, 120, 0.15); --pa-accent-line: rgba(192, 104, 120, 0.38);
    --pa-nav-active: rgba(192, 104, 120, 0.14); --pa-btn-fg: #fff7f8;
}
#pa-window.pa-theme-krakoa {
    color-scheme: dark;
    --pa-bg: #111614; --pa-surface: #171e1b; --pa-surface-2: #1f2824; --pa-field: #131916;
    --pa-text: #e8eee9; --pa-muted: #93a69d; --pa-subtle: #6e8077;
    --pa-line: rgba(210, 235, 222, 0.09); --pa-line-strong: rgba(210, 235, 222, 0.17);
    --pa-accent: #62a38d; --pa-accent-soft: rgba(98, 163, 141, 0.14); --pa-accent-line: rgba(98, 163, 141, 0.36);
    --pa-nav-active: rgba(98, 163, 141, 0.13); --pa-btn-fg: #0e1714;
}
#pa-window.pa-theme-abyss {
    color-scheme: dark;
    --pa-bg: #0f151a; --pa-surface: #151e25; --pa-surface-2: #1c2831; --pa-field: #11181e;
    --pa-text: #e6eef2; --pa-muted: #8ca3b0; --pa-subtle: #69808d;
    --pa-line: rgba(200, 225, 240, 0.09); --pa-line-strong: rgba(200, 225, 240, 0.17);
    --pa-accent: #63a0b5; --pa-accent-soft: rgba(99, 160, 181, 0.14); --pa-accent-line: rgba(99, 160, 181, 0.36);
    --pa-nav-active: rgba(99, 160, 181, 0.13); --pa-btn-fg: #0b1318;
}
#pa-window.pa-theme-cyber {
    color-scheme: dark;
    --pa-bg: #10141a; --pa-surface: #161c24; --pa-surface-2: #1e2631; --pa-field: #12171e;
    --pa-text: #e6ecf2; --pa-muted: #8b9bae; --pa-subtle: #67788c;
    --pa-line: rgba(200, 220, 245, 0.09); --pa-line-strong: rgba(200, 220, 245, 0.17);
    --pa-accent: #689cc2; --pa-accent-soft: rgba(104, 156, 194, 0.14); --pa-accent-line: rgba(104, 156, 194, 0.36);
    --pa-nav-active: rgba(104, 156, 194, 0.13); --pa-btn-fg: #0b1117;
}
#pa-window.pa-theme-demonic {
    color-scheme: dark;
    --pa-bg: #140f11; --pa-surface: #1c1518; --pa-surface-2: #251c20; --pa-field: #161113;
    --pa-text: #efe7e5; --pa-muted: #ab9196; --pa-subtle: #826a6f;
    --pa-line: rgba(240, 200, 206, 0.09); --pa-line-strong: rgba(240, 200, 206, 0.17);
    --pa-accent: #b4545f; --pa-accent-soft: rgba(180, 84, 95, 0.15); --pa-accent-line: rgba(180, 84, 95, 0.38);
    --pa-nav-active: rgba(180, 84, 95, 0.14); --pa-btn-fg: #fcf6f7;
}
#pa-window.pa-theme-apothecary {
    color-scheme: dark;
    --pa-bg: #101614; --pa-surface: #151e1b; --pa-surface-2: #1d2824; --pa-field: #121816;
    --pa-text: #e8efec; --pa-muted: #90a69d; --pa-subtle: #6b8178;
    --pa-line: rgba(205, 232, 220, 0.09); --pa-line-strong: rgba(205, 232, 220, 0.17);
    --pa-accent: #5e997e; --pa-accent-soft: rgba(94, 153, 126, 0.14); --pa-accent-line: rgba(94, 153, 126, 0.36);
    --pa-nav-active: rgba(94, 153, 126, 0.13); --pa-btn-fg: #0a1410;
}
#pa-window.pa-theme-calm {
    color-scheme: light;
    background: #f4f0e8;
    --pa-bg: #f4f0e8; --pa-surface: #fcfaf5; --pa-surface-2: #ece6da; --pa-field: #f8f5ee;
    --pa-text: #221e1a; --pa-muted: #5c554c; --pa-subtle: #787066;
    --pa-line: rgba(45, 38, 28, 0.13); --pa-line-strong: rgba(45, 38, 28, 0.24);
    --pa-accent: #446956; --pa-accent-soft: rgba(68, 105, 86, 0.12); --pa-accent-line: rgba(68, 105, 86, 0.42);
    --pa-nav-active: rgba(68, 105, 86, 0.12); --pa-btn-fg: #fdfcf9; --pa-danger: #a83b34;
}
#pa-window.pa-theme-scroll {
    color-scheme: light;
    background: #ede3cf;
    --pa-bg: #ede3cf; --pa-surface: #f7f1e3; --pa-surface-2: #e3d6bc; --pa-field: #f2ead9;
    --pa-text: #261c12; --pa-muted: #5c4b3a; --pa-subtle: #7a6754;
    --pa-line: rgba(65, 45, 25, 0.14); --pa-line-strong: rgba(65, 45, 25, 0.26);
    --pa-accent: #823137; --pa-accent-soft: rgba(130, 49, 55, 0.12); --pa-accent-line: rgba(130, 49, 55, 0.42);
    --pa-nav-active: rgba(130, 49, 55, 0.12); --pa-btn-fg: #faf4e8; --pa-danger: #9e2f2f;
}
#pa-window.pa-theme-rose {
    color-scheme: light;
    background: #f6eff1;
    --pa-bg: #f6eff1; --pa-surface: #fdf9fa; --pa-surface-2: #ebe0e4; --pa-field: #f8f3f5;
    --pa-text: #281c22; --pa-muted: #665059; --pa-subtle: #826b75;
    --pa-line: rgba(75, 40, 55, 0.13); --pa-line-strong: rgba(75, 40, 55, 0.24);
    --pa-accent: #964962; --pa-accent-soft: rgba(150, 73, 98, 0.12); --pa-accent-line: rgba(150, 73, 98, 0.42);
    --pa-nav-active: rgba(150, 73, 98, 0.12); --pa-btn-fg: #fdf9fa; --pa-danger: #a83737;
}
#pa-window.pa-theme-olympus {
    color-scheme: light;
    background: #f4f1ea;
    --pa-bg: #f4f1ea; --pa-surface: #fcfaf6; --pa-surface-2: #e9e3d7; --pa-field: #f7f4ee;
    --pa-text: #1f2126; --pa-muted: #585b63; --pa-subtle: #737780;
    --pa-line: rgba(35, 40, 48, 0.13); --pa-line-strong: rgba(35, 40, 48, 0.24);
    --pa-accent: #8a682c; --pa-accent-soft: rgba(138, 104, 44, 0.12); --pa-accent-line: rgba(138, 104, 44, 0.42);
    --pa-nav-active: rgba(138, 104, 44, 0.12); --pa-btn-fg: #fcfaf6; --pa-danger: #a83b34;
}

@keyframes paSpin { to { transform: rotate(360deg); } }
.pa-spin { animation: paSpin 0.85s linear infinite; }

/* TOPBAR — Clean: Inspector >_, Settings Gear, Close X */
#pa-window .pa-topbar {
    padding: 12px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    background: var(--pa-bg);
    border-bottom: 1px solid var(--pa-line);
    flex-shrink: 0;
}
#pa-window .pa-brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
#pa-window .pa-brand-badge {
    width: 30px; height: 30px; border-radius: 8px;
    background: var(--pa-accent); color: var(--pa-btn-fg);
    display: grid; place-items: center; flex-shrink: 0;
}
#pa-window .pa-brand-name { font-size: 13.5px; font-weight: 700; line-height: 1.15; color: var(--pa-text); }
#pa-window .pa-brand-sub {
    font-size: 11px; color: var(--pa-muted); line-height: 1.15;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 215px;
}
#pa-window .pa-top-actions { display: flex; align-items: center; gap: 6px; }
#pa-window .pa-top-btn {
    height: 30px; min-width: 30px; padding: 0 9px; border-radius: 7px;
    border: 1px solid var(--pa-line-strong); background: var(--pa-surface); color: var(--pa-text);
    font-size: 12px; font-weight: 500;
    display: inline-flex; align-items: center; justify-content: center; gap: 5px;
    transition: color 0.14s ease, border-color 0.14s ease, background 0.14s ease;
    position: relative;
}
#pa-window .pa-top-btn.pa-sq { width: 30px; padding: 0; }
#pa-window .pa-top-btn:hover, #pa-window .pa-top-btn.pa-active {
    border-color: var(--pa-accent-line); background: var(--pa-surface-2); color: var(--pa-accent);
}
#pa-window .pa-err-dot {
    display: none; position: absolute; top: 4px; right: 4px;
    width: 6px; height: 6px; border-radius: 2px; background: var(--pa-danger);
}
#pa-window .pa-err-dot.pa-show { display: block; }

/* BUSY & ERROR BARS */
#pa-window .pa-busy-bar {
    display: none; padding: 9px 16px; background: var(--pa-surface);
    border-bottom: 1px solid var(--pa-accent-line);
    align-items: center; justify-content: space-between; gap: 10px; flex-shrink: 0;
}
#pa-window .pa-busy-bar.pa-show { display: flex; }
#pa-window .pa-busy-left {
    display: flex; align-items: center; gap: 8px;
    color: var(--pa-accent); font-size: 12.5px; font-weight: 600; min-width: 0;
}
#pa-window .pa-busy-text { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

#pa-window .pa-error-bar {
    display: none; padding: 10px 14px; background: rgba(185, 58, 52, 0.14);
    border-bottom: 1px solid rgba(207, 107, 99, 0.45);
    flex-direction: column; gap: 8px; flex-shrink: 0;
}
#pa-window .pa-error-bar.pa-show { display: flex; }
#pa-window .pa-error-text { font-size: 12.5px; color: var(--pa-danger); font-weight: 600; line-height: 1.4; }
#pa-window .pa-error-actions { display: flex; gap: 7px; flex-wrap: wrap; }

/* BODY & SCREENS */
#pa-window .pa-body {
    flex: 1 1 0%;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    padding: 18px 16px 26px;
    color: var(--pa-text);
}
#pa-window .pa-screen { display: flex; flex-direction: column; gap: 15px; }
#pa-window .pa-page-head { display: flex; flex-direction: column; gap: 4px; }
#pa-window .pa-h1 {
    margin: 0; font-family: var(--pa-serif); font-size: 22px; font-weight: 500;
    letter-spacing: -0.01em; line-height: 1.2; color: var(--pa-text);
}
#pa-window .pa-lead { margin: 0; font-size: 13px; color: var(--pa-muted); line-height: 1.45; }

/* GROUPED QUIET LISTS */
#pa-window .pa-group { display: flex; flex-direction: column; gap: 7px; }
#pa-window .pa-group-label {
    font-size: 12px; font-weight: 600; color: var(--pa-muted); padding-left: 2px;
    display: flex; align-items: center; gap: 6px;
}
#pa-window .pa-list {
    background: var(--pa-surface); border: 1px solid var(--pa-line);
    border-radius: 10px; overflow: hidden;
}
#pa-window .pa-row {
    width: 100%; padding: 13px 14px; display: flex; align-items: center; gap: 12px;
    text-align: left; color: var(--pa-text); background: transparent;
    transition: background 0.14s ease;
}
#pa-window .pa-row + .pa-row { border-top: 1px solid var(--pa-line); }
#pa-window .pa-row:hover { background: var(--pa-surface-2); }
#pa-window .pa-row-ico {
    width: 34px; height: 34px; border-radius: 8px;
    background: var(--pa-accent-soft); color: var(--pa-accent);
    display: grid; place-items: center; flex-shrink: 0;
}
#pa-window .pa-row-text { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 2px; }
#pa-window .pa-row-title { font-size: 14px; font-weight: 600; color: var(--pa-text); line-height: 1.25; }
#pa-window .pa-row-sub { font-size: 12px; color: var(--pa-muted); line-height: 1.38; }
#pa-window .pa-row-chev { color: var(--pa-subtle); flex-shrink: 0; }

/* BACK BAR */
#pa-window .pa-back-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
#pa-window .pa-back-btn {
    display: inline-flex; align-items: center; gap: 6px;
    font-size: 13px; font-weight: 600; color: var(--pa-muted); padding: 4px 0;
}
#pa-window .pa-back-btn:hover { color: var(--pa-text); }

/* PANELS & INPUTS */
#pa-window .pa-panel {
    background: var(--pa-surface); border: 1px solid var(--pa-line);
    border-radius: 10px; padding: 14px; display: flex; flex-direction: column; gap: 12px;
}
#pa-window .pa-field { display: flex; flex-direction: column; gap: 6px; }
#pa-window .pa-field-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
#pa-window .pa-field-label {
    font-size: 12.5px; font-weight: 600; color: var(--pa-muted);
    display: inline-flex; align-items: center; gap: 6px;
}
#pa-window .pa-hint { font-size: 12px; color: var(--pa-muted); line-height: 1.42; }

#pa-dialog #pa-window input.pa-input,
#pa-dialog #pa-window textarea.pa-textarea,
#pa-dialog #pa-window select.pa-select {
    width: 100% !important;
    border: 1px solid var(--pa-line-strong) !important;
    border-radius: 8px !important;
    background: var(--pa-field) !important;
    background-color: var(--pa-field) !important;
    background-image: none !important;
    color: var(--pa-text) !important;
    -webkit-text-fill-color: var(--pa-text) !important;
    padding: 10px 12px !important;
    font-family: var(--pa-sans) !important;
    font-size: 13.4px !important;
    outline: none !important;
    margin: 0 !important;
    box-shadow: none !important;
    transition: border-color 0.14s ease;
}
#pa-dialog #pa-window select.pa-select option {
    background: var(--pa-surface) !important;
    color: var(--pa-text) !important;
}
#pa-dialog #pa-window input.pa-input:focus,
#pa-dialog #pa-window textarea.pa-textarea:focus,
#pa-dialog #pa-window select.pa-select:focus {
    border-color: var(--pa-accent-line) !important;
}
#pa-dialog #pa-window textarea.pa-textarea {
    resize: none !important;
    overflow-y: auto;
    min-height: 70px;
    line-height: 1.48 !important;
}

/* SEGMENTED & GRIDS */
#pa-window .pa-seg {
    display: grid; gap: 5px; background: var(--pa-field); padding: 4px;
    border-radius: 8px; border: 1px solid var(--pa-line);
}
#pa-window .pa-seg-2 { grid-template-columns: repeat(2, 1fr); }
#pa-window .pa-seg-3 { grid-template-columns: repeat(3, 1fr); }
#pa-window .pa-seg-4 { grid-template-columns: repeat(4, 1fr); }
#pa-window .pa-seg-btn {
    min-height: 33px; padding: 6px 8px; border-radius: 6px;
    color: var(--pa-muted); background: transparent; border: 1px solid transparent;
    font-size: 12.2px; font-weight: 600; text-align: center; line-height: 1.2;
}
#pa-window .pa-seg-btn.pa-active {
    background: var(--pa-surface-2); color: var(--pa-text); border-color: var(--pa-accent-line);
}

#pa-window .pa-effort-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
#pa-window .pa-effort-btn {
    min-height: 32px; padding: 4px 6px; border-radius: 7px; border: 1px solid var(--pa-line-strong);
    background: var(--pa-field); color: var(--pa-muted); font-size: 11.5px; font-weight: 500;
}
#pa-window .pa-effort-btn.pa-active {
    border-color: var(--pa-accent-line); background: var(--pa-accent-soft);
    color: var(--pa-accent); font-weight: 700;
}

/* BUTTONS */
#pa-window .pa-btn {
    min-height: 38px; padding: 8px 14px; border-radius: 8px;
    border: 1px solid var(--pa-line-strong); background: var(--pa-surface-2);
    color: var(--pa-text); font-size: 13px; font-weight: 600;
    display: inline-flex; align-items: center; justify-content: center; gap: 7px;
    transition: all 0.14s ease;
}
#pa-window .pa-btn:hover { border-color: var(--pa-accent-line); }
#pa-window .pa-btn-accent {
    border-color: var(--pa-accent); background: var(--pa-accent); color: var(--pa-btn-fg) !important;
}
#pa-window .pa-btn-accent:hover { opacity: 0.92; }
#pa-window .pa-btn-danger { border-color: rgba(207, 107, 99, 0.45); color: var(--pa-danger); }
#pa-window .pa-btn-sm { min-height: 31px; padding: 5px 10px; font-size: 12px; font-weight: 600; }

/* SPOILERS & CHECKBOXES */
#pa-window details.pa-spoiler {
    border: 1px solid var(--pa-line-strong); border-radius: 8px;
    background: var(--pa-field); overflow: hidden;
}
#pa-window details.pa-spoiler > summary {
    list-style: none; padding: 10px 12px; font-size: 12.5px; font-weight: 600;
    color: var(--pa-text); cursor: pointer;
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
}
#pa-window details.pa-spoiler > summary::-webkit-details-marker { display: none; }
#pa-window details.pa-spoiler[open] > summary {
    border-bottom: 1px solid var(--pa-line); color: var(--pa-accent);
}
#pa-window .pa-spoiler-body { padding: 12px; display: flex; flex-direction: column; gap: 11px; }

#pa-window .pa-check {
    display: flex; align-items: flex-start; gap: 9px;
    font-size: 12.8px; color: var(--pa-text); cursor: pointer; user-select: none;
}
#pa-window .pa-check input {
    appearance: none; -webkit-appearance: none;
    width: 17px; height: 17px; margin: 1px 0 0; border-radius: 5px;
    border: 1px solid var(--pa-line-strong); background: var(--pa-field);
    display: grid; place-items: center; flex-shrink: 0;
}
#pa-window .pa-check input:checked { border-color: var(--pa-accent); background: var(--pa-accent); }
#pa-window .pa-check input:checked::after {
    content: ""; width: 8px; height: 4.5px;
    border-left: 2px solid var(--pa-btn-fg); border-bottom: 2px solid var(--pa-btn-fg);
    transform: rotate(-45deg) translate(0.5px, -0.5px);
}

/* RESULT PREVIEW & ALBUM */
#pa-window .pa-art-preview {
    width: 100%; border-radius: 9px; border: 1px solid var(--pa-line-strong);
    background: var(--pa-field); overflow: hidden;
    display: flex; flex-direction: column;
}
#pa-window .pa-art-preview img {
    width: 100%; height: auto; max-height: 440px; object-fit: contain; display: block; cursor: zoom-in;
}

#pa-window .pa-album-grid {
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px;
}
#pa-window .pa-album-card {
    background: var(--pa-surface); border: 1px solid var(--pa-line);
    border-radius: 9px; overflow: hidden; display: flex; flex-direction: column;
}
#pa-window .pa-album-thumb {
    width: 100%; aspect-ratio: 3 / 4; background: var(--pa-field);
    border-bottom: 1px solid var(--pa-line); overflow: hidden; cursor: zoom-in;
    display: flex; align-items: center; justify-content: center;
}
#pa-window .pa-album-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
#pa-window .pa-album-meta { padding: 9px 10px; display: flex; flex-direction: column; gap: 5px; }
#pa-window .pa-album-title {
    font-size: 12.5px; font-weight: 650; color: var(--pa-text);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}

/* THEME SWATCHES IN SETTINGS */
#pa-window .pa-theme-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 7px; }
#pa-window .pa-theme-item {
    padding: 9px 10px; border-radius: 8px; border: 1px solid var(--pa-line-strong);
    background: var(--pa-field); display: flex; align-items: center; gap: 8px;
    font-size: 12px; font-weight: 600; text-align: left;
}
#pa-window .pa-theme-item.pa-active {
    border-color: var(--pa-accent); background: var(--pa-accent-soft); color: var(--pa-accent);
}
#pa-window .pa-theme-dot {
    width: 12px; height: 12px; border-radius: 3px; flex-shrink: 0;
    border: 1px solid rgba(255, 255, 255, 0.25);
}

/* BOTTOM NAVIGATION */
#pa-window .pa-bottom-nav {
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px;
    padding: 6px 10px calc(6px + env(safe-area-inset-bottom, 0px));
    background: var(--pa-surface); border-top: 1px solid var(--pa-line); flex-shrink: 0;
}
#pa-window .pa-nav-btn {
    position: relative; min-height: 45px; border-radius: 8px;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 3px; font-size: 11px; font-weight: 600; color: var(--pa-muted);
}
#pa-window .pa-nav-btn.pa-active {
    background: var(--pa-nav-active); color: var(--pa-accent);
}
#pa-window .pa-nav-count {
    position: absolute; top: 4px; right: 16px; padding: 1px 5px; border-radius: 5px;
    font-size: 10px; font-weight: 700; background: var(--pa-surface-2);
    border: 1px solid var(--pa-line-strong); color: var(--pa-text);
}

/* MODAL (Inspector & Fullscreen Textarea) */
#pa-window .pa-modal-bg {
    display: none; position: absolute; inset: 0; background: rgba(7, 7, 9, 0.82);
    z-index: 50; align-items: center; justify-content: center; padding: 14px;
}
#pa-window .pa-modal-bg.pa-show { display: flex; }
#pa-window .pa-modal {
    width: 100%; max-height: 88%; background: var(--pa-surface);
    border: 1px solid var(--pa-accent-line); border-radius: 10px;
    display: flex; flex-direction: column; overflow: hidden;
}
#pa-window .pa-modal-head {
    padding: 11px 14px; border-bottom: 1px solid var(--pa-line);
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
}
#pa-window .pa-modal-title { font-size: 13.5px; font-weight: 700; }
#pa-window .pa-modal-body {
    padding: 13px 14px; overflow-y: auto; display: flex; flex-direction: column; gap: 11px;
}
#pa-window .pa-code-box {
    font-family: var(--pa-mono); font-size: 11.5px; line-height: 1.45;
    background: var(--pa-field); border: 1px solid var(--pa-line-strong);
    border-radius: 7px; padding: 9px 10px; white-space: pre-wrap; word-break: break-word;
    max-height: 220px; overflow-y: auto; color: var(--pa-text);
}

/* DEEP ZOOM LIGHTBOX */
#pa-lightbox .pa-lb-wrap {
    width: 100%; height: 100%; display: flex; flex-direction: column;
    background: rgba(8, 8, 10, 0.96); color: #ede8df;
}
#pa-lightbox .pa-lb-top {
    padding: 10px 14px; display: flex; align-items: center; justify-content: space-between;
    border-bottom: 1px solid rgba(235, 224, 205, 0.12); flex-shrink: 0;
}
#pa-lightbox .pa-lb-stage {
    flex: 1; overflow: auto; display: flex; align-items: center; justify-content: center;
    padding: 10px; -webkit-overflow-scrolling: touch;
}
#pa-lightbox .pa-lb-stage img {
    max-width: 100%; max-height: 100%; object-fit: contain;
    transition: transform 0.16s ease; transform-origin: center center;
}
#pa-lightbox .pa-lb-stage.pa-zoomed {
    align-items: flex-start; justify-content: flex-start;
}
#pa-lightbox .pa-lb-stage.pa-zoomed img {
    max-width: none; max-height: none; width: 210%;
}
`;
