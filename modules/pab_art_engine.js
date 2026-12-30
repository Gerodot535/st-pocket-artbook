import {
    getTavernContext,
    buildAspectOptionList,
    getTargetCanvasDimensions,
    parseAspectRatioNumber,
    rollRandomSupportedAspectRatio,
    sanitizeAspectForProvider,
    DEFAULT_IMAGE_REQUEST_TIMEOUT_MS,
    lastRequestDiagnostics,
    sanitizeUrlForLog,
    urlToDataUrl,
} from './pab_core_utils.js?v=1.9.4-beta-my921su5';

// ── SILLYIMAGES & PROVIDER ADAPTER ──

export const KNOWN_IMAGE_EXTENSION_KEYS = Object.freeze([
    'inline_image_gen', // Official 0xl0cal/sillyimages MODULE_NAME
    'sillyimages',
    'inline_image_generation',
]);

export const SILLYIMAGES_DEFAULT_ENDPOINTS = Object.freeze({
    xai: 'https://api.x.ai',
    naistera: 'https://naistera.org',
    novelai: 'https://image.novelai.net',
    openrouter: 'https://openrouter.ai/api/v1',
    electronhub: 'https://api.electronhub.ai',
    void: 'https://api.voidai.app',
    a1111: 'http://127.0.0.1:7860',
});

export const SUPPORTED_SILLYIMAGES_PROVIDERS = Object.freeze([
    'openai',
    'xai',
    'gemini',
    'openrouter',
    'electronhub',
    'naistera',
    'novelai',
    'void',
    'a1111',
    'pollinations',
]);

export const NOVELAI_MODELS = Object.freeze({
    'nai-diffusion-5-full': 'NovelAI V5 Full',
    'nai-diffusion-5-full-medium': 'NovelAI V5 Full Medium',
    'nai-diffusion-5-curated': 'NovelAI V5 Curated',
    'nai-diffusion-4-5-full': 'NovelAI V4.5 Full',
    'nai-diffusion-4-5-curated': 'NovelAI V4.5 Curated',
});

// Exact connection profile schema from 0xl0cal/sillyimages src/settings.js
export const SILLYIMAGES_DEFAULT_CONNECTION_FIELDS = Object.freeze({
    apiType: 'openai',
    endpoint: '',
    rawEndpoint: false,
    apiKey: '',
    model: '',
    size: '1024x1024',
    quality: 'standard',
    aspectRatio: '1:1',
    imageSize: '1K',
    xaiAspectRatio: '1:1',
    xaiResolution: '1k',
    xaiQuality: 'medium',
    naisteraAspectRatio: '1:1',
    naisteraModel: '',
    naisteraNegativePrompt: '',
    naisteraSteps: 23,
    naisteraCfgScale: 7,
    naisteraCfgRescale: 0,
    naisteraSampler: 'k_euler_ancestral',
    naisteraPolling: false,
    naisteraPollIntervalMs: 3000,
    naisteraPollTimeoutMs: 480000,
    novelaiNeverSpendAnlas: true,
    novelaiResolution: 'normal',
    novelaiAspectRatio: '2:3',
    novelaiSteps: 23,
    novelaiCfgScale: 7,
    novelaiCfgRescale: 0,
    novelaiSampler: 'k_euler_ancestral',
    novelaiNoiseSchedule: 'karras',
    novelaiSeed: -1,
    novelaiSkipCfgAboveSigma: 0,
    novelaiNegativePrompt: '',
    a1111Width: 512,
    a1111Height: 512,
    a1111Steps: 20,
    a1111CfgScale: 7,
    a1111Sampler: 'Euler a',
    a1111PromptPrefix: '',
    a1111NegativePrompt: '',
    a1111Seed: -1,
});

export function normalizeProviderEndpoint(apiType, rawEndpointStr) {
    const trimmed = String(rawEndpointStr || '').trim().replace(/\/+$/, '');
    if (!trimmed) {
        return SILLYIMAGES_DEFAULT_ENDPOINTS[apiType] || '';
    }
    if (apiType === 'naistera') {
        return trimmed.replace(/\/api\/(?:generate|models)$/i, '');
    }
    if (apiType === 'xai') {
        return trimmed.replace(/\/v1$/i, '');
    }
    return trimmed;
}

function isKnownSillyImagesForkFolderSlug(slug) {
    const low = String(slug || '').toLowerCase().trim();
    if (!low) return false;
    return low.includes('sillyimages')
        || low.includes('sillywardrobe')
        || low.includes('nya-imagen')
        || low.includes('nyaimagen')
        || low.includes('inline-image-gen')
        || low.includes('inline_image_gen')
        || low.includes('slayimages')
        || low.includes('slay-images')
        || low.includes('slay_images');
}

