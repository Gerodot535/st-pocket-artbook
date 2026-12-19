// Pocket Artbook v1.5.0-beta — Clean Chat History Slice, SillyImages Chat Art Discovery, Preset-Safe Outgoing Memory & Zero-Bloat Storage
// Strict rules: zero emojis in code, zero duplicate character definitions in chat history when preset carries <DATABASE>.

import { getTavernContext, urlToDataUrl } from './pab_core_utils.js?v=1.6.1-beta-mxukoy83';
import { presetCarriesCharacterDefinitions } from './pab_llm_runner.js?v=1.6.1-beta-mxukoy83';

const HANGUL_FILLER_RE = /[\u3164\uFFA0]+/g;
let internalRunning = false;

export function setInternalArtbookRunning(val) {
    internalRunning = Boolean(val);
}
export function isInternalArtbookRunning() {
    return internalRunning;
}

export function stripReasoningBlocks(rawText) {
    return String(rawText ?? '')
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/<thinking>[\s\S]*?<\/thinking>/gi, '')
        .replace(/<thought>[\s\S]*?<\/thought>/gi, '')
        .replace(/<SYSTEM_NOTE>[\s\S]*?<\/SYSTEM_NOTE>/gi, '')
        .trim();
}

/**
 * Scrubs reasoning drafts, inline base64 data URLs, and raw SillyImages <img>/[IMG:GEN] tags
 * so megabytes of base64 or old JSON image attributes never leak into Text AI prompts.
 */
export function cleanHangulAndHtml(rawText) {
    return stripReasoningBlocks(rawText)
        .replace(HANGUL_FILLER_RE, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\{START_ART\|[^}\n]*\}/gi, '')
        .replace(/\{END_ART\}/gi, '')
        .replace(/<(?:img|video)\b[^>]*>/gi, '')
        .replace(/\[IMG:GEN(?::[\s\S]*?)?\]/gi, '')
        .replace(/data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=\s]{64,}/gi, '[inline-image]')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

export function getActiveSessionMeta() {
    const ctx = getTavernContext();
    if (!ctx) return { chatId: '', characterKey: '', characterName: 'Персонаж', userName: 'Игрок', isGroup: false };
    const isGroup = Boolean(ctx.groupId);
    const chObj = (!isGroup && ctx.characterId !== undefined && ctx.characterId !== null && Array.isArray(ctx.characters))
        ? ctx.characters[ctx.characterId]
        : null;
    let characterName = String(chObj?.name || ctx.name2 || 'Персонаж').trim();
    if (isGroup && Array.isArray(ctx.groups)) {
        const grp = ctx.groups.find((g) => String(g?.id) === String(ctx.groupId));
        if (grp?.name) characterName = String(grp.name).trim();
    }
    const characterKey = String(chObj?.avatar || ctx.groupId || characterName || 'global').trim();
    const chatId = String(ctx.chatId || (typeof ctx.getCurrentChatId === 'function' ? ctx.getCurrentChatId() : '') || '').trim();
    const userName = String(ctx.name1 || 'Игрок').trim();
    return { chatId, characterKey, characterName, userName, isGroup };
}

function expandSimpleIdentityMacros(text, charName, userName, ctx = null) {
    let s = String(text ?? '');
    if (!s) return '';
    if (typeof ctx?.substituteParams === 'function') {
        try {
            s = String(ctx.substituteParams(s, userName, charName) ?? s);
        } catch {}
    }
    return s
        .replace(/\{\{\s*(?:char|char_name|чар)\s*\}\}/gi, charName || 'Character')
        .replace(/\{\{\s*(?:user|user_name|юзер)\s*\}\}/gi, userName || 'User');
}

function resolveActiveCastObjects(ctx) {
    const chars = Array.isArray(ctx?.characters) ? ctx.characters : [];
    if (ctx?.groupId && Array.isArray(ctx?.groups)) {
        const grp = ctx.groups.find((g) => String(g?.id) === String(ctx.groupId));
        const members = Array.isArray(grp?.members) ? grp.members : [];
        return members.map((av) => chars.find((c) => c?.avatar === av)).filter(Boolean);
    }
    if (ctx?.characterId !== undefined && ctx?.characterId !== null && chars[ctx.characterId]) {
        return [chars[ctx.characterId]];
    }
    return [];
}

