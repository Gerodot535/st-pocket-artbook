// Pocket Artbook v1.5.1-beta — Post-History Unified Prompt Architecture & 100% Anchor-Free Creative Freedom
// Strict rules: zero emojis in code/prompts, zero examples (no e.g. / such as / parenthetical lists), zero taste bans.

export const STYLE_ONLY_REF_INSTRUCTION = '[STYLE & ANATOMY REFERENCE RULE: Use the attached reference image(s) purely for artistic rendering style, brushwork, lighting mood, color harmony, and anatomical rendering quality. Do NOT copy the specific character identities or outfits from the style references — depict the actual scene described in the prompt below.]';
export const SCENE_AWARE_REF_INSTRUCTION = '[APPEARANCE REFERENCE RULE: Use the attached reference image(s) for the character\'s canonical face structure, eye color, hair type, skin tone, and build, while strictly following the current scene prompt below for CURRENT CLOTHING, OUTFIT, and PHYSICAL STATE.]';

export const ARTBOOK_BATCH_JSON_SCHEMA = {
    name: 'pocket_artbook_batch_v5',
    description: 'Generates 1 to 4 distinct English visual prompts for the image generator, plus a unified story block strictly when advancing plot.',
    strict: false,
    returnInvalid: true,
    value: {
        type: 'object',
        properties: {
            overall_title: { type: 'string', description: 'Short title in the chat language (2-6 words).' },
            context_category: {
                type: 'string',
                description: 'Short semantic category label written STRICTLY in the roleplay chat language (2-5 words) invented freely to tell the roleplay story AI how to treat and integrate this information in the narrative. STRICTLY FORBIDDEN to use words referring to illustrations, pictures, images, artworks, drawings, or game-master acronyms.',
            },
            hidden_description: {
                type: 'string',
                description: 'Vivid description written STRICTLY in the roleplay chat language (Russian when chat is in Russian; 4-8 sentences) covering what is depicted ON THE GENERATED ARTWORK ITSELF plus any symbolism, omen, headline, lore meaning, or plot shift/continuation explicitly requested by the active button/mode or user prompt. STRICTLY FORBIDDEN to mechanically retell old chat history or past events that already happened before this artwork!',
            },
            layout_signature: {
                type: 'string',
                description: 'Brief 4-8 word English note summarizing the depicted scene focus.',
            },
            artworks: {
                type: 'array',
                items: {
                    type: 'object',
                    properties: {
                        caption: { type: 'string', description: 'Short header for this artwork or frame.' },
                        story_caption: {
                            type: 'string',
                            description: 'Unified story development block written STRICTLY in the roleplay chat language (Russian when chat is in Russian) with fresh actions, details, and spoken lines when Story Development mode is active. Omit when disabled.',
                        },
                        characters_in_frame: {
                            type: 'string',
                            description: 'Who physically appears inside this artwork crop: "none" (strictly zero people of any kind), "char_only" (main story character without user persona), "user_only" (user persona without main story character), "both" (both appear), or "other" (only secondary NPCs appear).',
                        },
                        aspect_ratio: {
                            type: 'string',
                            description: 'Chosen frame aspect ratio from the allowed model list: 1:1, 2:3, 3:2, 3:4, 4:3, 4:5, 5:4, 9:16, 16:9, or 21:9.',
                        },
                        visual_prompt: {
                            type: 'string',
                            description: 'Complete, densely detailed English visual prompt for the image generator obeying ALL user refining rules with supreme priority. NEVER include raw XML tags or meta-instruction titles — translate their effect into pure visual scene description!',
                        },
                    },
                    required: ['caption', 'visual_prompt'],
                },
            },
        },
        required: ['overall_title', 'hidden_description', 'artworks'],
    },
};

export function buildArtbookBatchJsonSchema(allowedRatios = [], { needStory = false } = {}) {
    const cleanRatios = Array.isArray(allowedRatios) && allowedRatios.length > 0
        ? allowedRatios.map((x) => String(x || '').trim()).filter(Boolean)
        : ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
    const itemProps = { ...ARTBOOK_BATCH_JSON_SCHEMA.value.properties.artworks.items.properties };
    if (!needStory) {
        delete itemProps.story_caption;
    }
    itemProps.aspect_ratio = {
        type: 'string',
        enum: cleanRatios,
        description: `Chosen frame aspect ratio strictly from the active image model's supported list: ${cleanRatios.join(', ')}.`,
    };
    const itemRequired = needStory ? ['caption', 'story_caption', 'visual_prompt'] : ['caption', 'visual_prompt'];
    return {
        ...ARTBOOK_BATCH_JSON_SCHEMA,
        value: {
            ...ARTBOOK_BATCH_JSON_SCHEMA.value,
            properties: {
                overall_title: ARTBOOK_BATCH_JSON_SCHEMA.value.properties.overall_title,
                context_category: ARTBOOK_BATCH_JSON_SCHEMA.value.properties.context_category,
                hidden_description: ARTBOOK_BATCH_JSON_SCHEMA.value.properties.hidden_description,
                layout_signature: ARTBOOK_BATCH_JSON_SCHEMA.value.properties.layout_signature,
                artworks: {
                    ...ARTBOOK_BATCH_JSON_SCHEMA.value.properties.artworks,
                    items: {
                        ...ARTBOOK_BATCH_JSON_SCHEMA.value.properties.artworks.items,
                        properties: itemProps,
                        required: itemRequired,
                    },
                },
            },
        },
    };
}

export const UNIVERSAL_BUTTON_JSON_SCHEMA = {
    name: 'pocket_artbook_custom_button_architect_v4',
    description: 'Creates a maximally adaptable, setting-agnostic visual instruction for a reusable user button.',
    strict: false,
    returnInvalid: true,
    value: {
        type: 'object',
        properties: {
            suggested_name: { type: 'string', description: 'Short button label in Russian for the UI (1-3 words).' },
            universal_prompt: {
                type: 'string',
                description: 'Setting-agnostic, character-agnostic reusable instruction written STRICTLY in the requested target language (100% English when target language is English; 100% Russian when target language is Russian) that adapts flexibly to any future world, genre, era, and cast.',
            },
        },
        required: ['suggested_name', 'universal_prompt'],
    },
};

export const ADDON_PROMPT_AI_JSON_SCHEMA = {
    name: 'pocket_artbook_addon_modifier_builder_v3',
    description: 'Builds a reusable refining instruction for the Text AI.',
    strict: false,
    returnInvalid: true,
    value: {
        type: 'object',
        properties: {
            suggested_button_name: { type: 'string', description: 'Short Russian name for the UI list (1-3 words).' },
            addon_prompt: {
                type: 'string',
                description: 'Clear, effective reusable instruction for the Text AI director written STRICTLY in the requested target language (100% English when target language is English; 100% Russian when target language is Russian).',
            },
        },
        required: ['addon_prompt'],
    },
};

export const SLOT_REFINE_JSON_SCHEMA = {
    name: 'pocket_artbook_slot_refiner_v2',
    description: 'Rewrites and fixes a single artwork visual prompt according to user feedback.',
    strict: false,
    returnInvalid: true,
    value: {
        type: 'object',
        properties: {
            caption: { type: 'string', description: 'Updated short Russian caption.' },
            revised_visual_prompt: {
                type: 'string',
                description: 'Complete revised English visual prompt fixing everything the user pointed out, obeying user refining rules with supreme priority, keeping strict style separation and zero meta-tags.',
            },
        },
        required: ['revised_visual_prompt'],
    },
};

export const COMIC_PRESET_OPTIONS = [
    { id: 'auto', label: 'Авто' },
    { id: 'manhwa', label: 'Манхва / Вебтун' },
    { id: 'bara', label: 'Бара' },
    { id: 'manga', label: 'Японская манга' },
    { id: 'western', label: 'Западный комикс' },
    { id: 'yonkoma', label: '4-кома' },
];

export const COMIC_DELIVERY_OPTIONS = [
    { id: 'single_page', label: 'Комикс с облачками на арте' },
    { id: 'art_plus_story', label: 'Чистые кадры + рассказ' },
];

export const CONCEPT_TEXT_MODE_OPTIONS = [
    { id: 'none', label: 'Без текста' },
    { id: 'with_text', label: 'С текстом' },
];

