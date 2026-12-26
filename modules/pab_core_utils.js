// Pocket Artbook v1.5.0-beta — Clean Core Tavern Context, Aspect Ratios, Diagnostics & Network Utilities
// Strict rules: zero emojis in code, zero unrelated card-builder bloat.

export function setTestTavernContext(mockCtx = null) {
    globalThis.__paInjectedTestContext = mockCtx || null;
}

export function getTavernContext() {
    if (globalThis.__paInjectedTestContext) return globalThis.__paInjectedTestContext;
    return globalThis.window?.SillyTavern?.getContext?.() || null;
}

export function getTavernHeaders({ omitContentType = false } = {}) {
    const ctx = getTavernContext();
    if (typeof ctx?.getRequestHeaders === 'function') {
        return ctx.getRequestHeaders({ omitContentType });
    }
    return omitContentType ? {} : { 'Content-Type': 'application/json' };
}

export const CONCEPT_ALL_ASPECT_OPTIONS = Object.freeze([
    { id: '1:1', label: '1:1 (Квадрат)', labelEn: '1:1 (Square)' },
    { id: '2:3', label: '2:3 (Портрет)', labelEn: '2:3 (Portrait)' },
    { id: '3:2', label: '3:2 (Альбом)', labelEn: '3:2 (Landscape)' },
    { id: '3:4', label: '3:4 (Портрет)', labelEn: '3:4 (Portrait)' },
    { id: '4:3', label: '4:3 (Альбом)', labelEn: '4:3 (Landscape)' },
    { id: '4:5', label: '4:5 (Портрет)', labelEn: '4:5 (Portrait)' },
    { id: '5:4', label: '5:4 (Альбом)', labelEn: '5:4 (Landscape)' },
    { id: '9:16', label: '9:16 (Вертикальный)', labelEn: '9:16 (Vertical)' },
    { id: '16:9', label: '16:9 (Широкий)', labelEn: '16:9 (Wide)' },
    { id: '21:9', label: '21:9 (Ультраширокий)', labelEn: '21:9 (Ultrawide)' },
]);

export const EXTENDED_PROVIDER_ASPECT_OPTIONS = Object.freeze([
    ...CONCEPT_ALL_ASPECT_OPTIONS,
    { id: '2:1', label: '2:1 (Широкая панорама)', labelEn: '2:1 (Wide Panorama)' },
    { id: '1:2', label: '1:2 (Высокая лента)', labelEn: '1:2 (Tall Vertical)' },
    { id: '19.5:9', label: '19.5:9 (Экран смартфона, альбом)', labelEn: '19.5:9 (Mobile Wide)' },
    { id: '9:19.5', label: '9:19.5 (Экран смартфона, портрет)', labelEn: '9:19.5 (Mobile Portrait)' },
    { id: '20:9', label: '20:9 (Киноэкран, альбом)', labelEn: '20:9 (Cinema Wide)' },
    { id: '9:20', label: '9:20 (Киноэкран, портрет)', labelEn: '9:20 (Cinema Portrait)' },
    { id: '4:1', label: '4:1 (Ультра-баннер)', labelEn: '4:1 (Ultra Banner)' },
    { id: '1:4', label: '1:4 (Вертикальный свиток)', labelEn: '1:4 (Vertical Scroll)' },
    { id: '8:1', label: '8:1 (Панорамная полоса)', labelEn: '8:1 (Panoramic Strip)' },
    { id: '1:8', label: '1:8 (Высокая полоса)', labelEn: '1:8 (Tall Strip)' },
]);

