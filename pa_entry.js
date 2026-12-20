// Pocket Artbook v1.5.0-beta — Clean Home+Album UI, Database/Lorebook Toggle Checkboxes, Supreme-Priority Refining Prompts, SillyImages Migration & Full Album Controls
// Strict rules: zero emojis in code/UI, explicit width/height on every SVG, 6-10px corners.

import {
    getTavernContext,
    lastRequestDiagnostics,
    coerceAspectToSupported,
    getRandomAspectPoolForSupported,
} from './modules/pab_core_utils.js?v=1.6.1-beta-mxvenbnp';
import {
    ensureLiveSillyImagesBridge,
    onLiveSillyImagesBridgeReady,
    listImageExtensionBuckets,
    detectNativeStSd,
    isNativeStSdActive,
    getSupportedAspectRatiosForImageConfig,
    listSillyImagesReferenceCatalog,
    matchSillyImagesReferencesByText,
    getActiveImageModelReferenceInfo,
    resolveAutoImageSourceSummary,
    generateCharacterPortrait,
} from './modules/pab_art_engine.js?v=1.6.1-beta-mxvenbnp';
import {
    runLlmGeneration,
} from './modules/pab_llm_runner.js?v=1.6.1-beta-mxvenbnp';
import {
    STYLE_ONLY_REF_INSTRUCTION,
    SCENE_AWARE_REF_INSTRUCTION,
    ARTBOOK_BATCH_JSON_SCHEMA,
    buildArtbookBatchJsonSchema,
    UNIVERSAL_BUTTON_JSON_SCHEMA,
    ADDON_PROMPT_AI_JSON_SCHEMA,
    SLOT_REFINE_JSON_SCHEMA,
    COMIC_PRESET_OPTIONS,
    COMIC_DELIVERY_OPTIONS,
    CONCEPT_TEXT_MODE_OPTIONS,
    resolveBuiltinAllowCharacters,
    buildInstantArtbookTask,
    buildRefineSingleSlotPromptTask,
    buildUniversalCustomButtonPromptTask,
    buildAddonPromptWithAiTask,
} from './modules/pa_prompts.js?v=1.6.1-beta-mxvenbnp';
import {
    setInternalArtbookRunning,
    isInternalArtbookRunning,
    getActiveSessionMeta,
    extractSillyImagesFromChat,
    collectHonestSceneContext,
    parseHelperPromptResponse,
    parseSlotRefineResponse,
    parseResilientBatchJson,
    saveDataUrlZeroCompression,
    injectArtbookIntoOutgoingPrompt,
} from './modules/pa_runtime_helpers.js?v=1.6.1-beta-mxvenbnp';

const EXT_KEY = 'pocket_artbook';

const ICONS = {
    art: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>`,
    wandItem: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="M13.5 8h4.5M13.5 12h4.5M13.5 16h2.5"/></svg>`,
    home: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/></svg>`,
    album: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="7" height="12" rx="1.5"/><rect x="13" y="4" width="7" height="12" rx="1.5"/><path d="M7 20h10"/></svg>`,
    scene: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><circle cx="8" cy="10" r="2"/><path d="M22 16l-5.5-5.5L7 20"/></svg>`,
    char: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20a6.5 6.5 0 0 1 13 0"/></svg>`,
    item: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 19 9 12 22 5 9 12 2"/><line x1="5" y1="9" x2="19" y2="9"/></svg>`,
    loc: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-5h6v5"/></svg>`,
    map: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>`,
    comic: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="11.5" x2="21" y2="11.5"/><line x1="12" y1="3" x2="12" y2="11.5"/></svg>`,
    news: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8M15 18h-5M10 6h8v4h-8V6Z"/></svg>`,
    spark: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/></svg>`,
    sliders: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>`,
    palette: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.68 0-.43-.18-.83-.44-1.12-.29-.29-.44-.65-.44-1.12a1.65 1.65 0 0 1 1.67-1.67H16.5c3.05 0 5.5-2.45 5.5-5.5C22 5.95 17.5 2 12 2z"/></svg>`,
    brush: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M18.4 3.6a2.1 2.1 0 0 1 3 3L11.5 16.5l-4 1 1-4L18.4 3.6z"/><path d="M4 20c1.4 0 2.7-.5 3.4-1.6.5-.8.4-1.8-.3-2.5-.7-.7-1.7-.8-2.5-.3C3.5 16.3 3 17.6 3 19c0 .6.4 1 1 1z"/></svg>`,
    layers: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>`,
    starFill: `<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    gear: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    inspector: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><polyline points="7.5,9.5 10.5,12 7.5,14.5"/><line x1="12.5" y1="14.5" x2="16.5" y2="14.5"/></svg>`,
    help: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.3-2.6 3.8"/><line x1="12" y1="17.2" x2="12.01" y2="17.2"/></svg>`,
    close: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>`,
    trash: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>`,
    pen: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`,
    copy: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    left: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>`,
    right: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>`,
    refresh: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><polyline points="21 3 21 8 16 8"/></svg>`,
    clip: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>`,
    spin: `<svg class="pa-spin" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 2a10 10 0 0 1 10 10"/><path d="M12 22a10 10 0 0 1-10-10" opacity="0.28"/></svg>`,
};

const THEMES = [
    { id: 'dore', label: 'Доре: Уголь и золото', color: '#c5a167', light: false },
    { id: 'tavern', label: 'Тема Таверны', color: '#9ea8b8', light: false },
    { id: 'velvet', label: 'Полуночный Бархат', color: '#c46c7e', light: false },
    { id: 'krakoa', label: 'Люди Икс: Кракоа', color: '#62a38d', light: false },
    { id: 'abyss', label: 'Океаническая Бездна', color: '#63a0b5', light: false },
    { id: 'demonic', label: 'Демонический Гримуар', color: '#c25662', light: false },
    { id: 'apothecary', label: 'Изумрудный Гербарий', color: '#6aa889', light: false },
    { id: 'cyber', label: 'Тихая Сталь', color: '#6c9fc7', light: false },
    { id: 'amethyst', label: 'Аметистовые Сумерки', color: '#9d7cd8', light: false },
    { id: 'espresso', label: 'Кофейный Нуар', color: '#cfa07a', light: false },
    { id: 'amber', label: 'Янтарный Кабинет', color: '#d99b4e', light: false },
    { id: 'manga', label: 'Манга-Редакция', color: '#cf5c58', light: false },
    { id: 'calm', label: 'Бумага и Шалфей', color: '#486e5a', light: true },
    { id: 'scroll', label: 'Средневековый Свиток', color: '#853339', light: true },
    { id: 'olympus', label: 'Мрамор и Золото', color: '#8c6a2d', light: true },
];

const CTX_MODE_LABELS = {
    auto: 'Авто',
    none: 'Ничего',
    art_only: 'Только Арт',
    text_only: 'Текстовое описание',
    both: 'Арт + описание',
};

const REASONING_EFFORT_OPTIONS = [
    { id: 'auto', label: 'Авто' },
    { id: 'min', label: 'Мин.' },
    { id: 'low', label: 'Поверхн.' },
    { id: 'medium', label: 'Обычные' },
    { id: 'high', label: 'Подробн.' },
    { id: 'max', label: 'Макс.' },
];

const BUILTIN_CATEGORIES = [
    { id: 'cat_story', name: 'Сюжет и кадры', builtin: true },
    { id: 'cat_concepts', name: 'Концепт-арты', builtin: true },
    { id: 'cat_custom', name: 'Особое', builtin: true },
];

const BUILTIN_ACTIONS = [
    { kind: 'scene', label: 'Сцена', iconKey: 'scene', categoryId: 'cat_story', allowCharacters: true },
    { kind: 'comic', label: 'Комикс', iconKey: 'comic', categoryId: 'cat_story', allowCharacters: true },
    { kind: 'idea', label: 'Своя идея', iconKey: 'spark', categoryId: 'cat_story', allowCharacters: true },
    { kind: 'character', label: 'Персонаж', iconKey: 'char', categoryId: 'cat_concepts', allowCharacters: true },
    { kind: 'location', label: 'Локация', iconKey: 'loc', categoryId: 'cat_concepts', allowCharacters: false },
    { kind: 'item', label: 'Предмет', iconKey: 'item', categoryId: 'cat_concepts', allowCharacters: false },
    { kind: 'map', label: 'Карта', iconKey: 'map', categoryId: 'cat_concepts', allowCharacters: false },
];

const DEFAULT_NEWS_BUTTON = {
    id: 'ub_news_default',
    name: 'Журнал новостей',
    userIcon: '',
    categoryId: 'cat_custom',
    buttonType: 'special', // 'scene' | 'concept' | 'comic' | 'special'
    allowCharacters: true,
    defaultScope: 'from_scene',
    prompt: 'Создай иллюстрированный разворот или первую полосу выпуска новостей / журнала / хроники, органично стилизованного под эпоху, технологии и культуру текущего мира истории. Отрази главное событие, слухи или скандал сцены с яркими заголовками, репортажным кадром и мелкими атмосферными заметками.',
};

function createDefaultProfileData() {
    return {
        skipRefinementStep: false,
        imageSource: 'auto', // 'auto' | 'inline_image_gen' | 'st_sd'
        imageProfileId: '',
        imageStyleId: '',
        customStyleText: '',
        stSdCustomStyle: '',
        imageNegativeId: '',
        imageCustomNegative: '',
        imageAspectRatio: 'ai_auto', // 'ai_auto' (AI chooses from Gemini 3.0 / model formats) | 'native' | '2:3' ...
        sendCharAvatar: true,
        sendUserAvatar: true,
        useExtraSiRefs: true,
        imageRefMode: 'auto_lorebook', // 'auto_lorebook' | 'auto_plus_picked' | 'pick_sillyimages' | 'off'
        refInstructionMode: 'sillyimages', // 'sillyimages' | 'style_only' | 'face_scene_clothes'
        sendCharAvatarMode: 'on',
        sendUserAvatarMode: 'on',
        pickedRefUids: [],
        onArtLanguage: 'auto', // 'auto' | 'ru' | 'en' | 'custom' | 'none'
        customOnArtLanguage: '',
        conceptDensity: 'max_almanac', // 'max_almanac' | 'balanced' | 'focused'
        conceptTextMode: 'none', // 'none' (default: 100% textless concept art!) | 'nameplate' | 'labels'
        conceptCustomNote: '',
        comicPreset: 'auto',
        comicDelivery: 'single_page', // 'single_page' | 'art_plus_story'
        comicAutoContinuity: true,
        comicCustomNote: '',
        storyCaptionMode: 'off', // 'off' | 'auto' | 'on'
        defaultContextMode: 'auto', // 'auto' | 'none' | 'text_only' | 'art_only' | 'both'
        transportMode: 'prefill_user_msg',
        sendUserDef: true,
        sendCharDef: true,
        sendScenarioDef: true,
        sendLorebooksDef: true,
        hideCharDefinitions: false, // Unchecked by default -> {{description}} & {{persona}} sent naturally via <DATABASE>!
        hideWorldInfo: false, // Unchecked by default -> Lorebooks & Memory sent naturally via <DATABASE>!
        reasoningEffort: 'auto',
        messageCount: 5, // 0 = all chat messages, 1..500 = exact custom number
    };
}

function defaultRootConfig() {
    return {
        theme: 'dore',
        showBotButton: true,
        showHelpButtons: true,
        artCount: 1,
        activePresetId: 'preset_base',
        presets: [
            { id: 'preset_base', name: 'База', data: createDefaultProfileData() },
        ],
        chatProfiles: {},
        categories: [...BUILTIN_CATEGORIES],
        customButtons: [DEFAULT_NEWS_BUTTON],
        refiningPrompts: [],
        aiHelperPromptLang: 'auto',
        pinnedContextArts: [],
        consumedAutoRefUrls: [],
        albumIndex: [],
        recentLayouts: [],
    };
}

const runtime = {
    openPopoverMesId: null,
    popoverCatFilter: 'all',
    pendingAction: null,
    addonOpenMesId: null,
    busyByMesId: new Map(),
    slotBusyKeys: new Set(),
    slotAbortByKey: new Map(),
    editingSlotPromptKey: '',
    aiRefineSlotKey: '',
    aiRefineDraft: '',
    pinMenuSlotKey: '',
    confirmDeleteGroupId: '',
    confirmDeleteAlbumId: '',
    copiedPromptToastKey: '',
    errorByMesId: new Map(),

    // Main Window Navigation: strictly 2 bottom tabs ('home' | 'album') + sub-screens inside 'home'
    bottomTab: 'home',
    homeSubScreen: '',
    inspectorTab: 'art',
    albumScope: 'chat', // 'chat' | 'all'
    albumScopeTouched: false,

    // Custom button editor form
    openHelpId: '',
    editingBtnId: '',
    btnFormName: '',
    btnFormIcon: '',
    btnFormCategoryId: 'cat_custom',
    btnFormNewCatName: '',
    btnFormType: 'special',
    btnFormConceptMode: 'auto',
    btnFormComicMode: '',
    btnFormAllowChars: 'auto',
    btnFormScope: 'from_scene',
    btnFormWish: '',
    btnFormPrompt: '',
    btnFormTempRefDataUrl: '',
    btnFormTempRefName: '',
    btnFormError: '',
    btnAiBusy: false,

    // Refining prompt editor form (Text AI Only!)
    editingRefId: '',
    refFormName: '',
    refFormScope: 'global',
    refFormWish: '',
    refFormText: '',
    refFormError: '',
    refAiBusy: false,

    newPresetName: '',
};

let settingsDlg = null;
let zoomDlg = null;

