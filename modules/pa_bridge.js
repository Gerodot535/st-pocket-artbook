// Pocket Artbook v1.0.0-beta — Tavern Context, LLM Runner, Live SillyImages Bridge & Zero-Compression Storage
// Strict rules: zero emojis, zero compression of user artworks, clean separation of chat mes vs outgoing context.

import { combineContentAndSeparateStyle } from './pa_prompts.js?v=1.0.0-beta-mxti0mbb';

const CHAT_LEAK_CORE_RE = /\{\{\s*(?:description|charPrompt|char_prompt|personality|scenario|mesExamples|mesExamplesRaw|charDepthPrompt|depth_prompt|charJailbreak|char_version|persona|personaDescription|summary|authorsNote|char_GlobalNote|iig-book|iig_book|char_appearance|user_appearance|lastMessage|lastCharMessage|lastUserMessage|lastMessageId|group|charIfNotGroup|systemPrompt|jailbreak|example_dialogue|memories|notebook)\s*\}\}/gi;
const WORLD_INFO_MACRO_RE = /\{\{\s*(?:worldInfoBefore|worldInfoAfter|wiBefore|wiAfter|lorebook)\s*\}\}/gi;
const IDENTITY_MACRO_RE = /\{\{\s*(char|char_name|user|user_name)\s*\}\}/gi;
const HANGUL_FILLER_RE = /[\u3164\uFFA0]+/g;

let isInternalArtbookCall = false;

export const lastDiagnostics = {
    llm: null,
    art: null,
};

export function getTavernContext() {
    if (typeof globalThis !== 'undefined' && globalThis.SillyTavern && typeof globalThis.SillyTavern.getContext === 'function') {
        return globalThis.SillyTavern.getContext();
    }
    return null;
}

export function isInternalLlmRunning() {
    return isInternalArtbookCall;
}