function getMountedThirdPartyExtensionSlugs() {
    const mounted = new Set();
    if (!isRealBrowserRuntime()) return mounted;
    const ourSlugs = new Set([
        'st-pocket-artbook',
        'st-nexus-match-forge',
        'st-pocket-persona',
        'st-pocket-codex',
        'st-pocket-blocks',
        'st-gemini-signature-filter',
        'between-lines-loader',
    ]);
    try {
        if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
            for (const el of document.querySelectorAll('script[src], link[href]')) {
                const raw = String(el.getAttribute('src') || el.getAttribute('href') || '');
                const m = raw.match(/\/scripts\/extensions\/third-party\/([^/?#]+)\/(?:index\.js|style\.css)(?:[?#]|$)/i);
                if (m?.[1] && !ourSlugs.has(m[1].toLowerCase())) mounted.add(m[1]);
            }
        }
    } catch {}
    try {
        if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
            for (const entry of performance.getEntriesByType('resource')) {
                const name = String(entry?.name || '');
                const m = name.match(/\/scripts\/extensions\/third-party\/([^/?#]+)\/(?:index\.js|src\/[a-zA-Z0-9_./-]+\.js)(?:[?#]|$)/i);
                if (m?.[1] && !ourSlugs.has(m[1].toLowerCase())) mounted.add(m[1]);
            }
        }
    } catch {}
    return mounted;
}

function isImageExtensionDisabledInTavern(bucketKey, cfgObj, disabledList = []) {
    if (!cfgObj || typeof cfgObj !== 'object') return true;
    if (cfgObj.enabled === false) return true;

    const normDisabled = (Array.isArray(disabledList) ? disabledList : []).map((d) => String(d || '').toLowerCase());
    if (!normDisabled.length) return false;

    const keyLow = String(bucketKey || '').toLowerCase();
    // If any live SillyImages / SillyWardrobe / Nya-Imagen fork is actively mounted in SillyTavern DOM
    // (or liveSillyImagesBridge already resolved), disabling an older duplicate folder (e.g. third-party/sillyimages
    // while third-party/sillywardrobe3-0 is active) MUST NOT mark inline_image_gen as disabled!
    if (keyLow === 'inline_image_gen') {
        if (liveSillyImagesBridge) return false;
        const mountedSlugs = getMountedThirdPartyExtensionSlugs();
        for (const slug of mountedSlugs) {
            const lowSlug = slug.toLowerCase();
            const slugExplicitlyDisabled = normDisabled.some((d) => d === lowSlug || d.endsWith('/' + lowSlug));
            if (!slugExplicitlyDisabled && isKnownSillyImagesForkFolderSlug(lowSlug)) {
                return false;
            }
        }
    }

    return normDisabled.some((entry) => {
        if (entry === keyLow || entry.endsWith('/' + keyLow)) return true;
        if (keyLow === 'inline_image_gen' && isKnownSillyImagesForkFolderSlug(entry)) {
            return true;
        }
        if (keyLow === 'slay_image_gen' && entry.includes('slay')) return true;
        return false;
    });
}

function resolveBucketModel(v) {
    if (!v || typeof v !== 'object') return '';
    if (v.apiType === 'naistera') {
        return String(v.naisteraModel ?? v.model ?? '').trim();
    }
    if (v.apiType === 'novelai') {
        if (v.novelaiModel === '__custom__') return String(v.novelaiCustomModel || '').trim();
        return String(v.model ?? v.novelaiModel ?? '').trim();
    }
    return String(v.model ?? '').trim();
}

function formatReferencesForLiveProvider(imageRefs, refFmt, providerId, isSplitFork = false) {
    if (!Array.isArray(imageRefs) || imageRefs.length === 0) return [];
    const provLow = String(providerId || '').toLowerCase();
    // In SillyWardrobe 3.0 / Nya-Imagen (split providers fork):
    // - gemini & naistera use getReferenceImage(ref) / getReferenceDescription(ref) -> object { image, description, source }
    // - openrouter & void push bare dataUrl strings directly into image_url.url
    // - openai passes bare base64 strings directly into base64ToBlob(ref)
    // - novelai sends bare base64 strings inside reference_images[]
    if (isSplitFork && (provLow === 'openai' || provLow === 'openrouter' || provLow === 'void' || provLow === 'novelai' || provLow === 'electronhub')) {
        return imageRefs.map((r) => (refFmt === 'dataUrl' ? r.dataUrl : r.base64)).filter(Boolean);
    }
    return imageRefs.map((r) => ({
        image: refFmt === 'dataUrl' ? r.dataUrl : r.base64,
        description: '',
        source: 'additional',
    }));
}

let liveSillyImagesBridge = null;
let liveSillyImagesBridgePromise = null;
const liveSillyImagesReadyListeners = new Set();

function isRealBrowserRuntime() {
    return typeof window !== 'undefined'
        && typeof document !== 'undefined'
        && !(typeof process !== 'undefined' && process.versions?.node);
}

function discoverLiveSillyImagesBasePaths() {
    const bases = new Set();
    const fallbackBases = new Set();
    try {
        if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
            for (const entry of performance.getEntriesByType('resource')) {
                const name = String(entry?.name || '');
                const m = name.match(/^(https?:\/\/[^?#]+?\/scripts\/extensions\/third-party\/([^/?#]+))\/(?:index\.js|style\.css|src\/[a-zA-Z0-9_./-]+\.js)(?:[?#]|$)/i);
                if (m?.[1] && m?.[2]) {
                    if (isKnownSillyImagesForkFolderSlug(m[2]) || /\/src\/(?:providers|settings|references)\.js/i.test(name)) {
                        bases.add(m[1]);
                    }
                }
            }
        }
    } catch {}
    try {
        if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
            for (const el of document.querySelectorAll('script[src], link[href]')) {
                const raw = String(el.getAttribute('src') || el.getAttribute('href') || '');
                const m = raw.match(/^(.*\/scripts\/extensions\/third-party\/([^/?#]+))\/(?:index\.js|style\.css)(?:[?#]|$)/i);
                if (m?.[1] && m?.[2]) {
                    if (isKnownSillyImagesForkFolderSlug(m[2])) {
                        bases.add(m[1]);
                    } else if (!m[2].toLowerCase().startsWith('st-pocket-') && !m[2].toLowerCase().startsWith('st-nexus-')) {
                        fallbackBases.add(m[1]);
                    }
                }
            }
        }
    } catch {}

    // Only probe fallback paths if SillyImages settings actually exist in Tavern, avoiding 404 console noise for ST-SD-only users
    const ctx = getTavernContext();
    const ext = ctx?.extensionSettings || {};
    const hasIigBucket = Boolean(ext.inline_image_gen || ext.sillyimages || ext.inline_image_generation);
    if (bases.size === 0 && hasIigBucket) {
        const disabledLow = new Set((Array.isArray(ext.disabledExtensions) ? ext.disabledExtensions : []).map((d) => String(d || '').toLowerCase()));
        for (const candSlug of ['sillywardrobe3-0', 'sillywardrobe', 'nya-imagen', 'sillyimages', 'SillyImages', 'slayimages']) {
            if (!disabledLow.has(`third-party/${candSlug.toLowerCase()}`)) {
                bases.add(`/scripts/extensions/third-party/${candSlug}`);
            }
        }
        for (const fb of fallbackBases) bases.add(fb);
    }
    return [...bases];
}

export function onLiveSillyImagesBridgeReady(listener) {
    if (typeof listener !== 'function') return () => {};
    liveSillyImagesReadyListeners.add(listener);
    if (liveSillyImagesBridge) {
        try { listener(liveSillyImagesBridge); } catch {}
    }
    return () => liveSillyImagesReadyListeners.delete(listener);
}

let liveSillyImagesTestInjected = false;

export function __setLiveSillyImagesBridgeForTests(mockBridge = null) {
    liveSillyImagesBridge = mockBridge || null;
    liveSillyImagesBridgePromise = null;
    liveSillyImagesTestInjected = Boolean(mockBridge);
}

export async function ensureLiveSillyImagesBridge({ forceReload = false } = {}) {
    if (!forceReload && liveSillyImagesBridge) return liveSillyImagesBridge;
    if (!isRealBrowserRuntime()) return liveSillyImagesBridge;
    if (!forceReload && liveSillyImagesBridgePromise) return await liveSillyImagesBridgePromise;

    liveSillyImagesBridgePromise = (async () => {
        for (const base of discoverLiveSillyImagesBasePaths()) {
            try {
                const providersMod = await import(`${base}/src/providers.js`);
                if (!providersMod || typeof providersMod.resolveActiveProvider !== 'function') continue;
                const [capsMod, settingsMod] = await Promise.all([
                    import(`${base}/src/providers/caps.js`).catch(() => import(`${base}/src/modelCapabilities.js`).catch(() => null)),
                    import(`${base}/src/settings.js`).catch(() => null),
                ]);
                if (settingsMod?.MODULE_NAME && !KNOWN_IMAGE_EXTENSION_KEYS.includes(settingsMod.MODULE_NAME)) {
                    // Only bind to genuine inline_image_gen / SillyImages family modules
                    continue;
                }
                const bridge = {
                    basePath: base,
                    isSplitProvidersFork: Boolean(capsMod && typeof providersMod.VoidProvider === 'function'),
                    resolveActiveProvider: providersMod.resolveActiveProvider,
                    getActiveProviderMaxReferences: providersMod.getActiveProviderMaxReferences,
                    getProviderById: providersMod.getProviderById,
                    getAllProviders: providersMod.getAllProviders,
                    validateSettings: providersMod.validateSettings,
                    classifyGeminiModel: capsMod?.classifyGeminiModel || providersMod.classifyGeminiModel,
                    getGeminiCapabilities: capsMod?.getGeminiCapabilities || providersMod.getGeminiCapabilities,
                    classifyOpenRouterModel: capsMod?.classifyOpenRouterModel || providersMod.classifyOpenRouterModel,
                    isGeminiOpenRouterModel: capsMod?.isGeminiOpenRouterModel,
                    getOpenRouterCapabilities: capsMod?.getOpenRouterCapabilities || providersMod.getOpenRouterCapabilities,
                    classifyOpenAIModel: capsMod?.classifyOpenAIModel,
                    isGptImageFamily: capsMod?.isGptImageFamily,
                    getOpenAIModelMaxReferences: capsMod?.getOpenAIModelMaxReferences,
                    aspectRatioToSize: capsMod?.aspectRatioToSize,
                    normalizeQualityForModel: capsMod?.normalizeQualityForModel,
                    setLastRequestSnapshot: typeof settingsMod?.setLastRequestSnapshot === 'function' ? settingsMod.setLastRequestSnapshot : null,
                    iigLog: typeof settingsMod?.iigLog === 'function' ? settingsMod.iigLog : null,
                    saveCurrentIntoProfile: typeof settingsMod?.saveCurrentIntoProfile === 'function' ? settingsMod.saveCurrentIntoProfile : null,
                    NAISTERA_MODELS: Array.isArray(settingsMod?.NAISTERA_MODELS) ? settingsMod.NAISTERA_MODELS : null,
                    NOVELAI_MODELS: Array.isArray(settingsMod?.NOVELAI_MODELS) ? settingsMod.NOVELAI_MODELS : null,
                    CONNECTION_FIELDS: Array.isArray(settingsMod?.CONNECTION_FIELDS) ? settingsMod.CONNECTION_FIELDS : null,
                    MAX_ADDITIONAL_REFERENCES: Number(settingsMod?.MAX_ADDITIONAL_REFERENCES) || 256,
                    MAX_GENERATION_REFERENCE_IMAGES: Number(settingsMod?.MAX_GENERATION_REFERENCE_IMAGES) || 5,
                };
                const changed = !liveSillyImagesBridge || liveSillyImagesBridge.basePath !== bridge.basePath;
                liveSillyImagesBridge = bridge;
                if (changed) {
                    for (const fn of liveSillyImagesReadyListeners) {
                        try { fn(bridge); } catch {}
                    }
                }
                return bridge;
            } catch {
                // Continue probing next candidate base path
            }
        }
        return liveSillyImagesBridge;
    })();

    try {
        return await liveSillyImagesBridgePromise;
    } finally {
        liveSillyImagesBridgePromise = null;
    }
}

if (isRealBrowserRuntime()) {
    void ensureLiveSillyImagesBridge();
}

function buildSillyImagesRuntimeSettings(imgCfg) {
    if (!imgCfg || typeof imgCfg !== 'object') return {};
    const apiType = String(imgCfg.apiType || '').toLowerCase().trim();
    const rawResolvedModel = resolveBucketModel(imgCfg);
    const cleanedModel = apiType === 'gemini'
        ? rawResolvedModel.replace(/^models\//i, '')
        : rawResolvedModel;
    const rawEp = imgCfg.rawConfiguredEndpoint !== undefined
        ? String(imgCfg.rawConfiguredEndpoint ?? '')
        : String(imgCfg.endpoint ?? '');
    return {
        ...imgCfg,
        apiType,
        endpoint: rawEp,
        model: cleanedModel,
        naisteraModel: apiType === 'naistera'
            ? (cleanedModel || String(imgCfg.naisteraModel || '').trim())
            : String(imgCfg.naisteraModel || '').trim(),
    };
}

export function getModelMaxReferenceImages(imgCfg) {
    if (!imgCfg || typeof imgCfg !== 'object') return 0;
    const apiType = String(imgCfg.apiType || '').toLowerCase().trim();
    const model = resolveBucketModel(imgCfg).toLowerCase();
    const endpoint = String(imgCfg.endpoint || '').toLowerCase();

    if (apiType === 'pollinations' || endpoint.includes('pollinations.ai')) {
        return 0;
    }

    // 1. Direct live delegation to installed SillyImages when loaded in SillyTavern
    if (liveSillyImagesBridge && !(apiType === 'openai' && endpoint.includes('google-ai'))) {
        const siSettings = buildSillyImagesRuntimeSettings(imgCfg);
        const liveProvider = typeof liveSillyImagesBridge.resolveActiveProvider === 'function'
            ? liveSillyImagesBridge.resolveActiveProvider(siSettings)
            : null;
        if (liveProvider) {
            if (typeof liveProvider.supportsReferences === 'function' && liveProvider.supportsReferences(siSettings) === false) {
                return 0;
            }
            if (typeof liveSillyImagesBridge.getActiveProviderMaxReferences === 'function') {
                const liveMax = Number(liveSillyImagesBridge.getActiveProviderMaxReferences(siSettings));
                if (/nano[- ]banana[- ][2-9]\b/.test(model) && liveMax > 0 && liveMax < 14) {
                    return 14;
                }
                if (Number.isFinite(liveMax) && liveMax >= 0) return liveMax;
            }
            const capMax = Number(liveProvider.capabilities?.referencesMaxCount);
            if (Number.isFinite(capMax) && capMax >= 0) return capMax;
        }
    }

    // 2. Offline / unit-test fallback when live SillyImages ES modules are not mounted
    const classifyGem = (m) => {
        if (m.includes('gemini-3.1-flash-image') || /nano[- ]banana[- ][2-9]\b/.test(m) || m.includes('gemini-4')) return 14;
        if (m.includes('gemini-3-pro-image') || m.includes('nano-banana-pro') || m.includes('nano banana pro')) return 11;
        if (m.includes('gemini-2.5-flash-image') || m.includes('nano-banana')) return 3;
        return 0;
    };

    if (apiType === 'gemini' || (apiType === 'openai' && endpoint.includes('google-ai'))) {
        return classifyGem(model) || 5;
    }
    if (apiType === 'openrouter') {
        return classifyGem(model) || 5;
    }
    if (apiType === 'xai') {
        return 3;
    }
    if (apiType === 'openai' || apiType === 'electronhub') {
        if (model.includes('gpt-image')) return apiType === 'electronhub' ? 1 : 10;
        if ((model.includes('flux') && model.includes('kontext')) || model.includes('dall-e-2')) return 1;
        return 0;
    }
    if (apiType === 'naistera') {
        if (/^novelai(?:-|$)/i.test(model)) return 0;
        return 14;
    }
    return 0;
}

export function getActiveImageModelReferenceInfo(sourcePref = 'auto', requestedProfileId = '') {
    try {
        if (sourcePref === 'off') {
            return { maxRefs: 0, supportsImageRefs: false, model: '', apiType: sourcePref, profileName: '', hasUnsavedProfileDiff: false };
        }
        if (isNativeStSdActive(sourcePref)) {
            const stSd = detectNativeStSd();
            return {
                maxRefs: 0,
                supportsImageRefs: false,
                model: stSd.model || stSd.sourceLabel || 'Native SD',
                apiType: 'st_sd',
                profileName: stSd.sourceLabel || 'Native ST SD',
                hasUnsavedProfileDiff: false,
                isNativeStSd: true,
            };
        }
        const picked = pickEffectiveBucket(sourcePref);
        if (!picked?.cfg) {
            return { maxRefs: 0, supportsImageRefs: false, model: '', apiType: '', profileName: '', hasUnsavedProfileDiff: false };
        }
        const cfgBase = picked.cfg;
        const imgCfg = resolveIsolatedImageConfig(cfgBase, requestedProfileId);
        const maxRefs = getModelMaxReferenceImages(imgCfg);
        let hasUnsavedProfileDiff = false;
        if (!requestedProfileId && cfgBase.activeConnectionProfileId && Array.isArray(cfgBase.connectionProfiles)) {
            const savedActive = cfgBase.connectionProfiles.find((p) => p && p.id === cfgBase.activeConnectionProfileId);
            if (savedActive) {
                const liveModel = resolveBucketModel(cfgBase);
                const savedModel = resolveBucketModel(savedActive);
                if (
                    String(cfgBase.apiType || '') !== String(savedActive.apiType || '')
                    || liveModel !== savedModel
                    || String(cfgBase.endpoint || '') !== String(savedActive.endpoint || '')
                ) {
                    hasUnsavedProfileDiff = true;
                }
            }
        }
        return {
            maxRefs,
            supportsImageRefs: maxRefs > 0,
            model: resolveBucketModel(imgCfg),
            apiType: imgCfg.apiType || '',
            profileName: imgCfg.profileName || 'Активный профиль',
            hasUnsavedProfileDiff,
        };
    } catch {
        return { maxRefs: 0, supportsImageRefs: false, model: '', apiType: '', profileName: '', hasUnsavedProfileDiff: false };
    }
}

const GEMINI_31_ASPECT_IDS = Object.freeze([
    '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9',
    '1:4', '4:1', '1:8', '8:1',
]);
const STANDARD_TEN_ASPECT_IDS = Object.freeze([
    '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9',
]);
const XAI_SUPPORTED_ASPECT_IDS = Object.freeze([
    '1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9',
    '2:1', '1:2', '19.5:9', '9:19.5', '20:9', '9:20',
]);
const NAI_SUPPORTED_ASPECT_IDS = Object.freeze(['1:1', '2:3', '3:2', '9:16', '16:9']);
const GPT_IMAGE_SIZE_MAP = Object.freeze({
    '1:1': '1024x1024',
    '2:3': '1024x1536',
    '3:2': '1536x1024',
});
const DALLE3_SIZE_MAP = Object.freeze({
    '1:1': '1024x1024',
    '9:16': '1024x1792',
    '16:9': '1792x1024',
});

function deriveAspectLabelFromSize(rawSz) {
    const m = String(rawSz || '').trim().match(/^(\d+)x(\d+)$/i);
    if (!m) return '1:1';
    const w = Number(m[1]);
    const h = Number(m[2]);
    if (!(w > 0 && h > 0)) return '1:1';
    if (Math.abs(w - h) <= 4) return '1:1';
    const r = w / h;
    if (Math.abs(r - 2 / 3) < 0.04) return '2:3';
    if (Math.abs(r - 3 / 2) < 0.04) return '3:2';
    if (Math.abs(r - 3 / 4) < 0.04) return '3:4';
    if (Math.abs(r - 4 / 3) < 0.04) return '4:3';
    if (Math.abs(r - 4 / 5) < 0.04) return '4:5';
    if (Math.abs(r - 5 / 4) < 0.04) return '5:4';
    if (Math.abs(r - 9 / 16) < 0.05) return '9:16';
    if (Math.abs(r - 16 / 9) < 0.05) return '16:9';
    if (Math.abs(r - 21 / 9) < 0.06) return '21:9';
    return w < h ? '2:3' : '3:2';
}

const LEGACY_DALLE_ONLY_SIZES = new Set(['256x256', '512x512', '1024x1792', '1792x1024']);
const SPECULATIVE_FORK_OPENAI_SIZES = new Set(['1152x2048', '2048x1152', '1152x1536', '1536x1152']);

function collectLiveSillyImagesOpenAiSizes() {
    const found = new Set();
    try {
        if (typeof document !== 'undefined') {
            for (const opt of document.querySelectorAll('#iig_size option')) {
                const v = String(opt?.value || '').trim().toLowerCase();
                if (/^\d+x\d+$/.test(v) && !LEGACY_DALLE_ONLY_SIZES.has(v) && !SPECULATIVE_FORK_OPENAI_SIZES.has(v)) {
                    found.add(v);
                }
            }
        }
    } catch {}
    return found;
}

function getNativeOpenAiSizes(imgCfg = {}) {
    const sizes = [...Object.values(GPT_IMAGE_SIZE_MAP)];
    for (const uiSz of collectLiveSillyImagesOpenAiSizes()) {
        if (!sizes.includes(uiSz)) sizes.push(uiSz);
    }
    const configured = String(imgCfg.size || '').trim().toLowerCase();
    if (
        /^\d+x\d+$/.test(configured)
        && !LEGACY_DALLE_ONLY_SIZES.has(configured)
        && !SPECULATIVE_FORK_OPENAI_SIZES.has(configured)
        && !sizes.includes(configured)
    ) {
        sizes.push(configured);
    }
    return sizes;
}

function buildOpenAiSizeFallbackChain(primarySize) {
    const sz = String(primarySize || '').trim().toLowerCase();
    const chain = [];
    const pushUnique = (v) => {
        if (v && v !== sz && !chain.includes(v)) chain.push(v);
    };
    if (sz === '1024x1792' || sz === '1152x2048' || sz === '1152x1536') {
        pushUnique('1024x1536');
    } else if (sz === '1792x1024' || sz === '2048x1152' || sz === '1536x1152') {
        pushUnique('1536x1024');
    } else if (sz === '512x512' || sz === '256x256') {
        pushUnique('1024x1024');
    } else if (/^\d+x\d+$/.test(sz) && !Object.values(GPT_IMAGE_SIZE_MAP).includes(sz)) {
        const [w, h] = sz.split('x').map(Number);
        if (w > 0 && h > 0) {
            if (Math.abs(w - h) <= 4) pushUnique('1024x1024');
            else pushUnique(w < h ? '1024x1536' : '1536x1024');
        }
    }
    if (sz && sz !== 'auto') pushUnique('auto');
    return chain;
}

function isEligibleOpenAiLiveSizeFallbackError(err, primarySize = '') {
    if (err?._openaiEditsExhausted) return false;
    const status = Number(err?.status) || 0;
    const msg = String(err?.message || err || '');
    const is400or422 = status === 400 || status === 422;
    if (!is400or422) return false;
    if (/quota|billing|insufficient|unauthorized|invalid_api_key|moderation_blocked|content_policy_violation/i.test(msg)) {
        return false;
    }
    if (/\bsize\b|\bdimensions?\b|\bresolution\b/i.test(msg)) return true;
    const normSz = String(primarySize || '').trim().toLowerCase();
    if (!normSz || normSz === 'auto') return false;
    return /Invalid image generation request/i.test(msg);
}

function resolveNativeOpenAiSize(aspect, imgCfg) {
    const requested = String(aspect || '').trim().toLowerCase();
    if (/^\d+x\d+$/.test(requested)) return requested;
    if (!requested || ['native', 'auto', 'sillyimages_default'].includes(requested)) {
        return String(imgCfg.size || 'auto').trim().toLowerCase();
    }
    const ratio = parseAspectRatioNumber(requested);
    const sizes = getNativeOpenAiSizes(imgCfg);
    if (ratio !== null && sizes.length) {
        return sizes.reduce((best, size) => {
            const [w, h] = size.split('x').map(Number);
            const [bw, bh] = best.split('x').map(Number);
            return Math.abs(w / h - ratio) < Math.abs(bw / bh - ratio) ? size : best;
        });
    }
    return String(imgCfg.size || 'auto').trim().toLowerCase();
}

function isLegacyGemini25WithoutImageSize(modelId) {
    const clean = String(modelId || '').toLowerCase().trim().replace(/^(?:google|models)\//, '');
    if (!clean) return false;
    if (clean.startsWith('gemini-2.5-flash-image')) return true;
    if (clean.includes('nano-banana') || clean.includes('nano banana')) {
        if (/nano[- ]banana[- ]?(?:[2-9]|\d{2,}|pro|ultra|max|plus|v[2-9])/i.test(clean)) return false;
        return true;
    }
    return false;
}

function inspectImageDataUrlHeader(dataUrl) {
    try {
        const str = String(dataUrl || '');
        const m = str.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)/);
        if (!m) return null;
        const mime = m[1].toLowerCase();
        const b64 = m[2];
        const approxKb = Math.round((b64.length * 0.75) / 1024);
        const headB64 = b64.slice(0, 4096);
        const bin = typeof Buffer !== 'undefined'
            ? Buffer.from(headB64, 'base64')
            : Uint8Array.from(atob(headB64), (c) => c.charCodeAt(0));
        let width = 0;
        let height = 0;
        if (bin.length >= 24 && bin[0] === 0x89 && bin[1] === 0x50 && bin[2] === 0x4e && bin[3] === 0x47) {
            width = ((bin[16] << 24) >>> 0) + (bin[17] << 16) + (bin[18] << 8) + bin[19];
            height = ((bin[20] << 24) >>> 0) + (bin[21] << 16) + (bin[22] << 8) + bin[23];
        } else if (bin.length >= 4 && bin[0] === 0xff && bin[1] === 0xd8) {
            let off = 2;
            while (off + 9 < bin.length) {
                if (bin[off] !== 0xff) { off++; continue; }
                const marker = bin[off + 1];
                if (marker === 0xff) { off++; continue; }
                if (marker >= 0xc0 && marker <= 0xc3) {
                    height = (bin[off + 5] << 8) | bin[off + 6];
                    width = (bin[off + 7] << 8) | bin[off + 8];
                    break;
                }
                const segLen = (bin[off + 2] << 8) | bin[off + 3];
                if (segLen < 2) break;
                off += 2 + segLen;
            }
        } else if (bin.length >= 30 && bin[0] === 0x52 && bin[1] === 0x49 && bin[2] === 0x46 && bin[3] === 0x46) {
            const fourCC = String.fromCharCode(bin[12], bin[13], bin[14], bin[15]);
            if (fourCC === 'VP8 ' && bin.length >= 30) {
                width = (bin[26] | (bin[27] << 8)) & 0x3fff;
                height = (bin[28] | (bin[29] << 8)) & 0x3fff;
            } else if (fourCC === 'VP8L' && bin.length >= 25) {
                const bits = bin[21] | (bin[22] << 8) | (bin[23] << 16) | ((bin[24] << 24) >>> 0);
                width = (bits & 0x3fff) + 1;
                height = ((bits >>> 14) & 0x3fff) + 1;
            } else if (fourCC === 'VP8X' && bin.length >= 30) {
                width = 1 + (bin[24] | (bin[25] << 8) | (bin[26] << 16));
                height = 1 + (bin[27] | (bin[28] << 8) | (bin[29] << 16));
            }
        }
        return { mime, approxKb, width, height };
    } catch {
        return null;
    }
}

// Direct delegation to live 0xl0cal/sillyimages src/modelCapabilities.js when mounted, with future-proof upgrade for new aliases
export function classifySillyImagesGeminiModel(modelId) {
    const id = String(modelId || '').toLowerCase().trim();
    if (!id) return 'unknown';
    const clean = id.replace(/^(?:google|models)\//, '');
    if (/^gemini-(?:3\.[1-9]|[4-9]\d*)/.test(clean) || /nano[- ]banana[- ]?(?:[2-9]|\d{2,}|ultra|max)/i.test(clean)) {
        return 'gemini-3.1-flash-image';
    }
    if (clean.startsWith('gemini-3-pro-image') || clean.includes('nano-banana-pro') || clean.includes('nano banana pro')) {
        return 'gemini-3-pro-image';
    }
    if (typeof liveSillyImagesBridge?.classifyGeminiModel === 'function') {
        return liveSillyImagesBridge.classifyGeminiModel(clean);
    }
    if (isLegacyGemini25WithoutImageSize(clean)) {
        return 'gemini-2.5-flash-image';
    }
    return 'unknown';
}

export function getSillyImagesGeminiCaps(modelId) {
    const raw = String(modelId || '').trim();
    const clean = raw.replace(/^(?:google|models)\//i, '');
    const upgradedKind = classifySillyImagesGeminiModel(clean);
    if (typeof liveSillyImagesBridge?.getGeminiCapabilities === 'function') {
        const liveCaps = liveSillyImagesBridge.getGeminiCapabilities(clean);
        const liveRawKind = typeof liveSillyImagesBridge.classifyGeminiModel === 'function'
            ? liveSillyImagesBridge.classifyGeminiModel(clean)
            : 'live';
        const wasMisclassifiedAsOld25 = liveRawKind === 'gemini-2.5-flash-image' && !isLegacyGemini25WithoutImageSize(clean);
        if (liveCaps && typeof liveCaps === 'object' && !wasMisclassifiedAsOld25) {
            return {
                kind: liveRawKind,
                maxReferences: Number.isFinite(Number(liveCaps.maxReferences)) ? Number(liveCaps.maxReferences) : 14,
                imageSizes: Array.isArray(liveCaps.imageSizes) ? [...liveCaps.imageSizes] : ['512', '1K', '2K', '4K'],
                aspectRatios: Array.isArray(liveCaps.aspectRatios) && liveCaps.aspectRatios.length > 0
                    ? [...liveCaps.aspectRatios]
                    : [...STANDARD_TEN_ASPECT_IDS],
            };
        }
    }
    const kind = upgradedKind;
    if (kind === 'gemini-3.1-flash-image') {
        return { kind, maxReferences: 14, imageSizes: ['512', '1K', '2K', '4K'], aspectRatios: GEMINI_31_ASPECT_IDS };
    }
    if (kind === 'gemini-3-pro-image') {
        return { kind, maxReferences: 11, imageSizes: ['1K', '2K', '4K'], aspectRatios: STANDARD_TEN_ASPECT_IDS };
    }
    if (kind === 'gemini-2.5-flash-image') {
        return { kind, maxReferences: 3, imageSizes: null, aspectRatios: STANDARD_TEN_ASPECT_IDS };
    }
    return { kind: 'unknown', maxReferences: 5, imageSizes: ['1K', '2K', '4K'], aspectRatios: STANDARD_TEN_ASPECT_IDS };
}

export function classifySillyImagesOpenRouterModel(modelId) {
    const id = String(modelId || '').toLowerCase().trim();
    if (!id) return 'unknown';
    if (typeof liveSillyImagesBridge?.classifyOpenRouterModel === 'function') {
        return liveSillyImagesBridge.classifyOpenRouterModel(id);
    }
    if (id.startsWith('google/') || id.includes('gemini-') || id.includes('nano-banana')) {
        const gemKind = classifySillyImagesGeminiModel(id);
        if (gemKind !== 'unknown') return gemKind;
    }
    if (id.startsWith('black-forest-labs/')) return 'flux';
    if (id.startsWith('sourceful/')) return 'sourceful';
    return 'unknown';
}

export function getSillyImagesOpenRouterCaps(modelId) {
    if (typeof liveSillyImagesBridge?.getOpenRouterCapabilities === 'function') {
        const liveCaps = liveSillyImagesBridge.getOpenRouterCapabilities(modelId);
        if (liveCaps && typeof liveCaps === 'object') {
            const kind = classifySillyImagesOpenRouterModel(modelId);
            const isGeminiOpenRouter = typeof liveSillyImagesBridge.isGeminiOpenRouterModel === 'function'
                ? Boolean(liveSillyImagesBridge.isGeminiOpenRouterModel(modelId))
                : String(kind).startsWith('gemini-');
            return {
                kind,
                isGeminiOpenRouter,
                maxReferences: Number.isFinite(Number(liveCaps.maxReferences)) ? Number(liveCaps.maxReferences) : 5,
                imageSizes: Array.isArray(liveCaps.imageSizes) ? [...liveCaps.imageSizes] : null,
                aspectRatios: Array.isArray(liveCaps.aspectRatios) && liveCaps.aspectRatios.length > 0
                    ? [...liveCaps.aspectRatios]
                    : [...STANDARD_TEN_ASPECT_IDS],
            };
        }
    }
    const kind = classifySillyImagesOpenRouterModel(modelId);
    if (kind === 'gemini-3.1-flash-image' || kind === 'gemini-3-pro-image' || kind === 'gemini-2.5-flash-image') {
        return { ...getSillyImagesGeminiCaps(kind), isGeminiOpenRouter: true };
    }
    return {
        kind,
        isGeminiOpenRouter: false,
        maxReferences: 5,
        imageSizes: null,
        aspectRatios: STANDARD_TEN_ASPECT_IDS,
    };
}

export function classifySillyImagesOpenAIModel(modelId) {
    const id = String(modelId || '').toLowerCase().trim();
    if (id.includes('gpt-image-1.5') || id.includes('gpt-image-1-5')) return 'gpt-image-1.5';
    if (id.includes('gpt-image-1-mini')) return 'gpt-image-1-mini';
    if (id.includes('gpt-image-1')) return 'gpt-image-1';
    if (typeof liveSillyImagesBridge?.classifyOpenAIModel === 'function') {
        const liveKind = liveSillyImagesBridge.classifyOpenAIModel(modelId);
        // The installed provider owns its model capabilities, including newer model aliases.
        if (liveKind && liveKind !== 'unknown') return liveKind;
    }
    if (id.includes('gpt-image') || id.includes('chatgpt-image') || id.includes('gpt-4o-image')) return 'gpt-image';
    if (id.includes('flux-1-kontext') || (id.includes('flux') && id.includes('kontext'))) return 'flux-kontext';
    if (id.includes('dall-e-3')) return 'dall-e-3';
    if (id.includes('dall-e-2')) return 'dall-e-2';
    return 'unknown';
}

export function isSillyImagesGptImageFamily(kind) {
    if (typeof liveSillyImagesBridge?.isGptImageFamily === 'function') {
        return Boolean(liveSillyImagesBridge.isGptImageFamily(kind));
    }
    return kind === 'gpt-image-1.5' || kind === 'gpt-image-1-mini' || kind === 'gpt-image-1' || kind === 'gpt-image';
}

export function mapAspectAndSizeForOpenAIModel(requestedAspect, profileSize, modelKind) {
    const cleanAspect = String(requestedAspect || '').trim();
    const explicit = cleanAspect && cleanAspect !== 'native' && cleanAspect !== 'sillyimages_default' && cleanAspect !== 'auto';
    const rawProfSize = String(profileSize || '').trim().toLowerCase();

    if (isSillyImagesGptImageFamily(modelKind)) {
        if (explicit) {
            if (/^\d+x\d+$/i.test(cleanAspect)) {
                return { size: cleanAspect.toLowerCase(), aspectLabel: deriveAspectLabelFromSize(cleanAspect) };
            }
            if (typeof liveSillyImagesBridge?.aspectRatioToSize === 'function') {
                const liveMapped = liveSillyImagesBridge.aspectRatioToSize(cleanAspect, modelKind);
                if (liveMapped) {
                    return { size: liveMapped, aspectLabel: cleanAspect };
                }
            }
            const num = parseAspectRatioNumber(cleanAspect);
            if (cleanAspect === '1:1' || (num !== null && Math.abs(num - 1) <= 0.04)) {
                return { size: '1024x1024', aspectLabel: '1:1' };
            }
            if (num !== null && num < 1) {
                return { size: '1024x1536', aspectLabel: '2:3' };
            }
            return { size: '1536x1024', aspectLabel: '3:2' };
        }
        // Inherit from SillyImages settings.size, safely normalizing DALL-E 3 portrait/landscape sizes (1024x1792 -> 1024x1536) for gpt-image-* while passing through any new custom WxH size!
        if (rawProfSize === 'auto') return { size: 'auto', aspectLabel: 'auto' };
        if (rawProfSize === '1024x1536' || rawProfSize === '1024x1792') return { size: '1024x1536', aspectLabel: '2:3' };
        if (rawProfSize === '1536x1024' || rawProfSize === '1792x1024') return { size: '1536x1024', aspectLabel: '3:2' };
        if (/^\d+x\d+$/.test(rawProfSize) && rawProfSize !== '1024x1024' && rawProfSize !== '512x512' && rawProfSize !== '256x256') {
            return { size: rawProfSize, aspectLabel: deriveAspectLabelFromSize(rawProfSize) };
        }
        return { size: '1024x1024', aspectLabel: '1:1' };
    }

    if (modelKind === 'dall-e-3') {
        if (explicit) {
            const num = parseAspectRatioNumber(cleanAspect);
            if (cleanAspect === '1:1' || (num !== null && Math.abs(num - 1) <= 0.04)) {
                return { size: '1024x1024', aspectLabel: '1:1' };
            }
            if (num !== null && num < 1) {
                return { size: '1024x1792', aspectLabel: '9:16' };
            }
            return { size: '1792x1024', aspectLabel: '16:9' };
        }
        if (rawProfSize === '1024x1792' || rawProfSize === '1024x1536') return { size: '1024x1792', aspectLabel: '9:16' };
        if (rawProfSize === '1792x1024' || rawProfSize === '1536x1024') return { size: '1792x1024', aspectLabel: '16:9' };
        return { size: '1024x1024', aspectLabel: '1:1' };
    }

    if (modelKind === 'dall-e-2') {
        const validD2 = new Set(['256x256', '512x512', '1024x1024']);
        const sz = (!explicit && validD2.has(rawProfSize)) ? rawProfSize : '1024x1024';
        return { size: sz, aspectLabel: '1:1' };
    }

    // Generic OpenAI-compatible / Electron Hub / Flux Kontext
    if (explicit) {
        const dims = getTargetCanvasDimensions(cleanAspect);
        return { size: `${dims.width}x${dims.height}`, aspectLabel: cleanAspect };
    }
    const fallbackSz = rawProfSize && /^\d+x\d+$/.test(rawProfSize) ? rawProfSize : (rawProfSize || '1024x1024');
    let derivedLabel = '1:1';
    const m = fallbackSz.match(/^(\d+)x(\d+)$/);
    if (m) {
        const w = Number(m[1]);
        const h = Number(m[2]);
        if (w > 0 && h > 0) {
            if (Math.abs(w - h) <= 4) derivedLabel = '1:1';
            else if (Math.abs(w / h - 2 / 3) < 0.05) derivedLabel = '2:3';
            else if (Math.abs(w / h - 3 / 2) < 0.05) derivedLabel = '3:2';
            else if (Math.abs(w / h - 9 / 16) < 0.05) derivedLabel = '9:16';
            else if (Math.abs(w / h - 16 / 9) < 0.05) derivedLabel = '16:9';
            else derivedLabel = w < h ? 'портрет' : 'альбом';
        }
    }
    return { size: fallbackSz, aspectLabel: derivedLabel };
}

export function resolveInheritedProfileAspectInfo(imgCfg) {
    if (!imgCfg || typeof imgCfg !== 'object') {
        return { aspectRatio: '1:1', size: '', summaryRu: '1:1', summaryEn: '1:1' };
    }
    const apiType = String(imgCfg.apiType || '').toLowerCase().trim();
    const model = String(resolveBucketModel(imgCfg) || '');
    const mLow = model.toLowerCase();
    const endpointLow = String(imgCfg.endpoint || '').toLowerCase();
    const isPollinations = apiType === 'pollinations' || endpointLow.includes('pollinations.ai');
    const oaKind = classifySillyImagesOpenAIModel(model);
    const gemKind = classifySillyImagesGeminiModel(model);
    const isGrokModel = apiType === 'xai' || /\bgrok\b|^x-ai\//i.test(mLow);
    const isNaiModel = apiType === 'novelai' || /^(?:novelai|nai-diffusion)/i.test(mLow);
    const isGeminiDirect = apiType === 'gemini'
        || (gemKind !== 'unknown' && apiType !== 'openrouter' && apiType !== 'naistera')
        || (apiType === 'openai' && endpointLow.includes('google-ai') && oaKind === 'unknown' && !isGrokModel && !isNaiModel);

    if (apiType === 'naistera') {
        const rawNai = String(imgCfg.naisteraAspectRatio || '1:1').trim();
        const ar = NAI_SUPPORTED_ASPECT_IDS.includes(rawNai) ? rawNai : '1:1';
        return { aspectRatio: ar, size: '', summaryRu: ar, summaryEn: ar };
    }

    if (apiType === 'novelai' || (isNaiModel && apiType !== 'openrouter')) {
        const rawNai = String(imgCfg.novelaiAspectRatio || imgCfg.aspectRatio || '2:3').trim();
        const ar = NAI_SUPPORTED_ASPECT_IDS.includes(rawNai) ? rawNai : '2:3';
        return { aspectRatio: ar, size: '', summaryRu: ar, summaryEn: ar };
    }

    if (isSillyImagesGptImageFamily(oaKind) || oaKind === 'dall-e-3' || oaKind === 'dall-e-2') {
        // A profile summary describes the stored size, not a converted fallback request.
        const profileSize = String(imgCfg.size || '').trim().toLowerCase();
        if (/^\d+x\d+$/.test(profileSize)) {
            const profileAspect = deriveAspectLabelFromSize(profileSize);
            return {
                aspectRatio: profileAspect,
                size: profileSize,
                summaryRu: `${profileAspect} · ${profileSize}`,
                summaryEn: `${profileAspect} · ${profileSize}`,
            };
        }
        const mapped = mapAspectAndSizeForOpenAIModel('native', imgCfg.size, oaKind);
        const sum = mapped.size === 'auto' ? 'Auto' : `${mapped.aspectLabel} · ${mapped.size}`;
        return {
            aspectRatio: mapped.aspectLabel,
            size: mapped.size,
            summaryRu: sum,
            summaryEn: sum,
        };
    }

    if (apiType === 'xai' || (isGrokModel && apiType !== 'openrouter')) {
        const validXai = new Set(['auto', ...XAI_SUPPORTED_ASPECT_IDS]);
        const rawXai = String(imgCfg.xaiAspectRatio || imgCfg.aspectRatio || '1:1').trim();
        const ar = validXai.has(rawXai) ? rawXai : '1:1';
        const res = String(imgCfg.xaiResolution || '1k').toLowerCase() === '2k' ? '2K' : '1K';
        return {
            aspectRatio: ar,
            size: res,
            summaryRu: apiType === 'xai' ? `${ar === 'auto' ? 'Авто' : ar} · ${res}` : (ar === 'auto' ? 'Авто' : ar),
            summaryEn: apiType === 'xai' ? `${ar === 'auto' ? 'Auto' : ar} · ${res}` : (ar === 'auto' ? 'Auto' : ar),
        };
    }

    if (apiType === 'openrouter') {
        if (isGrokModel) {
            const profAr = String(imgCfg.aspectRatio || '1:1').trim();
            const ar = XAI_SUPPORTED_ASPECT_IDS.includes(profAr) ? profAr : '1:1';
            return { aspectRatio: ar, size: '', summaryRu: ar, summaryEn: ar };
        }
        const caps = getSillyImagesOpenRouterCaps(model);
        const profAr = String(imgCfg.aspectRatio || '1:1').trim();
        const ar = caps.aspectRatios.includes(profAr) ? profAr : '1:1';
        const sz = Array.isArray(caps.imageSizes) && caps.imageSizes.includes(String(imgCfg.imageSize || '').toUpperCase())
            ? String(imgCfg.imageSize).toUpperCase()
            : '';
        return {
            aspectRatio: ar,
            size: sz,
            summaryRu: sz ? `${ar} · ${sz}` : ar,
            summaryEn: sz ? `${ar} · ${sz}` : ar,
        };
    }

    if (isGeminiDirect) {
        const caps = getSillyImagesGeminiCaps(model);
        const profAr = String(imgCfg.aspectRatio || '1:1').trim();
        const ar = caps.aspectRatios.includes(profAr) ? profAr : '1:1';
        const sz = Array.isArray(caps.imageSizes) && caps.imageSizes.includes(String(imgCfg.imageSize || '').toUpperCase())
            ? String(imgCfg.imageSize).toUpperCase()
            : '';
        return {
            aspectRatio: ar,
            size: sz,
            summaryRu: sz ? `${ar} · ${sz}` : ar,
            summaryEn: sz ? `${ar} · ${sz}` : ar,
        };
    }

    if (apiType === 'a1111') {
        const w = Math.max(64, Number(imgCfg.a1111Width) || 512);
        const h = Math.max(64, Number(imgCfg.a1111Height) || 512);
        return { aspectRatio: 'native', size: `${w}x${h}`, summaryRu: `${w}x${h}`, summaryEn: `${w}x${h}` };
    }

    if (isPollinations) {
        const rawAr = String(imgCfg.aspectRatio || '').trim();
        if (STANDARD_TEN_ASPECT_IDS.includes(rawAr)) {
            const dims = getTargetCanvasDimensions(rawAr);
            return { aspectRatio: rawAr, size: `${dims.width}x${dims.height}`, summaryRu: `${rawAr} · ${dims.width}x${dims.height}`, summaryEn: `${rawAr} · ${dims.width}x${dims.height}` };
        }
        const rawSz = String(imgCfg.size || '').trim();
        if (/^\d+x\d+$/.test(rawSz)) {
            return { aspectRatio: '1:1', size: rawSz, summaryRu: rawSz, summaryEn: rawSz };
        }
        return { aspectRatio: '1:1', size: '1024x1024', summaryRu: '1:1 · 1024x1024', summaryEn: '1:1 · 1024x1024' };
    }

    // OpenAI / Electron Hub / OpenAI-compatible
    const mapped = mapAspectAndSizeForOpenAIModel('native', imgCfg.size, oaKind);
    const sum = mapped.size === 'auto' ? 'Auto' : `${mapped.aspectLabel} · ${mapped.size}`;
    return {
        aspectRatio: mapped.aspectLabel,
        size: mapped.size,
        summaryRu: sum,
        summaryEn: sum,
    };
}

export function getSupportedAspectRatiosForImageConfig(sourcePref = 'auto', requestedProfileId = '') {
    const stdFallbackIds = ['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9'];
    try {
        if (sourcePref === 'off') {
            const offIds = [...STANDARD_TEN_ASPECT_IDS];
            return {
                apiType: 'off',
                model: '',
                profileName: '',
                supportedIds: offIds,
                options: buildAspectOptionList(offIds),
                inheritedSummaryRu: 'Авто',
                inheritedSummaryEn: 'Auto',
                studioNativeLabelRu: 'Авто — Под размер самого арта (без обрезки)',
                studioNativeLabelEn: 'Auto — Keep Native Art Size (uncropped)',
                noteRu: 'Генератор отключён — доступны все пропорции для ваших собственных иллюстраций.',
                noteEn: 'Image generator is off — all frame ratios are available for manual uploads.',
            };
        }
        if (isNativeStSdActive(sourcePref)) {
            const stSd = detectNativeStSd();
            const sdSrc = String(stSd.source || '').toLowerCase();
            const sdMod = String(stSd.model || '');
            const sdOaKind = classifySillyImagesOpenAIModel(sdMod);
            let sdAspectIds = [...ST_SD_SUPPORTED_ASPECT_IDS];
            let sdSizeMap = null;
            if (sdSrc === 'novel' || /^(?:novelai|nai-diffusion)/i.test(sdMod)) {
                sdAspectIds = [...NAI_SUPPORTED_ASPECT_IDS];
            } else if (sdSrc === 'xai' || /\bgrok\b/i.test(sdMod)) {
                sdAspectIds = [...XAI_SUPPORTED_ASPECT_IDS];
            } else if (isSillyImagesGptImageFamily(sdOaKind)) {
                sdAspectIds = Object.keys(GPT_IMAGE_SIZE_MAP);
                sdSizeMap = GPT_IMAGE_SIZE_MAP;
            } else if (sdOaKind === 'dall-e-3') {
                sdAspectIds = ['1:1', '9:16', '16:9'];
                sdSizeMap = DALLE3_SIZE_MAP;
            } else if (sdOaKind === 'dall-e-2') {
                sdAspectIds = ['1:1'];
                sdSizeMap = { '1:1': '1024x1024' };
            } else if (sdSrc === 'google' || classifySillyImagesGeminiModel(sdMod) !== 'unknown') {
                sdAspectIds = [...getSillyImagesGeminiCaps(sdMod).aspectRatios];
            }
            const dimLabel = (stSd.width > 0 && stSd.height > 0) ? `${stSd.width}x${stSd.height}` : '';
            const inhRu = dimLabel || 'настройки SD';
            const inhEn = dimLabel || 'Tavern SD';
            const srcTag = stSd.sourceLabel || stSd.source || 'SD';
            return {
                apiType: 'st_sd',
                model: stSd.model || srcTag,
                profileName: srcTag,
                supportedIds: sdAspectIds,
                options: buildAspectOptionList(sdAspectIds, sdSizeMap),
                inheritedSummaryRu: inhRu,
                inheritedSummaryEn: inhEn,
                studioNativeLabelRu: `Как в SD Таверны (${dimLabel ? `сейчас: ${dimLabel}` : 'по настройкам панели SD'})`,
                studioNativeLabelEn: `Inherit from Tavern SD (${dimLabel ? `current: ${dimLabel}` : 'use SD panel settings'})`,
                noteRu: `Родной SD Таверны (${srcTag}${stSd.model ? ` · ${stSd.model}` : ''}): доступно ${sdAspectIds.length} родных пропорций модели.`,
                noteEn: `Native Tavern SD (${srcTag}${stSd.model ? ` · ${stSd.model}` : ''}): ${sdAspectIds.length} native model aspect ratios.`,
            };
        }
        const picked = pickEffectiveBucket(sourcePref);
        if (!picked?.cfg) {
            return {
                apiType: '',
                model: '',
                profileName: '',
                supportedIds: [...STANDARD_TEN_ASPECT_IDS],
                options: buildAspectOptionList(STANDARD_TEN_ASPECT_IDS),
                inheritedSummaryRu: '1:1',
                inheritedSummaryEn: '1:1',
                studioNativeLabelRu: 'Авто — По настройкам генератора',
                studioNativeLabelEn: 'Auto — Inherit from Generator',
                noteRu: 'Источник артов не найден — установите SillyImages или настройте встроенный Image Generation (SD) в Таверне.',
                noteEn: 'No image generator detected — install SillyImages or configure built-in Image Generation (SD) in SillyTavern.',
            };
        }
        const imgCfg = resolveIsolatedImageConfig(picked.cfg, requestedProfileId);
        const apiType = String(imgCfg.apiType || '').toLowerCase().trim();
        const model = String(resolveBucketModel(imgCfg) || '');
        const mLow = model.toLowerCase();
        const endpointLow = String(imgCfg.endpoint || '').toLowerCase();
        const profileName = imgCfg.profileName || 'Активный профиль';
        const inherited = resolveInheritedProfileAspectInfo(imgCfg);
        const studioNativeLabelRu = `Как в профиле (${inherited.summaryRu})`;
        const studioNativeLabelEn = `Inherit from profile (${inherited.summaryEn})`;

        if (apiType === 'novelai' || apiType === 'naistera' || (apiType !== 'openrouter' && /^(?:novelai|nai-diffusion)/i.test(mLow))) {
            const ids = [...NAI_SUPPORTED_ASPECT_IDS];
            const provName = apiType === 'novelai' ? 'NovelAI' : (apiType === 'naistera' ? 'Naistera' : 'NovelAI Proxy');
            return {
                apiType,
                model,
                profileName,
                supportedIds: ids,
                options: buildAspectOptionList(ids),
                inheritedSummaryRu: inherited.summaryRu,
                inheritedSummaryEn: inherited.summaryEn,
                studioNativeLabelRu,
                studioNativeLabelEn,
                noteRu: `${provName}${model ? ` (${model})` : ''}: подключены 5 родных пропорций (1:1, 2:3, 3:2, 9:16, 16:9) · в профиле ${inherited.summaryRu}.`,
                noteEn: `${provName}${model ? ` (${model})` : ''}: 5 native aspect ratios (1:1, 2:3, 3:2, 9:16, 16:9) · profile ${inherited.summaryEn}.`,
            };
        }

        const oaKind = classifySillyImagesOpenAIModel(model);
        if (isSillyImagesGptImageFamily(oaKind)) {
            const ids = getNativeOpenAiSizes(imgCfg);
            const nativeOptions = ids.map((size) => ({
                id: size,
                label: `${size} px`,
                labelEn: `${size} px`,
                studioLabelRu: `${size} px`,
                studioLabelEn: `${size} px`,
            }));
            return {
                apiType,
                model,
                profileName,
                supportedIds: ids,
                options: nativeOptions,
                inheritedCanvasSize: String(imgCfg.size || '').trim().toLowerCase(),
                inheritedAspectRatio: inherited.aspectRatio,
                inheritedSummaryRu: inherited.summaryRu,
                inheritedSummaryEn: inherited.summaryEn,
                studioNativeLabelRu,
                studioNativeLabelEn,
                noteRu: `GPT Image (${model}): размеры из установленного генератора — ${ids.join(', ')} px.`,
                noteEn: `GPT Image (${model}): sizes from the installed generator — ${ids.join(', ')} px.`,
            };
        }

        if (oaKind === 'dall-e-3') {
            const ids = ['1:1', '9:16', '16:9'];
            return {
                apiType,
                model,
                profileName,
                supportedIds: ids,
                options: buildAspectOptionList(ids, DALLE3_SIZE_MAP),
                inheritedSummaryRu: inherited.summaryRu,
                inheritedSummaryEn: inherited.summaryEn,
                studioNativeLabelRu,
                studioNativeLabelEn,
                noteRu: 'DALL-E 3: подключены 3 родных формата — 1:1 (1024x1024), 9:16 (1024x1792) и 16:9 (1792x1024).',
                noteEn: 'DALL-E 3: 3 native formats — 1:1 (1024x1024), 9:16 (1024x1792), and 16:9 (1792x1024).',
            };
        }

        if (oaKind === 'dall-e-2') {
            const ids = ['1:1'];
            return {
                apiType,
                model,
                profileName,
                supportedIds: ids,
                options: buildAspectOptionList(ids, { '1:1': inherited.size || '1024x1024' }),
                inheritedSummaryRu: inherited.summaryRu,
                inheritedSummaryEn: inherited.summaryEn,
                studioNativeLabelRu,
                studioNativeLabelEn,
                noteRu: 'DALL-E 2 поддерживает только квадратный формат 1:1.',
                noteEn: 'DALL-E 2 supports 1:1 square format only.',
            };
        }

        if (apiType === 'xai' || /\bgrok\b|^x-ai\//i.test(mLow)) {
            const ids = [...XAI_SUPPORTED_ASPECT_IDS];
            return {
                apiType,
                model,
                profileName,
                supportedIds: ids,
                options: buildAspectOptionList(ids),
                inheritedSummaryRu: inherited.summaryRu,
                inheritedSummaryEn: inherited.summaryEn,
                studioNativeLabelRu,
                studioNativeLabelEn,
                noteRu: `xAI Grok (${model || 'grok-imagine'}): подключены все ${ids.length} родных пропорций · в профиле ${inherited.summaryRu}.`,
                noteEn: `xAI Grok (${model || 'grok-imagine'}): all ${ids.length} native aspect ratios · profile ${inherited.summaryEn}.`,
            };
        }

        if (apiType === 'openrouter') {
            const orCaps = getSillyImagesOpenRouterCaps(model);
            const ids = [...orCaps.aspectRatios];
            const shortMod = model ? model.split('/').pop() : 'OpenRouter';
            return {
                apiType,
                model,
                profileName,
                supportedIds: ids,
                options: buildAspectOptionList(ids),
                inheritedSummaryRu: inherited.summaryRu,
                inheritedSummaryEn: inherited.summaryEn,
                studioNativeLabelRu,
                studioNativeLabelEn,
                noteRu: `OpenRouter (${shortMod}): доступно ${ids.length} пропорций модели · в профиле ${inherited.summaryRu}.`,
                noteEn: `OpenRouter (${shortMod}): ${ids.length} model aspect ratios · profile ${inherited.summaryEn}.`,
            };
        }

        const gemKind = classifySillyImagesGeminiModel(model);
        const isGeminiDirect = apiType === 'gemini'
            || gemKind !== 'unknown'
            || (apiType === 'openai' && endpointLow.includes('google-ai') && oaKind === 'unknown');

        if (isGeminiDirect) {
            const gemCaps = getSillyImagesGeminiCaps(model);
            const ids = [...gemCaps.aspectRatios];
            return {
                apiType,
                model,
                profileName,
                supportedIds: ids,
                options: buildAspectOptionList(ids),
                inheritedSummaryRu: inherited.summaryRu,
                inheritedSummaryEn: inherited.summaryEn,
                studioNativeLabelRu,
                studioNativeLabelEn,
                noteRu: `Gemini Image (${model || 'активная модель'}): доступно ${ids.length} родных пропорций · в профиле ${inherited.summaryRu}.`,
                noteEn: `Gemini Image (${model || 'active model'}): ${ids.length} native aspect ratios · profile ${inherited.summaryEn}.`,
            };
        }

        if (apiType === 'pollinations' || apiType === 'a1111' || endpointLow.includes('pollinations.ai')) {
            const ids = [...STANDARD_TEN_ASPECT_IDS];
            const provName = apiType === 'a1111' ? 'A1111 / Forge' : 'Pollinations';
            return {
                apiType,
                model,
                profileName,
                supportedIds: ids,
                options: buildAspectOptionList(ids),
                inheritedSummaryRu: inherited.summaryRu,
                inheritedSummaryEn: inherited.summaryEn,
                studioNativeLabelRu,
                studioNativeLabelEn,
                noteRu: `${provName}: свободный холст (${ids.length} пропорций) · в профиле ${inherited.summaryRu}.`,
                noteEn: `${provName}: custom canvas (${ids.length} aspect ratios) · profile ${inherited.summaryEn}.`,
            };
        }

        // Electron Hub / Flux Kontext / Generic OpenAI-compatible or newly added SillyImages provider
        const compatIds = [...STANDARD_TEN_ASPECT_IDS];
        const liveProvDisplay = liveSillyImagesBridge?.resolveActiveProvider?.(buildSillyImagesRuntimeSettings(imgCfg))?.displayName || '';
        const provLabelRu = apiType === 'electronhub'
            ? 'Electron Hub'
            : (liveProvDisplay || 'OpenAI-совместимый генератор');
        const provLabelEn = apiType === 'electronhub'
            ? 'Electron Hub'
            : (liveProvDisplay || 'OpenAI-compatible');
        return {
            apiType,
            model,
            profileName,
            supportedIds: compatIds,
            options: buildAspectOptionList(compatIds),
            inheritedSummaryRu: inherited.summaryRu,
            inheritedSummaryEn: inherited.summaryEn,
            studioNativeLabelRu,
            studioNativeLabelEn,
            noteRu: `${provLabelRu} (${model || 'профиль'}): ${compatIds.length} пропорций холста · в профиле ${inherited.summaryRu}.`,
            noteEn: `${provLabelEn} (${model || 'profile'}): ${compatIds.length} canvas ratios · profile ${inherited.summaryEn}.`,
        };
    } catch {
        return {
            apiType: '',
            model: '',
            profileName: '',
            supportedIds: stdFallbackIds,
            options: buildAspectOptionList(stdFallbackIds),
            inheritedSummaryRu: '1:1',
            inheritedSummaryEn: '1:1',
            studioNativeLabelRu: 'Как в SillyImages (наследовать из профиля · без обрезки)',
            studioNativeLabelEn: 'Inherit from SillyImages (keep native size)',
            noteRu: '',
            noteEn: '',
        };
    }
}

// Isolated connection profile resolver: NEVER inherits apiKey, endpoint, or credentials from another profile!
export function resolveIsolatedImageConfig(cfgBase, requestedProfileId = '') {
    if (!cfgBase || typeof cfgBase !== 'object') {
        throw new Error('Настройки источника изображений недоступны.');
    }

    const profiles = Array.isArray(cfgBase.connectionProfiles)
        ? cfgBase.connectionProfiles.filter((p) => p && typeof p === 'object' && p.id)
        : [];
    const rawExplicitId = String(requestedProfileId || '').trim();
    const selectedProfile = rawExplicitId ? (profiles.find((p) => p.id === rawExplicitId) || null) : null;
    const explicitId = selectedProfile ? rawExplicitId : '';
    const activeNamedProfile = !explicitId && cfgBase.activeConnectionProfileId
        ? profiles.find((p) => p.id === cfgBase.activeConnectionProfileId)
        : null;

    // Only global non-credential fields come from cfgBase (strictly READ-ONLY)
    const globalShared = {
        enabled: cfgBase.enabled !== false,
        styles: Array.isArray(cfgBase.styles) && cfgBase.styles.length > 0
            ? cfgBase.styles
            : (Array.isArray(cfgBase.stylePresets) ? cfgBase.stylePresets : []),
        activeStyleId: String(cfgBase.activeStyleId || ''),
        negativePrompts: Array.isArray(cfgBase.negativePrompts) ? cfgBase.negativePrompts : [],
        activeNegativePromptId: String(cfgBase.activeNegativePromptId || ''),
        slayStyle: String(cfgBase.slayStyle || ''),
        refInstructionEnabled: cfgBase.refInstructionEnabled !== false,
        refInstruction: String(cfgBase.refInstruction ?? '').trim(),
        sendRefDescriptions: cfgBase.sendRefDescriptions !== false,
    };

    // Future-proof pass-through: preserve EVERY custom/new field from the profile (e.g. tomorrow's 16K models or new providers)
    const GLOBAL_NON_PROFILE_KEYS = new Set([
        'connectionProfiles', 'activeConnectionProfileId', 'styles', 'stylePresets', 'activeStyleId',
        'negativePrompts', 'activeNegativePromptId', 'references', 'additionalReferences', 'logs',
    ]);
    const targetNamedProfile = selectedProfile || activeNamedProfile;
    const isTargetActiveProfile = !explicitId
        || Boolean(cfgBase.activeConnectionProfileId && explicitId === cfgBase.activeConnectionProfileId);
    const useLiveBase = isTargetActiveProfile && Boolean(
        cfgBase.apiKey || cfgBase.endpoint || cfgBase.model || cfgBase.naisteraModel || cfgBase.novelaiModel || !targetNamedProfile,
    );
    const mergedSource = isTargetActiveProfile
        ? { ...(targetNamedProfile || {}), ...(useLiveBase ? cfgBase : {}) }
        : { ...(selectedProfile || {}) };

    const isolatedConn = {};
    for (const [key, defVal] of Object.entries(SILLYIMAGES_DEFAULT_CONNECTION_FIELDS)) {
        const val = Object.prototype.hasOwnProperty.call(mergedSource, key) ? mergedSource[key] : undefined;
        isolatedConn[key] = val !== undefined && val !== null ? val : defVal;
    }
    for (const [key, val] of Object.entries(mergedSource)) {
        if (GLOBAL_NON_PROFILE_KEYS.has(key) || key === 'id' || key === 'name') continue;
        if (isolatedConn[key] === undefined && val !== undefined && typeof val !== 'function') {
            isolatedConn[key] = val;
        }
    }
    // If top-level cfgBase had factory default '1K' while activeNamedProfile explicitly saved '2K'/'4K'/etc. for the same model, keep profile's resolution
    if (isTargetActiveProfile && targetNamedProfile && targetNamedProfile.model === isolatedConn.model) {
        if (targetNamedProfile.imageSize && targetNamedProfile.imageSize !== '1K' && cfgBase.imageSize === '1K') {
            // Respect whichever was actually configured: in SillyImages UI edits write to both cfgBase and activeNamedProfile;
            // only recover activeNamedProfile.imageSize when cfgBase lacks own explicit sync.
            if (!Object.prototype.hasOwnProperty.call(cfgBase, 'imageSize')) {
                isolatedConn.imageSize = targetNamedProfile.imageSize;
            }
        }
    }

    isolatedConn.apiKey = !isTargetActiveProfile
        ? String(selectedProfile?.apiKey ?? '')
        : String(mergedSource?.apiKey ?? '');
    const rawEp = !isTargetActiveProfile
        ? String(selectedProfile?.endpoint ?? '')
        : String(mergedSource?.endpoint ?? '');
    isolatedConn.rawConfiguredEndpoint = rawEp;
    isolatedConn.endpoint = normalizeProviderEndpoint(isolatedConn.apiType, rawEp);

    return {
        ...globalShared,
        ...isolatedConn,
        profileId: (selectedProfile || activeNamedProfile)?.id || '',
        profileName: (selectedProfile || activeNamedProfile)?.name || 'Default',
    };
}

export function validateResolvedImageConfig(imgCfg) {
    if (!imgCfg || typeof imgCfg !== 'object') {
        return { ready: false, reason: 'Конфигурация пуста.' };
    }
    if (imgCfg.enabled === false) {
        return { ready: false, reason: 'Расширение генерации изображений выключено в настройках.' };
    }

    const apiType = String(imgCfg.apiType || '').trim();
    const isPollinations = apiType === 'pollinations' || /pollinations\.ai/i.test(String(imgCfg.endpoint || ''));
    if (isPollinations) {
        return { ready: true, reason: '' };
    }

    const endpoint = normalizeProviderEndpoint(apiType, imgCfg.rawConfiguredEndpoint ?? imgCfg.endpoint);
    const apiKey = String(imgCfg.apiKey || '').trim();
    const model = resolveBucketModel(imgCfg);

    // Direct live validation via installed SillyImages provider registry (supports any newly added SillyImages provider or model)
    if (liveSillyImagesBridge && !(apiType === 'openai' && /google-ai/i.test(endpoint))) {
        const siSettings = buildSillyImagesRuntimeSettings(imgCfg);
        const liveProvider = typeof liveSillyImagesBridge.resolveActiveProvider === 'function'
            ? liveSillyImagesBridge.resolveActiveProvider(siSettings)
            : null;
        if (!liveProvider) {
            return { ready: false, reason: `Провайдер «${apiType || 'unknown'}» не найден в установленной SillyImages.` };
        }
        const provErrors = typeof liveProvider.validate === 'function'
            ? (liveProvider.validate(siSettings) || [])
            : [];
        if (Array.isArray(provErrors) && provErrors.length > 0) {
            return { ready: false, reason: provErrors.join(', ') };
        }
        if (liveProvider.id !== 'naistera' && liveProvider.id !== 'a1111' && !model) {
            return { ready: false, reason: 'В выбранном профиле не выбрана модель генерации изображений.' };
        }
        return { ready: true, reason: '' };
    }

    if (!SUPPORTED_SILLYIMAGES_PROVIDERS.includes(apiType)) {
        return { ready: false, reason: `Провайдер «${apiType || 'unknown'}» не поддерживается адаптером Pocket Artbook.` };
    }

    if (apiType === 'a1111') {
        if (!endpoint) return { ready: false, reason: 'Не указан URL сервера A1111 / Forge.' };
        return { ready: true, reason: '' };
    }

    if (!apiKey) {
        return { ready: false, reason: 'В выбранном профиле не заполнен API-ключ.' };
    }

    if ((apiType === 'openai' || apiType === 'gemini') && !endpoint) {
        return { ready: false, reason: `Для провайдера ${apiType} необходимо указать Endpoint URL в профиле.` };
    }

    if (apiType === 'novelai') {
        if (!Object.prototype.hasOwnProperty.call(NOVELAI_MODELS, model)) {
            return { ready: false, reason: `Для NovelAI выберите поддерживаемую модель (${Object.keys(NOVELAI_MODELS).join(', ')}).` };
        }
        return { ready: true, reason: '' };
    }

    if (apiType !== 'naistera' && !model) {
        return { ready: false, reason: 'В выбранном профиле не выбрана модель генерации изображений.' };
    }

    return { ready: true, reason: '' };
}

function getEffectiveNegativePromptForConfig(imgCfg, requestedNegId = '', customNegText = '') {
    const negArr = Array.isArray(imgCfg.negativePrompts) ? imgCfg.negativePrompts : [];
    let presetVal = '';
    if (requestedNegId !== '__none__') {
        const chosenNeg = (requestedNegId && negArr.find((n) => n && n.id === requestedNegId))
            || negArr.find((n) => n && n.id === imgCfg.activeNegativePromptId);
        const negStr = String(chosenNeg?.value ?? chosenNeg?.prompt ?? '').trim();
        if (negStr) {
            presetVal = negStr;
        } else if (!requestedNegId) {
            if (imgCfg.apiType === 'novelai') presetVal = String(imgCfg.novelaiNegativePrompt || '').trim();
            else if (imgCfg.apiType === 'naistera') presetVal = String(imgCfg.naisteraNegativePrompt || '').trim();
            else if (imgCfg.apiType === 'a1111') presetVal = String(imgCfg.a1111NegativePrompt || '').trim();
        }
    }
    const extraVal = String(customNegText || '').trim();
    return [presetVal, extraVal].filter(Boolean).join(', ');
}

// Strict known-ID discovery for SillyImages & compatible forks
export function listImageExtensionBuckets() {
    const out = [];
    const ctx = getTavernContext();
    const all = ctx?.extensionSettings || {};
    const disabledList = Array.isArray(all.disabledExtensions) ? all.disabledExtensions : [];

    for (const key of KNOWN_IMAGE_EXTENSION_KEYS) {
        const v = all[key];
        if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
        if (typeof v.apiType !== 'string' && !Array.isArray(v.connectionProfiles)) continue;

        const isDisabled = isImageExtensionDisabledInTavern(key, v, disabledList);
        const resolvedActive = resolveIsolatedImageConfig(v, '');
        const activeValidation = isDisabled
            ? { ready: false, reason: 'Расширение отключено в SillyTavern.' }
            : validateResolvedImageConfig(resolvedActive);

        const profiles = (Array.isArray(v.connectionProfiles) ? v.connectionProfiles : [])
            .filter((p) => p && p.id)
            .map((p) => {
                const snap = resolveIsolatedImageConfig(v, p.id);
                const check = isDisabled
                    ? { ready: false, reason: 'Расширение отключено.' }
                    : validateResolvedImageConfig(snap);
                return {
                    id: p.id,
                    name: p.name || p.id,
                    model: resolveBucketModel(snap),
                    apiType: snap.apiType || '',
                    ready: check.ready,
                    reason: check.reason,
                };
            });

        const stylesList = (Array.isArray(v.styles) ? v.styles : [])
            .filter((s) => s && s.id)
            .map((s) => ({ id: s.id, name: s.name || s.id }));
        const activeStyleObj = stylesList.find((s) => s.id === v.activeStyleId);

        out.push({
            key,
            enabled: !isDisabled,
            ready: activeValidation.ready,
            reason: activeValidation.reason,
            model: resolveBucketModel(resolvedActive),
            apiType: resolvedActive.apiType || '',
            activeProfileName: resolvedActive.profileName || 'Default',
            activeStyleId: String(v.activeStyleId || ''),
            activeStyleName: activeStyleObj ? activeStyleObj.name : '',
            sendCharAvatar: Boolean(v.sendCharAvatar || v.naisteraSendCharAvatar),
            sendUserAvatar: Boolean(v.sendUserAvatar || v.naisteraSendUserAvatar),
            extAspectRatio: resolveInheritedProfileAspectInfo(resolvedActive).summaryRu,
            profiles,
            styles: stylesList,
            negativePrompts: (Array.isArray(v.negativePrompts) ? v.negativePrompts : [])
                .filter((n) => n && n.id)
                .map((n) => ({ id: n.id, name: n.name || n.id })),
        });
    }
    return out;
}

const ST_SD_SOURCE_LABELS = Object.freeze({
    extras: 'Extras',
    horde: 'AI Horde',
    auto: 'A1111 / Forge',
    sdcpp: 'SD.cpp',
    novel: 'NovelAI',
    vlad: 'SD.Next',
    openai: 'OpenAI',
    aimlapi: 'AI/ML API',
    comfy: 'ComfyUI',
    togetherai: 'Together AI',
    drawthings: 'Draw Things',
    pollinations: 'Pollinations',
    stability: 'Stability AI',
    huggingface: 'HuggingFace',
    chutes: 'Chutes',
    electronhub: 'Electron Hub',
    nanogpt: 'NanoGPT',
    bfl: 'Black Forest Labs',
    falai: 'Fal.ai',
    xai: 'xAI Grok',
    google: 'Google Imagen / Gemini',
    zai: 'Z.AI',
    openrouter: 'OpenRouter',
    workersai: 'Workers AI',
});

const ST_SD_SUPPORTED_ASPECT_IDS = Object.freeze(['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9']);

const ST_SD_ASPECT_DIMENSIONS = Object.freeze({
    '1:1': { w: 1024, h: 1024 },
    '2:3': { w: 832, h: 1216 },
    '3:2': { w: 1216, h: 832 },
    '3:4': { w: 896, h: 1152 },
    '4:3': { w: 1152, h: 896 },
    '9:16': { w: 768, h: 1344 },
    '16:9': { w: 1344, h: 768 },
});

const ST_SD_RESERVED_TRIGGERS = new Set([
    'you', 'me', 'face', 'background', 'bg', 'scenario', 'last', 'raw_last', 'char', 'user', 'scene',
]);

export function detectNativeStSd() {
    const ctx = getTavernContext();
    const all = ctx?.extensionSettings || {};
    const disabledList = Array.isArray(all.disabledExtensions) ? all.disabledExtensions : [];
    const isDisabled = disabledList.some((d) => {
        const low = String(d || '').toLowerCase().trim();
        return low === 'sd'
            || low === 'stable-diffusion'
            || low.endsWith('/stable-diffusion')
            || low.endsWith('/sd');
    });

    const sdCfg = (all.sd && typeof all.sd === 'object' && !Array.isArray(all.sd)) ? all.sd : null;
    const slashCmds = ctx?.SlashCommandParser?.commands || {};
    const imagineCmd = slashCmds.imagine || slashCmds.sd || null;
    const hasSlashRunner = typeof imagineCmd?.callback === 'function'
        || typeof ctx?.executeSlashCommandsWithOptions === 'function';

    const source = String(sdCfg?.source || '').trim();
    const sourceLabel = ST_SD_SOURCE_LABELS[source] || (source ? source.toUpperCase() : '');
    const width = Number(sdCfg?.width) > 0 ? Math.round(Number(sdCfg.width)) : 0;
    const height = Number(sdCfg?.height) > 0 ? Math.round(Number(sdCfg.height)) : 0;
    const model = String(
        sdCfg?.model
        || (source ? sdCfg?.[`${source}_model`] : '')
        || '',
    ).trim();

    if (isDisabled) {
        return {
            installed: true,
            enabled: false,
            ready: false,
            source,
            sourceLabel,
            width,
            height,
            model,
            reason: 'Встроенный Image Generation (SD) отключён в SillyTavern.',
        };
    }

    if (!sdCfg && !imagineCmd) {
        return {
            installed: false,
            enabled: false,
            ready: false,
            source: '',
            sourceLabel: '',
            width: 0,
            height: 0,
            model: '',
            reason: 'Встроенный модуль Image Generation (SD) не найден в SillyTavern.',
        };
    }

    if (!hasSlashRunner) {
        return {
            installed: Boolean(sdCfg),
            enabled: false,
            ready: false,
            source,
            sourceLabel,
            width,
            height,
            model,
            reason: 'Команда /imagine (SD) не зарегистрирована в Таверне.',
        };
    }

    if (!source) {
        return {
            installed: true,
            enabled: true,
            ready: false,
            source: '',
            sourceLabel: '',
            width,
            height,
            model,
            reason: 'В панели Image Generation (SD) Таверны не выбран источник.',
        };
    }

    if (source === 'extras') {
        const modulesList = Array.isArray(ctx?.modules) ? ctx.modules : [];
        if (!modulesList.includes('sd')) {
            return {
                installed: true,
                enabled: true,
                ready: false,
                source,
                sourceLabel,
                width,
                height,
                model,
                reason: 'В панели SD Таверны стоит заводской источник Extras (не подключён). Выберите другой источник и модель.',
            };
        }
    }

    const urlChecks = {
        auto: () => Boolean(String(sdCfg?.auto_url || '').trim()),
        sdcpp: () => Boolean(String(sdCfg?.sdcpp_url || '').trim()),
        drawthings: () => Boolean(String(sdCfg?.drawthings_url || '').trim()),
        vlad: () => Boolean(String(sdCfg?.vlad_url || '').trim()),
        comfy: () => (sdCfg?.comfy_type === 'runpod_serverless'
            ? Boolean(String(sdCfg?.comfy_runpod_url || '').trim())
            : Boolean(String(sdCfg?.comfy_url || '').trim())),
    };
    if (Object.prototype.hasOwnProperty.call(urlChecks, source) && !urlChecks[source]()) {
        return {
            installed: true,
            enabled: true,
            ready: false,
            source,
            sourceLabel,
            width,
            height,
            model,
            reason: `Не указан URL сервера для ${sourceLabel} в панели SD Таверны.`,
        };
    }

    const modelOptionalSources = new Set(['comfy', 'sdcpp', 'extras']);
    const domSelectedModel = (typeof document !== 'undefined')
        ? String(document.querySelector('#sd_model')?.value || '').trim()
        : '';
    const effectiveModel = (model && model !== 'N/A' && model !== 'None')
        ? model
        : ((domSelectedModel && domSelectedModel !== 'N/A' && domSelectedModel !== 'None') ? domSelectedModel : '');

    if (!modelOptionalSources.has(source) && !effectiveModel) {
        return {
            installed: true,
            enabled: true,
            ready: false,
            source,
            sourceLabel,
            width,
            height,
            model: '',
            reason: `В панели SD Таверны (${sourceLabel}) не выбрана модель — укажите ключ/URL и выберите модель.`,
        };
    }

    if (source === 'comfy' && !String(sdCfg?.comfy_workflow || '').trim()) {
        return {
            installed: true,
            enabled: true,
            ready: false,
            source,
            sourceLabel,
            width,
            height,
            model: effectiveModel,
            reason: 'Для ComfyUI в панели SD Таверны не выбран workflow.',
        };
    }

    return {
        installed: true,
        enabled: true,
        ready: true,
        source,
        sourceLabel,
        width,
        height,
        model: effectiveModel,
        reason: '',
    };
}

export function isNativeStSdActive(sourcePref = 'auto') {
    const normPref = (sourcePref === 'slay_image_gen') ? 'auto' : sourcePref;
    if (normPref === 'off') return false;
    if (normPref === 'st_sd') return true;
    if (normPref !== 'auto' && normPref !== 'iig') return false;

    const buckets = listImageExtensionBuckets();
    const hasReadyIig = buckets.some((b) => b.enabled && b.ready);
    if (hasReadyIig) return false;
    const stSd = detectNativeStSd();
    return Boolean(stSd.enabled && stSd.ready);
}

export function resolveAutoImageSourceSummary(sourcePref = 'auto', profileId = '') {
    const normPref = (sourcePref === 'slay_image_gen') ? 'auto' : sourcePref;
    if (normPref === 'off') {
        return { mode: 'off', label: 'Выключено' };
    }

    const stSd = detectNativeStSd();
    if (normPref === 'st_sd') {
        const tag = stSd.sourceLabel || stSd.source || 'SD';
        return {
            mode: 'st_sd',
            key: 'st_sd',
            ready: Boolean(stSd.enabled && stSd.ready),
            reason: stSd.reason || '',
            source: stSd.source || '',
            sourceLabel: stSd.sourceLabel || '',
            label: stSd.ready ? `ST SD -> ${tag}` : `ST SD (${stSd.reason || 'не настроен'})`,
        };
    }

    const buckets = listImageExtensionBuckets();
    const enabledBuckets = buckets.filter((b) => b.enabled);
    const readyBucket = enabledBuckets.find((b) => b.ready) || null;
    const chosen = (normPref !== 'auto' && normPref !== 'iig')
        ? buckets.find((b) => b.key === normPref)
        : readyBucket;

    if (chosen) {
        const prof = profileId
            ? chosen.profiles.find((p) => p.id === profileId)
            : null;
        const profName = prof?.name || chosen.activeProfileName || 'Default';
        const apiLabel = prof?.apiType || chosen.apiType || 'api';
        return {
            mode: chosen.key,
            key: chosen.key,
            ready: prof ? prof.ready : chosen.ready,
            reason: prof ? prof.reason : chosen.reason,
            label: `${chosen.key} -> Профиль «${profName}» (${apiLabel})`,
        };
    }

    if ((normPref === 'auto' || normPref === 'iig') && stSd.enabled && stSd.ready) {
        const tag = stSd.sourceLabel || stSd.source || 'SD';
        return {
            mode: 'st_sd',
            key: 'st_sd',
            ready: true,
            reason: '',
            source: stSd.source || '',
            sourceLabel: stSd.sourceLabel || '',
            label: `ST SD -> ${tag}`,
        };
    }

    const fallbackBucket = enabledBuckets[0] || null;
    if (fallbackBucket) {
        const prof = profileId
            ? fallbackBucket.profiles.find((p) => p.id === profileId)
            : null;
        const profName = prof?.name || fallbackBucket.activeProfileName || 'Default';
        const apiLabel = prof?.apiType || fallbackBucket.apiType || 'api';
        return {
            mode: fallbackBucket.key,
            key: fallbackBucket.key,
            ready: prof ? prof.ready : fallbackBucket.ready,
            reason: prof ? prof.reason : fallbackBucket.reason,
            label: `${fallbackBucket.key} -> Профиль «${profName}» (${apiLabel})`,
        };
    }

    return { mode: 'none', label: 'Источник артов не найден (SillyImages / ST SD)' };
}

function pickEffectiveBucket(sourcePref = 'auto') {
    const normPref = (sourcePref === 'slay_image_gen') ? 'auto' : sourcePref;
    if (normPref === 'st_sd' || normPref === 'off') return null;
    const ctx = getTavernContext();
    const all = ctx?.extensionSettings || {};
    const buckets = listImageExtensionBuckets();

    if (normPref && normPref !== 'auto' && normPref !== 'iig') {
        const explicitBucket = buckets.find((b) => b.key === normPref);
        if (explicitBucket && !explicitBucket.enabled) {
            throw new Error(`Источник изображений «${normPref}» отключён в настройках SillyTavern.`);
        }
        if (explicitBucket && all[normPref]) {
            return { key: normPref, cfg: all[normPref] };
        }
        throw new Error(`Источник изображений «${normPref}» не найден.`);
    }

    const enabledBuckets = buckets.filter((b) => b.enabled);
    const readyOne = enabledBuckets.find((b) => b.ready) || enabledBuckets[0];
    if (readyOne && all[readyOne.key]) {
        return { key: readyOne.key, cfg: all[readyOne.key] };
    }
    return null;
}

export const OPENAI_DIRECT_RENDER_DIRECTIVE = 'Generate a new image directly from the visual description below. Render the artwork immediately without asking for confirmation or reference images.';
export const OPENAI_DIRECT_EDIT_RENDER_DIRECTIVE = 'Generate a new image directly according to the visual prompt and instructions below. Render and output the artwork immediately without asking questions or replying with text.';
export const SILLYIMAGES_DEFAULT_REF_INSTRUCTION = '[CRITICAL: The reference image(s) above show the EXACT appearance of the character(s). Redraw and generate a new scene image preserving their face structure, eye color, hair color and style, skin tone, body type, and distinctive features while rendering the pose, action, setting, and artistic style described below.]';

function splitDataUrlComponents(rawStr) {
    const val = String(rawStr || '').trim();
    if (!val) return null;
    if (val.startsWith('data:')) {
        const b64Marker = ';base64,';
        const markerIdx = val.indexOf(b64Marker);
        if (markerIdx > 5) {
            const mime = val.slice(5, markerIdx) || 'image/png';
            const rawB64 = val.slice(markerIdx + b64Marker.length);
            const cleanB64 = /\s/.test(rawB64) ? rawB64.replace(/\s+/g, '') : rawB64;
            if (!cleanB64) return null;
            return {
                mimeType: mime,
                base64: cleanB64,
                dataUrl: `data:${mime};base64,${cleanB64}`,
            };
        }
        return null;
    }
    if (val.length > 64 && !/[^A-Za-z0-9+/=\s]/.test(val)) {
        const cleanB64 = /\s/.test(val) ? val.replace(/\s+/g, '') : val;
        const mime = cleanB64.startsWith('/9j/') ? 'image/jpeg' : 'image/png';
        return {
            mimeType: mime,
            base64: cleanB64,
            dataUrl: `data:${mime};base64,${cleanB64}`,
        };
    }
    return null;
}

export function detectOpenAiImageMimeAndExt(rawBase64OrDataUrl, fallbackMime = 'image/png') {
    let b64 = String(rawBase64OrDataUrl || '').trim();
    let hintedMime = String(fallbackMime || '').trim().toLowerCase();
    const dataMatch = b64.match(/^data:(image\/[a-z0-9.+-]+);base64,([\s\S]+)$/i);
    if (dataMatch) {
        hintedMime = dataMatch[1].toLowerCase();
        b64 = dataMatch[2].trim();
    }
    b64 = b64.replace(/\s+/g, '');
    let detectedMime = '';
    if (b64.startsWith('/9j/')) detectedMime = 'image/jpeg';
    else if (b64.startsWith('iVBOR')) detectedMime = 'image/png';
    else if (b64.startsWith('UklGR')) detectedMime = 'image/webp';
    else if (b64.startsWith('R0lGOD')) detectedMime = 'image/gif';
    else if (b64.startsWith('Qk')) detectedMime = 'image/bmp';
    let mimeType = detectedMime || hintedMime || 'image/png';
    if (mimeType === 'image/jpg') mimeType = 'image/jpeg';
    const extMap = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
    };
    const ext = extMap[mimeType] || 'png';
    const isOpenAiSupported = mimeType === 'image/png' || mimeType === 'image/jpeg' || mimeType === 'image/webp';
    return { base64: b64, mimeType, ext, isOpenAiSupported };
}

export function stripInlineNegativeBlockForOpenAiRetry(promptStr) {
    return String(promptStr || '')
        .replace(/\n*\[\s*NEGATIVE\s*\/\s*DO NOT INCLUDE\s*:[\s\S]*?\]\s*(?=\n|$)/gi, '')
        .trim();
}

function normalizeSillyImagesStoredImagePath(rawPath) {
    const val = String(rawPath || '').trim();
    if (!val) return '';
    if (val.startsWith('data:') || val.startsWith('http://') || val.startsWith('https://') || val.startsWith('/')) {
        return val;
    }
    return `/${val.replace(/^\.?\//, '')}`;
}

function textMatchesTriggerAlias(haystackNorm, aliasRaw) {
    const alias = String(aliasRaw || '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!haystackNorm || !alias) return false;
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    try {
        const re = new RegExp(`(^|[^\\p{L}\\p{N}_])${escaped}(?=$|[^\\p{L}\\p{N}_])`, 'iu');
        return re.test(haystackNorm);
    } catch {
        return haystackNorm.includes(alias);
    }
}

/**
 * Read-only catalog of available appearance references from SillyImages v3.0+ (lorebooks & characterReferenceLibrary)
 * and legacy v2 additionalReferences. Never mutates SillyImages settings.
 */
export function listSillyImagesReferenceCatalog(sourcePref = 'auto', { includeDisabled = false } = {}) {
    let picked = null;
    try {
        picked = pickEffectiveBucket(sourcePref);
    } catch {
        picked = null;
    }
    const cfg = picked?.cfg;
    if (!cfg || typeof cfg !== 'object') return [];

    const catalog = [];
    const powerMode = cfg.additionalReferencesMode === 'power';

    // 1. SillyImages v3.0+ Lorebooks
    if (Array.isArray(cfg.lorebooks)) {
        for (const lb of cfg.lorebooks) {
            if (!lb || typeof lb !== 'object') continue;
            const lbEnabled = lb.enabled !== false;
            const lbName = String(lb.name || 'Lorebook').trim();
            const refs = Array.isArray(lb.refs) ? lb.refs : [];
            for (const r of refs) {
                if (!r || typeof r !== 'object') continue;
                const refEnabled = r.enabled !== false;
                if (!includeDisabled && !refEnabled) continue;
                const imagePath = normalizeSillyImagesStoredImagePath(r.imagePath);
                const description = String(r.description || '').trim();
                const name = String(r.name || '').trim();
                if (!imagePath && !description) continue;
                catalog.push({
                    uid: `lb:${lb.id || lbName}:${r.id || name}`,
                    kind: 'lorebook',
                    bookEnabled: (!powerMode || lbEnabled) && refEnabled,
                    refEnabled,
                    lbEnabled,
                    bookName: lbName,
                    name: name || 'Без имени',
                    label: `[${lbName}] ${name || 'Референс'}`,
                    description,
                    imagePath,
                    matchMode: r.matchMode === 'always' ? 'always' : 'match',
                    priority: Number.isFinite(Number(r.priority)) ? Number(r.priority) : 0,
                    useRegex: r.useRegex === true,
                    secondaryKeys: String(r.secondaryKeys || '').trim(),
                });
            }
        }
    } else if (Array.isArray(cfg.additionalReferences)) {
        // Legacy SillyImages v2 fallback
        for (const [idx, r] of cfg.additionalReferences.entries()) {
            if (!r || typeof r !== 'object') continue;
            const refEnabled = r.enabled !== false;
            if (!includeDisabled && !refEnabled) continue;
            const imagePath = normalizeSillyImagesStoredImagePath(r.imagePath || r.url || r.image);
            const description = String(r.description || '').trim();
            const name = String(r.name || '').trim();
            if (!imagePath && !description) continue;
            catalog.push({
                uid: `legacy:${r.id || idx}`,
                kind: 'lorebook',
                bookEnabled: refEnabled,
                refEnabled,
                lbEnabled: true,
                bookName: 'Refs',
                name: name || `Ref ${idx + 1}`,
                label: `[Refs] ${name || `Ref ${idx + 1}`}`,
                description,
                imagePath,
                matchMode: r.matchMode === 'always' ? 'always' : 'match',
                priority: Number.isFinite(Number(r.priority)) ? Number(r.priority) : 0,
                useRegex: r.useRegex === true,
                secondaryKeys: String(r.secondaryKeys || '').trim(),
            });
        }
    }

    // 2. SillyImages v3.0+ Character & User Persona Reference Libraries
    const libBuckets = [
        { map: cfg.characterReferenceLibrary?.characters, kind: 'char_lib', bookLabel: 'Персонажи ST', prefix: '[Чар]' },
        { map: cfg.characterReferenceLibrary?.users, kind: 'user_lib', bookLabel: 'Персоны Юзера', prefix: '[Юзер]' },
    ];
    for (const { map, kind, bookLabel, prefix } of libBuckets) {
        if (!map || typeof map !== 'object') continue;
        for (const [charKey, entry] of Object.entries(map)) {
            if (!entry || typeof entry !== 'object') continue;
            const rawFileName = charKey.startsWith('avatar:') ? charKey.slice('avatar:'.length) : '';
            const fallbackAvatarPath = rawFileName
                ? (kind === 'user_lib' ? `/User Avatars/${encodeURIComponent(rawFileName)}` : `/characters/${encodeURIComponent(rawFileName)}`)
                : '';
            const disp = String(entry.displayName || charKey.replace(/^avatar:|^name:/, '').replace(/\.png$/i, '')).trim() || charKey;
            const primImg = normalizeSillyImagesStoredImagePath(entry.primary?.imagePath) || fallbackAvatarPath;
            const primDesc = String(entry.primary?.description || '').trim();
            const primEnabled = entry.primary?.enabled !== false;
            if ((includeDisabled || primEnabled) && (primImg || primDesc)) {
                catalog.push({
                    uid: `${kind}:${charKey}:primary`,
                    kind,
                    bookEnabled: primEnabled,
                    refEnabled: primEnabled,
                    lbEnabled: true,
                    bookName: bookLabel,
                    name: disp,
                    label: `${prefix} ${disp}`,
                    description: primDesc,
                    imagePath: primImg,
                    matchMode: 'match',
                    priority: 10,
                    useRegex: false,
                    secondaryKeys: '',
                });
            }
            const items = Array.isArray(entry.appearanceItems) ? entry.appearanceItems : [];
            items.forEach((it, idx) => {
                if (!it) return;
                const itEnabled = it.enabled !== false;
                if (!includeDisabled && !itEnabled) return;
                const itImg = it.type === 'image' ? normalizeSillyImagesStoredImagePath(it.imagePath) : '';
                const itDesc = String(it.description || '').trim();
                if (!itImg && !itDesc) return;
                catalog.push({
                    uid: `${kind}:${charKey}:item:${it.id || idx}`,
                    kind,
                    bookEnabled: itEnabled,
                    refEnabled: itEnabled,
                    lbEnabled: true,
                    bookName: bookLabel,
                    name: `${disp} #${idx + 1}`,
                    label: `${prefix} ${disp} — облик #${idx + 1}`,
                    description: itDesc,
                    imagePath: itImg,
                    matchMode: 'match',
                    priority: 5,
                    useRegex: false,
                    secondaryKeys: '',
                });
            });
        }
    }

    // 3. SillyWardrobe 3.0 / Nya-Imagen Extras: NPC list, Avatar Library & Wardrobe v4 outfits
    if (Array.isArray(cfg.npcList)) {
        for (const [idx, npc] of cfg.npcList.entries()) {
            if (!npc || typeof npc !== 'object') continue;
            const npcEnabled = npc.enabled !== false;
            if (!includeDisabled && !npcEnabled) continue;
            const rawData = String(npc.avatarData || npc.imagePath || '').trim();
            const imagePath = rawData.startsWith('data:') ? rawData : (rawData ? (/^[A-Za-z0-9+/=]+$/.test(rawData) && rawData.length > 64 ? `data:image/png;base64,${rawData}` : normalizeSillyImagesStoredImagePath(rawData)) : '');
            const description = String(npc.appearance || npc.description || '').trim();
            const baseName = String(npc.name || '').trim();
            const aliases = Array.isArray(npc.aliases) ? npc.aliases.map((a) => String(a || '').trim()).filter(Boolean) : [];
            const fullTriggerName = [baseName, ...aliases].filter(Boolean).join(', ');
            if (!imagePath && !description) continue;
            catalog.push({
                uid: `npc:${npc.id || idx}`,
                kind: 'npc',
                bookEnabled: npcEnabled,
                refEnabled: npcEnabled,
                lbEnabled: true,
                bookName: 'NPC',
                name: fullTriggerName || `NPC ${idx + 1}`,
                label: `[NPC] ${baseName || `NPC ${idx + 1}`}`,
                description,
                imagePath,
                matchMode: 'match',
                priority: 8,
                useRegex: false,
                secondaryKeys: '',
            });
        }
    }

    if (Array.isArray(cfg.avatarItems)) {
        for (const [idx, av] of cfg.avatarItems.entries()) {
            if (!av || typeof av !== 'object') continue;
            const avEnabled = av.enabled !== false;
            if (!includeDisabled && !avEnabled) continue;
            const rawData = String(av.imageData || av.avatarData || av.imagePath || '').trim();
            const imagePath = rawData.startsWith('data:') ? rawData : (rawData ? (/^[A-Za-z0-9+/=]+$/.test(rawData) && rawData.length > 64 ? `data:image/png;base64,${rawData}` : normalizeSillyImagesStoredImagePath(rawData)) : '');
            const description = String(av.appearance || av.description || '').trim();
            const name = String(av.name || av.title || '').trim();
            if (!imagePath && !description) continue;
            catalog.push({
                uid: `avlib:${av.id || idx}`,
                kind: 'avatar_lib',
                bookEnabled: avEnabled,
                refEnabled: avEnabled,
                lbEnabled: true,
                bookName: 'Аватары',
                name: name || `Аватар ${idx + 1}`,
                label: `[Аватар] ${name || `Аватар ${idx + 1}`}`,
                description,
                imagePath,
                matchMode: 'match',
                priority: 6,
                useRegex: false,
                secondaryKeys: '',
            });
        }
    }

    if (Array.isArray(cfg.swItems)) {
        for (const [idx, sw] of cfg.swItems.entries()) {
            if (!sw || typeof sw !== 'object') continue;
            if (!includeDisabled && sw.hidden === true) continue;
            const rawData = String(sw.imageData || sw.image || sw.imagePath || '').trim();
            const imagePath = rawData.startsWith('data:') ? rawData : (rawData ? (/^[A-Za-z0-9+/=]+$/.test(rawData) && rawData.length > 64 ? `data:image/png;base64,${rawData}` : normalizeSillyImagesStoredImagePath(rawData)) : '');
            const description = String(sw.description || '').trim();
            const name = String(sw.name || sw.title || '').trim();
            if (!imagePath && !description) continue;
            catalog.push({
                uid: `wardrobe:${sw.id || idx}`,
                kind: 'wardrobe',
                bookEnabled: sw.hidden !== true,
                refEnabled: sw.hidden !== true,
                lbEnabled: true,
                bookName: 'Гардероб',
                name: name || `Наряд ${idx + 1}`,
                label: `[Гардероб] ${name || `Наряд ${idx + 1}`}`,
                description,
                imagePath,
                matchMode: 'match',
                priority: 4,
                useRegex: false,
                secondaryKeys: '',
            });
        }
    }

    // 4. SillyWardrobe (extensionSettings.silly_wardrobe) per-character, per-persona & shared outfits
    const swExt = getTavernContext()?.extensionSettings?.silly_wardrobe;
    if (swExt && typeof swExt === 'object') {
        const pushSwOutfit = (outfit, bucketLabel, idx) => {
            if (!outfit || typeof outfit !== 'object') return;
            if (!includeDisabled && outfit.hidden === true) return;
            const rawData = String(outfit.imagePath || outfit.imageData || outfit.image || '').trim();
            const imagePath = rawData.startsWith('data:')
                ? rawData
                : (rawData ? (/^[A-Za-z0-9+/=]+$/.test(rawData) && rawData.length > 64 ? `data:image/png;base64,${rawData}` : normalizeSillyImagesStoredImagePath(rawData)) : '');
            const description = String(outfit.description || '').trim();
            const name = String(outfit.name || outfit.title || '').trim();
            if (!imagePath && !description) return;
            const uid = `swardrobe:${bucketLabel}:${outfit.id || idx}`;
            if (catalog.some((c) => c.uid === uid)) return;
            catalog.push({
                uid,
                kind: 'wardrobe',
                bookEnabled: outfit.hidden !== true,
                refEnabled: outfit.hidden !== true,
                lbEnabled: true,
                bookName: 'Гардероб',
                name: name || `Наряд ${idx + 1}`,
                label: `[Гардероб] ${name || `Наряд ${idx + 1}`}`,
                description,
                imagePath,
                matchMode: 'match',
                priority: 4,
                useRegex: false,
                secondaryKeys: '',
            });
        };
        (Array.isArray(swExt.sharedBotWardrobe) ? swExt.sharedBotWardrobe : []).forEach((o, i) => pushSwOutfit(o, 'sharedBot', i));
        (Array.isArray(swExt.sharedUserWardrobe) ? swExt.sharedUserWardrobe : []).forEach((o, i) => pushSwOutfit(o, 'sharedUser', i));
        for (const [wKey, wVal] of Object.entries(swExt.wardrobes || {})) {
            if (!wVal || typeof wVal !== 'object') continue;
            (Array.isArray(wVal.bot) ? wVal.bot : []).forEach((o, i) => pushSwOutfit(o, `char:${wKey}:bot`, i));
            (Array.isArray(wVal.user) ? wVal.user : []).forEach((o, i) => pushSwOutfit(o, `char:${wKey}:user`, i));
        }
        for (const [pKey, pArr] of Object.entries(swExt.personaWardrobes || {})) {
            (Array.isArray(pArr) ? pArr : []).forEach((o, i) => pushSwOutfit(o, `persona:${pKey}`, i));
        }
    }

    return catalog;
}

export function listSillyImagesReferenceFolders(sourcePref = 'auto', { includeDisabled = false } = {}) {
    let picked = null;
    try { picked = pickEffectiveBucket(sourcePref); } catch { picked = null; }
    const cfg = picked?.cfg;
    const catalog = listSillyImagesReferenceCatalog(sourcePref, { includeDisabled });
    const folderMap = new Map();
    const ensureFolder = (bookName, kind = 'lorebook', enabled = true) => {
        const clean = String(bookName || 'SillyImages').trim() || 'SillyImages';
        if (!folderMap.has(clean)) {
            folderMap.set(clean, { id: clean, name: clean, kind, enabled, items: [] });
        }
        return folderMap.get(clean);
    };

    if (Array.isArray(cfg?.lorebooks)) {
        for (const lb of cfg.lorebooks) {
            if (!lb || typeof lb !== 'object') continue;
            const lbName = String(lb.name || 'Lorebook').trim() || 'Lorebook';
            ensureFolder(lbName, 'lorebook', lb.enabled !== false);
        }
    }
    for (const item of catalog) {
        const f = ensureFolder(item.bookName || 'SillyImages', item.kind || 'lorebook', item.lbEnabled !== false);
        f.items.push(item);
    }
    return [...folderMap.values()].filter((f) => f.items.length > 0 || f.kind === 'lorebook');
}

export function matchSillyImagesReferencesByText(sourcePref = 'auto', searchText = '', maxRefs = 5) {
    const catalog = listSillyImagesReferenceCatalog(sourcePref).filter((x) => x.bookEnabled);
    if (!catalog.length) return [];
    const normHaystack = String(searchText || '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
    const matched = [];
    const seenKeys = new Set();

    for (const item of catalog) {
        let matchReasonLabel = '';
        if (item.matchMode === 'always') {
            matchReasonLabel = `Библиотека «${item.bookName}» · Всегда активен`;
        } else {
            if (!normHaystack) continue;
            let primaryHit = false;
            let hitKey = '';
            if (item.useRegex && item.name) {
                try {
                    const m = item.name.match(/^\/(.+)\/([a-z]*)$/i);
                    const re = m ? new RegExp(m[1], m[2] || 'iu') : new RegExp(item.name, 'iu');
                    primaryHit = re.test(searchText);
                    if (primaryHit) hitKey = item.name;
                } catch {
                    primaryHit = textMatchesTriggerAlias(normHaystack, item.name);
                    if (primaryHit) hitKey = item.name;
                }
            } else {
                const aliases = String(item.name || '').split(',').map((s) => s.trim()).filter(Boolean);
                const foundAlias = aliases.find((a) => textMatchesTriggerAlias(normHaystack, a));
                primaryHit = Boolean(foundAlias);
                hitKey = foundAlias || '';
            }
            if (!primaryHit) continue;
            matchReasonLabel = `Библиотека «${item.bookName}» · Ключ «${hitKey || item.name}»`;
        }

        if (item.secondaryKeys) {
            const sec = item.secondaryKeys.split(',').map((s) => s.trim()).filter(Boolean);
            if (sec.length > 0 && !sec.every((s) => textMatchesTriggerAlias(normHaystack, s))) {
                continue;
            }
        }
        const dedupeSig = `${item.name}|${item.imagePath}|${item.description}`;
        if (seenKeys.has(dedupeSig)) continue;
        seenKeys.add(dedupeSig);
        matched.push({ ...item, _matchSource: matchReasonLabel });
    }

    matched.sort((a, b) => (b.priority || 0) - (a.priority || 0));
    return matched.slice(0, Math.max(1, maxRefs));
}

let cachedStPersonasModule = null;
async function resolveLiveStUserAvatarUrl(ctx, siCfg) {
    // 1. If SillyImages explicitly has sendUserAvatar ON with a custom non-persona file chosen, honor it;
    //    OTHERWISE ALWAYS read the user's active SillyTavern 1.19.0 Persona avatar!
    if (siCfg?.sendUserAvatar && siCfg?.useActiveUserPersonaAvatar === false && String(siCfg?.userAvatarFile || '').trim()) {
        const customFile = String(siCfg.userAvatarFile).trim();
        return customFile.startsWith('/') ? customFile : `/User Avatars/${encodeURIComponent(customFile)}`;
    }

    // 2. Direct context / test field
    const direct = String(ctx?.userAvatar || globalThis.user_avatar || '').trim();
    if (direct) {
        return direct.startsWith('/') || direct.startsWith('data:') || /^https?:\/\//i.test(direct)
            ? direct
            : `/User Avatars/${encodeURIComponent(direct)}`;
    }

    // 3. Official SillyTavern 1.19.0 ES Module personas.js (exact paths from SillyImages)
    if (isRealBrowserRuntime()) {
        for (const cand of ['/scripts/personas.js', '../../../personas.js', '../../../../personas.js']) {
            try {
                if (!cachedStPersonasModule) {
                    cachedStPersonasModule = await import(cand);
                }
                const activeId = String(cachedStPersonasModule?.user_avatar || '').trim();
                if (activeId) {
                    if (typeof cachedStPersonasModule?.getUserAvatar === 'function') {
                        const resolved = String(cachedStPersonasModule.getUserAvatar(activeId) || '').trim();
                        if (resolved) return resolved.startsWith('/') ? resolved : `/${resolved.replace(/^\/+/, '')}`;
                    }
                    return `/User Avatars/${encodeURIComponent(activeId)}`;
                }
            } catch {}
        }
        // 4. Live DOM fallback (#user_avatar_block selected persona or user message avatar in #chat)
        try {
            const selPersonaEl = document.querySelector('#user_avatar_block .avatar-container.selected img, #user_avatar_block .avatar.selected img, #persona_Controls img.avatar');
            const domSrc = selPersonaEl?.getAttribute('src') || '';
            if (domSrc && !domSrc.includes('img_not_found')) return domSrc;
            const userMesImgs = document.querySelectorAll('#chat .mes[is_user="true"] .avatar img');
            if (userMesImgs.length > 0) {
                const lastSrc = userMesImgs[userMesImgs.length - 1]?.getAttribute('src') || '';
                if (lastSrc && !lastSrc.includes('img_not_found')) return lastSrc;
            }
        } catch {}
    }

    const fallbackFile = String(siCfg?.userAvatarFile || '').trim();
    if (fallbackFile) {
        return fallbackFile.startsWith('/') ? fallbackFile : `/User Avatars/${encodeURIComponent(fallbackFile)}`;
    }
    return '';
}

function resolveCharacterLibraryOverrideForHero(kind, ctx, siCfg, fallbackUrl = '', fallbackName = '') {
    const libMap = kind === 'user'
        ? siCfg?.characterReferenceLibrary?.users
        : siCfg?.characterReferenceLibrary?.characters;
    if (!libMap || typeof libMap !== 'object') {
        return { hasEntry: false, enabled: true, primaryPath: fallbackUrl, displayName: fallbackName, primaryDesc: '', extraItems: [], matchedKey: '' };
    }

    const customActiveKey = String(siCfg?.activeCustomReferenceProfiles?.[kind === 'user' ? 'user' : 'char'] || '').trim();
    const candidateKeys = [];
    if (customActiveKey && libMap[customActiveKey]) {
        candidateKeys.push(customActiveKey);
    }
    if (kind === 'char') {
        const ch = (ctx?.characterId !== undefined && ctx?.characterId !== null && Number(ctx.characterId) >= 0)
            ? ctx?.characters?.[ctx.characterId]
            : null;
        const rawAv = String(ch?.avatar || '').trim();
        if (rawAv) candidateKeys.push(`avatar:${rawAv}`);
        if (fallbackUrl && fallbackUrl.startsWith('/characters/')) {
            const dec = decodeURIComponent(fallbackUrl.slice('/characters/'.length).split('?')[0]);
            if (dec) candidateKeys.push(`avatar:${dec}`);
        }
        const chName = String(ch?.name || fallbackName || '').trim();
        if (chName) candidateKeys.push(`name:${chName}`);
    } else {
        if (fallbackUrl && fallbackUrl.startsWith('/User Avatars/')) {
            const dec = decodeURIComponent(fallbackUrl.slice('/User Avatars/'.length).split('?')[0]);
            if (dec) candidateKeys.push(`avatar:${dec}`);
        }
        const directAv = String(ctx?.userAvatar || globalThis.user_avatar || '').trim();
        if (directAv && !directAv.startsWith('/') && !directAv.startsWith('data:')) {
            candidateKeys.push(`avatar:${directAv}`);
        }
    }

    let matchedKey = candidateKeys.find((k) => Boolean(libMap[k])) || '';
    if (!matchedKey && fallbackName) {
        const lowTarget = String(fallbackName).toLowerCase().trim();
        for (const [k, entry] of Object.entries(libMap)) {
            if (!entry || typeof entry !== 'object') continue;
            const bare = k.replace(/^avatar:|^name:/i, '').replace(/\.[a-z0-9]+$/i, '').toLowerCase().trim();
            const dispLow = String(entry.displayName || '').toLowerCase();
            if (bare === lowTarget || dispLow === lowTarget || dispLow.split(',').map((s) => s.trim()).includes(lowTarget)) {
                matchedKey = k;
                break;
            }
        }
    }

    if (!matchedKey || !libMap[matchedKey]) {
        return { hasEntry: false, enabled: true, primaryPath: fallbackUrl, displayName: fallbackName, primaryDesc: '', extraItems: [], matchedKey: '' };
    }

    const entry = libMap[matchedKey];
    const isCustomProfile = entry.custom === true || matchedKey.startsWith('custom:');
    const primaryEnabled = entry.primary?.enabled !== false;
    const customPrimaryImg = normalizeSillyImagesStoredImagePath(entry.primary?.imagePath);
    const effectivePrimaryPath = primaryEnabled
        ? (customPrimaryImg || (isCustomProfile ? '' : fallbackUrl))
        : '';
    const primaryDesc = primaryEnabled ? String(entry.primary?.description || '').trim() : '';
    const extraItems = (Array.isArray(entry.appearanceItems) ? entry.appearanceItems : [])
        .filter((it) => it && it.enabled !== false)
        .map((it) => ({
            id: String(it.id || ''),
            imagePath: it.type === 'image' ? normalizeSillyImagesStoredImagePath(it.imagePath) : '',
            description: String(it.description || '').trim(),
        }))
        .filter((it) => it.imagePath || it.description);

    return {
        hasEntry: true,
        enabled: primaryEnabled || extraItems.length > 0,
        primaryEnabled,
        primaryPath: effectivePrimaryPath,
        displayName: fallbackName || String(entry.displayName || '').split(',')[0].trim() || fallbackName,
        primaryDesc,
        extraItems,
        matchedKey,
    };
}

function resolveLiveStCharAvatarInfo(ctx) {
    if (!ctx) return null;
    if (ctx.characterId !== undefined && ctx.characterId !== null && Number(ctx.characterId) >= 0) {
        const ch = ctx.characters?.[ctx.characterId];
        let avUrl = '';
        if (typeof ctx.getCharacterAvatar === 'function') {
            try { avUrl = String(ctx.getCharacterAvatar(ctx.characterId) || '').trim(); } catch {}
        }
        if (!avUrl && ch?.avatar) {
            avUrl = ch.avatar.startsWith('/') || ch.avatar.startsWith('data:')
                ? ch.avatar
                : `/characters/${encodeURIComponent(ch.avatar)}`;
        }
        if (avUrl) {
            return { name: String(ch?.name || ctx.name2 || 'Character').trim() || 'Character', url: avUrl };
        }
    }
    if (isRealBrowserRuntime()) {
        try {
            const botMes = document.querySelectorAll('#chat .mes[is_user="false"]:not([is_system="true"])');
            if (botMes.length > 0) {
                const lastBot = botMes[botMes.length - 1];
                const img = lastBot.querySelector('.avatar img');
                const src = img?.getAttribute('src') || '';
                const nm = lastBot.getAttribute('ch_name') || ctx.name2 || 'Character';
                if (src) return { name: String(nm).trim() || 'Character', url: src };
            }
        } catch {}
    }
    return null;
}

async function resolveActiveReferencePayloadList({
    sourcePref = 'auto',
    refMode = 'off',
    pickedRefUid = '',
    pickedRefUids = [],
    customRefDataUrls = [],
    customRefDesc = '',
    extraContextRefs = [],
    matchText = '',
    maxRefs = 5,
    allowCharacters = true,
    sendCharAvatarOverride = 'sillyimages',
    sendUserAvatarOverride = 'sillyimages',
    signal = null,
    timeoutMs = DEFAULT_IMAGE_REQUEST_TIMEOUT_MS,
} = {}) {
    const normalizedMode = String(refMode || 'off').trim();
    const hasExtraCtx = Array.isArray(extraContextRefs) && extraContextRefs.length > 0;
    const hasExplicitAvatarOn = allowCharacters !== false
        && (sendCharAvatarOverride === 'on' || sendUserAvatarOverride === 'on');
    if (normalizedMode === 'off' && !hasExtraCtx && !hasExplicitAvatarOn && (!Array.isArray(customRefDataUrls) || customRefDataUrls.length === 0)) {
        return [];
    }

    const cap = Math.max(1, Number(maxRefs) || 5);
    const out = [];
    const pushResolved = (rawDataUrl, desc, label, sourceTag = '', previewUrl = '', isHeroIdentity = false) => {
        const parts = splitDataUrlComponents(rawDataUrl);
        if (parts) {
            out.push({
                dataUrl: parts.dataUrl,
                base64: parts.base64,
                mimeType: parts.mimeType,
                description: String(desc || '').trim(),
                label: String(label || '').trim(),
                sourceTag: String(sourceTag || '').trim(),
                previewUrl: previewUrl || parts.dataUrl,
                isHeroIdentity: Boolean(isHeroIdentity),
            });
        } else if (String(desc || '').trim()) {
            out.push({
                dataUrl: '',
                base64: '',
                mimeType: '',
                description: String(desc || '').trim(),
                label: String(label || '').trim(),
                sourceTag: String(sourceTag || '').trim(),
                previewUrl: previewUrl || '',
                isHeroIdentity: Boolean(isHeroIdentity),
            });
        }
    };

    if (hasExtraCtx) {
        for (const ctxItem of extraContextRefs.slice(0, cap)) {
            if (!ctxItem) continue;
            const rawSrc = String(ctxItem.url || ctxItem.dataUrl || '').trim();
            if (!rawSrc) continue;
            try {
                const dUrl = rawSrc.startsWith('data:') ? rawSrc : await urlToDataUrl(rawSrc, signal, timeoutMs);
                pushResolved(
                    dUrl,
                    '',
                    ctxItem.label || 'Контекст-арт сцены',
                    ctxItem.sourceTag || 'Контекст из чата (одежда/сцена)',
                    rawSrc,
                    true,
                );
            } catch {}
        }
    }

    if (Array.isArray(customRefDataUrls) && customRefDataUrls.length > 0 && (normalizedMode === 'custom_photo' || normalizedMode === 'explicit')) {
        const tag = 'Своё реф-фото сессии';
        for (const item of customRefDataUrls.slice(0, cap)) {
            if (typeof item === 'string') {
                pushResolved(item, customRefDesc, 'Custom Reference', tag, item);
            } else if (item && typeof item === 'object') {
                const u = item.dataUrl || item.image || '';
                pushResolved(u, item.description ?? customRefDesc, item.label || 'Reference', tag, u);
            }
        }
        return out;
    }

    let rawItems = [];
    const normalizedUids = Array.isArray(pickedRefUids) && pickedRefUids.length > 0
        ? pickedRefUids.map((u) => String(u || '').trim()).filter(Boolean)
        : (pickedRefUid ? [String(pickedRefUid).trim()] : []);

    if (normalizedMode === 'pick_sillyimages' && normalizedUids.length > 0) {
        const uniqueUids = [...new Set(normalizedUids)];
        const all = listSillyImagesReferenceCatalog(sourcePref, { includeDisabled: true });
        rawItems = uniqueUids
            .map((uid) => all.find((x) => x.uid === uid))
            .filter(Boolean)
            .map((it) => ({ ...it, _matchSource: `Выбрано вручную · ${it.bookName || 'SillyImages'}` }));
    } else if (normalizedMode === 'auto_lorebook') {
        rawItems = matchSillyImagesReferencesByText(sourcePref, matchText, cap);
    }

    // Priority #1 Hero Photo Avatars ({{char}} & {{user}}) — placed FIRST so extra lorebook refs never push them out of model limit!
    if (allowCharacters !== false && normalizedMode !== 'custom_photo' && normalizedMode !== 'explicit') {
        let siCfg = null;
        try { siCfg = pickEffectiveBucket(sourcePref)?.cfg || null; } catch {}
        const ctx = getTavernContext();
        const wantCharAv = sendCharAvatarOverride === 'on'
            ? true
            : (sendCharAvatarOverride === 'off'
                ? false
                : (normalizedMode !== 'off' && Boolean(siCfg?.sendCharAvatar || siCfg?.naisteraSendCharAvatar)));
        const wantUserAv = sendUserAvatarOverride === 'on'
            ? true
            : (sendUserAvatarOverride === 'off'
                ? false
                : (normalizedMode !== 'off' && Boolean(siCfg?.sendUserAvatar || siCfg?.naisteraSendUserAvatar)));

        if (ctx && (wantCharAv || wantUserAv)) {
            const priorityAvatars = [];
            if (wantCharAv) {
                const charInfo = resolveLiveStCharAvatarInfo(ctx);
                const fallbackName = charInfo?.name || String(ctx.name2 || 'Character').trim() || 'Character';
                const libHero = resolveCharacterLibraryOverrideForHero('char', ctx, siCfg, charInfo?.url || '', fallbackName);
                const charLabel = libHero.displayName || fallbackName;
                const heroUidPrefix = libHero.matchedKey ? `char_lib:${libHero.matchedKey}:` : '';

                if (libHero.primaryPath) {
                    const avPath = libHero.primaryPath;
                    const existingIdx = rawItems.findIndex((x) => x.imagePath === avPath
                        || (heroUidPrefix && String(x.uid || '').startsWith(heroUidPrefix))
                        || (!heroUidPrefix && x.kind === 'char_lib' && x.imagePath === (charInfo?.url || '')));
                    if (existingIdx >= 0) {
                        const [lifted] = rawItems.splice(existingIdx, 1);
                        priorityAvatars.push({
                            ...lifted,
                            imagePath: avPath,
                            description: '',
                            _isHeroIdentity: true,
                        });
                    } else {
                        priorityAvatars.push({
                            name: charLabel,
                            imagePath: avPath,
                            description: '',
                            bookName: 'SillyImages',
                            _matchSource: libHero.hasEntry && avPath !== (charInfo?.url || '')
                                ? `Основной реф Библиотеки (${charLabel})`
                                : `Фото Персонажа (${charLabel})`,
                            _isHeroIdentity: true,
                        });
                    }
                }
                for (const [eIdx, extraIt] of (libHero.extraItems || []).entries()) {
                    const exUid = heroUidPrefix ? `${heroUidPrefix}item:${extraIt.id || eIdx}` : '';
                    const dupIdx = rawItems.findIndex((x) => (exUid && x.uid === exUid) || (extraIt.imagePath && x.imagePath === extraIt.imagePath));
                    if (dupIdx >= 0) rawItems.splice(dupIdx, 1);
                    priorityAvatars.push({
                        name: `${charLabel} #${eIdx + 1}`,
                        imagePath: extraIt.imagePath,
                        description: '',
                        bookName: 'Персонажи ST',
                        _matchSource: `Деталь облика (${charLabel})`,
                        _isHeroIdentity: true,
                    });
                }
            }
            if (wantUserAv) {
                const rawUserUrl = await resolveLiveStUserAvatarUrl(ctx, siCfg);
                const fallbackUserLabel = String(ctx.name1 || 'User').trim() || 'User';
                const libUser = resolveCharacterLibraryOverrideForHero('user', ctx, siCfg, rawUserUrl || '', fallbackUserLabel);
                const userLabel = libUser.displayName || fallbackUserLabel;
                const userUidPrefix = libUser.matchedKey ? `user_lib:${libUser.matchedKey}:` : '';

                if (libUser.primaryPath) {
                    const uPath = libUser.primaryPath;
                    const existingIdx = rawItems.findIndex((x) => x.imagePath === uPath
                        || (userUidPrefix && String(x.uid || '').startsWith(userUidPrefix))
                        || (!userUidPrefix && x.kind === 'user_lib' && x.imagePath === (rawUserUrl || '')));
                    if (existingIdx >= 0) {
                        const [lifted] = rawItems.splice(existingIdx, 1);
                        priorityAvatars.push({
                            ...lifted,
                            imagePath: uPath,
                            description: '',
                            _isHeroIdentity: true,
                        });
                    } else {
                        priorityAvatars.push({
                            name: userLabel,
                            imagePath: uPath,
                            description: '',
                            bookName: 'SillyImages',
                            _matchSource: libUser.hasEntry && uPath !== (rawUserUrl || '')
                                ? `Основной реф Персоны (${userLabel})`
                                : `Фото Персоны (${userLabel})`,
                            _isHeroIdentity: true,
                        });
                    }
                }
                for (const [eIdx, extraIt] of (libUser.extraItems || []).entries()) {
                    const exUid = userUidPrefix ? `${userUidPrefix}item:${extraIt.id || eIdx}` : '';
                    const dupIdx = rawItems.findIndex((x) => (exUid && x.uid === exUid) || (extraIt.imagePath && x.imagePath === extraIt.imagePath));
                    if (dupIdx >= 0) rawItems.splice(dupIdx, 1);
                    priorityAvatars.push({
                        name: `${userLabel} #${eIdx + 1}`,
                        imagePath: extraIt.imagePath,
                        description: '',
                        bookName: 'Персоны Юзера',
                        _matchSource: `Деталь облика (${userLabel})`,
                        _isHeroIdentity: true,
                    });
                }
            }
            if (priorityAvatars.length > 0) {
                rawItems = [...priorityAvatars, ...rawItems];
            }
        }
    }

    for (const item of rawItems.slice(0, cap)) {
        if (item.imagePath) {
            try {
                let dUrl = '';
                if (item.imagePath.startsWith('data:')) {
                    dUrl = item.imagePath;
                } else {
                    try {
                        dUrl = await urlToDataUrl(item.imagePath, signal, timeoutMs);
                    } catch (e1) {
                        if (item.imagePath.startsWith('/characters/')) {
                            const rawFile = decodeURIComponent(item.imagePath.slice('/characters/'.length));
                            dUrl = await urlToDataUrl(`/thumbnail?type=avatar&file=${encodeURIComponent(rawFile)}`, signal, timeoutMs);
                        } else if (item.imagePath.startsWith('/User Avatars/')) {
                            const rawFile = decodeURIComponent(item.imagePath.slice('/User Avatars/'.length));
                            dUrl = await urlToDataUrl(`/thumbnail?type=persona&file=${encodeURIComponent(rawFile)}`, signal, timeoutMs);
                        } else {
                            throw e1;
                        }
                    }
                }
                pushResolved(dUrl, item.description, item.name, item._matchSource || item.bookName, item.imagePath, Boolean(item._isHeroIdentity));
            } catch {
                if (item.description) {
                    pushResolved('', item.description, item.name, item._matchSource || item.bookName, item.imagePath, Boolean(item._isHeroIdentity));
                }
            }
        } else if (item.description) {
            pushResolved('', item.description, item.name, item._matchSource || item.bookName, '', Boolean(item._isHeroIdentity));
        }
    }
    return out;
}

async function generateViaNativeStSd({
    cleanPrompt,
    rawAspect = 'native',
    customNegativePrompt = '',
    stSdCustomStyle = '',
    stSdPromptOrder = 'style_first',
    signal = null,
    timeoutMs = DEFAULT_IMAGE_REQUEST_TIMEOUT_MS,
    emit = () => {},
}) {
    const stSd = detectNativeStSd();
    if (!stSd.enabled || !stSd.ready) {
        throw new Error(stSd.reason || 'Встроенный Image Generation (SD) не настроен в SillyTavern.');
    }

    const ctx = getTavernContext();
    const slashCmds = ctx?.SlashCommandParser?.commands || {};
    const imagineCmd = slashCmds.imagine || slashCmds.sd || null;
    const providerLabel = `ST SD · ${stSd.sourceLabel || stSd.source || 'Image Generation'}`;

    const normAspect = String(rawAspect || '').trim().toLowerCase();
    const isInheritedAspect = !normAspect
        || normAspect === 'native'
        || normAspect === 'auto'
        || normAspect === 'sillyimages_default';
    const dims = (!isInheritedAspect && ST_SD_ASPECT_DIMENSIONS[normAspect])
        ? ST_SD_ASPECT_DIMENSIONS[normAspect]
        : null;
    const effectiveDisplayAspect = dims
        ? `${normAspect} (${dims.w}x${dims.h})`
        : ((stSd.width > 0 && stSd.height > 0) ? `${stSd.width}x${stSd.height} (SD Таверны)` : 'Настройки SD Таверны');

    const safePrompt = ST_SD_RESERVED_TRIGGERS.has(cleanPrompt.toLowerCase())
        ? `${cleanPrompt}, detailed portrait`
        : cleanPrompt;
    const cleanStyle = String(stSdCustomStyle || '').trim();
    const promptOrder = stSdPromptOrder === 'character_first' ? 'character_first' : 'style_first';
    let finalPrompt = safePrompt;
    if (cleanStyle) {
        if (promptOrder === 'character_first') {
            finalPrompt = `${safePrompt.replace(/[,\s]+$/, '')}, ${cleanStyle}`;
        } else {
            finalPrompt = `${cleanStyle.replace(/[,\s]+$/, '')}, ${safePrompt}`;
        }
    }
    const negativePrompt = String(customNegativePrompt || '').trim();

    const sdArgs = {
        quiet: 'true',
        gallery: 'false',
        extend: 'false',
        edit: 'false',
    };
    if (negativePrompt) sdArgs.negative = negativePrompt;
    if (dims) {
        sdArgs.width = String(dims.w);
        sdArgs.height = String(dims.h);
    }
    if (signal) {
        sdArgs._abortController = signal;
    }

    lastRequestDiagnostics.art = {
        kind: 'art',
        startedAt: Date.now(),
        finishedAt: 0,
        status: 'Запуск родного SD Таверны...',
        ok: null,
        httpStatus: 0,
        method: 'SLASH',
        url: `/imagine (${stSd.source || 'sd'})`,
        headers: {},
        requestBody: JSON.stringify({
            quiet: true,
            gallery: false,
            extend: false,
            edit: false,
            ...(dims ? { width: dims.w, height: dims.h } : {}),
            ...(negativePrompt ? { negative: negativePrompt } : {}),
            promptOrder,
            prompt: finalPrompt.slice(0, 600),
        }),
        responsePreview: 'Ожидание ответа от Image Generation (SD) Таверны...',
        artContext: {
            sourceExtension: 'st_sd',
            profileName: stSd.sourceLabel || 'Native ST SD',
            apiType: `st_sd:${stSd.source || 'unknown'}`,
            model: stSd.model || '(из панели SD Таверны)',
            aspectRatio: effectiveDisplayAspect,
            styleName: cleanStyle
                ? (promptOrder === 'character_first'
                    ? 'Ручной стиль SD (Персонаж -> Стиль)'
                    : 'Ручной стиль SD (Стиль -> Персонаж)')
                : 'Без ручного стиля (из панели SD Таверны)',
            styleText: cleanStyle,
            rawScenePrompt: cleanPrompt,
            negativePrompt,
            refInstruction: '',
            finalCombinedPrompt: finalPrompt,
            refDetector: {
                modeId: 'off',
                modeLabel: 'Не поддерживается родным SD Таверны (текст -> арт)',
                matchQuery: '',
                maxModelRefs: 0,
                totalMatched: 0,
                imagesAttached: 0,
                items: [],
            },
        },
    };

    emit('Генерация (SD Таверны)', `Отправка промпта в ${providerLabel} (${effectiveDisplayAspect})...`, 1, providerLabel);

    let rawImageUrl = '';
    let sdTimerId = null;
    const effectiveSdTimeoutMs = Math.max(5000, Number(timeoutMs) || DEFAULT_IMAGE_REQUEST_TIMEOUT_MS);
    try {
        const runSdCall = async () => {
            if (typeof imagineCmd?.callback === 'function') {
                const out = await imagineCmd.callback(sdArgs, finalPrompt);
                return typeof out === 'string' ? out.trim() : String(out || '').trim();
            }
            if (typeof ctx?.executeSlashCommandsWithOptions === 'function') {
                const argParts = ['quiet=true', 'gallery=false', 'extend=false', 'edit=false'];
                if (dims) {
                    argParts.push(`width=${dims.w}`, `height=${dims.h}`);
                }
                if (negativePrompt) {
                    const escapedNeg = negativePrompt.replace(/["|\r\n]+/g, ' ').trim();
                    if (escapedNeg) argParts.push(`negative="${escapedNeg}"`);
                }
                const cleanCmdPrompt = finalPrompt.replace(/[|\r\n]+/g, ' ').trim();
                const cmdStr = `/imagine ${argParts.join(' ')} ${cleanCmdPrompt}`;
                const res = await ctx.executeSlashCommandsWithOptions(cmdStr, { handleExecutionErrors: false });
                return String(res?.pipe ?? res ?? '').trim();
            }
            throw new Error('Команда /imagine (Image Generation) недоступна в текущей SillyTavern.');
        };
        try {
            rawImageUrl = await Promise.race([
                runSdCall(),
                new Promise((_, reject) => {
                    sdTimerId = setTimeout(() => {
                        reject(new Error(`SD Таверны: превышено время ожидания рендера (${Math.round(effectiveSdTimeoutMs / 1000)} сек.).`));
                    }, effectiveSdTimeoutMs);
                }),
            ]);
        } finally {
            if (sdTimerId) clearTimeout(sdTimerId);
        }

        if (signal?.aborted) {
            const ae = new Error('Генерация остановлена пользователем.');
            ae.code = 'ABORTED';
            throw ae;
        }

        if (!rawImageUrl) {
            throw new Error(`Родной SD Таверны (${stSd.sourceLabel || stSd.source}) не вернул изображение. Проверьте API-ключ, URL и выбранную модель в панели Image Generation Таверны.`);
        }

        emit('Чтение результата (SD Таверны)', 'Подготовка полученного изображения...', 1, providerLabel);

        const dataUrl = rawImageUrl.startsWith('data:image/')
            ? rawImageUrl
            : await urlToDataUrl(rawImageUrl, signal, timeoutMs);

        lastRequestDiagnostics.art.finishedAt = Date.now();
        lastRequestDiagnostics.art.ok = true;
        lastRequestDiagnostics.art.httpStatus = 200;
        lastRequestDiagnostics.art.status = 'Готово (SD Таверны)';
        lastRequestDiagnostics.art.responsePreview = rawImageUrl.startsWith('data:')
            ? `data:image (${Math.round(rawImageUrl.length / 1024)} KB)`
            : rawImageUrl;

        emit('Готово', 'Изображение получено через родной SD Таверны!', 1, providerLabel);
        return dataUrl;
    } catch (err) {
        lastRequestDiagnostics.art.finishedAt = Date.now();
        lastRequestDiagnostics.art.ok = false;
        lastRequestDiagnostics.art.status = String(err?.message || err || 'Ошибка SD Таверны');
        lastRequestDiagnostics.art.responsePreview = String(err?.message || err || '');
        throw err;
    }
}

export async function generateCharacterPortrait(visualPrompt, options = {}) {
    const cleanPrompt = String(visualPrompt || '').trim();
    if (!cleanPrompt) throw new Error('Промпт изображения пуст.');

    const sourcePref = typeof options === 'string' ? options : (options.imageSource || 'auto');
    const profileId = typeof options === 'object' ? (options.imageProfileId || '') : '';
    const styleId = typeof options === 'object' ? (options.imageStyleId || '') : '';
    const styleWrapMode = typeof options === 'object' ? (options.styleWrapMode || 'sillyimages_tag') : 'sillyimages_tag';
    const negativePromptId = typeof options === 'object' ? (options.imageNegativeId || '') : '';
    const customNegativePrompt = typeof options === 'object' ? (options.imageCustomNegative || '') : '';
    const stSdCustomStyle = typeof options === 'object' ? (options.stSdCustomStyle || '') : '';
    const stSdPromptOrder = typeof options === 'object' && options.stSdPromptOrder === 'character_first'
        ? 'character_first'
        : 'style_first';
    const rawAspectOpt = typeof options === 'object' && options.aspectRatio ? options.aspectRatio : '1:1';
    const rawAspect = String(rawAspectOpt).trim() === 'random'
        ? rollRandomSupportedAspectRatio(getSupportedAspectRatiosForImageConfig(sourcePref, profileId).supportedIds)
        : rawAspectOpt;
    const signal = typeof options === 'object' ? (options.signal || null) : null;
    const timeoutMs = typeof options === 'object' && Number(options.timeoutMs) > 0
        ? Number(options.timeoutMs)
        : DEFAULT_IMAGE_REQUEST_TIMEOUT_MS;
    const onStatus = typeof options === 'object' && typeof options.onStatus === 'function' ? options.onStatus : null;

    const refMode = typeof options === 'object' ? (options.refMode || 'off') : 'off';
    const pickedRefUid = typeof options === 'object' ? (options.pickedRefUid || '') : '';
    const pickedRefUids = typeof options === 'object' && Array.isArray(options.pickedRefUids) ? options.pickedRefUids : [];
    const customRefDataUrls = typeof options === 'object' && Array.isArray(options.customRefDataUrls) ? options.customRefDataUrls : [];
    const customRefDesc = typeof options === 'object' ? (options.customRefDesc || '') : '';
    const extraContextRefs = typeof options === 'object' && Array.isArray(options.extraContextRefs) ? options.extraContextRefs : [];
    const refMatchContext = typeof options === 'object' ? (options.refMatchContext || '') : '';
    const refInstructionOverride = typeof options === 'object' && typeof options.refInstructionOverride === 'string'
        ? options.refInstructionOverride.trim()
        : '';

    const emit = (stage, detail = '', attempt = 1, providerLabel = '') => {
        if (!onStatus) return;
        try {
            onStatus({ stage, detail, attempt, maxAttempts: 1, providerLabel });
        } catch {}
    };

    if (sourcePref === 'off') {
        throw new Error('Генерация изображений отключена в настройках.');
    }

    emit('Подготовка генерации', 'Чтение профиля и параметров генератора...', 1, '');

    if (isNativeStSdActive(sourcePref)) {
        const runNative = () => generateViaNativeStSd({
            cleanPrompt,
            rawAspect,
            customNegativePrompt,
            stSdCustomStyle,
            stSdPromptOrder,
            signal,
            timeoutMs,
            emit,
        });
        if (!signal) return await runNative();
        return await new Promise((resolve, reject) => {
            const onAbort = () => {
                const ae = new Error('Генерация остановлена пользователем.');
                ae.code = 'ABORTED';
                reject(ae);
            };
            if (signal.aborted) {
                onAbort();
                return;
            }
            signal.addEventListener('abort', onAbort, { once: true });
            runNative().then(
                (val) => {
                    signal.removeEventListener('abort', onAbort);
                    resolve(val);
                },
                (err) => {
                    signal.removeEventListener('abort', onAbort);
                    reject(err);
                },
            );
        });
    }

    await ensureLiveSillyImagesBridge();

    const picked = pickEffectiveBucket(sourcePref);
    if (!picked) {
        throw new Error('Не найдено включённое и настроенное расширение генерации изображений (установите SillyImages или настройте встроенный Image Generation / SD в SillyTavern).');
    }

    const imgCfg = resolveIsolatedImageConfig(picked.cfg, profileId);
    const validation = validateResolvedImageConfig(imgCfg);
    if (!validation.ready) {
        throw new Error(`${picked.key} (${imgCfg.profileName}): ${validation.reason}`);
    }

    const maxModelRefs = getModelMaxReferenceImages(imgCfg);
    const hasLiveSiDelegation = Boolean(
        liveSillyImagesBridge
        && typeof liveSillyImagesBridge.resolveActiveProvider === 'function'
        && liveSillyImagesBridge.resolveActiveProvider(buildSillyImagesRuntimeSettings(imgCfg))?.generate,
    );
    const explicitUserPickCount = refMode === 'pick_sillyimages'
        ? Math.max(pickedRefUids.length, pickedRefUid ? 1 : 0)
        : (Array.isArray(customRefDataUrls) ? customRefDataUrls.length : 0);
    const effectiveMaxRefs = hasLiveSiDelegation
        ? Math.max(liveSillyImagesBridge?.MAX_ADDITIONAL_REFERENCES || 256, maxModelRefs, explicitUserPickCount, 14)
        : Math.max(maxModelRefs > 0 ? maxModelRefs : 5, explicitUserPickCount);

    const allowCharacters = typeof options === 'object' && options.allowCharacters !== undefined
        ? Boolean(options.allowCharacters)
        : true;
    const sendCharAvatarOverride = typeof options === 'object' && options.sendCharAvatarOverride
        ? String(options.sendCharAvatarOverride)
        : 'sillyimages';
    const sendUserAvatarOverride = typeof options === 'object' && options.sendUserAvatarOverride
        ? String(options.sendUserAvatarOverride)
        : 'sillyimages';
    const effectiveMatchText = allowCharacters === false
        ? ''
        : `${refMatchContext}\n${cleanPrompt}`;

    const resolvedRefs = await resolveActiveReferencePayloadList({
        sourcePref,
        refMode,
        pickedRefUid,
        pickedRefUids,
        customRefDataUrls,
        customRefDesc,
        extraContextRefs,
        matchText: effectiveMatchText,
        maxRefs: effectiveMaxRefs,
        allowCharacters,
        sendCharAvatarOverride,
        sendUserAvatarOverride,
        signal,
        timeoutMs,
    });
    const allValidImageRefs = resolvedRefs.filter((r) => Boolean(r.base64 && r.dataUrl));
    const imageRefs = hasLiveSiDelegation
        ? (maxModelRefs > 0 ? allValidImageRefs.slice(0, maxModelRefs) : allValidImageRefs)
        : (maxModelRefs > 0 ? allValidImageRefs.slice(0, maxModelRefs) : []);
    const sentDataUrlSet = new Set(imageRefs.map((r) => r.dataUrl));

    const apiType = imgCfg.apiType;
    const aspect = sanitizeAspectForProvider(rawAspect, apiType);
    const model = resolveBucketModel(imgCfg);
    const endpoint = imgCfg.endpoint;
    const negativePrompt = getEffectiveNegativePromptForConfig(imgCfg, negativePromptId, customNegativePrompt);
    const providerLabel = [apiType || picked.key, model ? String(model).split('/').pop() : ''].filter(Boolean).join(' · ');

    // Preserve 100% of user/card prompt words intact — art style comes cleanly from SillyImages or explicit user input!
    const mediumNeutralScenePrompt = cleanPrompt;

    let styleText = '';
    if (styleId !== '__none__') {
        const stylesArr = Array.isArray(imgCfg.styles) ? imgCfg.styles : [];
        const chosenStyle = (styleId && stylesArr.find((s) => s && s.id === styleId))
            || stylesArr.find((s) => s && s.id === imgCfg.activeStyleId);
        styleText = String(chosenStyle?.value ?? chosenStyle?.prompt ?? chosenStyle?.style ?? chosenStyle?.promptPrefix ?? '').trim();
        if (!styleText && !styleId && imgCfg.slayStyle) {
            styleText = String(imgCfg.slayStyle).trim();
        }
    }

    const isOpenAiLike = apiType === 'openai' || apiType === 'electronhub' || apiType === 'void';
    const openAiDirectDirective = isOpenAiLike
        ? (imageRefs.length === 0 ? OPENAI_DIRECT_RENDER_DIRECTIVE : OPENAI_DIRECT_EDIT_RENDER_DIRECTIVE)
        : '';
    const unstyledWithRefOnly = openAiDirectDirective
        ? `${openAiDirectDirective}\n\n${mediumNeutralScenePrompt}`
        : mediumNeutralScenePrompt;
    const unstyledWithRefText = negativePrompt
        ? `${unstyledWithRefOnly}\n\n[NEGATIVE / DO NOT INCLUDE: ${negativePrompt}]`
        : unstyledWithRefOnly;

    const cleanStyleBody = styleText.replace(/^\[?\s*STYLE\s*:\s*/i, '').replace(/\]\s*$/, '').trim();
    const stylePriorityMandate = cleanStyleBody
        ? `[PRIMARY ARTISTIC STYLE — Render the image in this artistic style${imageRefs.length > 0 ? ', adapting any attached reference photos naturally into this visual medium' : ''}]\n[STYLE: ${cleanStyleBody}]`
        : '';
    let promptWithRefOnly;
    if (!cleanStyleBody) {
        promptWithRefOnly = unstyledWithRefOnly;
    } else if (styleWrapMode === 'suffix') {
        promptWithRefOnly = `${unstyledWithRefOnly}\n\n${stylePriorityMandate}`;
    } else if (styleWrapMode === 'sillyimages_tag') {
        promptWithRefOnly = `${stylePriorityMandate}\n\n${unstyledWithRefOnly}`;
    } else {
        promptWithRefOnly = `${cleanStyleBody}\n\n${unstyledWithRefOnly}`;
    }

    // For LLM/diffusion endpoints without a dedicated negative_prompt JSON field, append explicit exclusion block when set
    const promptWithRefText = negativePrompt
        ? `${promptWithRefOnly}\n\n[NEGATIVE / DO NOT INCLUDE: ${negativePrompt}]`
        : promptWithRefOnly;

    const effectiveRefInstruction = refInstructionOverride
        ? refInstructionOverride
        : (imgCfg.refInstructionEnabled === false ? '' : (imgCfg.refInstruction || SILLYIMAGES_DEFAULT_REF_INSTRUCTION));

    const buildConditionedPrompt = (hasSentRefImages) => {
        if (hasSentRefImages && effectiveRefInstruction) {
            return `${effectiveRefInstruction}\n\n${promptWithRefText}`;
        }
        return promptWithRefText;
    };

    const refModeHumanMap = {
        off: 'Выключены (без референсов)',
        auto_lorebook: 'Авто-подбор по имени/триггерам из лорбука SillyImages',
        pick_sillyimages: 'Ручной выбор записи из каталога SillyImages',
        custom_photo: 'Своё референс-фото текущей сессии',
        explicit: 'Явно переданный референс',
    };
    const inheritedProfileAspect = resolveInheritedProfileAspectInfo(imgCfg);
    const effectiveDisplayAspect = aspect === 'native'
        ? `${inheritedProfileAspect.summaryRu} (SillyImages)`
        : aspect;
    const artContextSnapshot = {
        sourceExtension: picked.key,
        profileName: imgCfg.profileName || 'Активный профиль',
        apiType: apiType || 'unknown',
        model: model || '(по умолчанию)',
        aspectRatio: effectiveDisplayAspect,
        styleName: styleId === '__none__'
            ? 'Без стиля (отключено)'
            : (styleText ? `Применён (${styleWrapMode === 'suffix' ? 'Промпт -> Стиль в конце' : 'Стиль -> Промпт'})` : 'Пустой / не задан в профиле'),
        styleText: styleText || '',
        rawScenePrompt: cleanPrompt,
        negativePrompt: negativePrompt || '',
        refInstruction: (imageRefs.length > 0 && effectiveRefInstruction) ? effectiveRefInstruction : '',
        finalCombinedPrompt: buildConditionedPrompt(imageRefs.length > 0),
        refDetector: {
            modeId: refMode || 'off',
            modeLabel: refModeHumanMap[refMode] || String(refMode || 'off'),
            matchQuery: refMode === 'auto_lorebook' ? String(refMatchContext || '').trim().slice(0, 180) : '',
            maxModelRefs,
            totalMatched: resolvedRefs.length,
            imagesAttached: imageRefs.length,
            items: resolvedRefs.map((r, i) => ({
                index: i + 1,
                label: r.label || `Референс #${i + 1}`,
                sourceTag: r.sourceTag || '',
                previewUrl: r.previewUrl && !r.previewUrl.startsWith('data:') ? r.previewUrl : (r.dataUrl || ''),
                hasImage: Boolean(r.base64 && r.dataUrl) && sentDataUrlSet.has(r.dataUrl),
                mimeType: r.mimeType || '',
                approxKb: r.base64 ? Math.round((r.base64.length * 0.75) / 1024) : 0,
                description: r.description || '',
            })),
        },
    };
    lastRequestDiagnostics.art = {
        kind: 'art',
        startedAt: Date.now(),
        finishedAt: 0,
        status: 'Подготовка запроса Арта...',
        ok: null,
        httpStatus: 0,
        method: 'POST',
        url: sanitizeUrlForLog(endpoint || apiType || ''),
        headers: {},
        requestBody: '',
        responsePreview: 'Подготовка к отправке...',
        artContext: artContextSnapshot,
    };

    const executeLiveDelegation = async () => {
        const stagePrefix = 'Генерация';
        const attemptNum = 1;
        emit(stagePrefix, `Отправка запроса в ${providerLabel || 'SillyImages'} (${effectiveDisplayAspect})...`, 1, providerLabel);

        if (liveSillyImagesBridge) {
            const baseSiSettings = buildSillyImagesRuntimeSettings(imgCfg);
            const baseLiveProv = typeof liveSillyImagesBridge.resolveActiveProvider === 'function'
                ? liveSillyImagesBridge.resolveActiveProvider(baseSiSettings)
                : null;
            if (baseLiveProv && typeof baseLiveProv.generate === 'function') {
                const liveReqProv = typeof baseLiveProv.createRequest === 'function'
                    ? baseLiveProv.createRequest(baseSiSettings)
                    : baseLiveProv;
                const providerSettings = {
                    ...baseSiSettings,
                    prefixes: [],
                    activePrefixId: '',
                    suffixes: [],
                    activeSuffixId: '',
                    novelaiPresets: [],
                    activeNovelaiPresetId: '',
                    styles: [],
                    stylePresets: [],
                    activeStyleId: '',
                    sendRefDescriptions: false,
                    refInstructionEnabled: Boolean(effectiveRefInstruction),
                    refInstruction: effectiveRefInstruction || '',
                };
                const usesNativeOpenAiSize = apiType === 'openai' || apiType === 'electronhub';
                if (usesNativeOpenAiSize) {
                    providerSettings.size = resolveNativeOpenAiSize(aspect, imgCfg);
                    if (apiType === 'openai') delete providerSettings.imageSize;
                    if (typeof liveSillyImagesBridge.normalizeQualityForModel === 'function') {
                        providerSettings.quality = liveSillyImagesBridge.normalizeQualityForModel(providerSettings.quality, classifySillyImagesOpenAIModel(model));
                    }
                    if (lastRequestDiagnostics.art?.artContext) {
                        lastRequestDiagnostics.art.artContext.aspectRatio = providerSettings.size;
                    }
                }
                if (apiType === 'a1111') {
                    providerSettings.a1111NegativePrompt = negativePrompt || '';
                    if (aspect !== 'native') {
                        const dims = getTargetCanvasDimensions(aspect);
                        providerSettings.a1111Width = dims.width;
                        providerSettings.a1111Height = dims.height;
                    }
                }
                const canLiveRefs = typeof liveReqProv.supportsReferences === 'function'
                    ? liveReqProv.supportsReferences(providerSettings) !== false
                    : true;
                const refFmt = liveReqProv.capabilities?.referencesFormat === 'dataUrl' ? 'dataUrl' : 'base64';
                const siRefs = canLiveRefs
                    ? formatReferencesForLiveProvider(imageRefs, refFmt, liveReqProv.id || apiType, Boolean(liveSillyImagesBridge?.isSplitProvidersFork))
                    : [];
                const supportsDedicatedNegative = typeof liveReqProv.supportsNegativePrompt === 'function'
                    && liveReqProv.supportsNegativePrompt(providerSettings) === true;
                let delegatedPrompt = promptWithRefText;
                let delegatedStyle = '';
                const isPlainTagProvider = apiType === 'novelai' || apiType === 'naistera';
                if (apiType === 'a1111') {
                    const a1111Base = cleanPrompt;
                    delegatedPrompt = styleText
                        ? (styleWrapMode === 'suffix' ? `${a1111Base}, ${styleText}` : `${styleText}, ${a1111Base}`)
                        : a1111Base;
                } else if (styleWrapMode === 'suffix') {
                    // Prompt -> Style at the very end: keep delegatedStyle empty so SillyImages does not prepend it back to the top!
                    delegatedStyle = '';
                    if (isPlainTagProvider) {
                        const plainBase = supportsDedicatedNegative ? unstyledWithRefOnly : unstyledWithRefText;
                        delegatedPrompt = styleText ? `${plainBase}, ${styleText}` : plainBase;
                    } else {
                        delegatedPrompt = supportsDedicatedNegative ? promptWithRefOnly : promptWithRefText;
                    }
                } else if (styleWrapMode === 'sillyimages_tag') {
                    if (isPlainTagProvider) {
                        delegatedStyle = styleText;
                        delegatedPrompt = supportsDedicatedNegative ? unstyledWithRefOnly : unstyledWithRefText;
                    } else {
                        // Style block [STYLE: ...] is already cleanly prepended inside promptWithRefOnly/promptWithRefText;
                        // keep delegatedStyle empty so SillyImages STYLE_BLOCK_RE (/[^\]]*/) never truncates bracketed NAI tags like [soft lighting]!
                        delegatedStyle = '';
                        delegatedPrompt = supportsDedicatedNegative ? promptWithRefOnly : promptWithRefText;
                    }
                } else if (supportsDedicatedNegative) {
                    delegatedPrompt = promptWithRefOnly;
                }
                const bridgeAbort = new AbortController();
                const onParentAbort = () => {
                    try { bridgeAbort.abort(signal?.reason || new Error('Cancelled')); } catch {}
                };
                if (signal) {
                    if (signal.aborted) onParentAbort();
                    else signal.addEventListener('abort', onParentAbort, { once: true });
                }
                const siOptions = {
                    signal: bridgeAbort.signal,
                    providerSettings,
                    includeReferencePromptBlocks: false,
                    referenceInstruction: effectiveRefInstruction || '',
                    aspectRatio: !usesNativeOpenAiSize && aspect !== 'native' ? aspect : undefined,
                    ...(apiType === 'openai' ? {} : { imageSize: providerSettings.imageSize || undefined }),
                    quality: providerSettings.quality || undefined,
                    size: providerSettings.size || undefined,
                    negativePrompt: negativePrompt || '',
                    matchedAdditionalRefs: [],
                    characterDescriptionPromptBlock: '',
                };
                if (lastRequestDiagnostics.art) {
                    lastRequestDiagnostics.art.status = `Выполнение через живой провайдер SillyImages (${liveReqProv.displayName || apiType})...`;
                    lastRequestDiagnostics.art.requestBody = JSON.stringify({
                        bridge: 'sillyimages-live-provider',
                        providerId: liveReqProv.id || apiType,
                        model: providerSettings.apiType === 'naistera' ? providerSettings.naisteraModel : providerSettings.model,
                        aspectRatio: usesNativeOpenAiSize ? providerSettings.size : (siOptions.aspectRatio || providerSettings.aspectRatio || '(из профиля SillyImages)'),
                        ...(apiType === 'openai' ? {} : { imageSize: providerSettings.imageSize || '(не задан)' }),
                        quality: providerSettings.quality || providerSettings.xaiQuality || '(по умолчанию)',
                        resolution: providerSettings.size || providerSettings.novelaiResolution || providerSettings.xaiResolution || '(по умолчанию)',
                        styleApplied: styleText ? styleText.slice(0, 200) : '(без стиля)',
                        referencesAttached: siRefs.length,
                        referencesFormat: refFmt,
                    }, null, 2);
                }
                const runLiveProviderOnce = async (activeProviderSettings, activeSiOptions) => {
                    const requestProvider = apiType === 'openai' ? Object.create(liveReqProv) : liveReqProv;
                    if (apiType === 'openai') {
                        for (const method of ['_generateWithGenerations', '_generateWithEdits']) {
                            if (typeof liveReqProv[method] !== 'function') continue;
                            requestProvider[method] = async function (args) {
                                if (lastRequestDiagnostics.art) {
                                    const apiFields = { model: args.model, n: 1 };
                                    if (args.size) apiFields.size = args.size;
                                    if (args.quality) apiFields.quality = args.quality;
                                    if (method === '_generateWithGenerations' && !isSillyImagesGptImageFamily(args.modelKind)) {
                                        apiFields.response_format = 'b64_json';
                                    }
                                    lastRequestDiagnostics.art.requestBody = JSON.stringify({
                                        bridge: 'sillyimages-live-provider',
                                        providerId: 'openai',
                                        endpoint: sanitizeUrlForLog(args.url || ''),
                                        requestFormat: method === '_generateWithEdits' ? 'multipart/form-data' : 'application/json',
                                        apiFields,
                                        promptCharacters: String(args.prompt || '').length,
                                        referencesAttached: Array.isArray(args.references) ? args.references.length : 0,
                                    }, null, 2);
                                }
                                return await liveReqProv[method].call(this, args);
                            };
                        }
                    }
                    if (typeof liveSillyImagesBridge?.setLastRequestSnapshot === 'function') {
                        try {
                            const hasRefs = siRefs.length > 0;
                            const snapPrompt = (hasRefs && effectiveRefInstruction)
                                ? `${effectiveRefInstruction}\n\n${delegatedPrompt}`
                                : delegatedPrompt;
                            liveSillyImagesBridge.setLastRequestSnapshot({
                                timestamp: Date.now(),
                                prompt: snapPrompt,
                                references: imageRefs.slice(0, siRefs.length).map((r, idx) => ({
                                    dataUrl: r.dataUrl || (r.base64 ? `data:${r.mimeType || 'image/png'};base64,${r.base64}` : ''),
                                    label: r.label || `ref ${idx + 1}`,
                                })),
                                matchedRefs: resolvedRefs
                                    .filter((r) => r.sourceTag && !/Персонаж|Персон/i.test(r.sourceTag))
                                    .map((r) => ({
                                        name: r.label || '',
                                        group: '',
                                        priority: 0,
                                        lorebookName: r.sourceTag || '',
                                        reason: { kind: 'primary', detail: r.label || '' },
                                    })),
                                metadata: {
                                    provider: liveReqProv.displayName || activeProviderSettings.apiType || apiType,
                                    apiType: activeProviderSettings.apiType || apiType,
                                    model: activeProviderSettings.apiType === 'naistera'
                                        ? (activeProviderSettings.naisteraModel || '')
                                        : (activeProviderSettings.model || model || ''),
                                    aspectRatio: usesNativeOpenAiSize ? '' : (activeSiOptions.aspectRatio || activeProviderSettings.aspectRatio || ''),
                                    imageSize: apiType === 'openai' ? '' : (activeSiOptions.imageSize || activeProviderSettings.imageSize || ''),
                                    size: usesNativeOpenAiSize ? (activeProviderSettings.size || '') : '',
                                    quality: activeSiOptions.quality || activeProviderSettings.quality || '',
                                    refInstructionApplied: Boolean(hasRefs && effectiveRefInstruction),
                                },
                            });
                        } catch {}
                    }
                    if (typeof liveSillyImagesBridge?.iigLog === 'function') {
                        try {
                            liveSillyImagesBridge.iigLog(
                                'INFO',
                                `[Pocket Artbook -> SillyImages] apiType=${apiType} model=${activeProviderSettings.model || model} refs=${siRefs.length}`,
                            );
                        } catch {}
                    }
                    return await requestProvider.generate({
                        prompt: delegatedPrompt,
                        style: delegatedStyle,
                        references: siRefs,
                        settings: activeProviderSettings,
                        options: activeSiOptions,
                    });
                };
                try {
                    let generated;
                    try {
                        generated = await runLiveProviderOnce(providerSettings, siOptions);
                    } catch (firstLiveErr) {
                        if (!usesNativeOpenAiSize || signal?.aborted || !isEligibleOpenAiLiveSizeFallbackError(firstLiveErr, providerSettings.size)) {
                            throw firstLiveErr;
                        }
                        const fallbackSizes = buildOpenAiSizeFallbackChain(providerSettings.size);
                        if (!fallbackSizes.length) throw firstLiveErr;
                        let recovered = false;
                        let lastFallbackErr = firstLiveErr;
                        for (const fbSize of fallbackSizes) {
                            if (signal?.aborted) throw lastFallbackErr;
                            emit(stagePrefix, `Прокси отклонил ${providerSettings.size || 'размер'} · авто-повтор с ${fbSize}...`, attemptNum, providerLabel);
                            const fbSettings = { ...providerSettings, size: fbSize };
                            const fbOptions = {
                                ...siOptions,
                                providerSettings: fbSettings,
                                size: fbSize || undefined,
                                aspectRatio: undefined,
                            };
                            if (lastRequestDiagnostics.art) {
                                if (lastRequestDiagnostics.art.artContext) {
                                    lastRequestDiagnostics.art.artContext.aspectRatio = fbSize;
                                }
                                lastRequestDiagnostics.art.requestBody = JSON.stringify({
                                    bridge: 'sillyimages-live-provider',
                                    providerId: liveReqProv.id || apiType,
                                    model: fbSettings.apiType === 'naistera' ? fbSettings.naisteraModel : fbSettings.model,
                                    aspectRatio: fbSize,
                                    fallbackFromSize: providerSettings.size || '(не задан)',
                                    ...(apiType === 'openai' ? {} : { imageSize: fbSettings.imageSize || '(не задан)' }),
                                    quality: fbSettings.quality || fbSettings.xaiQuality || '(по умолчанию)',
                                    resolution: fbSize || '(по умолчанию)',
                                    styleApplied: styleText ? styleText.slice(0, 200) : '(без стиля)',
                                    referencesAttached: siRefs.length,
                                    referencesFormat: refFmt,
                                }, null, 2);
                            }
                            try {
                                generated = await runLiveProviderOnce(fbSettings, fbOptions);
                                providerSettings.size = fbSize;
                                recovered = true;
                                break;
                            } catch (fbErr) {
                                lastFallbackErr = fbErr;
                                if (!isEligibleOpenAiLiveSizeFallbackError(fbErr, fbSize)) break;
                            }
                        }
                        if (!recovered) throw lastFallbackErr;
                    }
                    let finalDataUrl = '';
                    if (typeof generated === 'string' && generated.startsWith('data:')) {
                        finalDataUrl = generated;
                    } else if (typeof generated === 'string' && /^https?:\/\//i.test(generated)) {
                        finalDataUrl = await urlToDataUrl(generated, signal, timeoutMs);
                    } else if (generated && typeof generated === 'object') {
                        if (typeof generated.posterDataUrl === 'string' && generated.posterDataUrl.startsWith('data:image/')) {
                            finalDataUrl = generated.posterDataUrl;
                        } else if (typeof generated.dataUrl === 'string' && generated.dataUrl.startsWith('data:image/')) {
                            finalDataUrl = generated.dataUrl;
                        } else if (generated.kind === 'video') {
                            const vErr = new Error('В профиле SillyImages выбрана видео-модель. Для карточек выберите модель генерации изображений.');
                            vErr.retryable = false;
                            throw vErr;
                        }
                    }
                    if (!finalDataUrl) {
                        throw new Error(`${liveReqProv.displayName || apiType} не вернул изображение.`);
                    }
                    if (lastRequestDiagnostics.art) {
                        const hdr = inspectImageDataUrlHeader(finalDataUrl);
                        const dimStr = (hdr && hdr.width && hdr.height) ? `${hdr.width}x${hdr.height} px · ${hdr.mime} · ${hdr.approxKb} КБ` : `${Math.round(finalDataUrl.length * 0.75 / 1024)} КБ`;
                        lastRequestDiagnostics.art.finishedAt = Date.now();
                        lastRequestDiagnostics.art.ok = true;
                        lastRequestDiagnostics.art.httpStatus = 200;
                        lastRequestDiagnostics.art.status = `HTTP 200 OK (SillyImages Live: ${liveReqProv.displayName || apiType})`;
                        lastRequestDiagnostics.art.responsePreview = `Получен оригинал без сжатия (${dimStr}).`;
                    }
                    return finalDataUrl;
                } catch (liveErr) {
                    if (lastRequestDiagnostics.art) {
                        lastRequestDiagnostics.art.finishedAt = Date.now();
                        lastRequestDiagnostics.art.ok = false;
                        lastRequestDiagnostics.art.httpStatus = Number(liveErr?.status) || 0;
                        lastRequestDiagnostics.art.status = liveErr?.code ? `Ошибка (${liveErr.code})` : 'Ошибка провайдера SillyImages';
                        lastRequestDiagnostics.art.responsePreview = String(liveErr?.message || liveErr || '').slice(0, 600);
                    }
                    throw liveErr;
                } finally {
                    if (signal) signal.removeEventListener('abort', onParentAbort);
                }
            }
        }

        throw new Error('Живой провайдер SillyImages / совместимого форка недоступен. Убедитесь, что расширение генерации изображений включено в SillyTavern.');
    };

    const runOnce = async () => {
        if (signal?.aborted) {
            const ae = new Error('Генерация остановлена пользователем.');
            ae.code = 'ABORTED';
            throw ae;
        }
        const outDataUrl = await executeLiveDelegation();
        if (signal?.aborted) {
            const ae = new Error('Генерация остановлена пользователем.');
            ae.code = 'ABORTED';
            throw ae;
        }
        emit('Готово', 'Изображение успешно получено!', 1, providerLabel);
        return outDataUrl;
    };

    if (!signal) return await runOnce();

    return await new Promise((resolve, reject) => {
        const onAbort = () => {
            const ae = new Error('Генерация остановлена пользователем.');
            ae.code = 'ABORTED';
            reject(ae);
        };
        if (signal.aborted) {
            onAbort();
            return;
        }
        signal.addEventListener('abort', onAbort, { once: true });
        runOnce().then(
            (val) => {
                signal.removeEventListener('abort', onAbort);
                resolve(val);
            },
            (err) => {
                signal.removeEventListener('abort', onAbort);
                reject(err);
            },
        );
    });
}

// ============================================================================
// TWO-WAY SILLYIMAGES PROFILE & MODEL SYNC (2A)
// ============================================================================

const DEFAULT_NOVELAI_MODEL_OPTIONS = Object.freeze([
    { id: 'nai-diffusion-5-full', label: 'NAI Diffusion V5 (Full)' },
    { id: 'nai-diffusion-5-full-medium', label: 'NAI Diffusion V5 (Full Medium)' },
    { id: 'nai-diffusion-5-curated', label: 'NAI Diffusion V5 (Curated)' },
    { id: 'nai-diffusion-4-5-full', label: 'NAI Diffusion V4.5 (Full)' },
    { id: 'nai-diffusion-4-5-curated', label: 'NAI Diffusion V4.5 (Curated)' },
    { id: 'nai-diffusion-4-full', label: 'NAI Diffusion V4 (Full)' },
    { id: 'nai-diffusion-4-curated-preview', label: 'NAI Diffusion V4 (Curated)' },
    { id: 'nai-diffusion-3', label: 'NAI Diffusion V3' },
    { id: 'nai-diffusion-furry-3', label: 'NAI Diffusion Furry V3' },
]);

const DEFAULT_NAISTERA_MODEL_IDS = Object.freeze([
    'nano-banana-2',
    'nano-banana-3',
    'nano-banana-2-lite',
    'novelai-v4.5',
    'novelai-v5',
]);

const FALLBACK_IMAGE_MODEL_KEYWORDS = Object.freeze([
    'dall-e', 'midjourney', 'mj', 'journey', 'stable-diffusion', 'sdxl', 'flux',
    'imagen', 'drawing', 'paint', 'image', 'seedream', 'hidream', 'dreamshaper',
    'ideogram', 'nano-banana', 'nano banana', 'nano_banana', 'nanobanana', 'gpt-image', 'wanx', 'qwen', 'grok',
]);

const fetchedProfileModelsCache = new Map();

export function __clearProfileModelsCacheForTests() {
    fetchedProfileModelsCache.clear();
}

function buildProfileModelsCacheKey(bucketKey, imgCfg) {
    const pid = String(imgCfg?.profileId || '__active__');
    const api = String(imgCfg?.apiType || '').toLowerCase();
    const ep = String(imgCfg?.endpoint || '').toLowerCase();
    return `${bucketKey || 'iig'}::${pid}::${api}::${ep}`;
}

function normalizeModelOptionEntry(item) {
    if (!item) return null;
    if (typeof item === 'string') {
        const id = item.trim();
        if (!id || id === '__custom__') return null;
        return { id, label: id };
    }
    if (typeof item === 'object') {
        const id = String(item.id ?? item.value ?? item.name ?? '').trim();
        if (!id || id === '__custom__') return null;
        const rawLabel = String(item.label ?? item.text ?? item.displayName ?? id).trim();
        return { id, label: rawLabel || id };
    }
    return null;
}

function getNovelAiStandardOptionList() {
    const raw = Array.isArray(liveSillyImagesBridge?.NOVELAI_MODELS)
        ? liveSillyImagesBridge.NOVELAI_MODELS
        : DEFAULT_NOVELAI_MODEL_OPTIONS;
    const out = [];
    for (const entry of raw) {
        const norm = normalizeModelOptionEntry(entry);
        if (norm) out.push(norm);
    }
    return out;
}

function getNaisteraFallbackOptionList() {
    const raw = Array.isArray(liveSillyImagesBridge?.NAISTERA_MODELS)
        ? liveSillyImagesBridge.NAISTERA_MODELS
        : DEFAULT_NAISTERA_MODEL_IDS;
    const out = [];
    for (const entry of raw) {
        const norm = normalizeModelOptionEntry(entry);
        if (norm) out.push(norm);
    }
    return out;
}

function applyModelValueToSillyImagesObject(targetObj, apiType, cleanModel) {
    if (!targetObj || typeof targetObj !== 'object') return;
    const api = String(apiType || targetObj.apiType || '').toLowerCase().trim();
    if (api === 'naistera') {
        targetObj.naisteraModel = cleanModel;
        targetObj.model = cleanModel;
        return;
    }
    if (api === 'novelai') {
        const stdIds = new Set(getNovelAiStandardOptionList().map((o) => o.id));
        if (stdIds.has(cleanModel)) {
            targetObj.novelaiModel = cleanModel;
            targetObj.model = cleanModel;
        } else {
            targetObj.novelaiModel = '__custom__';
            targetObj.novelaiCustomModel = cleanModel;
            targetObj.model = cleanModel;
        }
        return;
    }
    targetObj.model = cleanModel;
}

function copyDefinedConnectionFieldsToProfile(cfgBase, profileObj) {
    if (!cfgBase || !profileObj) return;
    const keys = Array.isArray(liveSillyImagesBridge?.CONNECTION_FIELDS)
        ? liveSillyImagesBridge.CONNECTION_FIELDS
        : Object.keys(SILLYIMAGES_DEFAULT_CONNECTION_FIELDS);
    for (const key of keys) {
        if (key === 'id' || key === 'name') continue;
        if (Object.prototype.hasOwnProperty.call(cfgBase, key) && cfgBase[key] !== undefined) {
            profileObj[key] = cfgBase[key];
        }
    }
}

function syncSillyImagesDomModelField(apiType, cleanModel) {
    if (!isRealBrowserRuntime() || !cleanModel) return;
    try {
        const api = String(apiType || '').toLowerCase().trim();
        const candidates = api === 'naistera'
            ? ['#iig_naistera_model', '#iig_model']
            : (api === 'novelai' ? ['#iig_novelai_model', '#iig_model'] : ['#iig_model']);
        for (const sel of candidates) {
            const el = document.querySelector(sel);
            if (!el) continue;
            if (el.tagName === 'SELECT') {
                const exists = Array.from(el.options || []).some((opt) => opt.value === cleanModel);
                if (!exists) {
                    const opt = document.createElement('option');
                    opt.value = cleanModel;
                    opt.textContent = cleanModel;
                    el.appendChild(opt);
                }
                el.value = cleanModel;
            } else if (el.tagName === 'INPUT') {
                el.value = cleanModel;
            }
        }
    } catch {}
}

export function resolveActiveArtStyleText(sourcePref = 'auto', {
    imageProfileId = '',
    imageStyleId = '',
    stSdCustomStyle = '',
} = {}) {
    try {
        if (sourcePref === 'off') return '';
        if (isNativeStSdActive(sourcePref)) {
            return String(stSdCustomStyle || '')
                .replace(/^\[?\s*STYLE\s*:\s*/i, '')
                .replace(/\]\s*$/, '')
                .trim();
        }
        if (imageStyleId === '__none__') return '';
        const picked = pickEffectiveBucket(sourcePref);
        if (!picked?.cfg) return '';
        const imgCfg = resolveIsolatedImageConfig(picked.cfg, imageProfileId);
        const stylesArr = Array.isArray(imgCfg.styles) ? imgCfg.styles : [];
        const chosenStyle = (imageStyleId && stylesArr.find((s) => s && s.id === imageStyleId))
            || (!imageStyleId ? stylesArr.find((s) => s && s.id === imgCfg.activeStyleId) : null);
        let rawStyle = String(
            chosenStyle?.value ?? chosenStyle?.prompt ?? chosenStyle?.style ?? chosenStyle?.promptPrefix ?? '',
        ).trim();
        if (!rawStyle && !imageStyleId && imgCfg.slayStyle) {
            rawStyle = String(imgCfg.slayStyle).trim();
        }
        return rawStyle.replace(/^\[?\s*STYLE\s*:\s*/i, '').replace(/\]\s*$/, '').trim();
    } catch {
        return '';
    }
}

export function syncActiveSillyImagesToSavedProfile(sourcePref = 'auto') {
    if (sourcePref === 'off' || isNativeStSdActive(sourcePref)) return { ok: false };
    const picked = pickEffectiveBucket(sourcePref);
    if (!picked?.cfg) return { ok: false };
    const cfgBase = picked.cfg;
    const profiles = Array.isArray(cfgBase.connectionProfiles) ? cfgBase.connectionProfiles : [];
    const activeProf = cfgBase.activeConnectionProfileId
        ? profiles.find((p) => p && p.id === cfgBase.activeConnectionProfileId)
        : null;
    if (!activeProf) return { ok: false };
    copyDefinedConnectionFieldsToProfile(cfgBase, activeProf);
    const ctx = getTavernContext();
    if (typeof ctx?.saveSettingsDebounced === 'function') {
        ctx.saveSettingsDebounced();
    }
    return { ok: true, profileId: activeProf.id, model: resolveBucketModel(activeProf) };
}

export function getAvailableModelsForImageProfile(sourcePref = 'auto', requestedProfileId = '') {
    const empty = {
        supported: false,
        bucketKey: '',
        profileId: '',
        profileName: '',
        isActiveProfile: false,
        apiType: '',
        rawEndpoint: false,
        currentModel: '',
        models: [],
        hasCachedFetch: false,
    };
    try {
        if (sourcePref === 'off' || isNativeStSdActive(sourcePref)) return empty;
        const picked = pickEffectiveBucket(sourcePref);
        if (!picked?.cfg) return empty;
        const cfgBase = picked.cfg;
        const imgCfg = resolveIsolatedImageConfig(cfgBase, requestedProfileId);
        const apiType = String(imgCfg.apiType || '').toLowerCase().trim();
        const currentModel = resolveBucketModel(imgCfg);
        const explicitId = String(requestedProfileId || '').trim();
        const isActiveProfile = !explicitId
            || Boolean(cfgBase.activeConnectionProfileId && imgCfg.profileId === cfgBase.activeConnectionProfileId);

        const cacheKey = buildProfileModelsCacheKey(picked.key, imgCfg);
        const cached = fetchedProfileModelsCache.get(cacheKey);
        const seen = new Map();
        const pushOpt = (entry) => {
            const norm = normalizeModelOptionEntry(entry);
            if (!norm) return;
            if (!seen.has(norm.id)) {
                seen.set(norm.id, norm);
            } else if (norm.label !== norm.id && seen.get(norm.id).label === norm.id) {
                seen.set(norm.id, norm);
            }
        };

        if (currentModel) pushOpt(currentModel);
        if (Array.isArray(cached)) {
            for (const item of cached) pushOpt(item);
        }
        if (apiType === 'novelai') {
            for (const item of getNovelAiStandardOptionList()) pushOpt(item);
        } else if (apiType === 'naistera') {
            for (const item of getNaisteraFallbackOptionList()) pushOpt(item);
        }

        // Include models already configured in sibling profiles pointing to the same provider & endpoint
        const allProfiles = Array.isArray(cfgBase.connectionProfiles) ? cfgBase.connectionProfiles : [];
        for (const p of allProfiles) {
            if (!p || typeof p !== 'object') continue;
            const pApi = String(p.apiType || '').toLowerCase().trim();
            const pEp = normalizeProviderEndpoint(pApi, String(p.endpoint || ''));
            if (pApi === apiType && pEp === String(imgCfg.endpoint || '')) {
                const pm = resolveBucketModel(p);
                if (pm) pushOpt(pm);
            }
        }

        // Harvest already populated options from SillyImages settings DOM if this is the active profile
        if (isActiveProfile && isRealBrowserRuntime()) {
            try {
                const domSel = document.querySelector(
                    apiType === 'naistera' ? '#iig_naistera_model' : (apiType === 'novelai' ? '#iig_novelai_model' : '#iig_model'),
                );
                if (domSel && domSel.tagName === 'SELECT') {
                    for (const opt of Array.from(domSel.options || [])) {
                        const val = String(opt.value || '').trim();
                        if (!val || val === '__custom__' || val.startsWith('--')) continue;
                        pushOpt({ id: val, label: String(opt.textContent || val).trim() || val });
                    }
                }
            } catch {}
        }

        return {
            supported: true,
            bucketKey: picked.key,
            profileId: imgCfg.profileId || '',
            profileName: imgCfg.profileName || 'Default',
            isActiveProfile,
            apiType,
            rawEndpoint: Boolean(imgCfg.rawEndpoint),
            currentModel,
            models: Array.from(seen.values()),
            hasCachedFetch: Array.isArray(cached) && cached.length > 0,
        };
    } catch {
        return empty;
    }
}

export function setSillyImagesProfileModel(newModelValue, sourcePref = 'auto', requestedProfileId = '') {
    const cleanModel = String(newModelValue || '').trim();
    if (!cleanModel) {
        return { ok: false, reason: 'Название модели не может быть пустым.' };
    }
    if (sourcePref === 'off' || isNativeStSdActive(sourcePref)) {
        return { ok: false, reason: 'Профиль SillyImages сейчас не активен.' };
    }
    const picked = pickEffectiveBucket(sourcePref);
    if (!picked?.cfg) {
        return { ok: false, reason: 'Настройки SillyImages не найдены.' };
    }

    const cfgBase = picked.cfg;
    const profiles = Array.isArray(cfgBase.connectionProfiles)
        ? cfgBase.connectionProfiles.filter((p) => p && typeof p === 'object' && p.id)
        : [];
    const explicitId = String(requestedProfileId || '').trim();
    const selectedProfile = explicitId ? (profiles.find((p) => p.id === explicitId) || null) : null;
    if (explicitId && !selectedProfile) {
        return { ok: false, reason: 'Выбранный профиль не найден в SillyImages.' };
    }
    const activeProfile = cfgBase.activeConnectionProfileId
        ? (profiles.find((p) => p.id === cfgBase.activeConnectionProfileId) || null)
        : null;
    const targetProfile = selectedProfile || (!explicitId ? activeProfile : null);
    const isActiveTarget = !explicitId
        || !targetProfile
        || Boolean(cfgBase.activeConnectionProfileId && targetProfile.id === cfgBase.activeConnectionProfileId);

    const effectiveApiType = String(
        (isActiveTarget ? (cfgBase.apiType || targetProfile?.apiType) : targetProfile?.apiType) || '',
    ).toLowerCase().trim();

    if (isActiveTarget && targetProfile) {
        copyDefinedConnectionFieldsToProfile(cfgBase, targetProfile);
    }
    if (targetProfile) {
        applyModelValueToSillyImagesObject(targetProfile, effectiveApiType, cleanModel);
    }
    if (isActiveTarget) {
        applyModelValueToSillyImagesObject(cfgBase, effectiveApiType, cleanModel);
        syncSillyImagesDomModelField(effectiveApiType, cleanModel);
    }

    const resolvedAfter = resolveIsolatedImageConfig(cfgBase, explicitId);
    const cacheKey = buildProfileModelsCacheKey(picked.key, resolvedAfter);
    const prevCached = fetchedProfileModelsCache.get(cacheKey) || [];
    if (!prevCached.some((m) => m.id === cleanModel)) {
        fetchedProfileModelsCache.set(cacheKey, [{ id: cleanModel, label: cleanModel }, ...prevCached]);
    }

    const ctx = getTavernContext();
    if (typeof ctx?.saveSettingsDebounced === 'function') {
        ctx.saveSettingsDebounced();
    }

    return {
        ok: true,
        model: cleanModel,
        apiType: effectiveApiType,
        profileId: targetProfile?.id || '',
        profileName: targetProfile?.name || 'Default',
        isActiveTarget,
    };
}

async function fetchModelsFallbackHttp(runtimeSettings) {
    const apiType = String(runtimeSettings?.apiType || '').toLowerCase().trim();
    const apiKey = String(runtimeSettings?.apiKey || '').trim();
    const rawEp = normalizeProviderEndpoint(apiType, String(runtimeSettings?.endpoint || ''));

    if (apiType === 'novelai') {
        return getNovelAiStandardOptionList();
    }
    if (apiType === 'naistera') {
        const base = rawEp || 'https://naistera.org';
        const headers = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
        const r = await fetch(`${base.replace(/\/+$/, '')}/api/models`, { method: 'GET', headers });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const data = await r.json();
        const arr = Array.isArray(data) ? data : (Array.isArray(data?.models) ? data.models : (Array.isArray(data?.data) ? data.data : []));
        return arr.map(normalizeModelOptionEntry).filter(Boolean);
    }
    if (apiType === 'openrouter') {
        const base = (rawEp || 'https://openrouter.ai/api/v1').replace(/\/+$/, '');
        const headers = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
        const r = await fetch(`${base}/models`, { method: 'GET', headers });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const data = await r.json();
        const arr = Array.isArray(data?.data) ? data.data : [];
        const imgFiltered = arr.filter((m) => {
            const outMod = m?.architecture?.output_modalities;
            if (Array.isArray(outMod) && outMod.includes('image')) return true;
            const idLow = String(m?.id || '').toLowerCase();
            return FALLBACK_IMAGE_MODEL_KEYWORDS.some((kw) => idLow.includes(kw));
        });
        return (imgFiltered.length > 0 ? imgFiltered : arr).map((m) => ({ id: String(m.id), label: String(m.id) }));
    }
    if (apiType === 'gemini' || apiType === 'google') {
        if (!apiKey) throw new Error('API-ключ не задан в профиле.');
        const base = (rawEp || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
        try {
            const r = await fetch(`${base}/v1beta/models?key=${encodeURIComponent(apiKey)}`, { method: 'GET' });
            if (r.ok) {
                const data = await r.json();
                const arr = Array.isArray(data?.models) ? data.models : [];
                const ids = arr
                    .map((m) => String(m?.name || m?.id || '').replace(/^models\//i, '').trim())
                    .filter((id) => id && FALLBACK_IMAGE_MODEL_KEYWORDS.some((kw) => id.toLowerCase().includes(kw)));
                if (ids.length > 0) return ids.map((id) => ({ id, label: id }));
            }
        } catch {}
    }

    const ep = (rawEp || (apiType === 'electronhub' ? 'https://api.electronhub.ai' : 'https://api.openai.com')).replace(/\/+$/, '');
    if (!apiKey && apiType !== 'pollinations') {
        throw new Error('В выбранном профиле не заполнен API-ключ.');
    }
    const url = /\/v1$/i.test(ep) ? `${ep}/models` : `${ep}/v1/models`;
    const r = await fetch(url, {
        method: 'GET',
        headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = await r.json();
    const arr = Array.isArray(data?.data) ? data.data : (Array.isArray(data?.models) ? data.models : []);
    const allIds = arr.map((m) => String(typeof m === 'string' ? m : (m?.id || m?.name || '')).trim()).filter(Boolean);
    const matched = allIds.filter((id) => {
        const low = id.toLowerCase();
        return FALLBACK_IMAGE_MODEL_KEYWORDS.some((kw) => low.includes(kw));
    });
    const finalIds = matched.length > 0 ? matched : allIds.slice(0, 120);
    return finalIds.map((id) => ({ id, label: id }));
}

export async function fetchImageModelsForProfile(sourcePref = 'auto', requestedProfileId = '') {
    if (sourcePref === 'off' || isNativeStSdActive(sourcePref)) {
        return { ok: false, reason: 'Профиль SillyImages сейчас не выбран.', models: [] };
    }
    const picked = pickEffectiveBucket(sourcePref);
    if (!picked?.cfg) {
        return { ok: false, reason: 'Настройки SillyImages не найдены.', models: [] };
    }
    const cfgBase = picked.cfg;
    const imgCfg = resolveIsolatedImageConfig(cfgBase, requestedProfileId);
    const apiType = String(imgCfg.apiType || '').toLowerCase().trim();

    if (imgCfg.rawEndpoint) {
        const snap = getAvailableModelsForImageProfile(sourcePref, requestedProfileId);
        return {
            ok: false,
            rawEndpoint: true,
            reason: 'В профиле включён прямой URL (Raw Endpoint) — введите ID модели кнопкой-карандашом.',
            models: snap.models,
        };
    }

    if (apiType === 'novelai') {
        const list = getNovelAiStandardOptionList();
        fetchedProfileModelsCache.set(buildProfileModelsCacheKey(picked.key, imgCfg), list);
        const snap = getAvailableModelsForImageProfile(sourcePref, requestedProfileId);
        return { ok: true, count: list.length, models: snap.models };
    }

    const runtimeSettings = buildSillyImagesRuntimeSettings(imgCfg);
    const bridge = await ensureLiveSillyImagesBridge();
    let fetchedRaw = null;

    if (bridge) {
        const byApiProvider = typeof bridge.getProviderById === 'function'
            ? bridge.getProviderById(runtimeSettings.apiType)
            : null;
        const resolvedProvider = typeof bridge.resolveActiveProvider === 'function'
            ? bridge.resolveActiveProvider(runtimeSettings)
            : null;
        const candidates = [byApiProvider, resolvedProvider].filter((p, idx, arr) => p && typeof p.fetchModels === 'function' && arr.indexOf(p) === idx);

        for (const prov of candidates) {
            try {
                if (prov.fetchModels.length >= 1) {
                    fetchedRaw = await prov.fetchModels(runtimeSettings);
                } else {
                    const savedKeys = ['apiType', 'endpoint', 'rawEndpoint', 'apiKey', 'model', 'naisteraModel', 'novelaiModel'];
                    const backup = {};
                    for (const k of savedKeys) backup[k] = cfgBase[k];
                    try {
                        for (const k of savedKeys) cfgBase[k] = runtimeSettings[k];
                        fetchedRaw = await prov.fetchModels();
                    } finally {
                        for (const k of savedKeys) cfgBase[k] = backup[k];
                    }
                }
                if (Array.isArray(fetchedRaw) && fetchedRaw.length > 0) break;
            } catch {
                // Fall back to next candidate or direct endpoint query
            }
        }
    }

    if (!Array.isArray(fetchedRaw) || fetchedRaw.length === 0) {
        fetchedRaw = await fetchModelsFallbackHttp(runtimeSettings);
    }

    const normalized = [];
    const seen = new Set();
    for (const item of (Array.isArray(fetchedRaw) ? fetchedRaw : [])) {
        const norm = normalizeModelOptionEntry(item);
        if (norm && !seen.has(norm.id)) {
            seen.add(norm.id);
            normalized.push(norm);
        }
    }

    const cacheKey = buildProfileModelsCacheKey(picked.key, imgCfg);
    fetchedProfileModelsCache.set(cacheKey, normalized);
    const snap = getAvailableModelsForImageProfile(sourcePref, requestedProfileId);
    return {
        ok: true,
        count: normalized.length,
        models: snap.models,
        currentModel: snap.currentModel,
    };
}