function esc(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function safeThumbSrc(p) {
    const s = String(p || '').trim();
    if (!s) return '';
    if (s.startsWith('data:image/') || s.startsWith('http://') || s.startsWith('https://') || s.startsWith('/')) return s;
    return `/${s}`;
}

function formatMessageCountLabel(cnt) {
    const n = Number(cnt);
    if (n === 0) return 'Все сообщ.';
    return `${Math.max(1, Math.min(500, Number.isFinite(n) && n > 0 ? Math.round(n) : 5))} сообщ.`;
}

function friendlySummaryLabel(rawLbl) {
    return String(rawLbl || 'SillyImages')
        .replace(/^inline_image_gen\s*->\s*/i, 'SillyImages · ')
        .replace(/^ST SD\s*->\s*/i, 'SD Таверны · ');
}

function getComicPresetLabelRu(presetId) {
    return COMIC_PRESET_OPTIONS.find((x) => x.id === (presetId || 'auto'))?.label || 'Авто';
}

function sanitizeGroupRecordForSettingsDiet(g) {
    if (!g || typeof g !== 'object') return g;
    const copy = { ...g };
    if (Array.isArray(copy.images)) {
        copy.images = copy.images.map((im) => {
            if (!im || typeof im !== 'object') return im;
            const nextIm = { ...im };
            if (typeof nextIm.matchContext === 'string' && nextIm.matchContext.length > 240) {
                nextIm.matchContext = nextIm.matchContext.slice(0, 240);
            }
            if (typeof nextIm.url === 'string' && nextIm.url.startsWith('data:image/') && nextIm.url.length > 200_000) {
                nextIm.url = '';
            }
            return nextIm;
        });
    }
    return copy;
}

function getRootConfig() {
    const ctx = getTavernContext();
    if (!ctx) return defaultRootConfig();
    if (!ctx.extensionSettings) ctx.extensionSettings = {};
    const base = defaultRootConfig();
    let cur = ctx.extensionSettings[EXT_KEY];
    if (!cur || typeof cur !== 'object') {
        ctx.extensionSettings[EXT_KEY] = base;
        return ctx.extensionSettings[EXT_KEY];
    }

    if (!Array.isArray(cur.presets) || cur.presets.length === 0) {
        const migratedData = createDefaultProfileData();
        for (const k of Object.keys(migratedData)) {
            if (cur[k] !== undefined) migratedData[k] = cur[k];
        }
        if (migratedData.defaultContextMode === 'text') migratedData.defaultContextMode = 'text_only';
        cur.presets = [{ id: 'preset_base', name: 'База', data: migratedData }];
        cur.activePresetId = 'preset_base';
    }
    if (!cur.chatProfiles || typeof cur.chatProfiles !== 'object') cur.chatProfiles = {};

    if (!Array.isArray(cur.categories) || cur.categories.length === 0) {
        cur.categories = [...BUILTIN_CATEGORIES];
    } else {
        for (const bc of BUILTIN_CATEGORIES) {
            if (!cur.categories.some((c) => c.id === bc.id)) cur.categories.push({ ...bc });
        }
    }

    if (!Array.isArray(cur.customButtons)) cur.customButtons = [DEFAULT_NEWS_BUTTON];
    if (!['auto', 'en', 'ru'].includes(cur.aiHelperPromptLang)) cur.aiHelperPromptLang = 'auto';
    cur.customButtons.forEach((cb) => {
        if (!cb.categoryId) cb.categoryId = 'cat_custom';
        if (!cb.buttonType) cb.buttonType = cb.category || 'special';
        if (cb.allowCharacters === undefined) cb.allowCharacters = true;
    });

    if (!Array.isArray(cur.refiningPrompts)) {
        cur.refiningPrompts = [];
        if (Array.isArray(cur.savedAddonPrompts)) {
            const oldActive = String(cur.activeAddonPrompt || '').trim();
            for (const ap of cur.savedAddonPrompts) {
                if (!ap?.text) continue;
                const isAct = Boolean(oldActive && oldActive === String(ap.text).trim());
                cur.refiningPrompts.push({
                    id: ap.id || `rp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                    name: ap.name || 'Промпт уточнения',
                    text: ap.text,
                    scope: ap.scope === 'chat' ? 'chat' : 'global',
                    chatId: ap.chatId || '',
                    enabledGlobal: ap.scope !== 'chat' ? isAct : false,
                    enabledChats: (ap.scope === 'chat' && ap.chatId && isAct) ? { [ap.chatId]: true } : {},
                });
            }
        } else if (String(cur.activeAddonPrompt || '').trim()) {
            cur.refiningPrompts.push({
                id: `rp_${Date.now()}`,
                name: 'Мой промпт уточнения',
                text: String(cur.activeAddonPrompt).trim(),
                scope: 'global',
                chatId: '',
                enabledGlobal: true,
                enabledChats: {},
            });
        }
    }

    for (const [k, v] of Object.entries(base)) {
        if (cur[k] === undefined) cur[k] = v;
    }
    if (!cur.migratedAutoCtxV14) {
        cur.migratedAutoCtxV14 = true;
        if (Array.isArray(cur.presets)) {
            cur.presets.forEach((p) => {
                if (p?.data && (!p.data.defaultContextMode || p.data.defaultContextMode === 'none')) {
                    p.data.defaultContextMode = 'auto';
                }
            });
        }
        if (cur.chatProfiles && typeof cur.chatProfiles === 'object') {
            Object.values(cur.chatProfiles).forEach((cp) => {
                if (cp?.data && (!cp.data.defaultContextMode || cp.data.defaultContextMode === 'none')) {
                    cp.data.defaultContextMode = 'auto';
                }
            });
        }
    }
    if (!Array.isArray(cur.pinnedContextArts)) cur.pinnedContextArts = [];
    if (!Array.isArray(cur.albumIndex)) cur.albumIndex = [];
    if (!Array.isArray(cur.recentLayouts)) cur.recentLayouts = [];

    // Automatic settings.json diet: trim legacy 40KB per-frame matchContext bloat down to <=240 chars!
    if (!cur.migratedSettingsDietV15) {
        cur.migratedSettingsDietV15 = true;
        let trimmedAny = false;
        cur.albumIndex = cur.albumIndex.map((g) => {
            if (Array.isArray(g?.images) && g.images.some((im) => String(im?.matchContext || '').length > 240)) {
                trimmedAny = true;
                return sanitizeGroupRecordForSettingsDiet(g);
            }
            return g;
        });
        if (trimmedAny && typeof ctx?.saveSettingsDebounced === 'function') {
            ctx.saveSettingsDebounced();
        }
    }

    return cur;
}

function migrateProfileToV16(c) {
    if (!c || typeof c !== 'object' || c._v16Migrated) return c;
    c._v16Migrated = true;
    if (!c.imageAspectRatio || c.imageAspectRatio === 'native') c.imageAspectRatio = 'ai_auto';
    if (c.sendCharAvatar === undefined) c.sendCharAvatar = true;
    if (c.sendUserAvatar === undefined) c.sendUserAvatar = true;
    if (c.useExtraSiRefs === undefined) c.useExtraSiRefs = true;
    if (c.sendUserDef === undefined) c.sendUserDef = !c.hideCharDefinitions;
    if (c.sendCharDef === undefined) c.sendCharDef = !c.hideCharDefinitions;
    if (c.sendScenarioDef === undefined) c.sendScenarioDef = !c.hideCharDefinitions;
    if (c.sendLorebooksDef === undefined) c.sendLorebooksDef = !c.hideWorldInfo;
    return c;
}

function getActiveProfile(root = getRootConfig()) {
    const meta = getActiveSessionMeta();
    if (meta.chatId && root.chatProfiles?.[meta.chatId]?.enabled && root.chatProfiles[meta.chatId].data) {
        const d = root.chatProfiles[meta.chatId].data;
        const defaults = createDefaultProfileData();
        for (const [k, v] of Object.entries(defaults)) {
            if (d[k] === undefined) d[k] = v;
        }
        if (!Array.isArray(d.pickedRefUids)) d.pickedRefUids = [];
        return { mode: 'chat', label: 'Только этот чат', chatId: meta.chatId, cfg: d };
    }
    let preset = root.presets.find((p) => p.id === root.activePresetId) || root.presets[0];
    if (!preset) {
        preset = { id: 'preset_base', name: 'База', data: createDefaultProfileData() };
        root.presets.push(preset);
    }
    const defaults = createDefaultProfileData();
    for (const [k, v] of Object.entries(defaults)) {
        if (preset.data[k] === undefined) preset.data[k] = v;
    }
    if (!Array.isArray(preset.data.pickedRefUids)) preset.data.pickedRefUids = [];
    return { mode: 'preset', label: `Пресет «${preset.name}»`, presetId: preset.id, presetName: preset.name, cfg: preset.data };
}

function saveRootConfig() {
    const ctx = getTavernContext();
    if (typeof ctx?.saveSettingsDebounced === 'function') ctx.saveSettingsDebounced();
    else if (typeof ctx?.saveSettings === 'function') ctx.saveSettings();
    syncWandStyleSelect();
}

async function saveChatIfSameSession(expectedChatId = '') {
    const ctx = getTavernContext();
    if (expectedChatId) {
        const nowMeta = getActiveSessionMeta();
        if (nowMeta.chatId && nowMeta.chatId !== expectedChatId) return false;
    }
    if (typeof ctx?.saveChat === 'function') await ctx.saveChat();
    else if (typeof ctx?.saveChatConditional === 'function') await ctx.saveChatConditional();
    return true;
}

// ── REFINING PROMPTS HELPERS (STRICTLY TEXT-AI ONLY!) ──

function getVisibleRefiningPrompts(root = getRootConfig()) {
    const meta = getActiveSessionMeta();
    return (root.refiningPrompts || []).filter((rp) => {
        if (!rp?.text) return false;
        if (rp.scope === 'chat') return Boolean(meta.chatId && rp.chatId === meta.chatId);
        return true;
    });
}

function isRefiningPromptActive(rp) {
    if (!rp) return false;
    const meta = getActiveSessionMeta();
    if (rp.scope === 'chat') {
        return Boolean(meta.chatId && rp.enabledChats?.[meta.chatId]);
    }
    if (meta.chatId && rp.enabledChats && Object.prototype.hasOwnProperty.call(rp.enabledChats, meta.chatId)) {
        return Boolean(rp.enabledChats[meta.chatId]);
    }
    return Boolean(rp.enabledGlobal);
}

function toggleRefiningPromptActive(rp) {
    const meta = getActiveSessionMeta();
    const cur = isRefiningPromptActive(rp);
    if (rp.scope === 'chat') {
        if (!rp.enabledChats) rp.enabledChats = {};
        if (meta.chatId) rp.enabledChats[meta.chatId] = !cur;
    } else {
        rp.enabledGlobal = !cur;
        if (rp.enabledChats && meta.chatId) delete rp.enabledChats[meta.chatId];
    }
}

function getActiveRefiningPromptTexts(root = getRootConfig()) {
    return getVisibleRefiningPrompts(root)
        .filter((rp) => isRefiningPromptActive(rp))
        .map((rp) => String(rp.text || '').trim())
        .filter(Boolean);
}

async function copyTextSafe(text) {
    const str = String(text || '');
    if (!str) return false;
    try {
        if (navigator?.clipboard?.writeText) {
            await navigator.clipboard.writeText(str);
            return true;
        }
    } catch {}
    try {
        const ta = document.createElement('textarea');
        ta.value = str;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        return true;
    } catch {
        return false;
    }
}

// ── CONTEXT ART CONTINUITY & ZOOM ──

function openZoom(url, title = 'Арт сцены') {
    if (!url) return;
    if (!zoomDlg) {
        zoomDlg = document.createElement('dialog');
        zoomDlg.id = 'pa-zoom-dialog';
        zoomDlg.innerHTML = `
            <div class="pa-zoom-wrap">
                <div class="pa-zoom-bar">
                    <strong id="pa-z-title" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></strong>
                    <div style="display:flex;gap:6px">
                        <button type="button" class="pa-mini-btn" id="pa-z-toggle">2x Зум</button>
                        <button type="button" class="pa-mini-btn" id="pa-z-close">${ICONS.close}</button>
                    </div>
                </div>
                <div class="pa-zoom-stage" id="pa-z-stage"><img id="pa-z-img" alt="Art" /></div>
            </div>
        `;
        document.body.appendChild(zoomDlg);
        const st = zoomDlg.querySelector('#pa-z-stage');
        const zb = zoomDlg.querySelector('#pa-z-toggle');
        const flip = () => {
            const on = st.classList.toggle('pa-2x');
            zb.textContent = on ? '1x Экран' : '2x Зум';
        };
        zb.addEventListener('click', flip);
        st.addEventListener('dblclick', flip);
        zoomDlg.querySelector('#pa-z-close').addEventListener('click', () => zoomDlg.close());
        zoomDlg.addEventListener('click', (e) => { if (e.target === zoomDlg) zoomDlg.close(); });
    }
    zoomDlg.querySelector('#pa-z-stage').classList.remove('pa-2x');
    zoomDlg.querySelector('#pa-z-toggle').textContent = '2x Зум';
    zoomDlg.querySelector('#pa-z-title').textContent = title;
    zoomDlg.querySelector('#pa-z-img').src = url;
    if (!zoomDlg.open) zoomDlg.showModal();
}

function isEligibleForComicAutoContinuity(g, root = null) {
    if (!g || g.allowCharacters === false) return false;
    const k = String(g.kind || '').trim();
    if (k === 'comic' || k === 'scene' || k === 'character' || k === 'sillyimages_import') return true;
    if (k === 'item' || k === 'map' || k === 'location') return false;
    if (g.isComic) return true;
    if (k.startsWith('custom:')) {
        const cid = k.slice(7);
        const cb = (root?.customButtons || []).find((x) => x.id === cid);
        if (!cb || cb.allowCharacters === false) return false;
        return cb.buttonType === 'comic' || cb.buttonType === 'scene' || cb.buttonType === 'concept';
    }
    return false;
}

function findLatestChatArtForComicContinuity(beforeMesId = null, root = null) {
    const ctx = getTavernContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    const safeRoot = root || getRootConfig();
    const startIdx = beforeMesId !== null && beforeMesId !== undefined ? Math.min(Number(beforeMesId), chat.length - 1) : chat.length - 1;

    let bestPaHit = null;
    for (let i = startIdx; i >= 0; i--) {
        const gs = chat[i]?.extra?.pocket_artbook?.groups;
        if (!Array.isArray(gs) || gs.length === 0) continue;
        for (let gIdx = gs.length - 1; gIdx >= 0; gIdx--) {
            if (!isEligibleForComicAutoContinuity(gs[gIdx], safeRoot)) continue;
            const imgs = gs[gIdx]?.images || [];
            for (let sIdx = imgs.length - 1; sIdx >= 0; sIdx--) {
                if (imgs[sIdx]?.url && !imgs[sIdx]?.blockAutoContinuity && !(Number(imgs[sIdx]?.sentAsRefCount) >= 1) && !(safeRoot.consumedAutoRefUrls || []).includes(imgs[sIdx].url)) {
                    bestPaHit = {
                        mesId: i,
                        groupId: gs[gIdx].id,
                        slotIdx: sIdx,
                        url: imgs[sIdx].url,
                        label: gs[gIdx].title || 'Прошлый арт сцены',
                        sourceTag: 'Авто-связка комикса',
                    };
                    break;
                }
            }
            if (bestPaHit) break;
        }
        if (bestPaHit) break;
    }

    // Also inspect native SillyImages artworks inside chat messages so continuity works seamlessly across both!
    const consumedSet = new Set(Array.isArray(safeRoot.consumedAutoRefUrls) ? safeRoot.consumedAutoRefUrls : []);
    const siChatHits = extractSillyImagesFromChat(chat, startIdx).filter((h) => h?.url && !consumedSet.has(h.url));
    const latestSi = siChatHits.length > 0 ? siChatHits[siChatHits.length - 1] : null;
    if (latestSi && (!bestPaHit || latestSi.mesId > bestPaHit.mesId)) {
        return {
            url: latestSi.url,
            label: 'Арт из чата (SillyImages)',
            sourceTag: 'Авто-преемственность из SillyImages',
        };
    }

    if (bestPaHit) {
        return {
            url: bestPaHit.url,
            label: bestPaHit.label,
            sourceTag: bestPaHit.sourceTag,
        };
    }
    return null;
}

function isArtUrlBlockedByUser(url, root = null) {
    if (!url) return false;
    const ctx = getTavernContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    for (const m of chat) {
        for (const g of (m?.extra?.pocket_artbook?.groups || [])) {
            for (const im of (g?.images || [])) {
                if (im?.url === url && im.blockAutoContinuity) return true;
            }
        }
    }
    const r = root || getRootConfig();
    for (const g of (r?.albumIndex || [])) {
        for (const im of (g?.images || [])) {
            if (im?.url === url && im.blockAutoContinuity) return true;
        }
    }
    return false;
}

function buildContextArtsPayloadForSlot(root, profileCfg, group, slotIdx) {
    if (group?.allowCharacters === false) return [];
    const meta = getActiveSessionMeta();
    const out = [];

    const activePins = (root.pinnedContextArts || []).filter((p) => {
        if (!p?.url) return false;
        if (p.chatId && meta.chatId && p.chatId !== meta.chatId) return false;
        return p.remainingUses === -1 || Number(p.remainingUses) > 0;
    });

    for (const p of activePins) {
        out.push({
            url: p.url,
            label: p.title || 'Выбранный арт чата',
            sourceTag: p.remainingUses === -1 ? 'В Арт-гене (постоянно)' : `В Арт-гене (осталось: ${p.remainingUses})`,
        });
    }

    const isComicGroup = group?.isComic || group?.kind === 'comic';
    if (isComicGroup && profileCfg.comicAutoContinuity !== false) {
        if (slotIdx > 0 && group?.images?.[slotIdx - 1]?.url) {
            const prevUrl = group.images[slotIdx - 1].url;
            if (!out.some((x) => x.url === prevUrl)) {
                out.unshift({
                    url: prevUrl,
                    label: `Предыдущий кадр (#${slotIdx})`,
                    sourceTag: 'Авто-связка кадров комикса',
                });
            }
        } else if (out.length === 0 && group?.autoPrevChatArt?.url && !isArtUrlBlockedByUser(group.autoPrevChatArt.url, root)) {
            out.push(group.autoPrevChatArt);
        }
    }
    return out;
}

function consumePinnedContextArtsAfterSuccessfulBatch(root) {
    const meta = getActiveSessionMeta();
    let changed = false;
    for (const p of (root.pinnedContextArts || [])) {
        if (!p?.url) continue;
        if (p.chatId && meta.chatId && p.chatId !== meta.chatId) continue;
        if (Number(p.remainingUses) > 0) {
            p.remainingUses -= 1;
            changed = true;
        }
    }
    if (changed) {
        root.pinnedContextArts = (root.pinnedContextArts || []).filter((p) => p.remainingUses === -1 || Number(p.remainingUses) > 0);
        saveRootConfig();
    }
}

function resolveEffectiveRefOptions(profileCfg, matchContextStr = '', allowCharacters = true, frameCharsPresence = 'auto') {
    const noPeopleInShot = allowCharacters === false || frameCharsPresence === 'none';
    if (noPeopleInShot && profileCfg.refInstructionMode !== 'style_only') {
        return {
            refMode: 'off',
            pickedUids: [],
            refOverride: '',
            sendCharAvatarOverride: 'off',
            sendUserAvatarOverride: 'off',
        };
    }

    const extraSiEnabled = profileCfg.useExtraSiRefs !== false && profileCfg.imageRefMode !== 'off';
    let refMode = extraSiEnabled ? (profileCfg.imageRefMode || 'auto_lorebook') : 'off';
    let pickedUids = Array.isArray(profileCfg.pickedRefUids) ? [...profileCfg.pickedRefUids] : [];

    if (refMode === 'auto_plus_picked') {
        const autoHits = noPeopleInShot
            ? []
            : matchSillyImagesReferencesByText(profileCfg.imageSource || 'auto', matchContextStr, 40);
        pickedUids = [...new Set([...pickedUids, ...autoHits.map((x) => x.uid)])];
        refMode = pickedUids.length > 0 ? 'pick_sillyimages' : (noPeopleInShot ? 'off' : 'auto_lorebook');
    }

    let refOverride = '';
    if (profileCfg.refInstructionMode === 'style_only') refOverride = STYLE_ONLY_REF_INSTRUCTION;
    else if (profileCfg.refInstructionMode === 'face_scene_clothes') refOverride = SCENE_AWARE_REF_INSTRUCTION;

    const disableHeroFaces = noPeopleInShot;
    const charBoxChecked = profileCfg.sendCharAvatar !== undefined
        ? Boolean(profileCfg.sendCharAvatar)
        : (profileCfg.sendCharAvatarMode !== 'off');
    const userBoxChecked = profileCfg.sendUserAvatar !== undefined
        ? Boolean(profileCfg.sendUserAvatar)
        : (profileCfg.sendUserAvatarMode !== 'off');

    const wantChar = !disableHeroFaces && charBoxChecked;
    const wantUser = !disableHeroFaces && userBoxChecked;

    return {
        refMode,
        pickedUids,
        refOverride,
        sendCharAvatarOverride: wantChar ? 'on' : 'off',
        sendUserAvatarOverride: wantUser ? 'on' : 'off',
    };
}

// ── CORE GENERATION & AI SLOT REFINEMENT ──

function resolveDataHideFlags(cfg, allowChars = true) {
    const hideUserDef = !allowChars || cfg.sendUserDef === false;
    const hideCharOnlyDef = !allowChars || cfg.sendCharDef === false;
    const hideScenarioDef = cfg.sendScenarioDef === false;
    const hideLorebooksDef = cfg.sendLorebooksDef === false;
    const effectiveHideDefs = hideUserDef && hideCharOnlyDef && hideScenarioDef;
    return { hideUserDef, hideCharOnlyDef, hideScenarioDef, hideLorebooksDef, effectiveHideDefs };
}

async function refineSlotPromptWithAiAndRegen(mesId, groupId, slotIdx, userFeedback) {
    const root = getRootConfig();
    const { cfg } = getActiveProfile(root);
    const startMeta = getActiveSessionMeta();
    const ctx = getTavernContext();
    const msg = ctx?.chat?.[mesId];
    const group = msg?.extra?.pocket_artbook?.groups?.find((g) => g.id === groupId);
    const slot = group?.images?.[slotIdx];
    if (!group || !slot) return;

    const busyKey = `${groupId}:${slotIdx}`;
    const abortCtrl = new AbortController();
    runtime.slotBusyKeys.add(busyKey);
    runtime.slotAbortByKey.set(busyKey, abortCtrl);
    runtime.aiRefineSlotKey = '';
    slot.error = '';
    rerenderMessageHost(mesId);

    const allowChars = group.allowCharacters !== false;
    const forceTextless = Boolean(group.isTextless || group.isArtPlusStory || group.kind === 'scene');

    try {
        const effectiveTransport = cfg.transportMode === 'json_schema' ? 'json_schema' : 'prefill_user_msg';
        const { hideUserDef, hideCharOnlyDef, hideScenarioDef, hideLorebooksDef, effectiveHideDefs } = resolveDataHideFlags(cfg, allowChars);
        const { sceneText } = collectHonestSceneContext(mesId, {
            messageCount: cfg.messageCount,
            transportMode: effectiveTransport,
            hideCharDefinitions: effectiveHideDefs,
            hideUserDef,
            hideCharOnlyDef,
            hideScenarioDef,
        });
        const task = buildRefineSingleSlotPromptTask({
            currentPrompt: slot.prompt || '',
            currentCaption: slot.caption || '',
            userFeedback,
            sceneContext: sceneText,
            onArtLanguage: cfg.onArtLanguage || 'auto',
            customOnArtLanguage: cfg.customOnArtLanguage || '',
            allowCharacters: allowChars,
            forceTextless,
            activeRefiningPrompts: getActiveRefiningPromptTexts(root),
            transportMode: effectiveTransport,
        });

        setInternalArtbookRunning(true);
        let raw = '';
        try {
            raw = await runLlmGeneration({
                system: task.system,
                user: task.user,
                presetCorrectionPrompt: task.presetCorrectionPrompt || '',
                jsonSchema: effectiveTransport === 'json_schema' ? SLOT_REFINE_JSON_SCHEMA : null,
                transportMode: effectiveTransport,
                reasoningEffortOverride: cfg.reasoningEffort || 'auto',
                stripActiveCharFromPreset: false,
                hideCharDefinitions: effectiveHideDefs,
                hideWorldInfo: hideLorebooksDef,
                hideUserDef,
                hideCharOnlyDef,
                hideScenarioDef,
                stream: false,
                signal: abortCtrl.signal,
            });
        } finally {
            setInternalArtbookRunning(false);
        }

        if (abortCtrl.signal.aborted) return;

        const parsed = parseSlotRefineResponse(raw, slot.caption || '');
        const revised = String(parsed?.revised_visual_prompt || '').trim();
        if (!revised) throw new Error('ИИ вернул пустой исправленный промпт.');
        slot.prompt = revised;
        runtime.aiRefineSlotKey = '';
        runtime.aiRefineDraft = '';
        if (parsed?.caption) slot.caption = String(parsed.caption).trim();
        await saveChatIfSameSession(startMeta.chatId);
        await syncAlbumAndChatGroup(groupId, (g) => {
            if (g.images?.[slotIdx]) {
                g.images[slotIdx].prompt = slot.prompt;
                g.images[slotIdx].caption = slot.caption;
            }
        });
    } catch (err) {
        runtime.slotBusyKeys.delete(busyKey);
        runtime.slotAbortByKey.delete(busyKey);
        if (!abortCtrl.signal.aborted) {
            slot.error = String(err?.message || err || 'Ошибка правки промпта с ИИ');
            await saveChatIfSameSession(startMeta.chatId);
        }
        rerenderMessageHost(mesId);
        return;
    }

    runtime.slotBusyKeys.delete(busyKey);
    runtime.slotAbortByKey.delete(busyKey);
    await generateSingleSlotInGroup(mesId, groupId, slotIdx, null, { consumePinsOnSuccess: true });
}

function recordActualSentRefsOnSlotAndSourceArts(slot, extraContextRefs) {
    const diagItems = lastRequestDiagnostics?.art?.artContext?.refDetector?.items;
    const attached = Array.isArray(diagItems) ? diagItems.filter((x) => x && x.hasImage) : [];
    slot.usedRefsSummary = attached.length === 0
        ? 'Без фото-референсов'
        : attached.map((x) => x.label || 'Реф').join(', ');

    const sentUrls = new Set((Array.isArray(extraContextRefs) ? extraContextRefs : []).map((r) => r?.url).filter(Boolean));
    if (sentUrls.size > 0) {
        const rootCfg = getRootConfig();
        if (!Array.isArray(rootCfg.consumedAutoRefUrls)) rootCfg.consumedAutoRefUrls = [];
        for (const u of sentUrls) {
            if (!rootCfg.consumedAutoRefUrls.includes(u)) rootCfg.consumedAutoRefUrls.push(u);
        }
        if (rootCfg.consumedAutoRefUrls.length > 60) {
            rootCfg.consumedAutoRefUrls.splice(0, rootCfg.consumedAutoRefUrls.length - 60);
        }
        saveRootConfig();
        const ctx = getTavernContext();
        const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
        for (const m of chat) {
            const gs = m?.extra?.pocket_artbook?.groups;
            if (!Array.isArray(gs)) continue;
            for (const g of gs) {
                for (const im of (g?.images || [])) {
                    if (im?.url && sentUrls.has(im.url)) {
                        im.sentAsRefCount = (Number(im.sentAsRefCount) || 0) + 1;
                    }
                }
            }
        }
        for (const g of (rootCfg.albumIndex || [])) {
            for (const im of (g?.images || [])) {
                if (im?.url && sentUrls.has(im.url)) {
                    im.sentAsRefCount = (Number(im.sentAsRefCount) || 0) + 1;
                }
            }
        }
        saveRootConfig();
    }
}

async function generateSingleSlotInGroup(
    mesId,
    groupId,
    slotIdx,
    parentAbortCtrl = null,
    { liveFullMatchText = '', consumePinsOnSuccess = false } = {},
) {
    const root = getRootConfig();
    const { cfg } = getActiveProfile(root);
    const startMeta = getActiveSessionMeta();
    const ctx = getTavernContext();
    const msg = ctx?.chat?.[mesId];
    const group = msg?.extra?.pocket_artbook?.groups?.find((g) => g.id === groupId);
    const slot = group?.images?.[slotIdx];
    if (!group || !slot) return false;

    const busyKey = `${groupId}:${slotIdx}`;
    const abortCtrl = parentAbortCtrl || new AbortController();
    runtime.slotBusyKeys.add(busyKey);
    runtime.slotAbortByKey.set(busyKey, abortCtrl);
    slot.error = '';
    rerenderMessageHost(mesId);

    let framePresence = slot.charsInFrame || 'auto';
    const liveCharNm = String(group.characterName || ctx?.name2 || '').trim();
    const liveUserNm = String(ctx?.name1 || '').trim();
    const prmLow = String(slot.prompt || '').toLowerCase();
    const promptMentionsChar = Boolean(liveCharNm && liveCharNm.length >= 2 && prmLow.includes(liveCharNm.toLowerCase()));
    const promptMentionsUser = Boolean(liveUserNm && liveUserNm.length >= 2 && prmLow.includes(liveUserNm.toLowerCase()));
    if (group.allowCharacters !== false && (promptMentionsChar || promptMentionsUser)) {
        if (framePresence === 'none') {
            framePresence = (promptMentionsChar && promptMentionsUser) ? 'both' : (promptMentionsChar ? 'char_only' : 'user_only');
        } else if (framePresence === 'char_only' && promptMentionsUser) {
            framePresence = 'both';
        } else if (framePresence === 'user_only' && promptMentionsChar) {
            framePresence = 'both';
        }
    }
    const allowChars = group.allowCharacters !== false && framePresence !== 'none';
    let renderedOk = false;

    try {
        await ensureLiveSillyImagesBridge();
        const extraCustomStyle = String(cfg.customStyleText || '').trim();
        const promptForEngine = extraCustomStyle
            ? `${extraCustomStyle}\n\n${slot.prompt}`
            : slot.prompt;

        const matchCtx = !allowChars ? '' : (liveFullMatchText || slot.matchContext || group.characterName || '');
        const {
            refMode,
            pickedUids,
            refOverride,
            sendCharAvatarOverride,
            sendUserAvatarOverride,
        } = resolveEffectiveRefOptions(cfg, matchCtx, allowChars, framePresence);
        const extraContextRefs = allowChars ? buildContextArtsPayloadForSlot(root, cfg, group, slotIdx) : [];

        const slotAspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource || 'auto', cfg.imageProfileId);
        const reqAspect = group.requestedAspectRatio || cfg.imageAspectRatio || 'ai_auto';
        const rawEffectiveAspect = (!reqAspect || reqAspect === 'ai_auto')
            ? (slot.aspectRatio || 'native')
            : reqAspect;
        const effectiveAspect = rawEffectiveAspect === 'native'
            ? 'native'
            : coerceAspectToSupported(rawEffectiveAspect, slotAspectInfo.supportedIds);
        slot.resolvedAspect = effectiveAspect !== 'native' ? effectiveAspect : (slot.aspectRatio || '');

        const dataUrl = await generateCharacterPortrait(promptForEngine, {
            imageSource: cfg.imageSource || 'auto',
            imageProfileId: cfg.imageProfileId || '',
            imageStyleId: cfg.imageStyleId || '',
            styleWrapMode: 'sillyimages_tag',
            imageNegativeId: cfg.imageNegativeId || '',
            imageCustomNegative: cfg.imageCustomNegative || '',
            stSdCustomStyle: cfg.stSdCustomStyle || cfg.customStyleText || '',
            aspectRatio: effectiveAspect,
            allowCharacters: allowChars,
            refMode,
            pickedRefUids: pickedUids,
            extraContextRefs,
            refMatchContext: matchCtx,
            refInstructionOverride: refOverride,
            sendCharAvatarOverride,
            sendUserAvatarOverride,
            signal: abortCtrl.signal,
        });

        if (abortCtrl.signal.aborted) return false;
        const fileUrl = await saveDataUrlZeroCompression(dataUrl, group.characterName || 'PocketArtbook');
        slot.url = fileUrl;
        slot.error = '';
        recordActualSentRefsOnSlotAndSourceArts(slot, extraContextRefs);
        renderedOk = true;

        if (consumePinsOnSuccess && allowChars) {
            consumePinnedContextArtsAfterSuccessfulBatch(root);
        }

        await saveChatIfSameSession(startMeta.chatId);
        await syncAlbumAndChatGroup(groupId, (g) => {
            g.images = sanitizeGroupRecordForSettingsDiet(group).images;
        }, startMeta.chatId);
    } catch (err) {
        if (!abortCtrl.signal.aborted) {
            slot.error = String(err?.message || err || 'Ошибка рендера арта');
            await saveChatIfSameSession(startMeta.chatId);
            await syncAlbumAndChatGroup(groupId, (g) => {
                if (g.images?.[slotIdx]) g.images[slotIdx].error = slot.error;
            }, startMeta.chatId);
        }
    } finally {
        runtime.slotBusyKeys.delete(busyKey);
        runtime.slotAbortByKey.delete(busyKey);
        rerenderMessageHost(mesId);
        renderAllChatMessages();
    }
    return renderedOk;
}


function getDraftStorageKey(mesId) {
    const meta = getActiveSessionMeta();
    const cid = String(meta?.chatId || 'default').slice(0, 80);
    return `pa_ref_draft_v1_${cid}_${mesId}`;
}
function saveRefinementDraft(mesId, text) {
    try {
        const k = getDraftStorageKey(mesId);
        if (String(text || '').trim()) globalThis.localStorage?.setItem(k, String(text));
        else globalThis.localStorage?.removeItem(k);
    } catch {}
}
function readSavedRefinementDraft(mesId) {
    try {
        return String(globalThis.localStorage?.getItem(getDraftStorageKey(mesId)) || '');
    } catch {
        return '';
    }
}

async function runSceneGeneration({
    mesId,
    actionKind = 'scene',
    customButton = null,
    allowCharacters = undefined,
    sceneScope = 'from_scene',
    withStoryCaption = undefined,
    conceptTextModeOverride = undefined,
    messageCountOverride = undefined,
    refinement = '',
}) {
    const root = getRootConfig();
    const { cfg } = getActiveProfile(root);
    const startMeta = getActiveSessionMeta();
    const ctx = getTavernContext();
    const msg = ctx?.chat?.[mesId];
    if (!msg) return;

    const restoreSnapshot = {
        mesId,
        kind: customButton ? 'custom' : actionKind,
        customBtnId: customButton ? customButton.id : '',
        label: customButton ? customButton.name : (BUILTIN_ACTIONS.find((a) => a.kind === actionKind)?.label || 'Арт'),
        charsMode: allowCharacters === false ? 'no' : (allowCharacters === true ? 'yes' : 'auto'),
        sceneScope: sceneScope || 'from_scene',
        withStory: Boolean(withStoryCaption),
        storyTouched: withStoryCaption !== undefined,
        conceptTextMode: conceptTextModeOverride || cfg.conceptTextMode || 'none',
        messageCount: messageCountOverride !== undefined ? messageCountOverride : (cfg.messageCount ?? 5),
        refinement: String(refinement || ''),
    };
    if (refinement) saveRefinementDraft(mesId, refinement);
    runtime.openPopoverMesId = null;
    runtime.pendingAction = null;
    runtime.errorByMesId.delete(mesId);

    const abortCtrl = new AbortController();
    const setStep = (txt) => {
        runtime.busyByMesId.set(mesId, { text: txt, abortCtrl });
        rerenderMessageHost(mesId);
    };

    const targetCount = Math.max(1, Math.min(4, Number(root.artCount) || 1));
    const effectiveMsgCount = messageCountOverride !== undefined ? messageCountOverride : cfg.messageCount;

    try {
        await ensureLiveSillyImagesBridge();

        let effectiveCharsMode = 'auto';
        if (allowCharacters === 'auto') effectiveCharsMode = 'auto';
        else if (allowCharacters === false || allowCharacters === 'no') effectiveCharsMode = 'no';
        else if (allowCharacters === true || allowCharacters === 'yes') effectiveCharsMode = 'yes';
        else if (customButton) {
            effectiveCharsMode = customButton.charsMode || (customButton.allowCharacters === false ? 'no' : 'auto');
        } else {
            effectiveCharsMode = resolveBuiltinAllowCharacters(actionKind) ? 'auto' : 'no';
        }
        const effectiveAllowChars = effectiveCharsMode !== 'no';

        const effectiveTransport = cfg.transportMode === 'json_schema' ? 'json_schema' : 'prefill_user_msg';
        const hideUserDef = !effectiveAllowChars || cfg.sendUserDef === false;
        const hideCharOnlyDef = !effectiveAllowChars || cfg.sendCharDef === false;
        const hideScenarioDef = cfg.sendScenarioDef === false;
        const hideLorebooksDef = cfg.sendLorebooksDef === false;
        const effectiveHideDefs = hideUserDef && hideCharOnlyDef && hideScenarioDef;

        const { sceneText, matchNamesText, compactMatchHint, characterName, messagesIncluded } = collectHonestSceneContext(mesId, {
            messageCount: effectiveMsgCount,
            transportMode: effectiveTransport,
            hideCharDefinitions: effectiveHideDefs,
            hideUserDef,
            hideCharOnlyDef,
            hideScenarioDef,
        });

        const activeRefPrompts = getActiveRefiningPromptTexts(root);
        setStep(`ИИ читает контекст (${messagesIncluded} сообщ.)...`);

        const isComicRun = actionKind === 'comic' || customButton?.buttonType === 'comic';
        const isConceptRun = ['character', 'item', 'location', 'map'].includes(actionKind) || customButton?.buttonType === 'concept';
        const effectiveConceptTextMode = conceptTextModeOverride || cfg.conceptTextMode || 'none';
        const autoPrevChatArt = (isComicRun && cfg.comicAutoContinuity !== false)
            ? findLatestChatArtForComicContinuity(mesId, root)
            : null;

        const resolvedWithStory = withStoryCaption !== undefined
            ? Boolean(withStoryCaption)
            : (cfg.storyCaptionMode === 'on' || (cfg.storyCaptionMode === 'auto' && sceneScope === 'new_scene'));

        const aspectInfoForAi = getSupportedAspectRatiosForImageConfig(cfg.imageSource || 'auto', cfg.imageProfileId);
        const aiAllowedRatios = getRandomAspectPoolForSupported(aspectInfoForAi.supportedIds);
        const rawReqAspect = cfg.imageAspectRatio || 'ai_auto';
        const requestedAspectRatio = (rawReqAspect === 'ai_auto' || rawReqAspect === 'native')
            ? rawReqAspect
            : coerceAspectToSupported(rawReqAspect, aspectInfoForAi.supportedIds);
        const liveUserName = String(ctx?.name1 || '').trim();
        const liveCharName = String(startMeta.characterName || characterName || ctx?.name2 || '').trim();

        const task = buildInstantArtbookTask({
            actionKind,
            customButton,
            artCount: targetCount,
            sceneScope,
            allowCharacters: effectiveCharsMode === 'auto' ? 'auto' : effectiveAllowChars,
            requestedAspectRatio,
            supportedAspectRatios: aiAllowedRatios,
            charName: liveCharName,
            userName: liveUserName,
            onArtLanguage: cfg.onArtLanguage || 'auto',
            customOnArtLanguage: cfg.customOnArtLanguage || '',
            conceptDensity: cfg.conceptDensity || 'max_almanac',
            conceptTextMode: effectiveConceptTextMode,
            conceptCustomNote: cfg.conceptCustomNote || '',
            comicPreset: cfg.comicPreset || 'auto',
            comicDelivery: cfg.comicDelivery || 'single_page',
            comicCustomNote: cfg.comicCustomNote || '',
            withStoryCaption: resolvedWithStory,
            transportMode: effectiveTransport,
            activeRefiningPrompts: activeRefPrompts,
            userRefinement: refinement,
            sceneContext: sceneText,
            recentLayouts: root.recentLayouts,
        });

        setInternalArtbookRunning(true);
        let rawLlmText = '';
        try {
            rawLlmText = await runLlmGeneration({
                system: task.system,
                user: task.user,
                presetCorrectionPrompt: task.presetCorrectionPrompt || '',
                jsonSchema: effectiveTransport === 'json_schema' ? buildArtbookBatchJsonSchema(aiAllowedRatios) : null,
                transportMode: effectiveTransport,
                reasoningEffortOverride: cfg.reasoningEffort || 'auto',
                stripActiveCharFromPreset: false,
                hideCharDefinitions: effectiveHideDefs,
                hideWorldInfo: hideLorebooksDef,
                hideUserDef,
                hideCharOnlyDef,
                hideScenarioDef,
                stream: false,
                signal: abortCtrl.signal,
            });
        } finally {
            setInternalArtbookRunning(false);
        }

        if (abortCtrl.signal.aborted) return;

        const batch = parseResilientBatchJson(rawLlmText, task.count);
        if (batch.layout_signature) {
            root.recentLayouts.push(batch.layout_signature);
            if (root.recentLayouts.length > 8) root.recentLayouts.splice(0, root.recentLayouts.length - 8);
            saveRootConfig();
        }

        if (!msg.extra || typeof msg.extra !== 'object') msg.extra = {};
        if (!msg.extra.pocket_artbook || typeof msg.extra.pocket_artbook !== 'object') {
            msg.extra.pocket_artbook = { groups: [], activeIndex: 0 };
        }
        if (!Array.isArray(msg.extra.pocket_artbook.groups)) msg.extra.pocket_artbook.groups = [];

        const rawDefCtx = cfg.defaultContextMode || 'auto';
        let initialCtxMode;
        if (rawDefCtx === 'auto') {
            initialCtxMode = sceneScope === 'new_scene' ? 'text_only' : 'none';
        } else if (sceneScope === 'new_scene' && rawDefCtx === 'none') {
            initialCtxMode = 'text_only';
        } else {
            initialCtxMode = rawDefCtx;
        }

        const liveFullMatchCtx = effectiveAllowChars ? `${matchNamesText}\n${refinement}` : '';
        const slimStoredMatchHint = effectiveAllowChars
            ? [compactMatchHint, String(refinement || '').trim().slice(0, 80)].filter(Boolean).join(' · ').slice(0, 220)
            : '';

        const groupRecord = {
            id: `pag_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            createdAt: Date.now(),
            chatId: startMeta.chatId,
            characterKey: startMeta.characterKey,
            characterName: startMeta.characterName || characterName,
            mesId,
            kind: customButton ? `custom:${customButton.id}` : actionKind,
            allowCharacters: effectiveAllowChars,
            isComic: isComicRun,
            isTextless: Boolean(
                task.isArtPlusStory
                || actionKind === 'scene'
                || customButton?.buttonType === 'scene'
                || (isConceptRun && effectiveConceptTextMode === 'none')
                || cfg.onArtLanguage === 'none'
            ),
            isArtPlusStory: Boolean(task.isArtPlusStory),
            autoPrevChatArt,
            sceneScope,
            requestedAspectRatio,
            title: batch.overall_title || (customButton ? customButton.name : 'Арт сцены'),
            hiddenDescription: batch.hidden_description || refinement || '',
            contextMode: initialCtxMode,
            images: batch.artworks.map((item) => ({
                url: '',
                caption: item.caption || batch.overall_title,
                storyCaption: item.story_caption || '',
                prompt: item.visual_prompt,
                charsInFrame: !effectiveAllowChars ? 'none' : (item.characters_in_frame || 'auto'),
                aspectRatio: item.aspect_ratio || '',
                resolvedAspect: '',
                matchContext: slimStoredMatchHint,
                error: '',
            })),
        };

        saveRefinementDraft(mesId, '');
        msg.extra.pocket_artbook.groups.push(groupRecord);
        msg.extra.pocket_artbook.activeIndex = msg.extra.pocket_artbook.groups.length - 1;
        await saveChatIfSameSession(startMeta.chatId);

        root.albumIndex.unshift(sanitizeGroupRecordForSettingsDiet(JSON.parse(JSON.stringify(groupRecord))));
        if (root.albumIndex.length > 300) root.albumIndex.length = 300;
        saveRootConfig();

        const useNativeSd = isNativeStSdActive(cfg.imageSource || 'auto');
        const engineName = useNativeSd ? 'SD Таверны' : 'Арт-гене';
        let anySlotSucceeded = false;

        for (let i = 0; i < groupRecord.images.length; i++) {
            if (abortCtrl.signal.aborted) break;
            const stepPrefix = groupRecord.images.length > 1
                ? `Рисуем арт ${i + 1} из ${groupRecord.images.length}...`
                : `Рисуем арт в ${engineName}...`;
            setStep(stepPrefix);
            const ok = await generateSingleSlotInGroup(mesId, groupRecord.id, i, abortCtrl, {
                liveFullMatchText: liveFullMatchCtx,
                consumePinsOnSuccess: false,
            });
            if (ok) anySlotSucceeded = true;
        }

        // Clear one-time autoPrevChatArt handle after initial batch & decrement manual pins ONCE per batch!
        if (groupRecord.autoPrevChatArt) {
            groupRecord.autoPrevChatArt = null;
        }
        if (anySlotSucceeded && effectiveAllowChars) {
            consumePinnedContextArtsAfterSuccessfulBatch(root);
        }
        if (anySlotSucceeded) {
            await saveChatIfSameSession(startMeta.chatId);
        }
    } catch (err) {
        if (restoreSnapshot.refinement) {
            runtime.openPopoverMesId = mesId;
            runtime.pendingAction = restoreSnapshot;
        }
        if (!abortCtrl.signal.aborted) {
            runtime.errorByMesId.set(mesId, String(err?.message || err || 'Ошибка сборки промпта'));
        }
    } finally {
        runtime.busyByMesId.delete(mesId);
        rerenderMessageHost(mesId);
        renderAllChatMessages();
    }
}

async function syncAlbumAndChatGroup(groupId, updater, expectedChatId = '') {
    const root = getRootConfig();
    const ctx = getTavernContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];

    const albIdx = root.albumIndex.findIndex((g) => g.id === groupId);
    if (albIdx >= 0) {
        updater(root.albumIndex[albIdx]);
        root.albumIndex[albIdx] = sanitizeGroupRecordForSettingsDiet(root.albumIndex[albIdx]);
        saveRootConfig();
    }
    for (let i = 0; i < chat.length; i++) {
        const gs = chat[i]?.extra?.pocket_artbook?.groups;
        if (!Array.isArray(gs)) continue;
        const gHit = gs.find((g) => g.id === groupId);
        if (gHit) {
            updater(gHit);
            await saveChatIfSameSession(expectedChatId);
            rerenderMessageHost(i);
            break;
        }
    }
}

async function deleteGroupEverywhere(groupId) {
    const root = getRootConfig();
    root.albumIndex = (root.albumIndex || []).filter((g) => g.id !== groupId);
    saveRootConfig();

    const ctx = getTavernContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    for (let i = 0; i < chat.length; i++) {
        const box = chat[i]?.extra?.pocket_artbook;
        if (!Array.isArray(box?.groups)) continue;
        if (box.groups.some((g) => g.id === groupId)) {
            box.groups = box.groups.filter((g) => g.id !== groupId);
            box.activeIndex = Math.max(0, Math.min(box.activeIndex || 0, Math.max(0, box.groups.length - 1)));
            await saveChatIfSameSession();
            rerenderMessageHost(i);
        }
    }
}

async function importUnindexedSillyImagesFromChatToAlbum() {
    const root = getRootConfig();
    const ctx = getTavernContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    const meta = getActiveSessionMeta();
    const siArts = extractSillyImagesFromChat(chat);
    if (siArts.length === 0) return 0;

    const existingUrls = new Set();
    for (const g of root.albumIndex) {
        for (const im of (g?.images || [])) if (im?.url) existingUrls.add(im.url);
    }
    for (const m of chat) {
        for (const g of (m?.extra?.pocket_artbook?.groups || [])) {
            for (const im of (g?.images || [])) if (im?.url) existingUrls.add(im.url);
        }
    }

    let imported = 0;
    for (const hit of siArts) {
        if (existingUrls.has(hit.url)) continue;
        existingUrls.add(hit.url);
        const rec = {
            id: `pag_si_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            createdAt: Date.now(),
            chatId: meta.chatId,
            characterKey: meta.characterKey,
            characterName: meta.characterName,
            mesId: hit.mesId,
            kind: 'sillyimages_import',
            allowCharacters: true,
            isComic: false,
            isArtPlusStory: false,
            sceneScope: 'from_scene',
            title: `Арт чата #${hit.mesId} (SillyImages)`,
            hiddenDescription: '',
            contextMode: 'none',
            images: [{
                url: hit.url,
                caption: `Сообщ. #${hit.mesId}`,
                storyCaption: '',
                prompt: hit.prompt || '',
                matchContext: meta.characterName || '',
                error: '',
            }],
        };
        root.albumIndex.unshift(rec);
        imported++;
    }
    if (imported > 0) {
        if (root.albumIndex.length > 300) root.albumIndex.length = 300;
        saveRootConfig();
    }
    return imported;
}

// ── IN-CHAT BOT FOOTER & CATEGORIZED POPOVER ──

function rerenderMessageHost(mesId) {
    const mesEl = document.querySelector(`#chat .mes[mesid="${mesId}"]`);
    if (mesEl) mountSingleBotMessage(mesEl);
}

function buildCategorizedPopoverSectionsHtml(root) {
    const allCats = root.categories || BUILTIN_CATEGORIES;
    const filter = runtime.popoverCatFilter || 'all';

    const grouped = [];
    for (const cat of allCats) {
        const btns = [];
        for (const ba of BUILTIN_ACTIONS) {
            if (ba.categoryId === cat.id) {
                btns.push({
                    isCustom: false,
                    kind: ba.kind,
                    label: ba.label,
                    allowCharacters: ba.allowCharacters,
                    iconHtml: ICONS[ba.iconKey] || ICONS.art,
                });
            }
        }
        for (const cb of (root.customButtons || [])) {
            const targetCat = allCats.some((c) => c.id === cb.categoryId) ? cb.categoryId : 'cat_custom';
            if (targetCat === cat.id) {
                btns.push({
                    isCustom: true,
                    id: cb.id,
                    label: cb.name,
                    iconHtml: cb.userIcon ? `<span class="pa-user-icon-glyph">${esc(cb.userIcon)}</span>` : ICONS.news,
                });
            }
        }
        if (btns.length > 0) {
            grouped.push({ cat, btns });
        }
    }

    const tabsHtml = `
        <div class="pa-cat-tabs">
            <button type="button" class="pa-cat-tab ${filter === 'all' ? 'pa-on' : ''}" data-pa="cat-filter" data-cid="all">Все</button>
            ${grouped.map((g) => `
                <button type="button" class="pa-cat-tab ${filter === g.cat.id ? 'pa-on' : ''}" data-pa="cat-filter" data-cid="${esc(g.cat.id)}">${esc(g.cat.name)}</button>
            `).join('')}
        </div>
    `;

    const shownGroups = filter === 'all' ? grouped : grouped.filter((g) => g.cat.id === filter);
    const sectionsHtml = shownGroups.map((g) => `
        <div class="pa-cat-sec">
            ${filter === 'all' ? `<div class="pa-cat-sec-title">${esc(g.cat.name)}</div>` : ''}
            <div class="pa-action-grid">
                ${g.btns.map((b) => b.isCustom ? `
                    <button type="button" class="pa-act-btn" data-pa="pick-custom" data-cbid="${esc(b.id)}" title="${esc(b.label)}">
                        <span class="pa-act-left">${b.iconHtml}<span class="pa-act-txt">${esc(b.label)}</span></span>
                        <span class="pa-star-mark">${ICONS.starFill}</span>
                    </button>
                ` : `
                    <button type="button" class="pa-act-btn" data-pa="pick" data-kind="${esc(b.kind)}" data-lbl="${esc(b.label)}" data-chars="${b.allowCharacters ? '1' : '0'}">
                        <span class="pa-act-left">${b.iconHtml}<span class="pa-act-txt">${esc(b.label)}</span></span>
                    </button>
                `).join('')}
            </div>
        </div>
    `).join('');

    return tabsHtml + sectionsHtml;
}

function mountSingleBotMessage(mesEl) {
    if (!mesEl || !(mesEl instanceof HTMLElement)) return;
    const rawId = mesEl.getAttribute('mesid');
    if (rawId === null) return;
    const mesId = Number(rawId);
    const ctx = getTavernContext();
    const msg = ctx?.chat?.[mesId];

    const oldHost = mesEl.querySelector('.pa-mes-host');
    if (!msg || msg.is_user || msg.is_system) {
        if (oldHost) oldHost.remove();
        return;
    }

    const root = getRootConfig();
    const { cfg } = getActiveProfile(root);
    const box = msg?.extra?.pocket_artbook;
    const groups = Array.isArray(box?.groups) ? box.groups : [];
    const busy = runtime.busyByMesId.get(mesId);
    const errText = runtime.errorByMesId.get(mesId);

    if (!root.showBotButton && groups.length === 0 && !busy && !errText) {
        if (oldHost) oldHost.remove();
        return;
    }

    const block = mesEl.querySelector('.mes_block') || mesEl;
    let host = oldHost;
    if (!host) {
        host = document.createElement('div');
        host.className = 'pa-mes-host';
        for (const evType of ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup']) {
            host.addEventListener(evType, (ev) => ev.stopPropagation());
        }
        block.appendChild(host);
    }
    host.setAttribute('data-theme', root.theme || 'dore');

    const isPopOpen = runtime.openPopoverMesId === mesId;
    const pending = (runtime.pendingAction && runtime.pendingAction.mesId === mesId) ? runtime.pendingAction : null;
    const curCount = Math.max(1, Math.min(4, Number(root.artCount) || 1));
    const curMsgCnt = pending && pending.messageCount !== undefined ? Number(pending.messageCount) : Number(cfg.messageCount ?? 5);

    const visibleRefs = getVisibleRefiningPrompts(root);
    const activeRefCount = visibleRefs.filter((rp) => isRefiningPromptActive(rp)).length;

    const activeIdx = Math.max(0, Math.min(Number(box?.activeIndex) || 0, Math.max(0, groups.length - 1)));
    const activeGroup = groups[activeIdx] || null;

    host.innerHTML = `
        ${root.showBotButton ? `
            <div class="pa-trigger-row">
                <button type="button" class="pa-art-btn ${isPopOpen ? 'pa-open' : ''}" data-pa="toggle-pop">
                    ${ICONS.art}<span>Арт</span>
                </button>
            </div>
        ` : ''}

        ${isPopOpen ? `
            <div class="pa-popover">
                <div class="pa-pop-top" style="flex-wrap:wrap;gap:8px">
                    <select class="pa-wand-style-sel" data-pa-pop-abpreset="1" title="Активный пресет настроек Pocket Artbook" style="max-width:195px">
                        <option value="__chat__" ${(getActiveProfile(root).mode === 'chat') ? 'selected' : ''}>Настройки: Только этот чат</option>
                        ${root.presets.map((pr) => `
                            <option value="${esc(pr.id)}" ${(getActiveProfile(root).mode !== 'chat' && root.activePresetId === pr.id) ? 'selected' : ''}>Пресет: ${esc(pr.name)}</option>
                        `).join('')}
                    </select>
                    <div style="display:inline-flex;align-items:center;gap:6px;margin-left:auto">
                        <span class="pa-pop-lbl">Шт.:</span>
                        <div class="pa-count-bar">
                            ${[1, 2, 3, 4].map((n) => `
                                <button type="button" class="pa-count-btn ${curCount === n ? 'pa-on' : ''}" data-pa="set-cnt" data-cnt="${n}">${n}</button>
                            `).join('')}
                        </div>
                    </div>
                </div>

                ${!pending ? buildCategorizedPopoverSectionsHtml(root) : `
                    <div class="pa-refine-box">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                            <strong style="font-size:15px;color:var(--ps-accent)">${esc(pending.label)} · ${curCount} шт.</strong>
                            <button type="button" class="pa-mini-btn" data-pa="back-grid">${ICONS.left}<span>Назад</span></button>
                        </div>

                        <textarea class="pa-idea-ta" id="pa-ref-ta-${mesId}" placeholder="${pending.kind === 'idea' ? 'Напиши свою идею для арта...' : 'Уточнение от себя (необязательно — все настройки уже взяты из твоего пресета)...'}">${esc(pending.refinement || '')}</textarea>

                        <button type="button" class="pa-go-btn" data-pa="confirm-run">
                            ${ICONS.spark}<span>Нарисовать</span>
                        </button>

                        <details class="pa-mini-addon" ${runtime.addonOpenMesId === mesId ? 'open' : ''}>
                            <summary>
                                <span>Разово изменить параметры (стиль, формат, герои, сюжет)</span>
                                <span class="pa-addon-dot">${activeRefCount > 0 ? `уточнялок: ${activeRefCount}` : ''}</span>
                            </summary>
                            <div class="pa-mini-addon-body" style="display:flex;flex-direction:column;gap:8px">
                                <div class="ps-seg ps-seg-3" style="width:100%">
                                    <button type="button" class="ps-seg-btn ${(pending.charsMode || 'auto') === 'auto' ? 'ps-on' : ''}" data-pa="set-pop-chars" data-cm="auto">Герои: Авто (ИИ)</button>
                                    <button type="button" class="ps-seg-btn ${pending.charsMode === 'yes' ? 'ps-on' : ''}" data-pa="set-pop-chars" data-cm="yes">Есть герои</button>
                                    <button type="button" class="ps-seg-btn ${pending.charsMode === 'no' ? 'ps-on' : ''}" data-pa="set-pop-chars" data-cm="no">Без героев</button>
                                </div>

                                ${(() => {
                                    const useNativeSdPop = isNativeStSdActive(cfg.imageSource || 'auto');
                                    const popBuckets = listImageExtensionBuckets();
                                    const popBucket = popBuckets.find((b) => (cfg.imageSource === 'auto' || cfg.imageSource === 'iig') ? b.enabled : b.key === cfg.imageSource) || popBuckets[0] || null;
                                    const popProfiles = Array.isArray(popBucket?.profiles) ? popBucket.profiles : [];
                                    const validProfId = (cfg.imageProfileId && popProfiles.some((p) => p.id === cfg.imageProfileId)) ? cfg.imageProfileId : '';
                                    const popAspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource || 'auto', validProfId);
                                    const popAiPool = getRandomAspectPoolForSupported(popAspectInfo.supportedIds);
                                    const rawAsp = cfg.imageAspectRatio || 'ai_auto';
                                    const curAsp = (rawAsp === 'ai_auto' || rawAsp === 'native')
                                        ? rawAsp
                                        : coerceAspectToSupported(rawAsp, popAspectInfo.supportedIds);
                                    const aspOptionsHtml = (Array.isArray(popAspectInfo.options) && popAspectInfo.options.length > 0)
                                        ? popAspectInfo.options.map((opt) => `<option value="${esc(opt.id)}" ${curAsp === opt.id ? 'selected' : ''}>Формат: ${esc(opt.studioLabelRu || opt.label || opt.id)}</option>`).join('')
                                        : popAspectInfo.supportedIds.map((id) => `<option value="${esc(id)}" ${curAsp === id ? 'selected' : ''}>Формат: ${esc(id)}</option>`).join('');
                                    const aspSelectHtml = `
                                        <select class="ps-select" data-pa-pop-aspect="1" title="Разрешение / формат кадра">
                                            <option value="ai_auto" ${curAsp === 'ai_auto' ? 'selected' : ''}>Формат: Авто (выберет ИИ · ${esc(popAiPool.length)} форм.)</option>
                                            <option value="native" ${curAsp === 'native' ? 'selected' : ''}>Формат: ${esc(popAspectInfo.studioNativeLabelRu || `Как в профиле (${popAspectInfo.inheritedSummaryRu || '1:1'})`)}</option>
                                            ${aspOptionsHtml}
                                        </select>
                                    `;
                                    if (useNativeSdPop) return aspSelectHtml;
                                    const popStyles = Array.isArray(popBucket?.styles) ? popBucket.styles : [];
                                    const profSelectHtml = (popBucket && popProfiles.length > 1) ? `
                                        <select class="ps-select" data-pa-pop-profile="1" title="Профиль подключения SillyImages">
                                            <option value="" ${!validProfId ? 'selected' : ''}>Профиль SI: Активный (${esc(popBucket.activeProfileName || 'SillyImages')})</option>
                                            ${popProfiles.map((p) => `<option value="${esc(p.id)}" ${validProfId === p.id ? 'selected' : ''}>Профиль SI: ${esc(p.name || p.apiType)}</option>`).join('')}
                                        </select>
                                    ` : '';
                                    const actStyleLbl = popBucket?.activeStyleName ? ` (${popBucket.activeStyleName})` : '';
                                    const styleSelectHtml = (popBucket && popStyles.length > 0) ? `
                                        <select class="ps-select" data-pa-pop-style="1" title="Стиль рисовки из SillyImages">
                                            <option value="" ${!cfg.imageStyleId ? 'selected' : ''}>Стиль: Активный${esc(actStyleLbl)}</option>
                                            <option value="__none__" ${cfg.imageStyleId === '__none__' ? 'selected' : ''}>Стиль: Без стиля</option>
                                            ${popStyles.map((s) => `<option value="${esc(s.id)}" ${cfg.imageStyleId === s.id ? 'selected' : ''}>Стиль: ${esc(s.name)}</option>`).join('')}
                                        </select>
                                    ` : '';
                                    return `
                                        <div style="display:flex;flex-direction:column;gap:8px;width:100%">
                                            ${profSelectHtml}
                                            ${styleSelectHtml}
                                            ${aspSelectHtml}
                                        </div>
                                    `;
                                })()}

                                ${(pending.kind === 'comic' || (pending.customBtnId && root.customButtons.find((x) => x.id === pending.customBtnId)?.buttonType === 'comic')) ? `
                                    <div style="display:flex;flex-direction:column;gap:8px;width:100%">
                                        <select class="ps-select" data-pa-comic-preset="1">
                                            ${COMIC_PRESET_OPTIONS.map((cp) => `
                                                <option value="${esc(cp.id)}" ${(cfg.comicPreset || 'auto') === cp.id ? 'selected' : ''}>Комикс: ${esc(cp.label)}</option>
                                            `).join('')}
                                        </select>
                                        <select class="ps-select" data-pa-comic-deliv="1">
                                            ${COMIC_DELIVERY_OPTIONS.map((cd) => `
                                                <option value="${esc(cd.id)}" ${(cfg.comicDelivery || 'single_page') === cd.id ? 'selected' : ''}>${esc(cd.label)}</option>
                                            `).join('')}
                                        </select>
                                    </div>
                                ` : (['character', 'item', 'location', 'map'].includes(pending.kind) || (pending.customBtnId && root.customButtons.find((x) => x.id === pending.customBtnId)?.buttonType === 'concept')) ? `
                                    <div style="display:flex;flex-direction:column;gap:8px;width:100%">
                                        <select class="ps-select" data-pa-concept-density="1">
                                            <option value="auto" ${cfg.conceptDensity === 'auto' ? 'selected' : ''}>Авто (для своих кнопок)</option>
                                            <option value="max_almanac" ${(cfg.conceptDensity || 'max_almanac') === 'max_almanac' ? 'selected' : ''}>Богатая мозаика</option>
                                            <option value="balanced" ${cfg.conceptDensity === 'balanced' ? 'selected' : ''}>Средний лист</option>
                                            <option value="focused" ${cfg.conceptDensity === 'focused' ? 'selected' : ''}>Крупный фокус</option>
                                        </select>
                                        <div class="ps-seg ps-seg-2">
                                            ${CONCEPT_TEXT_MODE_OPTIONS.map((ct) => `
                                                <button type="button" class="ps-seg-btn ${(pending.conceptTextMode || cfg.conceptTextMode || 'none') === ct.id ? 'ps-on' : ''}" data-pa="set-pop-ctxt" data-val="${esc(ct.id)}">${esc(ct.label)}</button>
                                            `).join('')}
                                        </div>
                                    </div>
                                ` : ''}

                                <div class="ps-seg ps-seg-2" style="width:100%">
                                    <button type="button" class="ps-seg-btn ${pending.sceneScope !== 'new_scene' ? 'ps-on' : ''}" data-pa="set-scope" data-sc="from_scene">Из текущей сцены</button>
                                    <button type="button" class="ps-seg-btn ${pending.sceneScope === 'new_scene' ? 'ps-on' : ''}" data-pa="set-scope" data-sc="new_scene">Развитие сюжета</button>
                                </div>

                                ${((pending.kind === 'comic' || (pending.customBtnId && root.customButtons.find((x) => x.id === pending.customBtnId)?.buttonType === 'comic')) && (cfg.comicDelivery || 'single_page') === 'art_plus_story') ? '' : `
                                    <div class="ps-seg ps-seg-2" style="width:100%">
                                        <button type="button" class="ps-seg-btn ${!pending.withStory ? 'ps-on' : ''}" data-pa="set-story" data-val="0">Только арт</button>
                                        <button type="button" class="ps-seg-btn ${pending.withStory ? 'ps-on' : ''}" data-pa="set-story" data-val="1">Арт + рассказ под ним</button>
                                    </div>
                                `}

                                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;width:100%">
                                    <span class="pa-pop-lbl">Сообщений чата:</span>
                                    <div style="display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap">
                                        ${[1, 3, 5, 10, 0].map((n) => `
                                            <button type="button" class="pa-count-btn ${curMsgCnt === n ? 'pa-on' : ''}" data-pa="set-pop-mcnt" data-n="${n}">${n === 0 ? 'Все' : n}</button>
                                        `).join('')}
                                        <input type="number" min="1" max="500" class="ps-in" data-pa-custom-mcnt="1" value="${curMsgCnt > 0 ? curMsgCnt : ''}" placeholder="Свое" style="width:58px !important;height:26px !important;padding:0 6px !important;font-size:11.6px !important;text-align:center" />
                                    </div>
                                </div>

                                <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;width:100%">
                                    ${visibleRefs.map((rp) => {
                                        const on = isRefiningPromptActive(rp);
                                        const tag = rp.scope === 'chat' ? ' [Чат]' : '';
                                        return `
                                            <button type="button" class="pa-ref-pill ${on ? 'pa-on' : ''}" data-pa="toggle-ref-prompt" data-rpid="${esc(rp.id)}">
                                                <span>${esc(rp.name + tag)}</span>
                                            </button>
                                        `;
                                    }).join('')}
                                    <button type="button" class="pa-mini-btn" data-pa="open-ref-manager">${ICONS.pen}<span>Промпты уточнения</span></button>
                                </div>
                            </div>
                        </details>                    </div>
                `}
            </div>
        ` : ''}

        ${busy ? `
            <div class="pa-inline-status">
                <div class="pa-inline-status-left">${ICONS.spin}<span class="pa-inline-status-txt">${esc(busy.text)}</span></div>
                <button type="button" class="pa-mini-btn" data-pa="abort">Стоп</button>
            </div>
        ` : ''}

        ${errText ? `
            <div class="pa-inline-err">
                <span style="flex:1">${esc(errText)}</span>
                <div style="display:flex;gap:5px">
                    <button type="button" class="pa-mini-btn" data-pa="open-insp">Инспектор</button>
                    <button type="button" class="pa-mini-btn" data-pa="hide-err">${ICONS.close}</button>
                </div>
            </div>
        ` : ''}

        ${activeGroup ? `
            <div class="pa-chat-group">
                <div class="pa-chat-group-head">
                    <span style="font-weight:600;color:var(--ps-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
                        ${activeGroup.sceneScope === 'new_scene' ? '<span class="pa-scope-tag">Новая сцена</span>' : ''}${esc(activeGroup.title)}${groups.length > 1 ? ` (${activeIdx + 1}/${groups.length})` : ''}
                    </span>
                    <div style="display:flex;gap:4px">
                        ${groups.length > 1 ? `
                            <button type="button" class="pa-mini-btn" data-pa="prev-grp">${ICONS.left}</button>
                            <button type="button" class="pa-mini-btn" data-pa="next-grp">${ICONS.right}</button>
                        ` : ''}
                        <button type="button" class="pa-mini-btn" data-pa="open-album">В Альбоме</button>
                        <button type="button" class="pa-mini-btn" data-pa="del-grp" style="${runtime.confirmDeleteGroupId === activeGroup.id ? 'border-color:#ef7b7b;color:#f5b5b5' : ''}">
                            ${ICONS.trash}<span>${runtime.confirmDeleteGroupId === activeGroup.id ? 'Убрать из чата?' : ''}</span>
                        </button>
                    </div>
                </div>

                <div class="${(!activeGroup.isArtPlusStory && (activeGroup.images?.length || 0) > 1) ? 'pa-chat-images-multi' : 'pa-chat-images-1'}" style="${activeGroup.isArtPlusStory ? 'display:flex;flex-direction:column;gap:8px;padding:6px' : ''}">
                    ${(activeGroup.images || []).map((im, sIdx) => {
                        const slotKey = `${activeGroup.id}:${sIdx}`;
                        const slotBusy = runtime.slotBusyKeys.has(slotKey);
                        const editOpen = runtime.editingSlotPromptKey === slotKey;
                        const aiOpen = runtime.aiRefineSlotKey === slotKey;
                        const pinOpen = runtime.pinMenuSlotKey === slotKey;
                        const activePin = (root.pinnedContextArts || []).find((p) => p.url && p.url === im.url && (p.remainingUses === -1 || p.remainingUses > 0));
                        const pinLabel = activePin
                            ? (activePin.remainingUses === -1 ? 'Арт-ген: Всегда' : `Арт-ген: ${activePin.remainingUses}x`)
                            : 'В Арт-ген';

                        const manualPromptDrawerHtml = editOpen ? `
                            <div class="pa-slot-ai-drawer">
                                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                                    <span class="ps-sub">Английский промпт кадра #${sIdx + 1}:</span>
                                    <button type="button" class="pa-mini-btn" data-pa="copy-slot-prm" data-sidx="${sIdx}">${ICONS.copy}<span>${runtime.copiedPromptToastKey === slotKey ? 'Скопировано' : 'Копировать'}</span></button>
                                </div>
                                <textarea class="pa-idea-ta" data-slot-prm="${sIdx}" style="min-height:76px">${esc(im.prompt || '')}</textarea>
                                <button type="button" class="pa-go-btn" data-pa="regen-slot" data-sidx="${sIdx}" style="min-height:30px;font-size:11.8px">${ICONS.refresh}<span>Сохранить промпт и перерисовать</span></button>
                            </div>
                        ` : '';

                        const aiDrawerHtml = aiOpen ? `
                            <div class="pa-slot-ai-drawer">
                                <textarea class="pa-idea-ta" data-slot-aifeed="${sIdx}" style="min-height:56px" placeholder="Напиши ИИ, что пошло не так или что поменять...">${esc(runtime.aiRefineDraft)}</textarea>
                                <button type="button" class="pa-go-btn" data-pa="run-ai-slot" data-sidx="${sIdx}" style="min-height:30px;font-size:11.8px">${ICONS.spark}<span>Исправить с ИИ и перерисовать</span></button>
                            </div>
                        ` : '';

                        const pinMenuHtml = pinOpen ? `
                            <div class="pa-pin-menu">
                                <span style="color:var(--ps-muted)">В Арт-ген (одежда/сцена):</span>
                                <div style="display:flex;gap:4px;flex-wrap:wrap">
                                    ${[1, 2, 3, 5].map((cnt) => `
                                        <button type="button" class="pa-count-btn ${activePin?.remainingUses === cnt ? 'pa-on' : ''}" data-pa="pin-art-cnt" data-sidx="${sIdx}" data-cnt="${cnt}">${cnt}x</button>
                                    `).join('')}
                                    <button type="button" class="pa-count-btn ${activePin?.remainingUses === -1 ? 'pa-on' : ''}" data-pa="pin-art-cnt" data-sidx="${sIdx}" data-cnt="-1">Всегда</button>
                                    ${activePin ? `<button type="button" class="pa-mini-btn" data-pa="pin-art-cnt" data-sidx="${sIdx}" data-cnt="0">Снять</button>` : ''}
                                </div>
                            </div>
                        ` : '';

                        const storyCapHtml = im.storyCaption ? `
                            <div class="pa-frame-story-cap">
                                ${im.caption ? `<div class="pa-frame-story-head">${esc(im.caption)}</div>` : ''}
                                <div>${esc(im.storyCaption)}</div>
                            </div>
                        ` : '';

                        if (slotBusy) {
                            return `<div class="pa-slot-wrap"><div class="pa-slot-busy">${ICONS.spin}<span>Обновляем арт #${sIdx + 1}...</span></div></div>`;
                        }
                        if (im.error || !im.url) {
                            return `
                                <div class="pa-slot-wrap">
                                    <div class="pa-slot-failed">
                                        <div class="pa-slot-err-msg"><strong>Арт #${sIdx + 1} не создался:</strong> ${esc(im.error || 'Ожидание рендера')}</div>
                                        <div style="display:flex;gap:5px;flex-wrap:wrap">
                                            <button type="button" class="pa-go-btn" data-pa="regen-slot" data-sidx="${sIdx}" style="flex:1;min-height:30px;font-size:11.8px">${ICONS.refresh}<span>Повторить</span></button>
                                            <button type="button" class="pa-mini-btn" data-pa="toggle-ai-slot" data-sidx="${sIdx}">${ICONS.spark}<span>Правка с ИИ</span></button>
                                            <button type="button" class="pa-mini-btn" data-pa="edit-slot-prm" data-sidx="${sIdx}">${ICONS.pen}<span>Промпт</span></button>
                                            <button type="button" class="pa-mini-btn" data-pa="del-slot" data-sidx="${sIdx}">${ICONS.close}</button>
                                        </div>
                                    </div>
                                    ${manualPromptDrawerHtml}
                                    ${aiDrawerHtml}
                                </div>
                            `;
                        }
                        const totalImgs = (activeGroup.images || []).length;
                        const frameAspectBadge = im.resolvedAspect || im.aspectRatio || '';
                        const frameNoPeople = activeGroup.allowCharacters === false || im.charsInFrame === 'none';
                        const remUses = activePin ? Number(activePin.remainingUses) : 0;
                        const latestAutoCandidate = (!activePin && cfg.comicAutoContinuity !== false)
                            ? findLatestChatArtForComicContinuity(null, root)
                            : null;
                        const isAutoComicStandby = Boolean(
                            !activePin
                            && !im.blockAutoContinuity
                            && cfg.comicAutoContinuity !== false
                            && latestAutoCandidate?.url
                            && latestAutoCandidate.url === im.url
                        );
                        const sentTimes = Number(im.sentAsRefCount) || 0;
                        const sentHistoryNote = sentTimes > 0 ? ` · Отправлялось: ${sentTimes} раз` : ' · Ещё не отправлялось';
                        const timerStatusText = activePin
                            ? (remUses === -1
                                ? `В след. арты: Постоянно${sentHistoryNote}`
                                : `В след. арты: таймер ${remUses} раз(а)${sentHistoryNote}`)
                            : (isAutoComicStandby
                                ? `Авто-таймер: 1 раз (след. Комикс)${sentHistoryNote}`
                                : `В след. арты: Не отправляется${sentHistoryNote}`);

                        return `
                            <div class="pa-slot-wrap">
                                <img src="${esc(im.url)}" data-pa-zoom="${esc(im.url)}" data-pa-ztitle="${esc(im.caption || activeGroup.title)}" alt="${esc(im.caption || '')}" loading="lazy" />
                                ${storyCapHtml}
                                <div class="pa-slot-underbar">
                                    <div class="pa-slot-meta">
                                        <span>${totalImgs > 1 ? `Кадр ${sIdx + 1} из ${totalImgs}` : esc(im.caption || 'Иллюстрация')}</span>
                                        ${frameAspectBadge ? `<span class="pa-scope-tag" style="margin:0">${esc(frameAspectBadge)}</span>` : ''}
                                        ${frameNoPeople ? `<span class="pa-scope-tag" style="margin:0">Без героев</span>` : ''}
                                    </div>
                                    <div class="pa-slot-actions">
                                        <button type="button" class="pa-mini-btn" data-pa="toggle-ai-slot" data-sidx="${sIdx}">${ICONS.spark}<span>Правка с ИИ</span></button>
                                        <button type="button" class="pa-mini-btn" data-pa="edit-slot-prm" data-sidx="${sIdx}">${ICONS.pen}<span>Промпт</span></button>
                                        <button type="button" class="pa-mini-btn" data-pa="regen-slot" data-sidx="${sIdx}" title="Перерисовать кадр">${ICONS.refresh}</button>
                                    </div>
                                </div>
                                ${im.usedRefsSummary ? `
                                    <div class="pa-slot-timer-row" style="font-size:11.8px;padding:6px 12px !important">
                                        <span style="color:var(--ps-muted)">Рефы при создании этого кадра: <strong style="color:var(--ps-text)">${esc(im.usedRefsSummary)}</strong></span>
                                    </div>
                                ` : ''}
                                ${!frameNoPeople ? `
                                    <div class="pa-slot-timer-row ${(activePin || isAutoComicStandby) ? 'pa-timer-active' : ''}">
                                        <span class="pa-slot-timer-lbl">${esc(timerStatusText)}</span>
                                        <select class="pa-wand-style-sel" data-pa-pin-sel="${sIdx}" style="max-width:190px">
                                            <option value="off" ${(!activePin && !isAutoComicStandby) ? 'selected' : ''}>Не отправлять (выкл.)</option>
                                            ${cfg.comicAutoContinuity !== false ? `<option value="auto_comic" ${isAutoComicStandby ? 'selected' : ''}>Авто: таймер 1 раз (Комикс)</option>` : ''}
                                            ${(activePin && remUses > 0 && ![1, 2, 3, 5].includes(remUses)) ? `<option value="${remUses}" selected>Таймер: осталось ${remUses} раза</option>` : ''}
                                            <option value="1" ${remUses === 1 ? 'selected' : ''}>${remUses === 1 ? 'Таймер: остался 1 раз' : 'На 1 след. арт (1 раз)'}</option>
                                            <option value="2" ${remUses === 2 ? 'selected' : ''}>${remUses === 2 ? 'Таймер: осталось 2 раза' : 'На 2 след. арта (2 раза)'}</option>
                                            <option value="3" ${remUses === 3 ? 'selected' : ''}>${remUses === 3 ? 'Таймер: осталось 3 раза' : 'На 3 след. арта (3 раза)'}</option>
                                            <option value="5" ${remUses === 5 ? 'selected' : ''}>${remUses === 5 ? 'Таймер: осталось 5 раз' : 'На 5 след. артов (5 раз)'}</option>
                                            <option value="-1" ${remUses === -1 ? 'selected' : ''}>Постоянно в этом чате</option>
                                        </select>
                                    </div>
                                ` : ''}
                                ${manualPromptDrawerHtml}
                                ${aiDrawerHtml}
                            </div>
                        `;
                    }).join('')}
                </div>

                <div class="pa-chat-foot-bar">
                    <span>Для Бота в чате:</span>
                    <select class="pa-wand-style-sel" data-pa-ctx-sel="1" style="max-width:215px">
                        <option value="none" ${(activeGroup.contextMode || 'none') === 'none' ? 'selected' : ''}>Скрыто от Бота (0 токенов)</option>
                        <option value="text_only" ${(activeGroup.contextMode === 'text_only' || activeGroup.contextMode === 'text') ? 'selected' : ''}>Бот знает описание и реплики</option>
                        <option value="art_only" ${activeGroup.contextMode === 'art_only' ? 'selected' : ''}>Бот видит само фото</option>
                        <option value="both" ${activeGroup.contextMode === 'both' ? 'selected' : ''}>Бот видит фото + описание</option>
                    </select>
                </div>
            </div>
        ` : ''}
    `;

    host.querySelectorAll('[data-pa-zoom]').forEach((img) => {
        img.addEventListener('click', (e) => {
            e.stopPropagation();
            openZoom(img.dataset.paZoom, img.dataset.paZtitle);
        });
    });

    const ctxSel = host.querySelector('[data-pa-ctx-sel]');
    if (ctxSel && activeGroup) {
        ctxSel.addEventListener('click', (e) => e.stopPropagation());
        ctxSel.addEventListener('change', async (e) => {
            e.stopPropagation();
            await syncAlbumAndChatGroup(activeGroup.id, (g) => { g.contextMode = ctxSel.value; });
        });
    }

    const refTa = host.querySelector(`#pa-ref-ta-${mesId}`);
    if (refTa && pending) refTa.addEventListener('input', () => { pending.refinement = refTa.value; saveRefinementDraft(mesId, refTa.value); });

    const customMcntIn = host.querySelector('[data-pa-custom-mcnt]');
    if (customMcntIn && pending) {
        customMcntIn.addEventListener('click', (e) => e.stopPropagation());
        customMcntIn.addEventListener('input', () => {
            const v = Number(customMcntIn.value);
            if (Number.isFinite(v) && v >= 1) {
                const clamped = Math.min(500, Math.round(v));
                pending.messageCount = clamped;
                cfg.messageCount = clamped;
                saveRootConfig();
                host.querySelectorAll('[data-pa="set-pop-mcnt"]').forEach((b) => {
                    b.classList.toggle('pa-on', Number(b.dataset.n) === clamped);
                });
            }
        });
    }

    const popAbPresetSel = host.querySelector('[data-pa-pop-abpreset]');
    if (popAbPresetSel) {
        popAbPresetSel.addEventListener('click', (e) => e.stopPropagation());
        popAbPresetSel.addEventListener('change', (e) => {
            e.stopPropagation();
            const val = popAbPresetSel.value;
            const meta = getActiveSessionMeta();
            if (val === '__chat__' && meta.chatId) {
                if (!root.chatProfiles[meta.chatId]) {
                    root.chatProfiles[meta.chatId] = { enabled: true, data: JSON.parse(JSON.stringify(cfg)) };
                } else {
                    root.chatProfiles[meta.chatId].enabled = true;
                }
            } else {
                if (meta.chatId && root.chatProfiles[meta.chatId]) root.chatProfiles[meta.chatId].enabled = false;
                if (root.presets.some((p) => p.id === val)) root.activePresetId = val;
            }
            saveRootConfig();
            mountSingleBotMessage(mesEl);
        });
    }
    const popProfileSel = host.querySelector('[data-pa-pop-profile]');
    if (popProfileSel) {
        popProfileSel.addEventListener('click', (e) => e.stopPropagation());
        popProfileSel.addEventListener('change', (e) => {
            e.stopPropagation();
            cfg.imageProfileId = popProfileSel.value;
            const nextInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource || 'auto', cfg.imageProfileId);
            if (cfg.imageAspectRatio && cfg.imageAspectRatio !== 'ai_auto' && cfg.imageAspectRatio !== 'native') {
                cfg.imageAspectRatio = coerceAspectToSupported(cfg.imageAspectRatio, nextInfo.supportedIds);
            }
            saveRootConfig();
            mountSingleBotMessage(mesEl);
            if (document.getElementById('pa-main-dialog')?.open) renderMainArtbookWindow();
        });
    }
    const popStyleSel = host.querySelector('[data-pa-pop-style]');
    if (popStyleSel) {
        popStyleSel.addEventListener('click', (e) => e.stopPropagation());
        popStyleSel.addEventListener('change', (e) => { e.stopPropagation(); cfg.imageStyleId = popStyleSel.value; saveRootConfig(); });
    }
    const popAspectSel = host.querySelector('[data-pa-pop-aspect]');
    if (popAspectSel) {
        popAspectSel.addEventListener('click', (e) => e.stopPropagation());
        popAspectSel.addEventListener('change', (e) => {
            e.stopPropagation();
            cfg.imageAspectRatio = popAspectSel.value;
            saveRootConfig();
            if (document.getElementById('pa-main-dialog')?.open) renderMainArtbookWindow();
        });
    }
    host.querySelectorAll('select[data-pa-pin-sel]').forEach((pinSel) => {
        pinSel.addEventListener('click', (e) => e.stopPropagation());
        pinSel.addEventListener('change', async (e) => {
            e.stopPropagation();
            if (!activeGroup) return;
            const sIdx = Number(pinSel.dataset.paPinSel);
            const rawVal = String(pinSel.value || 'off');
            const imgObj = activeGroup.images?.[sIdx];
            if (!imgObj?.url) return;
            const meta = getActiveSessionMeta();
            root.pinnedContextArts = (root.pinnedContextArts || []).filter((p) => p.url !== imgObj.url);
            if (rawVal === 'off' || rawVal === '0') {
                imgObj.blockAutoContinuity = true;
            } else if (rawVal === 'auto_comic') {
                imgObj.blockAutoContinuity = false;
                imgObj.sentAsRefCount = 0;
                root.consumedAutoRefUrls = (root.consumedAutoRefUrls || []).filter((u) => u !== imgObj.url);
                if (cfg.comicAutoContinuity === false) cfg.comicAutoContinuity = true;
            } else {
                const cnt = Number(rawVal);
                imgObj.blockAutoContinuity = false;
                if (Number.isFinite(cnt) && cnt !== 0) {
                    root.pinnedContextArts.push({
                        id: `pin_${Date.now()}`,
                        chatId: meta.chatId,
                        url: imgObj.url,
                        title: imgObj.caption || activeGroup.title || 'Арт сцены',
                        remainingUses: cnt,
                    });
                }
            }
            saveRootConfig();
            await saveChatIfSameSession();
            await syncAlbumAndChatGroup(activeGroup.id, (g) => {
                if (g.images?.[sIdx]) g.images[sIdx].blockAutoContinuity = imgObj.blockAutoContinuity;
            });
            renderAllChatMessages();
        });
    });
    const comicDelivSel = host.querySelector('[data-pa-comic-deliv]');
    if (comicDelivSel) {
        comicDelivSel.addEventListener('click', (e) => e.stopPropagation());
        comicDelivSel.addEventListener('change', (e) => { e.stopPropagation(); cfg.comicDelivery = comicDelivSel.value; saveRootConfig(); mountSingleBotMessage(mesEl); });
    }
    const conceptDensSel = host.querySelector('[data-pa-concept-density]');
    if (conceptDensSel) {
        conceptDensSel.addEventListener('click', (e) => e.stopPropagation());
        conceptDensSel.addEventListener('change', (e) => { e.stopPropagation(); cfg.conceptDensity = conceptDensSel.value; saveRootConfig(); });
    }
    const comicPresSel = host.querySelector('[data-pa-comic-preset]');
    if (comicPresSel) {
        comicPresSel.addEventListener('click', (e) => e.stopPropagation());
        comicPresSel.addEventListener('change', (e) => { e.stopPropagation(); cfg.comicPreset = comicPresSel.value; saveRootConfig(); });
    }
    const addonDet = host.querySelector('details.pa-mini-addon');
    if (addonDet) {
        addonDet.addEventListener('toggle', () => { runtime.addonOpenMesId = addonDet.open ? mesId : null; });
    }
    host.querySelectorAll('textarea[data-slot-aifeed]').forEach((ta) => {
        ta.addEventListener('input', () => { runtime.aiRefineDraft = ta.value; });
    });

    host.querySelectorAll('[data-pa]').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const act = btn.dataset.pa;

            if (act === 'toggle-pop') {
                runtime.openPopoverMesId = isPopOpen ? null : mesId;
                runtime.pendingAction = null;
                renderAllChatMessages();
            } else if (act === 'set-cnt') {
                root.artCount = Number(btn.dataset.cnt) || 1;
                saveRootConfig();
                mountSingleBotMessage(mesEl);
            } else if (act === 'set-pop-mcnt' && pending) {
                const ta = host.querySelector(`#pa-ref-ta-${mesId}`);
                if (ta) pending.refinement = ta.value;
                const nextCnt = Number(btn.dataset.n);
                pending.messageCount = Number.isFinite(nextCnt) && nextCnt >= 0 ? nextCnt : 5;
                cfg.messageCount = pending.messageCount;
                saveRootConfig();
                mountSingleBotMessage(mesEl);
            } else if (act === 'cat-filter') {
                runtime.popoverCatFilter = btn.dataset.cid;
                mountSingleBotMessage(mesEl);
            } else if (act === 'pick') {
                const kind = btn.dataset.kind;
                const lbl = btn.dataset.lbl;
                const defaultCharsMode = btn.dataset.chars === '0' ? 'no' : 'auto';
                const initStory = cfg.storyCaptionMode === 'on';
                runtime.pendingAction = {
                    mesId,
                    kind,
                    customBtnId: '',
                    label: lbl,
                    charsMode: defaultCharsMode,
                    sceneScope: 'from_scene',
                    withStory: initStory,
                    storyTouched: false,
                    conceptTextMode: cfg.conceptTextMode || 'none',
                    messageCount: cfg.messageCount ?? 5,
                    refinement: readSavedRefinementDraft(mesId),
                };
                mountSingleBotMessage(mesEl);
            } else if (act === 'pick-custom') {
                const cb = root.customButtons.find((x) => x.id === btn.dataset.cbid);
                if (!cb) return;
                const initScope = cb.defaultScope || 'from_scene';
                const initStory = cfg.storyCaptionMode === 'on' || (cfg.storyCaptionMode === 'auto' && initScope === 'new_scene');
                const cbCharsMode = cb.charsMode || (cb.allowCharacters === false ? 'no' : 'auto');
                runtime.pendingAction = {
                    mesId,
                    kind: 'custom',
                    customBtnId: cb.id,
                    label: cb.name,
                    charsMode: cbCharsMode,
                    sceneScope: initScope,
                    withStory: initStory,
                    storyTouched: false,
                    conceptTextMode: cfg.conceptTextMode || 'none',
                    messageCount: cfg.messageCount ?? 5,
                    refinement: readSavedRefinementDraft(mesId),
                };
                mountSingleBotMessage(mesEl);
            } else if (act === 'set-pop-chars' && pending) {
                const ta = host.querySelector(`#pa-ref-ta-${mesId}`);
                if (ta) pending.refinement = ta.value;
                pending.charsMode = btn.dataset.cm || 'auto';
                mountSingleBotMessage(mesEl);
            } else if (act === 'back-grid') {
                runtime.pendingAction = null;
                mountSingleBotMessage(mesEl);
            } else if (act === 'set-scope' && pending) {
                const ta = host.querySelector(`#pa-ref-ta-${mesId}`);
                if (ta) pending.refinement = ta.value;
                pending.sceneScope = btn.dataset.sc;
                if (!pending.storyTouched && cfg.storyCaptionMode === 'auto') {
                    pending.withStory = btn.dataset.sc === 'new_scene';
                }
                mountSingleBotMessage(mesEl);
            } else if (act === 'set-pop-ctxt' && pending) {
                const ta = host.querySelector(`#pa-ref-ta-${mesId}`);
                if (ta) pending.refinement = ta.value;
                pending.conceptTextMode = btn.dataset.val || 'none';
                cfg.conceptTextMode = pending.conceptTextMode;
                saveRootConfig();
                mountSingleBotMessage(mesEl);
            } else if (act === 'set-story' && pending) {
                const ta = host.querySelector(`#pa-ref-ta-${mesId}`);
                if (ta) pending.refinement = ta.value;
                pending.withStory = btn.dataset.val === '1';
                pending.storyTouched = true;
                mountSingleBotMessage(mesEl);
            } else if (act === 'confirm-run' && pending) {
                const ta = host.querySelector(`#pa-ref-ta-${mesId}`);
                const refTxt = String(ta ? ta.value : pending.refinement || '').trim();
                if (pending.kind === 'idea' && !refTxt) { ta?.focus(); return; }
                const cb = pending.customBtnId ? root.customButtons.find((x) => x.id === pending.customBtnId) : null;
                const chosenChars = pending.charsMode === 'no' ? false : (pending.charsMode === 'yes' ? true : 'auto');
                await runSceneGeneration({
                    mesId,
                    actionKind: pending.kind,
                    customButton: cb,
                    allowCharacters: chosenChars,
                    sceneScope: pending.sceneScope || 'from_scene',
                    withStoryCaption: Boolean(pending.withStory),
                    conceptTextModeOverride: pending.conceptTextMode,
                    messageCountOverride: pending.messageCount,
                    refinement: refTxt,
                });
            } else if (act === 'toggle-ref-prompt') {
                const hit = root.refiningPrompts.find((x) => x.id === btn.dataset.rpid);
                if (!hit) return;
                toggleRefiningPromptActive(hit);
                runtime.addonOpenMesId = mesId;
                saveRootConfig();
                mountSingleBotMessage(mesEl);
            } else if (act === 'open-ref-manager') {
                runtime.openPopoverMesId = null;
                renderAllChatMessages();
                openMainArtbookDialog({ bottomTab: 'home', subScreen: 'refining' });
            } else if (act === 'abort') {
                busy?.abortCtrl?.abort();
                const savedTxt = readSavedRefinementDraft(mesId);
                if (savedTxt) { runtime.openPopoverMesId = mesId; runtime.pendingAction = { mesId, kind: 'scene', customBtnId: '', label: 'Арт', charsMode: 'auto', sceneScope: 'from_scene', withStory: false, storyTouched: false, conceptTextMode: cfg.conceptTextMode || 'none', messageCount: cfg.messageCount ?? 5, refinement: savedTxt }; }
                runtime.busyByMesId.delete(mesId);
                mountSingleBotMessage(mesEl);
            } else if (act === 'hide-err') {
                runtime.errorByMesId.delete(mesId);
                mountSingleBotMessage(mesEl);
            } else if (act === 'open-insp') {
                openMainArtbookDialog({ bottomTab: 'home', subScreen: 'inspector' });
            } else if (act === 'open-album') {
                runtime.albumScope = 'chat';
                runtime.albumScopeTouched = true;
                openMainArtbookDialog({ bottomTab: 'album' });
            } else if (act === 'prev-grp' || act === 'next-grp') {
                const d = act === 'next-grp' ? 1 : -1;
                msg.extra.pocket_artbook.activeIndex = (activeIdx + d + groups.length) % groups.length;
                await saveChatIfSameSession();
                mountSingleBotMessage(mesEl);
            } else if (act === 'del-grp' && activeGroup) {
                if (runtime.confirmDeleteGroupId !== activeGroup.id) {
                    runtime.confirmDeleteGroupId = activeGroup.id;
                    mountSingleBotMessage(mesEl);
                    setTimeout(() => {
                        if (runtime.confirmDeleteGroupId === activeGroup.id) {
                            runtime.confirmDeleteGroupId = '';
                            rerenderMessageHost(mesId);
                        }
                    }, 3500);
                    return;
                }
                runtime.confirmDeleteGroupId = '';
                box.groups = groups.filter((g) => g.id !== activeGroup.id);
                box.activeIndex = Math.max(0, Math.min(box.activeIndex || 0, Math.max(0, box.groups.length - 1)));
                await saveChatIfSameSession();
                mountSingleBotMessage(mesEl);
            } else if (act === 'regen-slot' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const prmTa = host.querySelector(`textarea[data-slot-prm="${sIdx}"]`);
                if (prmTa && activeGroup.images[sIdx]) {
                    activeGroup.images[sIdx].prompt = prmTa.value.trim();
                    await saveChatIfSameSession();
                    await syncAlbumAndChatGroup(activeGroup.id, (g) => {
                        if (g.images?.[sIdx]) g.images[sIdx].prompt = activeGroup.images[sIdx].prompt;
                    });
                }
                runtime.editingSlotPromptKey = '';
                await generateSingleSlotInGroup(mesId, activeGroup.id, sIdx, null, { consumePinsOnSuccess: true });
            } else if (act === 'copy-slot-prm' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const prmTa = host.querySelector(`textarea[data-slot-prm="${sIdx}"]`);
                const txt = prmTa ? prmTa.value : (activeGroup.images?.[sIdx]?.prompt || '');
                const ok = await copyTextSafe(txt);
                if (ok) {
                    const key = `${activeGroup.id}:${sIdx}`;
                    runtime.copiedPromptToastKey = key;
                    mountSingleBotMessage(mesEl);
                    setTimeout(() => {
                        if (runtime.copiedPromptToastKey === key) {
                            runtime.copiedPromptToastKey = '';
                            rerenderMessageHost(mesId);
                        }
                    }, 1800);
                }
            } else if (act === 'toggle-ai-slot' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const key = `${activeGroup.id}:${sIdx}`;
                runtime.aiRefineSlotKey = runtime.aiRefineSlotKey === key ? '' : key;
                runtime.editingSlotPromptKey = '';
                runtime.aiRefineDraft = '';
                mountSingleBotMessage(mesEl);
                host.querySelector(`textarea[data-slot-aifeed="${sIdx}"]`)?.focus();
            } else if (act === 'run-ai-slot' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const feedTa = host.querySelector(`textarea[data-slot-aifeed="${sIdx}"]`);
                const feed = String(feedTa ? feedTa.value : runtime.aiRefineDraft).trim();
                if (!feed) { feedTa?.focus(); return; }
                await refineSlotPromptWithAiAndRegen(mesId, activeGroup.id, sIdx, feed);
            } else if (act === 'edit-slot-prm' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const key = `${activeGroup.id}:${sIdx}`;
                runtime.editingSlotPromptKey = runtime.editingSlotPromptKey === key ? '' : key;
                runtime.aiRefineSlotKey = '';
                mountSingleBotMessage(mesEl);
            } else if (act === 'del-slot' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                activeGroup.images.splice(sIdx, 1);
                if (activeGroup.images.length === 0) {
                    await deleteGroupEverywhere(activeGroup.id);
                } else {
                    await saveChatIfSameSession();
                    await syncAlbumAndChatGroup(activeGroup.id, (g) => {
                        g.images = sanitizeGroupRecordForSettingsDiet(activeGroup).images;
                    });
                    mountSingleBotMessage(mesEl);
                }
            } else if (act === 'toggle-pin-slot' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const key = `${activeGroup.id}:${sIdx}`;
                runtime.pinMenuSlotKey = runtime.pinMenuSlotKey === key ? '' : key;
                mountSingleBotMessage(mesEl);
            } else if (act === 'pin-art-cnt' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const cnt = Number(btn.dataset.cnt);
                const imgObj = activeGroup.images?.[sIdx];
                if (!imgObj?.url) return;
                const meta = getActiveSessionMeta();
                root.pinnedContextArts = (root.pinnedContextArts || []).filter((p) => p.url !== imgObj.url);
                if (cnt !== 0) {
                    root.pinnedContextArts.push({
                        id: `pin_${Date.now()}`,
                        chatId: meta.chatId,
                        url: imgObj.url,
                        title: imgObj.caption || activeGroup.title || 'Арт сцены',
                        remainingUses: cnt,
                    });
                }
                runtime.pinMenuSlotKey = '';
                saveRootConfig();
                renderAllChatMessages();
            }
        });
    });
}

