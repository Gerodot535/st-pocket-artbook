// Pocket Artbook v1.5.0-beta — Clean Home+Album UI, Database/Lorebook Toggle Checkboxes, Supreme-Priority Refining Prompts, SillyImages Migration & Full Album Controls
// Strict rules: zero emojis in code/UI, explicit width/height on every SVG, 6-10px corners.

import {
    getTavernContext,
    lastRequestDiagnostics,
    coerceAspectToSupported,
    getRandomAspectPoolForSupported,
} from './modules/pab_core_utils.js?v=1.9.4-beta-my921su5';
import {
    ensureLiveSillyImagesBridge,
    onLiveSillyImagesBridgeReady,
    listImageExtensionBuckets,
    isNativeStSdActive,
    getSupportedAspectRatiosForImageConfig,
    listSillyImagesReferenceCatalog,
    listSillyImagesReferenceFolders,
    getActiveImageModelReferenceInfo,
    resolveAutoImageSourceSummary,
    generateCharacterPortrait,
    getAvailableModelsForImageProfile,
    fetchImageModelsForProfile,
    setSillyImagesProfileModel,
    syncActiveSillyImagesToSavedProfile,
    resolveActiveArtStyleText,
} from './modules/pab_art_engine.js?v=1.9.4-beta-my921su5';
import {
    runLlmGeneration,
} from './modules/pab_llm_runner.js?v=1.9.4-beta-my921su5';
import {
    buildArtbookBatchJsonSchema,
    UNIVERSAL_BUTTON_JSON_SCHEMA,
    ADDON_PROMPT_AI_JSON_SCHEMA,
    SLOT_REFINE_JSON_SCHEMA,
    COMIC_PRESET_OPTIONS,
    COMIC_DELIVERY_OPTIONS,
    CONCEPT_TEXT_MODE_OPTIONS,
    customButtonHasTextLayout,
    resolveBuiltinAllowCharacters,
    buildInstantArtbookTask,
    buildRefineSingleSlotPromptTask,
    buildUniversalCustomButtonPromptTask,
    buildAddonPromptWithAiTask,
} from './modules/pa_prompts.js?v=1.9.4-beta-my921su5';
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
    sanitizeGroupRecordForSettingsDiet,
    findLatestChatArtForComicContinuity,
    buildContextArtsPayloadForSlot,
    consumePinnedContextArtsAfterSuccessfulBatch,
    markConsumedContextArtRefs,
    resolveEffectiveRefOptions,
    resolveDataHideFlags,
    copyTextSafe,
    saveRefinementDraft,
    readSavedRefinementDraft,
    syncAlbumAndChatGroup as syncAlbumAndChatGroupCore,
    deleteGroupEverywhere as deleteGroupEverywhereCore,
    importUnindexedSillyImagesFromChatToAlbum as importSiArtsCore,
    DEFAULT_ALBUM_VAULT_PATH,
    compactArtRefKey,
    resolvePinnedArtUrl,
    attachHostSafeAlbumProperty,
    sanitizeSettingsObjectForHost,
    scheduleSaveAlbumVault,
    hydrateAlbumVaultFromServer,
    rescueInlineChatArtsInBackground,
} from './modules/pa_runtime_helpers.js?v=1.9.4-beta-my921su5';

const EXT_KEY = 'pocket_artbook';

const ICONS = {
    art: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>`,
    wandItem: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="M13.5 8h4.5M13.5 12h4.5M13.5 16h2.5"/></svg>`,
    home: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/></svg>`,
    album: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="7" height="12" rx="1.5"/><rect x="13" y="4" width="7" height="12" rx="1.5"/><path d="M7 20h10"/></svg>`,
    scene: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><circle cx="8" cy="10" r="2"/><path d="M22 16l-5.5-5.5L7 20"/></svg>`,
    portrait: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2.5" width="16" height="19" rx="2.2"/><circle cx="12" cy="9.5" r="3"/><path d="M7.5 18.5a4.8 4.8 0 0 1 9 0"/></svg>`,
    char: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20a6.5 6.5 0 0 1 13 0"/></svg>`,
    item: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 19 9 12 22 5 9 12 2"/><line x1="5" y1="9" x2="19" y2="9"/></svg>`,
    loc: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-5h6v5"/></svg>`,
    map: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>`,
    comic: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="11.5" x2="21" y2="11.5"/><line x1="12" y1="3" x2="12" y2="11.5"/></svg>`,
    news: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8M15 18h-5M10 6h8v4h-8V6Z"/></svg>`,
    spark: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/></svg>`,
    sliders: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>`,
    palette: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.68 0-.43-.18-.83-.44-1.12-.29-.29-.44-.65-.44-1.12a1.65 1.65 0 0 1 1.67-1.67H16.5c3.05 0 5.5-2.45 5.5-5.5C22 5.95 17.5 2 12 2z"/></svg>`,
    paletteSm: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.68 0-.43-.18-.83-.44-1.12-.29-.29-.44-.65-.44-1.12a1.65 1.65 0 0 1 1.67-1.67H16.5c3.05 0 5.5-2.45 5.5-5.5C22 5.95 17.5 2 12 2z"/></svg>`,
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
    eye: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
    chevDown: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>`,
    chevUp: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 15l-6-6-6 6"/></svg>`,
    clip: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>`,
    minus: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    check: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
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

export const PA_THEME_LOADING_QUIPS = Object.freeze({
    dore: [
        'Мастер гравюры выводит тонкую штриховку углём и золотом...',
        'Выстраиваем глубокую светотень в духе старинных книжных листов...',
        'Подсвечиваем силуэты античной позолотой в тишине мастерской...',
        'Гравируем каждую складку плаща и блик в глубине кадра...',
    ],
    tavern: [
        'Трактирщик протирает бокалы, пока художник ловит ракурс у камина...',
        'Переносим живую сцену из-за дальнего столика на свежий холст...',
        'Подбрасываем дров в очаг, чтобы свет на лицах лёг теплее...',
        'Зарисовываем момент хроники, пока не остыл вечерний эль...',
    ],
    velvet: [
        'Зажигаем свечи в закрытой бархатной ложе перед открытием сцены...',
        'Драпируем полумрак салона в глубокий шёлк и мягкие блики...',
        'Ловим самый притягательный взгляд сквозь приглушённый свет...',
        'В камерном сумраке остаются только самые выразительные детали...',
    ],
    krakoa: [
        'Церебро считывает телепатический слепок сцены во всех деталях...',
        'Живая флора Кракоа сплетает био-холст вашего следующего кадра...',
        'Синхронизируем архивы Тихого Совета с текущим моментом истории...',
        'Открываем цветущий портал прямо в эпицентр вашей сцены...',
    ],
    abyss: [
        'Глубинный сонар выхватывает редкий силуэт во тьме океана...',
        'Подсвечиваем кадр мягким биолюминесцентным сиянием бездны...',
        'Давление растёт — проявляем чёткие контуры сквозь толщу воды...',
        'Поднимаем со дна впадины завораживающую иллюстрацию...',
    ],
    demonic: [
        'Выводим иллюстрацию раскалёнными чернилами на страницах гримуара...',
        'Подбрасываем углей Бездны, чтобы в глазах героев вспыхнула искра...',
        'Инквизиция точно запретила бы этот ракурс, но нам того и надо...',
        'Скрепляем контуры сцены печатью тёмного контракта...',
    ],
    apothecary: [
        'Растираем изумрудные пигменты и редкие травы в ступке художника...',
        'Отмеряем три капли атмосферы и точный оттенок для вашей сцены...',
        'Сверяем ботанический атлас и пропорции в тишине аптекарской лавки...',
        'Дистиллируем чистую эстетику кадра без единой лишней капли...',
    ],
    cyber: [
        'Калибруем оптику нейролинка и наводим резкость на объект...',
        'Чистим буфер рендера от визуального шума и плоских ракурсов...',
        'Сводим неоновые отражения и холодную сталь в единый кадр...',
        'Симуляция сцены загружена на 99.8% — проявляем текстуры...',
    ],
    amethyst: [
        'Преломляем сумеречный свет сквозь грани тёмного аметиста...',
        'Окутываем сцену бархатной фиолетовой дымкой перед рассветом...',
        'Собираем сонные созвездия и полутона в тихую композицию...',
        'Настраиваем кристальную глубину теней на вечернем холсте...',
    ],
    espresso: [
        'Варим двойной эспрессо и проявляем плёнку в тёмной комнате...',
        'Ловим косые тени от жалюзи и мягкое зерно ночного нуара...',
        'В воздухе пахнет обжаренным кофе, дождём и свежей краской...',
        'Выдерживаем контраст кадра до идеальной кофейной горчинки...',
    ],
    amber: [
        'Включаем тёплую настольную лампу в старом янтарном кабинете...',
        'Листаем кожаный фолиант в поисках безупречной книжной композиции...',
        'Янтарная смола запечатывает живое мгновение вашей истории...',
        'Согреваем палитру медовыми бликами и тишиной библиотеки...',
    ],
    manga: [
        'Раскадровываем эффектный разворот главы пером G-pen...',
        'Накладываем свежие скринтоны, динамику и напряжённые паузы...',
        'Главный редактор требует максимум выразительности в этом фрейме...',
        'Доводим линии тушью перед самой отправкой тома в печать...',
    ],
    calm: [
        'Натягиваем плотную хлопковую бумагу в светлой утренней студии...',
        'Смешиваем мягкие шалфейные полутона и чистый дневной воздух...',
        'Спокойными мазками выстраиваем гармонию и воздух вокруг героев...',
        'Даём акварельному слою дышать, чтобы кадр вышел живым и лёгким...',
    ],
    scroll: [
        'Королевский миниатюрист выводит заглавную иллюстрацию летописи...',
        'Кладём тончайшее сусальное золото на плотный дворцовый пергамент...',
        'Топим алый сургуч, чтобы увековечить эту сцену в хрониках...',
        'Сверяем гербы, одеяния и осанку героев по старинному канону...',
    ],
    olympus: [
        'Высекаем безупречный силуэт сцены из белого паросского мрамора...',
        'Выверяем композицию по золотому сечению под сводами Олимпа...',
        'Музы благословляют холст на благородный свет и величие линий...',
        'Полируем мраморные грани и золотые акценты финального кадра...',
    ],
});

export function getThemeLoadingQuip(themeId, elapsedSec = 0) {
    const pool = PA_THEME_LOADING_QUIPS[themeId] || PA_THEME_LOADING_QUIPS.dore;
    const idx = Math.max(0, Math.floor((Number(elapsedSec) || 0) / 4)) % pool.length;
    return pool[idx];
}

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
    { id: 'cat_portraits', name: 'Портреты', builtin: true },
    { id: 'cat_concepts', name: 'Концепт-арты', builtin: true },
    { id: 'cat_custom', name: 'Особое', builtin: true },
];

const BUILTIN_ACTIONS = [
    { kind: 'scene', label: 'Сцена', iconKey: 'scene', categoryId: 'cat_story', allowCharacters: true },
    { kind: 'comic', label: 'Комикс', iconKey: 'comic', categoryId: 'cat_story', allowCharacters: true },
    { kind: 'idea', label: 'Своя идея', iconKey: 'spark', categoryId: 'cat_story', allowCharacters: true },
    { kind: 'portrait', label: 'Портрет', iconKey: 'portrait', categoryId: 'cat_portraits', allowCharacters: true },
    { kind: 'portrait_closeup', label: 'Крупный план', iconKey: 'portrait', categoryId: 'cat_portraits', allowCharacters: true },
    { kind: 'portrait_full', label: 'Полный рост', iconKey: 'char', categoryId: 'cat_portraits', allowCharacters: true },
    { kind: 'portrait_custom', label: 'Свой портрет', iconKey: 'spark', categoryId: 'cat_portraits', allowCharacters: true },
    { kind: 'character', label: 'Концепт-арт персонажа', iconKey: 'char', categoryId: 'cat_concepts', allowCharacters: true },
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
        imageSource: 'auto', // 'auto' | 'inline_image_gen' | 'st_sd'
        imageProfileId: '',
        imageStyleId: '',
        styleOrder: 'style_first', // 'style_first' (default: Style -> AI Prompt) | 'prompt_first' (AI Prompt -> Style at end)
        customStyleText: '',
        stSdCustomStyle: '',
        imageNegativeId: '',
        imageCustomNegative: '',
        aiNegativePrompt: false,
        imageAspectRatio: 'ai_auto', // 'ai_auto' (AI chooses from Gemini 3.0 / model formats) | 'native' | '2:3' ...
        sendCharAvatar: true,
        sendUserAvatar: true,
        useExtraSiRefs: true,
        imageRefMode: 'auto_lorebook', // 'auto_lorebook' | 'auto_plus_picked' | 'pick_sillyimages' | 'off'
        refInstructionMode: 'sillyimages', // 'sillyimages' | 'style_only' | 'face_scene_clothes'
        pickedRefUids: [],
        onArtLanguage: 'auto', // 'auto' | 'ru' | 'en' | 'custom' | 'none'
        customOnArtLanguage: '',
        conceptDensity: 'max_almanac', // 'max_almanac' | 'balanced' | 'focused'
        conceptTextMode: 'none', // 'none' (default: 100% textless concept art!) | 'nameplate' | 'labels'
        conceptNumbering: 'auto', // 'auto' | 'no_numbers' | 'numbered'
        conceptBlockCount: 0, // 0 = auto, 1..80 = target number of blocks on sheet
        conceptCustomNote: '',
        comicPreset: 'auto',
        comicDelivery: 'single_page', // 'single_page' | 'art_plus_story'
        comicAutoContinuity: false,
        comicCustomNote: '',
        storyCaptionMode: 'off', // 'off' | 'auto' | 'on'
        defaultContextMode: 'auto', // 'auto' | 'none' | 'text_only' | 'art_only' | 'both'
        transportMode: 'prefill_user_msg',
        enableStreaming: true,
        sendUserDef: true,
        sendCharDef: true,
        sendScenarioDef: true,
        sendLorebooksDef: true,
        hideCharDefinitions: false, // Unchecked by default -> {{description}} & {{persona}} sent naturally via <DATABASE>!
        hideWorldInfo: false, // Unchecked by default -> Lorebooks & Memory sent naturally via <DATABASE>!
        reasoningEffort: 'auto',
        messageCount: 5, // 'all' = all chat messages, 0 = zero chat messages (no chat history), 1..500 = exact custom number
    };
}

function defaultRootConfig() {
    return {
        theme: 'dore',
        arrowOpacity: 45,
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
        aiHelperPromptLang: 'en',
        pinnedContextArts: [],
        consumedAutoRefUrls: [],
        albumVaultPath: DEFAULT_ALBUM_VAULT_PATH,
        albumIndex: [],
        recentLayouts: [],
    };
}

const runtime = {
    openPopoverMesId: null,
    popoverCatFilter: 'all',
    pendingAction: null,
    addonOpenMesId: null,
    modeSettingsOpenMesId: null,
    popOpenHelpId: '',
    busyByMesId: new Map(),
    slotBusyKeys: new Set(),
    slotAbortByKey: new Map(),
    slotStatusByKey: new Map(),
    statusMinimized: false,
    openSlotMenuKey: '',
    editingSlotPromptKey: '',
    openHiddenDescGroupId: '',
    aiRefineSlotKey: '',
    aiRefineDraft: '',
    restyleSlotKey: '',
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
    refFolderSpoilerOpen: false,
    activeRefFolder: '__all__',
    siModelsFetching: false,
    siModelManualOpenWin: false,
    siModelManualDraftWin: '',
    siModelManualOpenPopMesId: null,
    siModelManualDraftPop: '',

    // Custom button editor form
    openHelpId: '',
    editingBtnId: '',
    btnFormName: '',
    btnFormCategoryId: 'cat_custom',
    btnFormNewCatName: '',
    btnFormType: 'special',
    btnFormConceptMode: 'auto',
    btnFormConceptTextMode: 'auto',
    btnFormPromptLang: 'en',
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

function normalizeMessageCountSetting(val) {
    if (val === 'all' || val === -1 || val === '-1') return 'all';
    if (val === 0 || val === '0') return 0;
    const n = Number(val);
    if (Number.isFinite(n) && n > 0) return Math.max(1, Math.min(500, Math.round(n)));
    return 5;
}

function resolveDefaultPlotMessageCount(cfg) {
    const norm = normalizeMessageCountSetting(cfg?.messageCount ?? 5);
    return norm === 0 ? 5 : norm;
}

function formatMessageCountLabel(cnt) {
    const norm = normalizeMessageCountSetting(cnt);
    if (norm === 'all') return 'Все сообщ.';
    if (norm === 0) return '0 сообщ. (без чата)';
    return `${norm} сообщ.`;
}

function getComicPresetLabelRu(presetId) {
    return COMIC_PRESET_OPTIONS.find((x) => x.id === (presetId || 'auto'))?.label || 'Авто';
}

function getRootConfig() {
    const ctx = getTavernContext();
    if (!ctx) return defaultRootConfig();
    if (!ctx.extensionSettings) ctx.extensionSettings = {};
    const base = defaultRootConfig();
    let cur = ctx.extensionSettings[EXT_KEY];
    if (!cur || typeof cur !== 'object') {
        attachHostSafeAlbumProperty(base);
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
        const pIdx = cur.categories.findIndex((c) => c.id === 'cat_portraits');
        const sIdx = cur.categories.findIndex((c) => c.id === 'cat_story');
        const cIdx = cur.categories.findIndex((c) => c.id === 'cat_custom');
        if (pIdx > -1 && sIdx > -1 && (cIdx === -1 || pIdx > cIdx)) {
            const [pCat] = cur.categories.splice(pIdx, 1);
            const targetIdx = cur.categories.findIndex((c) => c.id === 'cat_story');
            cur.categories.splice(targetIdx + 1, 0, pCat);
        }
    }

    if (!Array.isArray(cur.customButtons)) cur.customButtons = [DEFAULT_NEWS_BUTTON];
    if (!['en', 'ru'].includes(cur.aiHelperPromptLang)) cur.aiHelperPromptLang = 'en';
    cur.customButtons.forEach((cb) => {
        if (!cb.categoryId) cb.categoryId = 'cat_custom';
        if (!cb.buttonType) cb.buttonType = cb.category || 'special';
        if (cb.allowCharacters === undefined) cb.allowCharacters = true;
        if (!cb.conceptTextMode) cb.conceptTextMode = 'auto';
    });

    if (!cur.migratedMsgCountZeroV18) {
        cur.migratedMsgCountZeroV18 = true;
        for (const pr of cur.presets) {
            if (pr?.data && pr.data.messageCount === 0) pr.data.messageCount = 'all';
        }
        for (const cp of Object.values(cur.chatProfiles)) {
            if (cp?.data && cp.data.messageCount === 0) cp.data.messageCount = 'all';
        }
    }

    if (!cur.migratedComicManualRefsV191) {
        cur.migratedComicManualRefsV191 = true;
        for (const pr of cur.presets) {
            if (pr?.data) pr.data.comicAutoContinuity = false;
        }
        for (const cp of Object.values(cur.chatProfiles)) {
            if (cp?.data) cp.data.comicAutoContinuity = false;
        }
    }

    if (!Array.isArray(cur.refiningPrompts)) cur.refiningPrompts = [];
    for (const [k, v] of Object.entries(base)) {
        if (cur[k] === undefined) cur[k] = v;
    }
    if (!Array.isArray(cur.pinnedContextArts)) cur.pinnedContextArts = [];
    if (!Array.isArray(cur.recentLayouts)) cur.recentLayouts = [];

    // Automatic settings.json diet & Cloud-Host Vault migration:
    // Detaches albumIndex from settings.json (0 bytes serialized into settings.json) & trims any inline base64 bloat!
    const hadLegacySettingsAlbum = attachHostSafeAlbumProperty(cur);
    let trimmedAny = sanitizeSettingsObjectForHost(cur);
    if (!cur.migratedSettingsDietV15) {
        cur.migratedSettingsDietV15 = true;
        cur.albumIndex = cur.albumIndex.map((g) => {
            if (Array.isArray(g?.images) && g.images.some((im) => String(im?.matchContext || '').length > 240)) {
                trimmedAny = true;
                return sanitizeGroupRecordForSettingsDiet(g);
            }
            return g;
        });
    }
    if (hadLegacySettingsAlbum || trimmedAny) {
        const triggerSlimSettingsSave = () => {
            if (typeof ctx?.saveSettingsDebounced === 'function') ctx.saveSettingsDebounced();
            else if (typeof ctx?.saveSettings === 'function') ctx.saveSettings();
        };
        triggerSlimSettingsSave();
        scheduleSaveAlbumVault(cur, { force: true, saveSettingsFn: triggerSlimSettingsSave });
    }

    return cur;
}

function hydrateProfileData(d) {
    const defaults = createDefaultProfileData();
    for (const [k, v] of Object.entries(defaults)) if (d[k] === undefined) d[k] = v;
    if (!Array.isArray(d.pickedRefUids)) d.pickedRefUids = [];
    return d;
}
function getActiveProfile(root = getRootConfig()) {
    const meta = getActiveSessionMeta();
    if (meta.chatId && root.chatProfiles?.[meta.chatId]?.enabled && root.chatProfiles[meta.chatId].data) {
        return { mode: 'chat', label: 'Только этот чат', presetId: '', presetName: '', cfg: hydrateProfileData(root.chatProfiles[meta.chatId].data) };
    }
    const preset = (root.presets || []).find((p) => p.id === root.activePresetId) || root.presets?.[0];
    if (!preset) {
        const fb = createDefaultProfileData();
        root.presets = [{ id: 'preset_base', name: 'База', data: fb }];
        root.activePresetId = 'preset_base';
        return { mode: 'preset', label: 'Профиль «База»', presetId: 'preset_base', presetName: 'База', cfg: fb };
    }
    if (!preset.data || typeof preset.data !== 'object') preset.data = createDefaultProfileData();
    return { mode: 'preset', label: `Профиль «${preset.name}»`, presetId: preset.id, presetName: preset.name, cfg: hydrateProfileData(preset.data) };
}
function saveRootConfig() {
    const ctx = getTavernContext();
    const root = ctx?.extensionSettings?.[EXT_KEY];
    if (root && typeof root === 'object') {
        attachHostSafeAlbumProperty(root);
        sanitizeSettingsObjectForHost(root);
    }
    const triggerSettingsSave = () => {
        if (typeof ctx?.saveSettingsDebounced === 'function') ctx.saveSettingsDebounced();
        else if (typeof ctx?.saveSettings === 'function') ctx.saveSettings();
    };
    triggerSettingsSave();
    if (root && typeof root === 'object') {
        scheduleSaveAlbumVault(root, { saveSettingsFn: triggerSettingsSave });
    }
    syncWandStyleSelect();
}

async function saveChatIfSameSession(expectedChatId = '') {
    const ctx = getTavernContext();
    if (expectedChatId) {
        const nowMeta = getActiveSessionMeta();
        if (nowMeta.chatId && nowMeta.chatId !== expectedChatId) return false;
    }
    const saveTask = typeof ctx?.saveChat === 'function'
        ? ctx.saveChat()
        : (typeof ctx?.saveChatConditional === 'function' ? ctx.saveChatConditional() : Promise.resolve());
    await Promise.race([
        Promise.resolve(saveTask).catch(() => {}),
        new Promise((r) => setTimeout(r, 8000)),
    ]);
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

// ── CONTEXT ART CONTINUITY & ZOOM ──

function openZoom(url, title = 'Арт сцены') {
    if (!url) return;
    const plusSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`;
    if (!zoomDlg) {
        zoomDlg = document.createElement('dialog');
        zoomDlg.id = 'pa-zoom-dialog';
        zoomDlg.innerHTML = `
            <div class="pa-zoom-wrap">
                <div class="pa-zoom-bar">
                    <strong id="pa-z-title" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1"></strong>
                    <div class="pa-zoom-ctrls">
                        <button type="button" class="pa-mini-btn pa-sq-btn" id="pa-z-out" title="Отдалить">${ICONS.minus}</button>
                        <button type="button" class="pa-mini-btn" id="pa-z-reset" title="Сбросить масштаб" style="min-width:52px;justify-content:center">100%</button>
                        <button type="button" class="pa-mini-btn pa-sq-btn" id="pa-z-in" title="Приблизить">${plusSvg}</button>
                        <button type="button" class="pa-mini-btn pa-sq-btn" id="pa-z-close" title="Закрыть">${ICONS.close}</button>
                    </div>
                </div>
                <div class="pa-zoom-stage" id="pa-z-stage">
                    <img id="pa-z-img" alt="Art" draggable="false" />
                </div>
            </div>
        `;
        document.body.appendChild(zoomDlg);

        const st = zoomDlg.querySelector('#pa-z-stage');
        const img = zoomDlg.querySelector('#pa-z-img');
        const resetBtn = zoomDlg.querySelector('#pa-z-reset');
        const zState = { scale: 1, tx: 0, ty: 0, smooth: false };
        zoomDlg._paZoomState = zState;

        const MIN_SCALE = 1;
        const MAX_SCALE = 6;

        const clampTransform = () => {
            if (zState.scale <= 1.01) {
                zState.scale = 1;
                zState.tx = 0;
                zState.ty = 0;
                return;
            }
            const sr = st.getBoundingClientRect();
            const iw = img.offsetWidth || sr.width;
            const ih = img.offsetHeight || sr.height;
            const maxTx = Math.max(0, (iw * zState.scale - sr.width) / 2 + 28);
            const maxTy = Math.max(0, (ih * zState.scale - sr.height) / 2 + 28);
            zState.tx = Math.max(-maxTx, Math.min(maxTx, zState.tx));
            zState.ty = Math.max(-maxTy, Math.min(maxTy, zState.ty));
        };

        const applyTransform = (animate = false) => {
            clampTransform();
            img.style.transition = animate ? 'transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none';
            img.style.transform = `translate3d(${zState.tx.toFixed(1)}px, ${zState.ty.toFixed(1)}px, 0) scale(${zState.scale.toFixed(3)})`;
            st.classList.toggle('is-zoomed', zState.scale > 1.01);
            resetBtn.textContent = `${Math.round(zState.scale * 100)}%`;
        };
        zoomDlg._paApplyZoom = applyTransform;

        const zoomAtClientPoint = (clientX, clientY, targetScale, animate = false) => {
            const next = Math.max(MIN_SCALE, Math.min(MAX_SCALE, targetScale));
            const sr = st.getBoundingClientRect();
            const cx = sr.left + sr.width / 2;
            const cy = sr.top + sr.height / 2;
            const px = clientX - cx;
            const py = clientY - cy;
            const ix = (px - zState.tx) / zState.scale;
            const iy = (py - zState.ty) / zState.scale;
            zState.scale = next;
            zState.tx = px - ix * next;
            zState.ty = py - iy * next;
            applyTransform(animate);
        };

        const stepZoomCenter = (factor) => {
            const sr = st.getBoundingClientRect();
            zoomAtClientPoint(sr.left + sr.width / 2, sr.top + sr.height / 2, zState.scale * factor, true);
        };

        zoomDlg.querySelector('#pa-z-in').addEventListener('click', () => stepZoomCenter(1.45));
        zoomDlg.querySelector('#pa-z-out').addEventListener('click', () => stepZoomCenter(1 / 1.45));
        resetBtn.addEventListener('click', () => {
            zState.scale = 1;
            zState.tx = 0;
            zState.ty = 0;
            applyTransform(true);
        });

        const cycleDoubleTapZoom = (clientX, clientY) => {
            const next = zState.scale < 1.8 ? 2.5 : (zState.scale < 3.6 ? 4.5 : 1);
            if (next === 1) {
                zState.scale = 1;
                zState.tx = 0;
                zState.ty = 0;
                applyTransform(true);
            } else {
                zoomAtClientPoint(clientX, clientY, next, true);
            }
        };

        // Wheel zoom (Desktop / Trackpad)
        st.addEventListener('wheel', (e) => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.18 : (1 / 1.18);
            zoomAtClientPoint(e.clientX, e.clientY, zState.scale * factor, false);
        }, { passive: false });

        // Touch gestures: 2-finger Pinch-to-Zoom + 1-finger Pan + Double-Tap to focal detail
        let pinchDist0 = 0;
        let pinchScale0 = 1;
        let lastMidX = 0;
        let lastMidY = 0;
        let touchPanActive = false;
        let touchLastX = 0;
        let touchLastY = 0;
        let touchMoved = false;
        let lastTapTs = 0;
        let lastTapX = 0;
        let lastTapY = 0;

        const getTouchDist = (t0, t1) => Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);

        st.addEventListener('touchstart', (e) => {
            if (e.touches.length === 2) {
                touchPanActive = false;
                touchMoved = true;
                pinchDist0 = Math.max(10, getTouchDist(e.touches[0], e.touches[1]));
                pinchScale0 = zState.scale;
                lastMidX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
                lastMidY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
            } else if (e.touches.length === 1) {
                touchMoved = false;
                touchLastX = e.touches[0].clientX;
                touchLastY = e.touches[0].clientY;
                touchPanActive = zState.scale > 1.01;
            }
        }, { passive: true });

        st.addEventListener('touchmove', (e) => {
            if (e.touches.length === 2) {
                e.preventDefault();
                const dist = Math.max(10, getTouchDist(e.touches[0], e.touches[1]));
                const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
                const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
                zState.tx += (midX - lastMidX);
                zState.ty += (midY - lastMidY);
                lastMidX = midX;
                lastMidY = midY;
                zoomAtClientPoint(midX, midY, pinchScale0 * (dist / pinchDist0), false);
            } else if (e.touches.length === 1 && touchPanActive) {
                const dx = e.touches[0].clientX - touchLastX;
                const dy = e.touches[0].clientY - touchLastY;
                if (Math.hypot(dx, dy) > 3) touchMoved = true;
                e.preventDefault();
                touchLastX = e.touches[0].clientX;
                touchLastY = e.touches[0].clientY;
                zState.tx += dx;
                zState.ty += dy;
                applyTransform(false);
            } else if (e.touches.length === 1) {
                if (Math.hypot(e.touches[0].clientX - touchLastX, e.touches[0].clientY - touchLastY) > 8) {
                    touchMoved = true;
                }
            }
        }, { passive: false });

        st.addEventListener('touchend', (e) => {
            if (e.touches.length === 1) {
                touchLastX = e.touches[0].clientX;
                touchLastY = e.touches[0].clientY;
                touchPanActive = zState.scale > 1.01;
                return;
            }
            if (e.touches.length === 0 && !touchMoved && e.changedTouches.length === 1) {
                const now = Date.now();
                const cx = e.changedTouches[0].clientX;
                const cy = e.changedTouches[0].clientY;
                if (now - lastTapTs < 300 && Math.hypot(cx - lastTapX, cy - lastTapY) < 36) {
                    lastTapTs = 0;
                    cycleDoubleTapZoom(cx, cy);
                } else {
                    lastTapTs = now;
                    lastTapX = cx;
                    lastTapY = cy;
                }
            }
            touchPanActive = false;
        });

        // Mouse drag pan & double-click (Desktop)
        let mouseDragging = false;
        let mouseMoved = false;
        let mouseLastX = 0;
        let mouseLastY = 0;
        st.addEventListener('mousedown', (e) => {
            if (e.button !== 0 || zState.scale <= 1.01) return;
            mouseDragging = true;
            mouseMoved = false;
            mouseLastX = e.clientX;
            mouseLastY = e.clientY;
            st.classList.add('is-grabbing');
            e.preventDefault();
        });
        window.addEventListener('mousemove', (e) => {
            if (!mouseDragging) return;
            const dx = e.clientX - mouseLastX;
            const dy = e.clientY - mouseLastY;
            if (Math.hypot(dx, dy) > 2) mouseMoved = true;
            mouseLastX = e.clientX;
            mouseLastY = e.clientY;
            zState.tx += dx;
            zState.ty += dy;
            applyTransform(false);
        });
        window.addEventListener('mouseup', () => {
            if (mouseDragging) {
                mouseDragging = false;
                st.classList.remove('is-grabbing');
            }
        });
        st.addEventListener('dblclick', (e) => {
            if ('ontouchstart' in window) return;
            cycleDoubleTapZoom(e.clientX, e.clientY);
        });
        st.addEventListener('click', (e) => {
            if (e.target === st && zState.scale <= 1.01 && !mouseMoved) zoomDlg.close();
        });

        zoomDlg.querySelector('#pa-z-close').addEventListener('click', () => zoomDlg.close());
        zoomDlg.addEventListener('click', (e) => { if (e.target === zoomDlg) zoomDlg.close(); });
    }
    const zSt = zoomDlg._paZoomState;
    if (zSt) {
        zSt.scale = 1;
        zSt.tx = 0;
        zSt.ty = 0;
    }
    zoomDlg.querySelector('#pa-z-title').textContent = title;
    const zImg = zoomDlg.querySelector('#pa-z-img');
    zImg.src = url;
    if (typeof zoomDlg._paApplyZoom === 'function') zoomDlg._paApplyZoom(false);
    if (!zoomDlg.open) zoomDlg.showModal();
}

