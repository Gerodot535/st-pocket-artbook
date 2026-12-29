// Pocket Artbook v1.5.0-beta — Preset-Faithful Database & Lorebook Routing, Art-Toggle Deconfliction & Multimodal Runner
// Strict rules: zero emojis in code, preserve '\n' toggles & assistant prefills, clean separation of definitions vs chat history.

import {
    getTavernContext,
    lastRequestDiagnostics,
    sanitizePayloadStringForLog,
} from './pab_core_utils.js?v=1.9.0-beta-my8r7esm';

// Macros that always represent dynamic last-message pointers (replaced by Pocket Artbook's exact N-message slice)
const ALWAYS_CHAT_POINTER_MACRO_RE = /\{\{\s*(?:lastMessage|lastCharMessage|lastUserMessage|lastMessageId)\s*\}\}/gi;

// Character & Persona definition macros (kept by default when hideCharDefinitions === false; stripped when true!)
const USER_ONLY_DEF_MACRO_RE = /\{\{\s*(?:persona|personaDescription|iig_user_description|user_appearance)\s*\}\}/gi;
const CHAR_ONLY_DEF_MACRO_RE = /\{\{\s*(?:description|charPrompt|char_prompt|personality|mesExamples|mesExamplesRaw|charDepthPrompt|depth_prompt|charJailbreak|char_version|iig_char_description|char_appearance|example_dialogue)\s*\}\}/gi;
const SCENARIO_ONLY_DEF_MACRO_RE = /\{\{\s*(?:scenario)\s*\}\}/gi;
const CHAR_DEF_MACRO_RE = /\{\{\s*(?:description|charPrompt|char_prompt|personality|scenario|mesExamples|mesExamplesRaw|charDepthPrompt|depth_prompt|charJailbreak|char_version|persona|personaDescription|iig_char_description|iig_user_description|char_appearance|user_appearance|example_dialogue)\s*\}\}/gi;

// World Info / Lorebooks & Chronicle macros (kept by default when hideWorldInfo === false; stripped when true!)
const WORLD_INFO_MACRO_RE = /\{\{\s*(?:worldInfoBefore|worldInfoAfter|wiBefore|wiAfter|lorebook|summary|authorsNote|char_GlobalNote|memories|notebook)\s*\}\}/gi;