/**
 * Extracts SillyImages generated artworks present inside chat messages (<img data-iig-instruction='...' src="/user/images/...">)
 * for outfit continuity and one-click Album migration.
 */
export function extractSillyImagesFromChat(stChatArray = null, maxMesId = null) {
    const ctx = getTavernContext();
    const chat = Array.isArray(stChatArray) ? stChatArray : (Array.isArray(ctx?.chat) ? ctx.chat : []);
    if (chat.length === 0) return [];

    const endIdx = (maxMesId !== null && maxMesId !== undefined)
        ? Math.min(Number(maxMesId), chat.length - 1)
        : chat.length - 1;

    const results = [];
    const imgTagRe = /<img\b([^>]*)>/gi;

    for (let i = 0; i <= endIdx; i++) {
        const m = chat[i];
        if (!m || m.is_system) continue;
        const raw = String(m.mes || '');
        if (!raw.includes('<img')) continue;

        let match;
        imgTagRe.lastIndex = 0;
        let idxInMsg = 0;
        while ((match = imgTagRe.exec(raw)) !== null) {
            const attrs = match[1] || '';
            const srcMatch = attrs.match(/\bsrc\s*=\s*(['"])([^'"]+)\1/i);
            const src = String(srcMatch?.[2] || '').trim();
            if (!src || src === '[IMG:GEN]' || src.includes('error') || src.includes('stopped')) continue;

            const isIig = /data-iig-instruction|iig-generated-image|\/user\/images\//i.test(attrs + ' ' + src);
            if (!isIig) continue;

            let extractedPrompt = '';
            const instSingle = attrs.match(/data-iig-instruction\s*=\s*'([^']*)'/i);
            const instDouble = !instSingle ? attrs.match(/data-iig-instruction\s*=\s*"([^"]*)"/i) : null;
            const rawInst = (instSingle?.[1] || instDouble?.[1] || '')
                .replace(/&quot;/g, '"')
                .replace(/&#39;/g, "'")
                .replace(/&amp;/g, '&');
            if (rawInst) {
                try {
                    const parsedInst = JSON.parse(rawInst);
                    extractedPrompt = String(parsedInst?.prompt || '').trim();
                } catch {}
            }

            results.push({
                mesId: i,
                slotInMes: idxInMsg++,
                url: src,
                prompt: extractedPrompt,
                speaker: String(m.name || '').trim(),
            });
        }
    }
    return results;
}

/**
 * Collects exact N non-system chat messages up to target mesId (plus prior Story Development canon notes!).
 * IMPORTANT: In 'prefill_user_msg' (Preset) mode, character & persona definitions already live inside the preset's
 * <DATABASE> ({{description}}, {{persona}}), so we NEVER duplicate them inside the chat history block unless the
 * active preset lacks definition slots completely or transportMode is 'json_schema' (and hideCharDefinitions is false).
 */
export function collectHonestSceneContext(mesId, {
    messageCount = 5,
    transportMode = 'prefill_user_msg',
    hideCharDefinitions = false,
    hideUserDef = false,
    hideCharOnlyDef = false,
    hideScenarioDef = false,
    includeCharBio = undefined,
    includePersona = undefined,
} = {}) {
    const ctx = getTavernContext();
    if (!ctx) return { sceneText: '', matchNamesText: '', compactMatchHint: '', characterName: 'PocketArtbook', messagesIncluded: 0 };

    const chat = Array.isArray(ctx.chat) ? ctx.chat : [];
    const castObjs = resolveActiveCastObjects(ctx);
    const primaryChar = castObjs[0] || null;
    const characterName = String(primaryChar?.name || ctx.name2 || 'Character').trim();
    const userName = String(ctx.name1 || 'User').trim();

    const presetAlreadyHasDefs = transportMode === 'prefill_user_msg' && presetCarriesCharacterDefinitions(ctx);
    const wantDefinitionsFallback = !hideCharDefinitions && !presetAlreadyHasDefs;

    const shouldIncludeCharBio = includeCharBio !== undefined ? Boolean(includeCharBio) : wantDefinitionsFallback;
    const shouldIncludePersona = includePersona !== undefined ? Boolean(includePersona) : wantDefinitionsFallback;

    const blocks = [];
    if (shouldIncludeCharBio && castObjs.length > 0) {
        for (const chObj of castObjs) {
            const cName = String(chObj?.name || characterName).trim();
            const desc = cleanHangulAndHtml(expandSimpleIdentityMacros(chObj.description || chObj?.data?.description || '', cName, userName, ctx));
            const pers = cleanHangulAndHtml(expandSimpleIdentityMacros(chObj.personality || chObj?.data?.personality || '', cName, userName, ctx));
            const scen = cleanHangulAndHtml(expandSimpleIdentityMacros(chObj.scenario || chObj?.data?.scenario || '', cName, userName, ctx));
            const parts = [
                (desc && !hideCharOnlyDef) ? `[Character Card (${cName})]:\n${desc}` : '',
                (pers && !hideCharOnlyDef) ? `[Character Personality (${cName})]:\n${pers}` : '',
                (scen && !hideScenarioDef) ? `[Scenario]:\n${scen}` : '',
            ].filter(Boolean);
            if (parts.length > 0) blocks.push(parts.join('\n\n'));
        }
    }

    if (shouldIncludePersona) {
        const rawPersona = hideUserDef ? '' : (ctx?.powerUserSettings?.persona_description || globalThis.power_user?.persona_description || '');
        const pDesc = cleanHangulAndHtml(expandSimpleIdentityMacros(rawPersona, characterName, userName, ctx));
        if (pDesc) blocks.push(`[Player Persona (${userName})]:\n${pDesc}`);
    }

    const pickedMsgs = [];
    const castNamesSet = new Set([characterName, userName, ...castObjs.map((c) => String(c?.name || '').trim())].filter(Boolean));

    if (chat.length > 0) {
        const endIdx = (mesId !== null && mesId !== undefined && chat[Number(mesId)]) ? Number(mesId) : chat.length - 1;
        const numReq = Number(messageCount);
        const exactCount = (numReq === 0 || messageCount === 'all')
            ? 500
            : Math.max(1, Math.min(500, Number.isFinite(numReq) && numReq > 0 ? Math.round(numReq) : 5));

        for (let i = endIdx; i >= 0 && pickedMsgs.length < exactCount; i--) {
            const m = chat[i];
            if (!m || m.is_system) continue;
            const txt = cleanHangulAndHtml(m.mes || '');

            // Include prior Story Development / active memory notes attached to this message so sequential comics remember plot shifts!
            const paGroups = Array.isArray(m?.extra?.pocket_artbook?.groups) ? m.extra.pocket_artbook.groups : [];
            const storyShiftNotes = paGroups
                .filter((g) => g && (g.sceneScope === 'new_scene' || (g.contextMode && g.contextMode !== 'none')))
                .map((g) => {
                    const note = String(g.hiddenDescription || '').trim();
                    return note ? `[Событие/Арт сцены (${g.title || 'Сцена'})]: ${note}` : '';
                })
                .filter(Boolean);

            if (!txt && storyShiftNotes.length === 0) continue;
            const spk = String(m.name || (m.is_user ? userName : characterName)).trim();
            if (spk) castNamesSet.add(spk);
            const marker = i === endIdx ? ` [TARGET MESSAGE #${i}]` : ` [MESSAGE #${i}]`;
            const combinedMsgBody = [txt, ...storyShiftNotes].filter(Boolean).join('\n\n');
            pickedMsgs.unshift(`${spk}${marker}:\n${combinedMsgBody}`);
        }
    }

    if (pickedMsgs.length > 0) {
        blocks.push(`[Chronological Chat History — ${pickedMsgs.length} full untruncated messages]:\n${pickedMsgs.join('\n\n---\n\n')}`);
    }

    const compactMatchHint = [...castNamesSet].join(', ').slice(0, 240);

    return {
        sceneText: blocks.join('\n\n'),
        matchNamesText: [...castNamesSet, ...pickedMsgs].join('\n'),
        compactMatchHint,
        characterName,
        messagesIncluded: pickedMsgs.length,
    };
}

function sanitizeRawNewlinesInJsonStrings(str) {
    let out = '';
    let inStr = false;
    let esc = false;
    for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (inStr) {
            if (esc) { out += ch; esc = false; }
            else if (ch === '\\') { out += ch; esc = true; }
            else if (ch === '"') { out += ch; inStr = false; }
            else if (ch === '\n') { out += '\\n'; }
            else if (ch !== '\r') { out += ch; }
        } else {
            if (ch === '"') inStr = true;
            out += ch;
        }
    }
    return out;
}

function extractTagValue(text, tagName) {
    const re = new RegExp(`\\[\\[${tagName}\\]\\]([\\s\\S]*?)\\[\\[\\/${tagName}\\]\\]`, 'i');
    const m = String(text || '').match(re);
    return m ? m[1].trim() : '';
}

function extractAllTagBlocks(text, tagName) {
    const re = new RegExp(`\\[\\[${tagName}\\]\\]([\\s\\S]*?)\\[\\[\\/${tagName}\\]\\]`, 'gi');
    const out = [];
    let m;
    const src = String(text || '');
    while ((m = re.exec(src)) !== null) {
        if (m[1] && m[1].trim()) out.push(m[1].trim());
    }
    return out;
}

export function parseResilientJsonObject(rawText) {
    const stripped = stripReasoningBlocks(rawText);
    if (!stripped) throw new Error('Текстовая модель вернула пустой ответ.');

    const fenced = stripped.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const cand = fenced ? fenced[1].trim() : stripped;
    const tryObj = (s) => {
        try { return JSON.parse(s); }
        catch { return JSON.parse(sanitizeRawNewlinesInJsonStrings(s).replace(/,\s*([}\]])/g, '$1')); }
    };

    try {
        return tryObj(cand);
    } catch {
        const a = cand.indexOf('{');
        const b = cand.lastIndexOf('}');
        if (a >= 0 && b > a) {
            try { return tryObj(cand.slice(a, b + 1)); } catch { return null; }
        }
        return null;
    }
}