let liveStatusTickerId = null;

function resolveDynamicLlmDetail(baseDetail, elapsedSec) {
    if (elapsedSec >= 22) {
        return 'Модель глубоко продумывает детали сцены через пресет (ожидание ответа прокси)...';
    }
    if (elapsedSec >= 8) {
        return 'ИИ-режиссер выстраивает ракурс, свет и английский арт-промпт...';
    }
    return baseDetail || 'ИИ читает контекст чата и собирает композицию...';
}

function renderNexusStyleStatusCard({
    stage = 'Генерация иллюстрации',
    detail = '',
    startedAt = 0,
    kind = 'llm',
    themeId = 'dore',
    minimized = false,
    stopAction = 'abort',
    sIdx = '',
}) {
    const startTs = Number(startedAt) || Date.now();
    const elapsedSec = Math.max(0, Math.floor((Date.now() - startTs) / 1000));
    const shownDetail = kind === 'llm' ? resolveDynamicLlmDetail(detail, elapsedSec) : (detail || 'Ожидание ответа генератора изображений...');
    const quip = getThemeLoadingQuip(themeId, elapsedSec);
    const sIdxAttr = sIdx !== '' && sIdx !== null && sIdx !== undefined ? ` data-sidx="${esc(String(sIdx))}"` : '';

    const stopBtnHtml = stopAction === 'abort-slot'
        ? `<button type="button" class="pa-status-stop-btn" data-pa="abort-slot"${sIdxAttr} title="Остановить генерацию">${ICONS.close}<span>Стоп</span></button>`
        : `<button type="button" class="pa-status-stop-btn" data-pa="abort" title="Остановить генерацию">${ICONS.close}<span>Стоп</span></button>`;

    if (minimized) {
        return `
            <div class="pa-status-dock" data-pa-status-root data-started="${startTs}" data-kind="${esc(kind)}" data-theme="${esc(themeId)}" data-base-detail="${esc(detail)}">
                <div class="pa-status-dock-left">
                    ${ICONS.spin}
                    <span class="pa-status-stage" data-pa-live-stage>${esc(stage)}</span>
                    <span class="pa-status-timer">· <span data-pa-live-timer>${elapsedSec}</span>с</span>
                </div>
                <div class="pa-status-btns">
                    <button type="button" class="pa-mini-btn" style="height:25px;padding:0 8px;font-size:11.2px" data-pa="expand-status">Развернуть</button>
                    ${stopBtnHtml}
                </div>
            </div>
        `;
    }

    return `
        <div class="pa-status-win" data-pa-status-root data-started="${startTs}" data-kind="${esc(kind)}" data-theme="${esc(themeId)}" data-base-detail="${esc(detail)}">
            <div class="pa-status-titlebar">
                <div class="pa-status-title-left">
                    <span class="pa-status-stage" data-pa-live-stage>${esc(stage)}</span>
                    <span class="pa-status-timer">· <span data-pa-live-timer>${elapsedSec}</span>с</span>
                </div>
                <div class="pa-status-btns">
                    <button type="button" class="pa-status-icon-btn" data-pa="minimize-status" title="Свернуть в компактную строку">${ICONS.minus}</button>
                    ${stopBtnHtml}
                </div>
            </div>
            <div class="pa-status-body">
                <div class="pa-status-emblem">${ICONS.spin}</div>
                <div class="pa-status-detail" data-pa-live-detail>${esc(shownDetail)}</div>
                <div class="pa-status-quip" data-pa-live-quip>${esc(quip)}</div>
            </div>
        </div>
    `;
}