export function buildOnArtLanguageDirective(onArtLanguage = 'auto', customLang = '') {
    const mode = String(onArtLanguage || 'auto').trim();
    if (mode === 'none') {
        return 'ON-ART TEXT & LETTERING: STRICTLY DISABLED — produce a 100% textless pure visual image with ZERO written words, letters, titles, or speech bubbles.';
    }
    const verbatimMandate = ' VERBATIM READABLE TEXT MANDATE: Modern image generators can render crisp readable paragraphs, encyclopedia entries, articles, profile cards, bullet lists, stat labels, captions, and quotes — whenever the button, layout, or user request asks for readable text, articles, or info blocks on the artwork, NEVER write vague placeholders like "a readable article" or "paragraph of text"! You MUST write the EXACT VERBATIM words, headings, bullet points, quotes, and short readable text passages inside double quotes directly inside the English visual_prompt so the image model actually prints real legible text on the canvas.';
    if (mode === 'ru') {
        return `ON-ART TEXT LANGUAGE: STRICTLY 100% RUSSIAN (РУССКИЙ ЯЗЫК) — write all on-canvas text exclusively in clean, natural Russian Cyrillic inside double quotes without mixing in other languages.${verbatimMandate}`;
    }
    if (mode === 'en') {
        return `ON-ART TEXT LANGUAGE: STRICTLY 100% ENGLISH — write all on-canvas text exclusively in clean, idiomatic English inside double quotes without mixing in other languages.${verbatimMandate}`;
    }
    if (mode === 'custom' && String(customLang || '').trim()) {
        const cl = String(customLang).trim();
        return `ON-ART TEXT LANGUAGE: STRICTLY 100% ${cl} — write all on-canvas text exclusively in ${cl} inside double quotes without mixing in other languages.${verbatimMandate}`;
    }
    return `ON-ART TEXT LANGUAGE: AUTO (SINGLE CONSISTENT LANGUAGE) — match the primary language of the roleplay chat messages for all on-canvas text inside double quotes, keeping all lettering consistent in one language without mixing two languages together.${verbatimMandate}`;
}

export function buildComicFormatRules(comicPreset = 'auto', comicCustomNote = '') {
    const presetMap = {
        auto: 'SELECTED COMIC FORMAT: SEQUENTIAL COMIC — feel inspired to craft an engaging, visually varied multi-panel layout with any number, shape, and rhythm of panels (vertical, horizontal, large focal beats, or intimate detail shots) that best serves the emotion and flow of the scene.',
        manhwa: 'SELECTED COMIC FORMAT: KOREAN MANHWA / WEBTOON — bring the scene to life in Korean manhwa / webtoon comic format, freely exploring an expressive, creative variety of panel proportions, transitions, airy or dynamic beats, and whatever panel count feels most natural for this moment.',
        bara: 'SELECTED COMIC FORMAT: BARA MANGA / BARA COMIC — bring the scene to life as a Bara manga / Bara comic (celebrating masculine bara physique, presence, and expressive acting as fitting the characters), freely playing with varied, impactful panel sizes, shapes, and any natural number of panels.',
        manga: 'SELECTED COMIC FORMAT: JAPANESE MANGA — bring the scene to life as an expressive Japanese manga comic page, freely experimenting with dynamic, varied panel shapes, contrasts of scale, emotional accents, and whatever panel count best fits the beat.',
        western: 'SELECTED COMIC FORMAT: WESTERN COMIC / GRAPHIC NOVEL — bring the scene to life as a Western comic / graphic novel page, freely exploring an interesting interplay of varied panel sizes, shapes, and pacing with any panel count suited to the story.',
        yonkoma: 'SELECTED COMIC FORMAT: 4-KOMA COMIC STRIP — bring the scene to life as an expressive 4-koma comic strip with lively panel rhythm, comedic or emotional timing, and creative visual charm.',
    };
    const base = presetMap[comicPreset] || presetMap.auto;
    const custom = String(comicCustomNote || '').trim()
        ? `\nUSER GLOBAL COMIC PREFERENCE: ${String(comicCustomNote).trim()}`
        : '';
    const promptMandate = '\nVISUAL PROMPT INTEGRATION: Since the image generator only sees the image prompt field you write, weave the chosen comic format and your imaginative, varied panel arrangement directly into the English image prompt with full creative freedom!';
    return base + custom + promptMandate;
}

function buildConceptCreativeFreedomRules(density = 'max_almanac', kind = 'character', conceptCustomNote = '', { hasCustomBlueprint = false } = {}) {
    const extra = String(conceptCustomNote || '').trim()
        ? `\nUSER GLOBAL CONCEPT PREFERENCE: ${String(conceptCustomNote).trim()}`
        : '';

    const densityScale = density === 'auto'
        ? (hasCustomBlueprint
            ? 'CUSTOM CONCEPT BLUEPRINT EXECUTION: Follow EVERY category, layout zone, inset panel, decorative frame, graphic ornament, and focal hierarchy specified in the Custom Button Blueprint above at FULL, BOLD, COMMANDING PRINT-POSTER / ARTBOOK SCALE — fill the entire canvas richly with large expressive figures and crisp readable sub-panels, NEVER shrinking the composition into tiny sparse doodles or wasted blank void.'
            : 'FULL-SCALE CONCEPT PRESENTATION: Compose a bold, generous, high-detail artbook page with commanding focal scale and crisp readable visual elements filling the canvas cleanly without tiny cramped miniatures or wasted empty void.')
        : density === 'focused'
            ? 'CONCEPT COMPOSITION SCALE: FOCUSED STUDY — compose a clean, spacious layout centered on a dominant large primary view with a small number of large, expressive complementary panels.'
            : density === 'balanced'
                ? 'CONCEPT COMPOSITION SCALE: BALANCED SPREAD — compose a harmonious multi-panel concept page with a clear focal hierarchy, large readable figures, and varied complementary sub-views.'
                : 'CONCEPT COMPOSITION SCALE: RICH MULTI-PANEL ARTBOOK SPREAD — compose a full, richly detailed multi-panel visual study with commanding scale, varied panel proportions, and zero empty wasted void.';

    const subjectFreedom = kind === 'item'
        ? 'CREATIVE FREEDOM (UNINHABITED OBJECT / ARTIFACT CONCEPT): You have complete artistic freedom to invent the most fitting multi-angle visual presentation, breakdown, and layout for this specific object based on its nature, era, and role in the story, with zero people present.'
        : kind === 'location'
            ? 'CREATIVE FREEDOM (UNINHABITED LOCATION / ENVIRONMENT CONCEPT): You have complete artistic freedom to invent the most fitting architectural/spatial angles, perspectives, and detail panels that capture this specific place and its atmosphere, with zero people present.'
            : kind === 'map'
                ? 'CREATIVE FREEDOM (UNINHABITED MAP / CARTOGRAPHY CONCEPT): You have complete artistic freedom to invent the cartographic layout, scale, and visual presentation that best fits this world and location, with zero people present.'
                : 'CREATIVE FREEDOM (CHARACTER CONCEPT ART): You have complete artistic freedom to invent a unique, non-formulaic multi-panel layout tailored specifically to this character, their current state in the scene, their personality, and their world — freely choosing whichever angles, close-ups, expressions, states, or visual facets reveal them best without following any fixed checklist.';

    return [densityScale, subjectFreedom, extra].filter(Boolean).join('\n');
}

const NO_CHARACTERS_ENFORCEMENT_BLOCK = [
    '### STRICT NO-CHARACTERS RULE (UNINHABITED FOCUS ONLY):',
    '- Depict ONLY the inanimate subject, room, architecture, landscape, or cartography — do NOT include any characters, human/humanoid figures, faces, hands, or silhouettes anywhere in the scene!',
    '- Even though characters appear in the roleplay chat text above, use the chat ONLY to understand the object, space, or geography.',
    '- Explicitly state inside every English visual_prompt: "no humans, no characters, no people in frame, uninhabited view".',
].join('\n');