export function cleanHangulAndHtml(rawText) {
    return String(rawText ?? '')
        .replace(HANGUL_FILLER_RE, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

export function getActiveSessionIdentity() {
    const ctx = getTavernContext();
    if (!ctx) {
        return {
            chatId: '',
            characterKey: '',
            characterName: 'Персонаж',
            userName: 'Игрок',
            charAvatarUrl: '',
            userAvatarUrl: '',
        };
    }
    const chId = ctx.characterId;
    const chObj = (chId !== undefined && chId !== null && Array.isArray(ctx.characters))
        ? ctx.characters[chId]
        : null;
    const characterName = String(chObj?.name || ctx.name2 || 'Персонаж').trim();
    const characterKey = String(chObj?.avatar || ctx.groupId || characterName || 'global').trim();
    const chatId = String(ctx.chatId || (typeof ctx.getCurrentChatId === 'function' ? ctx.getCurrentChatId() : '') || '').trim();
    const userName = String(ctx.name1 || 'Игрок').trim();

    let charAvatarUrl = '';
    if (chObj?.avatar) {
        charAvatarUrl = `/characters/${encodeURIComponent(chObj.avatar)}`;
    }
    let userAvatarUrl = '';
    const rawUserAv = String(ctx.userAvatar || globalThis.user_avatar || '').trim();
    if (rawUserAv) {
        userAvatarUrl = rawUserAv.startsWith('/') || rawUserAv.startsWith('http')
            ? rawUserAv
            : `/User Avatars/${encodeURIComponent(rawUserAv)}`;
    }

    return {
        chatId,
        characterKey,
        characterName,
        userName,
        charAvatarUrl,
        userAvatarUrl,
    };
}

export function collectSceneContext({
    targetMesId = null,
    messageWindow = 2,
    includeCharCard = true,
    includePersona = true,
    maxChars = 12000,
} = {}) {
    const ctx = getTavernContext();
    if (!ctx) return '';
    const chat = Array.isArray(ctx.chat) ? ctx.chat : [];
    const blocks = [];

    const chId = ctx.characterId;
    const chObj = (chId !== undefined && chId !== null && Array.isArray(ctx.characters))
        ? ctx.characters[chId]
        : null;

    const halfBudget = Math.floor(maxChars * 0.45);
    let metaUsed = 0;

    if (includeCharCard && chObj) {
        const desc = cleanHangulAndHtml(chObj.description || chObj?.data?.description || '');
        const scen = cleanHangulAndHtml(chObj.scenario || chObj?.data?.scenario || '');
        const cardPiece = [
            desc ? `[Character (${chObj.name || ctx.name2 || 'Character'})]:\n${desc}` : '',
            scen ? `[Scenario]:\n${scen}` : '',
        ].filter(Boolean).join('\n\n').slice(0, halfBudget);
        if (cardPiece) {
            blocks.push(cardPiece);
            metaUsed += cardPiece.length;
        }
    }

    if (includePersona) {
        const pDesc = cleanHangulAndHtml(
            ctx?.powerUserSettings?.persona_description
            || globalThis.power_user?.persona_description
            || '',
        ).slice(0, Math.max(900, halfBudget - metaUsed));
        if (pDesc) {
            blocks.push(`[Player Persona (${ctx.name1 || 'User'})]:\n${pDesc}`);
        }
    }

    if (chat.length > 0) {
        const endIdx = (targetMesId !== null && targetMesId !== undefined && Number.isInteger(Number(targetMesId)) && chat[Number(targetMesId)])
            ? Number(targetMesId)
            : chat.length - 1;
        const count = Math.max(1, Math.min(12, Number(messageWindow) || 2));
        const picked = [];
        for (let i = endIdx; i >= 0 && picked.length < count; i--) {
            const m = chat[i];
            if (!m || m.is_system) continue;
            const rawTxt = cleanHangulAndHtml(m.mes || '');
            if (!rawTxt) continue;
            const speaker = m.name || (m.is_user ? (ctx.name1 || 'User') : (ctx.name2 || 'Character'));
            const tag = i === endIdx ? `${speaker} (TARGET SCENE MESSAGE #${i})` : `${speaker} (#${i})`;
            picked.unshift(`${tag}:\n${rawTxt}`);
        }
        if (picked.length > 0) {
            const msgBudget = Math.max(2500, maxChars - blocks.join('\n\n').length);
            blocks.push(`[Scene Messages]:\n${picked.join('\n\n---\n\n').slice(-msgBudget)}`);
        }
    }

    return blocks.join('\n\n');
}

async function getActiveWorldInfoSlice(maxChars = 3600) {
    const ctx = getTavernContext();
    if (!ctx) return '';
    try {
        const wiNames = new Set();
        const ch = (ctx.characterId !== undefined && Array.isArray(ctx.characters)) ? ctx.characters[ctx.characterId] : null;
        const charBook = ch?.data?.extensions?.world || ch?.world;
        if (charBook) wiNames.add(String(charBook));
        const chatBook = ctx?.chatMetadata?.world_info;
        if (chatBook) wiNames.add(String(chatBook));
        const globalBooks = globalThis.selected_world_info;
        if (Array.isArray(globalBooks)) globalBooks.forEach((b) => b && wiNames.add(String(b)));

        if (wiNames.size === 0 || typeof ctx.loadWorldInfo !== 'function') return '';
        const chunks = [];
        let total = 0;
        for (const bookName of wiNames) {
            const data = await ctx.loadWorldInfo(bookName);
            const entries = data?.entries ? Object.values(data.entries) : [];
            for (const e of entries) {
                if (!e || e.disable) continue;
                const txt = cleanHangulAndHtml(e.content || '');
                if (!txt) continue;
                const line = `- ${e.comment || (Array.isArray(e.key) ? e.key.join(', ') : 'Entry')}: ${txt}`;
                if (total + line.length > maxChars) break;
                chunks.push(line);
                total += line.length;
            }
            if (total >= maxChars) break;
        }
        return chunks.join('\n');
    } catch {
        return '';
    }
}

function shieldIdentityMacros(str) {
    IDENTITY_MACRO_RE.lastIndex = 0;
    if (!IDENTITY_MACRO_RE.test(str)) return str;
    IDENTITY_MACRO_RE.lastIndex = 0;
    return str.replace(IDENTITY_MACRO_RE, (_, rawKey) => {
        const low = String(rawKey || '').toLowerCase();
        return low.startsWith('char') ? '{ {char} }' : '{ {user} }';
    });
}

export function scrubPresetBlock(rawBlockText, { stripWorldInfo = true } = {}) {
    const src = String(rawBlockText ?? '');
    if (!src) return '';

    CHAT_LEAK_CORE_RE.lastIndex = 0;
    const hasCoreLeak = CHAT_LEAK_CORE_RE.test(src);
    WORLD_INFO_MACRO_RE.lastIndex = 0;
    const hasWiLeak = stripWorldInfo && WORLD_INFO_MACRO_RE.test(src);
    IDENTITY_MACRO_RE.lastIndex = 0;
    const hasIdentity = IDENTITY_MACRO_RE.test(src);

    if (!hasCoreLeak && !hasWiLeak && !hasIdentity) return src;
    if (!hasCoreLeak && !hasWiLeak) return shieldIdentityMacros(src);

    let cleaned = src;
    if (hasCoreLeak) {
        CHAT_LEAK_CORE_RE.lastIndex = 0;
        cleaned = cleaned.replace(CHAT_LEAK_CORE_RE, '');
    }
    if (hasWiLeak) {
        WORLD_INFO_MACRO_RE.lastIndex = 0;
        cleaned = cleaned.replace(WORLD_INFO_MACRO_RE, '');
    }
    cleaned = cleaned.replace(/<([a-zA-Z0-9_:-]+)>\s*<\/\1>/g, '');
    cleaned = shieldIdentityMacros(cleaned);
    return cleaned.replace(/\n{3,}/g, '\n\n').trim();
}

export function buildPresetAlignedMessages(ctx, userTaskContent, systemPrompt = '', { stripWorldInfo = true, extraWorldInfoText = '' } = {}) {
    const oai = ctx?.chatCompletionSettings || {};
    const prompts = Array.isArray(oai.prompts) ? oai.prompts : [];
    const byId = new Map(prompts.map((p) => [p?.identifier, p]));
    const orderEntry = Array.isArray(oai.prompt_order)
        ? (oai.prompt_order.find((o) => o?.character_id === 100001)
            || oai.prompt_order.find((o) => o?.character_id === 100000)
            || oai.prompt_order[0])
        : null;
    const orderList = Array.isArray(orderEntry?.order) ? orderEntry.order.filter((x) => x?.enabled) : [];
    const chatIdx = orderList.findIndex((x) => x.identifier === 'chatHistory');
    const messages = [];

    const SKIP_SLOTS = new Set([
        'charDescription', 'charPersonality', 'scenario', 'personaDescription',
        'dialogueExamples', 'chatHistory', 'worldInfoBefore', 'worldInfoAfter',
    ]);

    const resolveBlock = (id, defaultRole = 'system') => {
        if (SKIP_SLOTS.has(id)) return null;
        const p = byId.get(id);
        if (!p || p.marker === true) return null;
        const raw = String(p.content ?? '');
        if (!raw) return null;
        const content = scrubPresetBlock(raw, { stripWorldInfo });
        if (!content) return null;
        return { role: p.role || defaultRole, content };
    };

    const preList = chatIdx >= 0 ? orderList.slice(0, chatIdx) : orderList;
    for (const item of preList) {
        const msg = resolveBlock(item.identifier, 'system');
        if (msg) messages.push(msg);
    }

    if (!stripWorldInfo && extraWorldInfoText) {
        messages.push({ role: 'system', content: `### Active World Info & Lorebooks\n${extraWorldInfoText}` });
    }
    if (String(systemPrompt || '').trim()) {
        messages.push({ role: 'system', content: String(systemPrompt).trim() });
    }
    messages.push({ role: 'user', content: String(userTaskContent || '').trim() });

    if (chatIdx >= 0) {
        const postList = orderList.slice(chatIdx + 1);
        for (const item of postList) {
            const msg = resolveBlock(item.identifier, 'system');
            if (msg) messages.push(msg);
        }
    }
    return messages;
}

function stripThinkBlocks(text) {
    return String(text ?? '')
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/<thinking>[\s\S]*?<\/thinking>/gi, '')
        .replace(/<SYSTEM_NOTE>[\s\S]*?<\/SYSTEM_NOTE>/gi, '')
        .trim();
}

function extractResponseText(ctx, data) {
    if (typeof data === 'string') return data;
    if (!data || typeof data !== 'object') return '';
    if (typeof ctx?.extractMessageFromData === 'function') {
        try {
            const ex = ctx.extractMessageFromData(data);
            if (typeof ex === 'string' && ex.trim()) return ex;
        } catch {}
    }
    const c0 = data?.choices?.[0];
    if (typeof c0?.message?.content === 'string') return c0.message.content;
    if (Array.isArray(c0?.message?.content)) {
        return c0.message.content.map((p) => p?.text || '').join('');
    }
    if (typeof c0?.text === 'string') return c0.text;
    const gPart = data?.candidates?.[0]?.content?.parts;
    if (Array.isArray(gPart)) {
        return gPart.filter((p) => !p?.thought).map((p) => p?.text || '').join('');
    }
    if (typeof data?.content === 'string') return data.content;
    if (typeof data?.response === 'string') return data.response;
    return '';
}

function sanitizeRawNewlinesInJsonStrings(str) {
    let out = '';
    let inStr = false;
    let esc = false;
    for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (inStr) {
            if (esc) {
                out += ch;
                esc = false;
            } else if (ch === '\\') {
                out += ch;
                esc = true;
            } else if (ch === '"') {
                out += ch;
                inStr = false;
            } else if (ch === '\n') {
                out += '\\n';
            } else if (ch === '\r') {
                // skip
            } else {
                out += ch;
            }
        } else {
            if (ch === '"') inStr = true;
            out += ch;
        }
    }
    return out;
}