export function parseHelperPromptResponse(rawText, jsonField = 'universal_prompt', nameField = 'suggested_name') {
    const stripped = stripReasoningBlocks(rawText);
    const tagPrompt = extractTagValue(stripped, 'PA_PROMPT');
    const tagName = extractTagValue(stripped, 'PA_NAME');
    if (tagPrompt) {
        return { prompt: tagPrompt, name: tagName };
    }
    const parsed = parseResilientJsonObject(stripped);
    if (parsed && typeof parsed === 'object') {
        const p = String(parsed[jsonField] || parsed.universal_prompt || parsed.addon_prompt || parsed.prompt || '').trim();
        const n = String(parsed[nameField] || parsed.suggested_name || parsed.suggested_button_name || parsed.name || '').trim();
        if (p) return { prompt: p, name: n };
    }
    const cleanPlain = stripped
        .replace(/^\[\[PA_[A-Z_]+\]\]/gim, '')
        .replace(/\[\[\/PA_[A-Z_]+\]\]$/gim, '')
        .trim();
    return { prompt: cleanPlain, name: tagName };
}

export function parseSlotRefineResponse(rawText, fallbackCaption = '') {
    const stripped = stripReasoningBlocks(rawText);
    const tagPrompt = extractTagValue(stripped, 'PA_PROMPT');
    const tagCaption = extractTagValue(stripped, 'PA_CAPTION');
    if (tagPrompt) {
        return {
            revised_visual_prompt: tagPrompt,
            caption: tagCaption || fallbackCaption,
        };
    }
    const parsed = parseResilientJsonObject(stripped);
    if (parsed && typeof parsed === 'object' && (parsed.revised_visual_prompt || parsed.visual_prompt || parsed.prompt)) {
        return {
            revised_visual_prompt: String(parsed.revised_visual_prompt || parsed.visual_prompt || parsed.prompt).trim(),
            caption: String(parsed.caption || fallbackCaption).trim(),
        };
    }
    return {
        revised_visual_prompt: stripped,
        caption: tagCaption || fallbackCaption,
    };
}