const STUDIO_ASPECT_DESCRIPTIONS = Object.freeze({
    '1:1': { ru: '1:1 — Квадрат', en: '1:1 — Square' },
    '2:3': { ru: '2:3 — Высокий портрет', en: '2:3 — Tall Portrait' },
    '3:2': { ru: '3:2 — Альбомный кадр', en: '3:2 — Landscape Frame' },
    '3:4': { ru: '3:4 — Классический портрет', en: '3:4 — Classic Portrait' },
    '4:3': { ru: '4:3 — Классический альбом', en: '4:3 — Classic Landscape' },
    '4:5': { ru: '4:5 — Компактный портрет', en: '4:5 — Compact Portrait' },
    '5:4': { ru: '5:4 — Компактный альбом', en: '5:4 — Compact Landscape' },
    '9:16': { ru: '9:16 — Вертикальный постер', en: '9:16 — Vertical Poster' },
    '16:9': { ru: '16:9 — Широкий кадр', en: '16:9 — Widescreen' },
    '21:9': { ru: '21:9 — Ультраширокий кино-кадр', en: '21:9 — Ultrawide Cinema' },
    '2:1': { ru: '2:1 — Широкая панорама', en: '2:1 — Wide Panorama' },
    '1:2': { ru: '1:2 — Высокая лента', en: '1:2 — Tall Vertical Strip' },
    '19.5:9': { ru: '19.5:9 — Широкий мобильный экран', en: '19.5:9 — Mobile Widescreen' },
    '9:19.5': { ru: '9:19.5 — Экран смартфона', en: '9:19.5 — Full Mobile Portrait' },
    '20:9': { ru: '20:9 — Широкий киноэкран', en: '20:9 — Cinema Widescreen' },
    '9:20': { ru: '9:20 — Узкий вертикальный постер', en: '9:20 — Narrow Vertical Poster' },
    '4:1': { ru: '4:1 — Горизонтальный баннер', en: '4:1 — Horizontal Banner' },
    '1:4': { ru: '1:4 — Вертикальный свиток', en: '1:4 — Vertical Scroll' },
    '8:1': { ru: '8:1 — Узкая панорамная полоса', en: '8:1 — Panoramic Strip' },
    '1:8': { ru: '1:8 — Узкая вертикальная полоса', en: '1:8 — Narrow Vertical Strip' },
});

export function buildAspectOptionList(ids = [], sizeMap = null) {
    const idSet = new Set(ids);
    return EXTENDED_PROVIDER_ASPECT_OPTIONS
        .filter((o) => idSet.has(o.id))
        .map((o) => {
            const desc = STUDIO_ASPECT_DESCRIPTIONS[o.id];
            const sz = sizeMap && sizeMap[o.id] ? ` · ${sizeMap[o.id]}` : '';
            return {
                ...o,
                studioLabelRu: `${desc ? desc.ru : o.label}${sz}`,
                studioLabelEn: `${desc ? desc.en : o.labelEn}${sz}`,
            };
        });
}

export function getTargetCanvasDimensions(aspectRatio = '1:1') {
    if (aspectRatio === '2:3') return { width: 1024, height: 1536 };
    if (aspectRatio === '3:4') return { width: 1152, height: 1536 };
    if (aspectRatio === '4:5') return { width: 1152, height: 1440 };
    if (aspectRatio === '3:2') return { width: 1536, height: 1024 };
    if (aspectRatio === '4:3') return { width: 1536, height: 1152 };
    if (aspectRatio === '5:4') return { width: 1440, height: 1152 };
    if (aspectRatio === '16:9') return { width: 1536, height: 864 };
    if (aspectRatio === '9:16') return { width: 864, height: 1536 };
    if (aspectRatio === '21:9') return { width: 1792, height: 768 };
    if (aspectRatio === '2:1') return { width: 1536, height: 768 };
    if (aspectRatio === '1:2') return { width: 768, height: 1536 };
    if (aspectRatio === '19.5:9' || aspectRatio === '20:9') return { width: 1600, height: 720 };
    if (aspectRatio === '9:19.5' || aspectRatio === '9:20') return { width: 720, height: 1600 };
    if (aspectRatio === '4:1') return { width: 1792, height: 448 };
    if (aspectRatio === '1:4') return { width: 448, height: 1792 };
    if (aspectRatio === '8:1') return { width: 1792, height: 224 };
    if (aspectRatio === '1:8') return { width: 224, height: 1792 };
    return { width: 1024, height: 1024 };
}

export function parseAspectRatioNumber(aspectRatio = '1:1') {
    const m = String(aspectRatio || '').trim().match(/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/);
    if (m) {
        const a = Number(m[1]);
        const b = Number(m[2]);
        if (a > 0 && b > 0) return a / b;
    }
    return null;
}

export function isWideCardAspect(aspectRatio = '') {
    const n = parseAspectRatioNumber(aspectRatio);
    return n !== null && n > 1.15;
}