export function parseResilientJson(rawText) {
    const cleaned = stripThinkBlocks(rawText);
    if (!cleaned) {
        throw new Error('Модель вернула пустой ответ. Откройте Инспектор (>_ в шапке) для диагностики.');
    }
    const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenced ? fenced[1].trim() : cleaned;

    const tryParse = (s) => {
        try {
            return JSON.parse(s);
        } catch {
            const repaired = sanitizeRawNewlinesInJsonStrings(s).replace(/,\s*([}\]])/g, '$1');
            return JSON.parse(repaired);
        }
    };

    try {
        return tryParse(candidate);
    } catch {
        const start = candidate.indexOf('{');
        const end = candidate.lastIndexOf('}');
        if (start >= 0 && end > start) {
            return tryParse(candidate.slice(start, end + 1));
        }
        throw new Error('Не удалось разобрать JSON из ответа ИИ. Посмотрите сырой ответ в Инспекторе (>_).');
    }
}

export async function runArtbookLlm({
    taskLabel = 'Сборка промпта',
    system = '',
    user = '',
    jsonSchema = null,
    transportMode = 'schema', // 'schema' | 'preset'
    reasoningEffort = 'auto',
    includeLorebooks = false,
    signal = null,
}) {
    const diag = {
        taskLabel,
        transportMode,
        reasoningEffort,
        startedAt: Date.now(),
        finishedAt: 0,
        ok: false,
        status: 'Выполняется...',
        systemPrompt: system,
        userPayload: user,
        rawResponse: '',
        errorMessage: '',
    };
    lastDiagnostics.llm = diag;

    const ctx = getTavernContext();
    if (!ctx || (typeof ctx.generateRawData !== 'function' && typeof ctx.generateRaw !== 'function')) {
        diag.finishedAt = Date.now();
        diag.status = 'Ошибка';
        diag.errorMessage = 'API генерации SillyTavern недоступно. Проверьте подключение текстовой модели.';
        throw new Error(diag.errorMessage);
    }

    const extraWi = includeLorebooks ? await getActiveWorldInfoSlice(3600) : '';
    const activeApi = ctx.mainApi || 'openai';
    const isChatCompletion = activeApi === 'openai';

    let promptPayload;
    let sysPayload = '';
    let schemaPayload = null;

    if (transportMode === 'preset' && isChatCompletion) {
        const presetNote = jsonSchema
            ? `\n\n[OUTPUT FORMAT REQUIREMENT]: Reply ONLY with a valid JSON object matching keys: ${Object.keys(jsonSchema?.value?.properties || {}).join(', ')}.`
            : '';
        promptPayload = buildPresetAlignedMessages(ctx, user + presetNote, system, {
            stripWorldInfo: !includeLorebooks,
            extraWorldInfoText: extraWi,
        });
    } else {
        promptPayload = [
            extraWi ? `### Active World Info & Lorebooks\n${extraWi}` : '',
            user,
        ].filter(Boolean).join('\n\n');
        sysPayload = system;
        schemaPayload = isChatCompletion && jsonSchema
            ? { ...jsonSchema, returnInvalid: true }
            : null;
    }

    const oai = isChatCompletion ? ctx?.chatCompletionSettings : null;
    const prevEffort = oai ? oai.reasoning_effort : undefined;
    if (oai && reasoningEffort) oai.reasoning_effort = reasoningEffort;

    isInternalArtbookCall = true;
    try {
        let extracted = '';
        if (typeof ctx.generateRawData === 'function') {
            const data = await ctx.generateRawData({
                prompt: promptPayload,
                api: activeApi,
                systemPrompt: sysPayload,
                instructOverride: false,
                quietToLoud: false,
                jsonSchema: schemaPayload,
                signal,
            });
            diag.rawResponse = typeof data === 'string' ? data : JSON.stringify(data, null, 2).slice(0, 8000);
            extracted = extractResponseText(ctx, data);
        } else {
            const txt = await ctx.generateRaw({
                prompt: promptPayload,
                api: activeApi,
                systemPrompt: sysPayload,
                instructOverride: false,
                quietToLoud: false,
                jsonSchema: schemaPayload,
            });
            diag.rawResponse = String(txt ?? '').slice(0, 8000);
            extracted = extractResponseText(ctx, txt);
        }
        if (signal?.aborted) throw new Error('Запрос остановлен пользователем.');
        diag.finishedAt = Date.now();
        diag.ok = Boolean(extracted);
        diag.status = extracted ? `Успешно (${extracted.length} симв.)` : 'Пустой ответ';
        return parseResilientJson(extracted);
    } catch (err) {
        diag.finishedAt = Date.now();
        diag.ok = false;
        diag.status = signal?.aborted ? 'Отменено' : 'Ошибка';
        diag.errorMessage = String(err?.message || err || 'Ошибка запроса ИИ');
        throw err;
    } finally {
        isInternalArtbookCall = false;
        if (oai) oai.reasoning_effort = prevEffort;
    }
}