let rafId = 0;
function renderAllChatMessages() {
    if (typeof document === 'undefined') return;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
        rafId = 0;
        document.querySelectorAll('#chat .mes').forEach(mountSingleBotMessage);
    });
}

// ── FULL WINDOW (HOME + ALBUM 2-TAB LAYOUT) ──

function clearTemporaryButtonRefDraft() {
    runtime.btnFormTempRefDataUrl = '';
    runtime.btnFormTempRefName = '';
}

export async function openMainArtbookDialog({ bottomTab = 'home', subScreen = '' } = {}) {
    await ensureLiveSillyImagesBridge();
    runtime.bottomTab = bottomTab || 'home';
    runtime.homeSubScreen = subScreen || '';
    if (runtime.bottomTab === 'album' && !runtime.albumScopeTouched) {
        const ctx = getTavernContext();
        const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
        const hasLiveChatGroups = chat.some((m) => (m?.extra?.pocket_artbook?.groups?.length || 0) > 0);
        const root = getRootConfig();
        runtime.albumScope = (!hasLiveChatGroups && root.albumIndex.length > 0) ? 'all' : 'chat';
    }

    if (!settingsDlg) {
        settingsDlg = document.createElement('dialog');
        settingsDlg.id = 'pa-settings-dialog';
        settingsDlg.innerHTML = `<div id="pa-settings-win" data-theme="dore"></div>`;
        settingsDlg.addEventListener('click', (e) => {
            if (e.target === settingsDlg) settingsDlg.close();
        });
        settingsDlg.addEventListener('close', () => {
            clearTemporaryButtonRefDraft();
            runtime.btnFormError = '';
            runtime.refFormError = '';
        });
        document.body.appendChild(settingsDlg);
    }

    renderMainArtbookWindow();
    if (!settingsDlg.open) settingsDlg.showModal();
}

