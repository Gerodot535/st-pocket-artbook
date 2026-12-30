import { STYLE_ONLY_REF_INSTRUCTION } from './pa_prompts.js?v=1.9.4-beta-my921su5';
import { matchSillyImagesReferencesByText } from './pab_art_engine.js?v=1.9.4-beta-my921su5';
// Pocket Artbook v1.5.0-beta — Clean Chat History Slice, SillyImages Chat Art Discovery, Preset-Safe Outgoing Memory & Zero-Bloat Storage
// Strict rules: zero emojis in code, zero duplicate character definitions in chat history when preset carries <DATABASE>.

import { getTavernContext, urlToDataUrl, lastRequestDiagnostics } from './pab_core_utils.js?v=1.9.4-beta-my921su5';
import { presetCarriesCharacterDefinitions } from './pab_llm_runner.js?v=1.9.4-beta-my921su5';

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
function buildCombinedGroupNarrativeNote(g) {
    const baseNote = String(g?.hiddenDescription || g?.contextNote || '').trim();
    const stories = Array.isArray(g?.images)
        ? g.images.map((im) => String(im?.storyCaption || '').trim()).filter(Boolean).join('\n\n').trim()
        : '';
    if (baseNote && stories && !baseNote.includes(stories) && !stories.includes(baseNote)) {
        return `${baseNote}\n\n${stories}`;
    }
    return stories || baseNote;
}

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

    const isAllMessages = messageCount === 'all' || messageCount === -1 || messageCount === '-1';
    const isZeroMessages = !isAllMessages && (messageCount === 0 || messageCount === '0');

    if (chat.length > 0 && !isZeroMessages) {
        const endIdx = (mesId !== null && mesId !== undefined && chat[Number(mesId)]) ? Number(mesId) : chat.length - 1;
        const numReq = Number(messageCount);
        const exactCount = isAllMessages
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
                    const note = buildCombinedGroupNarrativeNote(g);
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
    const src = String(text || '');
    const closedRe = new RegExp(`\\[\\[${tagName}(?:[_\\s-]*\\d+)?\\]\\]([\\s\\S]*?)\\[\\[\\/${tagName}(?:[_\\s-]*\\d+)?\\]\\]`, 'i');
    const m = src.match(closedRe);
    if (m) return m[1].trim();

    // Resilient fallback if output hit max_tokens or model omitted closing tag before next [[PA_...]] tag
    const openRe = new RegExp(`\\[\\[${tagName}(?:[_\\s-]*\\d+)?\\]\\]([\\s\\S]*?)(?=\\[\\[\\/?PA_[A-Z_0-9\\s-]+\\]\\]|$)`, 'i');
    const mOpen = src.match(openRe);
    return mOpen ? mOpen[1].trim() : '';
}

function extractAllTagBlocks(text, tagName) {
    const re = new RegExp(`\\[\\[${tagName}(?:[_\\s-]*\\d+)?\\]\\]([\\s\\S]*?)\\[\\[\\/${tagName}(?:[_\\s-]*\\d+)?\\]\\]`, 'gi');
    const out = [];
    let m;
    const src = String(text || '');
    while ((m = re.exec(src)) !== null) {
        if (m[1] && m[1].trim()) out.push(m[1].trim());
    }
    return out;
}