function ensureLiveStatusTicker() {
    if (typeof document === 'undefined') return;
    if (liveStatusTickerId) return;
    liveStatusTickerId = setInterval(() => {
        if (runtime.busyByMesId.size === 0 && runtime.slotBusyKeys.size === 0) {
            clearInterval(liveStatusTickerId);
            liveStatusTickerId = null;
            return;
        }
        const cards = document.querySelectorAll('[data-pa-status-root]');
        const now = Date.now();
        for (const card of cards) {
            const started = Number(card.getAttribute('data-started')) || now;
            const sec = Math.max(0, Math.floor((now - started) / 1000));
            const themeId = card.getAttribute('data-theme') || 'dore';
            const kind = card.getAttribute('data-kind') || 'llm';
            const baseDetail = card.getAttribute('data-base-detail') || '';
            const timerEl = card.querySelector('[data-pa-live-timer]');
            if (timerEl) timerEl.textContent = String(sec);
            const quipEl = card.querySelector('[data-pa-live-quip]');
            if (quipEl) quipEl.textContent = getThemeLoadingQuip(themeId, sec);
            if (kind === 'llm') {
                const detEl = card.querySelector('[data-pa-live-detail]');
                if (detEl) detEl.textContent = resolveDynamicLlmDetail(baseDetail, sec);
            }
        }
    }, 1000);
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
    const startedAt = Date.now();
    const abortCtrl = new AbortController();
    runtime.slotBusyKeys.add(busyKey);
    runtime.slotAbortByKey.set(busyKey, abortCtrl);
    runtime.slotStatusByKey.set(busyKey, {
        startedAt,
        kind: 'llm',
        stage: `Шаг 1/2 · Правка промпта #${slotIdx + 1}`,
        detail: 'Текстовый ИИ обновляет английский промпт по вашему пожеланию...',
    });
    const prevRefineError = slot.error || '';
    runtime.aiRefineSlotKey = '';
    slot.error = '';
    ensureLiveStatusTicker();
    rerenderMessageHost(mesId);

    const allowChars = group.allowCharacters !== false;
    const isOffPlotGroup = group.sceneScope === 'off_plot';
    const feedbackAsksText = /(?:стать|энциклопед|сводк|текст\s+читал|надпис|заголов|инфографик|цитат|анкет|карточк|article|encycloped|readable\s+text|infographic|caption|lettering)/i.test(String(userFeedback || ''));
    const forceTextless = feedbackAsksText ? false : Boolean(group.isTextless || group.isArtPlusStory);

    try {
        const effectiveTransport = cfg.transportMode === 'json_schema' ? 'json_schema' : 'prefill_user_msg';
        const { hideUserDef, hideCharOnlyDef, hideScenarioDef, hideLorebooksDef } = resolveDataHideFlags(cfg, allowChars);
        const effHideScen = isOffPlotGroup || hideScenarioDef;
        const effHideAllDefs = hideUserDef && hideCharOnlyDef && effHideScen;
        const { sceneText } = collectHonestSceneContext(mesId, {
            messageCount: isOffPlotGroup ? 0 : normalizeMessageCountSetting(cfg.messageCount),
            transportMode: effectiveTransport,
            hideCharDefinitions: effHideAllDefs,
            hideUserDef,
            hideCharOnlyDef,
            hideScenarioDef: effHideScen,
        });
        const activeStyleForRefine = resolveActiveArtStyleText(cfg.imageSource || 'auto', {
            imageProfileId: cfg.imageProfileId || '',
            imageStyleId: slot.styleIdOverride !== undefined ? String(slot.styleIdOverride) : (cfg.imageStyleId || ''),
            stSdCustomStyle: slot.customStyleOverride !== undefined
                ? String(slot.customStyleOverride || '')
                : (cfg.stSdCustomStyle || cfg.customStyleText || ''),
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
            attachedStyleText: activeStyleForRefine,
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
                hideCharDefinitions: effHideAllDefs,
                hideWorldInfo: hideLorebooksDef,
                hideUserDef,
                hideCharOnlyDef,
                hideScenarioDef: effHideScen,
                stream: cfg.enableStreaming !== false,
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
        runtime.slotStatusByKey.delete(busyKey);
        if (!abortCtrl.signal.aborted) {
            slot.error = String(err?.message || err || 'Ошибка правки промпта с ИИ');
            await saveChatIfSameSession(startMeta.chatId);
            await syncAlbumAndChatGroup(groupId, (g) => {
                if (g.images?.[slotIdx]) g.images[slotIdx].error = slot.error;
            }, startMeta.chatId);
        } else if (!slot.url) {
            slot.error = prevRefineError || 'Правка остановлена пользователем.';
        }
        rerenderMessageHost(mesId);
        return;
    }

    runtime.slotBusyKeys.delete(busyKey);
    runtime.slotAbortByKey.delete(busyKey);
    runtime.slotStatusByKey.delete(busyKey);
    await generateSingleSlotInGroup(mesId, groupId, slotIdx, null, {
        consumePinsOnSuccess: true,
        slotLabelPrefix: 'Шаг 2/2 · ',
        inheritedStartedAt: startedAt,
    });
}

async function generateSingleSlotInGroup(
    mesId,
    groupId,
    slotIdx,
    parentAbortCtrl = null,
    { liveFullMatchText = '', consumePinsOnSuccess = false, slotLabelPrefix = '', inheritedStartedAt = 0 } = {},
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
    const slotStartedAt = inheritedStartedAt || Date.now();
    const abortCtrl = parentAbortCtrl || new AbortController();
    runtime.slotBusyKeys.add(busyKey);
    runtime.slotAbortByKey.set(busyKey, abortCtrl);
    runtime.slotStatusByKey.set(busyKey, {
        startedAt: slotStartedAt,
        kind: 'art',
        stage: `${slotLabelPrefix}Подготовка холста #${slotIdx + 1}`,
        detail: 'Чтение профиля и параметров арт-генератора...',
    });
    const prevSlotError = slot.error || '';
    slot.error = '';
    ensureLiveStatusTicker();
    rerenderMessageHost(mesId);

    const allowChars = group.allowCharacters !== false;
    const framePresence = !allowChars ? 'none' : (slot.charsInFrame || 'auto');
    let renderedOk = false;

    try {
        await ensureLiveSillyImagesBridge();
        const isPromptFirstStyle = cfg.styleOrder === 'prompt_first';
        const useNativeSdForSlot = isNativeStSdActive(cfg.imageSource || 'auto');
        const effectiveSlotStyleId = slot.styleIdOverride !== undefined
            ? String(slot.styleIdOverride)
            : (cfg.imageStyleId || '');
        const rawSlotCustomStyle = slot.customStyleOverride !== undefined
            ? String(slot.customStyleOverride || '').trim()
            : String(cfg.customStyleText || '').trim();
        const rawSlotStSdStyle = slot.customStyleOverride !== undefined
            ? String(slot.customStyleOverride || '').trim()
            : (cfg.stSdCustomStyle || cfg.customStyleText || '');
        const extraCustomStyle = useNativeSdForSlot ? '' : rawSlotCustomStyle;
        const promptForEngine = extraCustomStyle
            ? (isPromptFirstStyle ? `${slot.prompt}\n\n${extraCustomStyle}` : `${extraCustomStyle}\n\n${slot.prompt}`)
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

        const combinedCustomNeg = [
            String(cfg.imageCustomNegative || '').trim(),
            String(slot.negativePrompt || '').trim(),
        ].filter(Boolean).join(', ');
        const dataUrl = await generateCharacterPortrait(promptForEngine, {
            imageSource: cfg.imageSource || 'auto',
            imageProfileId: cfg.imageProfileId || '',
            imageStyleId: effectiveSlotStyleId,
            styleWrapMode: isPromptFirstStyle ? 'suffix' : 'sillyimages_tag',
            stSdPromptOrder: isPromptFirstStyle ? 'character_first' : 'style_first',
            imageNegativeId: cfg.imageNegativeId || '',
            imageCustomNegative: combinedCustomNeg,
            stSdCustomStyle: rawSlotStSdStyle,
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
            onStatus: ({ stage, detail }) => {
                if (abortCtrl.signal.aborted) return;
                const cleanStage = `${slotLabelPrefix}${stage || 'Рендер иллюстрации'}`;
                const cleanDetail = String(detail || '').trim();
                runtime.slotStatusByKey.set(busyKey, {
                    startedAt: slotStartedAt,
                    kind: 'art',
                    stage: cleanStage,
                    detail: cleanDetail,
                });
                const parentBusy = runtime.busyByMesId.get(mesId);
                if (parentBusy) {
                    parentBusy.text = cleanStage;
                    parentBusy.stage = cleanStage;
                    parentBusy.detail = cleanDetail;
                    parentBusy.kind = 'art';
                }
                rerenderMessageHost(mesId);
            },
        });

        if (abortCtrl.signal.aborted) return false;
        const fileUrl = await saveDataUrlZeroCompression(dataUrl, group.characterName || 'PocketArtbook');
        slot.url = fileUrl;
        slot.error = '';
        markConsumedContextArtRefs(extraContextRefs, root, saveRootConfig);
        renderedOk = true;

        if (consumePinsOnSuccess && allowChars) {
            consumePinnedContextArtsAfterSuccessfulBatch(root, saveRootConfig);
        }

        await saveChatIfSameSession(startMeta.chatId);
        const hitAlb = (root.albumIndex || []).find((g) => g.id === groupId);
        if (hitAlb) {
            hitAlb.images = sanitizeGroupRecordForSettingsDiet(group).images;
            saveRootConfig();
        }
    } catch (err) {
        if (!abortCtrl.signal.aborted) {
            slot.error = String(err?.message || err || 'Ошибка рендера арта');
            await saveChatIfSameSession(startMeta.chatId);
            await syncAlbumAndChatGroup(groupId, (g) => {
                if (g.images?.[slotIdx]) g.images[slotIdx].error = slot.error;
            }, startMeta.chatId);
        } else if (!slot.url) {
            slot.error = prevSlotError || 'Генерация остановлена пользователем.';
        }
    } finally {
        runtime.slotBusyKeys.delete(busyKey);
        runtime.slotAbortByKey.delete(busyKey);
        runtime.slotStatusByKey.delete(busyKey);
        rerenderMessageHost(mesId);
        renderAllChatMessages();
    }
    return renderedOk;
}

async function runSceneGeneration({
    mesId,
    actionKind = 'scene',
    customButton = null,
    allowCharacters = undefined,
    sceneScope = 'from_scene',
    withStoryCaption = undefined,
    conceptTextModeOverride = undefined,
    aspectRatioOverride = undefined,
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

    const startedAt = Date.now();
    const abortCtrl = new AbortController();
    const setStep = (stage, detail = '', kind = 'llm', creatingGroupId = '') => {
        runtime.busyByMesId.set(mesId, {
            text: stage,
            stage,
            detail,
            kind,
            startedAt,
            creatingGroupId,
            abortCtrl,
        });
        ensureLiveStatusTicker();
        rerenderMessageHost(mesId);
    };

    const targetCount = Math.max(1, Math.min(12, Number(root.artCount) || 1));
    const isOffPlotScope = sceneScope === 'off_plot';
    const rawMsgCount = messageCountOverride !== undefined ? messageCountOverride : (isOffPlotScope ? 0 : cfg.messageCount);
    const effectiveMsgCount = normalizeMessageCountSetting(rawMsgCount);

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
        const hideScenarioDef = isOffPlotScope || cfg.sendScenarioDef === false;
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
        setStep(
            'Шаг 1/2 · Сборка арт-промпта',
            isOffPlotScope
                ? `Режим «Вне сюжета» (контекст чата: ${messagesIncluded} сообщ.) · ИИ строит сцену...`
                : `ИИ читает контекст (${messagesIncluded} сообщ.) и выстраивает сцену...`,
            'llm',
        );

        const isComicRun = actionKind === 'comic' || customButton?.buttonType === 'comic';
        const isConceptRun = ['character', 'item', 'location', 'map'].includes(actionKind) || customButton?.buttonType === 'concept';
        const isSpecialBtnRun = Boolean(customButton && customButton.buttonType === 'special');
        const effectiveConceptTextMode = conceptTextModeOverride || cfg.conceptTextMode || 'none';
        const autoPrevChatArt = (!isOffPlotScope && isComicRun && cfg.comicAutoContinuity === true)
            ? findLatestChatArtForComicContinuity(mesId, root)
            : null;

        const resolvedWithStory = withStoryCaption !== undefined
            ? Boolean(withStoryCaption)
            : (sceneScope === 'new_scene');

        const aspectInfoForAi = getSupportedAspectRatiosForImageConfig(cfg.imageSource || 'auto', cfg.imageProfileId);
        const aiAllowedRatios = getRandomAspectPoolForSupported(aspectInfoForAi.supportedIds);
        const rawReqAspect = aspectRatioOverride || cfg.imageAspectRatio || 'ai_auto';
        const requestedAspectRatio = (rawReqAspect === 'ai_auto' || rawReqAspect === 'native')
            ? rawReqAspect
            : coerceAspectToSupported(rawReqAspect, aspectInfoForAi.supportedIds);
        const profileAspect = aspectInfoForAi.inheritedCanvasSize
            || aspectInfoForAi.inheritedAspectRatio
            || String(aspectInfoForAi.inheritedSummaryEn || '').match(/\b\d+(?:\.\d+)?:\d+(?:\.\d+)?\b/)?.[0]
            || '';
        const responseAspectRatios = requestedAspectRatio === 'native'
            ? (profileAspect && profileAspect !== 'auto' ? [profileAspect] : [])
            : (requestedAspectRatio === 'ai_auto' ? aiAllowedRatios : [requestedAspectRatio]);
        const imageFormatContext = {
            model: aspectInfoForAi.model || '',
            apiType: aspectInfoForAi.apiType || '',
            profileName: aspectInfoForAi.profileName || '',
            profileSummary: aspectInfoForAi.inheritedSummaryEn || '',
            profileAspect,
            formats: (aspectInfoForAi.options || [])
                .filter((opt) => aiAllowedRatios.includes(opt.id))
                .map((opt) => {
                    const pixels = String(opt.studioLabelEn || '').match(/\b\d+x\d+\b/)?.[0];
                    return pixels ? `${opt.id} = ${pixels}` : opt.id;
                }),
        };
        const liveUserName = String(ctx?.name1 || '').trim();
        const liveCharName = String(startMeta.characterName || characterName || ctx?.name2 || '').trim();

        const activeStyleForPromptHarmony = resolveActiveArtStyleText(cfg.imageSource || 'auto', {
            imageProfileId: cfg.imageProfileId || '',
            imageStyleId: cfg.imageStyleId || '',
            stSdCustomStyle: cfg.stSdCustomStyle || cfg.customStyleText || '',
        });
        const task = buildInstantArtbookTask({
            actionKind,
            customButton,
            artCount: targetCount,
            sceneScope,
            allowCharacters: effectiveCharsMode === 'auto' ? 'auto' : effectiveAllowChars,
            requestedAspectRatio,
            supportedAspectRatios: aiAllowedRatios,
            imageFormatContext,
            charName: liveCharName,
            userName: liveUserName,
            onArtLanguage: cfg.onArtLanguage || 'auto',
            customOnArtLanguage: cfg.customOnArtLanguage || '',
            conceptDensity: cfg.conceptDensity || 'max_almanac',
            conceptTextMode: effectiveConceptTextMode,
            conceptNumbering: cfg.conceptNumbering || 'auto',
            conceptBlockCount: Number(cfg.conceptBlockCount) || 0,
            conceptCustomNote: cfg.conceptCustomNote || '',
            comicPreset: cfg.comicPreset || 'auto',
            comicDelivery: cfg.comicDelivery || 'single_page',
            comicCustomNote: cfg.comicCustomNote || '',
            withStoryCaption: resolvedWithStory,
            aiNegativePrompt: Boolean(cfg.aiNegativePrompt),
            transportMode: effectiveTransport,
            attachedStyleText: activeStyleForPromptHarmony,
            activeRefiningPrompts: activeRefPrompts,
            userRefinement: refinement,
            sceneContext: sceneText,
            recentLayouts: [],
        });

        setInternalArtbookRunning(true);
        let rawLlmText = '';
        try {
            rawLlmText = await runLlmGeneration({
                system: task.system,
                user: task.user,
                presetCorrectionPrompt: task.presetCorrectionPrompt || '',
                jsonSchema: effectiveTransport === 'json_schema'
                    ? buildArtbookBatchJsonSchema(responseAspectRatios, {
                        needStory: task.isArtPlusStory,
                        needAiNegative: Boolean(task.hasAiNegativePrompt),
                    })
                    : null,
                transportMode: effectiveTransport,
                reasoningEffortOverride: cfg.reasoningEffort || 'auto',
                stripActiveCharFromPreset: false,
                hideCharDefinitions: effectiveHideDefs,
                hideWorldInfo: hideLorebooksDef,
                hideUserDef,
                hideCharOnlyDef,
                hideScenarioDef,
                stream: cfg.enableStreaming !== false,
                signal: abortCtrl.signal,
            });
        } finally {
            setInternalArtbookRunning(false);
        }

        if (abortCtrl.signal.aborted) return;

        const batch = parseResilientBatchJson(rawLlmText, task.count);
        if (Array.isArray(root.recentLayouts) && root.recentLayouts.length > 0) {
            root.recentLayouts = [];
            saveRootConfig();
        }

        if (!msg.extra || typeof msg.extra !== 'object') msg.extra = {};
        if (!msg.extra.pocket_artbook || typeof msg.extra.pocket_artbook !== 'object') {
            msg.extra.pocket_artbook = { groups: [], activeIndex: 0 };
        }
        if (!Array.isArray(msg.extra.pocket_artbook.groups)) msg.extra.pocket_artbook.groups = [];

        const rawDefCtx = cfg.defaultContextMode || 'auto';
        let initialCtxMode;
        if (rawDefCtx === 'art_only' || rawDefCtx === 'both') {
            initialCtxMode = sceneScope === 'new_scene' ? 'both' : 'art_only';
        } else if (rawDefCtx === 'none') {
            initialCtxMode = 'none';
        } else {
            initialCtxMode = sceneScope === 'new_scene' ? 'text_only' : 'none';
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
            isTextless: (() => {
                const refAsksText = /(?:стать|энциклопед|сводк|текст\s+читал|надпис|заголов|инфографик|цитат|анкет|карточк|article|encycloped|readable\s+text|infographic|caption|lettering)/i.test(String(refinement || ''));
                if (cfg.onArtLanguage === 'none') return true;
                if (isComicRun && cfg.comicDelivery === 'art_plus_story') return true;
                if (refAsksText) return false;
                if (actionKind === 'scene' || actionKind === 'portrait' || actionKind === 'portrait_closeup' || actionKind === 'portrait_full' || actionKind === 'portrait_custom' || customButton?.buttonType === 'scene' || customButton?.buttonType === 'portrait') return true;
                if (isConceptRun || isSpecialBtnRun) {
                    if (effectiveConceptTextMode === 'with_text') return false;
                    if (customButton?.conceptTextMode === 'with_text') return false;
                    if (isSpecialBtnRun && customButton?.conceptTextMode !== 'none' && customButtonHasTextLayout(customButton) && conceptTextModeOverride !== 'none') return false;
                    return isConceptRun ? (effectiveConceptTextMode === 'none') : (conceptTextModeOverride === 'none' || customButton?.conceptTextMode === 'none');
                }
                return false;
            })(),
            isArtPlusStory: Boolean(task.isArtPlusStory),
            autoPrevChatArt,
            sceneScope,
            requestedAspectRatio,
            title: batch.overall_title || (customButton ? customButton.name : 'Арт сцены'),
            contextCategory: String(batch.context_category || '').trim(),
            hiddenDescription: batch.hidden_description || '',
            contextMode: initialCtxMode,
            images: batch.artworks.map((item) => ({
                url: '',
                caption: item.caption || batch.overall_title,
                storyCaption: item.story_caption || '',
                prompt: item.visual_prompt,
                negativePrompt: item.negative_prompt || '',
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
            const slotPrefix = groupRecord.images.length > 1
                ? `Кадр ${i + 1}/${groupRecord.images.length} · `
                : 'Шаг 2/2 · ';
            setStep(
                `${slotPrefix}Запуск ${engineName}`,
                `Передача английского промпта в ${engineName}...`,
                'art',
                groupRecord.id,
            );
            const ok = await generateSingleSlotInGroup(mesId, groupRecord.id, i, abortCtrl, {
                liveFullMatchText: liveFullMatchCtx,
                consumePinsOnSuccess: false,
                slotLabelPrefix: slotPrefix,
                inheritedStartedAt: startedAt,
            });
            if (ok) anySlotSucceeded = true;
        }

        // Clear one-time autoPrevChatArt handle after initial batch & decrement manual pins ONCE per batch!
        if (groupRecord.autoPrevChatArt) {
            groupRecord.autoPrevChatArt = null;
        }
        if (anySlotSucceeded && effectiveAllowChars) {
            consumePinnedContextArtsAfterSuccessfulBatch(root, saveRootConfig);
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

const syncAlbumAndChatGroup = (groupId, updater, expectedChatId = '') => syncAlbumAndChatGroupCore(getRootConfig(), groupId, updater, saveRootConfig, () => saveChatIfSameSession(expectedChatId));
const deleteGroupEverywhere = (groupId) => deleteGroupEverywhereCore(getRootConfig(), groupId, saveRootConfig, () => saveChatIfSameSession());
const importUnindexedSillyImagesFromChatToAlbum = () => importSiArtsCore(getRootConfig(), saveRootConfig);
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
    const safeArrowOp = Number.isFinite(Number(root.arrowOpacity)) ? Math.max(0, Math.min(100, Number(root.arrowOpacity))) : 45;
    host.style.setProperty('--pa-arrow-opacity', (safeArrowOp / 100).toFixed(2));

    const isPopOpen = runtime.openPopoverMesId === mesId;
    const pending = (runtime.pendingAction && runtime.pendingAction.mesId === mesId) ? runtime.pendingAction : null;
    const curCount = Math.max(1, Math.min(12, Number(root.artCount) || 1));
    const curMsgCnt = normalizeMessageCountSetting(pending && pending.messageCount !== undefined ? pending.messageCount : (cfg.messageCount ?? 5));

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
                    <select class="pa-wand-style-sel" data-pa-pop-abpreset="1" title="Активный пресет настроек Pocket Artbook" style="flex:1 1 130px;min-width:115px;max-width:175px">
                        <option value="__chat__" ${(getActiveProfile(root).mode === 'chat') ? 'selected' : ''}>Настройки: Только этот чат</option>
                        ${root.presets.map((pr) => `
                            <option value="${esc(pr.id)}" ${(getActiveProfile(root).mode !== 'chat' && root.activePresetId === pr.id) ? 'selected' : ''}>Пресет: ${esc(pr.name)}</option>
                        `).join('')}
                    </select>
                    <div style="display:inline-flex;align-items:center;gap:4px;margin-left:auto">
                        <span class="pa-pop-lbl">Фото:</span>
                        <div class="pa-count-bar">
                            ${[1, 2, 3, 4].map((n) => `
                                <button type="button" class="pa-count-btn ${curCount === n ? 'pa-on' : ''}" data-pa="set-cnt" data-cnt="${n}">${n}</button>
                            `).join('')}
                        </div>
                        <input type="number" min="1" max="12" class="ps-in" data-pa-custom-artcnt="1" value="${curCount > 4 ? curCount : ''}" placeholder="1-12" title="Свое количество фото (1-12)" style="width:46px !important;height:26px !important;padding:0 4px !important;font-size:11.3px !important;text-align:center" />
                    </div>
                </div>

                ${!pending ? buildCategorizedPopoverSectionsHtml(root) : `
                    <div class="pa-refine-box">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                            <strong style="font-size:15px;color:var(--ps-accent)">${esc(pending.label)} · ${curCount} фото</strong>
                            <button type="button" class="pa-mini-btn" data-pa="back-grid">${ICONS.left}<span>Назад</span></button>
                        </div>

                        <div style="display:flex;flex-direction:column;gap:9px;width:100%">
                            <div class="ps-seg ps-seg-2" style="width:100%">
                                <button type="button" class="ps-seg-btn ${pending.charsMode !== 'no' ? 'ps-on' : ''}" data-pa="set-pop-chars" data-cm="auto">С героями (Авто)</button>
                                <button type="button" class="ps-seg-btn ${pending.charsMode === 'no' ? 'ps-on' : ''}" data-pa="set-pop-chars" data-cm="no">Без людей (пейзаж / предмет)</button>
                            </div>
                            <div class="ps-seg ps-seg-3" style="width:100%">
                                <button type="button" class="ps-seg-btn ${(pending.sceneScope !== 'new_scene' && pending.sceneScope !== 'off_plot') ? 'ps-on' : ''}" data-pa="set-scope" data-sc="from_scene">Из сцены</button>
                                <button type="button" class="ps-seg-btn ${pending.sceneScope === 'new_scene' ? 'ps-on' : ''}" data-pa="set-scope" data-sc="new_scene">Развитие сюжета</button>
                                <button type="button" class="ps-seg-btn ${pending.sceneScope === 'off_plot' ? 'ps-on' : ''}" data-pa="set-scope" data-sc="off_plot">Вне сюжета</button>
                            </div>
                        </div>

                        ${(() => {
                            const customBtnObj = pending.customBtnId ? root.customButtons.find((x) => x.id === pending.customBtnId) : null;
                            const isComicPending = pending.kind === 'comic' || customBtnObj?.buttonType === 'comic';
                            const isConceptPending = ['character', 'item', 'location', 'map'].includes(pending.kind)
                                || (customBtnObj && customBtnObj.buttonType === 'concept');
                            const isSpecialPending = Boolean(customBtnObj && (customBtnObj.buttonType || 'special') === 'special');

                            const msgShortLbl = curMsgCnt === 'all' ? 'все сообщ.' : `${curMsgCnt} сообщ.`;
                            const isMcntHelpOn = runtime.popOpenHelpId === 'pop_mcnt';
                            const buildMsgControlsHtml = (withTopSep = true) => `
                                <div class="pa-mode-field ${withTopSep ? 'pa-has-sep' : ''}">
                                    <div class="pa-mode-field-head">
                                        <span class="pa-pop-lbl">Сообщений чата${pending.sceneScope === 'off_plot' ? ' (контекст)' : ''}:</span>
                                        <button type="button" class="pa-q-btn ${isMcntHelpOn ? 'pa-on' : ''}" data-pa="toggle-pop-help" data-hid="pop_mcnt" title="Подсказка о сообщениях чата">${ICONS.help}</button>
                                    </div>
                                    <div class="pa-mode-chips-row">
                                        ${[0, 1, 3, 5, 10, 'all'].map((n) => `
                                            <button type="button" class="pa-count-btn ${curMsgCnt === n ? 'pa-on' : ''}" data-pa="set-pop-mcnt" data-n="${n}">${n === 'all' ? 'Все' : n}</button>
                                        `).join('')}
                                        <input type="number" min="0" max="500" class="ps-in" data-pa-custom-mcnt="1" value="${typeof curMsgCnt === 'number' ? curMsgCnt : ''}" placeholder="0-500" style="width:66px !important;height:34px !important;padding:0 6px !important;font-size:12.8px !important;text-align:center" />
                                    </div>
                                    ${isMcntHelpOn ? `
                                        <div class="pa-q-box">
                                            Определяет, сколько последних сообщений диалога Текстовый ИИ прочитает перед сборкой иллюстрации. Значение <strong>«0»</strong> полностью отключает историю чата (берутся только анкеты героев — удобно для экономии токенов и образов вне текущей сцены), а <strong>«Все»</strong> передаёт весь доступный диалог.
                                        </div>
                                    ` : ''}
                                    ${pending.sceneScope === 'off_plot' ? `
                                        <div class="ps-sub" style="padding:7px 10px;border-radius:7px;border:1px solid var(--ps-line-strong);background:var(--ps-card);font-size:11.8px;line-height:1.45">
                                            Режим «Вне сюжета» не влияет на историю РП. Оставьте <strong>0</strong> (только анкеты героев) или выберите сообщения выше чисто для фонового контекста.
                                        </div>
                                    ` : ''}
                                </div>
                            `;

                            if (isComicPending) {
                                const curPresetObj = COMIC_PRESET_OPTIONS.find((cp) => cp.id === (cfg.comicPreset || 'auto'));
                                const comicSummary = [
                                    curPresetObj?.label || 'Авто',
                                    (cfg.comicDelivery || 'single_page') === 'art_plus_story' ? 'немой + текст' : 'с облачками',
                                    msgShortLbl,
                                ].join(' · ');
                                return `
                                    <details class="pa-mode-spoiler" data-pa-mode-spoiler="comic" ${runtime.modeSettingsOpenMesId === mesId ? 'open' : ''}>
                                        <summary>
                                            <span class="pa-mode-spoiler-lead">
                                                ${ICONS.sliders}
                                                <span class="pa-mode-spoiler-titles">
                                                    <span class="pa-mode-spoiler-title">Настройки комикса</span>
                                                    <span class="pa-mode-spoiler-sub" data-pa-mode-sub="1">${esc(comicSummary)}</span>
                                                </span>
                                            </span>
                                            <span class="pa-mode-spoiler-chev">${ICONS.chevDown}</span>
                                        </summary>
                                        <div class="pa-mode-spoiler-body">
                                            <div class="pa-mode-field">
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
                                            ${buildMsgControlsHtml(true)}
                                        </div>
                                    </details>
                                `;
                            }

                            if (isConceptPending || isSpecialPending) {
                                const curNumMode = cfg.conceptNumbering || 'auto';
                                const curBlkCnt = Math.max(0, Math.min(80, Math.round(Number(cfg.conceptBlockCount) || 0)));
                                const curTxtMode = pending.conceptTextMode || cfg.conceptTextMode || 'none';
                                const densLabels = {
                                    auto: 'Авто',
                                    max_almanac: 'Богатый лист',
                                    balanced: 'Средний лист',
                                    focused: 'Крупный фокус',
                                };
                                const numLabels = {
                                    auto: '',
                                    no_numbers: 'без нум.',
                                    numbered: 'с нум.',
                                };
                                const conceptSummaryParts = [];
                                if (isConceptPending) conceptSummaryParts.push(densLabels[cfg.conceptDensity || 'max_almanac'] || 'Богатый лист');
                                conceptSummaryParts.push(curTxtMode === 'with_text' ? 'с текстом' : 'без текста');
                                if (numLabels[curNumMode]) conceptSummaryParts.push(numLabels[curNumMode]);
                                if (curBlkCnt > 0) conceptSummaryParts.push(`${curBlkCnt} бл.`);
                                conceptSummaryParts.push(msgShortLbl);
                                const isCnumHelpOn = runtime.popOpenHelpId === 'pop_cnum';
                                const isCblkHelpOn = runtime.popOpenHelpId === 'pop_cblk';
                                return `
                                    <details class="pa-mode-spoiler" data-pa-mode-spoiler="${isConceptPending ? 'concept' : 'special'}" ${runtime.modeSettingsOpenMesId === mesId ? 'open' : ''}>
                                        <summary>
                                            <span class="pa-mode-spoiler-lead">
                                                ${ICONS.sliders}
                                                <span class="pa-mode-spoiler-titles">
                                                    <span class="pa-mode-spoiler-title">${isSpecialPending ? 'Настройки листа' : 'Настройки концепт-арта'}</span>
                                                    <span class="pa-mode-spoiler-sub" data-pa-mode-sub="1">${esc(conceptSummaryParts.join(' · '))}</span>
                                                </span>
                                            </span>
                                            <span class="pa-mode-spoiler-chev">${ICONS.chevDown}</span>
                                        </summary>
                                        <div class="pa-mode-spoiler-body">
                                            <div class="pa-mode-field">
                                                ${isConceptPending ? `
                                                    <select class="ps-select" data-pa-concept-density="1">
                                                        <option value="auto" ${cfg.conceptDensity === 'auto' ? 'selected' : ''}>Масштаб: По макету кнопки (Авто)</option>
                                                        <option value="max_almanac" ${(cfg.conceptDensity || 'max_almanac') === 'max_almanac' ? 'selected' : ''}>Масштаб: Богатый лист (максимум деталей)</option>
                                                        <option value="balanced" ${cfg.conceptDensity === 'balanced' ? 'selected' : ''}>Масштаб: Средний лист (баланс)</option>
                                                        <option value="focused" ${cfg.conceptDensity === 'focused' ? 'selected' : ''}>Масштаб: Крупный фокус (1-2 плана)</option>
                                                    </select>
                                                ` : ''}
                                                <div class="ps-seg ps-seg-2" style="width:100%">
                                                    ${CONCEPT_TEXT_MODE_OPTIONS.map((ct) => `
                                                        <button type="button" class="ps-seg-btn ${curTxtMode === ct.id ? 'ps-on' : ''}" data-pa="set-pop-ctxt" data-val="${esc(ct.id)}">${esc(ct.label)}</button>
                                                    `).join('')}
                                                </div>
                                            </div>

                                            <div class="pa-mode-field pa-has-sep">
                                                <div class="pa-mode-field-head">
                                                    <span class="pa-pop-lbl">Нумерация на листе:</span>
                                                    <button type="button" class="pa-q-btn ${isCnumHelpOn ? 'pa-on' : ''}" data-pa="toggle-pop-help" data-hid="pop_cnum" title="Подсказка о нумерации">${ICONS.help}</button>
                                                </div>
                                                <div class="ps-seg ps-seg-3" style="width:100%">
                                                    <button type="button" class="ps-seg-btn ${curNumMode === 'auto' ? 'ps-on' : ''}" data-pa="set-pop-cnum" data-val="auto">Нумерация: Авто</button>
                                                    <button type="button" class="ps-seg-btn ${curNumMode === 'no_numbers' ? 'ps-on' : ''}" data-pa="set-pop-cnum" data-val="no_numbers">Без нумерации</button>
                                                    <button type="button" class="ps-seg-btn ${curNumMode === 'numbered' ? 'ps-on' : ''}" data-pa="set-pop-cnum" data-val="numbered">С нумерацией</button>
                                                </div>
                                                ${isCnumHelpOn ? `
                                                    <div class="pa-q-box">
                                                        Управляет порядковыми номерами возле элементов концепт-арта. Нейросети нередко сами подписывают детали цифрами (<em>01, 02, 03</em>): режим <strong>«Без нумерации»</strong> полностью убирает цифры для чистого художественного листа, <strong>«С нумерацией»</strong> выстраивает аккуратный пронумерованный разбор, а <strong>«Авто»</strong> оставляет решение за ИИ.
                                                    </div>
                                                ` : ''}
                                            </div>

                                            <div class="pa-mode-field pa-has-sep">
                                                <div class="pa-mode-field-head">
                                                    <span class="pa-pop-lbl">Блоков на листе:</span>
                                                    <button type="button" class="pa-q-btn ${isCblkHelpOn ? 'pa-on' : ''}" data-pa="toggle-pop-help" data-hid="pop_cblk" title="Что такое блоки на концепт-арте">${ICONS.help}</button>
                                                </div>
                                                <div class="pa-mode-chips-row">
                                                    ${[0, 6, 12, 20, 30].map((n) => `
                                                        <button type="button" class="pa-count-btn ${curBlkCnt === n ? 'pa-on' : ''}" data-pa="set-pop-cblk" data-n="${n}">${n === 0 ? 'Авто' : n}</button>
                                                    `).join('')}
                                                    <input type="number" min="1" max="80" class="ps-in" data-pa-custom-cblk="1" value="${curBlkCnt > 0 ? curBlkCnt : ''}" placeholder="1-80" title="Желаемое число блоков на листе (1-80)" style="width:64px !important;height:34px !important;padding:0 6px !important;font-size:12.8px !important;text-align:center" />
                                                </div>
                                                ${isCblkHelpOn ? `
                                                    <div class="pa-q-box">
                                                        <strong>Блок</strong> — отдельная смысловая единица на листе концепт-арта: ракурс, деталь гардероба, предмет, эмоция, мини-сценка или информационная карточка. Параметр задаёт общую насыщенность иллюстрации деталями независимо от выбранной вёрстки. В режиме <strong>«Авто»</strong> ИИ сам подбирает гармоничное количество элементов под задумку.
                                                    </div>
                                                ` : ''}
                                            </div>

                                            ${buildMsgControlsHtml(true)}
                                        </div>
                                    </details>
                                `;
                            }

                            const sceneMsgSummary = curMsgCnt === 'all'
                                ? 'Читаем: все сообщения чата'
                                : (curMsgCnt === 0 ? '0 сообщ. (только анкеты героев)' : `Читаем из чата: ${curMsgCnt} сообщ.`);
                            return `
                                <details class="pa-mode-spoiler" data-pa-mode-spoiler="scene" ${runtime.modeSettingsOpenMesId === mesId ? 'open' : ''}>
                                    <summary>
                                        <span class="pa-mode-spoiler-lead">
                                            ${ICONS.sliders}
                                            <span class="pa-mode-spoiler-titles">
                                                <span class="pa-mode-spoiler-title">Сообщений чата</span>
                                                <span class="pa-mode-spoiler-sub" data-pa-mode-sub="1">${esc(sceneMsgSummary)}</span>
                                            </span>
                                        </span>
                                        <span class="pa-mode-spoiler-chev">${ICONS.chevDown}</span>
                                    </summary>
                                    <div class="pa-mode-spoiler-body">
                                        ${buildMsgControlsHtml(false)}
                                    </div>
                                </details>
                            `;
                        })()}

                        <textarea class="pa-idea-ta" id="pa-ref-ta-${mesId}" placeholder="${pending.kind === 'idea' ? 'Напиши свою идею для арта...' : pending.kind === 'portrait_custom' ? 'Опиши, какой портрет хочешь (ракурс, свет, настроение, поза, план — ИИ соберёт остальное)...' : (pending.sceneScope === 'off_plot' ? 'Опиши внесюжетную задумку (необязательно — в настройках выше можно выбрать сообщения чата для контекста)...' : 'Уточнение от себя (необязательно — можно сразу нажать Нарисовать)...')}">${esc(pending.refinement || '')}</textarea>

                        <button type="button" class="pa-go-btn" data-pa="confirm-run">
                            ${ICONS.spark}<span>Нарисовать</span>
                        </button>

                        <details class="pa-mini-addon" data-pa-main-addon="1" ${runtime.addonOpenMesId === mesId ? 'open' : ''}>
                            <summary>
                                <span>Доп. настройки (стиль, формат, чат, уточнялки)</span>
                                <span class="pa-addon-dot">${activeRefCount > 0 ? `уточнялок: ${activeRefCount}` : ''}</span>
                            </summary>
                            <div class="pa-mini-addon-body" style="display:flex;flex-direction:column;gap:8px">

                                ${(() => {
                                    const useNativeSdPop = isNativeStSdActive(cfg.imageSource || 'auto');
                                    const popBuckets = listImageExtensionBuckets();
                                    const popBucket = popBuckets.find((b) => (cfg.imageSource === 'auto' || cfg.imageSource === 'iig') ? b.enabled : b.key === cfg.imageSource) || popBuckets[0] || null;
                                    const popProfiles = Array.isArray(popBucket?.profiles) ? popBucket.profiles : [];
                                    const validProfId = (cfg.imageProfileId && popProfiles.some((p) => p.id === cfg.imageProfileId)) ? cfg.imageProfileId : '';
                                    const popAspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource || 'auto', validProfId);
                                    const rawAsp = pending.aspectRatio || cfg.imageAspectRatio || 'ai_auto';
                                    const curAsp = (rawAsp === 'ai_auto' || rawAsp === 'native')
                                        ? rawAsp
                                        : coerceAspectToSupported(rawAsp, popAspectInfo.supportedIds);
                                    const aspOptionsHtml = (Array.isArray(popAspectInfo.options) && popAspectInfo.options.length > 0)
                                        ? popAspectInfo.options.map((opt) => `<option value="${esc(opt.id)}" ${curAsp === opt.id ? 'selected' : ''}>Формат: ${esc(opt.studioLabelRu || opt.label || opt.id)}</option>`).join('')
                                        : popAspectInfo.supportedIds.map((id) => `<option value="${esc(id)}" ${curAsp === id ? 'selected' : ''}>Формат: ${esc(id)}</option>`).join('');
                                    const aspSelectHtml = `
                                        <select class="ps-select" data-pa-pop-aspect="1" title="Разрешение / формат кадра">
                                            <option value="ai_auto" ${curAsp === 'ai_auto' ? 'selected' : ''}>Формат: Авто (подберет ИИ)</option>
                                            <option value="native" ${curAsp === 'native' ? 'selected' : ''}>Формат: ${esc(popAspectInfo.studioNativeLabelRu || `Как в профиле (${popAspectInfo.inheritedSummaryRu || '1:1'})`)}</option>
                                            ${aspOptionsHtml}
                                        </select>
                                    `;
                                    if (useNativeSdPop) return aspSelectHtml;
                                    const popStyles = Array.isArray(popBucket?.styles) ? popBucket.styles : [];
                                    const profSelectHtml = popBucket ? `
                                        <select class="ps-select" data-pa-pop-profile="1" title="Профиль подключения SillyImages">
                                            <option value="" ${!validProfId ? 'selected' : ''}>Профиль: Активный (${esc(popBucket.activeProfileName || 'SillyImages')})</option>
                                            ${popProfiles.map((p) => `<option value="${esc(p.id)}" ${validProfId === p.id ? 'selected' : ''}>Профиль: ${esc(p.name || p.apiType)}${p.model ? ` · ${esc(p.model)}` : ''}</option>`).join('')}
                                        </select>
                                    ` : '';
                                    const popModelInfo = getAvailableModelsForImageProfile(cfg.imageSource || 'auto', validProfId);
                                    const isPopModelEditing = runtime.siModelManualOpenPopMesId === mesId;
                                    const modelRowHtml = (popBucket && popModelInfo.supported) ? (isPopModelEditing ? `
                                        <div style="display:flex;align-items:center;gap:6px;width:100%">
                                            <input type="text" class="ps-in" data-pa-pop-model-in="1" value="${esc(runtime.siModelManualDraftPop || popModelInfo.currentModel || '')}" placeholder="ID модели (например gpt-image-1)..." style="flex:1;min-width:0;height:34px !important" />
                                            <button type="button" class="pa-mini-btn pa-on" data-pa="save-pop-manual-model" style="height:34px;min-width:34px;justify-content:center;padding:0 9px;flex-shrink:0" title="Сохранить модель в профиль SillyImages">${ICONS.check}</button>
                                            <button type="button" class="pa-mini-btn" data-pa="cancel-pop-manual-model" style="height:34px;min-width:34px;justify-content:center;padding:0 8px;flex-shrink:0" title="Отмена">${ICONS.close}</button>
                                        </div>
                                    ` : `
                                        <div style="display:flex;align-items:center;gap:6px;width:100%">
                                            <select class="ps-select" data-pa-pop-model="1" style="flex:1;min-width:0" title="Модель генерации (синхронизируется с профилем SillyImages)">
                                                ${popModelInfo.models.length === 0 ? `<option value="">Модель: не выбрана (загрузите список или введите вручную)</option>` : ''}
                                                ${popModelInfo.models.map((m) => `<option value="${esc(m.id)}" ${popModelInfo.currentModel === m.id ? 'selected' : ''}>Модель: ${esc(m.label || m.id)}</option>`).join('')}
                                            </select>
                                            <button type="button" class="pa-mini-btn" data-pa="fetch-pop-models" style="height:34px;min-width:34px;justify-content:center;padding:0 8px;flex-shrink:0" title="Загрузить список моделей с API профиля" ${runtime.siModelsFetching ? 'disabled' : ''}>${runtime.siModelsFetching ? ICONS.spin : ICONS.refresh}</button>
                                            <button type="button" class="pa-mini-btn" data-pa="open-pop-manual-model" style="height:34px;min-width:34px;justify-content:center;padding:0 8px;flex-shrink:0" title="Ввести название модели вручную">${ICONS.pen}</button>
                                        </div>
                                    `) : '';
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
                                            ${modelRowHtml}
                                            ${styleSelectHtml}
                                            ${aspSelectHtml}
                                        </div>
                                    `;
                                })()}

                                <label class="pa-pop-check" style="display:flex;align-items:center;gap:8px;padding:7px 10px;width:100%;box-sizing:border-box;border-radius:8px;border:1px solid var(--pa-line-strong, rgba(160,160,160,0.28));background:var(--pa-field, rgba(128,128,128,0.08));cursor:pointer;user-select:none">
                                    <input type="checkbox" data-pa-pop-aineg="1" ${cfg.aiNegativePrompt ? 'checked' : ''} style="width:15px;height:15px;margin:0;flex-shrink:0;accent-color:var(--pa-accent);cursor:pointer" />
                                    <span style="font-size:11.8px;line-height:1.25;color:var(--pa-ink)">ИИ сам собирает негативный промпт</span>
                                </label>

                                <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center;width:100%">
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
                                    <button type="button" class="pa-q-btn ${runtime.popOpenHelpId === 'pop_refhelp' ? 'pa-on' : ''}" data-pa="toggle-pop-help" data-hid="pop_refhelp" title="Что такое промпт уточнения">${ICONS.help}</button>
                                </div>
                                ${runtime.popOpenHelpId === 'pop_refhelp' ? `
                                    <div class="pa-q-box">
                                        <strong>Промпт уточнения</strong> — постоянное правило режиссуры для Текстового ИИ (высший приоритет): ракурс, освещение, эпоха, атмосфера, подача или ограничения. Оно направляет именно сборку сцены, тогда как <strong>Стиль</strong> выше отвечает за художественную технику самого арт-генератора.
                                    </div>
                                ` : ''}
                            </div>
                        </details>

                        ${(['character', 'item', 'location', 'map'].includes(pending.kind) || (pending.customBtnId && ['concept', 'special'].includes(root.customButtons.find((x) => x.id === pending.customBtnId)?.buttonType || 'special'))) ? `
                            <div style="display:flex;flex-direction:column;gap:5px;width:100%">
                                <button type="button" class="pa-q-inline-btn ${runtime.popOpenHelpId === 'pop_conceptfill' ? 'pa-on' : ''}" data-pa="toggle-pop-help" data-hid="pop_conceptfill" style="align-self:flex-start">${ICONS.help}<span>Как заполнить концепт-арт</span></button>
                                ${runtime.popOpenHelpId === 'pop_conceptfill' ? `
                                    <div class="pa-q-box" style="display:flex;flex-direction:column;gap:5px">
                                        <div>Поле уточнения заполнять необязательно — можно оставить его пустым и сразу нажать <strong>«Нарисовать»</strong>, тогда ИИ сам соберёт концепт-лист по контексту и выбранному режиму.</div>
                                        <div>Если вы указали точное число блоков, при желании подскажите ИИ в двух словах формат наполнения: например, <em>«смысловые карточки, сценки и факты о герое»</em> или <em>«отдельные предметы гардероба и снаряжения»</em>.</div>
                                    </div>
                                ` : ''}
                            </div>
                        ` : ''}
                    </div>
                `}
            </div>
        ` : ''}

        ${busy ? renderNexusStyleStatusCard({
            stage: busy.stage || busy.text || 'Генерация иллюстрации',
            detail: busy.detail || '',
            startedAt: busy.startedAt,
            kind: busy.kind || 'llm',
            themeId: root.theme || 'dore',
            minimized: runtime.statusMinimized,
            stopAction: 'abort',
        }) : ''}

        ${errText ? `
            <div class="pa-inline-err">
                <span style="flex:1">${esc(errText)}</span>
                <div style="display:flex;gap:5px">
                    <button type="button" class="pa-mini-btn" data-pa="open-insp">Инспектор</button>
                    <button type="button" class="pa-mini-btn" data-pa="hide-err">${ICONS.close}</button>
                </div>
            </div>
        ` : ''}

        ${(activeGroup && !(busy && busy.creatingGroupId === activeGroup.id && (activeGroup.images || []).every((im) => !im.url && !im.error))) ? (() => {
            const normCtxMode = activeGroup.contextMode === 'text' ? 'text_only' : (activeGroup.contextMode || 'none');
            const photoSentToBot = normCtxMode === 'art_only' || normCtxMode === 'both';
            const storySentToBot = normCtxMode === 'text_only' || normCtxMode === 'both';
            const totalImgs = (activeGroup.images || []).length;
            return `
            <div class="pa-chat-group pa-book-illust">
                <div class="${(!activeGroup.isArtPlusStory && totalImgs > 1) ? 'pa-chat-images-multi' : 'pa-chat-images-1'}">
                    ${(activeGroup.images || []).map((im, sIdx) => {
                        const slotKey = `${activeGroup.id}:${sIdx}`;
                        const slotBusy = runtime.slotBusyKeys.has(slotKey);
                        const menuOpen = runtime.openSlotMenuKey === slotKey;
                        const editOpen = runtime.editingSlotPromptKey === slotKey;
                        const aiOpen = runtime.aiRefineSlotKey === slotKey;
                        const restyleOpen = runtime.restyleSlotKey === slotKey;
                        const storyEditOpen = runtime.openHiddenDescGroupId === slotKey;
                        const activePin = (root.pinnedContextArts || []).find((p) => p?.url && resolvePinnedArtUrl(p.url) === im.url && (p.remainingUses === -1 || p.remainingUses > 0));

                        const defaultShowUnderArt = Boolean(activeGroup.sceneScope === 'new_scene' || activeGroup.isArtPlusStory);
                        const showUnderArt = activeGroup.showCaptionUnderArt !== undefined
                            ? Boolean(activeGroup.showCaptionUnderArt)
                            : defaultShowUnderArt;
                        const editableDescText = String(
                            im.hiddenSlotDesc
                            || im.storyCaption
                            || (sIdx === 0 ? (activeGroup.hiddenDescription || '') : '')
                        ).trim();
                        const visibleStoryUnderArt = showUnderArt
                            ? String(im.storyCaption || (totalImgs === 1 ? (activeGroup.hiddenDescription || '') : '')).trim()
                            : '';

                        const manualDraftMap = (runtime.manualPromptDraftByKey ||= new Map());
                        const shownManualPrompt = manualDraftMap.has(slotKey) ? manualDraftMap.get(slotKey) : (im.prompt || '');
                        const shownManualNeg = String(im.negativePrompt || '').trim();
                        const manualPromptDrawerHtml = editOpen ? `
                            <div class="pa-slot-ai-drawer">
                                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                                    <span class="ps-sub">Английский промпт кадра #${sIdx + 1}:</span>
                                    <button type="button" class="pa-mini-btn" data-pa="copy-slot-prm" data-sidx="${sIdx}">${ICONS.copy}<span>${runtime.copiedPromptToastKey === slotKey ? 'Скопировано' : 'Копировать'}</span></button>
                                </div>
                                <textarea class="pa-idea-ta" data-slot-prm="${sIdx}" style="min-height:76px">${esc(shownManualPrompt)}</textarea>
                                ${shownManualNeg || cfg.aiNegativePrompt ? `
                                    <span class="ps-sub" style="margin-top:2px">Негативный промпт ИИ (кадр #${sIdx + 1}):</span>
                                    <textarea class="pa-idea-ta" data-slot-neg="${sIdx}" style="min-height:44px" placeholder="Необязательно: что исключить на этом кадре...">${esc(shownManualNeg)}</textarea>
                                ` : ''}
                                <button type="button" class="pa-go-btn" data-pa="regen-slot" data-sidx="${sIdx}" style="min-height:30px;font-size:11.8px">${ICONS.refresh}<span>Сохранить промпт и перерисовать</span></button>
                            </div>
                        ` : '';

                        const aiDrawerHtml = aiOpen ? `
                            <div class="pa-slot-ai-drawer">
                                <textarea class="pa-idea-ta" data-slot-aifeed="${sIdx}" style="min-height:56px" placeholder="Напиши ИИ, что пошло не так или что поменять...">${esc(runtime.aiRefineDraft)}</textarea>
                                <button type="button" class="pa-go-btn" data-pa="run-ai-slot" data-sidx="${sIdx}" style="min-height:30px;font-size:11.8px">${ICONS.spark}<span>Исправить с ИИ и перерисовать</span></button>
                            </div>
                        ` : '';

                        const restyleDraftMap = (runtime.restyleDraftByKey ||= new Map());
                        const useNativeSdRestyle = isNativeStSdActive(cfg.imageSource || 'auto');
                        const restyleBuckets = (restyleOpen && !useNativeSdRestyle) ? listImageExtensionBuckets() : [];
                        const restyleBucket = restyleBuckets.find((b) => (cfg.imageSource === 'auto' || cfg.imageSource === 'iig') ? b.enabled : b.key === cfg.imageSource) || restyleBuckets[0] || null;
                        const restyleStyles = Array.isArray(restyleBucket?.styles) ? restyleBucket.styles : [];
                        const defaultRestyleSel = (im.styleIdOverride === '__none__' && im.customStyleOverride)
                            ? '__custom__'
                            : (im.styleIdOverride !== undefined ? String(im.styleIdOverride) : String(cfg.imageStyleId || ''));
                        const defaultRestyleCustom = im.customStyleOverride !== undefined
                            ? String(im.customStyleOverride)
                            : (useNativeSdRestyle ? String(cfg.stSdCustomStyle || cfg.customStyleText || '') : '');
                        const savedRestyleDraft = restyleDraftMap.get(slotKey) || {
                            styleId: (!useNativeSdRestyle && restyleStyles.length === 0) ? '__custom__' : defaultRestyleSel,
                            customText: defaultRestyleCustom,
                            saveAsNew: false,
                        };
                        const actRestyleLbl = restyleBucket?.activeStyleName ? ` (${restyleBucket.activeStyleName})` : '';
                        const showCustomRestyleInput = useNativeSdRestyle || restyleStyles.length === 0 || savedRestyleDraft.styleId === '__custom__';
                        const restyleDrawerHtml = restyleOpen ? `
                            <div class="pa-slot-ai-drawer">
                                <span class="ps-sub">Новый стиль для готового промпта кадра #${sIdx + 1}:</span>
                                ${(!useNativeSdRestyle && restyleStyles.length > 0) ? `
                                    <select class="pa-wand-style-sel" data-slot-restyle-sel="${sIdx}" style="width:100%;height:33px;padding:0 9px">
                                        <option value="" ${savedRestyleDraft.styleId === '' ? 'selected' : ''}>Стиль: Активный${esc(actRestyleLbl)}</option>
                                        <option value="__none__" ${savedRestyleDraft.styleId === '__none__' ? 'selected' : ''}>Стиль: Без стиля</option>
                                        ${restyleStyles.map((st) => `<option value="${esc(st.id)}" ${savedRestyleDraft.styleId === st.id ? 'selected' : ''}>Стиль: ${esc(st.name)}</option>`).join('')}
                                        <option value="__custom__" ${savedRestyleDraft.styleId === '__custom__' ? 'selected' : ''}>Стиль: Вписать свой вручную...</option>
                                    </select>
                                ` : ''}
                                ${showCustomRestyleInput ? `
                                    <textarea class="pa-idea-ta" data-slot-restyle-custom="${sIdx}" style="min-height:52px" placeholder="${useNativeSdRestyle ? 'Теги или описание стиля для SD Таверны...' : 'Опиши желаемый стиль рисовки (лучше на английском)...'}">${esc(savedRestyleDraft.customText)}</textarea>
                                ` : ''}
                                <label style="display:flex;align-items:center;gap:8px;padding:6px 9px;border-radius:7px;border:1px solid var(--ps-line);background:rgba(128,128,128,0.06);cursor:pointer;user-select:none">
                                    <input type="checkbox" data-slot-restyle-copy="${sIdx}" ${savedRestyleDraft.saveAsNew ? 'checked' : ''} style="width:15px;height:15px;margin:0;flex-shrink:0;accent-color:var(--ps-accent);cursor:pointer" />
                                    <span style="font-size:11.8px;line-height:1.25;color:var(--ps-text)">Сохранить новым артом рядом</span>
                                </label>
                                <button type="button" class="pa-go-btn" data-pa="run-restyle-slot" data-sidx="${sIdx}" style="min-height:31px;font-size:11.9px">${ICONS.paletteSm}<span>Перерисовать в этом стиле</span></button>
                            </div>
                        ` : '';

                        const storyCapHtml = visibleStoryUnderArt ? `
                            <div class="pa-frame-story-cap">
                                ${activeGroup.sceneScope === 'new_scene' ? '<span class="pa-scope-tag">Развитие сюжета</span>' : (activeGroup.sceneScope === 'off_plot' ? '<span class="pa-scope-tag">Вне сюжета</span>' : '')}
                                ${(im.caption && im.caption !== activeGroup.title) ? `<span class="pa-frame-story-head">${esc(im.caption)}</span>` : ''}
                                <div class="pa-frame-story-body">${esc(visibleStoryUnderArt)}</div>
                            </div>
                        ` : '';

                        const isBatchRunningThisGroup = Boolean(busy && busy.creatingGroupId && busy.creatingGroupId === activeGroup.id);
                        if (slotBusy) {
                            // Never render a second duplicate progress bar while the top batch status card is already running for this group!
                            if (isBatchRunningThisGroup) return '';
                            const slotSt = runtime.slotStatusByKey.get(slotKey);
                            return `<div class="pa-slot-wrap">${renderNexusStyleStatusCard({
                                stage: slotSt?.stage || `Обновляем кадр #${sIdx + 1}`,
                                detail: slotSt?.detail || 'Ожидание ответа арт-генератора...',
                                startedAt: slotSt?.startedAt || Date.now(),
                                kind: slotSt?.kind || 'art',
                                themeId: root.theme || 'dore',
                                minimized: runtime.statusMinimized,
                                stopAction: 'abort-slot',
                                sIdx,
                            })}</div>`;
                        }
                        if (!im.url && !im.error && isBatchRunningThisGroup) {
                            return '';
                        }
                        if (im.error || !im.url) {
                            return `
                                <div class="pa-slot-wrap">
                                    <div class="pa-slot-failed">
                                        ${(groups.length > 1 && sIdx === 0) ? `
                                            <div class="pa-slot-failed-top">
                                                <div class="pa-inline-art-pager">
                                                    <button type="button" class="pa-mini-btn pa-sq-btn" data-pa="prev-grp" title="Предыдущий арт">${ICONS.left}</button>
                                                    <span class="pa-pager-lbl">Арт ${activeIdx + 1} из ${groups.length}</span>
                                                    <button type="button" class="pa-mini-btn pa-sq-btn" data-pa="next-grp" title="Следующий арт">${ICONS.right}</button>
                                                </div>
                                                <span class="ps-sub" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1;text-align:right">${esc(activeGroup.title || 'Иллюстрация')}</span>
                                            </div>
                                        ` : ''}
                                        <div class="pa-slot-err-msg"><strong>Арт #${sIdx + 1} не создался:</strong> ${esc(im.error || 'Ожидание рендера')}</div>
                                        <div class="pa-slot-failed-actions">
                                            <button type="button" class="pa-go-btn pa-failed-retry-btn" data-pa="regen-slot" data-sidx="${sIdx}">${ICONS.refresh}<span>Повторить</span></button>
                                            <button type="button" class="pa-mini-btn pa-failed-act-btn ${aiOpen ? 'pa-on' : ''}" data-pa="toggle-ai-slot" data-sidx="${sIdx}">${ICONS.spark}<span>Правка с ИИ</span></button>
                                            <button type="button" class="pa-mini-btn pa-failed-act-btn ${editOpen ? 'pa-on' : ''}" data-pa="edit-slot-prm" data-sidx="${sIdx}">${ICONS.pen}<span>Промпт</span></button>
                                            <button type="button" class="pa-mini-btn pa-failed-del-btn" data-pa="del-slot" data-sidx="${sIdx}" title="Удалить кадр">${ICONS.close}</button>
                                        </div>
                                    </div>
                                    ${manualPromptDrawerHtml}
                                    ${aiDrawerHtml}
                                </div>
                            `;
                        }
                        const frameNoPeople = activeGroup.allowCharacters === false;
                        const remUses = activePin ? Number(activePin.remainingUses) : 0;
                        const latestAutoCandidate = (!activePin && cfg.comicAutoContinuity === true)
                            ? findLatestChatArtForComicContinuity(null, root)
                            : null;
                        const isAutoComicStandby = Boolean(
                            !activePin
                            && !im.blockAutoContinuity
                            && cfg.comicAutoContinuity === true
                            && latestAutoCandidate?.url
                            && latestAutoCandidate.url === im.url
                        );

                        return `
                            <div class="pa-slot-wrap">
                                <div class="pa-book-media">
                                    <img src="${esc(im.url)}" data-pa-zoom="${esc(im.url)}" data-pa-ztitle="${esc(im.caption || activeGroup.title)}" alt="${esc(im.caption || '')}" loading="lazy" />
                                    ${(groups.length > 1 && safeArrowOp > 0) ? `
                                        <button type="button" class="pa-art-side-arrow pa-side-prev" data-pa="prev-grp" title="Предыдущий арт (${activeIdx + 1} из ${groups.length})">${ICONS.left}</button>
                                        <button type="button" class="pa-art-side-arrow pa-side-next" data-pa="next-grp" title="Следующий арт (${activeIdx + 1} из ${groups.length})">${ICONS.right}</button>
                                    ` : ''}
                                </div>
                                ${storyCapHtml}
                                <div class="pa-art-spoiler-bar ${menuOpen ? 'pa-on' : ''}">
                                    <button type="button" class="pa-art-spoiler-toggle" data-pa="toggle-slot-menu" data-sidx="${sIdx}">
                                        <span class="pa-art-spoiler-title">${groups.length > 1 ? `<span class="pa-pager-lbl">Арт ${activeIdx + 1} из ${groups.length}</span> · ` : ''}${esc(activeGroup.title || 'Иллюстрация')}${totalImgs > 1 ? ` · Кадр ${sIdx + 1}/${totalImgs}` : ''}</span>
                                        <span class="pa-art-spoiler-right">
                                            ${(photoSentToBot || storySentToBot) ? `<span class="pa-art-spoiler-eye" title="Видно ролевому Боту">${ICONS.eye}</span>` : ''}
                                            <span>Настройки</span>
                                            ${menuOpen ? ICONS.chevUp : ICONS.chevDown}
                                        </span>
                                    </button>
                                </div>
                                ${menuOpen ? `
                                    <div class="pa-book-drawer">
                                        <div class="pa-book-drawer-head">
                                            <div class="pa-drawer-pager" style="min-width:0;flex:1">
                                                ${groups.length > 1 ? `
                                                    <button type="button" class="pa-mini-btn pa-sq-btn" data-pa="prev-grp" title="Предыдущий арт">${ICONS.left}</button>
                                                    <span class="pa-pager-lbl">Арт ${activeIdx + 1} из ${groups.length}</span>
                                                    <button type="button" class="pa-mini-btn pa-sq-btn" data-pa="next-grp" title="Следующий арт">${ICONS.right}</button>
                                                ` : `<span class="ps-sub" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(activeGroup.title || 'Иллюстрация')}</span>`}
                                            </div>
                                            <div style="display:inline-flex;gap:6px;flex-shrink:0;align-items:center">
                                                <button type="button" class="pa-mini-btn" style="height:30px" data-pa="open-album">Альбом</button>
                                                <button type="button" class="pa-mini-btn" style="height:30px;${runtime.confirmDeleteGroupId === activeGroup.id ? 'border-color:#ef7b7b;color:#f5b5b5' : ''}" data-pa="del-grp">
                                                    ${ICONS.trash}<span>${runtime.confirmDeleteGroupId === activeGroup.id ? 'Точно?' : 'Удалить'}</span>
                                                </button>
                                            </div>
                                        </div>

                                        <div class="pa-drawer-grid-2">
                                            <button type="button" class="pa-mini-btn pa-grid-cell ${aiOpen ? 'pa-on' : ''}" data-pa="toggle-ai-slot" data-sidx="${sIdx}">${ICONS.spark}<span>Правка с ИИ</span></button>
                                            <button type="button" class="pa-mini-btn pa-grid-cell" data-pa="regen-slot" data-sidx="${sIdx}">${ICONS.refresh}<span>Перерисовать</span></button>
                                            <button type="button" class="pa-mini-btn pa-grid-cell pa-grid-span-2 ${restyleOpen ? 'pa-on' : ''}" data-pa="toggle-restyle-slot" data-sidx="${sIdx}">${ICONS.paletteSm}<span>Другой стиль</span></button>
                                            <button type="button" class="pa-mini-btn pa-grid-cell ${editOpen ? 'pa-on' : ''}" data-pa="edit-slot-prm" data-sidx="${sIdx}">${ICONS.pen}<span>Промпт арта</span></button>
                                            <button type="button" class="pa-mini-btn pa-grid-cell ${storyEditOpen ? 'pa-on' : ''}" data-pa="toggle-hidden-desc" data-sidx="${sIdx}"><span>Описание арта</span></button>
                                        </div>

                                        <div class="pa-drawer-grid-2">
                                            <button type="button" class="pa-mini-btn pa-grid-cell ${photoSentToBot ? 'pa-on' : ''}" data-pa="toggle-bot-photo">
                                                ${ICONS.eye}<span>Рисунок Боту: ${photoSentToBot ? 'Вкл' : 'Выкл'}</span>
                                            </button>
                                            <button type="button" class="pa-mini-btn pa-grid-cell ${storySentToBot ? 'pa-on' : ''}" data-pa="toggle-bot-story">
                                                <span>Описание Боту: ${storySentToBot ? 'Вкл' : 'Выкл'}</span>
                                            </button>
                                        </div>

                                        ${!frameNoPeople ? `
                                            <div class="pa-drawer-outfit-row ${(activePin || isAutoComicStandby) ? 'pa-timer-active' : ''}">
                                                <span class="pa-slot-timer-lbl">Образ в след. арт:</span>
                                                <select class="pa-wand-style-sel" data-pa-pin-sel="${sIdx}" style="flex:1;max-width:210px;height:32px">
                                                    <option value="off" ${(!activePin && !isAutoComicStandby) ? 'selected' : ''}>Выключено</option>
                                                    ${cfg.comicAutoContinuity === true ? `<option value="auto_comic" ${isAutoComicStandby ? 'selected' : ''}>Авто (1 раз в Комикс)</option>` : ''}
                                                    ${(activePin && remUses > 0 && ![1, 2, 3, 5].includes(remUses)) ? `<option value="${remUses}" selected>Активно: осталось ${remUses}</option>` : ''}
                                                    <option value="1" ${remUses === 1 ? 'selected' : ''}>${remUses === 1 ? 'Активно: на 1 арт' : 'На 1 следующий арт'}</option>
                                                    <option value="2" ${remUses === 2 ? 'selected' : ''}>${remUses === 2 ? 'Активно: осталось 2' : 'На 2 следующих арта'}</option>
                                                    <option value="3" ${remUses === 3 ? 'selected' : ''}>${remUses === 3 ? 'Активно: осталось 3' : 'На 3 следующих арта'}</option>
                                                    <option value="5" ${remUses === 5 ? 'selected' : ''}>${remUses === 5 ? 'Активно: осталось 5' : 'На 5 следующих артов'}</option>
                                                    <option value="-1" ${remUses === -1 ? 'selected' : ''}>Постоянно в этом чате</option>
                                                </select>
                                            </div>
                                        ` : ''}

                                        ${storyEditOpen ? `
                                            <div class="pa-slot-ai-drawer" style="padding:8px 0 2px;border-top:1px solid var(--ps-line)">
                                                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                                                    <span class="ps-sub">Описание и категория для Бота:</span>
                                                    <div style="display:inline-flex;gap:5px;align-items:center">
                                                        <button type="button" class="pa-mini-btn ${showUnderArt ? 'pa-on' : ''}" data-pa="toggle-under-art-cap" title="Показывать или скрывать этот текст под самим рисунком в ленте чата"><span>Под артом: ${showUnderArt ? 'Показано' : 'Скрыто'}</span></button>
                                                        <button type="button" class="pa-mini-btn" data-pa="copy-hidden-desc" data-sidx="${sIdx}">${ICONS.copy}<span>${runtime.copiedPromptToastKey === ('hdesc:' + activeGroup.id) ? 'Скопировано' : 'Копировать'}</span></button>
                                                    </div>
                                                </div>
                                                <input type="text" class="pa-wand-style-sel" data-group-hcat="${sIdx}" style="width:100%;height:31px;padding:0 9px" value="${esc(activeGroup.contextCategory || '')}" placeholder="Категория для ИИ (придумывается сама или впиши свою)..." />
                                                <textarea class="pa-idea-ta" data-group-hdesc="${sIdx}" style="min-height:88px" placeholder="Детали, символы, надписи или задел на будущее...">${esc(editableDescText)}</textarea>
                                                <button type="button" class="pa-go-btn" data-pa="save-hidden-desc" data-sidx="${sIdx}" style="min-height:32px;font-size:12.2px"><span>Сохранить описание</span></button>
                                            </div>
                                        ` : ''}
                                        ${manualPromptDrawerHtml}
                                        ${aiDrawerHtml}
                                        ${restyleDrawerHtml}
                                    </div>
                                ` : ''}
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
            `;
        })() : ''}
    `;

    host.querySelectorAll('[data-pa-zoom]').forEach((img) => {
        img.addEventListener('click', (e) => {
            e.stopPropagation();
            openZoom(img.dataset.paZoom, img.dataset.paZtitle);
        });
    });

    const syncPendingRefTa = () => {
        if (!pending) return;
        const ta = host.querySelector(`#pa-ref-ta-${mesId}`);
        if (ta) {
            pending.refinement = ta.value;
            saveRefinementDraft(mesId, ta.value);
        }
    };

    const refreshLiveModeSpoilerSub = () => {
        const subEl = host.querySelector('[data-pa-mode-sub="1"]');
        const spEl = host.querySelector('details.pa-mode-spoiler');
        if (!subEl || !spEl || !pending) return;
        const kindTag = spEl.dataset.paModeSpoiler || 'scene';
        const liveMsg = normalizeMessageCountSetting(pending.messageCount !== undefined ? pending.messageCount : (cfg.messageCount ?? 5));
        const msgShort = liveMsg === 'all' ? 'все сообщ.' : `${liveMsg} сообщ.`;
        if (kindTag === 'comic') {
            const cpObj = COMIC_PRESET_OPTIONS.find((cp) => cp.id === (cfg.comicPreset || 'auto'));
            subEl.textContent = [cpObj?.label || 'Авто', (cfg.comicDelivery || 'single_page') === 'art_plus_story' ? 'немой + текст' : 'с облачками', msgShort].join(' · ');
        } else if (kindTag === 'concept' || kindTag === 'special') {
            const densMap = { auto: 'Авто', max_almanac: 'Богатый лист', balanced: 'Средний лист', focused: 'Крупный фокус' };
            const numMap = { auto: '', no_numbers: 'без нум.', numbered: 'с нум.' };
            const parts = [];
            if (kindTag === 'concept') parts.push(densMap[cfg.conceptDensity || 'max_almanac'] || 'Богатый лист');
            parts.push((pending.conceptTextMode || cfg.conceptTextMode || 'none') === 'with_text' ? 'с текстом' : 'без текста');
            if (numMap[cfg.conceptNumbering || 'auto']) parts.push(numMap[cfg.conceptNumbering || 'auto']);
            const bc = Math.max(0, Math.min(80, Math.round(Number(cfg.conceptBlockCount) || 0)));
            if (bc > 0) parts.push(`${bc} бл.`);
            parts.push(msgShort);
            subEl.textContent = parts.join(' · ');
        } else {
            subEl.textContent = liveMsg === 'all'
                ? 'Читаем: все сообщения чата'
                : (liveMsg === 0 ? '0 сообщ. (только анкеты героев)' : `Читаем из чата: ${liveMsg} сообщ.`);
        }
    };

    const refTa = host.querySelector(`#pa-ref-ta-${mesId}`);
    if (refTa && pending) refTa.addEventListener('input', () => { pending.refinement = refTa.value; saveRefinementDraft(mesId, refTa.value); });

    const customArtCntIn = host.querySelector('[data-pa-custom-artcnt]');
    if (customArtCntIn) {
        customArtCntIn.addEventListener('click', (e) => e.stopPropagation());
        customArtCntIn.addEventListener('input', () => {
            const raw = String(customArtCntIn.value || '').trim();
            if (!raw) return;
            const v = Number(raw);
            if (Number.isFinite(v) && v >= 1) {
                const clamped = Math.max(1, Math.min(12, Math.round(v)));
                root.artCount = clamped;
                saveRootConfig();
                host.querySelectorAll('[data-pa="set-cnt"]').forEach((b) => {
                    b.classList.toggle('pa-on', Number(b.dataset.cnt) === clamped);
                });
                const hdrStrong = host.querySelector('.pa-refine-box strong');
                if (hdrStrong && pending) hdrStrong.textContent = `${pending.label} · ${clamped} фото`;
            }
        });
    }

    const customCblkIn = host.querySelector('[data-pa-custom-cblk]');
    if (customCblkIn) {
        customCblkIn.addEventListener('click', (e) => e.stopPropagation());
        customCblkIn.addEventListener('input', () => {
            const raw = String(customCblkIn.value || '').trim();
            const clamped = raw === '' ? 0 : Math.max(0, Math.min(80, Math.round(Number(raw) || 0)));
            cfg.conceptBlockCount = clamped;
            saveRootConfig();
            host.querySelectorAll('[data-pa="set-pop-cblk"]').forEach((b) => {
                b.classList.toggle('pa-on', Number(b.dataset.n) === clamped);
            });
            refreshLiveModeSpoilerSub();
        });
    }

    const customMcntIn = host.querySelector('[data-pa-custom-mcnt]');
    if (customMcntIn && pending) {
        customMcntIn.addEventListener('click', (e) => e.stopPropagation());
        customMcntIn.addEventListener('input', () => {
            const raw = String(customMcntIn.value || '').trim();
            if (raw === '') return;
            const v = Number(raw);
            if (Number.isFinite(v) && v >= 0) {
                const clamped = Math.max(0, Math.min(500, Math.round(v)));
                pending.messageCount = clamped;
                host.querySelectorAll('[data-pa="set-pop-mcnt"]').forEach((b) => {
                    b.classList.toggle('pa-on', b.dataset.n !== 'all' && Number(b.dataset.n) === clamped);
                });
                refreshLiveModeSpoilerSub();
            }
        });
    }

    const popAbPresetSel = host.querySelector('[data-pa-pop-abpreset]');
    if (popAbPresetSel) {
        popAbPresetSel.addEventListener('click', (e) => e.stopPropagation());
        popAbPresetSel.addEventListener('change', (e) => {
            e.stopPropagation();
            syncPendingRefTa();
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
            syncPendingRefTa();
            runtime.addonOpenMesId = mesId;
            runtime.siModelManualOpenPopMesId = null;
            cfg.imageProfileId = popProfileSel.value;
            const nextInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource || 'auto', cfg.imageProfileId);
            if (cfg.imageAspectRatio && cfg.imageAspectRatio !== 'ai_auto' && cfg.imageAspectRatio !== 'native') {
                cfg.imageAspectRatio = coerceAspectToSupported(cfg.imageAspectRatio, nextInfo.supportedIds);
            }
            if (pending?.aspectRatio && pending.aspectRatio !== 'ai_auto' && pending.aspectRatio !== 'native') {
                pending.aspectRatio = coerceAspectToSupported(pending.aspectRatio, nextInfo.supportedIds);
            }
            saveRootConfig();
            mountSingleBotMessage(mesEl);
            if (document.getElementById('pa-main-dialog')?.open) renderMainArtbookWindow();
        });
    }
    const applyModelSelectionAndSync = (nextModelVal) => {
        const clean = String(nextModelVal || '').trim();
        if (!clean) return false;
        const res = setSillyImagesProfileModel(clean, cfg.imageSource || 'auto', cfg.imageProfileId);
        if (!res.ok) {
            if (typeof toastr !== 'undefined') toastr.warning(res.reason || 'Не удалось обновить модель.');
            return false;
        }
        const nextInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource || 'auto', cfg.imageProfileId);
        if (cfg.imageAspectRatio && cfg.imageAspectRatio !== 'ai_auto' && cfg.imageAspectRatio !== 'native') {
            cfg.imageAspectRatio = coerceAspectToSupported(cfg.imageAspectRatio, nextInfo.supportedIds);
        }
        if (pending?.aspectRatio && pending.aspectRatio !== 'ai_auto' && pending.aspectRatio !== 'native') {
            pending.aspectRatio = coerceAspectToSupported(pending.aspectRatio, nextInfo.supportedIds);
        }
        saveRootConfig();
        return true;
    };
    const popModelSel = host.querySelector('[data-pa-pop-model]');
    if (popModelSel) {
        popModelSel.addEventListener('click', (e) => e.stopPropagation());
        popModelSel.addEventListener('change', (e) => {
            e.stopPropagation();
            syncPendingRefTa();
            runtime.addonOpenMesId = mesId;
            if (applyModelSelectionAndSync(popModelSel.value)) {
                mountSingleBotMessage(mesEl);
                if (document.getElementById('pa-main-dialog')?.open) renderMainArtbookWindow();
            }
        });
    }
    const popModelIn = host.querySelector('[data-pa-pop-model-in]');
    if (popModelIn) {
        popModelIn.addEventListener('click', (e) => e.stopPropagation());
        popModelIn.addEventListener('input', () => { runtime.siModelManualDraftPop = popModelIn.value; });
        popModelIn.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                syncPendingRefTa();
                runtime.addonOpenMesId = mesId;
                if (applyModelSelectionAndSync(popModelIn.value)) {
                    runtime.siModelManualOpenPopMesId = null;
                    mountSingleBotMessage(mesEl);
                    if (document.getElementById('pa-main-dialog')?.open) renderMainArtbookWindow();
                }
            } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                syncPendingRefTa();
                runtime.siModelManualOpenPopMesId = null;
                mountSingleBotMessage(mesEl);
            }
        });
    }
    const bindPopSel = (sel, fn) => {
        const el = host.querySelector(sel);
        if (!el) return;
        el.addEventListener('click', (e) => e.stopPropagation());
        el.addEventListener('change', (e) => { e.stopPropagation(); fn(el.value); });
    };
    bindPopSel('[data-pa-pop-style]', (v) => { cfg.imageStyleId = v; saveRootConfig(); });
    const popAiNegChk = host.querySelector('[data-pa-pop-aineg]');
    if (popAiNegChk) {
        popAiNegChk.addEventListener('click', (e) => e.stopPropagation());
        popAiNegChk.addEventListener('change', (e) => {
            e.stopPropagation();
            cfg.aiNegativePrompt = Boolean(popAiNegChk.checked);
            saveRootConfig();
        });
    }
    bindPopSel('[data-pa-pop-aspect]', (v) => {
        if (pending) {
            const ta = host.querySelector(`#pa-ref-ta-${mesId}`);
            if (ta) pending.refinement = ta.value;
            pending.aspectRatio = v;
        }
    });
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
            root.pinnedContextArts = (root.pinnedContextArts || []).filter((p) => resolvePinnedArtUrl(p.url) !== imgObj.url);
            if (rawVal === 'off' || rawVal === '0') {
                imgObj.blockAutoContinuity = true;
            } else if (rawVal === 'auto_comic') {
                imgObj.blockAutoContinuity = false;
                imgObj.sentAsRefCount = 0;
                root.consumedAutoRefUrls = (root.consumedAutoRefUrls || []).filter((u) => u !== imgObj.url && u !== compactArtRefKey(imgObj.url));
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
    bindPopSel('[data-pa-comic-deliv]', (v) => { syncPendingRefTa(); cfg.comicDelivery = v; saveRootConfig(); mountSingleBotMessage(mesEl); });
    bindPopSel('[data-pa-concept-density]', (v) => { syncPendingRefTa(); cfg.conceptDensity = v; saveRootConfig(); mountSingleBotMessage(mesEl); });
    bindPopSel('[data-pa-comic-preset]', (v) => { syncPendingRefTa(); cfg.comicPreset = v; saveRootConfig(); mountSingleBotMessage(mesEl); });
    const modeSpoilerDet = host.querySelector('details.pa-mode-spoiler');
    if (modeSpoilerDet) {
        modeSpoilerDet.addEventListener('toggle', () => { runtime.modeSettingsOpenMesId = modeSpoilerDet.open ? mesId : null; });
    }
    const addonDet = host.querySelector('details[data-pa-main-addon="1"]');
    if (addonDet) {
        addonDet.addEventListener('toggle', () => { runtime.addonOpenMesId = addonDet.open ? mesId : null; });
    }
    host.querySelectorAll('textarea[data-slot-aifeed]').forEach((ta) => {
        ta.addEventListener('input', () => { runtime.aiRefineDraft = ta.value; });
    });
    host.querySelectorAll('textarea[data-slot-prm]').forEach((ta) => {
        ta.addEventListener('input', () => {
            if (!activeGroup) return;
            const sIdx = Number(ta.dataset.slotPrm);
            (runtime.manualPromptDraftByKey ||= new Map()).set(`${activeGroup.id}:${sIdx}`, ta.value);
        });
    });
    const readOrInitRestyleDraft = (sIdx) => {
        const key = `${activeGroup.id}:${sIdx}`;
        const map = (runtime.restyleDraftByKey ||= new Map());
        if (!map.has(key)) {
            const im = activeGroup?.images?.[sIdx] || {};
            const useSd = isNativeStSdActive(cfg.imageSource || 'auto');
            const defSel = (im.styleIdOverride === '__none__' && im.customStyleOverride)
                ? '__custom__'
                : (im.styleIdOverride !== undefined ? String(im.styleIdOverride) : String(cfg.imageStyleId || ''));
            const defCustom = im.customStyleOverride !== undefined
                ? String(im.customStyleOverride)
                : (useSd ? String(cfg.stSdCustomStyle || cfg.customStyleText || '') : '');
            map.set(key, { styleId: defSel, customText: defCustom, saveAsNew: false });
        }
        return map.get(key);
    };
    host.querySelectorAll('select[data-slot-restyle-sel]').forEach((sel) => {
        sel.addEventListener('click', (e) => e.stopPropagation());
        sel.addEventListener('change', (e) => {
            e.stopPropagation();
            if (!activeGroup) return;
            const sIdx = Number(sel.dataset.slotRestyleSel);
            const draft = readOrInitRestyleDraft(sIdx);
            const prevCustom = draft.styleId === '__custom__';
            draft.styleId = sel.value;
            if ((draft.styleId === '__custom__') !== prevCustom) {
                mountSingleBotMessage(mesEl);
                if (draft.styleId === '__custom__') {
                    host.querySelector(`textarea[data-slot-restyle-custom="${sIdx}"]`)?.focus();
                }
            }
        });
    });
    host.querySelectorAll('textarea[data-slot-restyle-custom]').forEach((ta) => {
        ta.addEventListener('input', () => {
            if (!activeGroup) return;
            const sIdx = Number(ta.dataset.slotRestyleCustom);
            const draft = readOrInitRestyleDraft(sIdx);
            draft.customText = ta.value;
        });
    });
    host.querySelectorAll('input[data-slot-restyle-copy]').forEach((chk) => {
        chk.addEventListener('click', (e) => e.stopPropagation());
        chk.addEventListener('change', (e) => {
            e.stopPropagation();
            if (!activeGroup) return;
            const sIdx = Number(chk.dataset.slotRestyleCopy);
            const draft = readOrInitRestyleDraft(sIdx);
            draft.saveAsNew = Boolean(chk.checked);
        });
    });

    host.querySelectorAll('[data-pa]').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const act = btn.dataset.pa;

            if (act === 'toggle-pop') {
                runtime.openPopoverMesId = isPopOpen ? null : mesId;
                runtime.pendingAction = null;
                runtime.popOpenHelpId = '';
                renderAllChatMessages();
            } else if (act === 'toggle-pop-help') {
                syncPendingRefTa();
                const hid = btn.dataset.hid || '';
                runtime.popOpenHelpId = runtime.popOpenHelpId === hid ? '' : hid;
                mountSingleBotMessage(mesEl);
            } else if (act === 'fetch-pop-models') {
                if (runtime.siModelsFetching) return;
                syncPendingRefTa();
                runtime.addonOpenMesId = mesId;
                runtime.siModelsFetching = true;
                mountSingleBotMessage(mesEl);
                try {
                    const res = await fetchImageModelsForProfile(cfg.imageSource || 'auto', cfg.imageProfileId);
                    if (!res.ok) {
                        if (typeof toastr !== 'undefined') toastr.info(res.reason || 'Не удалось загрузить модели.');
                    } else if (typeof toastr !== 'undefined') {
                        toastr.success(`Загружено моделей: ${res.count}`);
                    }
                } catch (err) {
                    if (typeof toastr !== 'undefined') toastr.error(`Ошибка загрузки моделей: ${err?.message || err}`);
                } finally {
                    runtime.siModelsFetching = false;
                    mountSingleBotMessage(mesEl);
                    if (document.getElementById('pa-main-dialog')?.open) renderMainArtbookWindow();
                }
            } else if (act === 'open-pop-manual-model') {
                syncPendingRefTa();
                runtime.addonOpenMesId = mesId;
                const curInfo = getAvailableModelsForImageProfile(cfg.imageSource || 'auto', cfg.imageProfileId);
                runtime.siModelManualOpenPopMesId = mesId;
                runtime.siModelManualDraftPop = curInfo.currentModel || '';
                mountSingleBotMessage(mesEl);
                host.querySelector('[data-pa-pop-model-in]')?.focus();
            } else if (act === 'cancel-pop-manual-model') {
                syncPendingRefTa();
                runtime.addonOpenMesId = mesId;
                runtime.siModelManualOpenPopMesId = null;
                mountSingleBotMessage(mesEl);
            } else if (act === 'save-pop-manual-model') {
                syncPendingRefTa();
                runtime.addonOpenMesId = mesId;
                const val = host.querySelector('[data-pa-pop-model-in]')?.value ?? runtime.siModelManualDraftPop;
                if (applyModelSelectionAndSync(val)) {
                    runtime.siModelManualOpenPopMesId = null;
                    mountSingleBotMessage(mesEl);
                    if (document.getElementById('pa-main-dialog')?.open) renderMainArtbookWindow();
                }
            } else if (act === 'set-cnt') {
                syncPendingRefTa();
                root.artCount = Math.max(1, Math.min(12, Number(btn.dataset.cnt) || 1));
                saveRootConfig();
                mountSingleBotMessage(mesEl);
            } else if (act === 'set-pop-mcnt' && pending) {
                const ta = host.querySelector(`#pa-ref-ta-${mesId}`);
                if (ta) pending.refinement = ta.value;
                const rawN = btn.dataset.n;
                pending.messageCount = normalizeMessageCountSetting(rawN);
                mountSingleBotMessage(mesEl);
            } else if (act === 'cat-filter') {
                runtime.popoverCatFilter = btn.dataset.cid;
                mountSingleBotMessage(mesEl);
            } else if (act === 'pick') {
                const kind = btn.dataset.kind;
                const lbl = btn.dataset.lbl;
                const defaultCharsMode = btn.dataset.chars === '0' ? 'no' : 'auto';
                runtime.pendingAction = {
                    mesId,
                    kind,
                    customBtnId: '',
                    label: lbl,
                    charsMode: defaultCharsMode,
                    sceneScope: 'from_scene',
                    conceptTextMode: cfg.conceptTextMode || 'none',
                    aspectRatio: cfg.imageAspectRatio || 'ai_auto',
                    messageCount: resolveDefaultPlotMessageCount(cfg),
                    refinement: readSavedRefinementDraft(mesId),
                };
                mountSingleBotMessage(mesEl);
            } else if (act === 'pick-custom') {
                const cb = root.customButtons.find((x) => x.id === btn.dataset.cbid);
                if (!cb) return;
                const initScope = cb.defaultScope || 'from_scene';
                const cbCharsMode = cb.charsMode || (cb.allowCharacters === false ? 'no' : 'auto');
                const cbInitTextMode = cb.conceptTextMode === 'with_text'
                    ? 'with_text'
                    : cb.conceptTextMode === 'none'
                        ? 'none'
                        : customButtonHasTextLayout(cb)
                            ? 'with_text'
                            : (cfg.conceptTextMode || 'none');
                runtime.pendingAction = {
                    mesId,
                    kind: 'custom',
                    customBtnId: cb.id,
                    label: cb.name,
                    charsMode: cbCharsMode,
                    sceneScope: initScope,
                    conceptTextMode: cbInitTextMode,
                    aspectRatio: cfg.imageAspectRatio || 'ai_auto',
                    messageCount: initScope === 'off_plot' ? 0 : resolveDefaultPlotMessageCount(cfg),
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
                const prevScope = pending.sceneScope;
                const nextScope = btn.dataset.sc;
                pending.sceneScope = nextScope;
                if (nextScope === 'off_plot' && prevScope !== 'off_plot') {
                    pending.messageCount = 0;
                } else if (nextScope !== 'off_plot' && prevScope === 'off_plot' && pending.messageCount === 0) {
                    pending.messageCount = resolveDefaultPlotMessageCount(cfg);
                }
                mountSingleBotMessage(mesEl);
            } else if (act === 'set-pop-cnum' && pending) {
                const ta = host.querySelector(`#pa-ref-ta-${mesId}`);
                if (ta) pending.refinement = ta.value;
                cfg.conceptNumbering = btn.dataset.val || 'auto';
                saveRootConfig();
                mountSingleBotMessage(mesEl);
            } else if (act === 'set-pop-cblk' && pending) {
                const ta = host.querySelector(`#pa-ref-ta-${mesId}`);
                if (ta) pending.refinement = ta.value;
                cfg.conceptBlockCount = Math.max(0, Math.min(80, Math.round(Number(btn.dataset.n) || 0)));
                saveRootConfig();
                mountSingleBotMessage(mesEl);
            } else if (act === 'set-pop-ctxt' && pending) {
                const ta = host.querySelector(`#pa-ref-ta-${mesId}`);
                if (ta) pending.refinement = ta.value;
                pending.conceptTextMode = btn.dataset.val || 'none';
                cfg.conceptTextMode = pending.conceptTextMode;
                saveRootConfig();
                mountSingleBotMessage(mesEl);
            } else if (act === 'confirm-run' && pending) {
                const ta = host.querySelector(`#pa-ref-ta-${mesId}`);
                const refTxt = String(ta ? ta.value : pending.refinement || '').trim();
                if ((pending.kind === 'idea' || pending.kind === 'portrait_custom') && !refTxt) { ta?.focus(); return; }
                const cb = pending.customBtnId ? root.customButtons.find((x) => x.id === pending.customBtnId) : null;
                const chosenChars = pending.charsMode === 'no' ? false : (pending.charsMode === 'yes' ? true : 'auto');
                await runSceneGeneration({
                    mesId,
                    actionKind: pending.kind,
                    customButton: cb,
                    allowCharacters: chosenChars,
                    sceneScope: pending.sceneScope || 'from_scene',
                    conceptTextModeOverride: pending.conceptTextMode,
                    aspectRatioOverride: pending.aspectRatio,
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
            } else if (act === 'minimize-status') {
                runtime.statusMinimized = true;
                mountSingleBotMessage(mesEl);
            } else if (act === 'expand-status') {
                runtime.statusMinimized = false;
                mountSingleBotMessage(mesEl);
            } else if (act === 'abort') {
                const creatingGid = busy?.creatingGroupId || '';
                busy?.abortCtrl?.abort();
                if (creatingGid && Array.isArray(box?.groups)) {
                    const cg = box.groups.find((g) => g.id === creatingGid);
                    if (cg && (cg.images || []).every((im) => !im.url)) {
                        box.groups = box.groups.filter((g) => g.id !== creatingGid);
                        box.activeIndex = Math.max(0, Math.min(box.activeIndex || 0, Math.max(0, box.groups.length - 1)));
                        root.albumIndex = (root.albumIndex || []).filter((g) => g.id !== creatingGid);
                        saveRootConfig();
                        await saveChatIfSameSession();
                    }
                }
                const savedTxt = readSavedRefinementDraft(mesId);
                if (savedTxt) { runtime.openPopoverMesId = mesId; runtime.pendingAction = { mesId, kind: 'scene', customBtnId: '', label: 'Арт', charsMode: 'auto', sceneScope: 'from_scene', withStory: false, storyTouched: false, conceptTextMode: cfg.conceptTextMode || 'none', messageCount: cfg.messageCount ?? 5, refinement: savedTxt }; }
                runtime.busyByMesId.delete(mesId);
                mountSingleBotMessage(mesEl);
            } else if (act === 'abort-slot' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const key = `${activeGroup.id}:${sIdx}`;
                if (activeGroup.images?.[sIdx] && !activeGroup.images[sIdx].url && !activeGroup.images[sIdx].error) {
                    activeGroup.images[sIdx].error = 'Генерация остановлена пользователем.';
                }
                runtime.slotAbortByKey.get(key)?.abort();
                runtime.slotAbortByKey.delete(key);
                runtime.slotBusyKeys.delete(key);
                runtime.slotStatusByKey.delete(key);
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
                mountSingleBotMessage(mesEl);
                await saveChatIfSameSession();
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
                mountSingleBotMessage(mesEl);
                await saveChatIfSameSession();
            } else if (act === 'regen-slot' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                if (!activeGroup.images?.[sIdx]) {
                    mountSingleBotMessage(mesEl);
                    return;
                }
                const key = `${activeGroup.id}:${sIdx}`;
                const draftMap = (runtime.manualPromptDraftByKey ||= new Map());
                const prmTa = host.querySelector(`textarea[data-slot-prm="${sIdx}"]`);
                const negTa = host.querySelector(`textarea[data-slot-neg="${sIdx}"]`);
                const nextPrompt = prmTa
                    ? prmTa.value.trim()
                    : (draftMap.has(key) ? String(draftMap.get(key) || '').trim() : '');
                const nextNeg = negTa ? negTa.value.trim() : null;
                const promptChanged = Boolean((prmTa || draftMap.has(key)) && nextPrompt && nextPrompt !== activeGroup.images[sIdx].prompt);
                const negChanged = Boolean(nextNeg !== null && nextNeg !== String(activeGroup.images[sIdx].negativePrompt || '').trim());
                if ((prmTa || draftMap.has(key)) && nextPrompt) {
                    activeGroup.images[sIdx].prompt = nextPrompt;
                }
                if (nextNeg !== null) {
                    activeGroup.images[sIdx].negativePrompt = nextNeg;
                }
                draftMap.delete(key);
                runtime.editingSlotPromptKey = '';
                runtime.aiRefineSlotKey = '';
                runtime.restyleSlotKey = '';
                if (promptChanged || negChanged) {
                    void syncAlbumAndChatGroup(activeGroup.id, (g) => {
                        if (g.images?.[sIdx]) {
                            g.images[sIdx].prompt = activeGroup.images[sIdx].prompt;
                            g.images[sIdx].negativePrompt = activeGroup.images[sIdx].negativePrompt || '';
                        }
                    });
                }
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
            } else if (act === 'toggle-slot-menu' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const key = `${activeGroup.id}:${sIdx}`;
                const closing = runtime.openSlotMenuKey === key;
                runtime.openSlotMenuKey = closing ? '' : key;
                if (closing) {
                    runtime.editingSlotPromptKey = '';
                    runtime.openHiddenDescGroupId = '';
                    runtime.aiRefineSlotKey = '';
                    runtime.restyleSlotKey = '';
                }
                runtime.confirmDeleteGroupId = '';
                mountSingleBotMessage(mesEl);
            } else if (act === 'toggle-bot-photo' && activeGroup) {
                const cur = activeGroup.contextMode === 'text' ? 'text_only' : (activeGroup.contextMode || 'none');
                const photoOn = cur === 'art_only' || cur === 'both';
                const storyOn = cur === 'text_only' || cur === 'both';
                const nextMode = !photoOn ? (storyOn ? 'both' : 'art_only') : (storyOn ? 'text_only' : 'none');
                await syncAlbumAndChatGroup(activeGroup.id, (g) => { g.contextMode = nextMode; });
                mountSingleBotMessage(mesEl);
            } else if (act === 'toggle-bot-story' && activeGroup) {
                const cur = activeGroup.contextMode === 'text' ? 'text_only' : (activeGroup.contextMode || 'none');
                const photoOn = cur === 'art_only' || cur === 'both';
                const storyOn = cur === 'text_only' || cur === 'both';
                const nextMode = !storyOn ? (photoOn ? 'both' : 'text_only') : (photoOn ? 'art_only' : 'none');
                await syncAlbumAndChatGroup(activeGroup.id, (g) => { g.contextMode = nextMode; });
                mountSingleBotMessage(mesEl);
            } else if (act === 'toggle-ai-slot' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const key = `${activeGroup.id}:${sIdx}`;
                const opening = runtime.aiRefineSlotKey !== key;
                runtime.aiRefineSlotKey = opening ? key : '';
                runtime.editingSlotPromptKey = '';
                runtime.openHiddenDescGroupId = '';
                runtime.restyleSlotKey = '';
                if (opening && runtime.aiRefineSlotLastKey !== key) {
                    runtime.aiRefineDraft = '';
                    runtime.aiRefineSlotLastKey = key;
                }
                mountSingleBotMessage(mesEl);
                if (opening) host.querySelector(`textarea[data-slot-aifeed="${sIdx}"]`)?.focus();
            } else if (act === 'toggle-restyle-slot' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const key = `${activeGroup.id}:${sIdx}`;
                const opening = runtime.restyleSlotKey !== key;
                if (opening) {
                    await ensureLiveSillyImagesBridge();
                }
                runtime.restyleSlotKey = opening ? key : '';
                runtime.editingSlotPromptKey = '';
                runtime.openHiddenDescGroupId = '';
                runtime.aiRefineSlotKey = '';
                mountSingleBotMessage(mesEl);
            } else if (act === 'run-restyle-slot' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const srcSlot = activeGroup.images?.[sIdx];
                if (!srcSlot) {
                    mountSingleBotMessage(mesEl);
                    return;
                }
                const key = `${activeGroup.id}:${sIdx}`;
                const draft = readOrInitRestyleDraft(sIdx);
                const selEl = host.querySelector(`select[data-slot-restyle-sel="${sIdx}"]`);
                const customTa = host.querySelector(`textarea[data-slot-restyle-custom="${sIdx}"]`);
                const copyChk = host.querySelector(`input[data-slot-restyle-copy="${sIdx}"]`);
                const useSd = isNativeStSdActive(cfg.imageSource || 'auto');
                const chosenStyleId = selEl ? String(selEl.value) : String(draft.styleId || '');
                const chosenCustom = customTa ? customTa.value.trim() : String(draft.customText || '').trim();
                const saveAsNew = copyChk ? Boolean(copyChk.checked) : Boolean(draft.saveAsNew);
                if (!useSd && chosenStyleId === '__custom__' && !chosenCustom) {
                    customTa?.focus();
                    return;
                }

                let nextStyleIdOverride;
                let nextCustomStyleOverride;
                if (useSd) {
                    nextStyleIdOverride = undefined;
                    nextCustomStyleOverride = chosenCustom;
                } else if (!selEl || chosenStyleId === '__custom__') {
                    nextStyleIdOverride = '__none__';
                    nextCustomStyleOverride = chosenCustom;
                } else {
                    nextStyleIdOverride = chosenStyleId;
                    nextCustomStyleOverride = chosenStyleId === '__none__' ? '' : undefined;
                }

                const applyOverridesToSlot = (targetSlot) => {
                    if (nextStyleIdOverride === undefined) delete targetSlot.styleIdOverride;
                    else targetSlot.styleIdOverride = nextStyleIdOverride;
                    if (nextCustomStyleOverride === undefined) delete targetSlot.customStyleOverride;
                    else targetSlot.customStyleOverride = nextCustomStyleOverride;
                };

                (runtime.restyleDraftByKey ||= new Map()).delete(key);
                runtime.restyleSlotKey = '';
                runtime.editingSlotPromptKey = '';
                runtime.aiRefineSlotKey = '';
                runtime.openHiddenDescGroupId = '';

                if (saveAsNew && Array.isArray(box?.groups)) {
                    const startMeta = getActiveSessionMeta();
                    const clonedSlot = {
                        url: '',
                        caption: srcSlot.caption || activeGroup.title || 'Иллюстрация',
                        storyCaption: srcSlot.storyCaption || '',
                        prompt: srcSlot.prompt || '',
                        negativePrompt: srcSlot.negativePrompt || '',
                        charsInFrame: srcSlot.charsInFrame || 'auto',
                        aspectRatio: srcSlot.aspectRatio || '',
                        resolvedAspect: '',
                        matchContext: srcSlot.matchContext || '',
                        error: '',
                    };
                    if (srcSlot.hiddenSlotDesc) clonedSlot.hiddenSlotDesc = srcSlot.hiddenSlotDesc;
                    applyOverridesToSlot(clonedSlot);

                    const newGroup = {
                        id: `pag_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                        createdAt: Date.now(),
                        chatId: activeGroup.chatId || startMeta.chatId,
                        characterKey: activeGroup.characterKey || startMeta.characterKey,
                        characterName: activeGroup.characterName || startMeta.characterName || '',
                        mesId,
                        kind: activeGroup.kind || 'scene',
                        allowCharacters: activeGroup.allowCharacters !== false,
                        isComic: Boolean(activeGroup.isComic),
                        isTextless: Boolean(activeGroup.isTextless),
                        isArtPlusStory: Boolean(activeGroup.isArtPlusStory),
                        sceneScope: activeGroup.sceneScope || 'from_scene',
                        requestedAspectRatio: activeGroup.requestedAspectRatio || '',
                        title: activeGroup.title || 'Иллюстрация',
                        contextCategory: activeGroup.contextCategory || '',
                        hiddenDescription: String(clonedSlot.hiddenSlotDesc || clonedSlot.storyCaption || activeGroup.hiddenDescription || ''),
                        contextMode: 'none',
                        images: [clonedSlot],
                    };
                    if (activeGroup.showCaptionUnderArt !== undefined) {
                        newGroup.showCaptionUnderArt = Boolean(activeGroup.showCaptionUnderArt);
                    }
                    const insertIdx = Math.min(box.groups.length, Math.max(0, activeIdx + 1));
                    box.groups.splice(insertIdx, 0, newGroup);
                    box.activeIndex = insertIdx;
                    runtime.openSlotMenuKey = '';
                    await saveChatIfSameSession(startMeta.chatId);
                    root.albumIndex.unshift(sanitizeGroupRecordForSettingsDiet(JSON.parse(JSON.stringify(newGroup))));
                    if (root.albumIndex.length > 300) root.albumIndex.length = 300;
                    saveRootConfig();
                    await generateSingleSlotInGroup(mesId, newGroup.id, 0, null, { consumePinsOnSuccess: true });
                } else {
                    applyOverridesToSlot(srcSlot);
                    await syncAlbumAndChatGroup(activeGroup.id, (g) => {
                        if (g.images?.[sIdx]) applyOverridesToSlot(g.images[sIdx]);
                    });
                    await generateSingleSlotInGroup(mesId, activeGroup.id, sIdx, null, { consumePinsOnSuccess: true });
                }
            } else if (act === 'run-ai-slot' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const feedTa = host.querySelector(`textarea[data-slot-aifeed="${sIdx}"]`);
                const feed = String(feedTa ? feedTa.value : runtime.aiRefineDraft).trim();
                if (!feed) { feedTa?.focus(); return; }
                await refineSlotPromptWithAiAndRegen(mesId, activeGroup.id, sIdx, feed);
            } else if (act === 'toggle-hidden-desc' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const key = `${activeGroup.id}:${sIdx}`;
                runtime.openHiddenDescGroupId = runtime.openHiddenDescGroupId === key ? '' : key;
                runtime.editingSlotPromptKey = '';
                runtime.aiRefineSlotKey = '';
                runtime.restyleSlotKey = '';
                mountSingleBotMessage(mesEl);
            } else if (act === 'copy-hidden-desc' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const ta = host.querySelector(`textarea[data-group-hdesc="${sIdx}"]`);
                const fallbackStory = activeGroup.images?.[sIdx]?.storyCaption || activeGroup.hiddenDescription || '';
                const txt = ta ? ta.value : fallbackStory;
                if (await copyTextSafe(txt)) {
                    const tKey = 'hdesc:' + activeGroup.id;
                    runtime.copiedPromptToastKey = tKey;
                    mountSingleBotMessage(mesEl);
                    setTimeout(() => { if (runtime.copiedPromptToastKey === tKey) { runtime.copiedPromptToastKey = ''; rerenderMessageHost(mesId); } }, 1800);
                }
            } else if (act === 'toggle-under-art-cap' && activeGroup) {
                const defaultShow = Boolean(activeGroup.sceneScope === 'new_scene' || activeGroup.isArtPlusStory);
                const curShow = activeGroup.showCaptionUnderArt !== undefined
                    ? Boolean(activeGroup.showCaptionUnderArt)
                    : defaultShow;
                const nextShow = !curShow;
                activeGroup.showCaptionUnderArt = nextShow;
                await syncAlbumAndChatGroup(activeGroup.id, (g) => {
                    g.showCaptionUnderArt = nextShow;
                });
                mountSingleBotMessage(mesEl);
            } else if (act === 'save-hidden-desc' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const ta = host.querySelector(`textarea[data-group-hdesc="${sIdx}"]`);
                const catIn = host.querySelector(`input[data-group-hcat="${sIdx}"]`);
                if (catIn) {
                    activeGroup.contextCategory = catIn.value.trim();
                }
                if (ta) {
                    const cleanVal = ta.value.trim();
                    const defaultShow = Boolean(activeGroup.sceneScope === 'new_scene' || activeGroup.isArtPlusStory);
                    const curShow = activeGroup.showCaptionUnderArt !== undefined
                        ? Boolean(activeGroup.showCaptionUnderArt)
                        : defaultShow;
                    if (activeGroup.images?.[sIdx]) {
                        activeGroup.images[sIdx].hiddenSlotDesc = cleanVal;
                        activeGroup.images[sIdx].storyCaption = curShow ? cleanVal : '';
                    }
                    const mergedStories = (activeGroup.images || [])
                        .map((im) => String(im?.hiddenSlotDesc || im?.storyCaption || '').trim())
                        .filter(Boolean)
                        .join('\n\n');
                    activeGroup.hiddenDescription = mergedStories || cleanVal;
                    await syncAlbumAndChatGroup(activeGroup.id, (g) => {
                        if (catIn) g.contextCategory = activeGroup.contextCategory;
                        if (g.images?.[sIdx]) {
                            g.images[sIdx].hiddenSlotDesc = cleanVal;
                            g.images[sIdx].storyCaption = curShow ? cleanVal : '';
                        }
                        g.hiddenDescription = activeGroup.hiddenDescription;
                    });
                }
                runtime.openHiddenDescGroupId = '';
                mountSingleBotMessage(mesEl);
            } else if (act === 'edit-slot-prm' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const key = `${activeGroup.id}:${sIdx}`;
                const opening = runtime.editingSlotPromptKey !== key;
                runtime.editingSlotPromptKey = opening ? key : '';
                runtime.openHiddenDescGroupId = '';
                runtime.aiRefineSlotKey = '';
                runtime.restyleSlotKey = '';
                mountSingleBotMessage(mesEl);
                if (opening) host.querySelector(`textarea[data-slot-prm="${sIdx}"]`)?.focus();
            } else if (act === 'del-slot' && activeGroup) {
                const sIdx = Number(btn.dataset.sidx);
                const key = `${activeGroup.id}:${sIdx}`;
                runtime.slotAbortByKey.get(key)?.abort();
                runtime.slotAbortByKey.delete(key);
                runtime.slotBusyKeys.delete(key);
                runtime.slotStatusByKey.delete(key);
                (runtime.manualPromptDraftByKey ||= new Map()).delete(key);
                (runtime.restyleDraftByKey ||= new Map()).delete(key);
                runtime.editingSlotPromptKey = '';
                runtime.aiRefineSlotKey = '';
                runtime.restyleSlotKey = '';
                runtime.openHiddenDescGroupId = '';
                runtime.openSlotMenuKey = '';
                if (sIdx >= 0 && sIdx < activeGroup.images.length) {
                    activeGroup.images.splice(sIdx, 1);
                }
                if (activeGroup.images.length === 0) {
                    const delId = activeGroup.id;
                    if (Array.isArray(box?.groups)) {
                        box.groups = box.groups.filter((g) => g.id !== delId);
                        box.activeIndex = Math.max(0, Math.min(box.activeIndex || 0, Math.max(0, box.groups.length - 1)));
                    }
                    mountSingleBotMessage(mesEl);
                    await deleteGroupEverywhere(delId);
                    renderAllChatMessages();
                } else {
                    mountSingleBotMessage(mesEl);
                    await saveChatIfSameSession();
                    await syncAlbumAndChatGroup(activeGroup.id, (g) => {
                        g.images = sanitizeGroupRecordForSettingsDiet(activeGroup).images;
                    });
                }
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

function renderPickedReferencesTrayHtml(pickedUids, fullCatalog) {
    const cleanUids = Array.isArray(pickedUids) ? pickedUids : [];
    const byUid = new Map((Array.isArray(fullCatalog) ? fullCatalog : []).map((r) => [r.uid, r]));
    const resolved = cleanUids.map((u) => byUid.get(u)).filter(Boolean);
    if (resolved.length === 0) {
        return `<div class="ps-sub" style="padding:2px 0">Пока не выбран ни один дополнительный референс.</div>`;
    }
    return `
        <div class="ps-sub" style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <span>Позиции выбранных референсов (${resolved.length}):</span>
            <button type="button" class="pa-mini-btn" data-ps="refs-none">Очистить всё</button>
        </div>
        <div class="ps-picked-list">
            ${resolved.map((r, idx) => {
                const th = safeThumbSrc(r.imagePath);
                return `
                    <div class="ps-picked-row">
                        <span class="ps-picked-num">${idx + 1}</span>
                        <div class="ps-picked-mini">${th ? `<img src="${esc(th)}" alt="Ref" />` : ''}</div>
                        <div style="min-width:0">
                            <div style="font-size:11.8px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.name)}</div>
                            <div class="ps-sub" style="font-size:10.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.bookName || 'SillyImages')}</div>
                        </div>
                        <div style="display:inline-flex;gap:3px;align-items:center">
                            <button type="button" class="pa-mini-btn pa-sq-btn" data-ps="move-picked-ref" data-uid="${esc(r.uid)}" data-dir="-1" ${idx === 0 ? 'disabled style="opacity:0.35"' : ''} title="Выше">${ICONS.chevUp}</button>
                            <button type="button" class="pa-mini-btn pa-sq-btn" data-ps="move-picked-ref" data-uid="${esc(r.uid)}" data-dir="1" ${idx === resolved.length - 1 ? 'disabled style="opacity:0.35"' : ''} title="Ниже">${ICONS.chevDown}</button>
                            <button type="button" class="pa-mini-btn pa-sq-btn" data-ps="remove-picked-ref" data-uid="${esc(r.uid)}" title="Убрать">${ICONS.close}</button>
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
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
    const activeRefsCount = getActiveRefiningPromptTexts(root).length;
    const charOn = cfg.sendCharAvatar !== false;
    const userOn = cfg.sendUserAvatar !== false;
    const heroPhotosLbl = (charOn && userOn) ? 'Фото Персонажа и Персоны' : (charOn ? 'Фото Персонажа' : (userOn ? 'Фото Персоны' : 'Без фото героев'));
    const activePinsCnt = (root.pinnedContextArts || []).filter((p) => p?.url && (p.remainingUses === -1 || Number(p.remainingUses) > 0)).length;
    const autoArtLbl = cfg.comicAutoContinuity === true ? 'Одежда: Авто 1 раз' : 'Одежда: вручную';
    const densityShort = ({ auto: 'Авто', max_almanac: 'Богатая мозаика', balanced: 'Средний лист', focused: 'Крупный фокус' }[cfg.conceptDensity || 'max_almanac'] || 'Богатая мозаика');
    const homeModelInfo = getActiveImageModelReferenceInfo(cfg.imageSource || 'auto', cfg.imageProfileId);
    const homeModelBadge = homeModelInfo.model ? `${homeModelInfo.model} · ` : '';

    return `
        <div class="ps-page-head" style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <h1 class="ps-h1" style="margin:0">Карманный Артбук</h1>
            ${renderHelpBtn(root, 'home_intro')}
        </div>
        ${renderHelpBox(root, 'home_intro', 'Пройдите шаги 1 -> 2 -> 3 один раз для настройки своего пресета — дальше в чате достаточно просто нажимать «Арт -> Нарисовать». Технические логи запросов находятся по кнопке [ >_ ] в правом верхнем углу.')}

        <div class="ps-group">
            <div class="ps-group-label">1. Настройка по шагам</div>
            <div class="ps-list">
                <button type="button" class="ps-row" data-ps="sub" data-sub="transport">
                    <div class="ps-row-ico">${ICONS.sliders}</div>
                    <div class="ps-row-text">
                        <div class="ps-row-title">Шаг 1. Текстовый ИИ (сборщик промпта)</div>
                        <div class="ps-row-sub">${cfg.transportMode === 'json_schema' ? 'Напрямую без пресета' : 'Через мой пресет Таверны'} · Стриминг: ${cfg.enableStreaming !== false ? 'Вкл' : 'Выкл'}</div>
                    </div>
                    <span class="ps-row-chev">${ICONS.right}</span>
                </button>

                <button type="button" class="ps-row" data-ps="sub" data-sub="art_memory">
                    <div class="ps-row-ico">${ICONS.layers}</div>
                    <div class="ps-row-text">
                        <div class="ps-row-title">Шаг 2. Память и контекст чата</div>
                        <div class="ps-row-sub">История: ${formatMessageCountLabel(cfg.messageCount)}</div>
                    </div>
                    <span class="ps-row-chev">${ICONS.right}</span>
                </button>

                <button type="button" class="ps-row" data-ps="sub" data-sub="art_workshop">
                    <div class="ps-row-ico">${ICONS.brush}</div>
                    <div class="ps-row-text">
                        <div class="ps-row-title">Шаг 3. Арт-генератор, Стиль и Референсы</div>
                        <div class="ps-row-sub">${esc(homeModelBadge)}${heroPhotosLbl} · ${autoArtLbl}${activePinsCnt > 0 ? ` (закреплено: ${activePinsCnt})` : ''}</div>
                    </div>
                    <span class="ps-row-chev">${ICONS.right}</span>
                </button>
            </div>
        </div>

        <div class="ps-group">
            <div class="ps-group-label">2. Жанры, свои кнопки и уточнения</div>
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
                        <div class="ps-row-sub">Создано кнопок: ${root.customButtons.length}</div>
                    </div>
                    <span class="ps-row-chev">${ICONS.right}</span>
                </button>

                <button type="button" class="ps-row" data-ps="sub" data-sub="refining">
                    <div class="ps-row-ico">${ICONS.spark}</div>
                    <div class="ps-row-text">
                        <div class="ps-row-title">Промпты уточнения</div>
                        <div class="ps-row-sub">Включено: ${activeRefsCount} из ${root.refiningPrompts.length}</div>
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
        <div class="ps-sub-head">
            <button type="button" class="ps-back-btn" data-ps="back-home">${ICONS.left}<span>На главный экран</span></button>
            <span class="ps-sub">${esc(profInfo.label)}</span>
        </div>
        <h2 class="ps-h1" style="margin:0 0 4px">${esc(title)}</h2>
    `;

    if (sub === 'preset_mode') {
        const isChatMode = profInfo.mode === 'chat';
        return `
            ${backHeader('Мои пресеты настроек')}
            <div class="ps-card">
                <div class="ps-card-title">
                    <span>Где сохранять настройки</span>
                    ${renderHelpBtn(root, 'h_pmode')}
                </div>
                ${renderHelpBox(root, 'h_pmode', 'Общий пресет работает сразу во всех ваших чатах, а «Только для этого чата» позволяет задать отдельный стиль рисовки под конкретную ролевую историю.')}
                <div class="ps-seg ps-seg-2">
                    <button type="button" class="ps-seg-btn ${!isChatMode ? 'ps-on' : ''}" data-ps="set-prof-mode" data-pm="preset">Общий пресет</button>
                    <button type="button" class="ps-seg-btn ${isChatMode ? 'ps-on' : ''}" data-ps="set-prof-mode" data-pm="chat" ${!meta.chatId ? 'disabled' : ''}>Только для этого чата</button>
                </div>
            </div>

            <div class="ps-card">
                <div class="ps-card-title">Список пресетов (${root.presets.length})</div>
                <div style="display:flex;flex-direction:column;gap:6px">
                    ${root.presets.map((p) => `
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:8px;border:1px solid ${(!isChatMode && root.activePresetId === p.id) ? 'var(--ps-accent)' : 'var(--ps-line-strong)'};background:var(--ps-field)">
                            <button type="button" style="background:none;border:none;color:var(--ps-text);font-weight:650;text-align:left;flex:1;cursor:pointer" data-ps="pick-preset" data-pid="${esc(p.id)}">
                                ${esc(p.name)}${(!isChatMode && root.activePresetId === p.id) ? ' (выбран)' : ''}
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
        const curEffort = cfg.reasoningEffort || 'auto';
        const streamOn = cfg.enableStreaming !== false;

        return `
            ${backHeader('Шаг 1. Текстовый ИИ (сборщик промпта)')}
            <div class="ps-card">
                <div class="ps-card-title">
                    <span>Как ИИ пишет промпт картинки</span>
                    ${renderHelpBtn(root, 'h_trans')}
                </div>
                ${renderHelpBox(root, 'h_trans', '«Через мой пресет Таверны» работает вместе с вашим обычным ролевым пресетом. «Напрямую без пресета» отправляет отдельный чистый запрос.')}
                <div class="ps-seg ps-seg-2">
                    <button type="button" class="ps-seg-btn ${cfg.transportMode !== 'json_schema' ? 'ps-on' : ''}" data-ps="set-trans" data-val="prefill_user_msg">Через мой пресет Таверны</button>
                    <button type="button" class="ps-seg-btn ${cfg.transportMode === 'json_schema' ? 'ps-on' : ''}" data-ps="set-trans" data-val="json_schema">Напрямую без пресета</button>
                </div>

                <label class="ps-check-row" style="margin-top:6px;padding:8px 10px">
                    <input type="checkbox" id="ps-ext-stream-chk" ${streamOn ? 'checked' : ''} />
                    <div style="display:flex;flex-direction:column;gap:2px">
                        <span class="ps-check-title">Потоковый ответ ИИ (стриминг)</span>
                        <span style="font-size:11px;color:var(--ps-muted)">Отдельная галочка только для Артбука (настройку чата Таверны не меняет). Работает в обоих режимах.</span>
                    </div>
                </label>

                <div class="ps-card-title" style="margin-top:4px">
                    <span>Размышления ИИ</span>
                    ${renderHelpBtn(root, 'h_effort')}
                </div>
                ${renderHelpBox(root, 'h_effort', 'Оставляйте «Авто» или ниже — так промпт пишется быстрее и экономнее по токенам.')}
                <div class="ps-effort-grid">
                    ${REASONING_EFFORT_OPTIONS.map((opt) => `
                        <button type="button" class="ps-chip ${curEffort === opt.id ? 'ps-on' : ''}" data-ps="set-effort" data-ef="${opt.id}">${opt.label}</button>
                    `).join('')}
                </div>
            </div>
        `;
    }

    if (sub === 'art_memory') {
        const curDefCtx = cfg.defaultContextMode || 'auto';
        const curMsgCnt = normalizeMessageCountSetting(cfg.messageCount ?? 5);
        const uOn = cfg.sendUserDef !== false;
        const cOn = cfg.sendCharDef !== false;
        const sOn = cfg.sendScenarioDef !== false;
        const lOn = cfg.sendLorebooksDef !== false;
        const sentCnt = [uOn, cOn, sOn, lOn].filter(Boolean).length;

        return `
            ${backHeader('Шаг 2. Память и контекст чата')}
            <div class="ps-card">
                <div class="ps-card-title">
                    <span>1. Сколько сообщений чата читать</span>
                    <span style="display:inline-flex;align-items:center;gap:6px">
                        <span style="color:var(--ps-accent);font-size:12px" id="ps-mcnt-live-lbl">${formatMessageCountLabel(curMsgCnt)}</span>
                        ${renderHelpBtn(root, 'h_mcnt')}
                    </span>
                </div>
                ${renderHelpBox(root, 'h_mcnt', 'Сколько последних сообщений ролевого чата прочитает Текстовый ИИ, чтобы узнать текущую сцену, позу, одежду и обстановку. Значение 0 вообще не отправляет историю чата (только анкеты героев).')}
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                    <div class="ps-chips" style="flex:1">
                        ${[0, 1, 3, 5, 10, 15, 25, 50, 'all'].map((n) => `
                            <button type="button" class="ps-chip ${curMsgCnt === n ? 'ps-on' : ''}" data-ps="set-mcnt" data-n="${n}">${n === 'all' ? 'Все' : n}</button>
                        `).join('')}
                    </div>
                    <input type="number" min="0" max="500" class="ps-in" id="ps-mcnt-custom" value="${typeof curMsgCnt === 'number' ? curMsgCnt : ''}" placeholder="0-500" style="width:76px !important" />
                </div>

                <details class="pa-mini-addon" style="margin-top:2px">
                    <summary>
                        <span>Что из анкет мира видит ИИ</span>
                        <span class="pa-addon-dot">${sentCnt} из 4</span>
                    </summary>
                    <div class="pa-mini-addon-body" style="display:flex;flex-direction:column;gap:6px">
                        <label class="ps-check-row" style="padding:7px 9px">
                            <input type="checkbox" id="ps-send-udef-chk" ${uOn ? 'checked' : ''} />
                            <span class="ps-check-title">Анкета моей Персоны</span>
                        </label>
                        <label class="ps-check-row" style="padding:7px 9px">
                            <input type="checkbox" id="ps-send-cdef-chk" ${cOn ? 'checked' : ''} />
                            <span class="ps-check-title">Анкета Персонажа</span>
                        </label>
                        <label class="ps-check-row" style="padding:7px 9px">
                            <input type="checkbox" id="ps-send-sdef-chk" ${sOn ? 'checked' : ''} />
                            <span class="ps-check-title">Описание сценария</span>
                        </label>
                        <label class="ps-check-row" style="padding:7px 9px">
                            <input type="checkbox" id="ps-send-ldef-chk" ${lOn ? 'checked' : ''} />
                            <span class="ps-check-title">Лорбуки мира</span>
                        </label>
                    </div>
                </details>
            </div>

            <div class="ps-card">
                <div class="ps-card-title">
                    <span>2. Что знает ролевой Бот в истории чата</span>
                    ${renderHelpBtn(root, 'h_botmem')}
                </div>
                ${renderHelpBox(root, 'h_botmem', 'В режиме «Авто» обычные рисунки из сцены скрыты от Бота и не тратят токены, а «Развитие сюжета» передает Боту новый сюжетный блок. На любом рисунке можно в 1 нажатие включить «Рисунок Боту» или «Описание Боту».')}
                <select class="ps-select" id="ps-defctx-sel">
                    <option value="auto" ${(curDefCtx === 'auto' || curDefCtx === 'text_only') ? 'selected' : ''}>Авто (Из сцены — скрыто, Развитие сюжета — в чате)</option>
                    <option value="art_only" ${(curDefCtx === 'art_only' || curDefCtx === 'both') ? 'selected' : ''}>Всегда показывать само фото Боту (Vision)</option>
                    <option value="none" ${curDefCtx === 'none' ? 'selected' : ''}>Всегда скрыто от Бота (0 токенов)</option>
                </select>
            </div>
        `;
    }

    if (sub === 'art_workshop') {
        const buckets = listImageExtensionBuckets();
        const usingNativeSd = isNativeStSdActive(cfg.imageSource || 'auto');
        const activeBucket = buckets.find((b) => (cfg.imageSource === 'auto' || cfg.imageSource === 'iig') ? b.enabled : b.key === cfg.imageSource) || buckets[0] || null;
        const profiles = Array.isArray(activeBucket?.profiles) ? activeBucket.profiles : [];
        const validProfileId = (cfg.imageProfileId && profiles.some((p) => p.id === cfg.imageProfileId)) ? cfg.imageProfileId : '';
        const autoSummary = resolveAutoImageSourceSummary(cfg.imageSource || 'auto', validProfileId);
        const styles = Array.isArray(activeBucket?.styles) ? activeBucket.styles : [];
        const negatives = Array.isArray(activeBucket?.negativePrompts) ? activeBucket.negativePrompts : [];
        const aspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, validProfileId);
        const refCatalog = listSillyImagesReferenceCatalog(cfg.imageSource, { includeDisabled: false });
        const refFolders = listSillyImagesReferenceFolders(cfg.imageSource, { includeDisabled: false });
        if (runtime.activeRefFolder !== '__all__' && !refFolders.some((f) => f.id === runtime.activeRefFolder)) {
            runtime.activeRefFolder = '__all__';
        }
        const activeFolderObj = runtime.activeRefFolder !== '__all__'
            ? (refFolders.find((f) => f.id === runtime.activeRefFolder) || null)
            : null;
        const visibleRefCatalog = activeFolderObj ? activeFolderObj.items : refCatalog;
        const activeFolderTitle = activeFolderObj
            ? `${activeFolderObj.name} (${activeFolderObj.items.length})`
            : `Все папки (${refCatalog.length})`;
        const modelRefInfo = getActiveImageModelReferenceInfo(cfg.imageSource, validProfileId);
        const curSrc = cfg.imageSource || 'auto';
        const rawCurAsp = cfg.imageAspectRatio || 'ai_auto';
        const curAsp = (rawCurAsp === 'ai_auto' || rawCurAsp === 'native')
            ? rawCurAsp
            : coerceAspectToSupported(rawCurAsp, aspectInfo.supportedIds);
        const charChecked = cfg.sendCharAvatar !== false;
        const userChecked = cfg.sendUserAvatar !== false;
        const extraRefsChecked = cfg.useExtraSiRefs !== false && cfg.imageRefMode !== 'off';
        const activePins = (root.pinnedContextArts || []).filter((p) => p?.url && (p.remainingUses === -1 || Number(p.remainingUses) > 0));
        const workshopAspectOptionsHtml = (Array.isArray(aspectInfo.options) && aspectInfo.options.length > 0)
            ? aspectInfo.options.map((opt) => `<option value="${esc(opt.id)}" ${curAsp === opt.id ? 'selected' : ''}>Формат: ${esc(opt.studioLabelRu || opt.label || opt.id)}</option>`).join('')
            : aspectInfo.supportedIds.map((id) => `<option value="${esc(id)}" ${curAsp === id ? 'selected' : ''}>Формат: ${esc(id)}</option>`).join('');

        return `
            ${backHeader('Шаг 3. Арт-генератор, Стиль и Референсы')}
            <div class="ps-card">
                <div class="ps-card-title">
                    <span>1. Рисовалка, стиль, размер и язык</span>
                    <span style="display:inline-flex;align-items:center;gap:6px">
                        <span style="font-size:11.5px;color:${autoSummary.ready ? 'var(--ps-accent)' : '#ef8f8f'}">${autoSummary.ready ? 'Готово' : 'Не настроено'}</span>
                        ${renderHelpBtn(root, 'h_gen')}
                    </span>
                </div>
                ${renderHelpBox(root, 'h_gen', 'Все настройки генератора картинок в одном месте: подключение, стиль рисовки, негативный промпт, пропорции холста и язык надписей на самих рисунках.')}
                <div class="ps-seg ps-seg-3">
                    <button type="button" class="ps-seg-btn ${curSrc === 'auto' ? 'ps-on' : ''}" data-ps="set-imgsrc" data-src="auto">Авто</button>
                    <button type="button" class="ps-seg-btn ${(curSrc === 'inline_image_gen' || curSrc === 'iig') ? 'ps-on' : ''}" data-ps="set-imgsrc" data-src="inline_image_gen">SillyImages</button>
                    <button type="button" class="ps-seg-btn ${curSrc === 'st_sd' ? 'ps-on' : ''}" data-ps="set-imgsrc" data-src="st_sd">SD Таверны</button>
                </div>

                ${usingNativeSd ? `
                    <textarea class="ps-ta" id="ps-custom-style" placeholder="Стиль рисовки для SD Таверны...">${esc(cfg.customStyleText)}</textarea>
                ` : `
                    <select class="ps-select" id="ps-profile-sel">
                        <option value="" ${!validProfileId ? 'selected' : ''}>Профиль: Активный (${esc(activeBucket?.activeProfileName || 'основной')})</option>
                        ${profiles.map((p) => `<option value="${esc(p.id)}" ${validProfileId === p.id ? 'selected' : ''}>Профиль: ${esc(p.name || p.apiType)}${p.model ? ` · ${esc(p.model)}` : ''}</option>`).join('')}
                    </select>

                    ${(() => {
                        const winModelInfo = getAvailableModelsForImageProfile(curSrc, validProfileId);
                        if (!winModelInfo.supported) return '';
                        if (runtime.siModelManualOpenWin) {
                            return `
                                <div style="display:flex;align-items:center;gap:6px;width:100%">
                                    <input type="text" class="ps-in" id="ps-model-manual-in" value="${esc(runtime.siModelManualDraftWin || winModelInfo.currentModel || '')}" placeholder="Введите ID модели (например gpt-image-1)..." style="flex:1;min-width:0;height:36px !important" />
                                    <button type="button" class="pa-mini-btn pa-on" data-ps="save-win-manual-model" style="height:36px;min-width:36px;justify-content:center;padding:0 10px;flex-shrink:0" title="Сохранить модель в профиль SillyImages">${ICONS.check}</button>
                                    <button type="button" class="pa-mini-btn" data-ps="cancel-win-manual-model" style="height:36px;min-width:36px;justify-content:center;padding:0 9px;flex-shrink:0" title="Отмена">${ICONS.close}</button>
                                </div>
                            `;
                        }
                        return `
                            <div style="display:flex;align-items:center;gap:6px;width:100%">
                                <select class="ps-select" id="ps-model-sel" style="flex:1;min-width:0" title="Модель генерации (синхронизируется с профилем SillyImages)">
                                    ${winModelInfo.models.length === 0 ? `<option value="">Модель: не выбрана (загрузите список или введите вручную)</option>` : ''}
                                    ${winModelInfo.models.map((m) => `<option value="${esc(m.id)}" ${winModelInfo.currentModel === m.id ? 'selected' : ''}>Модель: ${esc(m.label || m.id)}</option>`).join('')}
                                </select>
                                <button type="button" class="pa-mini-btn" data-ps="fetch-win-models" style="height:36px;min-width:36px;justify-content:center;padding:0 9px;flex-shrink:0" title="Загрузить список моделей с API профиля" ${runtime.siModelsFetching ? 'disabled' : ''}>${runtime.siModelsFetching ? ICONS.spin : ICONS.refresh}</button>
                                <button type="button" class="pa-mini-btn" data-ps="open-win-manual-model" style="height:36px;min-width:36px;justify-content:center;padding:0 9px;flex-shrink:0" title="Ввести название модели вручную">${ICONS.pen}</button>
                            </div>
                        `;
                    })()}

                    <select class="ps-select" id="ps-style-sel">
                        <option value="" ${!cfg.imageStyleId ? 'selected' : ''}>Стиль рисовки: Активный (${esc(activeBucket?.activeStyleName || 'не выбран')})</option>
                        <option value="__none__" ${cfg.imageStyleId === '__none__' ? 'selected' : ''}>Стиль рисовки: Без стиля</option>
                        ${styles.map((s) => `<option value="${esc(s.id)}" ${cfg.imageStyleId === s.id ? 'selected' : ''}>Стиль рисовки: ${esc(s.name || s.id)}</option>`).join('')}
                    </select>
                `}

                <div style="display:flex;flex-direction:column;gap:4px">
                    <span class="ps-sub" style="font-size:11.4px">Порядок отправки стиля и промпта ИИ:</span>
                    <div class="ps-seg ps-seg-2">
                        <button type="button" class="ps-seg-btn ${cfg.styleOrder !== 'prompt_first' ? 'ps-on' : ''}" data-ps="set-styleorder" data-val="style_first">Стиль → Промпт ИИ</button>
                        <button type="button" class="ps-seg-btn ${cfg.styleOrder === 'prompt_first' ? 'ps-on' : ''}" data-ps="set-styleorder" data-val="prompt_first">Промпт ИИ → Стиль</button>
                    </div>
                </div>

                ${!usingNativeSd && negatives.length > 0 ? `
                        <select class="ps-select" id="ps-neg-sel">
                            <option value="" ${!cfg.imageNegativeId ? 'selected' : ''}>Негативный промпт: Активный из SillyImages</option>
                            <option value="__none__" ${cfg.imageNegativeId === '__none__' ? 'selected' : ''}>Негативный промпт: Выключен</option>
                            ${negatives.map((np) => `<option value="${esc(np.id)}" ${cfg.imageNegativeId === np.id ? 'selected' : ''}>Негативный промпт: ${esc(np.name || np.id)}</option>`).join('')}
                        </select>
                ` : ''}

                <div style="display:flex;flex-direction:column;gap:4px">
                    <div style="display:flex;align-items:center;gap:6px">
                        <label class="ps-check-row" style="flex:1;padding:7px 10px">
                            <input type="checkbox" id="ps-ai-neg-chk" ${cfg.aiNegativePrompt ? 'checked' : ''} />
                            <span class="ps-check-title">ИИ сам собирает негативный промпт под каждый кадр</span>
                        </label>
                        ${renderHelpBtn(root, 'h_aineg')}
                    </div>
                    ${renderHelpBox(root, 'h_aineg', 'Текстовый ИИ отдельно пишет короткий английский список исключений под конкретную сцену (чтобы не ломались руки, границы панелей и лишние детали). В NovelAI, A1111, Naistera и SD Таверны он уходит в родное поле негативного промпта, а в GPT Image / Gemini / Grok добавляется отдельным блоком исключений в конец.')}
                </div>

                <select class="ps-select" id="ps-aspect-sel">
                    <option value="ai_auto" ${curAsp === 'ai_auto' ? 'selected' : ''}>Формат кадра: Авто (подбирает ИИ)</option>
                    <option value="native" ${curAsp === 'native' ? 'selected' : ''}>Формат кадра: Как в профиле (${esc(aspectInfo.inheritedSummaryRu || '1:1')})</option>
                    ${workshopAspectOptionsHtml}
                </select>

                <select class="ps-select" id="ps-artlang-sel">
                    <option value="auto" ${(cfg.onArtLanguage || 'auto') === 'auto' ? 'selected' : ''}>Текст на рисунках: По языку чата (Авто)</option>
                    <option value="ru" ${cfg.onArtLanguage === 'ru' ? 'selected' : ''}>Текст на рисунках: Русский</option>
                    <option value="en" ${cfg.onArtLanguage === 'en' ? 'selected' : ''}>Текст на рисунках: Английский</option>
                    <option value="custom" ${cfg.onArtLanguage === 'custom' ? 'selected' : ''}>Текст на рисунках: Другой язык...</option>
                    <option value="none" ${cfg.onArtLanguage === 'none' ? 'selected' : ''}>Текст на рисунках: Совсем без текста</option>
                </select>
                ${cfg.onArtLanguage === 'custom' ? `<input type="text" class="ps-in" id="ps-artlang-custom" value="${esc(cfg.customOnArtLanguage || '')}" placeholder="Укажите язык надписей на рисунке..." />` : ''}

                ${!usingNativeSd ? `
                    <button type="button" class="pa-mini-btn" data-ps="refresh-si" style="align-self:flex-start;display:inline-flex;align-items:center;gap:5px;padding:6px 10px">
                        ${ICONS.refresh}<span>Обновить списки из SillyImages</span>
                    </button>
                ` : ''}
            </div>

            ${!usingNativeSd ? `
                <div class="ps-card">
                    <div class="ps-card-title">
                        <span>2. Фото внешности героев, одежда и референсы</span>
                        <span style="display:inline-flex;align-items:center;gap:6px">
                            <span class="ps-sub">${modelRefInfo.supportsImageRefs ? `до ${modelRefInfo.maxRefs} фото` : ''}</span>
                            ${renderHelpBtn(root, 'h_refs')}
                        </span>
                    </div>
                    ${renderHelpBox(root, 'h_refs', 'Все визуальные референсы для Арт-генератора в одном месте: портреты Персонажа и Персоны, передача одежды с прошлого рисунка и библиотека референсов SillyImages.')}

                    <label class="ps-check-row" style="padding:8px 10px">
                        <input type="checkbox" id="ps-send-char-chk" ${charChecked ? 'checked' : ''} />
                        <span class="ps-check-title">Отправлять фото Персонажа</span>
                    </label>

                    <label class="ps-check-row" style="padding:8px 10px">
                        <input type="checkbox" id="ps-send-user-chk" ${userChecked ? 'checked' : ''} />
                        <span class="ps-check-title">Отправлять фото моей Персоны</span>
                    </label>

                    <div class="ps-sub" style="margin-top:2px">Сохранение одежды с прошлого арта:</div>
                    <div class="ps-seg ps-seg-2">
                        <button type="button" class="ps-seg-btn ${cfg.comicAutoContinuity === true ? 'ps-on' : ''}" data-ps="set-cauto" data-val="1">Авто: 1 раз (в Комикс)</button>
                        <button type="button" class="ps-seg-btn ${cfg.comicAutoContinuity !== true ? 'ps-on' : ''}" data-ps="set-cauto" data-val="0">Только вручную под фото</button>
                    </div>
                    ${activePins.length > 0 ? `
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                            <span class="ps-sub">Закреплено образов вручную: <strong style="color:var(--ps-accent)">${activePins.length}</strong></span>
                            <button type="button" class="pa-mini-btn" data-ps="clear-all-pins">Сбросить все</button>
                        </div>
                    ` : ''}

                    <div class="ps-sub" style="margin-top:2px">Дополнительные референсы из SillyImages:</div>
                    <div class="ps-seg ps-seg-3">
                        <button type="button" class="ps-seg-btn ${(extraRefsChecked && (cfg.imageRefMode || 'auto_lorebook') !== 'pick_sillyimages') ? 'ps-on' : ''}" data-ps="set-siref-ui" data-mode="auto">Авто по именам</button>
                        <button type="button" class="ps-seg-btn ${(extraRefsChecked && cfg.imageRefMode === 'pick_sillyimages') ? 'ps-on' : ''}" data-ps="set-siref-ui" data-mode="manual"><span data-pa-manual-cnt>Вручную (${cfg.pickedRefUids.length})</span></button>
                        <button type="button" class="ps-seg-btn ${!extraRefsChecked ? 'ps-on' : ''}" data-ps="set-siref-ui" data-mode="off">Выкл.</button>
                    </div>

                    ${(extraRefsChecked && cfg.imageRefMode === 'pick_sillyimages') ? (refCatalog.length === 0 ? `
                        <div class="ps-sub">В библиотеках SillyImages пока нет добавленных картинок.</div>
                    ` : `
                        <div class="ps-folder-drawer">
                            <button type="button" class="ps-folder-trig" data-ps="toggle-ref-folder-spoiler">
                                <span style="display:inline-flex;align-items:center;gap:6px;min-width:0">
                                    ${ICONS.layers}
                                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Папка: <strong style="color:var(--ps-accent)">${esc(activeFolderTitle)}</strong></span>
                                </span>
                                <span style="display:inline-flex;align-items:center;gap:5px;flex-shrink:0;color:var(--ps-muted);font-size:11.2px">
                                    <span>Папок: ${refFolders.length}</span>
                                    ${runtime.refFolderSpoilerOpen ? ICONS.chevUp : ICONS.chevDown}
                                </span>
                            </button>
                            ${runtime.refFolderSpoilerOpen ? `
                                <div class="ps-folder-body">
                                    <button type="button" class="ps-folder-chip ${runtime.activeRefFolder === '__all__' ? 'ps-on' : ''}" data-ps="select-ref-folder" data-folder="__all__">
                                        <span>Все папки</span>
                                        <span class="ps-sub">(${refCatalog.length})</span>
                                    </button>
                                    ${refFolders.map((f) => {
                                        const pickedInFolder = f.items.filter((it) => cfg.pickedRefUids.includes(it.uid)).length;
                                        return `
                                            <button type="button" class="ps-folder-chip ${runtime.activeRefFolder === f.id ? 'ps-on' : ''}" data-ps="select-ref-folder" data-folder="${esc(f.id)}">
                                                <span>${esc(f.name)}</span>
                                                <span class="ps-sub">(${pickedInFolder > 0 ? `${pickedInFolder}/` : ''}${f.items.length})</span>
                                            </button>
                                        `;
                                    }).join('')}
                                </div>
                            ` : ''}
                        </div>

                        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
                            <span class="ps-sub" data-pa-picked-stat>Отмечено всего: ${cfg.pickedRefUids.length} из ${refCatalog.length}${activeFolderObj ? ` · в папке: ${visibleRefCatalog.filter((x) => cfg.pickedRefUids.includes(x.uid)).length}/${visibleRefCatalog.length}` : ''}</span>
                            <div style="display:flex;gap:5px">
                                <button type="button" class="pa-mini-btn" data-ps="refs-all">${activeFolderObj ? 'Выбрать папку' : 'Выбрать все'}</button>
                                <button type="button" class="pa-mini-btn" data-ps="refs-none">${activeFolderObj ? 'Снять в папке' : 'Сбросить'}</button>
                            </div>
                        </div>

                        ${visibleRefCatalog.length === 0 ? `
                            <div class="ps-sub" style="padding:6px 2px">В этой папке пока нет добавленных картинок.</div>
                        ` : `
                            <div class="ps-ref-grid">
                                ${visibleRefCatalog.map((r) => {
                                    const ordIdx = cfg.pickedRefUids.indexOf(r.uid);
                                    const on = ordIdx >= 0;
                                    const th = safeThumbSrc(r.imagePath);
                                    return `
                                        <button type="button" class="ps-ref-card ${on ? 'ps-on' : ''}" data-ps="toggle-ref" data-uid="${esc(r.uid)}">
                                            <div class="ps-ref-thumb">${th ? `<img src="${esc(th)}" alt="Ref" />` : ''}</div>
                                            <div style="min-width:0">
                                                <div style="font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.name)}</div>
                                                <div class="ps-sub" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.bookName || '')}</div>
                                            </div>
                                            <span class="ps-ref-ord" data-pa-ref-ord>${on ? (ordIdx + 1) : '+'}</span>
                                        </button>
                                    `;
                                }).join('')}
                            </div>
                        `}

                        <div class="ps-picked-tray" data-pa-picked-tray>
                            ${renderPickedReferencesTrayHtml(cfg.pickedRefUids, refCatalog)}
                        </div>
                    `) : ''}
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
                ${renderHelpBox(root, 'h_comics', 'Выберите формат комикса (Манхва, Бара, Манга, Западный или 4-кома) и подачу с облачками речи на самом рисунке либо чистыми кадрами с рассказом.')}
                <select class="ps-select" id="ps-cpreset-sel">
                    ${COMIC_PRESET_OPTIONS.map((cp) => `<option value="${esc(cp.id)}" ${(cfg.comicPreset || 'auto') === cp.id ? 'selected' : ''}>Формат комикса: ${esc(cp.label)}</option>`).join('')}
                </select>
                <select class="ps-select" id="ps-cdeliv-sel">
                    ${COMIC_DELIVERY_OPTIONS.map((cd) => `<option value="${esc(cd.id)}" ${(cfg.comicDelivery || 'single_page') === cd.id ? 'selected' : ''}>${esc(cd.label)}</option>`).join('')}
                </select>
                <textarea class="ps-ta" id="ps-comicnote-ta" placeholder="Мои постоянные пожелания к Комиксам (необязательно)...">${esc(cfg.comicCustomNote || '')}</textarea>
            </div>

            <div class="ps-card">
                <div class="ps-card-title">
                    <span>2. Концепт-арты</span>
                    ${renderHelpBtn(root, 'h_concepts')}
                </div>
                ${renderHelpBox(root, 'h_concepts', '«Авто» идеально подходит для свободной задумки ИИ и ваших кнопок из Pinterest. Остальные три режима задают плотность деталей на листе.')}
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
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                    <span class="ps-sub">Нумерация на листе:</span>
                    ${renderHelpBtn(root, 'h_cnum')}
                </div>
                ${renderHelpBox(root, 'h_cnum', 'Управляет порядковыми номерами возле элементов концепт-арта. Нейросети нередко сами подписывают детали цифрами (01, 02, 03): режим «Без нумерации» полностью убирает цифры для чистого художественного листа, «С нумерацией» выстраивает аккуратный пронумерованный разбор, а «Авто» оставляет решение за ИИ.')}
                <div class="ps-seg ps-seg-3">
                    <button type="button" class="ps-seg-btn ${(cfg.conceptNumbering || 'auto') === 'auto' ? 'ps-on' : ''}" data-ps="set-cnum" data-val="auto">Нумерация: Авто</button>
                    <button type="button" class="ps-seg-btn ${cfg.conceptNumbering === 'no_numbers' ? 'ps-on' : ''}" data-ps="set-cnum" data-val="no_numbers">Без нумерации</button>
                    <button type="button" class="ps-seg-btn ${cfg.conceptNumbering === 'numbered' ? 'ps-on' : ''}" data-ps="set-cnum" data-val="numbered">С нумерацией</button>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                    <span class="ps-sub" style="display:inline-flex;align-items:center;gap:6px"><span>Блоков на листе:</span>${renderHelpBtn(root, 'h_cblk')}</span>
                    <div style="display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap">
                        ${[0, 6, 12, 20, 30].map((n) => `
                            <button type="button" class="ps-chip ${(Number(cfg.conceptBlockCount) || 0) === n ? 'ps-on' : ''}" data-ps="set-cblk" data-n="${n}">${n === 0 ? 'Авто' : n}</button>
                        `).join('')}
                        <input type="number" min="1" max="80" class="ps-in" id="ps-cblk-custom" value="${(Number(cfg.conceptBlockCount) || 0) > 0 ? Math.round(Number(cfg.conceptBlockCount)) : ''}" placeholder="1-80" style="width:70px !important" />
                    </div>
                </div>
                ${renderHelpBox(root, 'h_cblk', 'Блок — отдельная смысловая единица на листе концепт-арта: ракурс, деталь гардероба, предмет, эмоция, мини-сценка или информационная карточка. Параметр задаёт общую насыщенность иллюстрации деталями независимо от выбранной вёрстки. В режиме «Авто» ИИ сам подбирает гармоничное количество элементов под задумку.')}
                <textarea class="ps-ta" id="ps-cnote-ta" placeholder="Мои постоянные пожелания к Концепт-артам (необязательно)...">${esc(cfg.conceptCustomNote || '')}</textarea>
            </div>
        `;
    }

    if (sub === 'buttons') {
        return `
            ${backHeader('Мои кнопки меню «Арт»')}
            <div class="ps-card">
                <div class="ps-card-title">
                    <span>${runtime.editingBtnId ? 'Изменить кнопку' : 'Новая кнопка'}</span>
                    ${renderHelpBtn(root, 'h_btns')}
                </div>
                ${renderHelpBox(root, 'h_btns', 'Опишите идею своими словами или прикрепите картинку-пример макета (например из Pinterest) — ИИ сам напишет готовый многоразовый промпт для новой кнопки.')}

                <input type="text" class="ps-in" id="ps-cb-name" value="${esc(runtime.btnFormName)}" placeholder="Название кнопки (например: Таро, Влог, Постер)..." />

                <select class="ps-select" id="ps-cb-cat-sel">
                    ${root.categories.map((c) => `<option value="${esc(c.id)}" ${runtime.btnFormCategoryId === c.id ? 'selected' : ''}>Раздел меню: ${esc(c.name)}</option>`).join('')}
                </select>

                <div class="ps-seg" style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px">
                    <button type="button" class="ps-seg-btn ${runtime.btnFormType === 'special' ? 'ps-on' : ''}" data-ps="cb-type" data-tp="special">Особая</button>
                    <button type="button" class="ps-seg-btn ${runtime.btnFormType === 'scene' ? 'ps-on' : ''}" data-ps="cb-type" data-tp="scene">Сцена</button>
                    <button type="button" class="ps-seg-btn ${runtime.btnFormType === 'portrait' ? 'ps-on' : ''}" data-ps="cb-type" data-tp="portrait">Портрет</button>
                    <button type="button" class="ps-seg-btn ${runtime.btnFormType === 'concept' ? 'ps-on' : ''}" data-ps="cb-type" data-tp="concept">Концепт</button>
                    <button type="button" class="ps-seg-btn ${runtime.btnFormType === 'comic' ? 'ps-on' : ''}" data-ps="cb-type" data-tp="comic">Комикс</button>
                </div>
                <div class="ps-sub" style="margin-top:-2px;line-height:1.38">
                    ${runtime.btnFormType === 'concept'
                        ? 'Концепт: листы персонажей, анкеты, постеры-коллажи и разборы деталей по категориям.'
                        : runtime.btnFormType === 'comic'
                            ? 'Комикс: раскадровка с панелями, действием и пузырями реплик.'
                            : runtime.btnFormType === 'portrait'
                                ? 'Портрет: отдельный портрет персонажа (герои всегда включены, без панелей и рамок).' 
                                : runtime.btnFormType === 'scene'
                                    ? 'Сцена: один цельный кадр без панелей и рамок.'
                                    : 'Особая: 100% свободный формат — любые сетки, коллажи, карточки, постеры, статьи, энциклопедии, таро или свои задумки по категориям.'}
                </div>

                ${runtime.btnFormType === 'concept' ? `
                    <select class="ps-select" id="ps-cb-concept-mode">
                        <option value="auto" ${(runtime.btnFormConceptMode || 'auto') === 'auto' ? 'selected' : ''}>Масштаб: По макету кнопки (рекомендуется — крупно и детально)</option>
                        <option value="max_almanac" ${runtime.btnFormConceptMode === 'max_almanac' ? 'selected' : ''}>Масштаб: Богатый плотный лист (максимум деталей)</option>
                        <option value="balanced" ${runtime.btnFormConceptMode === 'balanced' ? 'selected' : ''}>Масштаб: Средний лист (баланс)</option>
                        <option value="focused" ${runtime.btnFormConceptMode === 'focused' ? 'selected' : ''}>Масштаб: Крупный фокус (1-2 крупных плана)</option>
                        <option value="inherit" ${runtime.btnFormConceptMode === 'inherit' ? 'selected' : ''}>Масштаб: Как в общих настройках пресета</option>
                    </select>
                ` : runtime.btnFormType === 'comic' ? `
                    <select class="ps-select" id="ps-cb-comic-mode">
                        <option value="" ${!runtime.btnFormComicMode ? 'selected' : ''}>Стиль: Как в общих настройках пресета</option>
                        ${COMIC_PRESET_OPTIONS.map((cp) => `<option value="${esc(cp.id)}" ${runtime.btnFormComicMode === cp.id ? 'selected' : ''}>Стиль: ${esc(cp.label)}</option>`).join('')}
                    </select>
                ` : ''}

                ${(runtime.btnFormType === 'concept' || runtime.btnFormType === 'special') ? `
                    <div class="ps-seg ps-seg-3">
                        <button type="button" class="ps-seg-btn ${(runtime.btnFormConceptTextMode || 'auto') === 'auto' ? 'ps-on' : ''}" data-ps="cb-ctxt" data-val="auto">Текст: Авто</button>
                        <button type="button" class="ps-seg-btn ${runtime.btnFormConceptTextMode === 'with_text' ? 'ps-on' : ''}" data-ps="cb-ctxt" data-val="with_text">С текстом</button>
                        <button type="button" class="ps-seg-btn ${runtime.btnFormConceptTextMode === 'none' ? 'ps-on' : ''}" data-ps="cb-ctxt" data-val="none">Без текста</button>
                    </div>
                ` : ''}

                ${runtime.btnFormType === 'portrait' ? '' : `
                <div class="ps-seg ps-seg-2">
                    <button type="button" class="ps-seg-btn ${runtime.btnFormAllowChars !== false ? 'ps-on' : ''}" data-ps="cb-chars" data-val="auto">С героями (Авто)</button>
                    <button type="button" class="ps-seg-btn ${runtime.btnFormAllowChars === false ? 'ps-on' : ''}" data-ps="cb-chars" data-val="0">Без людей</button>
                </div>
                `}

                <div class="ps-seg ps-seg-3">
                    <button type="button" class="ps-seg-btn ${(runtime.btnFormScope !== 'new_scene' && runtime.btnFormScope !== 'off_plot') ? 'ps-on' : ''}" data-ps="cb-scope" data-sc="from_scene">Из сцены</button>
                    <button type="button" class="ps-seg-btn ${runtime.btnFormScope === 'new_scene' ? 'ps-on' : ''}" data-ps="cb-scope" data-sc="new_scene">Развитие</button>
                    <button type="button" class="ps-seg-btn ${runtime.btnFormScope === 'off_plot' ? 'ps-on' : ''}" data-ps="cb-scope" data-sc="off_plot">Вне сюжета</button>
                </div>

                <textarea class="ps-ta" id="ps-cb-wish" placeholder="Опишите своими словами идею кнопки (можно оставить пустым, если прикрепили картинку-пример)...">${esc(runtime.btnFormWish)}</textarea>

                <input type="file" id="ps-cb-ref-file" accept="image/*" style="display:none" />
                ${runtime.btnFormTempRefDataUrl ? `
                    <div class="ps-cb-ref-bar">
                        <div style="display:flex;align-items:center;gap:8px;min-width:0">
                            <div class="ps-ref-thumb"><img src="${esc(runtime.btnFormTempRefDataUrl)}" alt="Ref" /></div>
                            <div style="min-width:0">
                                <div style="font-size:12px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(runtime.btnFormTempRefName || 'Пример макета')}</div>
                                <div class="ps-sub" style="font-size:11px">ИИ разберет оформление на 5-10 категорий (макет, врезки, карточки, декор, свет) на английском.</div>
                            </div>
                        </div>
                        <button type="button" class="pa-mini-btn" id="ps-cb-ref-clear">Убрать</button>
                    </div>
                ` : `
                    <button type="button" class="ps-top-btn" id="ps-cb-ref-pick" style="width:100%;min-height:38px;padding:7px 10px">
                        ${ICONS.clip}<span>Прикрепить концепт-пример (разбор на 5-10 категорий)</span>
                    </button>
                `}

                <div class="ps-seg ps-seg-2">
                    <button type="button" class="ps-seg-btn ${(runtime.btnFormPromptLang || root.aiHelperPromptLang || 'en') !== 'ru' ? 'ps-on' : ''}" data-ps="cb-lang" data-val="en">Промпт: EN (по умолч.)</button>
                    <button type="button" class="ps-seg-btn ${(runtime.btnFormPromptLang || root.aiHelperPromptLang || 'en') === 'ru' ? 'ps-on' : ''}" data-ps="cb-lang" data-val="ru">Промпт: RU</button>
                </div>

                <button type="button" class="ps-top-btn ps-on" id="ps-cb-ai-gen" style="width:100%;min-height:38px;padding:7px 10px" ${runtime.btnAiBusy ? 'disabled' : ''}>
                    ${runtime.btnAiBusy ? ICONS.spin : ICONS.spark}
                    <span>${runtime.btnAiBusy ? 'ИИ разбирает концепт и пишет промпт...' : 'Написать промпт кнопки с помощью ИИ'}</span>
                </button>
                ${runtime.btnFormError ? `<div class="pa-inline-err"><span>${esc(runtime.btnFormError)}</span></div>` : ''}
                <textarea class="ps-ta" id="ps-cb-prompt" style="min-height:150px" placeholder="Готовый английский промпт кнопки (5-10 категорий оформления)...">${esc(runtime.btnFormPrompt)}</textarea>
                <div style="display:flex;gap:7px">
                    ${runtime.editingBtnId ? `<button type="button" class="ps-top-btn" id="ps-cb-cancel">Отмена</button>` : ''}
                    <button type="button" class="pa-go-btn" id="ps-cb-save" style="flex:1">${ICONS.starFill}<span>Сохранить кнопку</span></button>
                </div>
            </div>

            ${root.customButtons.length > 0 ? `
                <div class="ps-card">
                    <div class="ps-card-title">Мои кнопки (${root.customButtons.length})</div>
                    ${root.customButtons.map((cb) => {
                        const catName = root.categories.find((c) => c.id === cb.categoryId)?.name || 'Особое';
                        return `
                            <div style="padding:9px 10px;border-radius:8px;border:1px solid var(--ps-line-strong);background:var(--ps-field);display:flex;align-items:center;justify-content:space-between;gap:8px">
                                <div style="min-width:0">
                                    <div style="font-weight:700;font-size:13px;display:flex;align-items:center;gap:6px">
                                        ${ICONS.news}
                                        <span>${esc(cb.name)}</span>
                                    </div>
                                    <div class="ps-sub">${esc(catName)} · ${cb.allowCharacters === false ? 'Без людей' : 'С героями'}</div>
                                </div>
                                <div style="display:flex;gap:5px">
                                    <button type="button" class="pa-mini-btn" data-ps="edit-cb" data-id="${esc(cb.id)}">${ICONS.pen}</button>
                                    <button type="button" class="pa-mini-btn" data-ps="del-cb" data-id="${esc(cb.id)}">${ICONS.trash}</button>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            ` : ''}

            <details class="pa-mini-addon">
                <summary><span>Разделы меню «Арт» (${root.categories.length})</span></summary>
                <div class="pa-mini-addon-body" style="display:flex;flex-direction:column;gap:8px">
                    <div class="ps-chips">
                        ${root.categories.map((cat) => `
                            <span style="display:inline-flex;align-items:center;gap:3px">
                                <span class="ps-chip ps-on" style="cursor:default">${esc(cat.name)}</span>
                                ${!cat.builtin ? `<button type="button" class="pa-mini-btn" data-ps="del-cat" data-cid="${esc(cat.id)}">${ICONS.close}</button>` : ''}
                            </span>
                        `).join('')}
                    </div>
                    <div style="display:grid;grid-template-columns:1fr auto;gap:6px;width:100%">
                        <input type="text" class="ps-in" id="ps-new-cat-in" value="${esc(runtime.btnFormNewCatName)}" placeholder="Новый раздел..." />
                        <button type="button" class="pa-go-btn" id="ps-add-cat-btn">+ Добавить</button>
                    </div>
                </div>
            </details>
        `;
    }

    if (sub === 'refining') {
        return `
            ${backHeader('Промпты уточнения')}
            <div class="ps-card">
                <div class="ps-card-title">
                    <span>Что такое промпт уточнения и как он работает</span>
                </div>
                <div class="ps-sub" style="line-height:1.5;display:flex;flex-direction:column;gap:6px">
                    <div><strong>1. Куда он идет:</strong> промпт уточнения отправляется строго <strong>Текстовому ИИ-режиссеру</strong> в самый конец контекста (самому генератору картинок сырой текст правила не уходит — ИИ-режиссер сначала бережно вплетает его требования в готовый английский арт-промпт).</div>
                    <div><strong>2. Высший приоритет:</strong> включенное правило перебивает любые стандартные привычки Артбука. Можно задать эпоху, свет, запрет на лишние детали, стиль цензуры/прикрытия, читаемость текста или любимые ракурсы.</div>
                    <div><strong>3. Чем отличается от Стилизации:</strong> «Стиль» из SillyImages задает кисти и визуальную технику картинки (аниме, живопись, комикс), а «Промпт уточнения» управляет режиссурой, содержанием, атмосферой и правилами кадра.</div>
                    <div><strong>4. Удобное переключение:</strong> правило можно сохранить <strong>для всех чатов</strong> или <strong>только для текущего чата</strong> — включается и выключается одним нажатием прямо в окне запуска «Арт».</div>
                </div>
            </div>

            <div class="ps-card">
                <div class="ps-card-title">
                    <span>${runtime.editingRefId ? 'Изменить правило' : 'Новое правило уточнения'}</span>
                    ${renderHelpBtn(root, 'h_refp')}
                </div>
                ${renderHelpBox(root, 'h_refp', 'Опишите свое правило простыми словами и нажмите «Собрать правило с помощью ИИ», либо впишите готовое правило вручную ниже.')}

                <input type="text" class="ps-in" id="ps-rp-name" value="${esc(runtime.refFormName)}" placeholder="Короткое название правила..." />
                <div class="ps-seg ps-seg-2">
                    <button type="button" class="ps-seg-btn ${runtime.refFormScope !== 'chat' ? 'ps-on' : ''}" data-ps="rp-scope" data-sc="global">Для всех чатов</button>
                    <button type="button" class="ps-seg-btn ${runtime.refFormScope === 'chat' ? 'ps-on' : ''}" data-ps="rp-scope" data-sc="chat" ${!meta.chatId ? 'disabled' : ''}>Только для этого чата</button>
                </div>

                <textarea class="ps-ta" id="ps-rp-wish" placeholder="Опишите пожелание своими словами, если хотите собрать правило с ИИ...">${esc(runtime.refFormWish)}</textarea>
                <button type="button" class="ps-top-btn ps-on" id="ps-rp-ai-btn" style="width:100%;min-height:38px;padding:7px 10px" ${runtime.refAiBusy ? 'disabled' : ''}>
                    ${runtime.refAiBusy ? ICONS.spin : ICONS.spark}
                    <span>${runtime.refAiBusy ? 'ИИ пишет правило...' : 'Собрать правило с помощью ИИ'}</span>
                </button>
                ${runtime.refFormError ? `<div class="pa-inline-err"><span>${esc(runtime.refFormError)}</span></div>` : ''}

                <textarea class="ps-ta" id="ps-rp-text" style="min-height:95px" placeholder="Готовый текст правила уточнения...">${esc(runtime.refFormText)}</textarea>
                <div style="display:flex;gap:7px">
                    ${runtime.editingRefId ? `<button type="button" class="ps-top-btn" id="ps-rp-cancel">Отмена</button>` : ''}
                    <button type="button" class="pa-go-btn" id="ps-rp-save" style="flex:1">Сохранить правило</button>
                </div>
            </div>

            <div class="ps-card">
                <div class="ps-card-title">Мои правила (${root.refiningPrompts.length})</div>
                ${root.refiningPrompts.length === 0 ? `<div class="ps-sub">Пока нет добавленных правил.</div>` : root.refiningPrompts.map((rp) => {
                    const on = isRefiningPromptActive(rp);
                    const isOtherChat = rp.scope === 'chat' && rp.chatId !== meta.chatId;
                    return `
                        <div style="padding:9px 10px;border-radius:8px;border:1px solid ${on ? 'var(--ps-accent)' : 'var(--ps-line-strong)'};background:var(--ps-field);display:flex;align-items:center;justify-content:space-between;gap:8px;opacity:${isOtherChat ? '0.55' : '1'}">
                            <div style="min-width:0;flex:1">
                                <div style="font-weight:700;font-size:13px">${esc(rp.name)} ${rp.scope === 'chat' ? '<span style="color:var(--ps-accent);font-size:11px">[Этот чат]</span>' : ''}</div>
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
            ${backHeader('Оформление')}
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
                <div class="ps-card-title">
                    <span>Видимость стрелок листания на арте</span>
                    <span style="color:var(--ps-accent);font-size:12px" data-arrow-op-lbl="1">${Number.isFinite(Number(root.arrowOpacity)) ? Math.round(Number(root.arrowOpacity)) : 45}%</span>
                </div>
                <div class="ps-sub">Полупрозрачные стрелки по бокам самого рисунка (0% — полностью скрыты, 45% — мягкие полупрозрачные, 100% — яркие).</div>
                <input type="range" min="0" max="100" step="5" id="ps-arrow-opacity" value="${Number.isFinite(Number(root.arrowOpacity)) ? Math.round(Number(root.arrowOpacity)) : 45}" style="width:100%;accent-color:var(--ps-accent);cursor:pointer" />
            </div>
            <div class="ps-card">
                <div class="ps-card-title">Подсказки-вопросики [ ? ]</div>
                <div class="ps-seg ps-seg-2">
                    <button type="button" class="ps-seg-btn ${root.showHelpButtons !== false ? 'ps-on' : ''}" data-ps="set-helpbtns" data-val="1">Показывать</button>
                    <button type="button" class="ps-seg-btn ${root.showHelpButtons === false ? 'ps-on' : ''}" data-ps="set-helpbtns" data-val="0">Отключить</button>
                </div>
            </div>
            <div class="ps-card">
                <div class="ps-card-title">Кнопка «Арт» под сообщениями в чате</div>
                <div class="ps-seg ps-seg-2">
                    <button type="button" class="ps-seg-btn ${root.showBotButton ? 'ps-on' : ''}" data-ps="set-botbtn" data-val="1">Показывать</button>
                    <button type="button" class="ps-seg-btn ${!root.showBotButton ? 'ps-on' : ''}" data-ps="set-botbtn" data-val="0">Скрыть</button>
                </div>
            </div>
        `;
    }

    // Inspector (opened from [ >_ ] top-bar button — ALL technical diagnostics, attached refs, model IDs & raw prompts live strictly here!)
    const tab = runtime.inspectorTab;
    const diag = tab === 'art' ? lastRequestDiagnostics.art : lastRequestDiagnostics.llm;
    const ac = diag?.artContext || null;
    const ep = diag?.extensionPrompts || null;
    const elapsed = diag ? Math.max(0, Math.round(((diag.finishedAt || Date.now()) - diag.startedAt) / 100) / 10) : 0;

    return `
        ${backHeader('Инспектор запросов (тех. детали)')}
        <div class="ps-seg ps-seg-2">
            <button type="button" class="ps-seg-btn ${tab === 'art' ? 'ps-on' : ''}" data-ps="insp-tab" data-itab="art">1. Арт-ген и Рефы</button>
            <button type="button" class="ps-seg-btn ${tab === 'llm' ? 'ps-on' : ''}" data-ps="insp-tab" data-itab="llm">2. Текстовый ИИ</button>
        </div>
        ${!diag ? `
            <div class="ps-card" style="text-align:center;padding:24px 14px">
                <strong>Пока нет запросов в этой вкладке</strong>
                <div class="ps-sub">Создайте арт через кнопку «Арт» в чате — здесь появятся все отправленные рефы, модель, пропорции и точные промпты.</div>
            </div>
        ` : `
            <div class="ps-card">
                <div class="ps-card-title">
                    <span style="color:${diag.ok === false ? '#ef7b7b' : 'var(--ps-accent)'}">${esc(diag.status)}</span>
                    <span class="ps-sub">${elapsed} сек.</span>
                </div>
                ${ac ? `<div class="ps-sub">Профиль: <strong style="color:var(--ps-text)">${esc(ac.profileName)}</strong> · ${esc(ac.apiType)} · <code>${esc(ac.model)}</code> (${esc(ac.aspectRatio)})</div>` : ''}
                ${ep ? `<div class="ps-sub">Режим: <strong style="color:var(--ps-text)">${esc(ep.modeLabel)}</strong></div>` : ''}
                ${tab === 'art' && diag.responsePreview ? `
                    <pre class="ps-pre" style="margin-top:8px;${diag.ok === false ? 'border-color:rgba(239,123,123,0.45);color:#f3b4b4' : ''}">${esc(diag.responsePreview)}</pre>
                ` : ''}
                ${tab === 'art' && diag.requestBody ? `
                    <details class="ps-details" style="margin-top:8px">
                        <summary class="ps-details-sum">${diag.requestBody.includes('\"apiFields\"') ? 'API-параметры после обработки провайдером' : 'Настройки моста (не тело API-запроса)'}</summary>
                        <pre class="ps-pre" style="margin-top:6px">${esc(diag.requestBody)}</pre>
                    </details>
                ` : ''}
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
                    <div class="ps-card-title">
                        <span>Итоговый промпт, ушедший в Арт-ген</span>
                        <span style="color:var(--ps-accent);font-size:11.5px">${esc(ac.styleName || '')}</span>
                    </div>
                    <pre class="ps-pre">${esc(ac.finalCombinedPrompt || ac.rawScenePrompt)}</pre>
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

                        ${(() => {
                            const photoOn = cMode === 'art_only' || cMode === 'both';
                            const storyOn = cMode === 'text_only' || cMode === 'both';
                            const hasStory = Boolean(g.sceneScope === 'new_scene' || g.isArtPlusStory || effectiveDesc);
                            return `
                                <div style="display:flex;gap:6px;flex-wrap:wrap">
                                    <button type="button" class="pa-mini-btn ${photoOn ? 'pa-on' : ''}" data-ps="toggle-alb-photo" data-gid="${esc(g.id)}" style="flex:1;justify-content:center">
                                        ${ICONS.eye}<span>Показать сам рисунок Боту: ${photoOn ? 'Вкл' : 'Выкл'}</span>
                                    </button>
                                    ${hasStory ? `
                                        <button type="button" class="pa-mini-btn ${storyOn ? 'pa-on' : ''}" data-ps="toggle-alb-story" data-gid="${esc(g.id)}">
                                            <span>Показать описание Боту: ${storyOn ? 'Вкл' : 'Выкл'}</span>
                                        </button>
                                    ` : ''}
                                </div>
                                ${hasStory ? `
                                    <details class="ps-album-details">
                                        <summary>
                                            <span>Сюжетный блок</span>
                                            <span class="ps-sub" data-alb-wcnt="${esc(g.id)}">${wordCnt > 0 ? `${wordCnt} сл.` : 'пусто'}</span>
                                        </summary>
                                        <div class="ps-album-details-body">
                                            <textarea class="ps-ta" style="min-height:110px" data-alb-desc="${esc(g.id)}" placeholder="Новые события и реплики сцены...">${esc(effectiveDesc)}</textarea>
                                        </div>
                                    </details>
                                ` : ''}
                            `;
                        })()}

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
    const prevViewSig = `${runtime.bottomTab}:${runtime.homeSubScreen}`;
    const sameScreen = win.dataset.viewSig === prevViewSig;
    const prevBodyScroll = sameScreen ? (win.querySelector('.ps-body')?.scrollTop || 0) : 0;
    const prevGridScroll = sameScreen ? (win.querySelector('.ps-ref-grid')?.scrollTop || 0) : 0;
    const prevTrayScroll = sameScreen ? (win.querySelector('.ps-picked-list')?.scrollTop || 0) : 0;
    const root = getRootConfig();
    const profInfo = getActiveProfile(root);
    const { cfg } = profInfo;
    win.setAttribute('data-theme', root.theme || 'dore');
    win.dataset.viewSig = prevViewSig;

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
                <button type="button" class="ps-top-btn ps-sq ${runtime.homeSubScreen === 'inspector' ? 'ps-on' : ''}" data-ps="sub" data-sub="inspector" title="Инспектор запросов (тех. детали)">${ICONS.inspector}</button>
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

    if (sameScreen) {
        const nextBody = win.querySelector('.ps-body');
        if (nextBody && prevBodyScroll > 0) nextBody.scrollTop = prevBodyScroll;
        const nextGrid = win.querySelector('.ps-ref-grid');
        if (nextGrid && prevGridScroll > 0) nextGrid.scrollTop = prevGridScroll;
        const nextTray = win.querySelector('.ps-picked-list');
        if (nextTray && prevTrayScroll > 0) nextTray.scrollTop = prevTrayScroll;
    }

    // Bind dynamic inputs
    win.querySelector('#ps-new-preset-in')?.addEventListener('input', (e) => { runtime.newPresetName = e.target.value; });
    win.querySelector('#ps-profile-sel')?.addEventListener('change', (e) => {
        runtime.siModelManualOpenWin = false;
        cfg.imageProfileId = e.target.value;
        const nextInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource || 'auto', cfg.imageProfileId);
        if (cfg.imageAspectRatio && cfg.imageAspectRatio !== 'ai_auto' && cfg.imageAspectRatio !== 'native') {
            cfg.imageAspectRatio = coerceAspectToSupported(cfg.imageAspectRatio, nextInfo.supportedIds);
        }
        saveRootConfig();
        renderAllChatMessages();
        renderMainArtbookWindow();
    });
    const applyWinModelAndSync = (nextModelVal) => {
        const clean = String(nextModelVal || '').trim();
        if (!clean) return false;
        const res = setSillyImagesProfileModel(clean, cfg.imageSource || 'auto', cfg.imageProfileId);
        if (!res.ok) {
            if (typeof toastr !== 'undefined') toastr.warning(res.reason || 'Не удалось обновить модель.');
            return false;
        }
        const nextInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource || 'auto', cfg.imageProfileId);
        if (cfg.imageAspectRatio && cfg.imageAspectRatio !== 'ai_auto' && cfg.imageAspectRatio !== 'native') {
            cfg.imageAspectRatio = coerceAspectToSupported(cfg.imageAspectRatio, nextInfo.supportedIds);
        }
        saveRootConfig();
        renderAllChatMessages();
        renderMainArtbookWindow();
        return true;
    };
    win.querySelector('#ps-model-sel')?.addEventListener('change', (e) => {
        applyWinModelAndSync(e.target.value);
    });
    const winManualModelIn = win.querySelector('#ps-model-manual-in');
    if (winManualModelIn) {
        winManualModelIn.addEventListener('input', () => { runtime.siModelManualDraftWin = winManualModelIn.value; });
        winManualModelIn.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                if (applyWinModelAndSync(winManualModelIn.value)) {
                    runtime.siModelManualOpenWin = false;
                    renderMainArtbookWindow();
                }
            } else if (e.key === 'Escape') {
                e.preventDefault();
                runtime.siModelManualOpenWin = false;
                renderMainArtbookWindow();
            }
        });
    }
    win.querySelector('#ps-style-sel')?.addEventListener('change', (e) => { cfg.imageStyleId = e.target.value; saveRootConfig(); renderAllChatMessages(); });
    win.querySelector('#ps-aspect-sel')?.addEventListener('change', (e) => { cfg.imageAspectRatio = e.target.value; saveRootConfig(); renderAllChatMessages(); });
    win.querySelector('#ps-send-char-chk')?.addEventListener('change', (e) => { cfg.sendCharAvatar = Boolean(e.target.checked); saveRootConfig(); });
    win.querySelector('#ps-send-user-chk')?.addEventListener('change', (e) => { cfg.sendUserAvatar = Boolean(e.target.checked); saveRootConfig(); });
    win.querySelector('#ps-neg-sel')?.addEventListener('change', (e) => { cfg.imageNegativeId = e.target.value; saveRootConfig(); });
    win.querySelector('#ps-ai-neg-chk')?.addEventListener('change', (e) => { cfg.aiNegativePrompt = Boolean(e.target.checked); saveRootConfig(); renderAllChatMessages(); });
    win.querySelector('#ps-custom-style')?.addEventListener('input', (e) => { cfg.customStyleText = e.target.value; cfg.stSdCustomStyle = e.target.value; saveRootConfig(); });
    win.querySelector('#ps-arrow-opacity')?.addEventListener('input', (e) => {
        const prevZero = Number(root.arrowOpacity) === 0;
        const val = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
        root.arrowOpacity = val;
        saveRootConfig();
        const opLbl = win.querySelector('[data-arrow-op-lbl]');
        if (opLbl) opLbl.textContent = `${val}%`;
        if (prevZero !== (val === 0)) {
            renderAllChatMessages();
        } else {
            document.querySelectorAll('#chat .pa-mes-host').forEach((h) => {
                h.style.setProperty('--pa-arrow-opacity', (val / 100).toFixed(2));
            });
        }
    });
    
    const mcntCustomIn = win.querySelector('#ps-mcnt-custom');
    if (mcntCustomIn) {
        mcntCustomIn.addEventListener('input', () => {
            const rawVal = String(mcntCustomIn.value || '').trim();
            if (rawVal === '') return;
            const num = Number(rawVal);
            if (Number.isFinite(num) && num >= 0) {
                const clamped = Math.max(0, Math.min(500, Math.round(num)));
                cfg.messageCount = clamped;
                saveRootConfig();
                const lbl = win.querySelector('#ps-mcnt-live-lbl');
                if (lbl) lbl.textContent = formatMessageCountLabel(clamped);
                win.querySelectorAll('[data-ps="set-mcnt"]').forEach((chip) => {
                    chip.classList.toggle('ps-on', chip.dataset.n !== 'all' && Number(chip.dataset.n) === clamped);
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
    win.querySelector('#ps-ext-stream-chk')?.addEventListener('change', (e) => {
        cfg.enableStreaming = Boolean(e.target.checked);
        saveRootConfig();
        renderMainArtbookWindow();
    });

    win.querySelector('#ps-defctx-sel')?.addEventListener('change', (e) => { cfg.defaultContextMode = e.target.value; saveRootConfig(); });
    win.querySelector('#ps-artlang-sel')?.addEventListener('change', (e) => { cfg.onArtLanguage = e.target.value; saveRootConfig(); renderMainArtbookWindow(); });
    win.querySelector('#ps-artlang-custom')?.addEventListener('input', (e) => { cfg.customOnArtLanguage = e.target.value; saveRootConfig(); });
    win.querySelector('#ps-cdensity-sel')?.addEventListener('change', (e) => { cfg.conceptDensity = e.target.value; saveRootConfig(); });
    win.querySelector('#ps-cb-concept-mode')?.addEventListener('change', (e) => { runtime.btnFormConceptMode = e.target.value; });
    win.querySelector('#ps-cb-comic-mode')?.addEventListener('change', (e) => { runtime.btnFormComicMode = e.target.value; });
    win.querySelector('#ps-cnote-ta')?.addEventListener('input', (e) => { cfg.conceptCustomNote = e.target.value; saveRootConfig(); });
    win.querySelector('#ps-cblk-custom')?.addEventListener('input', (e) => {
        const raw = String(e.target.value || '').trim();
        const clamped = raw === '' ? 0 : Math.max(0, Math.min(80, Math.round(Number(raw) || 0)));
        cfg.conceptBlockCount = clamped;
        saveRootConfig();
        win.querySelectorAll('[data-ps="set-cblk"]').forEach((c) => {
            c.classList.toggle('ps-on', Number(c.dataset.n) === clamped);
        });
    });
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
        const cat = win.querySelector('#ps-cb-cat-sel');
        const w = win.querySelector('#ps-cb-wish');
        const p = win.querySelector('#ps-cb-prompt');
        const nc = win.querySelector('#ps-new-cat-in');
        if (n) runtime.btnFormName = n.value;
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
            const chosenBtnLang = runtime.btnFormPromptLang || root.aiHelperPromptLang || 'en';
            const task = buildUniversalCustomButtonPromptTask(
                wish,
                runtime.btnFormType,
                runtime.btnFormAllowChars,
                chosenBtnLang,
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
                    stream: cfg.enableStreaming !== false,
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
        const savedCharsMode = runtime.btnFormType === 'portrait' ? 'yes' : (runtime.btnFormAllowChars === 'auto' ? 'auto' : (runtime.btnFormAllowChars ? 'yes' : 'no'));
        if (runtime.editingBtnId) {
            const hit = root.customButtons.find((x) => x.id === runtime.editingBtnId);
            if (hit) {
                hit.name = name;
                hit.categoryId = runtime.btnFormCategoryId || 'cat_custom';
                hit.buttonType = runtime.btnFormType || 'special';
                hit.conceptMode = runtime.btnFormConceptMode || 'auto';
                hit.conceptTextMode = runtime.btnFormConceptTextMode || 'auto';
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
                categoryId: runtime.btnFormCategoryId || 'cat_custom',
                buttonType: runtime.btnFormType || 'special',
                conceptMode: runtime.btnFormConceptMode || 'auto',
                conceptTextMode: runtime.btnFormConceptTextMode || 'auto',
                comicMode: runtime.btnFormComicMode || '',
                charsMode: savedCharsMode,
                allowCharacters: savedCharsMode !== 'no',
                defaultScope: runtime.btnFormScope,
                prompt,
            });
        }
        runtime.editingBtnId = '';
        runtime.btnFormName = '';
        runtime.btnFormWish = '';
        runtime.btnFormPrompt = '';
        runtime.btnFormConceptMode = 'auto';
        runtime.btnFormConceptTextMode = 'auto';
        runtime.btnFormComicMode = '';
        runtime.btnFormError = '';
        clearTemporaryButtonRefDraft();
        saveRootConfig();
        renderAllChatMessages();
        renderMainArtbookWindow();
    });

    win.querySelector('#ps-cb-cancel')?.addEventListener('click', () => {
        runtime.editingBtnId = '';
        runtime.btnFormName = '';
        runtime.btnFormWish = '';
        runtime.btnFormPrompt = '';
        runtime.btnFormConceptMode = 'auto';
        runtime.btnFormConceptTextMode = 'auto';
        runtime.btnFormComicMode = '';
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
                    stream: cfg.enableStreaming !== false,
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
    let albDescTimer = null;
    win.querySelectorAll('[data-alb-desc]').forEach((ta) => {
        ta.addEventListener('input', () => {
            const gid = ta.dataset.albDesc;
            const cleanVal = ta.value.trim();
            const words = cleanVal ? cleanVal.split(/\s+/).filter(Boolean).length : 0;
            const wSpan = win.querySelector(`[data-alb-wcnt="${gid}"]`);
            if (wSpan) wSpan.textContent = words > 0 ? `${words} сл.` : 'пусто';

            const albHit = root.albumIndex.find((g) => g.id === gid);
            if (albHit) {
                albHit.hiddenDescription = cleanVal;
                if (albHit.images?.length === 1) albHit.images[0].storyCaption = cleanVal;
            }
            saveRootConfig();

            if (albDescTimer) clearTimeout(albDescTimer);
            albDescTimer = setTimeout(() => {
                void syncAlbumAndChatGroup(gid, (g) => {
                    g.hiddenDescription = cleanVal;
                    if (g.images?.length === 1) g.images[0].storyCaption = cleanVal;
                }).then(() => renderAllChatMessages());
            }, 350);
        });
    });

    const refCatalog = runtime.homeSubScreen === 'art_workshop'
        ? listSillyImagesReferenceCatalog(cfg.imageSource, { includeDisabled: false })
        : [];
    const refFolders = runtime.homeSubScreen === 'art_workshop'
        ? listSillyImagesReferenceFolders(cfg.imageSource, { includeDisabled: false })
        : [];

    const syncLivePickedRefsDom = () => {
        const manualLbl = win.querySelector('[data-pa-manual-cnt]');
        if (manualLbl) manualLbl.textContent = `Вручную (${cfg.pickedRefUids.length})`;
        const curFolder = runtime.activeRefFolder !== '__all__'
            ? (refFolders.find((f) => f.id === runtime.activeRefFolder) || null)
            : null;
        const visList = curFolder ? curFolder.items : refCatalog;
        const statEl = win.querySelector('[data-pa-picked-stat]');
        if (statEl) {
            statEl.textContent = `Отмечено всего: ${cfg.pickedRefUids.length} из ${refCatalog.length}${curFolder ? ` · в папке: ${visList.filter((x) => cfg.pickedRefUids.includes(x.uid)).length}/${visList.length}` : ''}`;
        }
        win.querySelectorAll('[data-ps="toggle-ref"]').forEach((cardEl) => {
            const cUid = cardEl.dataset.uid || '';
            const ord = cfg.pickedRefUids.indexOf(cUid);
            cardEl.classList.toggle('ps-on', ord >= 0);
            const ordEl = cardEl.querySelector('[data-pa-ref-ord]');
            if (ordEl) ordEl.textContent = ord >= 0 ? String(ord + 1) : '+';
        });
        win.querySelectorAll('[data-ps="select-ref-folder"]').forEach((chipEl) => {
            const fId = chipEl.dataset.folder || '__all__';
            if (fId === '__all__') return;
            const fObj = refFolders.find((f) => f.id === fId);
            if (!fObj) return;
            const cntSpan = chipEl.querySelector('.ps-sub');
            const pCnt = fObj.items.filter((it) => cfg.pickedRefUids.includes(it.uid)).length;
            if (cntSpan) cntSpan.textContent = `(${pCnt > 0 ? `${pCnt}/` : ''}${fObj.items.length})`;
        });
        const trayEl = win.querySelector('[data-pa-picked-tray]');
        if (trayEl) {
            const prevTrayTop = trayEl.querySelector('.ps-picked-list')?.scrollTop || 0;
            trayEl.innerHTML = renderPickedReferencesTrayHtml(cfg.pickedRefUids, refCatalog);
            const nextList = trayEl.querySelector('.ps-picked-list');
            if (nextList && prevTrayTop > 0) nextList.scrollTop = prevTrayTop;
            bindTrayButtons(trayEl);
        }
    };

    const bindTrayButtons = (scopeEl) => {
        scopeEl.querySelectorAll('[data-ps="move-picked-ref"], [data-ps="remove-picked-ref"], [data-ps="refs-none"]').forEach((b) => {
            if (b.dataset.paBound === '1') return;
            b.dataset.paBound = '1';
            b.addEventListener('click', (e) => {
                e.stopPropagation();
                const bAct = b.dataset.ps;
                if (bAct === 'refs-none') {
                    cfg.pickedRefUids = [];
                    saveRootConfig();
                    syncLivePickedRefsDom();
                } else if (bAct === 'remove-picked-ref') {
                    const u = b.dataset.uid || '';
                    cfg.pickedRefUids = cfg.pickedRefUids.filter((x) => x !== u);
                    saveRootConfig();
                    syncLivePickedRefsDom();
                } else if (bAct === 'move-picked-ref') {
                    const u = b.dataset.uid || '';
                    const dir = Number(b.dataset.dir) || 0;
                    const idx = cfg.pickedRefUids.indexOf(u);
                    const nextIdx = idx + dir;
                    if (idx >= 0 && nextIdx >= 0 && nextIdx < cfg.pickedRefUids.length) {
                        const tmp = cfg.pickedRefUids[idx];
                        cfg.pickedRefUids[idx] = cfg.pickedRefUids[nextIdx];
                        cfg.pickedRefUids[nextIdx] = tmp;
                        saveRootConfig();
                        syncLivePickedRefsDom();
                    }
                }
            });
        });
    };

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
            else if (act === 'refresh-si') {
                syncActiveSillyImagesToSavedProfile(cfg.imageSource || 'auto');
                await ensureLiveSillyImagesBridge();
                renderAllChatMessages();
                renderMainArtbookWindow();
            }
            else if (act === 'fetch-win-models') {
                if (runtime.siModelsFetching) return;
                runtime.siModelsFetching = true;
                renderMainArtbookWindow();
                try {
                    const res = await fetchImageModelsForProfile(cfg.imageSource || 'auto', cfg.imageProfileId);
                    if (!res.ok) {
                        if (typeof toastr !== 'undefined') toastr.info(res.reason || 'Не удалось загрузить модели.');
                    } else if (typeof toastr !== 'undefined') {
                        toastr.success(`Загружено моделей: ${res.count}`);
                    }
                } catch (err) {
                    if (typeof toastr !== 'undefined') toastr.error(`Ошибка загрузки моделей: ${err?.message || err}`);
                } finally {
                    runtime.siModelsFetching = false;
                    renderAllChatMessages();
                    renderMainArtbookWindow();
                }
            }
            else if (act === 'open-win-manual-model') {
                const curInfo = getAvailableModelsForImageProfile(cfg.imageSource || 'auto', cfg.imageProfileId);
                runtime.siModelManualOpenWin = true;
                runtime.siModelManualDraftWin = curInfo.currentModel || '';
                renderMainArtbookWindow();
                win.querySelector('#ps-model-manual-in')?.focus();
            }
            else if (act === 'cancel-win-manual-model') {
                runtime.siModelManualOpenWin = false;
                renderMainArtbookWindow();
            }
            else if (act === 'save-win-manual-model') {
                const val = win.querySelector('#ps-model-manual-in')?.value ?? runtime.siModelManualDraftWin;
                if (applyWinModelAndSync(val)) {
                    runtime.siModelManualOpenWin = false;
                    renderMainArtbookWindow();
                }
            }
            else if (act === 'set-siref-ui') {
                const m = btn.dataset.mode;
                if (m === 'off') { cfg.useExtraSiRefs = false; cfg.imageRefMode = 'off'; }
                else if (m === 'manual') { cfg.useExtraSiRefs = true; cfg.imageRefMode = 'pick_sillyimages'; }
                else { cfg.useExtraSiRefs = true; cfg.imageRefMode = 'auto_lorebook'; }
                saveRootConfig();
                renderMainArtbookWindow();
            }
            else if (act === 'toggle-ref-folder-spoiler') {
                runtime.refFolderSpoilerOpen = !runtime.refFolderSpoilerOpen;
                renderMainArtbookWindow();
            }
            else if (act === 'select-ref-folder') {
                runtime.activeRefFolder = btn.dataset.folder || '__all__';
                runtime.refFolderSpoilerOpen = false;
                renderMainArtbookWindow();
            }
            else if (act === 'toggle-ref') {
                const uid = btn.dataset.uid;
                const i = cfg.pickedRefUids.indexOf(uid);
                if (i >= 0) cfg.pickedRefUids.splice(i, 1);
                else cfg.pickedRefUids.push(uid);
                saveRootConfig();
                syncLivePickedRefsDom();
            }
            else if (act === 'refs-all') {
                const curFolder = runtime.activeRefFolder !== '__all__'
                    ? (refFolders.find((f) => f.id === runtime.activeRefFolder) || null)
                    : null;
                const targetList = curFolder ? curFolder.items : refCatalog;
                for (const r of targetList) {
                    if (!cfg.pickedRefUids.includes(r.uid)) cfg.pickedRefUids.push(r.uid);
                }
                saveRootConfig();
                syncLivePickedRefsDom();
            }
            else if (act === 'refs-none') {
                if (btn.closest('[data-pa-picked-tray]')) {
                    cfg.pickedRefUids = [];
                } else {
                    const curFolder = runtime.activeRefFolder !== '__all__'
                        ? (refFolders.find((f) => f.id === runtime.activeRefFolder) || null)
                        : null;
                    if (curFolder) {
                        const removeSet = new Set(curFolder.items.map((r) => r.uid));
                        cfg.pickedRefUids = cfg.pickedRefUids.filter((u) => !removeSet.has(u));
                    } else {
                        cfg.pickedRefUids = [];
                    }
                }
                saveRootConfig();
                syncLivePickedRefsDom();
            }
            else if (act === 'remove-picked-ref') {
                const u = btn.dataset.uid || '';
                cfg.pickedRefUids = cfg.pickedRefUids.filter((x) => x !== u);
                saveRootConfig();
                syncLivePickedRefsDom();
            }
            else if (act === 'move-picked-ref') {
                const u = btn.dataset.uid || '';
                const dir = Number(btn.dataset.dir) || 0;
                const idx = cfg.pickedRefUids.indexOf(u);
                const nextIdx = idx + dir;
                if (idx >= 0 && nextIdx >= 0 && nextIdx < cfg.pickedRefUids.length) {
                    const tmp = cfg.pickedRefUids[idx];
                    cfg.pickedRefUids[idx] = cfg.pickedRefUids[nextIdx];
                    cfg.pickedRefUids[nextIdx] = tmp;
                    saveRootConfig();
                    syncLivePickedRefsDom();
                }
            }
            else if (act === 'clear-all-pins') { root.pinnedContextArts = []; saveRootConfig(); renderAllChatMessages(); renderMainArtbookWindow(); }
            else if (act === 'set-mcnt') {
                cfg.messageCount = normalizeMessageCountSetting(btn.dataset.n);
                saveRootConfig();
                renderMainArtbookWindow();
            }
            else if (act === 'set-effort') { cfg.reasoningEffort = btn.dataset.ef || 'auto'; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'set-trans') { cfg.transportMode = btn.dataset.val; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'toggle-alb-photo') {
                const gid = btn.dataset.gid;
                const hit = root.albumIndex.find((g) => g.id === gid);
                if (hit) {
                    const cur = hit.contextMode === 'text' ? 'text_only' : (hit.contextMode || 'none');
                    const pOn = cur === 'art_only' || cur === 'both';
                    const sOn = cur === 'text_only' || cur === 'both';
                    const nextMode = !pOn ? (sOn ? 'both' : 'art_only') : (sOn ? 'text_only' : 'none');
                    await syncAlbumAndChatGroup(gid, (g) => { g.contextMode = nextMode; });
                    renderAllChatMessages();
                    renderMainArtbookWindow();
                }
            }
            else if (act === 'toggle-alb-story') {
                const gid = btn.dataset.gid;
                const hit = root.albumIndex.find((g) => g.id === gid);
                if (hit) {
                    const cur = hit.contextMode === 'text' ? 'text_only' : (hit.contextMode || 'none');
                    const pOn = cur === 'art_only' || cur === 'both';
                    const sOn = cur === 'text_only' || cur === 'both';
                    const nextMode = !sOn ? (pOn ? 'both' : 'text_only') : (pOn ? 'art_only' : 'none');
                    await syncAlbumAndChatGroup(gid, (g) => { g.contextMode = nextMode; });
                    renderAllChatMessages();
                    renderMainArtbookWindow();
                }
            }
            else if (act === 'set-ctxtmode') { cfg.conceptTextMode = btn.dataset.val || 'none'; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'set-styleorder') { cfg.styleOrder = btn.dataset.val === 'prompt_first' ? 'prompt_first' : 'style_first'; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'set-cnum') { cfg.conceptNumbering = btn.dataset.val || 'auto'; saveRootConfig(); renderAllChatMessages(); renderMainArtbookWindow(); }
            else if (act === 'set-cblk') { cfg.conceptBlockCount = Math.max(0, Math.min(80, Math.round(Number(btn.dataset.n) || 0))); saveRootConfig(); renderAllChatMessages(); renderMainArtbookWindow(); }
            else if (act === 'set-cauto') { cfg.comicAutoContinuity = btn.dataset.val === '1'; saveRootConfig(); renderAllChatMessages(); renderMainArtbookWindow(); }
            else if (act === 'del-cat') {
                const cid = btn.dataset.cid;
                root.categories = root.categories.filter((c) => c.id !== cid || c.builtin);
                root.customButtons.forEach((b) => { if (b.categoryId === cid) b.categoryId = 'cat_custom'; });
                saveRootConfig();
                renderAllChatMessages();
                renderMainArtbookWindow();
            }
            else if (act === 'cb-type') { syncCbForm(); runtime.btnFormType = btn.dataset.tp; if (runtime.btnFormType === 'portrait') runtime.btnFormAllowChars = true; renderMainArtbookWindow(); }
            else if (act === 'cb-chars') {
                syncCbForm();
                runtime.btnFormAllowChars = btn.dataset.val === 'auto' ? 'auto' : (btn.dataset.val === '1');
                renderMainArtbookWindow();
            }
            else if (act === 'cb-scope') { syncCbForm(); runtime.btnFormScope = btn.dataset.sc; renderMainArtbookWindow(); }
            else if (act === 'cb-ctxt') { syncCbForm(); runtime.btnFormConceptTextMode = btn.dataset.val || 'auto'; renderMainArtbookWindow(); }
            else if (act === 'cb-lang') { syncCbForm(); runtime.btnFormPromptLang = btn.dataset.val === 'ru' ? 'ru' : 'en'; root.aiHelperPromptLang = runtime.btnFormPromptLang; saveRootConfig(); renderMainArtbookWindow(); }
            else if (act === 'edit-cb') {
                const cb = root.customButtons.find((x) => x.id === btn.dataset.id);
                if (!cb) return;
                clearTemporaryButtonRefDraft();
                runtime.btnFormWish = '';
                runtime.btnFormError = '';
                runtime.editingBtnId = cb.id;
                runtime.btnFormName = cb.name;
                runtime.btnFormCategoryId = cb.categoryId || 'cat_custom';
                runtime.btnFormType = cb.buttonType || 'special';
                runtime.btnFormConceptMode = cb.conceptMode || 'auto';
                runtime.btnFormConceptTextMode = cb.conceptTextMode || 'auto';
                runtime.btnFormComicMode = cb.comicMode || '';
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

    const bootRoot = getRootConfig();
    void ensureLiveSillyImagesBridge();
    mountMagicWandItem();
    mountExtensionsDrawer();
    renderAllChatMessages();
    const saveSlimFn = () => {
        if (typeof ctx?.saveSettingsDebounced === 'function') ctx.saveSettingsDebounced();
        else if (typeof ctx?.saveSettings === 'function') ctx.saveSettings();
    };
    void hydrateAlbumVaultFromServer(bootRoot, {
        saveSettingsFn: saveSlimFn,
        onUpdated: () => {
            renderAllChatMessages();
            if (settingsDlg?.open) renderMainArtbookWindow();
        },
    });
    void rescueInlineChatArtsInBackground(bootRoot, () => saveChatIfSameSession());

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
                runtime.slotStatusByKey.clear();
                syncWandStyleSelect();
                void rescueInlineChatArtsInBackground(getRootConfig(), () => saveChatIfSameSession());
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
    for (const sub of ['preset_mode', 'transport', 'art_memory', 'art_workshop', 'formats', 'buttons', 'refining', 'themes', 'inspector']) {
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