function renderHelpBtn(root, id) {
    if (root.showHelpButtons === false) return '';
    const on = runtime.openHelpId === id;
    return `<button type="button" class="pa-q-btn ${on ? 'pa-on' : ''}" data-ps="toggle-help" data-hid="${id}" title="Подсказка">${ICONS.help}</button>`;
}

function renderHelpBox(root, id, text) {
    if (root.showHelpButtons === false || runtime.openHelpId !== id) return '';
    return `<div class="pa-q-box">${esc(text)}</div>`;
}

function renderHomeDashboardHtml(root, profInfo) {
    const { cfg } = profInfo;
    const autoSummary = resolveAutoImageSourceSummary(cfg.imageSource, cfg.imageProfileId);
    const activeRefsCount = getActiveRefiningPromptTexts(root).length;
    const charOn = cfg.sendCharAvatar !== undefined ? Boolean(cfg.sendCharAvatar) : (cfg.sendCharAvatarMode !== 'off');
    const userOn = cfg.sendUserAvatar !== undefined ? Boolean(cfg.sendUserAvatar) : (cfg.sendUserAvatarMode !== 'off');
    const heroPhotosLbl = (charOn && userOn) ? 'Фото Чара + Персоны' : (charOn ? 'Фото Чара' : (userOn ? 'Фото Персоны' : 'Без фото героев'));
    const sentCount = [cfg.sendUserDef !== false, cfg.sendCharDef !== false, cfg.sendScenarioDef !== false, cfg.sendLorebooksDef !== false].filter(Boolean).length;
    const activePinsCnt = (root.pinnedContextArts || []).filter((p) => p?.url && (p.remainingUses === -1 || Number(p.remainingUses) > 0)).length;
    const autoArtLbl = cfg.comicAutoContinuity !== false ? 'Авто-арт: 1 раз' : 'Арты: вручную';
    const densityShort = ({ auto: 'Авто', max_almanac: 'Богатая мозаика', balanced: 'Средний лист', focused: 'Крупный фокус' }[cfg.conceptDensity || 'max_almanac'] || 'Богатая мозаика');

    return `
        <div class="ps-page-head" style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <h1 class="ps-h1" style="margin:0">Карманный Артбук</h1>
            ${renderHelpBtn(root, 'home_intro')}
        </div>
        ${renderHelpBox(root, 'home_intro', 'Настройте шаги 1 -> 2 -> 3 один раз в своем пресете (кнопка сверху справа) — и в чате достаточно просто нажимать «Арт -> Нарисовать» без лишних переключателей.')}

        <div class="ps-group">
            <div class="ps-group-label">1. Настройка по шагам (под пресет)</div>
            <div class="ps-list">
                <button type="button" class="ps-row" data-ps="sub" data-sub="transport">
                    <div class="ps-row-ico">${ICONS.sliders}</div>
                    <div class="ps-row-text">
                        <div class="ps-row-title">Шаг 1. Текстовый ИИ и сборка промпта</div>
                        <div class="ps-row-sub">${cfg.transportMode === 'json_schema' ? 'JSON Schema' : 'Через активный пресет'} · Думалка: ${esc(cfg.reasoningEffort || 'auto')}</div>
                    </div>
                    <span class="ps-row-chev">${ICONS.right}</span>
                </button>

                <button type="button" class="ps-row" data-ps="sub" data-sub="art_memory">
                    <div class="ps-row-ico">${ICONS.layers}</div>
                    <div class="ps-row-text">
                        <div class="ps-row-title">Шаг 2. Управление Арт-памятью</div>
                        <div class="ps-row-sub">${formatMessageCountLabel(cfg.messageCount)} · Данные: ${sentCount}/4 · ${autoArtLbl}${activePinsCnt > 0 ? ` (таймеров: ${activePinsCnt})` : ''}</div>
                    </div>
                    <span class="ps-row-chev">${ICONS.right}</span>
                </button>

                <button type="button" class="ps-row" data-ps="sub" data-sub="art_workshop">
                    <div class="ps-row-ico">${ICONS.brush}</div>
                    <div class="ps-row-text">
                        <div class="ps-row-title">Шаг 3. Арт-мастерская (Стиль и Рефы)</div>
                        <div class="ps-row-sub">${esc(friendlySummaryLabel(autoSummary?.label))} · ${heroPhotosLbl}</div>
                    </div>
                    <span class="ps-row-chev">${ICONS.right}</span>
                </button>
            </div>
        </div>

        <div class="ps-group">
            <div class="ps-group-label">2. Жанры, кнопки и промпты</div>
            <div class="ps-list">
                <button type="button" class="ps-row" data-ps="sub" data-sub="formats">
                    <div class="ps-row-ico">${ICONS.comic}</div>
                    <div class="ps-row-text">
                        <div class="ps-row-title">Комиксы и Концепт-арты</div>
                        <div class="ps-row-sub">Комикс: ${esc(getComicPresetLabelRu(cfg.comicPreset))} · Концепт: ${densityShort}</div>
                    </div>
                    <span class="ps-row-chev">${ICONS.right}</span>
                </button>

                <button type="button" class="ps-row" data-ps="sub" data-sub="buttons">
                    <div class="ps-row-ico">${ICONS.starFill}</div>
                    <div class="ps-row-text">
                        <div class="ps-row-title">Мои кнопки меню «Арт»</div>
                        <div class="ps-row-sub">Кнопок: ${root.customButtons.length} · Категорий: ${root.categories.length}</div>
                    </div>
                    <span class="ps-row-chev">${ICONS.right}</span>
                </button>

                <button type="button" class="ps-row" data-ps="sub" data-sub="refining">
                    <div class="ps-row-ico">${ICONS.spark}</div>
                    <div class="ps-row-text">
                        <div class="ps-row-title">Промпты уточнения</div>
                        <div class="ps-row-sub">Всего: ${root.refiningPrompts.length} · Активно: ${activeRefsCount}</div>
                    </div>
                    <span class="ps-row-chev">${ICONS.right}</span>
                </button>

                <button type="button" class="ps-row" data-ps="sub" data-sub="inspector">
                    <div class="ps-row-ico">${ICONS.inspector}</div>
                    <div class="ps-row-text">
                        <div class="ps-row-title">Инспектор запросов</div>
                        <div class="ps-row-sub">Ушедшие фото, промпты и ответ модели</div>
                    </div>
                    <span class="ps-row-chev">${ICONS.right}</span>
                </button>
            </div>
        </div>
    `;
}