const VALID_AI_ASPECT_RATIOS = new Set([
    '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9',
    '2:1', '1:2', '19.5:9', '9:19.5', '20:9', '9:20', '4:1', '1:4', '8:1', '1:8',
]);

export function normalizeFrameCharactersPresence(rawVal = '', visualPrompt = '') {
    const p = String(visualPrompt || '');
    if (/CHARACTERS\s+IN\s+THE\s+IMAGE\s*:\s*no\b|\bno\s+(?:humans|characters|people)\s+in\s+frame\b|\buninhabited\s+view\b/i.test(p)) {
        return 'none';
    }
    const v = String(rawVal || '').trim().toLowerCase();
    if (!v) return 'auto';
    if (v === 'none' || v === 'no' || v === 'false' || v === '0' || v.includes('uninhabited') || v.includes('no_char')) return 'none';
    if (v === 'char_only' || v === 'char' || v === 'character' || v === 'npc') return 'char_only';
    if (v === 'user_only' || v === 'user' || v === 'persona' || v === 'player') return 'user_only';
    if (v === 'both' || v === 'yes' || v === 'true' || v === 'all') return 'both';
    return 'auto';
}

export function normalizeAiAspectRatioChoice(rawVal = '') {
    const m = String(rawVal || '').trim().match(/\b(19\.5:9|9:19\.5|20:9|9:20|21:9|16:9|9:16|5:4|4:5|4:3|3:4|3:2|2:3|2:1|1:2|4:1|1:4|8:1|1:8|1:1)\b/);
    if (!m) return '';
    return VALID_AI_ASPECT_RATIOS.has(m[1]) ? m[1] : '';
}