const EXTREME_RIBBON_ASPECT_IDS = new Set(['1:4', '4:1', '1:8', '8:1']);

export function getRandomAspectPoolForSupported(supportedIds = []) {
    const rawList = Array.isArray(supportedIds)
        ? supportedIds.map((x) => String(x || '').trim()).filter(Boolean)
        : [];
    if (rawList.length === 0) return ['1:1', '2:3', '3:2'];
    const filtered = rawList.filter((id) => !EXTREME_RIBBON_ASPECT_IDS.has(id));
    return filtered.length > 0 ? filtered : rawList;
}

export function rollRandomSupportedAspectRatio(supportedIds = [], rng = Math.random) {
    const pool = getRandomAspectPoolForSupported(supportedIds);
    const fn = typeof rng === 'function' ? rng : Math.random;
    const idx = Math.max(0, Math.min(pool.length - 1, Math.floor(fn() * pool.length)));
    return pool[idx] || '1:1';
}

export function resolveEffectiveGenerationAspect(rawAspect = 'native', supportedIds = [], rng = Math.random) {
    const clean = String(rawAspect || '').trim();
    if (clean === 'random') {
        return rollRandomSupportedAspectRatio(supportedIds, rng);
    }
    return coerceAspectToSupported(clean, supportedIds);
}

export function coerceAspectToSupported(rawAspect = 'native', supportedIds = []) {
    const clean = String(rawAspect || '').trim();
    if (!clean || clean === 'native' || clean === 'sillyimages_default' || clean === 'auto' || clean === 'random') {
        return clean || 'native';
    }
    if (!Array.isArray(supportedIds) || supportedIds.length === 0 || supportedIds.includes(clean)) {
        return clean;
    }
    const num = parseAspectRatioNumber(clean);
    if (num !== null && num < 0.96) {
        for (const p of ['2:3', '3:4', '9:16', '4:5', '1:2', '9:19.5', '9:20']) {
            if (supportedIds.includes(p)) return p;
        }
    } else if (num !== null && num > 1.04) {
        for (const l of ['3:2', '16:9', '4:3', '5:4', '21:9', '2:1']) {
            if (supportedIds.includes(l)) return l;
        }
    } else if (supportedIds.includes('1:1')) {
        return '1:1';
    }
    return 'native';
}

export function sanitizeAspectForProvider(rawAspect = 'native', apiType = '') {
    const clean = String(rawAspect || '').trim();
    if (!clean || clean === 'native' || clean === 'sillyimages_default' || clean === 'auto') {
        return 'native';
    }
    const allowedAll = new Set(EXTENDED_PROVIDER_ASPECT_OPTIONS.map((o) => o.id));
    if (!allowedAll.has(clean)) return 'native';

    const pLow = String(apiType || '').toLowerCase();
    if (pLow === 'novelai' || pLow === 'naistera') {
        if (clean === '3:4' || clean === '4:5' || clean === '1:2' || clean === '9:19.5' || clean === '9:20' || clean === '1:4' || clean === '1:8') return '2:3';
        if (clean === '4:3' || clean === '5:4' || clean === '2:1') return '3:2';
        if (clean === '21:9' || clean === '19.5:9' || clean === '20:9' || clean === '4:1' || clean === '8:1') return '16:9';
    }
    if (pLow === 'xai') {
        if (clean === '4:5') return '3:4';
        if (clean === '5:4') return '4:3';
        if (clean === '21:9') return '20:9';
        if (clean === '4:1' || clean === '8:1') return '2:1';
        if (clean === '1:4' || clean === '1:8') return '1:2';
    }
    return clean;
}

export const DEFAULT_IMAGE_REQUEST_TIMEOUT_MS = 480_000;
export const DEFAULT_BODY_IDLE_TIMEOUT_MS = 75_000;
export const MAX_IMAGE_DOWNLOAD_BYTES = 60 * 1024 * 1024;

export const lastRequestDiagnostics = {
    art: null,
    llm: null,
};