// Competing inline auto-art blocks inside RP presets (e.g. <ART_MECHANISM>, data-iig-instruction, [IMG:GEN], {{iig-book}})
// Must NOT migrate into Pocket Artbook director calls, otherwise two conflicting art formats fight and override user refining prompts!
const COMPETING_ART_BLOCK_RE = /<ART_MECHANISM\b|data-iig-instruction\s*=|\[IMG:GEN\b|\{START_ART\||\{\{\s*(?:iig-book|iig_book)\s*\}\}/i;
const COMPETING_ART_MACRO_RE = /\{\{\s*(?:iig-book|iig_book)\s*\}\}/gi;

const PRESET_IDENTITY_MACRO_RE = /\{\{\s*(char|char_name|чар|user|user_name|юзер|group|charIfNotGroup)\s*\}\}/gi;

function shieldPresetIdentityMacros(str) {
    PRESET_IDENTITY_MACRO_RE.lastIndex = 0;
    if (!PRESET_IDENTITY_MACRO_RE.test(str)) return str;
    PRESET_IDENTITY_MACRO_RE.lastIndex = 0;
    return str.replace(PRESET_IDENTITY_MACRO_RE, (_, rawKey) => {
        const low = String(rawKey || '').toLowerCase();
        if (low.startsWith('user') || low === 'юзер') return '{ {user} }';
        return '{ {char} }';
    });
}

function collapseEmptyMacroWrappers(str) {
    return str
        .replace(/<([a-zA-Z0-9_:-]+)>\s*<\/\1>/g, '')
        .replace(/\[(?:Character|Scenario|World\s*Info|Lorebook|Persona|Examples|SCENARIO)[^\]]*:\s*\]/gi, '')
        .replace(/^(?:SCENARIO|DESCRIPTION|PERSONALITY|PERSONA|CHARACTER)\s*:\s*$/gim, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

/**
 * Selectively filters a preset prompt block according to Pocket Artbook flags:
 * - Preserves intentional '\n' empty toggles & assistant prefills 100% verbatim!
 * - Keeps {{persona}}, {{description}}, {{personality}}, {{scenario}} intact when hideCharDefinitions === false!
 * - Keeps {{worldInfoBefore}}, {{worldInfoAfter}}, {{summary}}, {{notebook}} intact when hideWorldInfo === false!
 * - Removes competing inline <ART_MECHANISM> / [IMG:GEN] blocks so they never override Pocket Artbook refining prompts.
 */
export function filterPresetPromptBlock(rawBlockText, {
    hideCharDefinitions = false,
    hideWorldInfo = false,
    hideUserDef = false,
    hideCharOnlyDef = false,
    hideScenarioDef = false,
    shieldIdentity = false,
} = {}) {
    const src = String(rawBlockText ?? '');
    if (!src) return '';

    // Drop entire block if it is a dedicated competing inline-art instruction block (<ART_MECHANISM>...</ART_MECHANISM>)
    if (/<ART_MECHANISM\b[\s\S]*<\/ART_MECHANISM>/i.test(src) && src.replace(/<ART_MECHANISM\b[\s\S]*?<\/ART_MECHANISM>/gi, '').trim().length === 0) {
        return '';
    }
    if (COMPETING_ART_BLOCK_RE.test(src) && !/<DATABASE>/i.test(src) && /data-iig-instruction|\[IMG:GEN/.test(src)) {
        return '';
    }

    let cleaned = src;
    let touched = false;

    if (/<ART_MECHANISM\b/i.test(cleaned)) {
        cleaned = cleaned.replace(/<ART_MECHANISM\b[\s\S]*?<\/ART_MECHANISM>/gi, '');
        touched = true;
    }
    COMPETING_ART_MACRO_RE.lastIndex = 0;
    if (COMPETING_ART_MACRO_RE.test(cleaned)) {
        COMPETING_ART_MACRO_RE.lastIndex = 0;
        cleaned = cleaned.replace(COMPETING_ART_MACRO_RE, '');
        touched = true;
    }

    ALWAYS_CHAT_POINTER_MACRO_RE.lastIndex = 0;
    if (ALWAYS_CHAT_POINTER_MACRO_RE.test(cleaned)) {
        ALWAYS_CHAT_POINTER_MACRO_RE.lastIndex = 0;
        cleaned = cleaned.replace(ALWAYS_CHAT_POINTER_MACRO_RE, '');
        touched = true;
    }

    if (hideCharDefinitions) {
        CHAR_DEF_MACRO_RE.lastIndex = 0;
        if (CHAR_DEF_MACRO_RE.test(cleaned)) {
            CHAR_DEF_MACRO_RE.lastIndex = 0;
            cleaned = cleaned.replace(CHAR_DEF_MACRO_RE, '');
            touched = true;
        }
    } else {
        if (hideUserDef) {
            USER_ONLY_DEF_MACRO_RE.lastIndex = 0;
            if (USER_ONLY_DEF_MACRO_RE.test(cleaned)) {
                USER_ONLY_DEF_MACRO_RE.lastIndex = 0;
                cleaned = cleaned.replace(USER_ONLY_DEF_MACRO_RE, '');
                touched = true;
            }
        }
        if (hideCharOnlyDef) {
            CHAR_ONLY_DEF_MACRO_RE.lastIndex = 0;
            if (CHAR_ONLY_DEF_MACRO_RE.test(cleaned)) {
                CHAR_ONLY_DEF_MACRO_RE.lastIndex = 0;
                cleaned = cleaned.replace(CHAR_ONLY_DEF_MACRO_RE, '');
                touched = true;
            }
        }
        if (hideScenarioDef) {
            SCENARIO_ONLY_DEF_MACRO_RE.lastIndex = 0;
            if (SCENARIO_ONLY_DEF_MACRO_RE.test(cleaned)) {
                SCENARIO_ONLY_DEF_MACRO_RE.lastIndex = 0;
                cleaned = cleaned.replace(SCENARIO_ONLY_DEF_MACRO_RE, '');
                touched = true;
            }
        }
    }

    if (hideWorldInfo) {
        WORLD_INFO_MACRO_RE.lastIndex = 0;
        if (WORLD_INFO_MACRO_RE.test(cleaned)) {
            WORLD_INFO_MACRO_RE.lastIndex = 0;
            cleaned = cleaned.replace(WORLD_INFO_MACRO_RE, '');
            touched = true;
        }
    }

    if (!touched && !shieldIdentity) {
        // Return 100% untouched (preserves '\n' empty toggles & assistant prefills!)
        return src;
    }

    if (!touched && shieldIdentity) {
        return shieldPresetIdentityMacros(src);
    }

    cleaned = collapseEmptyMacroWrappers(cleaned);
    if (shieldIdentity) {
        cleaned = shieldPresetIdentityMacros(cleaned);
    }
    return cleaned;
}

// Backwards-compatible helper export for full isolation tasks (custom button / global refining rule architect)
export function stripActiveChatMacrosFromPresetBlock(rawBlockText) {
    return filterPresetPromptBlock(rawBlockText, {
        hideCharDefinitions: true,
        hideWorldInfo: true,
        shieldIdentity: true,
    });
}

function scrubDirectPayloadLeakMacros(payload, {
    hideCharDefinitions = false,
    hideWorldInfo = false,
    hideUserDef = false,
    hideCharOnlyDef = false,
    hideScenarioDef = false,
    shieldIdentity = false,
} = {}) {
    if (typeof payload !== 'string') return payload;
    return filterPresetPromptBlock(payload, {
        hideCharDefinitions,
        hideWorldInfo,
        hideUserDef,
        hideCharOnlyDef,
        hideScenarioDef,
        shieldIdentity,
    });
}

function resolveNativeMarkerSlotContent(ctx, slotId) {
    if (!ctx) return '';
    const chars = Array.isArray(ctx.characters) ? ctx.characters : [];
    const activeMembers = [];
    if (ctx.groupId && Array.isArray(ctx.groups)) {
        const grp = ctx.groups.find((g) => String(g?.id) === String(ctx.groupId));
        const memberAvatars = Array.isArray(grp?.members) ? grp.members : [];
        for (const av of memberAvatars) {
            const hit = chars.find((c) => c?.avatar === av);
            if (hit) activeMembers.push(hit);
        }
    } else if (ctx.characterId !== undefined && ctx.characterId !== null && chars[ctx.characterId]) {
        activeMembers.push(chars[ctx.characterId]);
    }

    if (slotId === 'charDescription') {
        return activeMembers
            .map((c) => {
                const d = String(c?.description || c?.data?.description || '').trim();
                return d ? (activeMembers.length > 1 ? `[${c.name || 'Character'}]:\n${d}` : d) : '';
            })
            .filter(Boolean)
            .join('\n\n');
    }
    if (slotId === 'charPersonality') {
        return activeMembers
            .map((c) => {
                const p = String(c?.personality || c?.data?.personality || '').trim();
                return p ? (activeMembers.length > 1 ? `[${c.name || 'Character'} Personality]:\n${p}` : p) : '';
            })
            .filter(Boolean)
            .join('\n\n');
    }
    if (slotId === 'scenario') {
        return activeMembers
            .map((c) => String(c?.scenario || c?.data?.scenario || '').trim())
            .filter(Boolean)
            .join('\n\n');
    }
    if (slotId === 'personaDescription') {
        return String(ctx?.powerUserSettings?.persona_description || globalThis.power_user?.persona_description || '').trim();
    }
    return '';
}

export function presetCarriesCharacterDefinitions(ctx) {
    const oai = ctx?.chatCompletionSettings || {};
    const prompts = Array.isArray(oai.prompts) ? oai.prompts : [];
    const byId = new Map(prompts.map((p) => [p?.identifier, p]));
    const orderEntry = Array.isArray(oai.prompt_order)
        ? (oai.prompt_order.find((o) => o?.character_id === 100001)
            || oai.prompt_order.find((o) => o?.character_id === 100000)
            || oai.prompt_order[0])
        : null;
    const orderList = Array.isArray(orderEntry?.order) ? orderEntry.order.filter((x) => x?.enabled) : [];

    for (const item of orderList) {
        const id = item?.identifier;
        if (id === 'charDescription' || id === 'personaDescription') return true;
        const p = byId.get(id);
        if (p && typeof p.content === 'string' && /\{\{\s*(?:description|charPrompt|char_prompt|persona|personaDescription)\s*\}\}/i.test(p.content)) {
            return true;
        }
    }
    return false;
}

export function buildPresetAlignedMessages(
    ctx,
    userTaskContent,
    systemPrompt = '',
    presetCorrectionPrompt = '',
    {
        stripActiveCharFromPreset = false,
        hideCharDefinitions = false,
        hideWorldInfo = false,
        hideUserDef = false,
        hideCharOnlyDef = false,
        hideScenarioDef = false,
        outTrace = null,
    } = {},
) {
    const effectiveHideDefs = Boolean(hideCharDefinitions || stripActiveCharFromPreset);
    const effectiveHideWi = Boolean(hideWorldInfo || stripActiveCharFromPreset);
    const effHideUser = Boolean(effectiveHideDefs || hideUserDef);
    const effHideChar = Boolean(effectiveHideDefs || hideCharOnlyDef);
    const effHideScen = Boolean(effectiveHideDefs || hideScenarioDef);
    const shieldIdentity = Boolean(stripActiveCharFromPreset);

    const oai = ctx?.chatCompletionSettings || {};
    const prompts = Array.isArray(oai.prompts) ? oai.prompts : [];
    const byId = new Map(prompts.map((p) => [p?.identifier, p]));
    const orderEntry = Array.isArray(oai.prompt_order)
        ? (oai.prompt_order.find((o) => o?.character_id === 100001)
            || oai.prompt_order.find((o) => o?.character_id === 100000)
            || oai.prompt_order[0])
        : null;
    const orderList = Array.isArray(orderEntry?.order) ? orderEntry.order.filter((x) => x?.enabled) : [];

    // Detect if custom blocks already embed {{description}} / {{persona}} so we don't double-emit native marker slots if both are enabled
    let hasCustomDescMacro = false;
    let hasCustomPersonaMacro = false;
    for (const item of orderList) {
        const p = byId.get(item.identifier);
        if (!p || p.marker === true || typeof p.content !== 'string') continue;
        if (/\{\{\s*(?:description|charPrompt|char_prompt)\s*\}\}/i.test(p.content)) hasCustomDescMacro = true;
        if (/\{\{\s*(?:persona|personaDescription)\s*\}\}/i.test(p.content)) hasCustomPersonaMacro = true;
    }

    const chatIdx = orderList.findIndex((x) => x.identifier === 'chatHistory');
    const messages = [];

    const CHAR_MARKER_SLOTS = new Set(['charDescription', 'charPersonality', 'scenario', 'personaDescription']);
    const ALWAYS_SKIP_MARKERS = new Set(['chatHistory', 'dialogueExamples']);
    const WI_MARKER_SLOTS = new Set(['worldInfoBefore', 'worldInfoAfter']);

    const pushTrace = (zone, role, label, contentStr) => {
        if (!Array.isArray(outTrace)) return;
        const isWhitespaceToggle = contentStr.length > 0 && contentStr.trim().length === 0;
        outTrace.push({
            zone,
            role,
            label,
            chars: contentStr.length,
            isWhitespaceToggle,
            preview: isWhitespaceToggle
                ? `[Пустой/пробельный тогл: ${JSON.stringify(contentStr)}]`
                : contentStr.replace(/\s+/g, ' ').trim().slice(0, 90),
        });
    };

    const resolveBlockMessage = (id, defaultRole = 'system') => {
        if (ALWAYS_SKIP_MARKERS.has(id)) return null;
        if (WI_MARKER_SLOTS.has(id)) return null;

        const p = byId.get(id);
        // Skip documentation READ ME toggles if user accidentally left one enabled
        if (p?.name && /READ\s*ME/i.test(p.name)) return null;

        if (CHAR_MARKER_SLOTS.has(id)) {
            if (effectiveHideDefs) return null;
            if ((id === 'charDescription' || id === 'charPersonality') && (effHideChar || hasCustomDescMacro)) return null;
            if (id === 'scenario' && (effHideScen || hasCustomDescMacro)) return null;
            if (id === 'personaDescription' && effHideUser) return null;
            if (id === 'personaDescription' && hasCustomPersonaMacro) return null;
            const markerText = resolveNativeMarkerSlotContent(ctx, id);
            if (!markerText) return null;
            return {
                role: p?.role || defaultRole,
                content: markerText,
                identifier: id,
                _label: p?.name || id,
                _injPos: 0,
                _injDepth: 4,
                _injOrder: 100,
            };
        }

        if (!p || p.marker === true) return null;
        if (typeof p.content !== 'string' || p.content.length === 0) return null;

        // Check if block originally consisted ONLY of macros that we intentionally stripped
        const rawTrimmed = p.content.trim();
        const isWhitespaceOnlyOriginally = p.content.length > 0 && rawTrimmed.length === 0;
        if (isWhitespaceOnlyOriginally) {
            return {
                role: p.role || defaultRole,
                content: p.content,
                identifier: id,
                _label: p.name || id,
                _injPos: Number(p.injection_position) === 1 ? 1 : 0,
                _injDepth: Number(p.injection_position) === 1 && Number.isFinite(Number(p.injection_depth)) ? Number(p.injection_depth) : 4,
                _injOrder: Number.isFinite(Number(p.injection_order)) ? Number(p.injection_order) : 100,
            };
        }

        const finalContent = filterPresetPromptBlock(p.content, {
            hideCharDefinitions: effectiveHideDefs,
            hideWorldInfo: effectiveHideWi,
            hideUserDef: effHideUser,
            hideCharOnlyDef: effHideChar,
            hideScenarioDef: effHideScen,
            shieldIdentity,
        });

        if (!finalContent || finalContent.trim().length === 0) {
            return null;
        }

        return {
            role: p.role || defaultRole,
            content: finalContent,
            name: p.name && p.role && p.name.startsWith('example_') ? p.name : undefined,
            identifier: id,
            _label: p.name || id,
            _injPos: Number(p.injection_position) === 1 ? 1 : 0,
            _injDepth: Number(p.injection_position) === 1 && Number.isFinite(Number(p.injection_depth)) ? Number(p.injection_depth) : 4,
            _injOrder: Number.isFinite(Number(p.injection_order)) ? Number(p.injection_order) : 100,
        };
    };

    const correctionClean = String(presetCorrectionPrompt || '').trim();
    const finalUserTask = correctionClean
        ? `${userTaskContent}\n\n${correctionClean}`
        : userTaskContent;

    if (systemPrompt) {
        messages.push({ role: 'system', content: systemPrompt, _id: 'paSystem', _paOwn: true });
        pushTrace('PA_SYS', 'system', 'Pocket Artbook System Prompt', systemPrompt);
    }

    const depthBeforeTask = [];
    const depthZeroAfterTask = [];
    for (const item of orderList) {
        const p = byId.get(item.identifier);
        if (p && Number(p.injection_position) === 1) {
            const built = resolveBlockMessage(item.identifier, p.role || 'system');
            if (!built) continue;
            if (built._injDepth <= 0) depthZeroAfterTask.push(built);
            else depthBeforeTask.push(built);
        }
    }
    depthBeforeTask.sort((a, b) => (b._injDepth - a._injDepth) || (a._injOrder - b._injOrder));
    depthZeroAfterTask.sort((a, b) => a._injOrder - b._injOrder);

    const pushResolved = (zone, built) => {
        const msgObj = { role: built.role, content: built.content, _id: built.identifier };
        if (built.name) msgObj.name = built.name;
        messages.push(msgObj);
        pushTrace(zone, built.role, built._label, built.content);
    };

    if (chatIdx === -1) {
        for (const item of orderList) {
            if (item.identifier === 'chatHistory') continue;
            const p = byId.get(item.identifier);
            if (p && Number(p.injection_position) === 1) continue;
            const built = resolveBlockMessage(item.identifier, 'system');
            if (built) pushResolved('BEFORE_CHAT', built);
        }
        for (const b of depthBeforeTask) pushResolved('DEPTH_BEFORE', b);
        messages.push({ role: 'user', content: finalUserTask, _paTask: true, _paOwn: true });
        pushTrace('CHAT_TASK', 'user', 'Задание Pocket Artbook (вместо Chat History)', finalUserTask);
        for (const b of depthZeroAfterTask) pushResolved('DEPTH_0_AFTER', b);
    } else {
        for (let i = 0; i < chatIdx; i++) {
            const id = orderList[i].identifier;
            const p = byId.get(id);
            if (p && Number(p.injection_position) === 1) continue;
            const built = resolveBlockMessage(id, 'system');
            if (built) pushResolved('BEFORE_CHAT', built);
        }
        for (const b of depthBeforeTask) pushResolved('DEPTH_BEFORE', b);

        messages.push({ role: 'user', content: finalUserTask, _paTask: true, _paOwn: true });
        pushTrace('CHAT_TASK', 'user', 'Задание Pocket Artbook (на месте Chat History)', finalUserTask);

        for (const b of depthZeroAfterTask) pushResolved('DEPTH_0_AFTER', b);

        for (let i = chatIdx + 1; i < orderList.length; i++) {
            const id = orderList[i].identifier;
            const p = byId.get(id);
            if (p && Number(p.injection_position) === 1) continue;
            const built = resolveBlockMessage(id, 'system');
            if (built) pushResolved('AFTER_CHAT', built);
        }
    }

    if (oai.assistant_prefill && String(oai.assistant_prefill).length > 0) {
        const prefillStr = filterPresetPromptBlock(oai.assistant_prefill, {
            hideCharDefinitions: effectiveHideDefs,
            hideWorldInfo: effectiveHideWi,
            hideUserDef: effHideUser,
            hideCharOnlyDef: effHideChar,
            hideScenarioDef: effHideScen,
            shieldIdentity,
        });
        if (prefillStr.length > 0) {
            const alreadyHasSameAssistant = messages.some((m) => m.role === 'assistant' && m.content === prefillStr);
            if (!alreadyHasSameAssistant) {
                messages.push({ role: 'assistant', content: prefillStr });
                pushTrace('PREFILL_SETTING', 'assistant', 'oai_settings.assistant_prefill', prefillStr);
            }
        }
    }

    if (oai.squash_system_messages) {
        const excludeSquashIds = new Set(['newMainChat', 'newChat', 'groupNudge']);
        const squashed = [];
        let lastMsg = null;
        const canSquash = (m) => m && m.role === 'system' && !m.name && !excludeSquashIds.has(m._id);
        for (const m of messages) {
            if (m.role === 'system' && !m.content) continue;
            if (canSquash(m) && lastMsg && canSquash(lastMsg)) {
                lastMsg.content += '\n' + m.content;
            } else {
                const copy = { ...m };
                squashed.push(copy);
                lastMsg = copy;
            }
        }
        pushTrace('SQUASH_SYS', 'system', `Squashed system messages (${messages.length} -> ${squashed.length})`, '');
        return squashed.map(({ _id, ...rest }) => rest);
    }

    return messages.map(({ _id, ...rest }) => rest);
}

function extractUniversalReasoningAndText(ctx, data, rawFallbackText = '') {
    let text = rawFallbackText;
    let reasoning = '';
    const isChatComp = (ctx?.mainApi || 'openai') === 'openai';
    const allowModelThoughts = !isChatComp || Boolean(ctx?.chatCompletionSettings?.show_thoughts);
    const allowAutoParseReasoning = ctx?.powerUserSettings?.reasoning?.auto_parse !== false;

    try {
        if (typeof data === 'string') {
            text = data;
        } else if (data && typeof data === 'object') {
            if (typeof data?.content === 'string' && data.content.length > 0) {
                text = data.content;
            } else {
                const extractedViaCtx = typeof ctx?.extractMessageFromData === 'function'
                    ? String(ctx.extractMessageFromData(data, isChatComp ? 'openai' : null) || '')
                    : '';
                if (extractedViaCtx) {
                    text = extractedViaCtx;
                } else if (Array.isArray(data?.content)) {
                    text = data.content.filter((p) => p && p.type === 'text' && p.text).map((p) => p.text).join('\n\n');
                } else if (typeof data?.choices?.[0]?.message?.content === 'string') {
                    text = data.choices[0].message.content;
                } else if (Array.isArray(data?.responseContent?.parts)) {
                    text = data.responseContent.parts.filter((pt) => pt && !pt.thought && pt.text).map((pt) => pt.text).join('');
                } else if (Array.isArray(data?.candidates?.[0]?.content?.parts)) {
                    text = data.candidates[0].content.parts.filter((pt) => pt && !pt.thought && pt.text).map((pt) => pt.text).join('');
                } else if (typeof data?.content === 'string') {
                    text = data.content;
                } else if (data?.content && typeof data.content === 'object') {
                    text = JSON.stringify(data.content);
                } else {
                    text = JSON.stringify(data);
                }
            }

            if (allowModelThoughts) {
                const gParts = data?.responseContent?.parts || data?.candidates?.[0]?.content?.parts || [];
                const thoughtParts = gParts.filter((pt) => pt && pt.thought && pt.text).map((pt) => pt.text);
                const claudeThoughts = Array.isArray(data?.content)
                    ? data.content.filter((p) => p && p.type === 'thinking' && p.thinking).map((p) => p.thinking)
                    : [];
                if (thoughtParts.length) reasoning = thoughtParts.join('\n\n');
                else if (claudeThoughts.length) reasoning = claudeThoughts.join('\n\n');

                if (!reasoning) {
                    reasoning = String(
                        data?.reasoning
                        || data?.choices?.[0]?.message?.reasoning_content
                        || data?.choices?.[0]?.message?.reasoning
                        || data?.thinking
                        || '',
                    );
                }
            }
        }

        if (allowAutoParseReasoning && typeof ctx?.parseReasoningFromString === 'function' && text) {
            const parsed = ctx.parseReasoningFromString(text, { strict: false });
            if (parsed?.reasoning) {
                if (allowModelThoughts && !reasoning.includes(parsed.reasoning)) {
                    reasoning = [reasoning, parsed.reasoning].filter(Boolean).join('\n\n');
                }
                if (typeof parsed.content === 'string') {
                    text = parsed.content;
                }
            }
        }
    } catch (e) {
        console.warn('[Pocket Artbook] Reasoning extraction warning:', e);
    }

    const inlineThinkRe = /<(?:think|thought|thinking|thoughts|reasoning|cot|thought_process|inner_monologue|inner_thoughts|analysis|rp_plan|SYSTEM_NOTE)\b[^>]*>([\s\S]*?)<\/(?:think|thought|thinking|thoughts|reasoning|cot|thought_process|inner_monologue|inner_thoughts|analysis|rp_plan|SYSTEM_NOTE)>/gi;
    const inlineMatches = [...String(text || '').matchAll(inlineThinkRe)];
    if (inlineMatches.length > 0) {
        const inlineTxt = inlineMatches.map((m) => m[1].trim()).filter(Boolean).join('\n\n');
        if (allowModelThoughts && inlineTxt && !reasoning.includes(inlineTxt)) {
            reasoning = [reasoning, inlineTxt].filter(Boolean).join('\n\n');
        }
        text = String(text || '').replace(inlineThinkRe, '').trim();
    }

    text = String(text || '').replace(/```(?:think|thought|thinking|reasoning|cot)\b[\s\S]*?```/gi, '').trim();
    text = String(text || '').replace(/^[\s\S]*?<\/(?:think|thought|thinking|thoughts|reasoning|cot|thought_process|inner_monologue|inner_thoughts|analysis|rp_plan|SYSTEM_NOTE)>\s*/i, '').trim();

    if (!allowModelThoughts) {
        reasoning = '';
    }

    return { text: String(text || ''), reasoning: String(reasoning || '').trim() };
}

export let lastGenerationReasoning = '';

let cachedNativeOpenAiMod = undefined;
async function loadNativeOpenAiModule() {
    if (cachedNativeOpenAiMod !== undefined) return cachedNativeOpenAiMod;
    if (typeof window === 'undefined') {
        cachedNativeOpenAiMod = null;
        return null;
    }
    try {
        cachedNativeOpenAiMod = await import('/scripts/openai.js');
    } catch {
        cachedNativeOpenAiMod = null;
    }
    return cachedNativeOpenAiMod;
}

function sanitizeChatCompletionPayload(payload, liveOai = {}) {
    if (!payload || typeof payload !== 'object') return payload;
    if (Array.isArray(payload.stop) && payload.stop.length === 0) {
        delete payload.stop;
    }
    const src = String(payload.chat_completion_source || liveOai.chat_completion_source || 'openai').trim().toLowerCase();
    const TOP_K_SUPPORTED = new Set([
        'claude', 'openrouter', 'makersuite', 'vertexai', 'cohere',
        'perplexity', 'electronhub', 'chutes', 'workers_ai', 'nanogpt',
    ]);
    if (!TOP_K_SUPPORTED.has(src) && payload.top_k !== undefined) {
        delete payload.top_k;
    }
    Object.keys(payload).forEach((k) => {
        if (payload[k] === undefined) delete payload[k];
    });
    return payload;
}

async function buildLiveChatCompletionPayload({
    ctx,
    ccs,
    oai,
    messages,
    useStream,
    allowThoughts,
    liveUserMaxTokens,
    effectiveReasoningOverride,
    schemaPayload,
}) {
    const activeModel = resolveActiveChatCompletionModelFromOai(oai, ctx) || undefined;
    const oaiMod = await loadNativeOpenAiModule();
    let reqData = null;
    let customProviderId = null;

    if (typeof oaiMod?.createGenerationParameters === 'function') {
        const liveSettings = oaiMod.oai_settings || oai || {};
        const modelToUse = (typeof oaiMod.getChatCompletionModel === 'function' ? oaiMod.getChatCompletionModel(liveSettings) : '') || activeModel;
        const genType = useStream ? 'normal' : 'quiet';
        const built = await oaiMod.createGenerationParameters(liveSettings, modelToUse, genType, messages, {
            jsonSchema: schemaPayload || null,
        });
        reqData = { ...(built?.generate_data || {}) };
        customProviderId = built?.customProviderId ?? null;
    } else {
        reqData = {
            messages,
            stream: useStream,
            chat_completion_source: oai.chat_completion_source || 'openai',
            model: activeModel,
            max_tokens: liveUserMaxTokens > 0 ? liveUserMaxTokens : 4096,
            temperature: Number.isFinite(Number(oai.temp_openai)) ? Number(oai.temp_openai) : 1,
            top_p: Number.isFinite(Number(oai.top_p_openai)) ? Number(oai.top_p_openai) : undefined,
            frequency_penalty: Number.isFinite(Number(oai.freq_pen_openai)) ? Number(oai.freq_pen_openai) : 0,
            presence_penalty: Number.isFinite(Number(oai.pres_pen_openai)) ? Number(oai.pres_pen_openai) : 0,
            custom_url: oai.custom_url || undefined,
            reverse_proxy: oai.reverse_proxy || undefined,
            proxy_password: oai.proxy_password || undefined,
            custom_prompt_post_processing: oai.custom_prompt_post_processing || undefined,
            use_sysprompt: oai.use_sysprompt !== undefined ? Boolean(oai.use_sysprompt) : true,
            reasoning_effort: oai.reasoning_effort || undefined,
            include_reasoning: allowThoughts,
        };
    }

    if (liveUserMaxTokens > 0) {
        if (reqData.max_completion_tokens !== undefined) {
            reqData.max_completion_tokens = liveUserMaxTokens;
            delete reqData.max_tokens;
        } else {
            reqData.max_tokens = liveUserMaxTokens;
        }
        if (typeof oaiMod?.applyOpenAITokenLimit === 'function') {
            oaiMod.applyOpenAITokenLimit(reqData, oaiMod.oai_settings || oai, liveUserMaxTokens);
        }
    }
    reqData.messages = messages;
    reqData.stream = useStream;
    delete reqData.n;
    if (oai.use_sysprompt !== undefined) {
        reqData.use_sysprompt = Boolean(oai.use_sysprompt);
    }
    reqData.include_reasoning = allowThoughts;
    if (effectiveReasoningOverride) {
        reqData.reasoning_effort = effectiveReasoningOverride;
    }
    if (schemaPayload) {
        reqData.json_schema = schemaPayload;
    } else {
        delete reqData.json_schema;
        delete reqData.response_format;
    }

    sanitizeChatCompletionPayload(reqData, oai);
    if (typeof ccs?.createRequestData === 'function') {
        reqData = ccs.createRequestData(reqData);
        sanitizeChatCompletionPayload(reqData, oai);
    }

    const readyEvt = ctx?.eventTypes?.CHAT_COMPLETION_SETTINGS_READY || ctx?.event_types?.CHAT_COMPLETION_SETTINGS_READY;
    if (readyEvt && typeof ctx?.eventSource?.emit === 'function') {
        await ctx.eventSource.emit(readyEvt, reqData, { customProviderId });
        sanitizeChatCompletionPayload(reqData, oai);
    }
    return reqData;
}

function resolveActiveChatCompletionModelFromOai(oai = {}, ctx = null) {
    if (typeof ctx?.getChatCompletionModel === 'function') {
        try {
            const viaCtx = String(ctx.getChatCompletionModel(oai) || '').trim();
            if (viaCtx) return viaCtx;
        } catch {}
    }
    const src = String(oai.chat_completion_source || 'openai').trim().toLowerCase();
    const sourceModelKeyMap = {
        openai: 'openai_model',
        claude: 'claude_model',
        openrouter: 'openrouter_model',
        makersuite: 'google_model',
        vertexai: 'vertexai_model',
        ai21: 'ai21_model',
        mistralai: 'mistralai_model',
        custom: 'custom_model',
        cohere: 'cohere_model',
        perplexity: 'perplexity_model',
        groq: 'groq_model',
        electronhub: 'electronhub_model',
        chutes: 'chutes_model',
        nanogpt: 'nanogpt_model',
        deepseek: 'deepseek_model',
        aimlapi: 'aimlapi_model',
        xai: 'xai_model',
        pollinations: 'pollinations_model',
        moonshot: 'moonshot_model',
        fireworks: 'fireworks_model',
        cometapi: 'cometapi_model',
        azure_openai: 'azure_openai_model',
        zai: 'zai_model',
        siliconflow: 'siliconflow_model',
        workers_ai: 'workers_ai_model',
        minimax: 'minimax_model',
    };
    const key = sourceModelKeyMap[src] || `${src}_model`;
    return (key && oai[key]) ? String(oai[key]) : String(oai.openai_model || oai.google_model || '');
}

export async function runLlmGeneration({
    system = '',
    user = '',
    jsonSchema = null,
    transportMode = 'prefill_user_msg',
    presetCorrectionPrompt = '',
    stripActiveCharFromPreset = false,
    hideCharDefinitions = false,
    hideWorldInfo = false,
    hideUserDef = false,
    hideCharOnlyDef = false,
    hideScenarioDef = false,
    stream = undefined,
    reasoningEffortOverride = undefined,
    visionImageUrls = [],
    visionImageDataUrls = [],
    visionOptional = false,
    audioDataUrls = [],
    signal = null,
    timeoutMs = 0,
}) {
    const ctx = getTavernContext();
    if (!ctx) throw new Error('Контекст SillyTavern еще не готов.');

    const effectiveHideDefs = Boolean(hideCharDefinitions || stripActiveCharFromPreset);
    const effectiveHideWi = Boolean(hideWorldInfo || stripActiveCharFromPreset);
    const effHideUser = Boolean(effectiveHideDefs || hideUserDef);
    const effHideChar = Boolean(effectiveHideDefs || hideCharOnlyDef);
    const effHideScen = Boolean(effectiveHideDefs || hideScenarioDef);

    const rawDataFn = ctx.generateRawData;
    const rawFn = ctx.generateRaw;
    const mergedVisionInput = [
        ...(Array.isArray(visionImageUrls) ? visionImageUrls : []),
        ...(Array.isArray(visionImageDataUrls) ? visionImageDataUrls : []),
    ];
    const cleanVisionUrls = mergedVisionInput
        .map((u) => String(u || '').trim())
        .filter((u) => /^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(u) || /^https?:\/\//i.test(u));
    const cleanAudioUrls = Array.isArray(audioDataUrls)
        ? audioDataUrls
            .map((u) => String(u || '').trim())
            .filter((u) => /^data:audio\/[a-z0-9.+-]+;base64,/i.test(u))
        : [];
    const hasVisionImages = cleanVisionUrls.length > 0;
    const hasAudioClips = cleanAudioUrls.length > 0;
    const hasMultimodalMedia = hasVisionImages || hasAudioClips;

    const hasCcsFn = Boolean(
        ctx?.ChatCompletionService
        && (typeof ctx.ChatCompletionService.sendRequest === 'function' || typeof ctx.ChatCompletionService.processRequest === 'function'),
    );
    if (!hasMultimodalMedia && !hasCcsFn && typeof rawDataFn !== 'function' && typeof rawFn !== 'function') {
        throw new Error('API генерации SillyTavern недоступно. Проверьте подключение модели.');
    }

    if (signal?.aborted) {
        throw new Error('Генерация остановлена пользователем.');
    }

    const activeApi = ctx.mainApi || 'openai';
    const isChatCompletion = activeApi === 'openai';
    const extRootCfg = (ctx?.extensionSettings?.pocket_artbook && typeof ctx.extensionSettings.pocket_artbook === 'object')
        ? ctx.extensionSettings.pocket_artbook
        : null;
    const effectiveReasoningOverride = reasoningEffortOverride !== undefined
        ? String(reasoningEffortOverride || '').trim()
        : (extRootCfg && extRootCfg.overrideReasoningEffort !== false
            ? String(extRootCfg.reasoningEffort || 'auto').trim()
            : '');
    if (hasAudioClips && !isChatCompletion) {
        throw new Error('Анализ аудио требует режим Chat Completion.');
    }
    if (hasVisionImages && !isChatCompletion) {
        if (visionOptional) {
            return await runLlmGeneration({
                system,
                user,
                jsonSchema,
                transportMode,
                presetCorrectionPrompt,
                stripActiveCharFromPreset,
                hideCharDefinitions: effectiveHideDefs,
                hideWorldInfo: effectiveHideWi,
                hideUserDef: effHideUser,
                hideCharOnlyDef: effHideChar,
                hideScenarioDef: effHideScen,
                stream,
                reasoningEffortOverride,
                visionImageUrls: [],
                visionImageDataUrls: [],
                visionOptional: false,
                signal,
                timeoutMs,
            });
        }
        throw new Error('Отправка примера-изображения (Vision) требует режим Chat Completion (Gemini, OpenAI, Claude, Grok, OpenRouter).');
    }
    const correctionClean = String(presetCorrectionPrompt || '').trim();

    let promptPayload;
    let sysPayload = '';
    let prefillPayload = '';
    let schemaPayload = null;
    const presetTrace = [];

    if (transportMode === 'prefill_user_msg') {
        if (isChatCompletion) {
            promptPayload = buildPresetAlignedMessages(ctx, user, system, presetCorrectionPrompt, {
                stripActiveCharFromPreset,
                hideCharDefinitions: effectiveHideDefs,
                hideWorldInfo: effectiveHideWi,
                hideUserDef: effHideUser,
                hideCharOnlyDef: effHideChar,
                hideScenarioDef: effHideScen,
                outTrace: presetTrace,
            });
            sysPayload = '';
        } else {
            const combinedUser = correctionClean ? `${user}\n\n${correctionClean}` : user;
            promptPayload = combinedUser;
            sysPayload = system;
            prefillPayload = String(ctx?.textCompletionSettings?.start_reply_with || '');
        }
    } else {
        promptPayload = user;
        sysPayload = system;
        schemaPayload = (isChatCompletion && jsonSchema && typeof jsonSchema === 'object')
            ? (jsonSchema.returnInvalid === false ? jsonSchema : { ...jsonSchema, returnInvalid: true })
            : (isChatCompletion && jsonSchema ? jsonSchema : null);
    }

    const mediaParts = [
        ...cleanVisionUrls.map((u) => ({ type: 'image_url', image_url: { url: u } })),
        ...cleanAudioUrls.map((u) => ({ type: 'audio_url', audio_url: { url: u } })),
    ];
    let visionMessagesPayload = null;
    if (hasMultimodalMedia) {
        const subParams = typeof ctx?.substituteParams === 'function'
            ? (str) => String(ctx.substituteParams(String(str ?? '')) ?? '')
            : (str) => String(str ?? '');
        if (Array.isArray(promptPayload)) {
            let injectedOntoTask = false;
            visionMessagesPayload = promptPayload.map((m) => {
                const rawContent = typeof m.content === 'string' ? m.content : '';
                const isOwnMsg = Boolean(m._paTask || m._paOwn);
                const textClean = isOwnMsg ? rawContent : subParams(rawContent);
                const isTaskMsg = Boolean(m._paTask) || (!injectedOntoTask && m.role === 'user' && textClean.includes(user.slice(0, Math.min(36, user.length))));
                if (!injectedOntoTask && isTaskMsg) {
                    injectedOntoTask = true;
                    return {
                        role: 'user',
                        content: [
                            { type: 'text', text: textClean },
                            ...mediaParts,
                        ],
                    };
                }
                const outMsg = { role: m.role, content: textClean };
                if (m.name) outMsg.name = m.name;
                return outMsg;
            });
            if (!injectedOntoTask) {
                visionMessagesPayload.push({
                    role: 'user',
                    content: [
                        { type: 'text', text: String(user || '') },
                        ...mediaParts,
                    ],
                });
            }
        } else {
            visionMessagesPayload = [];
            if (sysPayload) {
                visionMessagesPayload.push({ role: 'system', content: String(sysPayload) });
            }
            visionMessagesPayload.push({
                role: 'user',
                content: [
                    { type: 'text', text: String(promptPayload || user) },
                    ...mediaParts,
                ],
            });
        }
    }
    const cleanPromptPayload = Array.isArray(promptPayload)
        ? promptPayload.map(({ _paTask, _paOwn, ...rest }) => rest)
        : promptPayload;

    const visionDiagSummary = hasMultimodalMedia
        ? [
            ...cleanVisionUrls.map((u, idx) => `[Image #${idx + 1}: ${u.slice(0, 32)}... (~${Math.round((u.length * 0.75) / 1024)} KB)]`),
            ...cleanAudioUrls.map((u, idx) => `[Audio #${idx + 1}: ${u.slice(0, 28)}... (~${Math.round((u.length * 0.75) / 1024)} KB)]`),
        ]
        : undefined;

    const llmDiag = {
        kind: 'llm',
        startedAt: Date.now(),
        finishedAt: 0,
        status: hasVisionImages
            ? 'В процессе (анализ референса Vision ИИ)...'
            : 'В процессе (генерация текста ИИ)...',
        ok: null,
        api: activeApi,
        transportMode,
        presetTrace,
        extensionPrompts: {
            modeLabel: `${transportMode === 'json_schema' ? 'Строгая JSON Schema' : 'Через активный пресет'} · Определения: ${effectiveHideDefs ? 'скрыты' : 'вкл.'} · БД/Лорбуки: ${effectiveHideWi ? 'скрыты' : 'вкл.'}`,
            systemFromExtension: String(system || '').trim(),
            userFromExtension: String(user || '').trim(),
            presetCorrection: transportMode === 'prefill_user_msg' ? correctionClean : '',
            hasJsonSchema: Boolean(schemaPayload),
            visionAttachments: visionDiagSummary,
        },
        requestBody: sanitizePayloadStringForLog({
            transportMode,
            api: activeApi,
            hideCharDefinitions: effectiveHideDefs,
            hideWorldInfo: effectiveHideWi,
            systemPrompt: sysPayload || undefined,
            prefill: prefillPayload || undefined,
            hasJsonSchema: Boolean(schemaPayload),
            visionAttachments: visionDiagSummary,
            prompt: cleanPromptPayload,
        }, 400000),
        responsePreview: 'Ожидание ответа модели...',
    };
    lastRequestDiagnostics.llm = llmDiag;
    lastGenerationReasoning = '';

    let cancelledLocally = false;
    let abortedByParentSignal = false;
    const effectiveTimeoutMs = Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0
        ? Number(timeoutMs)
        : 0;
    const llmReqAbort = new AbortController();
    const forwardParentAbort = () => {
        cancelledLocally = true;
        abortedByParentSignal = true;
        try { llmReqAbort.abort(signal?.reason || new Error('Aborted')); } catch {}
    };
    if (signal) {
        if (signal.aborted) forwardParentAbort();
        else signal.addEventListener('abort', forwardParentAbort, { once: true });
    }
    const raceWithLlmTimeout = async (promiseFactory) => {
        if (effectiveTimeoutMs <= 0) {
            return await promiseFactory();
        }
        let timerId = null;
        const timeoutPromise = new Promise((_, reject) => {
            timerId = setTimeout(() => {
                cancelledLocally = true;
                try { llmReqAbort.abort(new Error('LLM Timeout')); } catch {}
                reject(new Error(`Превышено время ожидания ответа текстовой модели (${Math.round(effectiveTimeoutMs / 1000)} сек. — прокси не закрыл соединение). Нажмите Повторить или уменьшите уровень размышлений.`));
            }, effectiveTimeoutMs);
        });
        try {
            return await Promise.race([promiseFactory(), timeoutPromise]);
        } finally {
            if (timerId) clearTimeout(timerId);
        }
    };
    const runPromise = (async () => {
        try {
            const canUseChatCompletionService = isChatCompletion
                && ctx?.ChatCompletionService
                && (typeof ctx.ChatCompletionService.sendRequest === 'function' || typeof ctx.ChatCompletionService.processRequest === 'function');
            const extStreamSetting = stream !== undefined
                ? Boolean(stream)
                : Boolean(ctx?.extensionSettings?.pocket_artbook?.enableStreaming);
            if (canUseChatCompletionService && (hasMultimodalMedia || transportMode === 'prefill_user_msg' || extStreamSetting)) {
                const ccs = ctx.ChatCompletionService;
                if (ccs && (typeof ccs.processRequest === 'function' || typeof ccs.sendRequest === 'function')) {
                    const oai = ctx?.chatCompletionSettings || {};
                    const subParams = typeof ctx?.substituteParams === 'function'
                        ? (str) => String(ctx.substituteParams(String(str ?? '')) ?? '')
                        : (str) => String(str ?? '');
                    const finalMessages = hasMultimodalMedia
                        ? visionMessagesPayload
                        : (Array.isArray(promptPayload)
                            ? promptPayload.map((m) => {
                                const rawStr = typeof m.content === 'string' ? m.content : '';
                                const out = { role: m.role, content: (m._paTask || m._paOwn) ? rawStr : subParams(rawStr) };
                                if (m.name) out.name = m.name;
                                return out;
                            })
                            : [
                                ...(sysPayload ? [{ role: 'system', content: scrubDirectPayloadLeakMacros(sysPayload, {
                                    hideCharDefinitions: effectiveHideDefs,
                                    hideWorldInfo: effectiveHideWi,
                                    hideUserDef: effHideUser,
                                    hideCharOnlyDef: effHideChar,
                                    hideScenarioDef: effHideScen,
                                    shieldIdentity: Boolean(stripActiveCharFromPreset),
                                }) }] : []),
                                { role: 'user', content: scrubDirectPayloadLeakMacros(String(promptPayload || user), {
                                    hideCharDefinitions: effectiveHideDefs,
                                    hideWorldInfo: effectiveHideWi,
                                    hideUserDef: effHideUser,
                                    hideCharOnlyDef: effHideChar,
                                    hideScenarioDef: effHideScen,
                                    shieldIdentity: Boolean(stripActiveCharFromPreset),
                                }) },
                                ...(prefillPayload ? [{ role: 'assistant', content: String(prefillPayload) }] : []),
                            ]);
                    const useStream = Boolean(extStreamSetting && !hasMultimodalMedia);
                    const allowThoughts = Boolean(oai.show_thoughts);
                    const liveUserMaxTokens = Number(oai.openai_max_tokens)
                        || Number(globalThis.oai_settings?.openai_max_tokens)
                        || 0;
                    const reqData = await buildLiveChatCompletionPayload({
                        ctx,
                        ccs,
                        oai,
                        messages: finalMessages,
                        useStream,
                        allowThoughts,
                        liveUserMaxTokens,
                        effectiveReasoningOverride,
                        schemaPayload,
                    });
                    let vData;
                    try {
                        vData = await raceWithLlmTimeout(() => (
                            typeof ccs.sendRequest === 'function'
                                ? ccs.sendRequest(reqData, false, llmReqAbort.signal)
                                : ccs.processRequest(reqData, {}, false, llmReqAbort.signal)
                        ));
                    } catch (visionErr) {
                        const vMsg = String(visionErr?.message || visionErr || '');
                        const isRateOrServerErr = /\b(401|402|403|408|429|500|502|503|504)\b|quota|rate\s*limit|timeout|aborted/i.test(vMsg);
                        if (useStream && schemaPayload && !isRateOrServerErr && !cancelledLocally && !signal?.aborted) {
                            const retryNoStreamReq = { ...reqData, stream: false };
                            vData = await raceWithLlmTimeout(() => (
                                typeof ccs.sendRequest === 'function'
                                    ? ccs.sendRequest(retryNoStreamReq, false, llmReqAbort.signal)
                                    : ccs.processRequest(retryNoStreamReq, {}, false, llmReqAbort.signal)
                            ));
                        } else {
                            const isCapabilityReject = !isRateOrServerErr && (
                                /\b(400|404|415|422)\b/.test(vMsg)
                                || /image_url|audio_url|input_audio|multimodal|vision|audio|modality|media|unsupported|content.*array/i.test(vMsg)
                            );
                            if (hasVisionImages && visionOptional && isCapabilityReject && !cancelledLocally && !signal?.aborted && (typeof rawDataFn === 'function' || typeof rawFn === 'function')) {
                                return await runLlmGeneration({
                                    system,
                                    user,
                                    jsonSchema,
                                    transportMode,
                                    presetCorrectionPrompt,
                                    stripActiveCharFromPreset,
                                    hideCharDefinitions: effectiveHideDefs,
                                    hideWorldInfo: effectiveHideWi,
                                    stream,
                                    reasoningEffortOverride,
                                    visionImageUrls: [],
                                    visionImageDataUrls: [],
                                    visionOptional: false,
                                    signal,
                                    timeoutMs,
                                });
                            }
                            throw visionErr;
                        }
                    }
                    if (cancelledLocally || signal?.aborted) return '';

                    let rawStreamedText = '';
                    let rawStreamedReasoning = '';
                    if (typeof vData === 'function') {
                        await raceWithLlmTimeout(async () => {
                            for await (const chunk of vData()) {
                                if (cancelledLocally || signal?.aborted) break;
                                if (typeof chunk?.text === 'string') rawStreamedText = chunk.text;
                                if (allowThoughts && chunk?.state?.reasoning) {
                                    rawStreamedReasoning = String(chunk.state.reasoning);
                                }
                            }
                        });
                        if (cancelledLocally || signal?.aborted) return '';
                        const cleaned = extractUniversalReasoningAndText(ctx, null, rawStreamedText);
                        const finalText = cleaned.text;
                        const finalReasoning = allowThoughts
                            ? ([rawStreamedReasoning, cleaned.reasoning].filter(Boolean).join('\n\n').trim())
                            : '';
                        lastGenerationReasoning = finalReasoning;
                        llmDiag.finishedAt = Date.now();
                        llmDiag.ok = true;
                        llmDiag.status = hasVisionImages
                            ? `Успешно · Vision (${finalText.length} симв.)`
                            : `Успешно (${finalText.length} симв.)`;
                        llmDiag.responsePreview = sanitizePayloadStringForLog(finalText || '[Пустой ответ]', 250000);
                        return finalText;
                    }

                    const extracted = extractUniversalReasoningAndText(ctx, vData);
                    lastGenerationReasoning = allowThoughts ? extracted.reasoning : '';
                    llmDiag.finishedAt = Date.now();
                    llmDiag.ok = true;
                    llmDiag.status = hasVisionImages
                        ? `Успешно · Vision (${extracted.text.length} симв.)`
                        : `Успешно (${extracted.text.length} симв.)`;
                    llmDiag.responsePreview = sanitizePayloadStringForLog(extracted.text || '[Пустой ответ]', 250000);
                    return extracted.text;
                }
                if (hasVisionImages) {
                    if (visionOptional && (typeof rawDataFn === 'function' || typeof rawFn === 'function')) {
                        return await runLlmGeneration({
                            system,
                            user,
                            jsonSchema,
                            transportMode,
                            presetCorrectionPrompt,
                            stripActiveCharFromPreset,
                            hideCharDefinitions: effectiveHideDefs,
                            hideWorldInfo: effectiveHideWi,
                            stream,
                            visionImageUrls: [],
                            visionImageDataUrls: [],
                            visionOptional: false,
                            signal,
                            timeoutMs,
                        });
                    }
                    throw new Error('Сервис ChatCompletionService недоступен для отправки фото.');
                }
            }

            const oaiForReasoning = (effectiveReasoningOverride && isChatCompletion && ctx?.chatCompletionSettings && typeof ctx.chatCompletionSettings === 'object')
                ? ctx.chatCompletionSettings
                : null;
            const prevReasoningEffort = oaiForReasoning ? oaiForReasoning.reasoning_effort : undefined;
            if (oaiForReasoning) {
                oaiForReasoning.reasoning_effort = effectiveReasoningOverride;
            }

            const safeDirectPrompt = scrubDirectPayloadLeakMacros(cleanPromptPayload, {
                hideCharDefinitions: effectiveHideDefs,
                hideWorldInfo: effectiveHideWi,
                hideUserDef: effHideUser,
                hideCharOnlyDef: effHideChar,
                hideScenarioDef: effHideScen,
                shieldIdentity: Boolean(stripActiveCharFromPreset),
            });
            const safeDirectSys = scrubDirectPayloadLeakMacros(sysPayload, {
                hideCharDefinitions: effectiveHideDefs,
                hideWorldInfo: effectiveHideWi,
                hideUserDef: effHideUser,
                hideCharOnlyDef: effHideChar,
                hideScenarioDef: effHideScen,
                shieldIdentity: Boolean(stripActiveCharFromPreset),
            });
            const consumeIfStreamGenerator = async (maybeGen) => {
                if (typeof maybeGen !== 'function') return { isStream: false, text: '', reasoning: '' };
                let streamedText = '';
                let streamedReasoning = '';
                const allowThoughts = Boolean(ctx?.chatCompletionSettings?.show_thoughts);
                for await (const chunk of maybeGen()) {
                    if (cancelledLocally || signal?.aborted) return { isStream: true, text: '', reasoning: '' };
                    if (typeof chunk?.text === 'string') streamedText = chunk.text;
                    if (allowThoughts && chunk?.state?.reasoning) {
                        streamedReasoning = String(chunk.state.reasoning);
                    }
                }
                const cleaned = extractUniversalReasoningAndText(ctx, null, streamedText);
                return {
                    isStream: true,
                    text: cleaned.text,
                    reasoning: allowThoughts ? [streamedReasoning, cleaned.reasoning].filter(Boolean).join('\n\n').trim() : '',
                };
            };
            try {
                if (typeof rawDataFn === 'function') {
                    const data = await raceWithLlmTimeout(() => rawDataFn({
                        prompt: safeDirectPrompt,
                        api: activeApi,
                        systemPrompt: safeDirectSys,
                        prefill: prefillPayload,
                        instructOverride: false,
                        quietToLoud: false,
                        jsonSchema: schemaPayload,
                        signal: llmReqAbort.signal,
                    }));
                    if (cancelledLocally || signal?.aborted) return '';
                    const streamCheck = await consumeIfStreamGenerator(data);
                    const { text, reasoning } = streamCheck.isStream
                        ? streamCheck
                        : extractUniversalReasoningAndText(ctx, data);
                    lastGenerationReasoning = reasoning;
                    llmDiag.finishedAt = Date.now();
                    llmDiag.ok = true;
                    llmDiag.status = `Успешно (${text.length} симв.)`;
                    llmDiag.responsePreview = sanitizePayloadStringForLog(text || '[Пустой ответ]', 250000);
                    return text;
                }

                const fallbackTxt = await raceWithLlmTimeout(() => rawFn({
                    prompt: safeDirectPrompt,
                    api: activeApi,
                    systemPrompt: safeDirectSys,
                    prefill: prefillPayload,
                    instructOverride: false,
                    quietToLoud: false,
                    jsonSchema: schemaPayload,
                }));
                if (cancelledLocally || signal?.aborted) return '';
                const streamCheckFallback = await consumeIfStreamGenerator(fallbackTxt);
                const { text, reasoning } = streamCheckFallback.isStream
                    ? streamCheckFallback
                    : extractUniversalReasoningAndText(ctx, null, String(fallbackTxt || ''));
                lastGenerationReasoning = reasoning;
                llmDiag.finishedAt = Date.now();
                llmDiag.ok = true;
                llmDiag.status = `Успешно (${text.length} симв.)`;
                llmDiag.responsePreview = sanitizePayloadStringForLog(text || '[Пустой ответ]', 250000);
                return text;
            } finally {
                if (oaiForReasoning) {
                    oaiForReasoning.reasoning_effort = prevReasoningEffort;
                }
            }
        } catch (err) {
            llmDiag.finishedAt = Date.now();
            llmDiag.ok = false;
            llmDiag.status = 'Ошибка генерации ИИ';
            llmDiag.responsePreview = String(err?.message || err);
            throw err;
        } finally {
            if (signal) signal.removeEventListener('abort', forwardParentAbort);
        }
    })();

    if (!signal) return await runPromise;

    return await new Promise((resolve, reject) => {
        const onAbort = () => {
            cancelledLocally = true;
            abortedByParentSignal = true;
            llmDiag.finishedAt = Date.now();
            llmDiag.ok = false;
            llmDiag.status = 'Отменено пользователем';
            reject(new Error('Генерация в Pocket Artbook отменена пользователем.'));
        };
        if (signal.aborted) {
            onAbort();
            return;
        }
        signal.addEventListener('abort', onAbort, { once: true });
        runPromise.then(
            (val) => {
                signal.removeEventListener('abort', onAbort);
                if (abortedByParentSignal) return;
                resolve(val);
            },
            (err) => {
                signal.removeEventListener('abort', onAbort);
                if (abortedByParentSignal) return;
                reject(err);
            },
        );
    });
}