export function parseResilientBatchJson(rawText, fallbackCount = 1) {
    const stripped = stripReasoningBlocks(rawText);
    if (!stripped) {
        throw new Error('Текстовая модель вернула пустой ответ.');
    }

    // 1. Native lightweight Preset Tag Parser ([[PA_TITLE]], [[PA_NOTE]], [[PA_ART]]...[[/PA_ART]])
    const tagArtBlocks = extractAllTagBlocks(stripped, 'PA_ART');
    const singleTagPrompt = tagArtBlocks.length === 0 ? extractTagValue(stripped, 'PA_PROMPT') : '';
    if (tagArtBlocks.length > 0 || singleTagPrompt) {
        const titleFromTag = extractTagValue(stripped, 'PA_TITLE');
        const noteFromTag = extractTagValue(stripped, 'PA_NOTE');
        const layoutFromTag = extractTagValue(stripped, 'PA_LAYOUT');

        const rawBlocks = tagArtBlocks.length > 0 ? tagArtBlocks : [stripped];
        const tagArtworks = rawBlocks
            .map((blk, idx) => {
                const prm = extractTagValue(blk, 'PA_PROMPT') || (tagArtBlocks.length > 0 ? blk.replace(/\[\[PA_[A-Z_]+\]\][\s\S]*?\[\[\/PA_[A-Z_]+\]\]/gi, '').trim() : singleTagPrompt);
                const charsRaw = extractTagValue(blk, 'PA_CHARS');
                const aspRaw = extractTagValue(blk, 'PA_ASPECT');
                return {
                    caption: extractTagValue(blk, 'PA_CAPTION') || titleFromTag || `Кадр ${idx + 1}`,
                    story_caption: extractTagValue(blk, 'PA_STORY'),
                    visual_prompt: prm,
                    characters_in_frame: normalizeFrameCharactersPresence(charsRaw, prm),
                    aspect_ratio: normalizeAiAspectRatioChoice(aspRaw),
                };
            })
            .filter((x) => Boolean(x.visual_prompt))
            .slice(0, Math.max(8, Number(fallbackCount) || 1));

        if (tagArtworks.length > 0) {
            const combinedStories = tagArtworks.map((a) => a.story_caption).filter(Boolean).join('\n\n');
            return {
                overall_title: titleFromTag || tagArtworks[0].caption || 'Арт сцены',
                hidden_description: noteFromTag || combinedStories || '',
                layout_signature: layoutFromTag,
                artworks: tagArtworks,
            };
        }
    }

    // 2. JSON Schema mode parser
    const parsed = parseResilientJsonObject(stripped);
    if (!parsed || typeof parsed !== 'object') {
        return {
            overall_title: 'Иллюстрация сцены',
            hidden_description: '',
            layout_signature: '',
            artworks: [{
                caption: 'Арт сцены',
                story_caption: '',
                visual_prompt: stripped,
                characters_in_frame: normalizeFrameCharactersPresence('', stripped),
                aspect_ratio: '',
            }],
        };
    }

    let list = Array.isArray(parsed.artworks) ? parsed.artworks : (Array.isArray(parsed.items) ? parsed.items : []);
    if (list.length === 0 && (parsed.visual_prompt || parsed.image_prompt || parsed.prompt)) {
        list = [{
            caption: parsed.title || parsed.overall_title || 'Арт сцены',
            story_caption: parsed.story_caption || parsed.story || '',
            visual_prompt: parsed.visual_prompt || parsed.image_prompt || parsed.prompt,
            characters_in_frame: parsed.characters_in_frame || '',
            aspect_ratio: parsed.aspect_ratio || '',
        }];
    }

    const cleanArtworks = list
        .map((x, idx) => {
            const vPrm = String(x?.visual_prompt || x?.image_prompt || x?.prompt || '').trim();
            return {
                caption: String(x?.caption || x?.title || `Кадр ${idx + 1}`).trim(),
                story_caption: String(x?.story_caption || x?.story || x?.narrative || x?.dialogue || '').trim(),
                visual_prompt: vPrm,
                characters_in_frame: normalizeFrameCharactersPresence(x?.characters_in_frame || x?.has_characters, vPrm),
                aspect_ratio: normalizeAiAspectRatioChoice(x?.aspect_ratio || x?.aspectRatio),
            };
        })
        .filter((x) => Boolean(x.visual_prompt))
        .slice(0, Math.max(8, Number(fallbackCount) || 1));

    if (cleanArtworks.length === 0) {
        throw new Error('ИИ не вернул визуальный промпт. Откройте Инспектор для проверки ответа.');
    }

    const explicitHidden = String(
        parsed.hidden_description
        || parsed.story_description
        || parsed.scene_description
        || parsed.narrative
        || parsed.description
        || parsed.context_note
        || parsed.summary
        || '',
    ).trim();
    const fallbackFromStories = cleanArtworks.map((a) => a.story_caption).filter(Boolean).join('\n\n').trim();

    return {
        overall_title: String(parsed.overall_title || parsed.title || cleanArtworks[0].caption || 'Арт сцены').trim(),
        hidden_description: explicitHidden || fallbackFromStories,
        layout_signature: String(parsed.layout_signature || '').trim(),
        artworks: cleanArtworks,
    };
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
            body: JSON.stringify({ image: rawBase64, format, ch_name: safeChar, filename }),
        });
        if (res.ok) {
            const json = await res.json();
            if (json?.path) {
                return json.path.startsWith('/') || json.path.startsWith('http') ? json.path : `/${json.path}`;
            }
        }
    } catch {}
    return dataUrl;
}