export function sanitizeUrlForLog(rawUrl = '') {
    return String(rawUrl || '').replace(/([?&](?:key|api_key|apikey|token)=)[^&#]+/gi, '$1***[HIDDEN]***');
}

function sanitizeHeadersForLog(headers = {}) {
    if (!headers || typeof headers !== 'object') return {};
    const out = {};
    for (const [k, v] of Object.entries(headers)) {
        if (/authorization|api[-_]?key|token|secret|cookie/i.test(k)) {
            out[k] = '*** [СКРЫТО ДЛЯ БЕЗОПАСНОСТИ] ***';
        } else {
            out[k] = String(v ?? '');
        }
    }
    return out;
}

function scrubInlineImagesFromParsedJson(root) {
    if (!root || typeof root !== 'object') return root;
    const BINARY_KEYS = new Set(['b64_json', 'data', 'image', 'bytesBase64Encoded']);
    const cloneRoot = Array.isArray(root) ? [...root] : { ...root };
    const stack = [cloneRoot];

    while (stack.length > 0) {
        const cur = stack.pop();
        if (Array.isArray(cur)) {
            for (let i = 0; i < cur.length; i++) {
                const val = cur[i];
                if (typeof val === 'string') {
                    if (val.length > 140 && val.startsWith('data:image/') && val.includes(';base64,')) {
                        cur[i] = `[DATA_URL_IMAGE · ~${Math.round((val.length * 0.75) / 1024)} KB]`;
                    }
                } else if (val && typeof val === 'object') {
                    const next = Array.isArray(val) ? [...val] : { ...val };
                    cur[i] = next;
                    stack.push(next);
                }
            }
        } else {
            for (const key of Object.keys(cur)) {
                const val = cur[key];
                if (typeof val === 'string') {
                    if (val.length > 140 && val.startsWith('data:image/') && val.includes(';base64,')) {
                        cur[key] = `[DATA_URL_IMAGE · ~${Math.round((val.length * 0.75) / 1024)} KB]`;
                    } else if (BINARY_KEYS.has(key) && val.length >= 200 && !val.includes(' ')) {
                        cur[key] = `[BASE64_IMAGE_PAYLOAD · ~${Math.round((val.length * 0.75) / 1024)} KB]`;
                    }
                } else if (val && typeof val === 'object') {
                    const next = Array.isArray(val) ? [...val] : { ...val };
                    cur[key] = next;
                    stack.push(next);
                }
            }
        }
    }
    return cloneRoot;
}

function scrubPlainStringDataUrlsLinear(inputStr, maxLen = 14000) {
    const marker = 'data:image/';
    let pos = 0;
    let out = '';
    while (pos < inputStr.length && out.length <= maxLen + 2048) {
        const idx = inputStr.indexOf(marker, pos);
        if (idx === -1) {
            const rem = maxLen + 2048 - out.length;
            out += inputStr.slice(pos, pos + Math.max(0, rem));
            if (pos + Math.max(0, rem) < inputStr.length) {
                return `${out.slice(0, maxLen)}\n… [обрезано ${inputStr.length - maxLen} симв.]`;
            }
            pos = inputStr.length;
            break;
        }
        out += inputStr.slice(pos, idx);
        const semiIdx = inputStr.indexOf(';base64,', idx);
        if (semiIdx !== -1 && semiIdx - idx < 64) {
            let end = semiIdx + 8;
            while (end < inputStr.length) {
                const c = inputStr.charCodeAt(end);
                const isB64 = (c >= 65 && c <= 90)
                    || (c >= 97 && c <= 122)
                    || (c >= 48 && c <= 57)
                    || c === 43 || c === 47 || c === 61
                    || c === 10 || c === 13;
                if (!isB64) break;
                end++;
            }
            const b64Len = end - (semiIdx + 8);
            if (b64Len >= 120) {
                out += `[DATA_URL_IMAGE · ~${Math.round((b64Len * 0.75) / 1024)} KB]`;
                pos = end;
                continue;
            }
        }
        out += marker;
        pos = idx + marker.length;
    }
    return out.length > maxLen ? `${out.slice(0, maxLen)}\n… [обрезано ${out.length - maxLen} симв.]` : out;
}

export function sanitizePayloadStringForLog(rawStr = '', maxLen = 14000) {
    if (!rawStr) return '';
    if (typeof FormData !== 'undefined' && rawStr instanceof FormData) {
        const parts = [];
        try {
            for (const [k, v] of rawStr.entries()) {
                if (typeof v === 'string') {
                    parts.push(`${k}: ${v.length > 500 ? v.slice(0, 500) + '…' : v}`);
                } else {
                    parts.push(`${k}: [File/Blob ${v?.type || ''} · ${Math.round((v?.size || 0) / 1024)} KB]`);
                }
            }
        } catch {}
        return `[FormData]\n${parts.join('\n')}`;
    }

    if (typeof rawStr === 'object') {
        try {
            const safeObj = scrubInlineImagesFromParsedJson(rawStr);
            const str = JSON.stringify(safeObj, null, 2);
            return str.length > maxLen ? `${str.slice(0, maxLen)}\n… [обрезано ${str.length - maxLen} симв.]` : str;
        } catch {}
    }

    const str = String(rawStr);
    const firstCh = str.trimStart()[0];
    if (firstCh === '{' || firstCh === '[') {
        try {
            const parsed = JSON.parse(str);
            const safeObj = scrubInlineImagesFromParsedJson(parsed);
            const pretty = JSON.stringify(safeObj, null, 2);
            return pretty.length > maxLen ? `${pretty.slice(0, maxLen)}\n… [обрезано ${pretty.length - maxLen} симв.]` : pretty;
        } catch {}
    }

    return scrubPlainStringDataUrlsLinear(str, maxLen);
}

export async function fetchWithTimeout(url, init = {}, timeoutMs = DEFAULT_IMAGE_REQUEST_TIMEOUT_MS, externalSignal = null, streamOptions = null) {
    const cleanUrl = sanitizeUrlForLog(url);
    const isLocalAssetFetch = cleanUrl.startsWith('/') || /^blob:|^data:/i.test(cleanUrl);
    const isInternalCheck = isLocalAssetFetch || /\/user\/subscription$/i.test(cleanUrl);
    const startedAt = Date.now();
    const prevArtCtx = lastRequestDiagnostics.art?.artContext || null;
    const onBodyProgress = typeof streamOptions?.onBodyProgress === 'function' ? streamOptions.onBodyProgress : null;
    const rawIdleMs = Number(streamOptions?.bodyIdleTimeoutMs);
    const effectiveIdleTimeout = Number.isFinite(rawIdleMs) && rawIdleMs > 0
        ? Math.max(250, rawIdleMs)
        : DEFAULT_BODY_IDLE_TIMEOUT_MS;
    const diagEntry = !isInternalCheck ? {
        kind: 'art',
        startedAt,
        finishedAt: 0,
        status: 'В процессе (ожидание заголовков HTTP)...',
        ok: null,
        httpStatus: 0,
        method: String(init?.method || 'GET').toUpperCase(),
        url: cleanUrl,
        headers: sanitizeHeadersForLog(init?.headers || {}),
        requestBody: sanitizePayloadStringForLog(init?.body || ''),
        responsePreview: 'Ждем ответ сервера...',
        artContext: prevArtCtx,
    } : null;

    if (diagEntry) {
        lastRequestDiagnostics.art = diagEntry;
    }

    if (externalSignal?.aborted) {
        if (diagEntry) {
            diagEntry.status = 'Отменено пользователем';
            diagEntry.ok = false;
            diagEntry.finishedAt = Date.now();
        }
        const err = new Error('Запрос отменен пользователем.');
        err.code = 'ABORTED';
        throw err;
    }

    const ctl = new AbortController();
    let timedOut = false;

    const onExternalAbort = () => ctl.abort();
    if (externalSignal) {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const effectiveTimeout = Math.max(250, Number(timeoutMs) || DEFAULT_IMAGE_REQUEST_TIMEOUT_MS);
    const deadlineMs = startedAt + effectiveTimeout;
    const headerTimer = setTimeout(() => {
        timedOut = true;
        ctl.abort();
    }, effectiveTimeout);

    const cleanupAbortHook = () => {
        if (externalSignal) {
            externalSignal.removeEventListener('abort', onExternalAbort);
        }
    };

    const readStreamBytesWithIdleWatch = async (resp, onBytesProgress, onIdleTrigger) => {
        if (!resp?.body || typeof resp.body.getReader !== 'function') {
            return null;
        }
        const totalBytes = Math.max(0, Number(resp.headers?.get?.('content-length') || 0));
        const reader = resp.body.getReader();
        const chunks = [];
        let loadedBytes = 0;
        let meaningfulBytes = 0;
        let idleTimer = null;

        const armIdleTimer = () => {
            if (idleTimer) clearTimeout(idleTimer);
            const remTotal = Math.max(250, deadlineMs - Date.now());
            const waitMs = Math.min(effectiveIdleTimeout, remTotal);
            idleTimer = setTimeout(() => {
                onIdleTrigger(meaningfulBytes, loadedBytes);
            }, waitMs);
        };

        const countNonWhitespaceBytes = (u8) => {
            let count = 0;
            for (let i = 0; i < u8.length; i++) {
                const b = u8[i];
                if (b !== 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d && b !== 0x00) {
                    count++;
                }
            }
            return count;
        };

        let lastUiEmitAt = 0;
        if (onBytesProgress) {
            try { onBytesProgress({ loadedBytes: 0, meaningfulBytes: 0, totalBytes, done: false }); } catch {}
        }
        armIdleTimer();

        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                if (value && value.byteLength > 0) {
                    const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
                    chunks.push(chunk);
                    loadedBytes += chunk.byteLength;
                    if (loadedBytes > MAX_IMAGE_DOWNLOAD_BYTES) {
                        throw new Error('Размер потока ответа превышает допустимый лимит (60 МБ).');
                    }
                    const realDelta = countNonWhitespaceBytes(chunk);
                    if (realDelta > 0) {
                        meaningfulBytes += realDelta;
                        armIdleTimer();
                    }
                    const now = Date.now();
                    if (now - lastUiEmitAt >= 120) {
                        lastUiEmitAt = now;
                        if (diagEntry && diagEntry.ok !== false) {
                            const kb = Math.floor(loadedBytes / 1024);
                            diagEntry.status = `HTTP ${diagEntry.httpStatus} · скачано ${kb} КБ...`;
                        }
                        if (onBytesProgress) {
                            try { onBytesProgress({ loadedBytes, meaningfulBytes, totalBytes, done: false }); } catch {}
                        }
                    }
                }
            }
        } finally {
            if (idleTimer) clearTimeout(idleTimer);
            try { reader.releaseLock(); } catch {}
        }

        if (onBytesProgress) {
            try { onBytesProgress({ loadedBytes, meaningfulBytes, totalBytes, done: true }); } catch {}
        }

        const merged = new Uint8Array(loadedBytes);
        let offset = 0;
        for (const c of chunks) {
            merged.set(c, offset);
            offset += c.byteLength;
        }
        return merged;
    };

    const wrapBodyPromiseWithRemainingTimeout = (resp, fallbackReadFn, modeLabel = 'body') => {
        const remMs = Math.max(250, deadlineMs - Date.now());
        let bodyTimedOut = false;
        let idleStalled = false;
        let stalledKb = 0;
        const bodyTimer = setTimeout(() => {
            bodyTimedOut = true;
            timedOut = true;
            ctl.abort();
        }, remMs);

        if (diagEntry && diagEntry.ok !== false) {
            diagEntry.status = `HTTP ${diagEntry.httpStatus} получен · скачивание потока (${modeLabel})...`;
        }

        const buildBodyTimeoutMessage = () => {
            if (idleStalled) {
                const idleSec = Math.max(1, Math.round(effectiveIdleTimeout / 1000));
                return `Поток кадра замер на ${idleSec} сек (получено ${stalledKb} КБ данных) — прокси держит соединение открытым без передачи изображения.`;
            }
            return `Превышено время ожидания потока ответа (${Math.round(effectiveTimeout / 1000)} сек) — прокси прислал HTTP ${diagEntry?.httpStatus || 200}, но завис при передаче тела кадра.`;
        };

        const executeBodyRead = async () => {
            const bytes = await readStreamBytesWithIdleWatch(
                resp,
                onBodyProgress,
                (_realBytes, rawBytes) => {
                    idleStalled = true;
                    stalledKb = Math.floor((Number(rawBytes) || 0) / 1024);
                    ctl.abort();
                },
            );
            if (!bytes) {
                return await fallbackReadFn();
            }
            if (modeLabel === 'arrayBuffer') {
                return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
            }
            const text = new TextDecoder('utf-8').decode(bytes);
            if (modeLabel === 'text') return text;
            try {
                return JSON.parse(text);
            } catch (parseErr) {
                if (!text.trim()) {
                    throw new Error('Сервер вернул пустое тело ответа (0 байт) вместо JSON изображения.');
                }
                const preview = text.trim().slice(0, 140);
                throw new Error(`Некорректный JSON в потоке кадра (${Math.floor(bytes.byteLength / 1024)} КБ)${preview ? `: ${preview}` : ` (${parseErr?.message || 'parse error'})`}`);
            }
        };

        return new Promise((resolve, reject) => {
            const onTimeoutOrAbort = () => {
                clearTimeout(bodyTimer);
                cleanupAbortHook();
                if (idleStalled || bodyTimedOut || timedOut) {
                    const msg = buildBodyTimeoutMessage();
                    if (diagEntry) {
                        diagEntry.status = idleStalled
                            ? `Обрыв мертвого потока (${stalledKb} КБ)`
                            : `Таймаут потока (${Math.round(effectiveTimeout / 1000)}с)`;
                        diagEntry.ok = false;
                        diagEntry.finishedAt = Date.now();
                        diagEntry.responsePreview = msg;
                    }
                    const te = new Error(msg);
                    te.code = idleStalled ? 'STREAM_STALLED' : 'TIMEOUT';
                    reject(te);
                    return;
                }
                if (externalSignal?.aborted) {
                    if (diagEntry) {
                        diagEntry.status = 'Остановлено пользователем';
                        diagEntry.ok = false;
                        diagEntry.finishedAt = Date.now();
                        }
                    const ae = new Error('Генерация остановлена пользователем.');
                    ae.code = 'ABORTED';
                    reject(ae);
                }
            };

            ctl.signal.addEventListener('abort', onTimeoutOrAbort, { once: true });
            Promise.resolve().then(executeBodyRead).then(
                (val) => {
                    clearTimeout(bodyTimer);
                    ctl.signal.removeEventListener('abort', onTimeoutOrAbort);
                    cleanupAbortHook();
                    if (diagEntry) {
                        diagEntry.finishedAt = Date.now();
                        diagEntry.status = diagEntry.httpStatus >= 200 && diagEntry.httpStatus < 300
                            ? `Успешно (HTTP ${diagEntry.httpStatus})`
                            : `Ошибка HTTP ${diagEntry.httpStatus}`;
                        if (modeLabel === 'arrayBuffer') {
                            diagEntry.responsePreview = `[Бинарный файл получен · ${Math.round((val?.byteLength || 0) / 1024)} KB]`;
                        } else {
                            diagEntry.responsePreview = sanitizePayloadStringForLog(val, 10000);
                        }
                    }
                    resolve(val);
                },
                (err) => {
                    clearTimeout(bodyTimer);
                    ctl.signal.removeEventListener('abort', onTimeoutOrAbort);
                    cleanupAbortHook();
                    if (idleStalled || bodyTimedOut || timedOut) {
                        const msg = buildBodyTimeoutMessage();
                        if (diagEntry) {
                            diagEntry.status = idleStalled
                                ? `Обрыв мертвого потока (${stalledKb} КБ)`
                                : `Таймаут потока (${Math.round(effectiveTimeout / 1000)}с)`;
                            diagEntry.ok = false;
                            diagEntry.finishedAt = Date.now();
                            diagEntry.responsePreview = msg;
                        }
                        const te = new Error(msg);
                        te.code = idleStalled ? 'STREAM_STALLED' : 'TIMEOUT';
                        reject(te);
                        return;
                    }
                    if (externalSignal?.aborted) {
                        if (diagEntry) {
                            diagEntry.status = 'Остановлено пользователем';
                            diagEntry.ok = false;
                            diagEntry.finishedAt = Date.now();
                        }
                        const ae = new Error('Генерация остановлена пользователем.');
                        ae.code = 'ABORTED';
                        reject(ae);
                        return;
                    }
                    if (diagEntry) {
                        diagEntry.status = 'Ошибка чтения тела ответа';
                        diagEntry.ok = false;
                        diagEntry.finishedAt = Date.now();
                        diagEntry.responsePreview = String(err?.message || err);
                    }
                    reject(err);
                },
            );
        });
    };

    try {
        const resp = await fetch(url, { ...init, signal: ctl.signal });
        clearTimeout(headerTimer);
        if (diagEntry) {
            diagEntry.httpStatus = resp.status;
            diagEntry.ok = resp.ok;
            diagEntry.status = resp.ok
                ? `HTTP ${resp.status} OK · ждем поток тела...`
                : `HTTP ${resp.status} (ошибка сервера)`;
        }
        return {
            ok: resp.ok,
            status: resp.status,
            statusText: resp.statusText,
            headers: resp.headers,
            url: resp.url,
            json: () => wrapBodyPromiseWithRemainingTimeout(resp, () => resp.json(), 'json'),
            text: () => wrapBodyPromiseWithRemainingTimeout(resp, () => resp.text(), 'text'),
            arrayBuffer: () => wrapBodyPromiseWithRemainingTimeout(resp, () => resp.arrayBuffer(), 'arrayBuffer'),
        };
    } catch (err) {
        clearTimeout(headerTimer);
        cleanupAbortHook();
        if (timedOut) {
            const msg = `Превышено время ожидания ответа от сервера изображений (${Math.round(effectiveTimeout / 1000)} сек).`;
            if (diagEntry) {
                diagEntry.status = `Таймаут (${Math.round(effectiveTimeout / 1000)}с)`;
                diagEntry.ok = false;
                diagEntry.finishedAt = Date.now();
                diagEntry.responsePreview = msg;
            }
            const te = new Error(msg);
            te.code = 'TIMEOUT';
            throw te;
        }
        if (externalSignal?.aborted) {
            if (diagEntry) {
                diagEntry.status = 'Генерация остановлена пользователем';
                diagEntry.ok = false;
                diagEntry.finishedAt = Date.now();
            }
            const ae = new Error('Генерация остановлена пользователем.');
            ae.code = 'ABORTED';
            throw ae;
        }
        if (diagEntry) {
            diagEntry.status = 'Сетевая ошибка';
            diagEntry.ok = false;
            diagEntry.finishedAt = Date.now();
            diagEntry.responsePreview = String(err?.message || err);
        }
        throw err;
    }
}

function detectImageMimeFromBytes(bytes, headerType = '') {
    const cleanHeader = String(headerType || '').split(';')[0].trim().toLowerCase();
    if (cleanHeader.startsWith('image/')) return cleanHeader;
    if (bytes.length >= 4) {
        if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
        if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
        if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return 'image/gif';
        if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) return 'image/webp';
    }
    return '';
}