const CORE_DIRECTOR_RULES = [
    'You are a master visual scene, artbook, and comic director working from the canonical character definitions and roleplay chat history provided above.',
    'CRITICAL HIERARCHY & DIRECTOR LAWS:',
    '0. SUPREME PRIORITY OF USER REFINING RULES: Whenever "USER MANDATORY REFINING RULES" or "USER SPECIFIC SCENE REFINEMENT" appear below, they hold ABSOLUTE SUPREME OVERRIDE PRIORITY over every default guideline in this prompt! If a user rule conflicts with a default mode description, ALWAYS obey the user rule 100%!',
    '1. LIVE CLOTHING & PHYSICAL STATE CONTINUITY (WHEN CHARACTERS ARE ALLOWED): Use canonical character/persona definitions for core identity and build, while tracking the chat history above chronologically up to the target message for ACTUAL CURRENT OUTFIT and CURRENT EXTERNAL/PHYSICAL STATE in this exact moment — never fall back to outdated clothes when the scene changed them!',
    '2. NATURAL STAGING & FULL COMPOSITIONAL FREEDOM: Choose all framing, perspective, character positions, and spatial staging 100% freely and organically yourself so poses, interactions, and anatomy look completely natural for the moment — never force awkward viewpoints or unnatural character placement.',
    '3. MULTI-ART SERIES (WHEN COUNT > 1): Every requested artwork MUST show a genuinely distinct moment, facet, card, page, or beat — NEVER produce duplicate or near-identical prompts!',
    '4. FORMAT RESPECT & META-TAG HYGIENE: For pure standalone scene illustrations without a specific comic/concept format, keep medium/brushwork unforced so the user\'s external style preset works cleanly; whenever a specific Comic format (Manhwa, Bara, Manga, Western comic, 4-koma), Concept Art, or Custom Button format IS selected below, you MUST explicitly write that chosen format and its presentation directly into the image prompt with full creative freedom adapted to the roleplay context! When user refining prompts contain meta-rules or XML tags, obey their intent completely and NEVER copy raw XML tag names or negative meta-words verbatim into the image prompt.',
    '5. ARTWORK & PROMPT-INTENT DESCRIPTION (ZERO OLD CHAT RETELLING!): Write [[PA_NOTE]] / hidden_description STRICTLY in the primary language of the roleplay chat (Russian when chat is in Russian; 4-8 sentences) describing what is actually drawn ON THE GENERATED ARTWORK ITSELF AND fulfilling any symbolic meaning, prophecy, news/clue content, or plot progression requested by the selected button, Story Development mode, or user refinement. NEVER waste words retelling old chat chronology, past timestamps, or events that already happened in earlier chat messages!',
].join('\n');

export function resolveBuiltinAllowCharacters(actionKind) {
    if (actionKind === 'item' || actionKind === 'map' || actionKind === 'location') return false;
    return true;
}

export function customButtonHasTextLayout(customButton) {
    if (!customButton || typeof customButton !== 'object') return false;
    if (customButton.conceptTextMode === 'with_text') return true;
    if (customButton.conceptTextMode === 'none') return false;
    const p = String(customButton.prompt || '');
    return /(?:typography|lettering|title|header|headline|infographic|stat\s*bar|profile\s*card|quote|slogan|caption|label|text\s*block|bio\s*card|nameplate|callout|article|encycloped|заголов|инфографик|цитат|карточк|подпис|типографик|стать|энциклопед)/i.test(p);
}

export function buildArtbookPresetCorrectionPrompt({
    hasRefiningPrompts = false,
    isRefinementDoctor = false,
    wantVisibleStory = false,
    allowUserDialogue = true,
    requestedCount = 1,
} = {}) {
    const lines = [
        '[POCKET ARTBOOK // FINAL EXECUTION OVERRIDE]',
        '- Do NOT write a roleplay story post, character turn, status tracker, goal list, or interactive choices from the RP preset.',
    ];
    if (allowUserDialogue) {
        lines.push('- CREATIVE FREEDOM FOR PLAYER / USER DIALOGUE & ACTING: Roleplay preset rules against speaking, thinking, or acting for the player/user apply ONLY to regular text chat turns — for Pocket Artbook comics, speech bubbles, captions, and scenes, feel completely free and encouraged to give the player persona natural, lively spoken dialogue, reactions, and active agency true to their personality so they shine as a full participant rather than a silent bystander!');
    }
    if (hasRefiningPrompts) {
        lines.push('- MANDATORY FINAL CHECK: Before writing [[PA_PROMPT]], verify that EVERY SINGLE instruction from "USER MANDATORY REFINING RULES (SUPREME OVERRIDE PRIORITY)" above is 100% obeyed and visibly materialized inside every English visual prompt (with zero raw XML tag names copied).');
    }
    if (isRefinementDoctor) {
        lines.push('- Output ONLY [[PA_CAPTION]]...[[/PA_CAPTION]] and [[PA_PROMPT]]...[[/PA_PROMPT]] (100% English visual prompt inside [[PA_PROMPT]], zero JSON!).');
    } else {
        const artCountClause = requestedCount > 1
            ? `EXACTLY ${requestedCount} SEPARATE CLOSED [[PA_ART]]...[[/PA_ART]] blocks (#1 through #${requestedCount} — never stop early at 1 or 2!)`
            : '[[PA_ART]]...[[/PA_ART]]';
        lines.push(`- Output ONLY the exact tags [[PA_TITLE]], [[PA_CATEGORY]], [[PA_LAYOUT]], [[PA_NOTE]] (describing ONLY the artwork itself in chat language, ZERO chat history retelling!), and ${artCountClause} (each containing [[PA_CAPTION]], [[PA_CHARS]], [[PA_ASPECT]], ${wantVisibleStory ? '[[PA_STORY]], ' : ''}and 100% English [[PA_PROMPT]]) — zero JSON and zero text outside tags!`);
    }
    return lines.join('\n');
}