function extractMatchProbes(rawMes) {
    const clean = cleanHangulAndHtml(rawMes)
        .replace(/<details[\s\S]*?<\/details>/gi, '')
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    if (!clean) return [];
    const probes = [];
    if (clean.length >= 20) {
        const mid = Math.max(0, Math.floor(clean.length / 2) - 12);
        probes.push(clean.slice(mid, mid + 24));
        probes.push(clean.slice(-24));
        probes.push(clean.slice(0, 24));
    } else {
        probes.push(clean);
    }
    return probes.filter((p) => p.length >= 6);
}

function getOutMsgText(cand) {
    if (typeof cand?.content === 'string') return cand.content;
    if (Array.isArray(cand?.content)) return cand.content.map((p) => p?.text || '').join('');
    return '';
}

/**
 * 4 Honest Chat Context Modes (prefill-safe & regex-safe message matching!):
 * - 'none' (4. Ничего не отправляется — 0% миграции в чат)
 * - 'art_only' (1. Только сам Арт интегрирован в чат)
 * - 'text_only' (2. Только скрытое описание Арта — проверяется в Альбоме)
 * - 'both' (3. И то и другое: Арт + скрытое описание)
 */
export async function injectArtbookIntoOutgoingPrompt(outgoingChatArray, stChatArray, { resolveImageDataUrl } = {}) {
    if (internalRunning) return;
    if (!Array.isArray(outgoingChatArray) || !Array.isArray(stChatArray)) return;

    const stAssistantList = [];
    let lastRealMsgIsUser = false;
    for (let i = 0; i < stChatArray.length; i++) {
        const m = stChatArray[i];
        if (!m || m.is_system) continue;
        lastRealMsgIsUser = Boolean(m.is_user);
        if (!m.is_user) stAssistantList.push(m);
    }
    if (stAssistantList.length === 0) return;

    // Exclude trailing assistant prefill (e.g. SUGAR RUSH '<SYSTEM_NOTE>\n') that follows the last user message!
    let searchEndBound = outgoingChatArray.length - 1;
    if (lastRealMsgIsUser) {
        for (let i = outgoingChatArray.length - 1; i >= 0; i--) {
            if (outgoingChatArray[i]?.role === 'user') {
                searchEndBound = i - 1;
                break;
            }
        }
    }

    const outAssistantIndices = [];
    for (let i = 0; i <= searchEndBound; i++) {
        if (outgoingChatArray[i]?.role === 'assistant') outAssistantIndices.push(i);
    }
    if (outAssistantIndices.length === 0) return;

    const fetcher = typeof resolveImageDataUrl === 'function'
        ? resolveImageDataUrl
        : async (u) => (u.startsWith('data:image/') ? u : await urlToDataUrl(u));

    const usedOutSet = new Set();

    for (let sPtr = stAssistantList.length - 1; sPtr >= 0; sPtr--) {
        const msg = stAssistantList[sPtr];
        const groups = Array.isArray(msg?.extra?.pocket_artbook?.groups) ? msg.extra.pocket_artbook.groups : [];
        const activeGroups = groups.filter((g) => g && g.contextMode && g.contextMode !== 'none');
        if (activeGroups.length === 0) continue;

        const distFromEnd = (stAssistantList.length - 1) - sPtr;
        const expectedPosInOut = (outAssistantIndices.length - 1) - distFromEnd;
        const probes = extractMatchProbes(msg.mes || '');

        let matchedOutIdx = -1;
        if (probes.length > 0) {
            for (let o = outAssistantIndices.length - 1; o >= 0; o--) {
                const realIdx = outAssistantIndices[o];
                if (usedOutSet.has(realIdx)) continue;
                const candTxt = getOutMsgText(outgoingChatArray[realIdx]).replace(/\s+/g, ' ');
                if (candTxt && probes.some((pr) => candTxt.includes(pr))) {
                    matchedOutIdx = realIdx;
                    break;
                }
            }
        }
        // Safe positional fallback if user has heavy outgoing regexes that transformed text completely
        if (matchedOutIdx === -1 && expectedPosInOut >= 0 && expectedPosInOut < outAssistantIndices.length) {
            const fallbackIdx = outAssistantIndices[expectedPosInOut];
            if (!usedOutSet.has(fallbackIdx)) matchedOutIdx = fallbackIdx;
        }
        if (matchedOutIdx === -1) continue;
        usedOutSet.add(matchedOutIdx);

        const targetOutMsg = outgoingChatArray[matchedOutIdx];

        const textAdditions = [];
        const imageDataUrls = [];

        for (const g of activeGroups) {
            const mode = g.contextMode === 'text' ? 'text_only' : g.contextMode;
            const sendText = mode === 'text_only' || mode === 'both';
            const sendArt = mode === 'art_only' || mode === 'both';

            if (sendText) {
                const fallbackStories = Array.isArray(g.images)
                    ? g.images.map((im) => String(im?.storyCaption || '').trim()).filter(Boolean).join('\n\n')
                    : '';
                const note = String(g.hiddenDescription || g.contextNote || fallbackStories || '').trim();
                if (note) {
                    const prefix = g.sceneScope === 'new_scene'
                        ? `[РАЗВИТИЕ СЮЖЕТА (${g.title || 'Событие'})]`
                        : `[Скрытое описание арта (${g.title || 'Арт'})]`;
                    textAdditions.push(`${prefix}: ${note}`);
                }
            }
            if (sendArt && Array.isArray(g.images)) {
                for (const im of g.images) {
                    if (!im?.url) continue;
                    try {
                        const dUrl = await fetcher(im.url);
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
                const tp = targetOutMsg.content.find((p) => p?.type === 'text');
                if (tp) tp.text = `${tp.text || ''}${appendix}`;
                else targetOutMsg.content.push({ type: 'text', text: appendix.trim() });
            }
        } else {
            const parts = [];
            if (typeof targetOutMsg.content === 'string') {
                parts.push({ type: 'text', text: `${targetOutMsg.content}${appendix}` });
            } else if (Array.isArray(targetOutMsg.content)) {
                let added = false;
                for (const p of targetOutMsg.content) {
                    if (p?.type === 'text' && !added) {
                        parts.push({ ...p, text: `${p.text || ''}${appendix}` });
                        added = true;
                    } else {
                        parts.push(p);
                    }
                }
                if (!added && appendix) parts.push({ type: 'text', text: appendix.trim() });
            }
            for (const dUrl of imageDataUrls) {
                parts.push({ type: 'image_url', image_url: { url: dUrl } });
            }
            targetOutMsg.content = parts;
        }
    }
}