// ── LIVE SILLYIMAGES BRIDGE + ZERO-COMPRESSION SERVER FILE UPLOAD ──

const SILLYIMAGES_EXT_KEYS = ['inline_image_gen', 'sillyimages', 'inline_image_generation', 'SillyImages', 'st-sillyimages'];
let cachedSiBridge = null;

function discoverLiveSillyImagesBasePaths() {
    const bases = new Set();
    try {
        if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
            for (const entry of performance.getEntriesByType('resource')) {
                const name = String(entry?.name || '');
                const m = name.match(/^(https?:\/\/[^?#]+?\/(?:sillyimages|SillyImages|inline-image-gen|inline_image_gen))\/(?:index\.js|style\.css|src\/[a-zA-Z0-9_.-]+\.js)(?:[?#]|$)/);
                if (m?.[1]) bases.add(m[1]);
            }
        }
    } catch {}
    try {
        if (typeof document !== 'undefined') {
            for (const el of document.querySelectorAll('script[src], link[href]')) {
                const raw = String(el.getAttribute('src') || el.getAttribute('href') || '');
                const m = raw.match(/^(.*\/(?:sillyimages|SillyImages|inline-image-gen|inline_image_gen))\/(?:index\.js|style\.css)(?:[?#]|$)/);
                if (m?.[1]) bases.add(m[1]);
            }
        }
    } catch {}
    bases.add('/scripts/extensions/third-party/sillyimages');
    bases.add('/scripts/extensions/third-party/SillyImages');
    bases.add('/scripts/extensions/third-party/st-sillyimages');
    return [...bases];
}

async function ensureSillyImagesBridge() {
    if (cachedSiBridge) return cachedSiBridge;
    for (const base of discoverLiveSillyImagesBasePaths()) {
        try {
            const mod = await import(`${base}/src/providers.js`);
            if (mod && typeof mod.resolveActiveProvider === 'function') {
                cachedSiBridge = { base, ...mod };
                return cachedSiBridge;
            }
        } catch {}
    }
    return null;
}

function getRawSillyImagesBucket(ctx) {
    const ext = ctx?.extensionSettings || {};
    for (const key of SILLYIMAGES_EXT_KEYS) {
        if (ext[key] && typeof ext[key] === 'object') return ext[key];
    }
    return null;
}

export function readSillyImagesDetails(bucket, requestedProfileId = '') {
    if (!bucket || typeof bucket !== 'object') {
        return {
            resolvedConfig: null,
            profiles: [],
            activeProfileId: '',
            stylesList: [],
            activeStyleId: '',
            activeStyleName: '',
            activeStyleText: '',
            negativesList: [],
            activeNegativeId: '',
            activeNegativeName: '',
            activeNegativeText: '',
        };
    }

    const profiles = [];
    let activeProfileId = '';
    let selectedProfileObj = null;

    if (Array.isArray(bucket.connectionProfiles) && bucket.connectionProfiles.length > 0) {
        activeProfileId = String(bucket.activeConnectionProfileId || '');
        for (const p of bucket.connectionProfiles) {
            if (!p || typeof p !== 'object') continue;
            const id = String(p.id || '');
            profiles.push({
                id,
                name: String(p.name || p.apiType || id || 'Профиль'),
                apiType: String(p.apiType || bucket.apiType || ''),
                raw: p,
            });
        }
        if (requestedProfileId) {
            selectedProfileObj = profiles.find((p) => p.id === requestedProfileId)?.raw || null;
        }
    } else if (bucket.profiles && typeof bucket.profiles === 'object') {
        activeProfileId = String(bucket.activeProfileId || '');
        for (const [id, p] of Object.entries(bucket.profiles)) {
            if (!p || typeof p !== 'object') continue;
            profiles.push({
                id,
                name: String(p.name || p.profileName || p.apiType || id),
                apiType: String(p.apiType || bucket.apiType || ''),
                raw: p,
            });
        }
        if (requestedProfileId) {
            selectedProfileObj = profiles.find((p) => p.id === requestedProfileId)?.raw || null;
        }
    }

    const resolvedConfig = selectedProfileObj ? { ...bucket, ...selectedProfileObj } : { ...bucket };

    const stylesList = [];
    const activeStyleId = String(resolvedConfig.activeStyleId || '');
    let activeStyleName = '';
    let activeStyleText = '';
    for (const s of (Array.isArray(resolvedConfig.styles) ? resolvedConfig.styles : [])) {
        if (!s || typeof s !== 'object') continue;
        const id = String(s.id || '');
        const name = String(s.name || s.label || id || 'Стиль').trim();
        const text = String(s.prompt || s.text || s.value || s.style || '').trim();
        stylesList.push({ id, name, text });
        if (activeStyleId && id === activeStyleId) {
            activeStyleName = name;
            activeStyleText = text;
        }
    }
    if (!activeStyleText && typeof resolvedConfig.style === 'string' && resolvedConfig.style.trim()) {
        activeStyleText = resolvedConfig.style.trim();
        activeStyleName = activeStyleName || 'Активный стиль SI';
    }

    const negativesList = [];
    const activeNegativeId = String(resolvedConfig.activeNegativePromptId || '');
    let activeNegativeName = '';
    let activeNegativeText = '';
    for (const n of (Array.isArray(resolvedConfig.negativePrompts) ? resolvedConfig.negativePrompts : [])) {
        if (!n || typeof n !== 'object') continue;
        const id = String(n.id || '');
        const name = String(n.name || n.label || id || 'Негатив').trim();
        const text = String(n.prompt || n.text || n.value || '').trim();
        negativesList.push({ id, name, text });
        if (activeNegativeId && id === activeNegativeId) {
            activeNegativeName = name;
            activeNegativeText = text;
        }
    }
    if (!activeNegativeText) {
        const apiType = String(resolvedConfig.apiType || '').toLowerCase();
        const provNeg = apiType === 'naistera'
            ? resolvedConfig.naisteraNegativePrompt
            : apiType === 'novelai'
                ? resolvedConfig.novelaiNegativePrompt
                : apiType === 'a1111'
                    ? resolvedConfig.a1111NegativePrompt
                    : (resolvedConfig.negativePrompt || resolvedConfig.negative_prompt || '');
        if (typeof provNeg === 'string' && provNeg.trim()) {
            activeNegativeText = provNeg.trim();
            activeNegativeName = `Негатив (${apiType || 'профиль'})`;
        }
    }

    return {
        resolvedConfig,
        profiles: profiles.map(({ id, name, apiType }) => ({ id, name, apiType })),
        activeProfileId,
        stylesList,
        activeStyleId,
        activeStyleName,
        activeStyleText,
        negativesList,
        activeNegativeId,
        activeNegativeName,
        activeNegativeText,
    };
}

export async function getArtEnvironmentInfo(requestedProfileId = '') {
    const ctx = getTavernContext();
    const bucket = getRawSillyImagesBucket(ctx);
    const siBridge = bucket ? await ensureSillyImagesBridge() : null;
    const details = readSillyImagesDetails(bucket, requestedProfileId);
    let activeProviderName = '';

    if (siBridge && details.resolvedConfig) {
        const prov = siBridge.resolveActiveProvider(details.resolvedConfig);
        if (prov) {
            activeProviderName = String(prov.displayName || prov.id || details.resolvedConfig?.apiType || 'SillyImages');
        }
    }

    const hasNativeSd = typeof ctx?.executeSlashCommandsWithOptions === 'function';
    const hasSillyImages = Boolean(siBridge && bucket && activeProviderName);

    return {
        hasSillyImages,
        hasNativeSd,
        ...details,
        activeProviderName,
        summaryLabel: hasSillyImages
            ? `SillyImages · ${activeProviderName}`
            : (hasNativeSd ? 'Штатный SD Таверны (/sd)' : 'Загрузка с телефона (0 ток.)'),
    };
}

export async function imageUrlToDataAndBase64(url) {
    if (!url) return null;
    if (String(url).startsWith('data:image/')) {
        const [head, b64] = String(url).split(',');
        const m = head.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64$/i);
        return { dataUrl: url, base64: b64 || '', mimeType: m?.[1] || 'image/png' };
    }
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const mimeType = blob.type || 'image/png';
    const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Не удалось прочитать файл изображения.'));
        reader.readAsDataURL(blob);
    });
    const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    return { dataUrl, base64, mimeType };
}

export async function saveDataUrlZeroCompression(dataUrl, characterName = 'PocketArtbook') {
    if (!dataUrl || !String(dataUrl).startsWith('data:image/')) return dataUrl;
    const ctx = getTavernContext();
    const [head, rawBase64] = String(dataUrl).split(',');
    if (!rawBase64) return dataUrl;

    let format = 'png';
    if (/image\/webp/i.test(head)) format = 'webp';
    else if (/image\/jpe?g/i.test(head)) format = 'jpg';

    const safeChar = String(characterName || 'PocketArtbook').replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim() || 'PocketArtbook';
    const filename = `pa_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    try {
        const headers = typeof ctx?.getRequestHeaders === 'function'
            ? ctx.getRequestHeaders()
            : { 'Content-Type': 'application/json' };
        const res = await fetch('/api/images/upload', {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                image: rawBase64,
                format,
                ch_name: safeChar,
                filename,
            }),
        });
        if (res.ok) {
            const json = await res.json();
            if (json?.path) {
                return json.path.startsWith('/') || json.path.startsWith('http') ? json.path : `/${json.path}`;
            }
        }
    } catch {
        // Fallback to original dataUrl if server upload endpoint is unavailable
    }
    return dataUrl;
}

export async function generateArtbookImage({
    contentPrompt = '',
    engine = 'auto', // 'auto' | 'sillyimages' | 'st_sd'
    profileId = '',
    styleMode = 'si', // 'si' | 'custom' | 'both' | 'none'
    siStyleId = '__active__',
    customStyleText = '',
    styleOrder = 'content_first',
    siNegativeId = '__active__',
    customNegativeText = '',
    aspectRatio = 'inherit',
    useCharAvatarRef = false,
    useUserAvatarRef = false,
    characterName = 'PocketArtbook',
} = {}) {
    const cleanContent = String(contentPrompt || '').trim();
    const diag = {
        startedAt: Date.now(),
        finishedAt: 0,
        ok: false,
        engine,
        aspectRatio,
        styleMode,
        contentPrompt: cleanContent,
        effectiveStyle: '',
        status: 'Выполняется...',
        errorMessage: '',
    };
    lastDiagnostics.art = diag;

    if (!cleanContent) {
        diag.finishedAt = Date.now();
        diag.status = 'Ошибка';
        diag.errorMessage = 'Промпт содержания пуст. Сначала соберите промпт с ИИ или впишите свой.';
        throw new Error(diag.errorMessage);
    }

    const ctx = getTavernContext();
    const bucket = getRawSillyImagesBucket(ctx);
    const siBridge = bucket ? await ensureSillyImagesBridge() : null;
    const siDetails = readSillyImagesDetails(bucket, profileId);

    let resolvedSiStyleText = '';
    if (siStyleId === '__active__') {
        resolvedSiStyleText = siDetails.activeStyleText || '';
    } else if (siStyleId && siStyleId !== '__none__') {
        resolvedSiStyleText = siDetails.stylesList.find((s) => s.id === siStyleId)?.text || '';
    }

    const separated = combineContentAndSeparateStyle({
        contentPrompt: cleanContent,
        styleMode,
        siStyleText: resolvedSiStyleText,
        customStyleText,
        styleOrder,
    });
    diag.effectiveStyle = separated.effectiveStyle;

    let effectiveNeg = '';
    if (siNegativeId === '__active__') {
        effectiveNeg = siDetails.activeNegativeText || '';
    } else if (siNegativeId && siNegativeId !== '__none__') {
        effectiveNeg = siDetails.negativesList.find((n) => n.id === siNegativeId)?.text || '';
    }
    if (String(customNegativeText || '').trim()) {
        effectiveNeg = [effectiveNeg, String(customNegativeText).trim()].filter(Boolean).join(', ');
    }

    const trySi = engine === 'sillyimages' || (engine === 'auto' && Boolean(siBridge && bucket));

    try {
        let rawDataUrl = '';

        if (trySi) {
            if (!siBridge || !bucket) {
                throw new Error('SillyImages не найден или выключен в Таверне. Проверьте вкладку Расширений.');
            }
            const siCfg = siDetails.resolvedConfig;
            const prov = siBridge.resolveActiveProvider(siCfg);
            if (!prov || typeof prov.generate !== 'function') {
                throw new Error('В выбранном профиле SillyImages не настроен провайдер изображений.');
            }

            const refs = [];
            const refFmt = prov.capabilities?.referencesFormat === 'dataUrl' ? 'dataUrl' : 'base64';
            const ident = getActiveSessionIdentity();
            const refUrls = [
                useCharAvatarRef ? ident.charAvatarUrl : '',
                useUserAvatarRef ? ident.userAvatarUrl : '',
            ].filter(Boolean);

            for (const rUrl of refUrls) {
                try {
                    const conv = await imageUrlToDataAndBase64(rUrl);
                    if (conv) {
                        refs.push({
                            image: refFmt === 'dataUrl' ? conv.dataUrl : conv.base64,
                            description: '',
                            source: 'additional',
                        });
                    }
                } catch {}
            }

            diag.engine = `SillyImages (${prov.displayName || prov.id})`;
            const siOptions = {
                matchedAdditionalRefs: [],
                characterDescriptionPromptBlock: '',
            };
            if (aspectRatio && aspectRatio !== 'inherit') siOptions.aspectRatio = aspectRatio;
            if (effectiveNeg) siOptions.negativePrompt = effectiveNeg;

            const generated = await prov.generate({
                prompt: separated.contentOnly,
                style: separated.effectiveStyle,
                references: refs,
                settings: siCfg,
                options: siOptions,
            });

            if (typeof generated === 'string' && generated.startsWith('data:image/')) {
                rawDataUrl = generated;
            } else if (typeof generated === 'string' && (/^https?:\/\//i.test(generated) || generated.startsWith('/'))) {
                const conv = await imageUrlToDataAndBase64(generated);
                rawDataUrl = conv?.dataUrl || generated;
            } else if (generated && typeof generated === 'object') {
                rawDataUrl = generated.dataUrl || generated.posterDataUrl || '';
            }

            if (!rawDataUrl) {
                throw new Error(`Провайдер SillyImages (${prov.displayName || prov.id}) не вернул изображение.`);
            }
        } else if (typeof ctx?.executeSlashCommandsWithOptions === 'function') {
            diag.engine = 'Штатный SD Таверны (/sd)';
            const safePrompt = separated.combinedFlatPrompt.replace(/\r?\n/g, ' ').replace(/\|/g, ',');
            const sdArgs = ['quiet=true', 'gallery=false'];
            if (aspectRatio === '3:4') sdArgs.push('width=768', 'height=1024');
            else if (aspectRatio === '2:3') sdArgs.push('width=768', 'height=1152');
            else if (aspectRatio === '1:1') sdArgs.push('width=1024', 'height=1024');
            else if (aspectRatio === '9:16') sdArgs.push('width=720', 'height=1280');
            else if (aspectRatio === '16:9') sdArgs.push('width=1280', 'height=720');
            if (effectiveNeg) sdArgs.push(`negative="${effectiveNeg.replace(/"/g, "'")}"`);

            const res = await ctx.executeSlashCommandsWithOptions(
                `/sd ${sdArgs.join(' ')} ${safePrompt}`,
                { handleParserErrors: true, handleExecutionErrors: false },
            );
            const out = String(res?.pipe || '').trim();
            if (out.startsWith('data:image/')) {
                rawDataUrl = out;
            } else if (out) {
                const conv = await imageUrlToDataAndBase64(out);
                rawDataUrl = conv?.dataUrl || out;
            }
            if (!rawDataUrl) {
                throw new Error('Штатный модуль Image Generation (/sd) не вернул изображение.');
            }
        } else {
            throw new Error('Не найден активный генератор картинок (SillyImages или штатный /sd).');
        }

        const savedUrl = await saveDataUrlZeroCompression(rawDataUrl, characterName);
        diag.finishedAt = Date.now();
        diag.ok = true;
        diag.status = `Успешно (${diag.engine})`;
        return savedUrl;
    } catch (err) {
        diag.finishedAt = Date.now();
        diag.ok = false;
        diag.status = 'Ошибка генерации арта';
        diag.errorMessage = String(err?.message || err || 'Неизвестная ошибка арта');
        throw err;
    }
}