function extractResilientArtTagBlocks(text) {
    const src = String(text || '');
    // Split on every opening [[PA_ART]] / [[PA_ART 1]] / [[PA_ART_1]] so an unclosed tag never merges two frames into one!
    const openRe = /\[\[PA_ART(?:[_\s-]*\d+)?\]\]/gi;
    const starts = [];
    let m;
    while ((m = openRe.exec(src)) !== null) {
        starts.push({ start: m.index + m[0].length, tagStart: m.index });
    }
    const rawSlices = [];
    if (starts.length > 0) {
        for (let i = 0; i < starts.length; i++) {
            const sliceEnd = (i + 1 < starts.length) ? starts[i + 1].tagStart : src.length;
            let chunk = src.slice(starts[i].start, sliceEnd);
            const closeIdx = chunk.search(/\[\[\/PA_ART(?:[_\s-]*\d+)?\]\]/i);
            if (closeIdx >= 0) chunk = chunk.slice(0, closeIdx);
            chunk = chunk.trim();
            if (chunk) rawSlices.push(chunk);
        }
    } else {
        // Fallback: model emitted multiple [[PA_PROMPT]] tags directly without [[PA_ART]] wrappers.
        // Split right after each closing [[/PA_PROMPT]] (or before next frame metadata) so preceding [[PA_CAPTION]] stays attached to its own prompt!
        const pCloseRe = /\[\[\/PA_PROMPT(?:[_\s-]*\d+)?\]\]/gi;
        const closeEnds = [];
        while ((m = pCloseRe.exec(src)) !== null) {
            closeEnds.push(m.index + m[0].length);
        }
        if (closeEnds.length > 1) {
            let prevEnd = 0;
            for (let i = 0; i < closeEnds.length; i++) {
                const segEnd = (i + 1 < closeEnds.length) ? closeEnds[i] : src.length;
                const chunk = src.slice(prevEnd, segEnd).trim();
                prevEnd = closeEnds[i];
                if (chunk && /\[\[PA_PROMPT/i.test(chunk)) rawSlices.push(chunk);
            }
            if (rawSlices.length > 0) return rawSlices;
        }
        const pOpenRe = /\[\[PA_PROMPT(?:[_\s-]*\d+)?\]\]/gi;
        const pStarts = [];
        while ((m = pOpenRe.exec(src)) !== null) {
            pStarts.push(m.index);
        }
        const promptChunks = [];
        if (pStarts.length > 1) {
            for (let i = 0; i < pStarts.length; i++) {
                const segEnd = (i + 1 < pStarts.length) ? pStarts[i + 1] : src.length;
                const chunk = (i === 0 ? src.slice(0, segEnd) : src.slice(pStarts[i], segEnd)).trim();
                if (chunk) promptChunks.push(chunk);
            }
            return promptChunks;
        }
    }

    // Also unpack if a single [[PA_ART]] block accidentally wrapped multiple [[PA_PROMPT]] tags
    const expanded = [];
    for (const blk of rawSlices) {
        const promptsInBlk = extractAllTagBlocks(blk, 'PA_PROMPT');
        if (promptsInBlk.length > 1) {
            const captions = extractAllTagBlocks(blk, 'PA_CAPTION');
            const stories = extractAllTagBlocks(blk, 'PA_STORY');
            const chars = extractAllTagBlocks(blk, 'PA_CHARS');
            const aspects = extractAllTagBlocks(blk, 'PA_ASPECT');
            for (let j = 0; j < promptsInBlk.length; j++) {
                expanded.push([
                    captions[j] ? `[[PA_CAPTION]]${captions[j]}[[/PA_CAPTION]]` : '',
                    chars[j] ? `[[PA_CHARS]]${chars[j]}[[/PA_CHARS]]` : '',
                    aspects[j] ? `[[PA_ASPECT]]${aspects[j]}[[/PA_ASPECT]]` : '',
                    stories[j] ? `[[PA_STORY]]${stories[j]}[[/PA_STORY]]` : '',
                    `[[PA_PROMPT]]${promptsInBlk[j]}[[/PA_PROMPT]]`,
                ].filter(Boolean).join('\n'));
            }
        } else {
            expanded.push(blk);
        }
    }
    return expanded;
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
    const pixelSize = String(rawVal || '').trim().match(/\b([1-9]\d{1,5}x[1-9]\d{1,5})\b/i);
    if (pixelSize) return pixelSize[1].toLowerCase();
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
    const tagArtBlocks = extractResilientArtTagBlocks(stripped);
    const singleTagPrompt = tagArtBlocks.length === 0 ? extractTagValue(stripped, 'PA_PROMPT') : '';
    const maxSlots = Math.max(12, Number(fallbackCount) || 1);
    if (tagArtBlocks.length > 0 || singleTagPrompt) {
        const titleFromTag = extractTagValue(stripped, 'PA_TITLE');
        const categoryFromTag = extractTagValue(stripped, 'PA_CATEGORY');
        const noteFromTag = extractTagValue(stripped, 'PA_NOTE');
        const layoutFromTag = extractTagValue(stripped, 'PA_LAYOUT');

        const rawBlocks = tagArtBlocks.length > 0 ? tagArtBlocks : [stripped];
        const tagArtworks = rawBlocks
            .map((blk, idx) => {
                const prm = extractTagValue(blk, 'PA_PROMPT') || (tagArtBlocks.length > 0 ? blk.replace(/\[\[PA_[A-Z_0-9\s-]+\]\][\s\S]*?\[\[\/PA_[A-Z_0-9\s-]+\]\]/gi, '').trim() : singleTagPrompt);
                const charsRaw = extractTagValue(blk, 'PA_CHARS');
                const aspRaw = extractTagValue(blk, 'PA_ASPECT');
                const negRaw = extractTagValue(blk, 'PA_NEG') || extractTagValue(blk, 'PA_NEGATIVE');
                return {
                    caption: extractTagValue(blk, 'PA_CAPTION') || titleFromTag || `Кадр ${idx + 1}`,
                    story_caption: extractTagValue(blk, 'PA_STORY'),
                    visual_prompt: prm,
                    negative_prompt: String(negRaw || '').trim(),
                    characters_in_frame: normalizeFrameCharactersPresence(charsRaw, prm),
                    aspect_ratio: normalizeAiAspectRatioChoice(aspRaw),
                };
            })
            .filter((x) => Boolean(x.visual_prompt))
            .slice(0, maxSlots);

        if (tagArtworks.length > 0) {
            const combinedStories = tagArtworks.map((a) => a.story_caption).filter(Boolean).join('\n\n');
            return {
                overall_title: titleFromTag || tagArtworks[0].caption || 'Арт сцены',
                context_category: String(categoryFromTag || '').trim(),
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
            negative_prompt: parsed.negative_prompt || parsed.negativePrompt || '',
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
                negative_prompt: String(x?.negative_prompt || x?.negativePrompt || '').trim(),
                characters_in_frame: normalizeFrameCharactersPresence(x?.characters_in_frame || x?.has_characters, vPrm),
                aspect_ratio: normalizeAiAspectRatioChoice(x?.aspect_ratio || x?.aspectRatio),
            };
        })
        .filter((x) => Boolean(x.visual_prompt))
        .slice(0, maxSlots);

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
        context_category: String(parsed.context_category || parsed.category || '').trim(),
        hidden_description: explicitHidden || fallbackFromStories,
        layout_signature: String(parsed.layout_signature || '').trim(),
        artworks: cleanArtworks,
    };
}

export const ALBUM_VAULT_FILENAME = 'pocket_artbook_album_v1.json';
export const DEFAULT_ALBUM_VAULT_PATH = `/user/files/${ALBUM_VAULT_FILENAME}`;
const INLINE_IMAGE_DIET_THRESHOLD = 512;

export function compactArtRefKey(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    if (s.startsWith('data:') || s.length > 260) {
        let h1 = 0x811c9dc5;
        let h2 = 0x811c9dc5;
        const step = Math.max(1, Math.floor(s.length / 256));
        for (let i = 0; i < s.length; i += step) {
            h1 ^= s.charCodeAt(i);
            h1 = Math.imul(h1, 0x01000193) >>> 0;
        }
        const tailStart = Math.max(0, s.length - 128);
        for (let j = tailStart; j < s.length; j++) {
            h2 ^= s.charCodeAt(j);
            h2 = Math.imul(h2, 0x01000193) >>> 0;
        }
        return `inline_ref:${s.length}:${h1.toString(36)}_${h2.toString(36)}`;
    }
    return s;
}

async function transcodeDataUrlFullResWebpForHostLimit(dataUrl) {
    if (typeof document === 'undefined' || typeof Image === 'undefined') return null;
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            try {
                const w = Math.max(1, img.naturalWidth || img.width || 1);
                const h = Math.max(1, img.naturalHeight || img.height || 1);
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const g = canvas.getContext('2d');
                if (!g) return resolve(null);
                g.drawImage(img, 0, 0, w, h);
                const webpUrl = canvas.toDataURL('image/webp', 0.98);
                if (!webpUrl || !webpUrl.startsWith('data:image/webp;base64,')) return resolve(null);
                const rawB64 = webpUrl.split(',')[1] || '';
                resolve(rawB64 ? { rawBase64: rawB64, format: 'webp' } : null);
            } catch {
                resolve(null);
            }
        };
        img.onerror = () => resolve(null);
        img.src = dataUrl;
    });
}