function renderSubScreenHtml(root, profInfo) {
    const sub = runtime.homeSubScreen;
    const { cfg } = profInfo;
    const meta = getActiveSessionMeta();
    const backHeader = (title) => `
        <div class="ps-back-bar">
            <button type="button" class="ps-back-btn" data-ps="back-home">${ICONS.left}<span>На главный экран</span></button>
            <span class="ps-sub">${esc(profInfo.label)}</span>
        </div>
        <div class="ps-page-head"><h1 class="ps-h1">${esc(title)}</h1></div>
    `;

    if (sub === 'preset_mode') {
        const isChatMode = profInfo.mode === 'chat';
        return `
            ${backHeader('Режим настроек')}
            <div class="ps-card">
                <div class="ps-card-title">Где хранить текущие настройки?</div>
                <div class="ps-seg ps-seg-2">
                    <button type="button" class="ps-seg-btn ${!isChatMode ? 'ps-on' : ''}" data-ps="set-prof-mode" data-pm="preset">Б. Постоянный пресет</button>
                    <button type="button" class="ps-seg-btn ${isChatMode ? 'ps-on' : ''}" data-ps="set-prof-mode" data-pm="chat" ${!meta.chatId ? 'disabled' : ''}>А. Уникально для чата</button>
                </div>
                <div class="ps-sub">${isChatMode
                    ? 'Все изменения стилей, рефов, контекста и комиксов сейчас сохраняются индивидуально только для текущего открытого чата.'
                    : 'Все изменения сохраняются в выбранный постоянный пресет настроек и доступны в любом чате.'}</div>
            </div>

            <div class="ps-card">
                <div class="ps-card-title">Постоянные пресеты настроек (${root.presets.length})</div>
                <div style="display:flex;flex-direction:column;gap:6px">
                    ${root.presets.map((p) => `
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:8px;border:1px solid ${(!isChatMode && root.activePresetId === p.id) ? 'var(--ps-accent)' : 'var(--ps-line-strong)'};background:var(--ps-field)">
                            <button type="button" style="background:none;border:none;color:var(--ps-text);font-weight:650;text-align:left;flex:1;cursor:pointer" data-ps="pick-preset" data-pid="${esc(p.id)}">
                                ${esc(p.name)}${(!isChatMode && root.activePresetId === p.id) ? ' (активен)' : ''}
                            </button>
                            ${root.presets.length > 1 ? `<button type="button" class="pa-mini-btn" data-ps="del-preset" data-pid="${esc(p.id)}">${ICONS.trash}</button>` : ''}
                        </div>
                    `).join('')}
                </div>
                <div style="display:grid;grid-template-columns:1fr auto;gap:6px;margin-top:4px">
                    <input type="text" class="ps-in" id="ps-new-preset-in" value="${esc(runtime.newPresetName)}" placeholder="Название нового пресета..." />
                    <button type="button" class="pa-go-btn" id="ps-create-preset-btn">+ Создать</button>
                </div>
            </div>
        `;
    }

    if (sub === 'transport') {
        const curStoryMode = cfg.storyCaptionMode || 'off';
        const curEffort = cfg.reasoningEffort || 'auto';

        return `
            ${backHeader('Шаг 1. Текстовый ИИ')}
            <div class="ps-card">
                <div class="ps-card-title">
                    <span>Способ отправки запроса</span>
                    ${renderHelpBtn(root, 'h_trans')}
                </div>
                ${renderHelpBox(root, 'h_trans', '«Через активный пресет» отправляет запрос легкими тегами [[PA_...]] через ваш РП-пресет Таверны. «JSON Schema» отправляет прямой системный запрос без РП-пресета.')}
                <div class="ps-seg ps-seg-2">
                    <button type="button" class="ps-seg-btn ${cfg.transportMode !== 'json_schema' ? 'ps-on' : ''}" data-ps="set-trans" data-val="prefill_user_msg">Через активный пресет</button>
                    <button type="button" class="ps-seg-btn ${cfg.transportMode === 'json_schema' ? 'ps-on' : ''}" data-ps="set-trans" data-val="json_schema">JSON Schema</button>
                </div>

                <div class="ps-card-title" style="margin-top:4px">
                    <span>Уровень размышлений ИИ</span>
                    ${renderHelpBtn(root, 'h_effort')}
                </div>
                ${renderHelpBox(root, 'h_effort', 'Глубина размышлений модели перед написанием арт-промпта. Рекомендуется «Авто» или ниже для экономии токенов.')}
                <div class="ps-effort-grid">
                    ${REASONING_EFFORT_OPTIONS.map((opt) => `
                        <button type="button" class="ps-chip ${curEffort === opt.id ? 'ps-on' : ''}" data-ps="set-effort" data-ef="${opt.id}">${opt.label}</button>
                    `).join('')}
                </div>
            </div>

            <div class="ps-card">
                <div class="ps-card-title">
                    <span>Язык текста на артах и рассказы</span>
                    ${renderHelpBtn(root, 'h_langstory')}
                </div>
                ${renderHelpBox(root, 'h_langstory', 'Задает язык надписей и реплик в облачках комиксов, а также нужно ли писать художественный рассказ под артом по умолчанию.')}
                <select class="ps-select" id="ps-artlang-sel">
                    <option value="auto" ${(cfg.onArtLanguage || 'auto') === 'auto' ? 'selected' : ''}>Язык текста на артах: Авто</option>
                    <option value="ru" ${cfg.onArtLanguage === 'ru' ? 'selected' : ''}>Язык текста на артах: Русский</option>
                    <option value="en" ${cfg.onArtLanguage === 'en' ? 'selected' : ''}>Язык текста на артах: English</option>
                    <option value="custom" ${cfg.onArtLanguage === 'custom' ? 'selected' : ''}>Язык текста на артах: Свой...</option>
                    <option value="none" ${cfg.onArtLanguage === 'none' ? 'selected' : ''}>Без текста на артах</option>
                </select>
                ${cfg.onArtLanguage === 'custom' ? `<input type="text" class="ps-in" id="ps-artlang-custom" value="${esc(cfg.customOnArtLanguage || '')}" placeholder="Укажите язык..." />` : ''}

                <div class="ps-seg ps-seg-3">
                    <button type="button" class="ps-seg-btn ${curStoryMode === 'off' ? 'ps-on' : ''}" data-ps="set-storymode" data-val="off">Без рассказа</button>
                    <button type="button" class="ps-seg-btn ${curStoryMode === 'auto' ? 'ps-on' : ''}" data-ps="set-storymode" data-val="auto">Рассказ на сюжете</button>
                    <button type="button" class="ps-seg-btn ${curStoryMode === 'on' ? 'ps-on' : ''}" data-ps="set-storymode" data-val="on">Всегда рассказ</button>
                </div>
            </div>
        `;
    }

    if (sub === 'art_memory') {
        const curDefCtx = cfg.defaultContextMode || 'auto';
        const curMsgCnt = Number(cfg.messageCount ?? 5);
        const uOn = cfg.sendUserDef !== false;
        const cOn = cfg.sendCharDef !== false;
        const sOn = cfg.sendScenarioDef !== false;
        const lOn = cfg.sendLorebooksDef !== false;
        const sentCnt = [uOn, cOn, sOn, lOn].filter(Boolean).length;
        const activePins = (root.pinnedContextArts || []).filter((p) => p?.url && (p.remainingUses === -1 || Number(p.remainingUses) > 0));

        return `
            ${backHeader('Шаг 2. Управление Арт-памятью')}
            <div class="ps-card">
                <div class="ps-card-title">
                    <span>1. Текстовый контекст чата и данные</span>
                    <span style="display:inline-flex;align-items:center;gap:6px">
                        <span style="color:var(--ps-accent);font-size:12px" id="ps-mcnt-live-lbl">${formatMessageCountLabel(curMsgCnt)}</span>
                        ${renderHelpBtn(root, 'h_mcnt')}
                    </span>
                </div>
                ${renderHelpBox(root, 'h_mcnt', 'Сколько последних сообщений чата и какие разделы анкет/лорбуков отправляются Текстовому ИИ при сборке промпта картинки.')}
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                    <div class="ps-chips" style="flex:1">
                        ${[1, 3, 5, 10, 15, 25, 50, 0].map((n) => `
                            <button type="button" class="ps-chip ${curMsgCnt === n ? 'ps-on' : ''}" data-ps="set-mcnt" data-n="${n}">${n === 0 ? 'Все' : n}</button>
                        `).join('')}
                    </div>
                    <input type="number" min="1" max="500" class="ps-in" id="ps-mcnt-custom" value="${curMsgCnt > 0 ? curMsgCnt : ''}" placeholder="1-500" style="width:76px !important" />
                </div>

                <details class="pa-mini-addon" style="margin-top:2px">
                    <summary>
                        <span>Отправлять данные ИИ</span>
                        <span class="pa-addon-dot">${sentCnt} из 4</span>
                    </summary>
                    <div class="pa-mini-addon-body" style="display:flex;flex-direction:column;gap:6px">
                        <label class="ps-check-row" style="padding:7px 9px">
                            <input type="checkbox" id="ps-send-udef-chk" ${uOn ? 'checked' : ''} />
                            <span class="ps-check-title">Текстовое определение {{user}}</span>
                        </label>
                        <label class="ps-check-row" style="padding:7px 9px">
                            <input type="checkbox" id="ps-send-cdef-chk" ${cOn ? 'checked' : ''} />
                            <span class="ps-check-title">Текстовое определение {{char}}</span>
                        </label>
                        <label class="ps-check-row" style="padding:7px 9px">
                            <input type="checkbox" id="ps-send-sdef-chk" ${sOn ? 'checked' : ''} />
                            <span class="ps-check-title">Текстовое определение Сценария</span>
                        </label>
                        <label class="ps-check-row" style="padding:7px 9px">
                            <input type="checkbox" id="ps-send-ldef-chk" ${lOn ? 'checked' : ''} />
                            <span class="ps-check-title">Информацию из Лорбуков</span>
                        </label>
                    </div>
                </details>
            </div>

            <div class="ps-card">
                <div class="ps-card-title">
                    <span>2. Арт-рефы прошлых рисунков чата</span>
                    ${renderHelpBtn(root, 'h_artmem')}
                </div>
                ${renderHelpBox(root, 'h_artmem', 'Передача предыдущего рисунка чата в Арт-модель для сохранения текущей одежды. В режиме «Авто: 1 раз» свежий арт отправляется в следующий Комикс ровно 1 раз, после чего его таймер сразу сгорает в ноль.')}
                <div class="ps-seg ps-seg-2">
                    <button type="button" class="ps-seg-btn ${cfg.comicAutoContinuity !== false ? 'ps-on' : ''}" data-ps="set-cauto" data-val="1">Авто: 1 раз (Комикс)</button>
                    <button type="button" class="ps-seg-btn ${cfg.comicAutoContinuity === false ? 'ps-on' : ''}" data-ps="set-cauto" data-val="0">Только вручную по таймеру</button>
                </div>
                ${activePins.length > 0 ? `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:2px">
                        <span class="ps-sub">Активных ручных таймеров сейчас: <strong style="color:var(--ps-accent)">${activePins.length}</strong></span>
                        <button type="button" class="pa-mini-btn" data-ps="clear-all-pins">Сбросить все таймеры</button>
                    </div>
                ` : ''}
            </div>

            <div class="ps-card">
                <div class="ps-card-title">
                    <span>3. Память о рисунках для Бота в чате</span>
                    ${renderHelpBtn(root, 'h_botmem')}
                </div>
                ${renderHelpBox(root, 'h_botmem', 'Что по умолчанию отправлять текстовому ролевому Боту в следующих сообщениях чата: ничего (0 токенов), текстовое описание сцены/реплик или саму картинку.')}
                <select class="ps-select" id="ps-defctx-sel">
                    <option value="auto" ${curDefCtx === 'auto' ? 'selected' : ''}>Авто (Сцена — 0 токенов, Развитие сюжета — текст)</option>
                    <option value="none" ${curDefCtx === 'none' ? 'selected' : ''}>Скрыто от Бота (0 токенов)</option>
                    <option value="text_only" ${curDefCtx === 'text_only' ? 'selected' : ''}>Бот знает описание и реплики</option>
                    <option value="art_only" ${curDefCtx === 'art_only' ? 'selected' : ''}>Бот видит само фото</option>
                    <option value="both" ${curDefCtx === 'both' ? 'selected' : ''}>Бот видит фото + описание</option>
                </select>
            </div>
        `;
    }

    if (sub === 'art_workshop') {
        const buckets = listImageExtensionBuckets();
        const stSdInfo = detectNativeStSd();
        const usingNativeSd = isNativeStSdActive(cfg.imageSource || 'auto');
        const activeBucket = buckets.find((b) => (cfg.imageSource === 'auto' || cfg.imageSource === 'iig') ? b.enabled : b.key === cfg.imageSource) || buckets[0] || null;
        const profiles = Array.isArray(activeBucket?.profiles) ? activeBucket.profiles : [];
        const validProfileId = (cfg.imageProfileId && profiles.some((p) => p.id === cfg.imageProfileId)) ? cfg.imageProfileId : '';
        const autoSummary = resolveAutoImageSourceSummary(cfg.imageSource || 'auto', validProfileId);
        const styles = Array.isArray(activeBucket?.styles) ? activeBucket.styles : [];
        const negatives = Array.isArray(activeBucket?.negativePrompts) ? activeBucket.negativePrompts : [];
        const aspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, validProfileId);
        const aiPool = getRandomAspectPoolForSupported(aspectInfo.supportedIds);
        const refCatalog = listSillyImagesReferenceCatalog(cfg.imageSource, { includeDisabled: false });
        const modelRefInfo = getActiveImageModelReferenceInfo(cfg.imageSource, validProfileId);
        const curSrc = cfg.imageSource || 'auto';
        const rawCurAsp = cfg.imageAspectRatio || 'ai_auto';
        const curAsp = (rawCurAsp === 'ai_auto' || rawCurAsp === 'native')
            ? rawCurAsp
            : coerceAspectToSupported(rawCurAsp, aspectInfo.supportedIds);
        const charChecked = cfg.sendCharAvatar !== undefined ? Boolean(cfg.sendCharAvatar) : (cfg.sendCharAvatarMode !== 'off');
        const userChecked = cfg.sendUserAvatar !== undefined ? Boolean(cfg.sendUserAvatar) : (cfg.sendUserAvatarMode !== 'off');
        const extraRefsChecked = cfg.useExtraSiRefs !== false && cfg.imageRefMode !== 'off';
        const workshopAspectOptionsHtml = (Array.isArray(aspectInfo.options) && aspectInfo.options.length > 0)
            ? aspectInfo.options.map((opt) => `<option value="${esc(opt.id)}" ${curAsp === opt.id ? 'selected' : ''}>Формат: ${esc(opt.studioLabelRu || opt.label || opt.id)}</option>`).join('')
            : aspectInfo.supportedIds.map((id) => `<option value="${esc(id)}" ${curAsp === id ? 'selected' : ''}>Формат: ${esc(id)}</option>`).join('');

        return `
            ${backHeader('Шаг 3. Арт-мастерская')}
            <div class="ps-card">
                <div class="ps-card-title">
                    <span>1. Генератор, стиль и формат</span>
                    <span style="display:inline-flex;align-items:center;gap:6px">
                        <span style="font-size:11.5px;color:${autoSummary.ready ? 'var(--ps-accent)' : '#ef8f8f'}">${autoSummary.ready ? 'Готов' : 'Не готов'}</span>
                        ${renderHelpBtn(root, 'h_gen')}
                    </span>
                </div>
                ${renderHelpBox(root, 'h_gen', 'Выберите профиль и стиль рисовки из SillyImages или встроенного SD Таверны. Список форматов автоматически подстраивается под выбранного провайдера и арт-модель.')}
                <div class="ps-seg ps-seg-3">
                    <button type="button" class="ps-seg-btn ${curSrc === 'auto' ? 'ps-on' : ''}" data-ps="set-imgsrc" data-src="auto">Авто</button>
                    <button type="button" class="ps-seg-btn ${(curSrc === 'inline_image_gen' || curSrc === 'iig') ? 'ps-on' : ''}" data-ps="set-imgsrc" data-src="inline_image_gen">SillyImages</button>
                    <button type="button" class="ps-seg-btn ${curSrc === 'st_sd' ? 'ps-on' : ''}" data-ps="set-imgsrc" data-src="st_sd">SD Таверны</button>
                </div>

                ${usingNativeSd ? `
                    <textarea class="ps-ta" id="ps-custom-style" placeholder="Стиль рисовки для SD Таверны...">${esc(cfg.customStyleText)}</textarea>
                ` : `
                    <select class="ps-select" id="ps-profile-sel">
                        <option value="" ${!validProfileId ? 'selected' : ''}>Профиль SI: Активный (${esc(activeBucket?.activeProfileName || 'SillyImages')}${activeBucket?.model ? ` · ${esc(activeBucket.model)}` : ''})</option>
                        ${profiles.map((p) => `<option value="${esc(p.id)}" ${validProfileId === p.id ? 'selected' : ''}>Профиль SI: ${esc(p.name || p.apiType)}${p.model ? ` · ${esc(p.model)}` : ''}</option>`).join('')}
                    </select>

                    <select class="ps-select" id="ps-style-sel">
                        <option value="" ${!cfg.imageStyleId ? 'selected' : ''}>Стиль SI: Активный (${esc(activeBucket?.activeStyleName || 'не выбран')})</option>
                        <option value="__none__" ${cfg.imageStyleId === '__none__' ? 'selected' : ''}>Стиль SI: Без пресета стиля</option>
                        ${styles.map((s) => `<option value="${esc(s.id)}" ${cfg.imageStyleId === s.id ? 'selected' : ''}>Стиль SI: ${esc(s.name || s.id)}</option>`).join('')}
                    </select>
                `}

                <select class="ps-select" id="ps-aspect-sel">
                    <option value="ai_auto" ${curAsp === 'ai_auto' ? 'selected' : ''}>Формат: Авто (подбирает ИИ · ${esc(aiPool.length)} форм.)</option>
                    <option value="native" ${curAsp === 'native' ? 'selected' : ''}>Формат: ${esc(aspectInfo.studioNativeLabelRu || `Как в профиле (${aspectInfo.inheritedSummaryRu || '1:1'})`)}</option>
                    ${workshopAspectOptionsHtml}
                </select>
                ${aspectInfo.noteRu ? `<div style="font-size:11.3px;color:var(--ps-muted);line-height:1.35">${esc(aspectInfo.noteRu)}</div>` : ''}

                ${!usingNativeSd ? `
                    <button type="button" class="pa-mini-btn" data-ps="refresh-si" style="align-self:flex-start;display:inline-flex;align-items:center;gap:5px;padding:6px 10px">
                        ${ICONS.refresh}<span>Обновить списки из SillyImages</span>
                    </button>
                ` : ''}
            </div>

            ${!usingNativeSd ? `
                <div class="ps-card">
                    <div class="ps-card-title">
                        <span>2. Фото-референсы из SillyImages</span>
                        <span style="display:inline-flex;align-items:center;gap:6px">
                            <span class="ps-sub">${modelRefInfo.supportsImageRefs ? `лимит: до ${modelRefInfo.maxRefs} фото` : 'текст'}</span>
                            ${renderHelpBtn(root, 'h_refs')}
                        </span>
                    </div>
                    ${renderHelpBox(root, 'h_refs', 'Фото Чара и Персоны идут с именной подписью первым приоритетом. Доп. референсы SillyImages можно переключить с Авто на ручной выбор или выключить. Авто-связка прошлого арта для Комикса работает строго по одноразовому таймеру (1 раз) и затем сама выключается.')}

                    <label class="ps-check-row" style="padding:8px 10px">
                        <input type="checkbox" id="ps-send-char-chk" ${charChecked ? 'checked' : ''} />
                        <span class="ps-check-title">Отправлять фото {{char}}</span>
                    </label>

                    <label class="ps-check-row" style="padding:8px 10px">
                        <input type="checkbox" id="ps-send-user-chk" ${userChecked ? 'checked' : ''} />
                        <span class="ps-check-title">Отправлять фото {{user}}</span>
                    </label>

                    <div class="ps-sub" style="margin-top:2px">Доп. референсы из библиотек SillyImages:</div>
                    <div class="ps-seg ps-seg-3">
                        <button type="button" class="ps-seg-btn ${(extraRefsChecked && (cfg.imageRefMode || 'auto_lorebook') !== 'pick_sillyimages') ? 'ps-on' : ''}" data-ps="set-siref-ui" data-mode="auto">Авто по именам</button>
                        <button type="button" class="ps-seg-btn ${(extraRefsChecked && cfg.imageRefMode === 'pick_sillyimages') ? 'ps-on' : ''}" data-ps="set-siref-ui" data-mode="manual">Вручную (${cfg.pickedRefUids.length})</button>
                        <button type="button" class="ps-seg-btn ${!extraRefsChecked ? 'ps-on' : ''}" data-ps="set-siref-ui" data-mode="off">Выкл.</button>
                    </div>

                    ${(extraRefsChecked && cfg.imageRefMode === 'pick_sillyimages') ? (refCatalog.length === 0 ? `
                        <div class="ps-sub">В библиотеках SillyImages пока нет добавленных референсов.</div>
                    ` : `
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                            <span class="ps-sub">Выбрано доп. рефов: ${cfg.pickedRefUids.length} из ${refCatalog.length}${(modelRefInfo.maxRefs > 0 && ((charChecked ? 1 : 0) + (userChecked ? 1 : 0) + cfg.pickedRefUids.length) > modelRefInfo.maxRefs) ? ` (в лимит ${modelRefInfo.maxRefs} фото первыми идут Чар/Юзер)` : ''}</span>
                            <div style="display:flex;gap:5px">
                                <button type="button" class="pa-mini-btn" data-ps="refs-all">Выбрать все</button>
                                <button type="button" class="pa-mini-btn" data-ps="refs-none">Сбросить</button>
                            </div>
                        </div>
                        <div class="ps-ref-grid">
                            ${refCatalog.map((r) => {
                                const on = cfg.pickedRefUids.includes(r.uid);
                                const th = safeThumbSrc(r.imagePath);
                                return `
                                    <button type="button" class="ps-ref-card ${on ? 'ps-on' : ''}" data-ps="toggle-ref" data-uid="${esc(r.uid)}">
                                        <div class="ps-ref-thumb">${th ? `<img src="${esc(th)}" alt="Ref" />` : ''}</div>
                                        <div style="min-width:0">
                                            <div style="font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.name)}</div>
                                            <div class="ps-sub" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.bookName || '')}</div>
                                        </div>
                                    </button>
                                `;
                            }).join('')}
                        </div>
                    `) : ''}


                    <details class="pa-mini-addon">
                        <summary><span>Негативный промпт и режим рефов</span></summary>
                        <div class="pa-mini-addon-body" style="display:flex;flex-direction:column;gap:8px">
                            ${negatives.length > 0 ? `
                                <select class="ps-select" id="ps-neg-sel">
                                    <option value="" ${!cfg.imageNegativeId ? 'selected' : ''}>Активный негатив в SillyImages</option>
                                    <option value="__none__" ${cfg.imageNegativeId === '__none__' ? 'selected' : ''}>Без негативного промпта</option>
                                    ${negatives.map((np) => `<option value="${esc(np.id)}" ${cfg.imageNegativeId === np.id ? 'selected' : ''}>${esc(np.name || np.id)}</option>`).join('')}
                                </select>
                            ` : ''}
                            <select class="ps-select" id="ps-refinst-sel">
                                <option value="sillyimages" ${(cfg.refInstructionMode || 'sillyimages') === 'sillyimages' ? 'selected' : ''}>Режим рефов: Как в SillyImages</option>
                                <option value="face_scene_clothes" ${cfg.refInstructionMode === 'face_scene_clothes' ? 'selected' : ''}>Лица из рефов, одежда из сцены</option>
                                <option value="style_only" ${cfg.refInstructionMode === 'style_only' ? 'selected' : ''}>Рефы только для стиля</option>
                            </select>
                        </div>
                    </details>
                </div>
            ` : ''}
        `;
    }

    if (sub === 'formats') {
        const curCtxt = cfg.conceptTextMode || 'none';
        return `
            ${backHeader('Комиксы и Концепт-арты')}
            <div class="ps-card">
                <div class="ps-card-title">
                    <span>1. Комиксы</span>
                    ${renderHelpBtn(root, 'h_comics')}
                </div>
                ${renderHelpBox(root, 'h_comics', 'Формат и подача комиксов по умолчанию. В режиме авто-связки одежды предыдущий арт с персонажами из этого чата автоматически передается генератору для сохранения одежды.')}
                <select class="ps-select" id="ps-cpreset-sel">
                    ${COMIC_PRESET_OPTIONS.map((cp) => `<option value="${esc(cp.id)}" ${(cfg.comicPreset || 'auto') === cp.id ? 'selected' : ''}>Стиль подачи: ${esc(cp.label)}</option>`).join('')}
                </select>
                <select class="ps-select" id="ps-cdeliv-sel">
                    ${COMIC_DELIVERY_OPTIONS.map((cd) => `<option value="${esc(cd.id)}" ${(cfg.comicDelivery || 'single_page') === cd.id ? 'selected' : ''}>${esc(cd.label)}</option>`).join('')}
                </select>
                <div class="ps-seg ps-seg-2">
                    <button type="button" class="ps-seg-btn ${cfg.comicAutoContinuity !== false ? 'ps-on' : ''}" data-ps="set-cauto" data-val="1">Связка одежды: Авто</button>
                    <button type="button" class="ps-seg-btn ${cfg.comicAutoContinuity === false ? 'ps-on' : ''}" data-ps="set-cauto" data-val="0">Связка: Вручную</button>
                </div>
                <textarea class="ps-ta" id="ps-comicnote-ta" placeholder="Мои постоянные пожелания к Комиксам...">${esc(cfg.comicCustomNote || '')}</textarea>
            </div>

            <div class="ps-card">
                <div class="ps-card-title">
                    <span>2. Концепт-арты</span>
                    ${renderHelpBtn(root, 'h_concepts')}
                </div>
                ${renderHelpBox(root, 'h_concepts', 'Уровень проработки задает плотность деталей на листе концепт-арта при 100% свободной композиции ИИ. «Без текста» рисует чистый визуальный концепт без надписей.')}
                <select class="ps-select" id="ps-cdensity-sel">
                    <option value="auto" ${cfg.conceptDensity === 'auto' ? 'selected' : ''}>Проработка: Авто (для своих кнопок)</option>
                    <option value="max_almanac" ${(cfg.conceptDensity || 'max_almanac') === 'max_almanac' ? 'selected' : ''}>Проработка: Богатая многокадровая мозаика</option>
                    <option value="balanced" ${cfg.conceptDensity === 'balanced' ? 'selected' : ''}>Проработка: Сбалансированный концепт-лист</option>
                    <option value="focused" ${cfg.conceptDensity === 'focused' ? 'selected' : ''}>Проработка: Лаконичный крупный фокус</option>
                </select>
                <div class="ps-seg ps-seg-2">
                    ${CONCEPT_TEXT_MODE_OPTIONS.map((ct) => `
                        <button type="button" class="ps-seg-btn ${curCtxt === ct.id ? 'ps-on' : ''}" data-ps="set-ctxtmode" data-val="${esc(ct.id)}">${esc(ct.label)}</button>
                    `).join('')}
                </div>
                <textarea class="ps-ta" id="ps-cnote-ta" placeholder="Мои постоянные пожелания к Концепт-артам...">${esc(cfg.conceptCustomNote || '')}</textarea>
            </div>
        `;
    }

    if (sub === 'buttons') {
        return `
            ${backHeader('Кнопки и Категории')}
            <div class="ps-card">
                <div class="ps-card-title">Категории меню «Арт»: ${root.categories.length}</div>
                <div class="ps-chips">
                    ${root.categories.map((cat) => `
                        <span style="display:inline-flex;align-items:center;gap:3px">
                            <span class="ps-chip ps-on" style="cursor:default">${esc(cat.name)}</span>
                            ${!cat.builtin ? `<button type="button" class="pa-mini-btn" data-ps="del-cat" data-cid="${esc(cat.id)}">${ICONS.close}</button>` : ''}
                        </span>
                    `).join('')}
                </div>
                <div style="display:grid;grid-template-columns:1fr auto;gap:6px">
                    <input type="text" class="ps-in" id="ps-new-cat-in" value="${esc(runtime.btnFormNewCatName)}" placeholder="Новая категория..." />
                    <button type="button" class="pa-go-btn" id="ps-add-cat-btn">+ Категория</button>
                </div>
            </div>

            <div class="ps-card">
                <div class="ps-card-title">
                    <span>${runtime.editingBtnId ? 'Редактировать кнопку' : 'Создать свою кнопку со звездочкой'}</span>
                    <span class="pa-star-mark">${ICONS.starFill}</span>
                </div>
                <div style="display:grid;grid-template-columns:1fr 112px;gap:7px">
                    <input type="text" class="ps-in" id="ps-cb-name" value="${esc(runtime.btnFormName)}" placeholder="Название кнопки" />
                    <input type="text" class="ps-in" id="ps-cb-icon" maxlength="4" value="${esc(runtime.btnFormIcon)}" placeholder="Символ (опц.)" title="Необязательный короткий символ или буква перед названием" />
                </div>

                <div class="ps-sub">В какую категорию поместить:</div>
                <select class="ps-select" id="ps-cb-cat-sel">
                    ${root.categories.map((c) => `<option value="${esc(c.id)}" ${runtime.btnFormCategoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
                </select>

                <div class="ps-sub">Тип генерации кнопки:</div>
                <div class="ps-seg ps-seg-4">
                    <button type="button" class="ps-seg-btn ${runtime.btnFormType === 'special' ? 'ps-on' : ''}" data-ps="cb-type" data-tp="special">Отдельная</button>
                    <button type="button" class="ps-seg-btn ${runtime.btnFormType === 'scene' ? 'ps-on' : ''}" data-ps="cb-type" data-tp="scene">Сцена</button>
                    <button type="button" class="ps-seg-btn ${runtime.btnFormType === 'concept' ? 'ps-on' : ''}" data-ps="cb-type" data-tp="concept">Концепт</button>
                    <button type="button" class="ps-seg-btn ${runtime.btnFormType === 'comic' ? 'ps-on' : ''}" data-ps="cb-type" data-tp="comic">Комикс</button>
                </div>

                ${runtime.btnFormType === 'concept' ? `
                    <div class="ps-sub">Какой режим Концепта применять для этой кнопки:</div>
                    <select class="ps-select" id="ps-cb-concept-mode">
                        <option value="auto" ${(runtime.btnFormConceptMode || 'auto') === 'auto' ? 'selected' : ''}>Авто (строго по промпту этой кнопки)</option>
                        <option value="max_almanac" ${runtime.btnFormConceptMode === 'max_almanac' ? 'selected' : ''}>Богатая многокадровая мозаика</option>
                        <option value="balanced" ${runtime.btnFormConceptMode === 'balanced' ? 'selected' : ''}>Сбалансированный концепт-лист</option>
                        <option value="focused" ${runtime.btnFormConceptMode === 'focused' ? 'selected' : ''}>Лаконичный крупный фокус</option>
                        <option value="inherit" ${runtime.btnFormConceptMode === 'inherit' ? 'selected' : ''}>Как выбрано в общих настройках пресета</option>
                    </select>
                ` : runtime.btnFormType === 'comic' ? `
                    <div class="ps-sub">Какой режим Комикса применять для этой кнопки:</div>
                    <select class="ps-select" id="ps-cb-comic-mode">
                        <option value="" ${!runtime.btnFormComicMode ? 'selected' : ''}>Как выбрано в общих настройках пресета</option>
                        ${COMIC_PRESET_OPTIONS.map((cp) => `<option value="${esc(cp.id)}" ${runtime.btnFormComicMode === cp.id ? 'selected' : ''}>Комикс: ${esc(cp.label)}</option>`).join('')}
                    </select>
                ` : ''}

                <div class="ps-sub">Герои в кадре по умолчанию:</div>
                <div class="ps-seg ps-seg-3">
                    <button type="button" class="ps-seg-btn ${runtime.btnFormAllowChars === 'auto' ? 'ps-on' : ''}" data-ps="cb-chars" data-val="auto">Авто (решает ИИ)</button>
                    <button type="button" class="ps-seg-btn ${runtime.btnFormAllowChars === true ? 'ps-on' : ''}" data-ps="cb-chars" data-val="1">Есть герои</button>
                    <button type="button" class="ps-seg-btn ${runtime.btnFormAllowChars === false ? 'ps-on' : ''}" data-ps="cb-chars" data-val="0">Без героев</button>
                </div>

                <div class="ps-sub">Режим сюжета по умолчанию:</div>
                <div class="ps-seg ps-seg-2">
                    <button type="button" class="ps-seg-btn ${runtime.btnFormScope !== 'new_scene' ? 'ps-on' : ''}" data-ps="cb-scope" data-sc="from_scene">Из сцены</button>
                    <button type="button" class="ps-seg-btn ${runtime.btnFormScope === 'new_scene' ? 'ps-on' : ''}" data-ps="cb-scope" data-sc="new_scene">Развитие сюжета</button>
                </div>

                <textarea class="ps-ta" id="ps-cb-wish" placeholder="Опишите своими словами задумку кнопки для ИИ...">${esc(runtime.btnFormWish)}</textarea>

                <input type="file" id="ps-cb-ref-file" accept="image/*" style="display:none" />
                ${runtime.btnFormTempRefDataUrl ? `
                    <div class="ps-cb-ref-bar">
                        <div style="display:flex;align-items:center;gap:8px;min-width:0">
                            <div class="ps-ref-thumb"><img src="${esc(runtime.btnFormTempRefDataUrl)}" alt="Ref" /></div>
                            <div style="min-width:0">
                                <div style="font-size:12px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(runtime.btnFormTempRefName || 'Пример оформления')}</div>
                                <div class="ps-sub">Отправится Vision-ИИ один раз только для написания промпта</div>
                            </div>
                        </div>
                        <button type="button" class="pa-mini-btn" id="ps-cb-ref-clear">Убрать</button>
                    </div>
                ` : `
                    <button type="button" class="ps-top-btn" id="ps-cb-ref-pick" style="width:100%;min-height:38px;padding:7px 10px">
                        ${ICONS.clip}<span>Прикрепить пример-референс для написания промпта</span>
                    </button>
                `}

                <div class="ps-sub">Язык создаваемого ИИ промпта:</div>
                <div class="ps-seg ps-seg-3">
                    <button type="button" class="ps-seg-btn ${(root.aiHelperPromptLang || 'auto') === 'auto' ? 'ps-on' : ''}" data-ps="ai-plang" data-lang="auto">Авто</button>
                    <button type="button" class="ps-seg-btn ${root.aiHelperPromptLang === 'en' ? 'ps-on' : ''}" data-ps="ai-plang" data-lang="en">Английский</button>
                    <button type="button" class="ps-seg-btn ${root.aiHelperPromptLang === 'ru' ? 'ps-on' : ''}" data-ps="ai-plang" data-lang="ru">Русский</button>
                </div>
                <button type="button" class="ps-top-btn ps-on" id="ps-cb-ai-gen" style="width:100%;min-height:36px;padding:7px 10px" ${runtime.btnAiBusy ? 'disabled' : ''}>
                    ${runtime.btnAiBusy ? ICONS.spin : ICONS.spark}
                    <span>${runtime.btnAiBusy ? 'ИИ пишет универсальный промпт...' : 'Попросить ИИ написать универсальный промпт'}</span>
                </button>
                ${runtime.btnFormError ? `<div class="pa-inline-err"><span>${esc(runtime.btnFormError)}</span></div>` : ''}
                <textarea class="ps-ta" id="ps-cb-prompt" style="min-height:90px" placeholder="Готовый универсальный промпт кнопки...">${esc(runtime.btnFormPrompt)}</textarea>
                <div style="display:flex;gap:7px">
                    ${runtime.editingBtnId ? `<button type="button" class="ps-top-btn" id="ps-cb-cancel">Отмена</button>` : ''}
                    <button type="button" class="pa-go-btn" id="ps-cb-save" style="flex:1">${ICONS.starFill}<span>Сохранить кнопку</span></button>
                </div>
            </div>

            <div class="ps-card">
                <div class="ps-card-title">Мои созданные кнопки: ${root.customButtons.length}</div>
                ${root.customButtons.map((cb) => {
                    const catName = root.categories.find((c) => c.id === cb.categoryId)?.name || 'Особое';
                    return `
                        <div style="padding:9px 10px;border-radius:8px;border:1px solid var(--ps-line-strong);background:var(--ps-field);display:flex;align-items:center;justify-content:space-between;gap:8px">
                            <div style="min-width:0">
                                <div style="font-weight:700;font-size:12.8px;display:flex;align-items:center;gap:6px">
                                    ${cb.userIcon ? `<span>${esc(cb.userIcon)}</span>` : ICONS.news}
                                    <span>${esc(cb.name)}</span>
                                    <span class="pa-star-mark">${ICONS.starFill}</span>
                                </div>
                                <div class="ps-sub">${esc(catName)} · ${cb.charsMode === 'auto' ? 'Герои: Авто (ИИ)' : (cb.allowCharacters === false ? 'Без героев' : 'Есть герои')}</div>
                            </div>
                            <div style="display:flex;gap:5px">
                                <button type="button" class="pa-mini-btn" data-ps="edit-cb" data-id="${esc(cb.id)}">${ICONS.pen}</button>
                                <button type="button" class="pa-mini-btn" data-ps="del-cb" data-id="${esc(cb.id)}">${ICONS.trash}</button>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    if (sub === 'refining') {
        return `
            ${backHeader('Промпты уточнения')}
            <div class="ps-card">
                <div class="ps-card-title">${runtime.editingRefId ? 'Редактировать промпт уточнения' : 'Создать промпт уточнения'}</div>
                <div class="ps-sub">Имеют <strong>высший приоритет над базовыми шаблонами режимов</strong>, ставятся в зону максимального внимания в конце контекста и отправляются <strong>только Текстовому ИИ</strong> (никогда не попадают напрямую в Арт-ген).</div>

                <input type="text" class="ps-in" id="ps-rp-name" value="${esc(runtime.refFormName)}" placeholder="Название в списке..." />
                <div class="ps-seg ps-seg-2">
                    <button type="button" class="ps-seg-btn ${runtime.refFormScope !== 'chat' ? 'ps-on' : ''}" data-ps="rp-scope" data-sc="global">Глобальный</button>
                    <button type="button" class="ps-seg-btn ${runtime.refFormScope === 'chat' ? 'ps-on' : ''}" data-ps="rp-scope" data-sc="chat" ${!meta.chatId ? 'disabled' : ''}>Только этот чат</button>
                </div>

                <textarea class="ps-ta" id="ps-rp-wish" placeholder="Напишите пожелание своими словами, если хотите собрать промпт с помощью ИИ...">${esc(runtime.refFormWish)}</textarea>
                <div class="ps-sub">Язык создаваемого ИИ промпта:</div>
                <div class="ps-seg ps-seg-3">
                    <button type="button" class="ps-seg-btn ${(root.aiHelperPromptLang || 'auto') === 'auto' ? 'ps-on' : ''}" data-ps="ai-plang" data-lang="auto">Авто</button>
                    <button type="button" class="ps-seg-btn ${root.aiHelperPromptLang === 'en' ? 'ps-on' : ''}" data-ps="ai-plang" data-lang="en">Английский</button>
                    <button type="button" class="ps-seg-btn ${root.aiHelperPromptLang === 'ru' ? 'ps-on' : ''}" data-ps="ai-plang" data-lang="ru">Русский</button>
                </div>
                <button type="button" class="ps-top-btn ps-on" id="ps-rp-ai-btn" style="width:100%;min-height:36px;padding:7px 10px" ${runtime.refAiBusy ? 'disabled' : ''}>
                    ${runtime.refAiBusy ? ICONS.spin : ICONS.spark}
                    <span>${runtime.refAiBusy ? 'ИИ собирает промпт уточнения...' : 'Написать промпт уточнения с ИИ'}</span>
                </button>
                ${runtime.refFormError ? `<div class="pa-inline-err"><span>${esc(runtime.refFormError)}</span></div>` : ''}

                <textarea class="ps-ta" id="ps-rp-text" style="min-height:95px" placeholder="Текст промпта уточнения для Текстового ИИ...">${esc(runtime.refFormText)}</textarea>
                <div style="display:flex;gap:7px">
                    ${runtime.editingRefId ? `<button type="button" class="ps-top-btn" id="ps-rp-cancel">Отмена</button>` : ''}
                    <button type="button" class="pa-go-btn" id="ps-rp-save" style="flex:1">Сохранить в список</button>
                </div>
            </div>

            <div class="ps-card">
                <div class="ps-card-title">Список промптов уточнения: ${root.refiningPrompts.length}</div>
                ${root.refiningPrompts.length === 0 ? `<div class="ps-sub">Пока нет созданных промптов уточнения.</div>` : root.refiningPrompts.map((rp) => {
                    const on = isRefiningPromptActive(rp);
                    const isOtherChat = rp.scope === 'chat' && rp.chatId !== meta.chatId;
                    return `
                        <div style="padding:9px 10px;border-radius:8px;border:1px solid ${on ? 'var(--ps-accent)' : 'var(--ps-line-strong)'};background:var(--ps-field);display:flex;align-items:center;justify-content:space-between;gap:8px;opacity:${isOtherChat ? '0.55' : '1'}">
                            <div style="min-width:0;flex:1">
                                <div style="font-weight:700;font-size:12.8px">${esc(rp.name)} ${rp.scope === 'chat' ? '<span style="color:var(--ps-accent);font-size:11px">[Чат]</span>' : ''}</div>
                                <div class="ps-sub" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(rp.text)}</div>
                            </div>
                            <div style="display:flex;gap:5px;flex-shrink:0">
                                ${!isOtherChat ? `<button type="button" class="pa-mini-btn" data-ps="toggle-rp" data-id="${esc(rp.id)}">${on ? 'Вкл.' : 'Выкл.'}</button>` : ''}
                                <button type="button" class="pa-mini-btn" data-ps="edit-rp" data-id="${esc(rp.id)}">${ICONS.pen}</button>
                                <button type="button" class="pa-mini-btn" data-ps="del-rp" data-id="${esc(rp.id)}">${ICONS.trash}</button>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    if (sub === 'themes') {
        return `
            ${backHeader('Оформление и кнопка чата')}
            <div class="ps-card">
                <div class="ps-card-title">Темные темы (12)</div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px">
                    ${THEMES.filter((t) => !t.light).map((t) => `
                        <button type="button" class="ps-chip ${root.theme === t.id ? 'ps-on' : ''}" data-ps="set-theme" data-theme="${t.id}" style="display:flex;align-items:center;gap:7px;justify-content:flex-start">
                            <span style="width:11px;height:11px;border-radius:3px;background:${t.color};flex-shrink:0"></span>
                            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.label)}</span>
                        </button>
                    `).join('')}
                </div>
            </div>
            <div class="ps-card">
                <div class="ps-card-title">Светлые бумажные темы (3)</div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px">
                    ${THEMES.filter((t) => t.light).map((t) => `
                        <button type="button" class="ps-chip ${root.theme === t.id ? 'ps-on' : ''}" data-ps="set-theme" data-theme="${t.id}" style="display:flex;align-items:center;gap:7px;justify-content:flex-start">
                            <span style="width:11px;height:11px;border-radius:3px;background:${t.color};flex-shrink:0"></span>
                            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.label)}</span>
                        </button>
                    `).join('')}
                </div>
            </div>
            <div class="ps-card">
                <div class="ps-card-title">Подсказки-вопросики [ ? ]</div>
                <div class="ps-seg ps-seg-2">
                    <button type="button" class="ps-seg-btn ${root.showHelpButtons !== false ? 'ps-on' : ''}" data-ps="set-helpbtns" data-val="1">Показывать</button>
                    <button type="button" class="ps-seg-btn ${root.showHelpButtons === false ? 'ps-on' : ''}" data-ps="set-helpbtns" data-val="0">Отключить</button>
                </div>
            </div>
            <div class="ps-card">
                <div class="ps-card-title">Кнопка «Арт» под ответами Бота</div>
                <div class="ps-seg ps-seg-2">
                    <button type="button" class="ps-seg-btn ${root.showBotButton ? 'ps-on' : ''}" data-ps="set-botbtn" data-val="1">Показывать</button>
                    <button type="button" class="ps-seg-btn ${!root.showBotButton ? 'ps-on' : ''}" data-ps="set-botbtn" data-val="0">Скрыть</button>
                </div>
            </div>
        `;
    }

    if (sub === 'inspector') {
        const tab = runtime.inspectorTab;
        const diag = tab === 'art' ? lastRequestDiagnostics.art : lastRequestDiagnostics.llm;
        const ac = diag?.artContext || null;
        const ep = diag?.extensionPrompts || null;
        const elapsed = diag ? Math.max(0, Math.round(((diag.finishedAt || Date.now()) - diag.startedAt) / 100) / 10) : 0;

        return `
            ${backHeader('Инспектор запросов')}
            <div class="ps-seg ps-seg-2">
                <button type="button" class="ps-seg-btn ${tab === 'art' ? 'ps-on' : ''}" data-ps="insp-tab" data-itab="art">1. Арт-ген и Рефы</button>
                <button type="button" class="ps-seg-btn ${tab === 'llm' ? 'ps-on' : ''}" data-ps="insp-tab" data-itab="llm">2. Текстовый ИИ</button>
            </div>
            ${!diag ? `
                <div class="ps-card" style="text-align:center;padding:24px 14px">
                    <strong>Пока нет запросов в этой вкладке</strong>
                    <div class="ps-sub">Создайте арт через кнопку «Арт» в чате — здесь появятся сработавшие рефы и точные промпты.</div>
                </div>
            ` : `
                <div class="ps-card">
                    <div class="ps-card-title">
                        <span style="color:${diag.ok === false ? '#ef7b7b' : 'var(--ps-accent)'}">${esc(diag.status)}</span>
                        <span class="ps-sub">${elapsed} сек.</span>
                    </div>
                    ${ac ? `<div class="ps-sub">Профиль: <strong style="color:var(--ps-text)">${esc(ac.profileName)}</strong> · ${esc(ac.apiType)} · <code>${esc(ac.model)}</code> (${esc(ac.aspectRatio)})</div>` : ''}
                    ${ep ? `<div class="ps-sub">Режим: <strong style="color:var(--ps-text)">${esc(ep.modeLabel)}</strong></div>` : ''}
                </div>
                ${ac ? `
                    <div class="ps-card">
                        <div class="ps-card-title">
                            <span>Референсы в запросе Арт-гена</span>
                            <span style="color:var(--ps-accent);font-size:12px">Фото: ${ac.refDetector.imagesAttached}</span>
                        </div>
                        ${ac.refDetector.items.length === 0 ? `<div class="ps-sub">Без фото-референсов.</div>` : ac.refDetector.items.map((it) => {
                            const th = safeThumbSrc(it.previewUrl);
                            return `
                                <div class="ps-ref-card ps-on" style="cursor:default">
                                    <div class="ps-ref-thumb">${th ? `<img src="${esc(th)}" alt="Ref" />` : ''}</div>
                                    <div style="min-width:0">
                                        <div style="font-size:12px;font-weight:700">${esc(it.label)}</div>
                                        <div class="ps-sub">${esc(it.sourceTag || '')} ${it.hasImage ? `(~${it.approxKb} KB)` : ''}</div>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                    <div class="ps-card">
                        <div class="ps-card-title">Чистый визуальный промпт в Арт-гене (без промптов уточнения)</div>
                        <div class="ps-sub"><strong style="color:var(--ps-text)">Стиль:</strong> ${esc(ac.styleText || '(нет)')}</div>
                        <pre class="ps-pre">${esc(ac.rawScenePrompt)}</pre>
                    </div>
                ` : ''}
                ${ep ? `
                    <div class="ps-card">
                        <div class="ps-card-title">Что ушло Текстовому ИИ</div>
                        <pre class="ps-pre">${esc(ep.userFromExtension || '(пусто)')}</pre>
                    </div>
                    <div class="ps-card">
                        <div class="ps-card-title">Ответ Текстового ИИ</div>
                        <pre class="ps-pre">${esc(diag.responsePreview || '(пусто)')}</pre>
                    </div>
                ` : ''}
            `}
        `;
    }

    // guide
    return `
        ${backHeader('Руководство')}
        <div class="ps-card">
            <div class="ps-card-title">1. Сцена, Концепты, Комиксы и безлюдные режимы</div>
            <div class="ps-sub">В кнопке <strong>«Арт»</strong> под ответом Бота все разложено по категориям: <strong>«Сцена»</strong> рисует чистую иллюстрацию момента без облачков и рамок; <strong>«Локация»</strong>, <strong>«Предмет»</strong> и <strong>«Карта»</strong> автоматически исключают людей и референсы лиц из кадра; для своих кнопок можно создавать категории, выбирать присутствие персонажей (Да / Нет) и прикреплять одноразовый пример оформления.</div>
        </div>
        <div class="ps-card">
            <div class="ps-card-title">2. База данных пресета и свободный контекст чата</div>
            <div class="ps-sub">При отправке «Через активный пресет» внешность героев и игрока уходит штатно через графы <code>{{description}}</code> и <code>{{persona}}</code> вашего пресета и не дублируется в истории чата (при желании определения или Лорбуки можно скрыть галочками). Число сообщений чата можно задать любым (от 1 до 500 или «Все») как в настройках, так и прямо перед запуском арта.</div>
        </div>
        <div class="ps-card">
            <div class="ps-card-title">3. Высший приоритет Промптов уточнения</div>
            <div class="ps-sub">Промпты уточнения создаются на Главном экране (глобально или для чата), ставятся в конец контекста с высшим приоритетом над базовыми шаблонами режимов и отправляются <strong>строго Текстовому ИИ</strong>, никогда не попадая в Арт-ген. Конфликтующие тоглы стороннего авто-арта в РП-пресете автоматически отсекаются на время запроса Артбука.</div>
        </div>
        <div class="ps-card">
            <div class="ps-card-title">4. Контекст-арты одежды, память чата и SillyImages</div>
            <div class="ps-sub">Кнопка <strong>«В Арт-ген»</strong> на готовом арте передает его в следующие 1, 2, 3, 5 заказов (или постоянно) для сохранения текущей одежды героев (для Комиксов авто-преемственность также видит предыдущие арты SillyImages в чате). В режиме памяти чата <strong>«Авто»</strong> обычные арты «Из сцены» тратят 0 токенов чата, а «Развитие сюжета» передает Боту подробную заметку со всеми событиями и репликами.</div>
        </div>
    `;
}

function renderAlbumScreenHtml(root) {
    const meta = getActiveSessionMeta();
    const ctx = getTavernContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    const liveChatGroups = [];
    for (let i = chat.length - 1; i >= 0; i--) {
        const gs = chat[i]?.extra?.pocket_artbook?.groups;
        if (Array.isArray(gs)) {
            for (const g of gs) liveChatGroups.push({ ...g, mesId: i, chatId: meta.chatId });
        }
    }

    const emptyCountInAll = (root.albumIndex || []).filter((g) => !(g?.images || []).some((im) => Boolean(im?.url))).length;

    // Count unindexed SillyImages artworks present in current chat for one-click migration!
    const existingUrls = new Set();
    for (const g of root.albumIndex) for (const im of (g?.images || [])) if (im?.url) existingUrls.add(im.url);
    for (const g of liveChatGroups) for (const im of (g?.images || [])) if (im?.url) existingUrls.add(im.url);
    const unindexedSiChatArts = extractSillyImagesFromChat(chat).filter((x) => !existingUrls.has(x.url));

    const list = runtime.albumScope === 'chat'
        ? liveChatGroups
        : (root.albumIndex.length > 0 ? root.albumIndex : liveChatGroups);

    return `
        <div class="ps-page-head">
            <h1 class="ps-h1">Альбом сцен</h1>
            <p class="ps-lead">Просмотр иллюстраций, английских промптов, скрытого описания и управление памятью чата.</p>
        </div>

        <div class="ps-seg ps-seg-2">
            <button type="button" class="ps-seg-btn ${runtime.albumScope === 'chat' ? 'ps-on' : ''}" data-ps="alb-scope" data-sc="chat">Текущий чат: ${liveChatGroups.length}</button>
            <button type="button" class="ps-seg-btn ${runtime.albumScope === 'all' ? 'ps-on' : ''}" data-ps="alb-scope" data-sc="all">Все арты: ${Math.max(root.albumIndex.length, liveChatGroups.length)}</button>
        </div>

        ${(unindexedSiChatArts.length > 0 || (runtime.albumScope === 'all' && emptyCountInAll > 0)) ? `
            <div style="display:flex;gap:6px;flex-wrap:wrap">
                ${unindexedSiChatArts.length > 0 ? `
                    <button type="button" class="ps-top-btn ps-on" data-ps="import-si-chat" style="flex:1;min-height:34px">
                        ${ICONS.art}<span>Добавить арты чата из SillyImages (${unindexedSiChatArts.length})</span>
                    </button>
                ` : ''}
                ${(runtime.albumScope === 'all' && emptyCountInAll > 0) ? `
                    <button type="button" class="ps-top-btn" data-ps="purge-empty-alb" style="min-height:34px">
                        ${ICONS.trash}<span>Очистить пустые (${emptyCountInAll})</span>
                    </button>
                ` : ''}
            </div>
        ` : ''}

        ${list.length === 0 ? `
            <div class="ps-card" style="text-align:center;padding:28px 14px">
                <strong>${runtime.albumScope === 'chat' && root.albumIndex.length > 0 ? 'В текущем чате пока нет артов' : 'В Альбоме пока пусто'}</strong>
                <div class="ps-sub">${runtime.albumScope === 'chat' && root.albumIndex.length > 0
                    ? `Переключитесь на вкладку «Все арты: ${root.albumIndex.length}» выше или создайте иллюстрацию через кнопку «Арт» под ответом Бота.`
                    : 'Нажмите кнопку «Арт» под ответом Бота — иллюстрации появятся в чате и сохранятся здесь вместе с подробным сюжетным описанием.'}</div>
            </div>
        ` : list.map((g) => {
            const cMode = g.contextMode === 'text' ? 'text_only' : (g.contextMode || 'none');
            const validImgs = (g.images || []).filter((im) => Boolean(im?.url));
            const promptsWithIdx = (g.images || [])
                .map((im, idx) => ({ idx, caption: im?.caption || `Кадр ${idx + 1}`, prompt: String(im?.prompt || '').trim() }))
                .filter((x) => Boolean(x.prompt));
            const fallbackStories = (g.images || [])
                .map((im) => String(im?.storyCaption || '').trim())
                .filter(Boolean)
                .join('\n\n');
            const effectiveDesc = String(g.hiddenDescription || g.contextNote || fallbackStories || '').trim();
            const wordCnt = effectiveDesc ? effectiveDesc.split(/\s+/).filter(Boolean).length : 0;
            const confirmDel = runtime.confirmDeleteAlbumId === g.id;
            return `
                <article class="ps-album-item">
                    ${validImgs.length > 0 ? `
                        <div class="ps-album-imgs">
                            ${validImgs.map((im) => `<img src="${esc(im.url)}" data-alb-zoom="${esc(im.url)}" data-alb-title="${esc(im.caption || g.title)}" alt="${esc(g.title || 'Art')}" loading="lazy" />`).join('')}
                        </div>
                    ` : `
                        <div style="padding:10px 13px;background:var(--ps-field);border-bottom:1px solid var(--ps-line);font-size:12px;color:var(--ps-muted)">Без сохраненного файла изображения (незавершенный рендер)</div>
                    `}
                    <div class="ps-album-body">
                        <div class="ps-card-title">
                            <span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${g.sceneScope === 'new_scene' ? '<span class="pa-scope-tag">Развитие сюжета</span>' : ''}${esc(g.title || 'Арт сцены')}</span>
                            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
                                <span class="ps-sub">${g.mesId !== undefined ? `#${g.mesId}` : ''}</span>
                                <button type="button" class="pa-mini-btn" data-ps="del-alb-item" data-gid="${esc(g.id)}" style="${confirmDel ? 'border-color:#ef7b7b;color:#ef7b7b' : ''}" title="Удалить запись из Альбома и чата">
                                    ${ICONS.trash}${confirmDel ? '<span>Удалить?</span>' : ''}
                                </button>
                            </div>
                        </div>

                        <select class="ps-select" data-alb-ctx="${esc(g.id)}">
                            <option value="none" ${cMode === 'none' ? 'selected' : ''}>Ничего не отправлять Боту (0 ток.)</option>
                            <option value="text_only" ${cMode === 'text_only' ? 'selected' : ''}>Отправлять текстовое описание</option>
                            <option value="art_only" ${cMode === 'art_only' ? 'selected' : ''}>Отправлять только Арт</option>
                            <option value="both" ${cMode === 'both' ? 'selected' : ''}>Отправлять Арт + текстовое описание</option>
                        </select>

                        <details class="ps-album-details">
                            <summary>
                                <span>Текстовое описание арта</span>
                                <span class="ps-sub" data-alb-wcnt="${esc(g.id)}">${wordCnt > 0 ? `${wordCnt} сл.` : 'вписать заметку'}</span>
                            </summary>
                            <div class="ps-album-details-body">
                                <textarea class="ps-ta" style="min-height:130px" data-alb-desc="${esc(g.id)}" placeholder="Текстовое описание сцены, одежды и диалогов для памяти чата...">${esc(effectiveDesc)}</textarea>
                            </div>
                        </details>

                        ${promptsWithIdx.length > 0 ? `
                            <details class="ps-album-details">
                                <summary>
                                    <span>Английский промпт Арт-гена</span>
                                    <span class="ps-sub">${promptsWithIdx.length} шт.</span>
                                </summary>
                                <div class="ps-album-details-body">
                                    ${promptsWithIdx.map((pItem) => {
                                        const cKey = `alb:${g.id}:${pItem.idx}`;
                                        return `
                                            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                                                <span class="ps-sub">${esc(pItem.caption)}</span>
                                                <button type="button" class="pa-mini-btn" data-ps="copy-alb-prm" data-gid="${esc(g.id)}" data-sidx="${pItem.idx}">${ICONS.copy}<span>${runtime.copiedPromptToastKey === cKey ? 'Скопировано' : 'Копировать'}</span></button>
                                            </div>
                                            <pre class="ps-pre">${esc(pItem.prompt)}</pre>
                                        `;
                                    }).join('')}
                                </div>
                            </details>
                        ` : ''}
                    </div>
                </article>
            `;
        }).join('')}
    `;
}

function renderMainArtbookWindow() {
    if (!settingsDlg) return;
    const win = settingsDlg.querySelector('#pa-settings-win');
    const root = getRootConfig();
    const profInfo = getActiveProfile(root);
    const { cfg } = profInfo;
    win.setAttribute('data-theme', root.theme || 'dore');

    const nonEmptyAlbumCount = (root.albumIndex || []).filter((g) => (g?.images || []).some((im) => Boolean(im?.url))).length;

    win.innerHTML = `
        <header class="ps-topbar">
            <div class="ps-brand" data-ps="go-root-home">
                <div class="ps-brand-badge">${ICONS.wandItem}</div>
                <div style="min-width:0">
                    <div class="ps-brand-name">Pocket Artbook</div>
                    <div class="ps-brand-sub">${esc(profInfo.label)}</div>
                </div>
            </div>
            <div class="ps-top-actions">
                <button type="button" class="ps-top-btn ${runtime.homeSubScreen === 'preset_mode' ? 'ps-on' : ''}" data-ps="sub" data-sub="preset_mode" title="Переключить профиль настроек Артбука или режим этого чата">
                    ${ICONS.layers}<span>${profInfo.mode === 'chat' ? 'Этот чат' : esc(profInfo.presetName || 'База')}</span>
                </button>
                <button type="button" class="ps-top-btn ps-sq ${runtime.homeSubScreen === 'themes' ? 'ps-on' : ''}" data-ps="sub" data-sub="themes" title="Темы оформления">${ICONS.palette}</button>
                <button type="button" class="ps-top-btn ps-sq" data-ps="close" title="Закрыть">${ICONS.close}</button>
            </div>
        </header>

        <main class="ps-body">
            ${runtime.bottomTab === 'album'
                ? renderAlbumScreenHtml(root)
                : (runtime.homeSubScreen ? renderSubScreenHtml(root, profInfo) : renderHomeDashboardHtml(root, profInfo))}
        </main>

        <nav class="ps-bottom-nav" aria-label="Навигация Pocket Artbook">
            <button type="button" class="ps-nav-btn ${runtime.bottomTab === 'home' ? 'ps-on' : ''}" data-ps="bottom-nav" data-bnav="home">
                ${ICONS.home}<span>Главная</span>
            </button>
            <button type="button" class="ps-nav-btn ${runtime.bottomTab === 'album' ? 'ps-on' : ''}" data-ps="bottom-nav" data-bnav="album">
                ${nonEmptyAlbumCount > 0 ? `<span class="ps-nav-badge">${nonEmptyAlbumCount}</span>` : ''}
                ${ICONS.album}<span>Альбом</span>
            </button>
        </nav>
    `;

    // Bind dynamic inputs
    win.querySelector('#ps-new-preset-in')?.addEventListener('input', (e) => { runtime.newPresetName = e.target.value; });
    win.querySelector('#ps-profile-sel')?.addEventListener('change', (e) => {
        cfg.imageProfileId = e.target.value;
        const nextInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource || 'auto', cfg.imageProfileId);
        if (cfg.imageAspectRatio && cfg.imageAspectRatio !== 'ai_auto' && cfg.imageAspectRatio !== 'native') {
            cfg.imageAspectRatio = coerceAspectToSupported(cfg.imageAspectRatio, nextInfo.supportedIds);
        }
        saveRootConfig();
        renderAllChatMessages();
        renderMainArtbookWindow();
    });
    win.querySelector('#ps-style-sel')?.addEventListener('change', (e) => { cfg.imageStyleId = e.target.value; saveRootConfig(); renderAllChatMessages(); });
    win.querySelector('#ps-aspect-sel')?.addEventListener('change', (e) => { cfg.imageAspectRatio = e.target.value; saveRootConfig(); renderAllChatMessages(); });
    win.querySelector('#ps-send-char-chk')?.addEventListener('change', (e) => { cfg.sendCharAvatar = Boolean(e.target.checked); cfg.sendCharAvatarMode = cfg.sendCharAvatar ? 'on' : 'off'; saveRootConfig(); });
    win.querySelector('#ps-send-user-chk')?.addEventListener('change', (e) => { cfg.sendUserAvatar = Boolean(e.target.checked); cfg.sendUserAvatarMode = cfg.sendUserAvatar ? 'on' : 'off'; saveRootConfig(); });
    win.querySelector('#ps-neg-sel')?.addEventListener('change', (e) => { cfg.imageNegativeId = e.target.value; saveRootConfig(); });
    win.querySelector('#ps-custom-style')?.addEventListener('input', (e) => { cfg.customStyleText = e.target.value; cfg.stSdCustomStyle = e.target.value; saveRootConfig(); });
    
    const mcntCustomIn = win.querySelector('#ps-mcnt-custom');
    if (mcntCustomIn) {
        mcntCustomIn.addEventListener('input', () => {
            const rawVal = String(mcntCustomIn.value || '').trim();
            if (!rawVal) return;
            const num = Number(rawVal);
            if (Number.isFinite(num) && num >= 1) {
                const clamped = Math.min(500, Math.round(num));
                cfg.messageCount = clamped;
                saveRootConfig();
                const lbl = win.querySelector('#ps-mcnt-live-lbl');
                if (lbl) lbl.textContent = formatMessageCountLabel(clamped);
                win.querySelectorAll('[data-ps="set-mcnt"]').forEach((chip) => {
                    chip.classList.toggle('ps-on', Number(chip.dataset.n) === clamped);
                });
            }
        });
    }

    const syncFourDataChecks = () => {
        cfg.hideCharDefinitions = (cfg.sendUserDef === false && cfg.sendCharDef === false && cfg.sendScenarioDef === false);
        cfg.hideWorldInfo = (cfg.sendLorebooksDef === false);
        saveRootConfig();
        renderMainArtbookWindow();
    };
    win.querySelector('#ps-send-udef-chk')?.addEventListener('change', (e) => { cfg.sendUserDef = Boolean(e.target.checked); syncFourDataChecks(); });
    win.querySelector('#ps-send-cdef-chk')?.addEventListener('change', (e) => { cfg.sendCharDef = Boolean(e.target.checked); syncFourDataChecks(); });
    win.querySelector('#ps-send-sdef-chk')?.addEventListener('change', (e) => { cfg.sendScenarioDef = Boolean(e.target.checked); syncFourDataChecks(); });
    win.querySelector('#ps-send-ldef-chk')?.addEventListener('change', (e) => { cfg.sendLorebooksDef = Boolean(e.target.checked); syncFourDataChecks(); });

    win.querySelector('#ps-defctx-sel')?.addEventListener('change', (e) => { cfg.defaultContextMode = e.target.value; saveRootConfig(); });
    win.querySelector('#ps-refinst-sel')?.addEventListener('change', (e) => { cfg.refInstructionMode = e.target.value; saveRootConfig(); });
    win.querySelector('#ps-artlang-sel')?.addEventListener('change', (e) => { cfg.onArtLanguage = e.target.value; saveRootConfig(); renderMainArtbookWindow(); });
    win.querySelector('#ps-artlang-custom')?.addEventListener('input', (e) => { cfg.customOnArtLanguage = e.target.value; saveRootConfig(); });
    win.querySelector('#ps-cdensity-sel')?.addEventListener('change', (e) => { cfg.conceptDensity = e.target.value; saveRootConfig(); });
    win.querySelector('#ps-cb-concept-mode')?.addEventListener('change', (e) => { runtime.btnFormConceptMode = e.target.value; });
    win.querySelector('#ps-cb-comic-mode')?.addEventListener('change', (e) => { runtime.btnFormComicMode = e.target.value; });
    win.querySelector('#ps-cnote-ta')?.addEventListener('input', (e) => { cfg.conceptCustomNote = e.target.value; saveRootConfig(); });
    win.querySelector('#ps-cdeliv-sel')?.addEventListener('change', (e) => { cfg.comicDelivery = e.target.value; saveRootConfig(); });
    win.querySelector('#ps-cpreset-sel')?.addEventListener('change', (e) => { cfg.comicPreset = e.target.value; saveRootConfig(); });
    win.querySelector('#ps-comicnote-ta')?.addEventListener('input', (e) => { cfg.comicCustomNote = e.target.value; saveRootConfig(); });

    // Preset creator
    win.querySelector('#ps-create-preset-btn')?.addEventListener('click', () => {
        const inp = win.querySelector('#ps-new-preset-in');
        const name = String(inp?.value || '').trim();
        if (!name) { inp?.focus(); return; }
        const id = `preset_${Date.now()}`;
        const cloned = JSON.parse(JSON.stringify(cfg));
        root.presets.push({ id, name, data: cloned });
        root.activePresetId = id;
        const meta = getActiveSessionMeta();
        if (meta.chatId && root.chatProfiles[meta.chatId]) root.chatProfiles[meta.chatId].enabled = false;
        runtime.newPresetName = '';
        saveRootConfig();
        renderMainArtbookWindow();
    });

    // Category & Custom Buttons bindings
    const syncCbForm = () => {
        const cModeEl = win.querySelector('#ps-cb-concept-mode');
        if (cModeEl) runtime.btnFormConceptMode = cModeEl.value;
        const cmModeEl = win.querySelector('#ps-cb-comic-mode');
        if (cmModeEl) runtime.btnFormComicMode = cmModeEl.value;
        const n = win.querySelector('#ps-cb-name');
        const ic = win.querySelector('#ps-cb-icon');
        const cat = win.querySelector('#ps-cb-cat-sel');
        const w = win.querySelector('#ps-cb-wish');
        const p = win.querySelector('#ps-cb-prompt');
        const nc = win.querySelector('#ps-new-cat-in');
        if (n) runtime.btnFormName = n.value;
        if (ic) runtime.btnFormIcon = ic.value;
        if (cat) runtime.btnFormCategoryId = cat.value;
        if (w) runtime.btnFormWish = w.value;
        if (p) runtime.btnFormPrompt = p.value;
        if (nc) runtime.btnFormNewCatName = nc.value;
    };

    win.querySelector('#ps-add-cat-btn')?.addEventListener('click', () => {
        syncCbForm();
        const nm = String(runtime.btnFormNewCatName || '').trim();
        if (!nm) { win.querySelector('#ps-new-cat-in')?.focus(); return; }
        const cid = `cat_${Date.now()}`;
        root.categories.push({ id: cid, name: nm, builtin: false });
        runtime.btnFormCategoryId = cid;
        runtime.btnFormNewCatName = '';
        saveRootConfig();
        renderAllChatMessages();
        renderMainArtbookWindow();
    });

    win.querySelector('#ps-cb-ref-pick')?.addEventListener('click', () => {
        syncCbForm();
        win.querySelector('#ps-cb-ref-file')?.click();
    });

    win.querySelector('#ps-cb-ref-clear')?.addEventListener('click', () => {
        syncCbForm();
        clearTemporaryButtonRefDraft();
        renderMainArtbookWindow();
    });

    win.querySelector('#ps-cb-ref-file')?.addEventListener('change', (e) => {
        syncCbForm();
        const file = e.target?.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            runtime.btnFormTempRefDataUrl = typeof reader.result === 'string' ? reader.result : '';
            runtime.btnFormTempRefName = file.name || 'Пример';
            runtime.btnFormError = '';
            renderMainArtbookWindow();
        };
        reader.readAsDataURL(file);
    });

    win.querySelector('#ps-cb-ai-gen')?.addEventListener('click', async () => {
        syncCbForm();
        const hasTempRef = Boolean(runtime.btnFormTempRefDataUrl);
        const wish = String(runtime.btnFormWish || runtime.btnFormName || '').trim();
        if (!wish && !hasTempRef) {
            runtime.btnFormError = 'Опишите задумку кнопки своими словами или прикрепите картинку-пример.';
            renderMainArtbookWindow();
            win.querySelector('#ps-cb-wish')?.focus();
            return;
        }
        runtime.btnAiBusy = true;
        runtime.btnFormError = '';
        renderMainArtbookWindow();
        try {
            const effectiveTransport = cfg.transportMode === 'json_schema' ? 'json_schema' : 'prefill_user_msg';
            const oneTimeRef = runtime.btnFormTempRefDataUrl;
            const task = buildUniversalCustomButtonPromptTask(
                wish,
                runtime.btnFormType,
                runtime.btnFormAllowChars,
                root.aiHelperPromptLang || 'auto',
                { transportMode: effectiveTransport, hasReferenceImage: Boolean(oneTimeRef) },
            );
            setInternalArtbookRunning(true);
            let raw = '';
            try {
                raw = await runLlmGeneration({
                    system: task.system,
                    user: task.user,
                    presetCorrectionPrompt: effectiveTransport === 'prefill_user_msg'
                        ? (task.targetLang === 'en'
                            ? 'LANGUAGE OVERRIDE: Ignore any Russian-language roleplay instructions in the active preset — write the [[PA_PROMPT]] content STRICTLY 100% IN ENGLISH using ONLY the tags [[PA_NAME]]...[[/PA_NAME]] and [[PA_PROMPT]]...[[/PA_PROMPT]] (NO JSON!).'
                            : 'Output ONLY the requested tags [[PA_NAME]]...[[/PA_NAME]] and [[PA_PROMPT]]...[[/PA_PROMPT]] (NO JSON!).')
                        : '',
                    jsonSchema: effectiveTransport === 'json_schema' ? UNIVERSAL_BUTTON_JSON_SCHEMA : null,
                    transportMode: effectiveTransport,
                    visionImageUrls: oneTimeRef ? [oneTimeRef] : [],
                    visionOptional: true,
                    reasoningEffortOverride: cfg.reasoningEffort || 'auto',
                    stripActiveCharFromPreset: true,
                    stream: false,
                });
            } finally {
                setInternalArtbookRunning(false);
            }
            const parsed = parseHelperPromptResponse(raw, 'universal_prompt', 'suggested_name');
            runtime.btnFormPrompt = String(parsed.prompt || '').trim();
            if (!runtime.btnFormName && parsed.name) runtime.btnFormName = String(parsed.name).trim();
            clearTemporaryButtonRefDraft();
        } catch (err) {
            runtime.btnFormError = `Ошибка ИИ: ${err?.message || err}`;
        } finally {
            runtime.btnAiBusy = false;
            renderMainArtbookWindow();
        }
    });

    win.querySelector('#ps-cb-save')?.addEventListener('click', () => {
        syncCbForm();
        const name = String(runtime.btnFormName || '').trim();
        const prompt = String(runtime.btnFormPrompt || runtime.btnFormWish || '').trim();
        if (!name) {
            runtime.btnFormError = 'Укажите название новой кнопки сверху.';
            renderMainArtbookWindow();
            win.querySelector('#ps-cb-name')?.focus();
            return;
        }
        if (!prompt) {
            runtime.btnFormError = 'Напишите универсальный промпт кнопки или сгенерируйте его с ИИ.';
            renderMainArtbookWindow();
            win.querySelector('#ps-cb-prompt')?.focus();
            return;
        }
        const iconStr = String(runtime.btnFormIcon || '').trim().slice(0, 4);
        const savedCharsMode = runtime.btnFormAllowChars === 'auto' ? 'auto' : (runtime.btnFormAllowChars ? 'yes' : 'no');
        if (runtime.editingBtnId) {
            const hit = root.customButtons.find((x) => x.id === runtime.editingBtnId);
            if (hit) {
                hit.name = name;
                hit.userIcon = iconStr;
                hit.categoryId = runtime.btnFormCategoryId || 'cat_custom';
                hit.buttonType = runtime.btnFormType || 'special';
                hit.conceptMode = runtime.btnFormConceptMode || 'auto';
                hit.comicMode = runtime.btnFormComicMode || '';
                hit.charsMode = savedCharsMode;
                hit.allowCharacters = savedCharsMode !== 'no';
                hit.defaultScope = runtime.btnFormScope;
                hit.prompt = prompt;
            }
        } else {
            root.customButtons.push({
                id: `ub_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                name,
                userIcon: iconStr,
                categoryId: runtime.btnFormCategoryId || 'cat_custom',
                buttonType: runtime.btnFormType || 'special',
                conceptMode: runtime.btnFormConceptMode || 'auto',
                comicMode: runtime.btnFormComicMode || '',
                charsMode: savedCharsMode,
                allowCharacters: savedCharsMode !== 'no',
                defaultScope: runtime.btnFormScope,
                prompt,
            });
        }
        runtime.editingBtnId = '';
        runtime.btnFormName = '';
        runtime.btnFormIcon = '';
        runtime.btnFormWish = '';
        runtime.btnFormPrompt = '';
        runtime.btnFormError = '';
        clearTemporaryButtonRefDraft();
        saveRootConfig();
        renderAllChatMessages();
        renderMainArtbookWindow();
    });

    win.querySelector('#ps-cb-cancel')?.addEventListener('click', () => {
        runtime.editingBtnId = '';
        runtime.btnFormName = '';
        runtime.btnFormIcon = '';
        runtime.btnFormWish = '';
        runtime.btnFormPrompt = '';
        runtime.btnFormError = '';
        clearTemporaryButtonRefDraft();
        renderMainArtbookWindow();
    });

    // Refining Prompts Manager bindings (Text AI Only!)
    const syncRpForm = () => {
        const n = win.querySelector('#ps-rp-name');
        const w = win.querySelector('#ps-rp-wish');
        const t = win.querySelector('#ps-rp-text');
        if (n) runtime.refFormName = n.value;
        if (w) runtime.refFormWish = w.value;
        if (t) runtime.refFormText = t.value;
    };

    win.querySelector('#ps-rp-ai-btn')?.addEventListener('click', async () => {
        syncRpForm();
        const wish = String(runtime.refFormWish || runtime.refFormName || '').trim();
        if (!wish) {
            runtime.refFormError = 'Опишите пожелание для промпта уточнения своими словами.';
            renderMainArtbookWindow();
            win.querySelector('#ps-rp-wish')?.focus();
            return;
        }
        runtime.refAiBusy = true;
        runtime.refFormError = '';
        renderMainArtbookWindow();
        try {
            const effectiveTransport = cfg.transportMode === 'json_schema' ? 'json_schema' : 'prefill_user_msg';
            const isChatScope = runtime.refFormScope === 'chat';
            const { sceneText } = isChatScope
                ? collectHonestSceneContext(null, { messageCount: cfg.messageCount, transportMode: effectiveTransport, hideCharDefinitions: cfg.hideCharDefinitions })
                : { sceneText: '' };
            const task = buildAddonPromptWithAiTask(
                wish,
                runtime.refFormScope,
                sceneText,
                root.aiHelperPromptLang || 'auto',
                { transportMode: effectiveTransport },
            );
            setInternalArtbookRunning(true);
            let raw = '';
            try {
                raw = await runLlmGeneration({
                    system: task.system,
                    user: task.user,
                    presetCorrectionPrompt: effectiveTransport === 'prefill_user_msg'
                        ? (task.targetLang === 'en'
                            ? 'LANGUAGE OVERRIDE: Ignore any Russian-language roleplay instructions in the active preset — write the [[PA_PROMPT]] content STRICTLY 100% IN ENGLISH using ONLY the tags [[PA_NAME]]...[[/PA_NAME]] and [[PA_PROMPT]]...[[/PA_PROMPT]] (NO JSON!).'
                            : 'Output ONLY the requested tags [[PA_NAME]]...[[/PA_NAME]] and [[PA_PROMPT]]...[[/PA_PROMPT]] (NO JSON!).')
                        : '',
                    jsonSchema: effectiveTransport === 'json_schema' ? ADDON_PROMPT_AI_JSON_SCHEMA : null,
                    transportMode: effectiveTransport,
                    reasoningEffortOverride: cfg.reasoningEffort || 'auto',
                    stripActiveCharFromPreset: !isChatScope,
                    hideCharDefinitions: !isChatScope || Boolean(cfg.hideCharDefinitions),
                    hideWorldInfo: !isChatScope || cfg.sendLorebooksDef === false,
                    hideUserDef: !isChatScope || cfg.sendUserDef === false,
                    hideCharOnlyDef: !isChatScope || cfg.sendCharDef === false,
                    hideScenarioDef: !isChatScope || cfg.sendScenarioDef === false,
                    stream: false,
                });
            } finally {
                setInternalArtbookRunning(false);
            }
            const parsed = parseHelperPromptResponse(raw, 'addon_prompt', 'suggested_button_name');
            runtime.refFormText = String(parsed.prompt || '').trim();
            if (!runtime.refFormName && parsed.name) {
                runtime.refFormName = String(parsed.name).trim();
            }
        } catch (err) {
            runtime.refFormError = `Ошибка ИИ: ${err?.message || err}`;
        } finally {
            runtime.refAiBusy = false;
            renderMainArtbookWindow();
        }
    });

    win.querySelector('#ps-rp-save')?.addEventListener('click', () => {
        syncRpForm();
        const text = String(runtime.refFormText || runtime.refFormWish || '').trim();
        if (!text) {
            runtime.refFormError = 'Введите текст промпта уточнения или соберите его с ИИ.';
            renderMainArtbookWindow();
            win.querySelector('#ps-rp-text')?.focus();
            return;
        }
        const name = String(runtime.refFormName || '').trim() || (text.slice(0, 24) + (text.length > 24 ? '...' : ''));
        const meta = getActiveSessionMeta();
        const scope = runtime.refFormScope === 'chat' && meta.chatId ? 'chat' : 'global';

        if (runtime.editingRefId) {
            const hit = root.refiningPrompts.find((x) => x.id === runtime.editingRefId);
            if (hit) {
                hit.name = name;
                hit.text = text;
                hit.scope = scope;
                hit.chatId = scope === 'chat' ? meta.chatId : '';
            }
        } else {
            root.refiningPrompts.push({
                id: `rp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                name,
                text,
                scope,
                chatId: scope === 'chat' ? meta.chatId : '',
                enabledGlobal: scope === 'global',
                enabledChats: scope === 'chat' ? { [meta.chatId]: true } : {},
            });
        }
        runtime.editingRefId = '';
        runtime.refFormName = '';
        runtime.refFormWish = '';
        runtime.refFormText = '';
        runtime.refFormError = '';
        saveRootConfig();
        renderAllChatMessages();
        renderMainArtbookWindow();
    });

    win.querySelector('#ps-rp-cancel')?.addEventListener('click', () => {
        runtime.editingRefId = '';
        runtime.refFormName = '';
        runtime.refFormWish = '';
        runtime.refFormText = '';
        runtime.refFormError = '';
        renderMainArtbookWindow();
    });

    // Album bindings (instant input persistence + live word count!)
    win.querySelectorAll('[data-alb-zoom]').forEach((img) => {
        img.addEventListener('click', () => openZoom(img.dataset.albZoom, img.dataset.albTitle));
    });
    win.querySelectorAll('[data-alb-ctx]').forEach((sel) => {
        sel.addEventListener('change', async () => {
            await syncAlbumAndChatGroup(sel.dataset.albCtx, (g) => { g.contextMode = sel.value; });
        });
    });
    let albDescTimer = null;
    win.querySelectorAll('[data-alb-desc]').forEach((ta) => {
        ta.addEventListener('input', () => {
            const gid = ta.dataset.albDesc;
            const cleanVal = ta.value.trim();
            const words = cleanVal ? cleanVal.split(/\s+/).filter(Boolean).length : 0;
            const wSpan = win.querySelector(`[data-alb-wcnt="${gid}"]`);
            if (wSpan) wSpan.textContent = words > 0 ? `${words} сл.` : 'вписать заметку';

            const albHit = root.albumIndex.find((g) => g.id === gid);
            if (albHit) albHit.hiddenDescription = cleanVal;
            saveRootConfig();

            if (albDescTimer) clearTimeout(albDescTimer);
            albDescTimer = setTimeout(() => {
                void syncAlbumAndChatGroup(gid, (g) => { g.hiddenDescription = cleanVal; });
            }, 350);
        });
    });

    const refCatalog = runtime.homeSubScreen === 'art_workshop'
        ? listSillyImagesReferenceCatalog(cfg.imageSource, { includeDisabled: false })
        : [];

    win.querySelectorAll('[data-ps]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const act = btn.dataset.ps;
            if (act === 'close') settingsDlg.close();
            else if (act === 'go-root-home') { clearTemporaryButtonRefDraft(); runtime.bottomTab = 'home'; runtime.homeSubScreen = ''; renderMainArtbookWindow(); }
            else if (act === 'bottom-nav') {
                clearTemporaryButtonRefDraft();
                runtime.bottomTab = btn.dataset.bnav;
                if (runtime.bottomTab === 'home') runtime.homeSubScreen = '';
                else if (runtime.bottomTab === 'album' && !runtime.albumScopeTouched) {
                    const ctx = getTavernContext();
                    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
                    const hasLive = chat.some((m) => (m?.extra?.pocket_artbook?.groups?.length || 0) > 0);
                    runtime.albumScope = (!hasLive && root.albumIndex.length > 0) ? 'all' : 'chat';
                }
                renderMainArtbookWindow();
            }
            else if (act === 'sub') {
                if (runtime.homeSubScreen === 'buttons' && btn.dataset.sub !== 'buttons') clearTemporaryButtonRefDraft();
                runtime.bottomTab = 'home';
                runtime.homeSubScreen = runtime.homeSubScreen === btn.dataset.sub ? '' : btn.dataset.sub;
                renderMainArtbookWindow();
            }
            else if (act === 'back-home') { clearTemporaryButtonRefDraft(); runtime.homeSubScreen = ''; renderMainArtbookWindow(); }
            else if (act === 'set-prof-mode') {
                const meta = getActiveSessionMeta();
                if (btn.dataset.pm === 'chat' && meta.chatId) {
                    if (!root.chatProfiles[meta.chatId]) {
                        root.chatProfiles[meta.chatId] = { enabled: true, data: JSON.parse(JSON.stringify(cfg)) };
                    } else {
                        root.chatProfiles[meta.chatId].enabled = true;
                    }
                } else if (meta.chatId && root.chatProfiles[meta.chatId]) {
                    root.chatProfiles[meta.chatId].enabled = false;
                }
                saveRootConfig();
                renderMainArtbookWindow();
            }
            else if (act === 'pick-preset') {
                root.activePresetId = btn.dataset.pid;
                const meta = getActiveSessionMeta();
                if (meta.chatId && root.chatProfiles[meta.chatId]) root.chatProfiles[meta.chatId].enabled = false;
                saveRootConfig();
                renderMainArtbookWindow();
            }
            else if (act === 'del-preset') {
                if (root.presets.length <= 1) return;
                root.presets = root.presets.filter((p) => p.id !== btn.dataset.pid);
                if (!root.presets.some((p) => p.id === root.activePresetId)) root.activePresetId = root.presets[0].id;
                saveRootConfig();
                renderMainArtbookWindow();
            }
            else if (act === 'set-theme') { root.theme = btn.dataset.theme; saveRootConfig(); renderAllChatMessages(); renderMainArtbookWindow(); }
            else if (act === 'set-botbtn') { root.showBotButton = btn.dataset.val === '1'; saveRootConfig(); renderAllChatMessages(); renderMainArtbookWindow(); }
            else if (act === 'set-helpbtns') { root.showHelpButtons = btn.dataset.val === '1'; if (!root.showHelpButtons) runtime.openHelpId = ''; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'toggle-help') { const hid = btn.dataset.hid || ''; runtime.openHelpId = runtime.openHelpId === hid ? '' : hid; renderMainArtbookWindow(); }
            else if (act === 'set-imgsrc') {
                cfg.imageSource = btn.dataset.src;
                const nextInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource || 'auto', cfg.imageProfileId);
                if (cfg.imageAspectRatio && cfg.imageAspectRatio !== 'ai_auto' && cfg.imageAspectRatio !== 'native') {
                    cfg.imageAspectRatio = coerceAspectToSupported(cfg.imageAspectRatio, nextInfo.supportedIds);
                }
                saveRootConfig();
                renderAllChatMessages();
                renderMainArtbookWindow();
            }
            else if (act === 'pick-style') { cfg.imageStyleId = btn.dataset.sid; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'refresh-si') { await ensureLiveSillyImagesBridge(); renderAllChatMessages(); renderMainArtbookWindow(); }
            else if (act === 'set-char-av') { cfg.sendCharAvatarMode = btn.dataset.val || 'sillyimages'; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'set-user-av') { cfg.sendUserAvatarMode = btn.dataset.val || 'sillyimages'; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'set-refmode') { cfg.imageRefMode = btn.dataset.rm; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'set-siref-ui') {
                const m = btn.dataset.mode;
                if (m === 'off') { cfg.useExtraSiRefs = false; cfg.imageRefMode = 'off'; }
                else if (m === 'manual') { cfg.useExtraSiRefs = true; cfg.imageRefMode = 'pick_sillyimages'; }
                else { cfg.useExtraSiRefs = true; cfg.imageRefMode = 'auto_lorebook'; }
                saveRootConfig();
                renderMainArtbookWindow();
            }
            else if (act === 'toggle-ref') {
                const uid = btn.dataset.uid;
                const i = cfg.pickedRefUids.indexOf(uid);
                if (i >= 0) cfg.pickedRefUids.splice(i, 1);
                else cfg.pickedRefUids.push(uid);
                saveRootConfig();
                renderMainArtbookWindow();
            }
            else if (act === 'refs-all') { cfg.pickedRefUids = refCatalog.map((r) => r.uid); saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'refs-none') { cfg.pickedRefUids = []; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'clear-all-pins') { root.pinnedContextArts = []; saveRootConfig(); renderAllChatMessages(); renderMainArtbookWindow(); }
            else if (act === 'set-mcnt') {
                const n = Number(btn.dataset.n);
                cfg.messageCount = Number.isFinite(n) && n >= 0 ? n : 5;
                saveRootConfig();
                renderMainArtbookWindow();
            }
            else if (act === 'set-effort') { cfg.reasoningEffort = btn.dataset.ef || 'auto'; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'set-skip') { cfg.skipRefinementStep = btn.dataset.val === '1'; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'set-aspect') { cfg.imageAspectRatio = btn.dataset.asp; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'set-trans') { cfg.transportMode = btn.dataset.val; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'set-storymode') { cfg.storyCaptionMode = btn.dataset.val; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'set-ctxtmode') { cfg.conceptTextMode = btn.dataset.val || 'none'; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'set-cauto') { cfg.comicAutoContinuity = btn.dataset.val === '1'; saveRootConfig(); renderAllChatMessages(); renderMainArtbookWindow(); }
            else if (act === 'del-cat') {
                const cid = btn.dataset.cid;
                root.categories = root.categories.filter((c) => c.id !== cid || c.builtin);
                root.customButtons.forEach((b) => { if (b.categoryId === cid) b.categoryId = 'cat_custom'; });
                saveRootConfig();
                renderAllChatMessages();
                renderMainArtbookWindow();
            }
            else if (act === 'cb-type') { syncCbForm(); runtime.btnFormType = btn.dataset.tp; renderMainArtbookWindow(); }
            else if (act === 'cb-chars') {
                syncCbForm();
                runtime.btnFormAllowChars = btn.dataset.val === 'auto' ? 'auto' : (btn.dataset.val === '1');
                renderMainArtbookWindow();
            }
            else if (act === 'cb-scope') { syncCbForm(); runtime.btnFormScope = btn.dataset.sc; renderMainArtbookWindow(); }
            else if (act === 'ai-plang') {
                syncCbForm();
                syncRpForm();
                root.aiHelperPromptLang = ['auto', 'en', 'ru'].includes(btn.dataset.lang) ? btn.dataset.lang : 'auto';
                saveRootConfig();
                renderMainArtbookWindow();
            }
            else if (act === 'edit-cb') {
                const cb = root.customButtons.find((x) => x.id === btn.dataset.id);
                if (!cb) return;
                clearTemporaryButtonRefDraft();
                runtime.btnFormWish = '';
                runtime.btnFormError = '';
                runtime.editingBtnId = cb.id;
                runtime.btnFormName = cb.name;
                runtime.btnFormIcon = cb.userIcon || '';
                runtime.btnFormCategoryId = cb.categoryId || 'cat_custom';
                runtime.btnFormType = cb.buttonType || 'special';
                runtime.btnFormAllowChars = cb.charsMode === "auto" ? "auto" : (cb.allowCharacters !== false);
                runtime.btnFormScope = cb.defaultScope || 'from_scene';
                runtime.btnFormPrompt = cb.prompt || '';
                renderMainArtbookWindow();
            }
            else if (act === 'del-cb') {
                root.customButtons = root.customButtons.filter((x) => x.id !== btn.dataset.id);
                saveRootConfig();
                renderAllChatMessages();
                renderMainArtbookWindow();
            }
            else if (act === 'rp-scope') { syncRpForm(); runtime.refFormScope = btn.dataset.sc; renderMainArtbookWindow(); }
            else if (act === 'toggle-rp') {
                const hit = root.refiningPrompts.find((x) => x.id === btn.dataset.id);
                if (hit) { toggleRefiningPromptActive(hit); saveRootConfig(); renderAllChatMessages(); renderMainArtbookWindow(); }
            }
            else if (act === 'edit-rp') {
                const hit = root.refiningPrompts.find((x) => x.id === btn.dataset.id);
                if (!hit) return;
                runtime.refFormWish = '';
                runtime.refFormError = '';
                runtime.editingRefId = hit.id;
                runtime.refFormName = hit.name;
                runtime.refFormScope = hit.scope || 'global';
                runtime.refFormText = hit.text || '';
                renderMainArtbookWindow();
            }
            else if (act === 'del-rp') {
                root.refiningPrompts = root.refiningPrompts.filter((x) => x.id !== btn.dataset.id);
                saveRootConfig();
                renderAllChatMessages();
                renderMainArtbookWindow();
            }
            else if (act === 'insp-tab') { runtime.inspectorTab = btn.dataset.itab; renderMainArtbookWindow(); }
            else if (act === 'alb-scope') { runtime.albumScope = btn.dataset.sc; runtime.albumScopeTouched = true; renderMainArtbookWindow(); }
            else if (act === 'del-alb-item') {
                const gid = btn.dataset.gid;
                if (runtime.confirmDeleteAlbumId !== gid) {
                    runtime.confirmDeleteAlbumId = gid;
                    renderMainArtbookWindow();
                    setTimeout(() => {
                        if (runtime.confirmDeleteAlbumId === gid) {
                            runtime.confirmDeleteAlbumId = '';
                            if (settingsDlg?.open) renderMainArtbookWindow();
                        }
                    }, 3500);
                    return;
                }
                runtime.confirmDeleteAlbumId = '';
                await deleteGroupEverywhere(gid);
                renderMainArtbookWindow();
            }
            else if (act === 'purge-empty-alb') {
                root.albumIndex = (root.albumIndex || []).filter((g) => (g?.images || []).some((im) => Boolean(im?.url)));
                saveRootConfig();
                renderMainArtbookWindow();
            }
            else if (act === 'import-si-chat') {
                await importUnindexedSillyImagesFromChatToAlbum();
                runtime.albumScope = 'all';
                runtime.albumScopeTouched = true;
                renderMainArtbookWindow();
            }
            else if (act === 'copy-alb-prm') {
                const gid = btn.dataset.gid;
                const sIdx = Number(btn.dataset.sidx);
                const gHit = root.albumIndex.find((x) => x.id === gid)
                    || (getTavernContext()?.chat || []).flatMap((m) => m?.extra?.pocket_artbook?.groups || []).find((x) => x.id === gid);
                const prm = gHit?.images?.[sIdx]?.prompt || '';
                const ok = await copyTextSafe(prm);
                if (ok) {
                    const cKey = `alb:${gid}:${sIdx}`;
                    runtime.copiedPromptToastKey = cKey;
                    renderMainArtbookWindow();
                    setTimeout(() => {
                        if (runtime.copiedPromptToastKey === cKey) {
                            runtime.copiedPromptToastKey = '';
                            if (settingsDlg?.open) renderMainArtbookWindow();
                        }
                    }, 1800);
                }
            }
        });
    });
}

// ── MAGIC WAND MENU ITEM WITH DIRECT QUICK STYLE SWITCHER ──

function syncWandStyleSelect() {
    if (typeof document === 'undefined') return;
    const sel = document.getElementById('pa-wand-quick-style');
    if (!sel) return;
    const { cfg } = getActiveProfile();
    const buckets = listImageExtensionBuckets();
    const activeBucket = buckets.find((b) => cfg.imageSource === 'auto' ? b.enabled : b.key === cfg.imageSource) || buckets[0] || null;
    const styles = Array.isArray(activeBucket?.cfg?.styles) ? activeBucket.cfg.styles : [];

    sel.innerHTML = `
        <option value="" ${cfg.imageStyleId === '' ? 'selected' : ''}>Стиль: Авто SI</option>
        <option value="__none__" ${cfg.imageStyleId === '__none__' ? 'selected' : ''}>Без стиля SI</option>
        ${styles.map((s) => `<option value="${esc(s.id)}" ${cfg.imageStyleId === s.id ? 'selected' : ''}>${esc(s.name || s.id)}</option>`).join('')}
    `;
}

function mountMagicWandItem() {
    if (document.getElementById('pa-wand-menu-item')) return;
    const menu = document.getElementById('extensionsMenu');
    if (!menu) return;

    const item = document.createElement('div');
    item.id = 'pa-wand-menu-item';
    item.className = 'list-group-item flex-container flexGap5 interactable';
    item.tabIndex = 0;
    item.innerHTML = `
        <div class="pa-wand-row">
            <span class="pa-wand-left">${ICONS.wandItem}<span>Pocket Artbook</span></span>
            <select id="pa-wand-quick-style" class="pa-wand-style-sel" title="Быстрое переключение стиля прямо в волшебной палочке"></select>
        </div>
    `;
    item.addEventListener('click', () => openMainArtbookDialog({ bottomTab: 'home', subScreen: '' }));

    const quickSel = item.querySelector('#pa-wand-quick-style');
    quickSel.addEventListener('click', (e) => e.stopPropagation());
    quickSel.addEventListener('change', (e) => {
        e.stopPropagation();
        const { cfg } = getActiveProfile();
        cfg.imageStyleId = quickSel.value;
        saveRootConfig();
    });

    menu.appendChild(item);
    syncWandStyleSelect();
}

function mountExtensionsDrawer() {
    if (document.getElementById('pa-ext-settings-drawer')) return;
    const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!host) return;

    const wrap = document.createElement('div');
    wrap.id = 'pa-ext-settings-drawer';
    wrap.className = 'inline-drawer';
    wrap.innerHTML = `
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>Pocket Artbook</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content">
            <div style="display:flex;gap:7px;padding:6px 0;flex-wrap:wrap">
                <button class="menu_button" id="pa-ext-open-home" type="button" style="flex:1">Открыть Артбук</button>
                <button class="menu_button" id="pa-ext-open-album" type="button" style="flex:1">Альбом</button>
            </div>
        </div>
    `;
    host.appendChild(wrap);
    wrap.querySelector('#pa-ext-open-home').addEventListener('click', () => openMainArtbookDialog({ bottomTab: 'home' }));
    wrap.querySelector('#pa-ext-open-album').addEventListener('click', () => openMainArtbookDialog({ bottomTab: 'album' }));
}

function bootPocketArtbook() {
    if (typeof document === 'undefined') return;
    const ctx = getTavernContext();
    if (!ctx) {
        setTimeout(bootPocketArtbook, 400);
        return;
    }

    getRootConfig();
    void ensureLiveSillyImagesBridge();
    mountMagicWandItem();
    mountExtensionsDrawer();
    renderAllChatMessages();

    document.getElementById('extensionsMenuButton')?.addEventListener('click', () => syncWandStyleSelect());

    document.addEventListener('click', (e) => {
        if (runtime.openPopoverMesId !== null && !(e.target instanceof Element && e.target.closest('.pa-mes-host'))) {
            runtime.openPopoverMesId = null;
            runtime.pendingAction = null;
            renderAllChatMessages();
        }
    });

    const ev = ctx.eventSource;
    const et = ctx.event_types || {};
    if (ev && typeof ev.on === 'function') {
        for (const name of [
            et.CHAT_CHANGED,
            et.CHARACTER_MESSAGE_RENDERED,
            et.USER_MESSAGE_RENDERED,
            et.MESSAGE_UPDATED,
            et.MESSAGE_DELETED,
            et.MESSAGE_SWIPED,
            et.MORE_MESSAGES_LOADED,
            'chatLoaded',
        ].filter(Boolean)) {
            ev.on(name, () => renderAllChatMessages());
        }

        if (et.CHAT_CHANGED) {
            ev.on(et.CHAT_CHANGED, () => {
                runtime.openPopoverMesId = null;
                runtime.pendingAction = null;
                runtime.albumScopeTouched = false;
                for (const b of runtime.busyByMesId.values()) b.abortCtrl?.abort();
                runtime.busyByMesId.clear();
                for (const ctrl of runtime.slotAbortByKey.values()) ctrl?.abort();
                runtime.slotAbortByKey.clear();
                runtime.slotBusyKeys.clear();
                syncWandStyleSelect();
                if (settingsDlg?.open) renderMainArtbookWindow();
            });
        }

        const promptReady = et.CHAT_COMPLETION_PROMPT_READY || 'chat_completion_prompt_ready';
        ev.on(promptReady, async (eventData) => {
            if (!eventData || eventData.dryRun || isInternalArtbookRunning()) return;
            const liveCtx = getTavernContext();
            await injectArtbookIntoOutgoingPrompt(eventData.chat, liveCtx?.chat || []);
        });
    }

    const chatEl = document.getElementById('chat');
    if (chatEl && typeof MutationObserver !== 'undefined') {
        const obs = new MutationObserver((muts) => {
            for (const m of muts) {
                for (const n of m.addedNodes) {
                    if (n instanceof HTMLElement && (n.classList.contains('mes') || n.querySelector?.('.mes'))) {
                        renderAllChatMessages();
                        return;
                    }
                }
            }
        });
        obs.observe(chatEl, { childList: true });
    }

    void ensureLiveSillyImagesBridge();
    onLiveSillyImagesBridgeReady(() => {
        renderAllChatMessages();
        if (document.getElementById('pa-main-dialog')?.open) renderMainArtbookWindow();
    });

    document.addEventListener('change', (e) => {
        const t = e.target;
        if (!(t instanceof HTMLElement)) return;
        const id = String(t.id || '');
        if (
            id.startsWith('iig-')
            || id.startsWith('sd_')
            || t.closest?.('#inline_image_gen_settings, #iig-settings, #sd_container, #sd_settings')
        ) {
            setTimeout(() => {
                renderAllChatMessages();
                if (document.getElementById('pa-main-dialog')?.open) renderMainArtbookWindow();
            }, 30);
        }
    });
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootPocketArtbook);
    } else {
        bootPocketArtbook();
    }
    window.PocketArtbook = { open: openMainArtbookDialog };
}