// ── COMPROMISE 2A + 2B: CLEAN OUTGOING PROMPT INJECTION WITHOUT POLLUTING MESSAGE.MES ──

export async function injectArtbookIntoOutgoingPrompt(outgoingChatArray, stChatArray, { resolveImageDataUrl } = {}) {
    if (isInternalArtbookCall) return;
    if (!Array.isArray(outgoingChatArray) || !Array.isArray(stChatArray)) return;

    // Collect non-system assistant messages from ST chat in chronological order
    const stAssistantList = [];
    for (let i = 0; i < stChatArray.length; i++) {
        const m = stChatArray[i];
        if (!m || m.is_user || m.is_system) continue;
        stAssistantList.push({ mesId: i, msg: m });
    }
    if (stAssistantList.length === 0) return;

    // Collect assistant entries in outgoingChatArray from the end (most recent chat messages align from tail)
    const outAssistantIndices = [];
    for (let i = 0; i < outgoingChatArray.length; i++) {
        if (outgoingChatArray[i]?.role === 'assistant') {
            outAssistantIndices.push(i);
        }
    }
    if (outAssistantIndices.length === 0) return;

    const fetcher = typeof resolveImageDataUrl === 'function'
        ? resolveImageDataUrl
        : async (url) => (await imageUrlToDataAndBase64(url))?.dataUrl || '';

    // Match from the most recent assistant message backwards (safely skips post-history assistant prefills if text mismatches)
    let outPtr = outAssistantIndices.length - 1;
    for (let sPtr = stAssistantList.length - 1; sPtr >= 0 && outPtr >= 0; sPtr--) {
        const { msg } = stAssistantList[sPtr];
        const rawMesSnippet = cleanHangulAndHtml(msg.mes || '').slice(0, 48);

        // Skip short assistant prefill blocks at the very tail of prompt if they don't match the actual bot reply
        while (outPtr >= 0 && rawMesSnippet.length >= 12) {
            const candidateOut = outgoingChatArray[outAssistantIndices[outPtr]];
            const candTxt = typeof candidateOut?.content === 'string'
                ? candidateOut.content
                : (Array.isArray(candidateOut?.content) ? candidateOut.content.map((p) => p?.text || '').join('') : '');
            if (!candTxt || candTxt.includes(rawMesSnippet.slice(0, 20)) || outPtr === 0) {
                break;
            }
            outPtr--;
        }
        if (outPtr < 0) break;

        const targetOutMsg = outgoingChatArray[outAssistantIndices[outPtr]];
        outPtr--;

        const items = Array.isArray(msg?.extra?.pocket_artbook?.items)
            ? msg.extra.pocket_artbook.items
            : [];
        const activeItems = items.filter((it) => it && (it.contextMode === 'text' || it.contextMode === 'both'));
        if (activeItems.length === 0) continue;

        const textAdditions = [];
        const imageDataUrls = [];

        for (const it of activeItems) {
            const note = String(it.contextNote || '').trim();
            if (note) {
                textAdditions.push(`[Визуальная сцена (${it.title || 'Артбук'})]: ${note}`);
            }
            if (it.contextMode === 'both') {
                const urls = it.delivery === 'frame_cards' && Array.isArray(it.frames)
                    ? it.frames.map((f) => f?.imageUrl).filter(Boolean)
                    : [it.imageUrl].filter(Boolean);
                for (const u of urls) {
                    try {
                        const dUrl = await fetcher(u);
                        if (dUrl && dUrl.startsWith('data:image/')) imageDataUrls.push(dUrl);
                    } catch {}
                }
            }
        }

        if (textAdditions.length === 0 && imageDataUrls.length === 0) continue;
        const appendix = textAdditions.length > 0 ? `\n\n${textAdditions.join('\n')}` : '';

        if (imageDataUrls.length === 0) {
            if (typeof targetOutMsg.content === 'string') {
                targetOutMsg.content = `${targetOutMsg.content}${appendix}`;
            } else if (Array.isArray(targetOutMsg.content)) {
                const txtPart = targetOutMsg.content.find((p) => p?.type === 'text');
                if (txtPart) txtPart.text = `${txtPart.text || ''}${appendix}`;
                else targetOutMsg.content.push({ type: 'text', text: appendix.trim() });
            }
        } else {
            const parts = [];
            if (typeof targetOutMsg.content === 'string') {
                parts.push({ type: 'text', text: `${targetOutMsg.content}${appendix}` });
            } else if (Array.isArray(targetOutMsg.content)) {
                let appended = false;
                for (const p of targetOutMsg.content) {
                    if (p?.type === 'text' && !appended) {
                        parts.push({ ...p, text: `${p.text || ''}${appendix}` });
                        appended = true;
                    } else {
                        parts.push(p);
                    }
                }
                if (!appended && appendix) parts.push({ type: 'text', text: appendix.trim() });
            }
            for (const dUrl of imageDataUrls) {
                parts.push({ type: 'image_url', image_url: { url: dUrl } });
            }
            targetOutMsg.content = parts;
        }
    }
}