export function buildInstantArtbookTask({
    actionKind = undefined,
    kind = undefined,
    customButton = null,
    artCount = 1,
    sceneScope = 'from_scene',
    allowCharacters = undefined,
    requestedAspectRatio = 'ai_auto',
    supportedAspectRatios = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'],
    charName = '',
    userName = '',
    onArtLanguage = 'auto',
    customOnArtLanguage = '',
    conceptDensity = 'max_almanac',
    conceptTextMode = undefined, // undefined (auto-resolve) | 'none' (explicitly textless) | 'with_text' (explicitly enabled)
    conceptNumbering = 'auto', // 'auto' | 'no_numbers' | 'numbered'
    conceptBlockCount = 0, // 0 = AI auto, 1..80 = target block/element count on sheet
    conceptCustomNote = '',
    comicPreset = 'auto',
    comicDelivery = 'single_page',
    comicCustomNote = '',
    withStoryCaption = false,
    transportMode = 'json_schema',
    activeRefiningPrompts = [],
    userRefinement = '',
    sceneContext = '',
    recentLayouts = [],
}) {
    actionKind = String(actionKind || kind || 'scene').trim();
    const cbPrompt = String(customButton?.prompt || '').trim();
    const cbType = customButton?.buttonType || customButton?.category || 'special';

    let charsMode = 'yes';
    if (allowCharacters === 'auto') {
        charsMode = 'auto';
    } else if (allowCharacters !== undefined) {
        charsMode = allowCharacters ? 'yes' : 'no';
    } else if (customButton && customButton.charsMode) {
        charsMode = customButton.charsMode;
    } else if (customButton && customButton.allowCharacters !== undefined) {
        charsMode = customButton.allowCharacters ? 'yes' : 'no';
    } else {
        charsMode = resolveBuiltinAllowCharacters(actionKind) ? 'yes' : 'no';
    }
    const effectiveAllowChars = charsMode !== 'no';

    const effectiveIsComic = actionKind === 'comic' || (Boolean(cbPrompt) && cbType === 'comic');
    const effectiveIsConcept = ['character', 'item', 'location', 'map'].includes(actionKind) || (Boolean(cbPrompt) && cbType === 'concept');
    const effectiveIsPureScene = actionKind === 'scene' || (Boolean(cbPrompt) && cbType === 'scene');
    const effectiveIsPortrait = actionKind === 'portrait';
    const effectiveIsSpecialBtn = Boolean(cbPrompt) && cbType === 'special';

    const isComicArtPlusStory = effectiveIsComic && comicDelivery === 'art_plus_story';
    const wantVisibleStory = Boolean(sceneScope === 'new_scene' || isComicArtPlusStory || withStoryCaption);
    const isPresetMode = transportMode === 'prefill_user_msg';

    const safeCount = Math.max(1, Math.min(12, Number(artCount) || 1));

    const userRefinementAsksForText = /(?:стать|энциклопед|сводк|текст\s+читал|надпис|заголов|инфографик|цитат|анкет|карточк|article|encycloped|readable\s+text|infographic|caption|lettering)/i.test(String(userRefinement || ''));

    const forceConceptOrSpecialTextless = (() => {
        if (!effectiveIsConcept && !effectiveIsSpecialBtn) return false;
        if (onArtLanguage === 'none') return true;
        if (userRefinementAsksForText) return false;
        if (conceptTextMode === 'with_text') return false;
        if (conceptTextMode === 'none') {
            if (cbPrompt && customButton?.conceptTextMode === 'with_text') return false;
            if (effectiveIsSpecialBtn && customButton?.conceptTextMode !== 'none' && customButtonHasTextLayout(customButton)) {
                // Only disable text on a text-based Special button if user explicitly toggled 'none' override or set button to 'none'
                return conceptTextMode === 'none' && customButton?.conceptTextMode === 'none';
            }
            return effectiveIsConcept;
        }
        if (cbPrompt && customButtonHasTextLayout(customButton)) return false;
        return effectiveIsConcept;
    })();

    const forceSceneTextless = (effectiveIsPureScene || effectiveIsPortrait) && !userRefinementAsksForText;
    const langRule = (isComicArtPlusStory || forceSceneTextless || forceConceptOrSpecialTextless)
        ? 'ON-ART TEXT & LETTERING: STRICTLY DISABLED — produce a 100% textless pure visual artwork with ZERO written words, letters, captions, or speech bubbles.'
        : buildOnArtLanguageDirective(onArtLanguage, customOnArtLanguage);

    const lines = [];

    // 1. ALL CHAT HISTORY FIRST! Zero instructions are split or buried before long chat context!
    if (String(sceneContext || '').trim()) {
        lines.push([
            '=== ROLEPLAY SCENE & CHAT HISTORY SOURCE MATERIAL (READ CHRONOLOGICALLY UP TO TARGET MESSAGE) ===',
            String(sceneContext).trim(),
            '=== END OF ROLEPLAY CHAT HISTORY ===',
            '',
        ].join('\n'));
    }

    // 2. ALL 100% OF POCKET ARTBOOK PROMPTS & INSTRUCTIONS UNIFIED AFTER CHAT HISTORY!
    lines.push('[POCKET ARTBOOK // COMPLETE VISUAL DIRECTOR INSTRUCTIONS — APPLY TO THE SCENE ABOVE]');
    if (isPresetMode) {
        lines.push(CORE_DIRECTOR_RULES);
    } else {
        lines.push('HIERARCHY REMINDER: Apply all director laws and obey USER MANDATORY REFINING RULES below with supreme override priority over default descriptions.');
    }
    lines.push('');

    lines.push(`### REQUESTED ARTWORK COUNT: ${safeCount} (produce EXACTLY ${safeCount} ${safeCount === 1 ? 'artwork' : 'COMPLETELY DISTINCT artworks — every single one #1..' + safeCount + ' must have a different composition, focus, card/page, or sequential beat, zero duplicates!'})`);
    lines.push(`### ${langRule}`);

    if (!effectiveAllowChars) {
        lines.push(NO_CHARACTERS_ENFORCEMENT_BLOCK);
    } else if (charsMode === 'auto') {
        lines.push([
            '### CHARACTER PRESENCE (AI AUTO-DECISION PER ARTWORK):',
            '- Decide naturally from the request and scene whether people belong inside each frame crop or whether the shot is purely uninhabited.',
            '- Declare your choice inside [[PA_CHARS]]none | char_only | user_only | both | other[[/PA_CHARS]].',
            '- Whenever you choose "none", depict ZERO people, hands, or silhouettes and explicitly state inside the English visual_prompt: "no humans, no characters, no people in frame, uninhabited view".',
        ].join('\n'));
    } else {
        lines.push('### CHARACTER PRESENCE IN FRAME: Declare inside [[PA_CHARS]]char_only | user_only | both | other | none[[/PA_CHARS]] who physically appears inside each artwork.');
    }

    if (effectiveAllowChars && (String(charName || '').trim() || String(userName || '').trim())) {
        const namedCast = [
            String(charName || '').trim() ? `story character "${String(charName).trim()}"` : '',
            String(userName || '').trim() ? `user persona "${String(userName).trim()}"` : '',
        ].filter(Boolean).join(' and ');
        lines.push([
            '### SIGNED HERO PHOTO BINDING & SHORT VISUAL TAGS (ZERO IDENTITY CONFUSION):',
            `- Whenever ${namedCast} (or any other character) appears, acts, or speaks inside the English visual_prompt, pair their name with a concise 1-3 word distinctive visual tag taken from their actual appearance in their definition so the image generator never confuses who is who across any cast or persona!`,
        ].join('\n'));
    }

    const allowedRatios = Array.isArray(supportedAspectRatios) && supportedAspectRatios.length > 0
        ? supportedAspectRatios
        : ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
    if (!requestedAspectRatio || requestedAspectRatio === 'ai_auto') {
        lines.push(`### FRAME ASPECT RATIO (AI AUTO-CHOICE): Freely select the single best-fitting aspect ratio for each artwork from [${allowedRatios.join(', ')}] matching your natural composition, and output it inside [[PA_ASPECT]]...[[/PA_ASPECT]].`);
    } else if (requestedAspectRatio !== 'native') {
        lines.push(`### FRAME ASPECT RATIO: Compose every artwork for ${requestedAspectRatio} and output [[PA_ASPECT]]${requestedAspectRatio}[[/PA_ASPECT]].`);
    }

    if (sceneScope === 'new_scene') {
        lines.push([
            '### TEMPORAL & NARRATIVE MODE: STORY DEVELOPMENT / NEW SCENE (РАЗВИТИЕ СЮЖЕТА)',
            'Do NOT merely repeat what already happened in the last message! Advance the plot forward into a vivid new beat, event, reaction, or dialogue exchange (guided by user refinement if provided).',
            'MANDATORY DIALOGUES & EVENTS IN UNIFIED STORY BLOCK: Write ONE unified, immersive story block beneath the artwork STRICTLY in the primary language of the roleplay chat (Russian when chat is in Russian; 5-9 vivid sentences) containing the exact new events, actions, state changes, AND natural spoken dialogue exchanges from all participating characters (freely including lively lines and reactions from the player persona when present, independent of regular RP preset restrictions!) so both the player reading it and the RP narrator in chat memory receive 100% of the plot progression!',
        ].join('\n'));
    } else if (sceneScope === 'off_plot') {
        const hasContextChat = /\[Chat Message|===\s*ROLEPLAY SCENE/i.test(String(sceneContext || '')) && String(sceneContext || '').trim().length > 0;
        lines.push([
            '### TEMPORAL & NARRATIVE MODE: OFF-PLOT / STANDALONE WITH CAST (ВНЕ СЮЖЕТА)',
            hasContextChat
                ? 'Create a standalone, off-plot illustration or series that does NOT advance or alter the active roleplay plotline! Any chat messages included above are provided STRICTLY as helpful background context (character chemistry, recent jokes/details, tone, and world knowledge).'
                : 'Chat history was intentionally omitted (0 messages). Create a standalone, off-plot illustration or series completely independent of the current roleplay plotline!',
            effectiveAllowChars
                ? 'Keep the canonical appearance, build, personality, and iconic traits of the active character(s) / player persona from their definitions (and background context if provided), while giving full creative freedom to the off-plot scenario, outfit, setting, or custom button format requested by the user.'
                : 'Focus purely on the requested standalone subject, environment, or concept format with ZERO people or characters present.',
            'ARTWORK DESCRIPTION FOCUS: In [[PA_NOTE]] / hidden_description, briefly describe what is shown on this standalone off-plot artwork (3-6 sentences in the user language).',
        ].join('\n'));
    } else {
        lines.push([
            '### TEMPORAL & NARRATIVE MODE: FROM CURRENT SCENE',
            effectiveAllowChars
                ? 'Ground the visual depiction faithfully in the current roleplay scene above, preserving characters\' exact current clothing, physical state, and props.'
                : 'Ground the object, map, or environment faithfully in the current roleplay scene above with ZERO people or characters present.',
            'ARTWORK DESCRIPTION FOCUS: In [[PA_NOTE]] / hidden_description, describe the visual artwork itself AND any symbolic interpretation, omen, text/headline, or narrative hook requested by the button/user prompt (4-8 sentences in chat language) — NEVER summarize or retell what happened earlier in the roleplay chat!',
        ].join('\n'));
    }

    if (cbPrompt) {
        const typeHeader = cbType === 'concept'
            ? 'CUSTOM CONCEPT-ART BUTTON'
            : cbType === 'comic'
                ? 'CUSTOM COMIC BUTTON'
                : cbType === 'scene'
                    ? 'CUSTOM PURE SCENE ILLUSTRATION BUTTON (SINGLE FULL-BLEED CINEMATIC SCENE, NOT A COMIC OR CONCEPT SHEET)'
                    : 'CUSTOM SPECIAL / POSTER / EDITORIAL BLUEPRINT BUTTON';
        lines.push(`\n### ${typeHeader} ("${customButton?.name || 'Custom'}"):\n${cbPrompt}`);
        if (safeCount > 1) {
            lines.push(`Since count is ${safeCount}, make each of the ${safeCount} artworks a distinct card, spread, angle, or thematic facet of "${customButton?.name || 'Custom'}" — never repeat the same image!`);
        }
        if (effectiveIsConcept) {
            const btnConceptMode = customButton?.conceptMode || 'auto';
            const resolvedBtnDensity = btnConceptMode === 'inherit' ? conceptDensity : btnConceptMode;
            lines.push(buildConceptCreativeFreedomRules(resolvedBtnDensity, effectiveAllowChars ? 'character' : 'item', conceptCustomNote, { hasCustomBlueprint: true }));
        } else if (effectiveIsComic) {
            const resolvedBtnComic = customButton?.comicMode ? customButton.comicMode : comicPreset;
            lines.push(buildComicFormatRules(resolvedBtnComic, comicCustomNote));
            if (!isComicArtPlusStory) {
                lines.push('COMIC PANEL & BUBBLE STRUCTURE INSIDE English visual_prompt: Structure the English visual_prompt as a multi-panel comic page divided into sequential panels ("Panel 1: ...; Panel 2: ...")' + (onArtLanguage === 'none' ? ' with no speech bubbles.' : ' and invite the image generator to draw comic speech bubbles / thought bubbles containing exact spoken lines in double quotes — always anchoring each bubble tail to the speaker using their name PLUS a 1-3 word visual appearance tag (especially when the line addresses another character by name!) and freely giving the player persona lively spoken dialogue alongside other characters!'));
            }
        } else if (cbType === 'special') {
            lines.push('FULL-SCALE BLUEPRINT EXECUTION: Follow EVERY layout category, framing element, graphic ornament, text/infographic card, and focal hierarchy in the button blueprint above at bold, commanding, full-bleed print/magazine scale — never shrink figures or details into tiny sparse doodles!');
        }
    } else if (effectiveIsPureScene) {
        lines.push([
            `\n### SUBJECT: PURE CINEMATIC SCENE ILLUSTRATION / CG (${safeCount === 1 ? '1 full-bleed immersive scene illustration' : `series of ${safeCount} distinct scene illustrations capturing different moments or facets of the scene`})`,
            'IMPORTANT: This is a pure standalone scene artwork — NOT a comic page and NOT a concept reference sheet! Draw NO panel dividers and NO speech bubbles. Focus 100% on rich composition, lighting, environment depth, atmosphere, and exact character acting/clothing in the moment.',
        ].join('\n'));
    } else if (effectiveIsPortrait) {
        lines.push([
            `\n### SUBJECT: CHARACTER PORTRAIT (${safeCount === 1 ? '1 focused character portrait illustration' : `series of ${safeCount} distinct character portrait illustrations`})`,
            'IMPORTANT: Create an expressive standalone portrait focusing directly on the character(s) — clearly showcasing their face, expression, current clothing/outfit, physical condition, lighting, and surrounding atmosphere in the current setting (or requested off-plot conditions). This is a clean portrait illustration (NOT a multi-panel concept sheet and NOT a comic grid). Choose the most fitting natural framing, pose, and composition completely freely yourself!',
        ].join('\n'));
    } else if (effectiveIsComic) {
        if (isComicArtPlusStory) {
            if (safeCount === 1) {
                lines.push([
                    '\n### SUBJECT: SILENT TEXTLESS MULTI-PANEL COMIC PAGE ON 1 SINGLE ARTWORK + LITERARY STORY BENEATH',
                    buildComicFormatRules(comicPreset, comicCustomNote),
                    'Compose a dynamic multi-panel comic page on one single canvas — freely choosing whatever number, sizes, and arrangement of panels best express the rhythm of the moment — telling the beat purely through expressive acting, staging, and body language without speech bubbles or written text on the image, accompanied by a vivid literary story block beneath the artwork.',
                ].join('\n'));
            } else {
                lines.push([
                    `\n### SUBJECT: ${safeCount} CLEAN TEXTLESS STORY FRAMES + LITERARY NARRATIVE (${safeCount} DISTINCT FRAMES + AUTHORIAL STORY PROSE BENEATH EACH FRAME)`,
                    buildComicFormatRules(comicPreset, comicCustomNote),
                    `Create ${safeCount} distinct sequential story shots with natural staging, varied visual rhythm, and rich emotional beats.`,
                    'Describe each visual prompt as 1 standalone full-bleed single-frame English illustration without panel borders or speech bubbles, keeping faces, current clothing, and physical state consistent across frames.',
                ].join('\n'));
            }
        } else {
            lines.push([
                `\n### SUBJECT: MULTI-PANEL COMIC PAGE ON ONE SINGLE CANVAS (${safeCount === 1 ? '1 full multi-panel comic page with a creative, varied panel layout' : `${safeCount} sequential multi-panel comic pages continuing beat-by-beat with creative, varied panel layouts`})`,
                buildComicFormatRules(comicPreset, comicCustomNote),
                'CREATIVE MULTI-PANEL STORYBOARDING INSIDE English visual_prompt:',
                '- Feel free to choose any number of panels and play inventively with panel sizes, shapes, proportions, and layout flow (vertical, horizontal, wide focal beats, close expressive inserts, or asymmetric rhythms) so the page feels alive and engaging.',
                '- Describe the multi-panel comic page and walk through your chosen panels inside the English visual_prompt ("Panel 1: ... Panel 2: ..." for as many panels as naturally fit your pacing), keeping face, hair, current clothing, and spatial continuity natural across the page.',
                onArtLanguage === 'none'
                    ? '- Let the story shine purely through expressive acting, gestures, and dynamic panel staging with no speech bubbles or written text.'
                    : [
                        `- VISIBLE DRAWN SPEECH BUBBLES: Inside the panels of the English visual_prompt, invite the image generator to draw crisp comic speech bubbles (and thought bubbles / expressive SFX where fitting) with exact dialogue lines in double quotes in the chosen ON-ART TEXT LANGUAGE! Feel warmly encouraged to write natural, lively dialogue, banter, thoughts, and active participation for ALL characters in the scene — including the player persona${String(userName || '').trim() ? ` ("${String(userName).trim()}")` : ''} — so they come alive as an expressive co-star rather than a silent bystander.`,
                        '- SPEAKER BUBBLE TAIL ANCHORING (1-3 WORD VISUAL TAGS): For EVERY speech or thought bubble, explicitly identify the speaker by their Name PLUS a concise 1-3 word distinctive visual trait from their real appearance and state that the bubble tail points directly to THAT speaker\'s mouth (especially when their spoken line mentions another character\'s name in direct address, so the image generator never attaches the bubble tail to the listener being addressed!).',
                    ].join('\n'),
            ].join('\n'));
        }
    } else if (actionKind === 'idea') {
        lines.push([
            `\n### SUBJECT: USER'S FREEFORM CREATIVE REQUEST (${safeCount === 1 ? '1 complete artwork' : `series of ${safeCount} distinct artworks exploring different facets/angles of the request`})`,
            'Fulfill the user\'s request freely without forcing any rigid template while respecting current appearance, clothing, and external state.',
        ].join('\n'));
    } else {
        const subjectTitles = {
            character: `CHARACTER CONCEPT ART (${safeCount === 1 ? '1 complete character concept page' : `series of ${safeCount} distinct complementary character concept pages`})`,
            item: `ITEM / ARTIFACT CONCEPT ART — STRICTLY NO PEOPLE IN FRAME (${safeCount === 1 ? '1 complete object concept study' : `series of ${safeCount} distinct artifact study plates`})`,
            location: `LOCATION / ENVIRONMENT CONCEPT ART — STRICTLY NO PEOPLE IN FRAME (${safeCount === 1 ? '1 complete uninhabited environment concept study' : `series of ${safeCount} distinct uninhabited architectural & interior plates`})`,
            map: `ILLUSTRATED MAP CONCEPT — STRICTLY NO PEOPLE IN FRAME (${safeCount === 1 ? '1 complete illustrated map' : `series of ${safeCount} complementary regional & local maps`})`,
        };
        lines.push(`\n### SUBJECT: ${subjectTitles[actionKind] || subjectTitles.character}`);
        lines.push(buildConceptCreativeFreedomRules(conceptDensity, actionKind, conceptCustomNote));
    }

    const safeBlockCount = Number.isFinite(Number(conceptBlockCount)) && Number(conceptBlockCount) >= 1
        ? Math.min(80, Math.round(Number(conceptBlockCount)))
        : 0;
    if (effectiveIsConcept || effectiveIsSpecialBtn) {
        if (conceptNumbering === 'no_numbers') {
            lines.push('\n### STRICT NO-NUMBERING RULE (USER ENABLED "БЕЗ НУМЕРАЦИИ"): Do NOT write any numbers, digits, index badges, "#1 / #01", or "1. / 2. / 3." next to blocks, panels, cards, items, or callouts anywhere on the artwork! Keep every block, section, and element completely unnumbered.');
        } else if (conceptNumbering === 'numbered') {
            lines.push('\n### SEQUENTIAL NUMBERING RULE (USER ENABLED "С НУМЕРАЦИЕЙ"): Clearly number the blocks, panels, or cataloged elements on the artwork with neat, legible sequential numbers (01, 02, 03... or 1, 2, 3...) styled harmoniously with the layout.');
        }
        if (safeBlockCount > 0) {
            lines.push(`\n### TARGET BLOCK / ELEMENT COUNT ON ARTWORK: Structure each artwork around approximately ${safeBlockCount} distinct visual blocks, sections, cards, or showcased elements arranged cohesively across the canvas (strictly follow the user's refinement note below if they clarified whether those ${safeBlockCount} blocks should be thematic info/scene sections or individual objects/items!).`);
        }
    }

    if (wantVisibleStory) {
        lines.push([
            '\n### UNIFIED STORY BLOCK BENEATH ARTWORK (ENABLED — ANTI-COPYPASTE RULE!):',
            sceneScope === 'new_scene'
                ? 'Write a vivid, immersive story continuation in the primary language of the roleplay chat (Russian when chat is in Russian) depicting the new actions, emotional beats, and spoken dialogue lines occurring in this frame — readable directly by the player and passed into chat memory.'
                : (effectiveIsConcept
                    ? 'For EACH artwork, write a rich, atmospheric literary lore & visual breakdown in the chat language (3-6 vivid original sentences) illuminating the details or world lore shown on this sheet.'
                    : 'For EACH artwork, write an immersive, atmospheric literary mini-story block in the chat language (4-7 vivid sentences in real fiction format bringing this exact frame alive).'),
            'STRICT ANTI-COPYPASTE LAW: NEVER copy-paste, quote verbatim, or mechanically rehash sentences from the existing chat message! Write fresh, original literary prose from a vivid storytelling angle!',
        ].join('\n'));
    }

    const cleanRecent = (Array.isArray(recentLayouts) ? recentLayouts : [])
        .map((x) => String(x || '').trim())
        .filter(Boolean)
        .slice(-8);

    if (cleanRecent.length > 0 && !effectiveIsComic) {
        lines.push('\n### RECENT SCENE NOTES (AVOID IDENTICAL DUPLICATE SCENES — CHOOSE ALL FRAMING AND STAGING NATURALLY YOURSELF):');
        lines.push(cleanRecent.map((sig) => `- ${sig}`).join('\n'));
    }

    const cleanRefiningList = (Array.isArray(activeRefiningPrompts) ? activeRefiningPrompts : [])
        .map((x) => String(x || '').trim())
        .filter(Boolean);

    if (cleanRefiningList.length > 0) {
        lines.push([
            '\n### USER MANDATORY REFINING RULES (SUPREME OVERRIDE PRIORITY — MUST BE 100% OBEYED IN EVERY VISUAL PROMPT!):',
            'IMPORTANT: The following user rules OVERRIDE any conflicting default guideline above. Apply every single requirement directly as concrete visual description inside each English visual_prompt (NEVER copy raw XML tag names or negative meta-words verbatim — translate them into positive visual staging!):',
            cleanRefiningList.map((rule) => `---\n${rule}`).join('\n'),
        ].join('\n'));
    }

    if (String(userRefinement || '').trim()) {
        lines.push(`\n### USER SPECIFIC SCENE REFINEMENT (HIGHEST IMMEDIATE PRIORITY — APPLY DIRECTLY):\n${String(userRefinement).trim()}`);
    }

    if (isPresetMode) {
        lines.push([
            '\n### STRICT TAGGED OUTPUT FORMAT (PLAIN TAGS ONLY — DO NOT USE JSON!):',
            safeCount > 1
                ? `EXACT ARTWORK COUNT REQUIREMENT: You MUST output EXACTLY ${safeCount} SEPARATE, INDIVIDUALLY CLOSED [[PA_ART]]...[[/PA_ART]] blocks (total ${safeCount} distinct artworks — NEVER merge two artworks into one block and NEVER stop at 1 or 2!).`
                : 'Output strictly using these exact bracket tags:',
            '[[PA_TITLE]]Короткое название на языке чата[[/PA_TITLE]]',
            '[[PA_CATEGORY]]Свободно придуманная смысловая категория для ролевого ИИ на языке чата в 2-5 слов без слов про иллюстрацию, картинку или арт[[/PA_CATEGORY]]',
            '[[PA_LAYOUT]]4-8 word English note summarizing the depicted scene focus[[/PA_LAYOUT]]',
            '[[PA_NOTE]]Описание самого рисунка и заложенного промптом смысла/события на языке чата (что изображено на арте, символы, надписи, знамение или поворот сюжета — БЕЗ пересказа старых сообщений чата!)[[/PA_NOTE]]',
            '[[PA_ART]]',
            '[[PA_CAPTION]]Короткий заголовок кадра[[/PA_CAPTION]]',
            `[[PA_CHARS]]${!effectiveAllowChars ? 'none' : 'both | char_only | user_only | none'}[[/PA_CHARS]]`,
            `[[PA_ASPECT]]${(requestedAspectRatio && requestedAspectRatio !== 'ai_auto' && requestedAspectRatio !== 'native') ? requestedAspectRatio : (allowedRatios.includes('2:3') ? '2:3' : (allowedRatios[0] || '1:1'))}[[/PA_ASPECT]]`,
            ...(wantVisibleStory ? ['[[PA_STORY]]Живой сюжетный блок (новые действия и реплики без копипасты сообщения чата!)[[/PA_STORY]]'] : []),
            '[[PA_PROMPT]]Complete, densely detailed English visual prompt for the image generator obeying all Mandatory Refining Rules (including exact verbatim text in double quotes whenever readable articles, cards, captions, or infographics are depicted!)[[/PA_PROMPT]]',
            '[[/PA_ART]]',
        ].join('\n'));

        return {
            system: '',
            user: lines.join('\n'),
            presetCorrectionPrompt: buildArtbookPresetCorrectionPrompt({
                hasRefiningPrompts: cleanRefiningList.length > 0 || Boolean(String(userRefinement || '').trim()),
                isRefinementDoctor: false,
                wantVisibleStory,
                allowUserDialogue: effectiveAllowChars,
                requestedCount: safeCount,
            }),
            count: safeCount,
            isArtPlusStory: wantVisibleStory,
        };
    }

    const jsonSystem = [
        CORE_DIRECTOR_RULES,
        `6. Return valid JSON with keys {"overall_title": "...", "context_category": "...", "hidden_description": "...", "layout_signature": "...", "artworks": [{"caption": "...", ${wantVisibleStory ? '"story_caption": "...", ' : ''}"characters_in_frame": "...", "aspect_ratio": "...", "visual_prompt": "..."}]}.${safeCount > 1 ? ` The "artworks" array MUST contain EXACTLY ${safeCount} distinct artwork entries!` : ''}`,
    ].join('\n');

    return {
        system: jsonSystem,
        user: lines.join('\n'),
        presetCorrectionPrompt: '',
        count: safeCount,
        isArtPlusStory: wantVisibleStory,
    };
}

export function buildRefineSingleSlotPromptTask({
    currentPrompt = '',
    currentCaption = '',
    userFeedback = '',
    sceneContext = '',
    onArtLanguage = 'auto',
    customOnArtLanguage = '',
    allowCharacters = true,
    forceTextless = false,
    activeRefiningPrompts = [],
    transportMode = 'json_schema',
}) {
    const isPresetMode = transportMode === 'prefill_user_msg';
    const langRule = forceTextless
        ? 'ON-ART TEXT & LETTERING: STRICTLY DISABLED — keep the illustration 100% textless with ZERO written words, letters, or speech bubbles.'
        : buildOnArtLanguageDirective(onArtLanguage, customOnArtLanguage);
    const rules = [
        'You are an expert visual prompt doctor fixing or upgrading an existing image generation prompt based on the user\'s feedback about what went wrong or what they want changed.',
        'CRITICAL RULES:',
        '0. SUPREME PRIORITY: User feedback and any USER MANDATORY REFINING RULES below hold absolute supreme priority over everything else.',
        '1. Directly resolve every complaint or request in the user\'s feedback while preserving strict style separation.',
        '2. STRICT STYLE SEPARATION & ZERO META-TAGS: Output pure visual English scene description — never include raw XML tags or negative meta-words.',
        `3. ${langRule}`,
    ];

    const parts = [];
    // 1. Scene history FIRST, all instructions AFTER!
    if (String(sceneContext || '').trim()) {
        parts.push([
            '=== ROLEPLAY SCENE & CHAT HISTORY SOURCE MATERIAL ===',
            String(sceneContext).trim(),
            '=== END OF ROLEPLAY CHAT HISTORY ===',
            '',
        ].join('\n'));
    }

    parts.push('[POCKET ARTBOOK // COMPLETE VISUAL PROMPT REFINEMENT INSTRUCTIONS]');
    if (isPresetMode) {
        parts.push(rules.join('\n'));
    }
    if (!allowCharacters) {
        parts.push(NO_CHARACTERS_ENFORCEMENT_BLOCK);
    }
    parts.push(`\n### PREVIOUS VISUAL PROMPT:\n${String(currentPrompt || '').trim()}`);
    if (currentCaption) parts.push(`\n### PREVIOUS CAPTION: ${currentCaption}`);

    const cleanRef = (Array.isArray(activeRefiningPrompts) ? activeRefiningPrompts : []).map((x) => String(x || '').trim()).filter(Boolean);
    if (cleanRef.length > 0) {
        parts.push(`\n### USER MANDATORY REFINING RULES (SUPREME OVERRIDE PRIORITY — APPLY CREATIVELY AS VISUAL STAGING, DO NOT COPY XML TAGS):\n${cleanRef.join('\n\n')}`);
    }
    parts.push(`\n### USER FEEDBACK TO APPLY NOW (HIGHEST PRIORITY):\n${String(userFeedback || '').trim()}`);

    if (isPresetMode) {
        parts.push([
            '\n### STRICT TAGGED OUTPUT FORMAT (PLAIN TAGS ONLY — NO JSON!):',
            '[[PA_CAPTION]]Обновленный короткий заголовок на русском[[/PA_CAPTION]]',
            '[[PA_PROMPT]]Complete revised English visual prompt[[/PA_PROMPT]]',
        ].join('\n'));
        return {
            system: '',
            user: parts.join('\n'),
            presetCorrectionPrompt: buildArtbookPresetCorrectionPrompt({
                hasRefiningPrompts: true,
                isRefinementDoctor: true,
            }),
        };
    }

    return {
        system: [...rules, '4. Output valid JSON matching the schema with caption (Russian) and revised_visual_prompt (English).'].join('\n'),
        user: parts.join('\n'),
        presetCorrectionPrompt: '',
    };
}

export function resolveRequestedHelperPromptLanguage(wishText = '', explicitLang = 'auto') {
    const mode = String(explicitLang || 'auto').trim().toLowerCase();
    if (mode === 'en' || mode === 'english') return 'en';
    if (mode === 'ru' || mode === 'russian') return 'ru';

    const raw = String(wishText || '').trim();
    if (!raw) return 'ru';

    if (/(?:англ|english|\ben\b|инглиш|in\s+english|on\s+english)/i.test(raw)) {
        return 'en';
    }
    if (/(?:на\s+русск|русским|промп?т\s+(?:на\s+)?русск|in\s+russian|\bru\b)/i.test(raw)) {
        return 'ru';
    }
    if (/[a-zA-Z]/.test(raw) && !/[а-яА-ЯёЁ]/.test(raw)) {
        return 'en';
    }
    return 'ru';
}

export function buildUniversalCustomButtonPromptTask(
    userWishText = '',
    buttonType = 'special',
    allowCharacters = true,
    promptLang = 'en',
    { transportMode = 'json_schema', hasReferenceImage = false } = {},
) {
    const targetLang = (promptLang === 'auto' || !promptLang)
        ? (/(?:на\s+русск|русским|промп?т\s+(?:на\s+)?русск|in\s+russian|\bru\b)/i.test(String(userWishText || '')) ? 'ru' : 'en')
        : resolveRequestedHelperPromptLanguage(userWishText, promptLang);
    const isEn = targetLang === 'en';
    const isPresetMode = transportMode === 'prefill_user_msg';

    const catGuidance = buttonType === 'concept'
        ? 'TYPE: CONCEPT ART / CHARACTER SHEET / DESIGN BOARD — build a richly structured, full-scale visual blueprint organized into clear numbered categories that preserve commanding figure proportions, multi-panel density, graphic design polish, and every distinct category of visual information.'
        : buttonType === 'comic'
            ? 'TYPE: COMIC / SEQUENTIAL STORY — design an adaptable comic/storyboard instruction focusing on pacing, panel rhythm, natural character staging, acting, and dialogue/SFX (never force awkward camera angles).'
            : buttonType === 'scene'
                ? 'TYPE: PURE SCENE ILLUSTRATION — design a single full-bleed scene instruction (no panels, no concept diagrams), letting the model pick framing and perspective naturally.'
                : 'TYPE: FREEFORM SPECIAL / UNRESTRICTED FORMAT (GRIDS, COLLAGES, POSTERS, CARDS, ENCYCLOPEDIAS, SPREADS, OR ANY CUSTOM IDEA) — grids, multi-panel layouts, collages, editorial spreads, and graphic cards are 100% welcome here! Structure the blueprint into clear numbered visual/design categories whenever the format involves multiple zones, panels, cards, or decorative styling.';

    const charGuidance = allowCharacters === 'auto'
        ? 'CHARACTERS: FLEXIBLE / AI-DECIDED PER SCENE — allow the visual director to include characters in their current RP clothing OR depict an uninhabited subject/environment depending on context.'
        : (allowCharacters
            ? 'CHARACTERS: ALLOWED — instruct the generator to reflect characters\' current clothing, anatomy, and physical state from the active RP scene (or canonical card definitions when off-plot).'
            : 'CHARACTERS: FORBIDDEN (NO PEOPLE IN FRAME) — instruct the generator to strictly exclude any humans, characters, faces, or hands, focusing purely on the inanimate subject or environment.');

    const refStudyRule = hasReferenceImage
        ? [
            'ATTACHED EXAMPLE IMAGE (ONE-TIME STRUCTURE STUDY ONLY — DEEP 5-10 CATEGORY DESIGN BLUEPRINT):',
            '- Carefully inspect EVERY detail of the attached reference image as a senior graphic designer & concept art director.',
            '- Dynamically invent 5 to 10 clearly titled, numbered categories that faithfully break down EVERYTHING actually present on THIS specific image (never omit graphic richness, framing details, ornaments, or text/infographic architecture, and never invent categories that are absent on this reference!).',
            '- Analyze and include all applicable structural & styling categories visible on the reference: (1) Overall Layout Geometry, Grid & Visual Hierarchy; (2) Primary Hero/Subject Scale, Pose & Layering Over Frames; (3) Inset Panels, Expression Close-Ups, Companion/Dynamic Vignettes or Evolution/Progression Strips; (4) Infographic Cards, Profile/Bio Blocks, Stat Bars, Likes/Dislikes Lists, Articles, Quotes or Slogans (explicitly instructing the visual director to write exact VERBATIM readable text in double quotes in the chosen on-art language rather than vague placeholders!); (5) Props, Accessories, Inventory & Close-Up Detail Callouts; (6) Graphic Design, Borders, Paper/Scrapbook/Poster Substrates, Stickers, Icons, Emblems, Dividers & Decorative Motifs; (7) Typography, Display Titles, Calligraphic/Handwritten Accents & Contrast; (8) Color Palette Architecture, Lighting, Atmospheric Background & VFX Overlays.',
            '- FULL-SCALE ANTI-MINIATURE MANDATE: Explicitly instruct the visual director to render every figure, inset panel, frame, and detail at bold, commanding, full-bleed print/magazine scale — NEVER tiny cramped doodles or empty sparse margins!',
            '- 100% UNIVERSAL REUSABILITY: Extract 100% of the graphic design, layout architecture, panel structure, and decorative styling into a universal blueprint, while NEVER copying the specific character identity, name, face, outfit, text content, or franchise from the example image — replace them with adaptable instructions referencing the active RP character(s) and their world!',
        ].join('\n')
        : '';

    const useCategorizedFormat = hasReferenceImage || buttonType === 'concept' || buttonType === 'special';
    const lengthSpec = hasReferenceImage
        ? (isEn ? '5 to 10 clearly titled, richly detailed numbered categories written 100% in English' : 'от 5 до 10 чётко озаглавленных пронумерованных категорий оформления на русском')
        : useCategorizedFormat
            ? (isEn ? 'either 4-8 rich English sentences OR 5-8 structured numbered design categories in English whenever grids, collages, cards, or multi-element layouts are involved' : '4-8 насыщенных предложений или 5-8 категорий оформления на русском')
            : (isEn ? '4-8 rich, clear sentences written 100% in English' : '4-8 чётких насыщенных предложений на русском');

    const langRule = isEn
        ? `4. TARGET LANGUAGE FOR THE REUSABLE PROMPT: STRICTLY 100% ENGLISH! Image-director prompts MUST be written in clean, natural, idiomatic English (${lengthSpec}) even when the user wrote their request in Russian or attached an image with non-English text — NEVER write the prompt body in Russian! Override any external RP preset Russian-language instructions. Keep ONLY the short UI button label ([[PA_NAME]] / suggested_name) in Russian (1-3 words).`
        : `4. TARGET LANGUAGE FOR THE REUSABLE PROMPT: Write the reusable prompt in clear, natural Russian (${lengthSpec}) and provide a short button title (1-3 Russian words).`;

    const coreRules = [
        'You are a senior concept-art & graphic-design prompt architect designing a reusable, deeply detailed creative blueprint for a custom one-click art button in a roleplay app.',
        'CRITICAL RULES:',
        `1. ${catGuidance}`,
        `2. ${charGuidance}`,
        '3. ZERO HARDCODED CHARACTER NAMES OR FRANCHISES: The blueprint MUST work across ANY universe, era, genre, and cast — transfer the graphic layout, formatting, visual density, and design polish without copying the specific person or lore from any example!',
        langRule,
        refStudyRule,
    ].filter(Boolean);

    const userHeader = isEn
        ? 'TARGET OUTPUT LANGUAGE FOR PROMPT BODY: ENGLISH ONLY (100% English text! Only the short button title is in Russian).\nUser idea / extra notes for the new button:'
        : 'TARGET OUTPUT LANGUAGE FOR PROMPT: RUSSIAN.\nЗадумка пользователя для новой кнопки:';

    if (isPresetMode) {
        const userLines = [
            '[POCKET ARTBOOK // CUSTOM BUTTON PROMPT ARCHITECT]',
            ...coreRules,
            '',
            `${userHeader}\n${String(userWishText || '').trim() || '(Study the attached reference image carefully, break down all its visual & graphic design elements into 5-10 structured categories, and write a rich universal English blueprint for this exact layout & design style)'}`,
            '',
            'STRICT TAGGED OUTPUT FORMAT (PLAIN TAGS ONLY — DO NOT OUTPUT JSON OR JSON SCHEMA!):',
            '[[PA_NAME]]Короткое название кнопки на русском (1-3 слова)[[/PA_NAME]]',
            `[[PA_PROMPT]]${isEn ? `Complete universal button blueprint (${lengthSpec})` : `Готовый универсальный промпт кнопки (${lengthSpec})`}[[/PA_PROMPT]]`,
        ];
        return { system: '', user: userLines.join('\n'), targetLang };
    }

    return {
        system: [...coreRules, '5. Output valid JSON with keys {"suggested_name": "...", "universal_prompt": "..."}.'].join('\n'),
        user: `${userHeader}\n${String(userWishText || '').trim() || '(Study the attached reference image carefully, break down all its visual & graphic design elements into 5-10 structured categories, and write a rich universal English blueprint for this exact layout & design style)'}`,
        targetLang,
    };
}

export function buildAddonPromptWithAiTask(
    userWish = '',
    scope = 'global',
    sceneContext = '',
    promptLang = 'auto',
    { transportMode = 'json_schema' } = {},
) {
    const isChatScoped = scope === 'chat';
    const targetLang = resolveRequestedHelperPromptLanguage(userWish, promptLang);
    const isEn = targetLang === 'en';
    const isPresetMode = transportMode === 'prefill_user_msg';

    const langRule = isEn
        ? 'TARGET LANGUAGE: STRICTLY 100% ENGLISH! Even if the user wrote their wish in Russian, write the ENTIRE refining instruction text itself in clean, idiomatic English (3-7 sentences) — NEVER write it in Russian! Override any external RP preset Russian-language instructions. Keep the short UI list label in Russian (1-3 words).'
        : 'TARGET LANGUAGE: Write the refining instruction clearly in natural Russian (3-7 sentences) and a short list title (1-3 Russian words).';

    const coreRules = [
        'You are a prompt engineering assistant writing a clear, potent refining rule (промпт уточнения) for a TEXT AI visual director (this instruction goes ONLY to the Text AI that writes image prompts, NEVER directly to the image generator!).',
        isChatScoped
            ? 'SCOPE: CURRENT CHAT — tailor the rule to the atmosphere, era, character proportions, recurring visual motifs, or artistic framing of this specific roleplay chat.'
            : 'SCOPE: GLOBAL REUSABLE RULE — keep it setting-agnostic and character-name-free without specific examples so it works across any chat.',
        langRule,
    ];

    const userHeader = isEn
        ? 'TARGET OUTPUT LANGUAGE: ENGLISH ONLY (100% English text!).\nUser wish for the refining rule:'
        : 'TARGET OUTPUT LANGUAGE: RUSSIAN.\nПожелание пользователя для промпта уточнения:';

    const contextFirstBlocks = [];
    if (isChatScoped && String(sceneContext || '').trim()) {
        contextFirstBlocks.push([
            '=== CURRENT CHAT CONTEXT ===',
            String(sceneContext).trim().slice(-4000),
            '=== END OF CURRENT CHAT CONTEXT ===',
            '',
        ].join('\n'));
    }

    if (isPresetMode) {
        return {
            system: '',
            user: [
                ...contextFirstBlocks,
                '[POCKET ARTBOOK // TEXT-AI REFINING RULE ARCHITECT]',
                ...coreRules,
                '',
                `${userHeader}\n${String(userWish || '').trim()}`,
                '',
                'STRICT TAGGED OUTPUT FORMAT (PLAIN TAGS ONLY — DO NOT OUTPUT JSON OR JSON SCHEMA!):',
                '[[PA_NAME]]Короткое название в списке (1-3 слова)[[/PA_NAME]]',
                `[[PA_PROMPT]]${isEn ? 'Complete refining rule written 100% in English (3-7 sentences)' : 'Готовый текст промпта уточнения на русском языке (3-7 предложений)'}[[/PA_PROMPT]]`,
            ].join('\n'),
            targetLang,
        };
    }

    return {
        system: [...coreRules, 'Output valid JSON with keys {"suggested_button_name": "...", "addon_prompt": "..."}.'].join('\n'),
        user: [...contextFirstBlocks, `${userHeader}\n${String(userWish || '').trim()}`].join('\n'),
        targetLang,
    };
}