async function tryUploadImagePayloadOnce(ctx, { rawBase64, format, safeChar, filename }) {
    const headers = typeof ctx?.getRequestHeaders === 'function'
        ? ctx.getRequestHeaders()
        : { 'Content-Type': 'application/json' };
    const upAbort = new AbortController();
    const upTimer = setTimeout(() => { try { upAbort.abort(); } catch {} }, 35000);
    try {
        const res = await fetch('/api/images/upload', {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({ image: rawBase64, format, ch_name: safeChar, filename }),
            signal: upAbort.signal,
        });
        if (res.ok) {
            const json = await res.json();
            if (json?.path) {
                const p = String(json.path);
                return { ok: true, status: res.status, path: p.startsWith('/') || p.startsWith('http') ? p : `/${p}` };
            }
        }
        return { ok: false, status: res.status, path: '' };
    } catch {
        return { ok: false, status: 0, path: '' };
    } finally {
        clearTimeout(upTimer);
    }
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

    const retryDelays = [0, 650, 1500];
    let sawPayloadTooLarge = false;
    for (let attempt = 0; attempt < retryDelays.length; attempt++) {
        if (retryDelays[attempt] > 0) {
            await new Promise((r) => setTimeout(r, retryDelays[attempt]));
        }
        const res = await tryUploadImagePayloadOnce(ctx, { rawBase64, format, safeChar, filename });
        if (res.ok && res.path) return res.path;
        if (res.status === 413) {
            sawPayloadTooLarge = true;
            break;
        }
        if (res.status >= 400 && res.status < 500 && res.status !== 403 && res.status !== 408 && res.status !== 429) {
            break;
        }
    }

    // Strictly when a cloud host reverse-proxy rejects a huge uncompressed PNG with HTTP 413,
    // re-upload at 100% original pixel resolution in lossless-grade WebP (0.98) so it saves as a real server file!
    if (sawPayloadTooLarge && format !== 'webp') {
        const fallback = await transcodeDataUrlFullResWebpForHostLimit(dataUrl);
        if (fallback?.rawBase64) {
            const resWebp = await tryUploadImagePayloadOnce(ctx, {
                rawBase64: fallback.rawBase64,
                format: 'webp',
                safeChar,
                filename,
            });
            if (resWebp.ok && resWebp.path) return resWebp.path;
        }
    }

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
                const note = buildCombinedGroupNarrativeNote(g);
                if (note) {
                    const customCat = String(g.contextCategory || '').trim();
                    const cleanTitle = String(g.title || '').trim();
                    let prefix;
                    if (customCat) {
                        prefix = (cleanTitle && cleanTitle.toLowerCase() !== customCat.toLowerCase())
                            ? `[${customCat} (${cleanTitle})]`
                            : `[${customCat}]`;
                    } else if (g.sceneScope === 'new_scene') {
                        prefix = `[РАЗВИТИЕ СЮЖЕТА (${cleanTitle || 'Событие'})]`;
                    } else {
                        prefix = `[${cleanTitle || 'Контекст истории'}]`;
                    }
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

export function sanitizeGroupRecordForSettingsDiet(g) {
    if (!g || typeof g !== 'object') return g;
    return {
        ...g,
        hiddenDescription: String(g.hiddenDescription || '').slice(0, 2600),
        images: Array.isArray(g.images) ? g.images.map((im) => {
            const cleanIm = {
                url: im?.url || '',
                caption: String(im?.caption || '').slice(0, 180),
                resolvedAspect: String(im?.resolvedAspect || ''),
                aspectRatio: String(im?.aspectRatio || ''),
                charsInFrame: String(im?.charsInFrame || 'auto'),
                blockAutoContinuity: Boolean(im?.blockAutoContinuity),
                sentAsRefCount: Number(im?.sentAsRefCount) || 0,
                storyCaption: String(im?.storyCaption || '').slice(0, 1800),
                prompt: String(im?.prompt || '').slice(0, 3200),
                matchContext: String(im?.matchContext || '').slice(0, 220),
                error: String(im?.error || '').slice(0, 320),
            };
            if (im?.negativePrompt) cleanIm.negativePrompt = String(im.negativePrompt).slice(0, 1200);
            if (im?.hiddenSlotDesc) cleanIm.hiddenSlotDesc = String(im.hiddenSlotDesc).slice(0, 1800);
            if (im?.styleIdOverride !== undefined) cleanIm.styleIdOverride = String(im.styleIdOverride).slice(0, 160);
            if (im?.customStyleOverride !== undefined) cleanIm.customStyleOverride = String(im.customStyleOverride).slice(0, 1200);
            return cleanIm;
        }) : [],
    };
}

export function isEligibleForComicAutoContinuity(g, root = null) {
    if (!g || g.allowCharacters === false) return false;
    const k = String(g.kind || '');
    if (k === 'comic' || k === 'scene' || k === 'portrait' || k === 'character' || k === 'sillyimages_import') return true;
    if (k === 'item' || k === 'map' || k === 'location') return false;
    if (g.isComic) return true;
    if (k.startsWith('custom:')) {
        const cb = (root?.customButtons || []).find((x) => x.id === k.slice(7));
        return Boolean(cb && cb.allowCharacters !== false && ['comic', 'scene', 'concept'].includes(cb.buttonType));
    }
    return false;
}

export function findLatestChatArtForComicContinuity(beforeMesId = null, root = null) {
    const ctx = getTavernContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    const safeRoot = root || {};
    const consumedSet = new Set(Array.isArray(safeRoot.consumedAutoRefUrls) ? safeRoot.consumedAutoRefUrls : []);
    const isConsumed = (u) => consumedSet.has(u) || consumedSet.has(compactArtRefKey(u));
    const startIdx = beforeMesId !== null && beforeMesId !== undefined ? Math.min(Number(beforeMesId), chat.length - 1) : chat.length - 1;
    let bestPaHit = null;
    for (let i = startIdx; i >= 0; i--) {
        const gs = chat[i]?.extra?.pocket_artbook?.groups;
        if (!Array.isArray(gs) || gs.length === 0) continue;
        for (let gIdx = gs.length - 1; gIdx >= 0; gIdx--) {
            if (!isEligibleForComicAutoContinuity(gs[gIdx], safeRoot)) continue;
            const imgs = gs[gIdx]?.images || [];
            for (let sIdx = imgs.length - 1; sIdx >= 0; sIdx--) {
                const u = imgs[sIdx]?.url;
                if (u && !imgs[sIdx]?.blockAutoContinuity && !(Number(imgs[sIdx]?.sentAsRefCount) >= 1) && !isConsumed(u)) {
                    bestPaHit = { mesId: i, groupId: gs[gIdx].id, slotIdx: sIdx, url: u, label: gs[gIdx].title || 'Прошлый арт сцены', sourceTag: 'Авто-связка комикса' };
                    break;
                }
            }
            if (bestPaHit) break;
        }
        if (bestPaHit) break;
    }
    const siChatHits = extractSillyImagesFromChat(chat, startIdx).filter((h) => h?.url && !isConsumed(h.url));
    const latestSi = siChatHits.length > 0 ? siChatHits[siChatHits.length - 1] : null;
    if (latestSi && (!bestPaHit || latestSi.mesId > bestPaHit.mesId)) {
        return { url: latestSi.url, label: 'Арт из чата (SillyImages)', sourceTag: 'Авто-преемственность из SillyImages' };
    }
    return bestPaHit;
}

export function isArtUrlBlockedByUser(url, root = null) {
    if (!url) return false;
    const chat = Array.isArray(getTavernContext()?.chat) ? getTavernContext().chat : [];
    for (const m of chat) {
        for (const g of (m?.extra?.pocket_artbook?.groups || [])) {
            if ((g?.images || []).some((im) => im?.url === url && im.blockAutoContinuity)) return true;
        }
    }
    for (const g of (root?.albumIndex || [])) {
        if ((g?.images || []).some((im) => im?.url === url && im.blockAutoContinuity)) return true;
    }
    return false;
}

const pinnedInlineRescueMap = new Map();

export function resolvePinnedArtUrl(rawUrl) {
    const s = String(rawUrl || '');
    if (s.startsWith('mem_pin:') && pinnedInlineRescueMap.has(s)) {
        return pinnedInlineRescueMap.get(s) || '';
    }
    return s;
}

export function buildContextArtsPayloadForSlot(root, profileCfg, group, slotIdx) {
    if (group?.allowCharacters === false) return [];
    const meta = getActiveSessionMeta();
    const out = (root?.pinnedContextArts || [])
        .map((p) => (p ? { ...p, resolvedUrl: resolvePinnedArtUrl(p.url) } : null))
        .filter((p) => p?.resolvedUrl && (!p.chatId || !meta.chatId || p.chatId === meta.chatId) && (p.remainingUses === -1 || Number(p.remainingUses) > 0))
        .map((p) => ({
            url: p.resolvedUrl,
            label: p.title || 'Выбранный арт чата',
            sourceTag: p.remainingUses === -1 ? 'В Арт-гене (постоянно)' : `В Арт-гене (осталось: ${p.remainingUses})`,
        }));
    if ((group?.isComic || group?.kind === 'comic') && profileCfg?.comicAutoContinuity === true) {
        if (slotIdx > 0 && group?.images?.[slotIdx - 1]?.url) {
            const prevUrl = group.images[slotIdx - 1].url;
            if (!out.some((x) => x.url === prevUrl)) out.unshift({ url: prevUrl, label: `Предыдущий кадр (#${slotIdx})`, sourceTag: 'Авто-связка кадров комикса' });
        } else if (out.length === 0 && group?.autoPrevChatArt?.url && !isArtUrlBlockedByUser(group.autoPrevChatArt.url, root)) {
            out.push(group.autoPrevChatArt);
        }
    }
    return out;
}

export function resolveEffectiveRefOptions(profileCfg, matchContextStr = '', allowCharacters = true) {
    const explicitNoPeople = allowCharacters === false;
    const extraSiEnabled = profileCfg.useExtraSiRefs !== false && profileCfg.imageRefMode !== 'off';
    let refMode = extraSiEnabled ? (profileCfg.imageRefMode || 'auto_lorebook') : 'off';
    let pickedUids = Array.isArray(profileCfg.pickedRefUids) ? [...profileCfg.pickedRefUids] : [];
    if (explicitNoPeople) {
        if (extraSiEnabled && ((refMode === 'pick_sillyimages' && pickedUids.length > 0) || profileCfg.refInstructionMode === 'style_only')) {
            return { refMode: refMode === 'pick_sillyimages' ? 'pick_sillyimages' : refMode, pickedUids, refOverride: STYLE_ONLY_REF_INSTRUCTION, sendCharAvatarOverride: 'off', sendUserAvatarOverride: 'off' };
        }
        return { refMode: 'off', pickedUids: [], refOverride: '', sendCharAvatarOverride: 'off', sendUserAvatarOverride: 'off' };
    }
    if (refMode === 'auto_plus_picked') {
        const autoHits = matchSillyImagesReferencesByText(profileCfg.imageSource || 'auto', matchContextStr, 40);
        pickedUids = [...new Set([...pickedUids, ...autoHits.map((x) => x.uid)])];
        refMode = pickedUids.length > 0 ? 'pick_sillyimages' : 'auto_lorebook';
    }
    // Always respect the user's own "Send reference instruction" checkbox & text inside SillyImages / fork when characters are allowed!
    return {
        refMode,
        pickedUids,
        refOverride: '',
        sendCharAvatarOverride: profileCfg.sendCharAvatar !== false ? 'on' : 'off',
        sendUserAvatarOverride: profileCfg.sendUserAvatar !== false ? 'on' : 'off',
    };
}

export function resolveDataHideFlags(cfg, allowChars = true) {
    const hideUserDef = !allowChars || cfg.sendUserDef === false;
    const hideCharOnlyDef = !allowChars || cfg.sendCharDef === false;
    const hideScenarioDef = cfg.sendScenarioDef === false;
    const hideLorebooksDef = cfg.sendLorebooksDef === false;
    return { hideUserDef, hideCharOnlyDef, hideScenarioDef, hideLorebooksDef, effectiveHideDefs: hideUserDef && hideCharOnlyDef && hideScenarioDef };
}

export async function copyTextSafe(text) {
    const val = String(text || '');
    if (!val) return false;
    try {
        if (navigator?.clipboard?.writeText) {
            await navigator.clipboard.writeText(val);
            return true;
        }
    } catch {}
    try {
        const ta = document.createElement('textarea');
        ta.value = val;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return Boolean(ok);
    } catch {
        return false;
    }
}

export function getDraftStorageKey(mesId) {
    const meta = getActiveSessionMeta();
    return `pa_ref_draft_v1_${String(meta?.chatId || 'default').slice(0, 80)}_${mesId}`;
}

export function saveRefinementDraft(mesId, text) {
    try {
        const k = getDraftStorageKey(mesId);
        if (String(text || '').trim()) globalThis.localStorage?.setItem(k, String(text));
        else globalThis.localStorage?.removeItem(k);
    } catch {}
}

export function readSavedRefinementDraft(mesId) {
    try {
        return String(globalThis.localStorage?.getItem(getDraftStorageKey(mesId)) || '');
    } catch {
        return '';
    }
}

export function consumePinnedContextArtsAfterSuccessfulBatch(root, onSave = null) {
    const meta = getActiveSessionMeta();
    let changed = false;
    for (const p of (root?.pinnedContextArts || [])) {
        if (!p?.url) continue;
        if (p.chatId && meta.chatId && p.chatId !== meta.chatId) continue;
        if (Number(p.remainingUses) > 0) {
            p.remainingUses -= 1;
            changed = true;
        }
    }
    if (changed) {
        root.pinnedContextArts = (root.pinnedContextArts || []).filter((p) => p.remainingUses === -1 || Number(p.remainingUses) > 0);
        if (typeof onSave === 'function') onSave();
    }
}

export function markConsumedContextArtRefs(extraContextRefs, rootCfg, onSave = null) {
    const sentUrls = new Set((Array.isArray(extraContextRefs) ? extraContextRefs : []).map((r) => r?.url).filter(Boolean));
    if (sentUrls.size === 0 || !rootCfg) return;
    const sentCompactKeys = new Set([...sentUrls].map((u) => compactArtRefKey(u)).filter(Boolean));
    if (!Array.isArray(rootCfg.consumedAutoRefUrls)) rootCfg.consumedAutoRefUrls = [];
    rootCfg.consumedAutoRefUrls = rootCfg.consumedAutoRefUrls.map((u) => compactArtRefKey(u)).filter(Boolean);
    for (const k of sentCompactKeys) {
        if (!rootCfg.consumedAutoRefUrls.includes(k)) rootCfg.consumedAutoRefUrls.push(k);
    }
    if (rootCfg.consumedAutoRefUrls.length > 60) {
        rootCfg.consumedAutoRefUrls.splice(0, rootCfg.consumedAutoRefUrls.length - 60);
    }
    const matchesSent = (u) => Boolean(u && (sentUrls.has(u) || sentCompactKeys.has(compactArtRefKey(u))));
    const chat = Array.isArray(getTavernContext()?.chat) ? getTavernContext().chat : [];
    for (const m of chat) {
        for (const g of (m?.extra?.pocket_artbook?.groups || [])) {
            for (const im of (g?.images || [])) {
                if (matchesSent(im?.url)) im.sentAsRefCount = (Number(im.sentAsRefCount) || 0) + 1;
            }
        }
    }
    for (const g of (rootCfg.albumIndex || [])) {
        for (const im of (g?.images || [])) {
            if (matchesSent(im?.url)) im.sentAsRefCount = (Number(im.sentAsRefCount) || 0) + 1;
        }
    }
    if (typeof onSave === 'function') onSave();
    void lastRequestDiagnostics;
}

export async function syncAlbumAndChatGroup(root, groupId, updater, saveRootFn, saveChatFn) {
    let touched = false;
    const hitAlb = (root?.albumIndex || []).find((g) => g.id === groupId);
    if (hitAlb) { updater(hitAlb); touched = true; }
    const chat = Array.isArray(getTavernContext()?.chat) ? getTavernContext().chat : [];
    for (const m of chat) {
        const hitChat = (m?.extra?.pocket_artbook?.groups || []).find((g) => g.id === groupId);
        if (hitChat) { updater(hitChat); touched = true; }
    }
    if (touched) {
        if (typeof saveRootFn === 'function') saveRootFn();
        if (typeof saveChatFn === 'function') await saveChatFn();
    }
}

export async function deleteGroupEverywhere(root, groupId, saveRootFn, saveChatFn) {
    if (root && Array.isArray(root.albumIndex)) {
        root.albumIndex = root.albumIndex.filter((g) => g.id !== groupId);
    }
    const chat = Array.isArray(getTavernContext()?.chat) ? getTavernContext().chat : [];
    for (const m of chat) {
        const box = m?.extra?.pocket_artbook;
        if (Array.isArray(box?.groups)) {
            box.groups = box.groups.filter((g) => g.id !== groupId);
            box.activeIndex = Math.max(0, Math.min(box.activeIndex || 0, Math.max(0, box.groups.length - 1)));
        }
    }
    if (typeof saveRootFn === 'function') saveRootFn();
    if (typeof saveChatFn === 'function') await saveChatFn();
}

export async function importUnindexedSillyImagesFromChatToAlbum(root, saveRootFn) {
    const ctx = getTavernContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    if (!chat.length || !root) return 0;
    const meta = getActiveSessionMeta();
    const siArts = extractSillyImagesFromChat(chat);
    if (!siArts.length) return 0;
    const existingUrls = new Set();
    for (const g of (root.albumIndex || [])) {
        for (const im of (g?.images || [])) if (im?.url) existingUrls.add(im.url);
    }
    let added = 0;
    for (const hit of siArts) {
        if (!hit.url || existingUrls.has(hit.url)) continue;
        existingUrls.add(hit.url);
        root.albumIndex.push({
            id: `pag_si_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            createdAt: Date.now(),
            chatId: meta.chatId,
            characterKey: meta.characterKey,
            characterName: meta.characterName || ctx?.name2 || 'SillyImages',
            mesId: hit.mesId,
            kind: 'sillyimages_import',
            allowCharacters: true,
            isComic: false,
            sceneScope: 'from_scene',
            title: `Арт чата #${hit.mesId} (SillyImages)`,
            hiddenDescription: '',
            contextMode: 'none',
            images: [{ url: hit.url, caption: `Арт чата #${hit.mesId}`, storyCaption: '', prompt: hit.prompt || '', matchContext: '', error: '' }],
        });
        added++;
    }
    if (added > 0 && typeof saveRootFn === 'function') saveRootFn();
    return added;
}

// ── CLOUD-HOST & iOS/DESKTOP SAFE EXTERNAL ALBUM VAULT (/user/files/pocket_artbook_album_v1.json) ──
// Keeps settings.json feather-light (~15-25 KB) with ZERO inline base64 images and ZERO albumIndex payload!

function utf8ToBase64Safe(text) {
    const str = String(text || '');
    if (typeof Buffer !== 'undefined') {
        return Buffer.from(str, 'utf8').toString('base64');
    }
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
}

export function attachHostSafeAlbumProperty(cur) {
    if (!cur || typeof cur !== 'object') return false;
    const desc = Object.getOwnPropertyDescriptor(cur, 'albumIndex');
    if (desc && desc.enumerable === false && typeof desc.get === 'function') {
        if (!Array.isArray(cur.albumIndex)) cur.albumIndex = [];
        return false;
    }
    const initialArr = Array.isArray(cur.albumIndex)
        ? cur.albumIndex.map((g) => sanitizeGroupRecordForSettingsDiet(g))
        : [];
    const hadLegacyEnumerablePayload = Boolean(desc && desc.enumerable !== false && initialArr.length > 0);
    delete cur.albumIndex;
    let memAlbum = initialArr;
    Object.defineProperty(cur, 'albumIndex', {
        enumerable: false,
        configurable: true,
        get() {
            return memAlbum;
        },
        set(v) {
            memAlbum = Array.isArray(v) ? v : [];
        },
    });
    if (hadLegacyEnumerablePayload) {
        Object.defineProperty(cur, '__hadLegacySettingsAlbumBloat', {
            value: true,
            writable: true,
            enumerable: false,
            configurable: true,
        });
    }
    return hadLegacyEnumerablePayload;
}

export function sanitizeSettingsObjectForHost(cur) {
    if (!cur || typeof cur !== 'object') return false;
    let trimmed = false;

    if (Array.isArray(cur.consumedAutoRefUrls)) {
        const nextKeys = [];
        for (const raw of cur.consumedAutoRefUrls) {
            const k = compactArtRefKey(raw);
            if (k !== raw) trimmed = true;
            if (k && !nextKeys.includes(k)) nextKeys.push(k);
        }
        if (nextKeys.length > 60) {
            nextKeys.splice(0, nextKeys.length - 60);
            trimmed = true;
        }
        if (trimmed || nextKeys.length !== cur.consumedAutoRefUrls.length) {
            cur.consumedAutoRefUrls = nextKeys;
        }
    }

    if (Array.isArray(cur.pinnedContextArts)) {
        for (const pin of cur.pinnedContextArts) {
            if (pin && typeof pin.url === 'string' && pin.url.startsWith('data:image/') && pin.url.length > INLINE_IMAGE_DIET_THRESHOLD) {
                const token = `mem_pin:${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
                pinnedInlineRescueMap.set(token, pin.url);
                pin.url = token;
                trimmed = true;
            }
        }
    }

    if (cur.chatProfiles && typeof cur.chatProfiles === 'object') {
        const inactiveKeys = Object.keys(cur.chatProfiles).filter((k) => !cur.chatProfiles[k]?.enabled);
        if (inactiveKeys.length > 25) {
            for (const oldKey of inactiveKeys.slice(0, inactiveKeys.length - 25)) {
                delete cur.chatProfiles[oldKey];
            }
            trimmed = true;
        }
    }

    return trimmed;
}

function buildVaultSafeAlbumPayload(albumArr) {
    const groups = (Array.isArray(albumArr) ? albumArr : []).slice(0, 300).map((g) => {
        const clean = sanitizeGroupRecordForSettingsDiet(g);
        if (Array.isArray(clean?.images)) {
            clean.images = clean.images.map((im) => {
                const u = String(im?.url || '');
                // Never write multi-megabyte raw base64 into the JSON vault file either!
                if (u.startsWith('data:image/') && u.length > 2048) {
                    return { ...im, url: '' };
                }
                return im;
            });
        }
        return clean;
    });
    return JSON.stringify({ version: 1, updatedAt: Date.now(), albumIndex: groups });
}

function computeAlbumSignature(albumArr) {
    const list = Array.isArray(albumArr) ? albumArr : [];
    return list.map((g) => {
        const imgs = Array.isArray(g?.images)
            ? g.images.map((im) => `${compactArtRefKey(im?.url)}|${im?.caption || ''}|${im?.error || ''}|${im?.blockAutoContinuity ? 1 : 0}|${im?.sentAsRefCount || 0}`).join(';')
            : '';
        return `${g?.id || ''}:${g?.title || ''}:${g?.contextMode || ''}:${g?.showCaptionUnderArt ?? ''}:${imgs}`;
    }).join('||');
}

async function rescueInlineImagesInAlbumAndPins(root) {
    if (!root || typeof fetch !== 'function') return false;
    let rescuedAny = false;

    for (const pin of (root.pinnedContextArts || [])) {
        if (!pin || typeof pin.url !== 'string') continue;
        const raw = resolvePinnedArtUrl(pin.url);
        if (raw.startsWith('data:image/') && raw.length > INLINE_IMAGE_DIET_THRESHOLD) {
            const uploaded = await saveDataUrlZeroCompression(raw, 'PocketArtbook');
            if (uploaded && !uploaded.startsWith('data:image/')) {
                if (pin.url.startsWith('mem_pin:')) pinnedInlineRescueMap.delete(pin.url);
                pin.url = uploaded;
                rescuedAny = true;
            }
        }
    }

    for (const g of (root.albumIndex || [])) {
        for (const im of (g?.images || [])) {
            if (im && typeof im.url === 'string' && im.url.startsWith('data:image/') && im.url.length > INLINE_IMAGE_DIET_THRESHOLD) {
                const uploaded = await saveDataUrlZeroCompression(im.url, g.characterName || 'PocketArtbook');
                if (uploaded && !uploaded.startsWith('data:image/')) {
                    im.url = uploaded;
                    rescuedAny = true;
                }
            }
        }
    }
    return rescuedAny;
}

export async function rescueInlineChatArtsInBackground(root, saveChatFn = null) {
    const ctx = getTavernContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    if (!chat.length || typeof fetch !== 'function') return false;
    let changedChat = false;
    let changedAlbum = false;

    for (const m of chat) {
        const groups = m?.extra?.pocket_artbook?.groups;
        if (!Array.isArray(groups)) continue;
        for (const g of groups) {
            for (let sIdx = 0; sIdx < (g?.images || []).length; sIdx++) {
                const im = g.images[sIdx];
                if (im && typeof im.url === 'string' && im.url.startsWith('data:image/') && im.url.length > 2048) {
                    const uploaded = await saveDataUrlZeroCompression(im.url, g.characterName || 'PocketArtbook');
                    if (uploaded && !uploaded.startsWith('data:image/')) {
                        im.url = uploaded;
                        changedChat = true;
                        const hitAlb = (root?.albumIndex || []).find((ag) => ag.id === g.id);
                        if (hitAlb?.images?.[sIdx]) {
                            hitAlb.images[sIdx].url = uploaded;
                            changedAlbum = true;
                        }
                    }
                }
            }
        }
    }
    if (changedChat && typeof saveChatFn === 'function') {
        await saveChatFn();
    }
    if (changedAlbum && root) {
        scheduleSaveAlbumVault(root, { force: true });
    }
    return changedChat;
}

let albumVaultSaveTimer = null;
let lastSyncedAlbumSig = null;
let albumVaultHydratedOnce = false;

export async function flushAlbumVaultToServer(root, { saveSettingsFn = null } = {}) {
    if (!root || typeof fetch !== 'function') return false;
    const ctx = getTavernContext();
    if (!ctx) return false;

    const rescuedPinsOrAlbum = await rescueInlineImagesInAlbumAndPins(root);
    if (rescuedPinsOrAlbum && typeof saveSettingsFn === 'function') {
        saveSettingsFn();
    }

    const sig = computeAlbumSignature(root.albumIndex);
    if (sig === lastSyncedAlbumSig && !root.__hadLegacySettingsAlbumBloat) {
        return true;
    }

    const jsonText = buildVaultSafeAlbumPayload(root.albumIndex);
    const b64 = utf8ToBase64Safe(jsonText);
    const headers = typeof ctx?.getRequestHeaders === 'function'
        ? ctx.getRequestHeaders()
        : { 'Content-Type': 'application/json' };

    try {
        const res = await fetch('/api/files/upload', {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: ALBUM_VAULT_FILENAME, data: b64 }),
        });
        if (!res.ok) return false;
        const data = await res.json();
        if (data?.path) {
            const p = String(data.path);
            const normPath = p.startsWith('/') || p.startsWith('http') ? p : `/${p}`;
            if (root.albumVaultPath !== normPath) {
                root.albumVaultPath = normPath;
                if (typeof saveSettingsFn === 'function') saveSettingsFn();
            }
        }
        lastSyncedAlbumSig = sig;
        if (root.__hadLegacySettingsAlbumBloat) {
            root.__hadLegacySettingsAlbumBloat = false;
            if (typeof saveSettingsFn === 'function') saveSettingsFn();
        }
        return true;
    } catch {
        return false;
    }
}

export function scheduleSaveAlbumVault(root, { force = false, saveSettingsFn = null } = {}) {
    if (!root || typeof window === 'undefined' || typeof fetch !== 'function') return;
    if (!albumVaultHydratedOnce && !force && !root.__hadLegacySettingsAlbumBloat) {
        const sigNow = computeAlbumSignature(root.albumIndex);
        if (!sigNow) return;
    }
    const sig = computeAlbumSignature(root.albumIndex);
    if (!force && sig === lastSyncedAlbumSig && !root.__hadLegacySettingsAlbumBloat) return;

    if (albumVaultSaveTimer) clearTimeout(albumVaultSaveTimer);
    albumVaultSaveTimer = setTimeout(() => {
        albumVaultSaveTimer = null;
        void flushAlbumVaultToServer(root, { saveSettingsFn });
    }, 480);
}

export async function hydrateAlbumVaultFromServer(root, { saveSettingsFn = null, onUpdated = null } = {}) {
    if (!root || typeof fetch !== 'function') return;
    const ctx = getTavernContext();
    if (!ctx) return;

    const hadLegacy = Boolean(root.__hadLegacySettingsAlbumBloat);
    const localPreHydrate = Array.isArray(root.albumIndex) ? [...root.albumIndex] : [];
    const vaultUrl = String(root.albumVaultPath || DEFAULT_ALBUM_VAULT_PATH).trim() || DEFAULT_ALBUM_VAULT_PATH;
    const headers = typeof ctx?.getRequestHeaders === 'function' ? ctx.getRequestHeaders() : {};

    let serverGroups = [];
    try {
        const sep = vaultUrl.includes('?') ? '&' : '?';
        const res = await fetch(`${vaultUrl}${sep}t=${Date.now()}`, {
            method: 'GET',
            headers,
            cache: 'no-store',
        });
        if (res.ok) {
            const parsed = await res.json();
            if (Array.isArray(parsed?.albumIndex)) {
                serverGroups = parsed.albumIndex.map((g) => sanitizeGroupRecordForSettingsDiet(g));
            } else if (Array.isArray(parsed)) {
                serverGroups = parsed.map((g) => sanitizeGroupRecordForSettingsDiet(g));
            }
        }
    } catch {}

    const mergedMap = new Map();
    for (const g of [...localPreHydrate, ...serverGroups]) {
        if (!g || !g.id) continue;
        if (!mergedMap.has(g.id)) {
            mergedMap.set(g.id, sanitizeGroupRecordForSettingsDiet(g));
        } else {
            // Prefer the copy that already has non-empty image URLs
            const prev = mergedMap.get(g.id);
            const prevHasImg = (prev.images || []).some((im) => Boolean(im?.url));
            const curHasImg = (g.images || []).some((im) => Boolean(im?.url));
            if (!prevHasImg && curHasImg) {
                mergedMap.set(g.id, sanitizeGroupRecordForSettingsDiet(g));
            }
        }
    }

    const mergedList = [...mergedMap.values()]
        .sort((a, b) => (Number(b?.createdAt) || 0) - (Number(a?.createdAt) || 0))
        .slice(0, 300);

    root.albumIndex = mergedList;
    albumVaultHydratedOnce = true;

    if (!hadLegacy && localPreHydrate.length === 0) {
        lastSyncedAlbumSig = computeAlbumSignature(mergedList);
    }

    const rescued = await rescueInlineImagesInAlbumAndPins(root);
    if (hadLegacy || rescued || (localPreHydrate.length > 0 && serverGroups.length === 0)) {
        await flushAlbumVaultToServer(root, { saveSettingsFn });
        if (typeof saveSettingsFn === 'function') saveSettingsFn();
    }

    if (typeof onUpdated === 'function') {
        onUpdated();
    }
}