export async function urlToDataUrl(url, signal = null, timeoutMs = DEFAULT_IMAGE_REQUEST_TIMEOUT_MS, streamOptions = null) {
    const res = await fetchWithTimeout(url, { cache: 'no-cache' }, timeoutMs, signal, streamOptions);
    if (!res.ok) {
        throw new Error(`Ошибка загрузки изображения (HTTP ${res.status}).`);
    }

    const contentLength = Number(res.headers?.get?.('content-length') || 0);
    if (contentLength > MAX_IMAGE_DOWNLOAD_BYTES) {
        throw new Error('Размер изображения превышает допустимый лимит (60 МБ).');
    }

    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength > MAX_IMAGE_DOWNLOAD_BYTES) {
        throw new Error('Размер полученного файла превышает допустимый лимит (60 МБ).');
    }
    if (buf.byteLength === 0) {
        throw new Error('Сервер вернул пустой файл вместо изображения.');
    }

    const mime = detectImageMimeFromBytes(buf, res.headers?.get?.('content-type') || '');
    if (!mime) {
        throw new Error('Сервер вернул ответ неверного типа (ожидалось изображение PNG/JPEG/WebP).');
    }

    let bin = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < buf.length; i += chunkSize) {
        bin += String.fromCharCode(...buf.subarray(i, i + chunkSize));
    }
    return `data:${mime};base64,${btoa(bin)}`;
}