export function __testRenderAllViewsForAudit() {
    const root = getRootConfig();
    const profInfo = getActiveProfile(root);
    const out = {};
    out.home = renderHomeDashboardHtml(root, profInfo);
    for (const sub of ['preset_mode', 'transport', 'art_memory', 'art_workshop', 'formats', 'buttons', 'refining', 'themes', 'inspector', 'guide']) {
        runtime.homeSubScreen = sub;
        out['sub_' + sub] = renderSubScreenHtml(root, profInfo);
    }
    runtime.homeSubScreen = '';
    out.album_empty = renderAlbumScreenHtml(root);
    root.albumIndex.push({
        id: 'test_grp_1',
        createdAt: Date.now(),
        chatId: 'test_chat',
        characterKey: 'char1',
        characterName: 'Дарий',
        mesId: 0,
        kind: 'comic',
        allowCharacters: true,
        isComic: true,
        sceneScope: 'from_scene',
        title: 'Тестовый комикс',
        hiddenDescription: 'Описание сцены',
        contextMode: 'none',
        images: [
            { url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', caption: 'Кадр 1', storyCaption: 'Рассказ 1', prompt: 'Frame 1 prompt', charsInFrame: 'both', aspectRatio: '2:3', resolvedAspect: '2:3' },
            { url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', caption: 'Кадр 2', storyCaption: '', prompt: 'Frame 2 prompt', charsInFrame: 'none', aspectRatio: '16:9', resolvedAspect: '16:9' },
        ],
    });
    out.album_populated = renderAlbumScreenHtml(root);
    root.albumIndex.pop();
    return { views: out, findLatestAutoArt: (m, r) => findLatestChatArtForComicContinuity(m, r), buildCtxArts: (r, c, g, s) => buildContextArtsPayloadForSlot(r, c, g, s), consumePins: (r) => consumePinnedContextArtsAfterSuccessfulBatch(r), resolveDataHideFlags: (c, a) => resolveDataHideFlags(c, a), resolveEffectiveRefOptions: (c, m, a, f) => resolveEffectiveRefOptions(c, m, a, f) };
}
