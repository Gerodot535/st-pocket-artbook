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
                description: 'Brief 4-8 word English summary of the chosen spatial composition / camera angle for anti-repeat memory.',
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
    if (mode === 'ru') {
        return 'ON-ART TEXT LANGUAGE: STRICTLY 100% RUSSIAN (РУССКИЙ ЯЗЫК) — write any on-canvas text exclusively in clean, natural Russian Cyrillic inside double quotes without mixing in other languages.';
    }
    if (mode === 'en') {
        return 'ON-ART TEXT LANGUAGE: STRICTLY 100% ENGLISH — write any on-canvas text exclusively in clean, idiomatic English inside double quotes without mixing in other languages.';
    }
    if (mode === 'custom' && String(customLang || '').trim()) {
        const cl = String(customLang).trim();
        return `ON-ART TEXT LANGUAGE: STRICTLY 100% ${cl} — write any on-canvas text exclusively in ${cl} inside double quotes without mixing in other languages.`;
    }
    return 'ON-ART TEXT LANGUAGE: AUTO (SINGLE CONSISTENT LANGUAGE) — match the primary language of the roleplay chat messages for any on-canvas text inside double quotes, keeping all lettering consistent in one language without mixing two languages together.';
}

export function buildComicFormatRules(comicPreset = 'auto', comicCustomNote = '') {
    const presetMap = {
        auto: 'SELECTED COMIC FORMAT: SEQUENTIAL COMIC — freely adapt the comic format, panel pacing, and visual storytelling to fit the exact mood and context of the roleplay.',
        manhwa: 'SELECTED COMIC FORMAT: KOREAN MANHWA / WEBTOON — you MUST write the image prompt explicitly as a Korean manhwa / webtoon comic, freely adapting its framing, pacing, and presentation to the current roleplay context.',
        bara: 'SELECTED COMIC FORMAT: BARA MANGA / BARA COMIC — you MUST write the image prompt explicitly as a Bara manga / Bara comic (emphasizing masculine bara physique, presence, and framing as fitting the characters and scene), freely adapting to the roleplay context.',
        manga: 'SELECTED COMIC FORMAT: JAPANESE MANGA — you MUST write the image prompt explicitly as a Japanese manga comic page, freely adapting its panel flow and expression to the current roleplay context.',
        western: 'SELECTED COMIC FORMAT: WESTERN COMIC / GRAPHIC NOVEL — you MUST write the image prompt explicitly as a Western comic / graphic novel page, freely adapting its staging to the current roleplay context.',
        yonkoma: 'SELECTED COMIC FORMAT: 4-KOMA COMIC STRIP — you MUST write the image prompt explicitly as a 4-koma four-panel comic strip, freely adapting the 4 beats to the current roleplay context.',
    };
    const base = presetMap[comicPreset] || presetMap.auto;
    const custom = String(comicCustomNote || '').trim()
        ? `\nUSER GLOBAL COMIC PREFERENCE: ${String(comicCustomNote).trim()}`
        : '';
    const promptMandate = '\nMANDATORY VISUAL PROMPT INTEGRATION: The image generator only sees the image prompt field you write — you MUST explicitly state and weave the selected comic format directly into the English image prompt yourself with full creative freedom matching the roleplay context!';
    return base + custom + promptMandate;
}

function buildConceptCreativeFreedomRules(density = 'max_almanac', kind = 'character', conceptCustomNote = '') {
    const extra = String(conceptCustomNote || '').trim()
        ? `\nUSER GLOBAL CONCEPT PREFERENCE: ${String(conceptCustomNote).trim()}`
        : '';

    const densityScale = density === 'auto'
        ? ''
        : density === 'focused'
            ? 'CONCEPT COMPOSITION SCALE: FOCUSED STUDY — compose a clean, spacious layout centered on a dominant primary view with a small number of large, expressive complementary panels.'
            : density === 'balanced'
                ? 'CONCEPT COMPOSITION SCALE: BALANCED SPREAD — compose a harmonious multi-panel concept page with a clear focal hierarchy and varied complementary sub-views.'
                : 'CONCEPT COMPOSITION SCALE: RICH MULTI-PANEL ARTBOOK SPREAD — compose a full, richly detailed multi-panel visual study with varied panel proportions and zero empty wasted void.';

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
    '2. CAMERA, CROP & ANTI-TEMPLATE VARIETY: Invent a genuinely fresh spatial composition, camera angle, viewing height, and exact frame crop tailored to this exact moment and distinct from recently used layouts — describe ONLY anatomy, garments, and details that physically fall inside your chosen frame crop.',
    '3. MULTI-ART SERIES (WHEN COUNT > 1): Every requested artwork MUST show a genuinely different angle, card, page, sub-focus, or sequential beat — NEVER produce duplicate or near-identical prompts!',
    '4. FORMAT RESPECT & META-TAG HYGIENE: For pure standalone scene illustrations without a specific comic/concept format, keep medium/brushwork unforced so the user\'s external style preset works cleanly; whenever a specific Comic format (Manhwa, Bara, Manga, Western comic, 4-koma), Concept Art, or Custom Button format IS selected below, you MUST explicitly write that chosen format and its presentation directly into the image prompt with full creative freedom adapted to the roleplay context! When user refining prompts contain meta-rules or XML tags, obey their intent completely and NEVER copy raw XML tag names or negative meta-words verbatim into the image prompt.',
    '5. ARTWORK & PROMPT-INTENT DESCRIPTION (ZERO OLD CHAT RETELLING!): Write [[PA_NOTE]] / hidden_description STRICTLY in the primary language of the roleplay chat (Russian when chat is in Russian; 4-8 sentences) describing what is actually drawn ON THE GENERATED ARTWORK ITSELF AND fulfilling any symbolic meaning, prophecy, news/clue content, or plot progression requested by the selected button, Story Development mode, or user refinement. NEVER waste words retelling old chat chronology, past timestamps, or events that already happened in earlier chat messages!',
].join('\n');

export function resolveBuiltinAllowCharacters(actionKind) {
    if (actionKind === 'item' || actionKind === 'map' || actionKind === 'location') return false;
    return true;
}

export function buildArtbookPresetCorrectionPrompt({
    hasRefiningPrompts = false,
    isRefinementDoctor = false,
    wantVisibleStory = false,
} = {}) {
    const lines = [
        '[POCKET ARTBOOK // FINAL EXECUTION OVERRIDE]',
        '- Do NOT write a roleplay story post, character turn, status tracker, goal list, or interactive choices from the RP preset.',
    ];
    if (hasRefiningPrompts) {
        lines.push('- MANDATORY FINAL CHECK: Before writing [[PA_PROMPT]], verify that EVERY SINGLE instruction from "USER MANDATORY REFINING RULES (SUPREME OVERRIDE PRIORITY)" above is 100% obeyed and visibly materialized inside every English visual prompt (with zero raw XML tag names copied).');
    }
    if (isRefinementDoctor) {
        lines.push('- Output ONLY [[PA_CAPTION]]...[[/PA_CAPTION]] and [[PA_PROMPT]]...[[/PA_PROMPT]] (100% English visual prompt inside [[PA_PROMPT]], zero JSON!).');
    } else {
        lines.push(`- Output ONLY the exact tags [[PA_TITLE]], [[PA_CATEGORY]], [[PA_LAYOUT]], [[PA_NOTE]] (describing ONLY the artwork itself in chat language, ZERO chat history retelling!), and [[PA_ART]] (containing [[PA_CAPTION]], [[PA_CHARS]], [[PA_ASPECT]], ${wantVisibleStory ? '[[PA_STORY]], ' : ''}and 100% English [[PA_PROMPT]]) — zero JSON and zero text outside tags!`);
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
    conceptTextMode = 'none', // 'none' (textless concept art) | 'with_text' (uses onArtLanguage freely)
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

    const isComicArtPlusStory = effectiveIsComic && comicDelivery === 'art_plus_story';
    const wantVisibleStory = Boolean(sceneScope === 'new_scene' || isComicArtPlusStory || withStoryCaption);
    const isPresetMode = transportMode === 'prefill_user_msg';

    const safeCount = Math.max(1, Math.min(4, Number(artCount) || 1));

    const forceConceptTextless = effectiveIsConcept && (conceptTextMode === 'none' || onArtLanguage === 'none');
    const langRule = (isComicArtPlusStory || effectiveIsPureScene || forceConceptTextless)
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
        lines.push('### CHARACTER PRESENCE IN FRAME CROP: Declare inside [[PA_CHARS]]char_only | user_only | both | other | none[[/PA_CHARS]] who physically falls inside each artwork\'s camera crop.');
    }

    if (effectiveAllowChars && (String(charName || '').trim() || String(userName || '').trim())) {
        const namedCast = [
            String(charName || '').trim() ? `story character "${String(charName).trim()}"` : '',
            String(userName || '').trim() ? `user persona "${String(userName).trim()}"` : '',
        ].filter(Boolean).join(' and ');
        lines.push(`### SIGNED HERO PHOTO BINDING: Whenever ${namedCast} appears inside a frame, refer to them explicitly by that exact name in the English visual_prompt so the image generator binds their attached reference photo accurately.`);
    }

    const allowedRatios = Array.isArray(supportedAspectRatios) && supportedAspectRatios.length > 0
        ? supportedAspectRatios
        : ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
    if (!requestedAspectRatio || requestedAspectRatio === 'ai_auto') {
        const comicPageHint = (effectiveIsComic && !isComicArtPlusStory)
            ? ((comicPreset === 'manhwa' || comicPreset === 'yonkoma')
                ? ' Because this is a vertical multi-panel strip/webtoon page, strongly prefer a vertical portrait ratio from the allowed list (never pick horizontal widescreen if a portrait ratio is available).'
                : ' Because this is a multi-panel comic book page, prefer a vertical page ratio (or balanced page ratio) from the allowed list so 3-6 panels and speech bubbles fit legibly.')
            : '';
        lines.push(`### FRAME ASPECT RATIO (AI AUTO-CHOICE): Select the single best-fitting aspect ratio for each artwork strictly from [${allowedRatios.join(', ')}] matching your camera angle and composition, and output it inside [[PA_ASPECT]]...[[/PA_ASPECT]].${comicPageHint}`);
    } else if (requestedAspectRatio !== 'native') {
        lines.push(`### FRAME ASPECT RATIO: Compose every artwork for ${requestedAspectRatio} and output [[PA_ASPECT]]${requestedAspectRatio}[[/PA_ASPECT]].`);
    }

    if (sceneScope === 'new_scene') {
        lines.push([
            '### TEMPORAL & NARRATIVE MODE: STORY DEVELOPMENT / NEW SCENE (РАЗВИТИЕ СЮЖЕТА)',
            'Do NOT merely repeat what already happened in the last message! Advance the plot forward into a vivid new beat, event, reaction, or dialogue exchange (guided by user refinement if provided).',
            'MANDATORY DIALOGUES & EVENTS IN UNIFIED STORY BLOCK: Write ONE unified, immersive story block beneath the artwork STRICTLY in the primary language of the roleplay chat (Russian when chat is in Russian; 5-9 vivid sentences) containing the exact new events, actions, state changes, AND all spoken character dialogue lines / exchanges so both the player reading it and the RP narrator in chat memory receive 100% of the plot progression!',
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
                    : 'STANDALONE SPECIAL / UNCONVENTIONAL BUTTON (DO NOT FORCE CONCEPT-SHEET OR COMIC-GRID TEMPLATES)';
        lines.push(`\n### ${typeHeader} ("${customButton?.name || 'Custom'}"):\n${cbPrompt}`);
        if (safeCount > 1) {
            lines.push(`Since count is ${safeCount}, make each of the ${safeCount} artworks a distinct card, spread, angle, or thematic facet of "${customButton?.name || 'Custom'}" — never repeat the same image!`);
        }
        if (effectiveIsConcept) {
            const btnConceptMode = customButton?.conceptMode || 'auto';
            const resolvedBtnDensity = btnConceptMode === 'inherit' ? conceptDensity : btnConceptMode;
            lines.push(buildConceptCreativeFreedomRules(resolvedBtnDensity, effectiveAllowChars ? 'character' : 'item', conceptCustomNote));
        } else if (effectiveIsComic) {
            const resolvedBtnComic = customButton?.comicMode ? customButton.comicMode : comicPreset;
            lines.push(buildComicFormatRules(resolvedBtnComic, comicCustomNote));
            if (!isComicArtPlusStory) {
                lines.push('COMIC PANEL & BUBBLE STRUCTURE INSIDE English visual_prompt: Explicitly structure the English visual_prompt as a multi-panel comic page divided into distinct bordered panels with gutters ("Panel 1: ...; Panel 2: ...; Panel 3: ...")' + (onArtLanguage === 'none' ? ' with zero speech bubbles.' : ' and explicitly describe visible drawn comic speech bubbles / thought bubbles inside the panels containing exact spoken lines in double quotes!'));
            }
        }
    } else if (effectiveIsPureScene) {
        lines.push([
            `\n### SUBJECT: PURE CINEMATIC SCENE ILLUSTRATION / CG (${safeCount === 1 ? '1 full-bleed immersive scene illustration' : `series of ${safeCount} distinct cinematic camera angles and beats of the scene`})`,
            'IMPORTANT: This is a pure standalone scene artwork — NOT a comic page and NOT a concept reference sheet! Draw NO panel dividers and NO speech bubbles. Focus 100% on rich cinematic composition, lighting, environment depth, atmosphere, and exact character acting/clothing in the moment.',
        ].join('\n'));
    } else if (effectiveIsComic) {
        if (isComicArtPlusStory) {
            if (safeCount === 1) {
                lines.push([
                    '\n### SUBJECT: SILENT TEXTLESS MULTI-PANEL COMIC PAGE ON 1 SINGLE ARTWORK + LITERARY STORY BENEATH',
                    buildComicFormatRules(comicPreset, comicCustomNote),
                    'Compose 1 dynamic multi-panel comic page (3-5 varied panels on one single canvas) telling the beat purely through expressive acting, framing, and body language with STRICTLY ZERO speech bubbles, ZERO letters, and ZERO written text anywhere on the image, accompanied by a vivid literary story block beneath the artwork.',
                ].join('\n'));
            } else {
                lines.push([
                    `\n### SUBJECT: ${safeCount} CLEAN TEXTLESS STORY FRAMES + LITERARY NARRATIVE (${safeCount} DISTINCT FRAMES + AUTHORIAL STORY PROSE BENEATH EACH FRAME)`,
                    buildComicFormatRules(comicPreset, comicCustomNote),
                    `Produce EXACTLY ${safeCount} distinct sequential cinematic shots with varied camera angles and emotional beats.`,
                    'Each visual prompt MUST describe 1 standalone full-bleed single-frame English illustration with ZERO comic panel borders and ZERO speech bubbles, keeping faces, current clothing, and physical state 100% consistent across frames.',
                ].join('\n'));
            }
        } else {
            lines.push([
                `\n### SUBJECT: MULTI-PANEL COMIC PAGE ON ONE SINGLE CANVAS (${safeCount === 1 ? '1 full multi-panel comic page with 3-6 varied dynamic panels' : `${safeCount} sequential multi-panel comic pages continuing beat-by-beat, each page having 3-5 varied panels on one canvas`})`,
                buildComicFormatRules(comicPreset, comicCustomNote),
                'MANDATORY MULTI-PANEL PAGE BLUEPRINT INSIDE English visual_prompt (NEVER WRITE A SINGLE UNDIVIDED SCENE!):',
                '- Open the English visual_prompt by explicitly stating that the image is a multi-panel comic page divided into distinct sequential panels separated by visible panel borders and gutters.',
                '- Explicitly break down every panel inside the English visual_prompt ("Panel 1: [camera angle, action, expression]... Panel 2: ... Panel 3: ... Panel 4: ..."), keeping exact face, hair, current clothing, and physical state consistent across all panels.',
                onArtLanguage === 'none'
                    ? '- Tell the story purely through expressive acting, gestures, and dynamic panel framing with STRICTLY ZERO speech bubbles or written text.'
                    : '- VISIBLE DRAWN SPEECH BUBBLES ARE MANDATORY: Inside the panels of the English visual_prompt, explicitly instruct the image generator to draw crisp comic speech bubbles (and thought bubbles / SFX where fitting) pointing to the speaking character with the exact dialogue text written inside double quotes in the requested ON-ART TEXT LANGUAGE!',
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

    if (cleanRecent.length > 0) {
        lines.push('\n### RECENTLY USED LAYOUTS (DO NOT REPEAT THESE COMPOSITIONS — INVENT A FRESH SPATIAL ARRANGEMENT):');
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
            'Output strictly using these exact bracket tags (repeat [[PA_ART]]...[[/PA_ART]] for each requested artwork):',
            '[[PA_TITLE]]Короткое название на языке чата[[/PA_TITLE]]',
            '[[PA_CATEGORY]]Свободно придуманная смысловая категория для ролевого ИИ на языке чата в 2-5 слов без слов про иллюстрацию, картинку или арт[[/PA_CATEGORY]]',
            '[[PA_LAYOUT]]4-8 word English summary of spatial layout / camera angle[[/PA_LAYOUT]]',
            '[[PA_NOTE]]Описание самого рисунка и заложенного промптом смысла/события на языке чата (что изображено на арте, символы, надписи, знамение или поворот сюжета — БЕЗ пересказа старых сообщений чата!)[[/PA_NOTE]]',
            '[[PA_ART]]',
            '[[PA_CAPTION]]Короткий заголовок кадра[[/PA_CAPTION]]',
            `[[PA_CHARS]]${!effectiveAllowChars ? 'none' : 'both | char_only | user_only | none'}[[/PA_CHARS]]`,
            `[[PA_ASPECT]]${(requestedAspectRatio && requestedAspectRatio !== 'ai_auto' && requestedAspectRatio !== 'native') ? requestedAspectRatio : (allowedRatios.includes('2:3') ? '2:3' : (allowedRatios[0] || '1:1'))}[[/PA_ASPECT]]`,
            ...(wantVisibleStory ? ['[[PA_STORY]]Живой сюжетный блок (новые действия и реплики без копипасты сообщения чата!)[[/PA_STORY]]'] : []),
            '[[PA_PROMPT]]Complete, densely detailed English visual prompt for the image generator obeying all Mandatory Refining Rules[[/PA_PROMPT]]',
            '[[/PA_ART]]',
        ].join('\n'));

        return {
            system: '',
            user: lines.join('\n'),
            presetCorrectionPrompt: buildArtbookPresetCorrectionPrompt({
                hasRefiningPrompts: cleanRefiningList.length > 0 || Boolean(String(userRefinement || '').trim()),
                isRefinementDoctor: false,
                wantVisibleStory,
            }),
            count: safeCount,
            isArtPlusStory: wantVisibleStory,
        };
    }

    const jsonSystem = [
        CORE_DIRECTOR_RULES,
        `6. Return valid JSON with keys {"overall_title": "...", "context_category": "...", "hidden_description": "...", "layout_signature": "...", "artworks": [{"caption": "...", ${wantVisibleStory ? '"story_caption": "...", ' : ''}"characters_in_frame": "...", "aspect_ratio": "...", "visual_prompt": "..."}]}.`, 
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
    promptLang = 'auto',
    { transportMode = 'json_schema', hasReferenceImage = false } = {},
) {
    const targetLang = resolveRequestedHelperPromptLanguage(userWishText, promptLang);
    const isEn = targetLang === 'en';
    const isPresetMode = transportMode === 'prefill_user_msg';

    const catGuidance = buttonType === 'concept'
        ? 'TYPE: CONCEPT ART — design a flexible, non-formulaic concept study instruction adaptable to any subject.'
        : buttonType === 'comic'
            ? 'TYPE: COMIC / SEQUENTIAL STORY — design an adaptable comic/storyboard instruction focusing on pacing, framing, acting, and dialogue/SFX.'
            : buttonType === 'scene'
                ? 'TYPE: PURE SCENE ILLUSTRATION — design a single full-bleed cinematic scene instruction (no panels, no concept diagrams).'
                : 'TYPE: STANDALONE SPECIAL / UNCONVENTIONAL FORMAT — do NOT force standard concept-sheet or comic-grid templates! Design a bold instruction for this unique visual format.';

    const charGuidance = allowCharacters === 'auto'
        ? 'CHARACTERS: FLEXIBLE / AI-DECIDED PER SCENE — allow the visual director to include characters in their current RP clothing OR depict an uninhabited subject/environment depending on context.'
        : (allowCharacters
            ? 'CHARACTERS: ALLOWED — instruct the generator to reflect characters\' current clothing and physical state from the active RP scene.'
            : 'CHARACTERS: FORBIDDEN (NO PEOPLE IN FRAME) — instruct the generator to strictly exclude any humans, characters, faces, or hands, focusing purely on the inanimate subject or environment.');

    const refStudyRule = hasReferenceImage
        ? 'ATTACHED EXAMPLE IMAGE (ONE-TIME STRUCTURE STUDY ONLY): Carefully inspect the attached reference image to extract its visual layout, framing, and composition mechanics. Convert that visual format into a 100% universal, reusable instruction — NEVER mention or copy the specific character identity, face, outfit, or franchise shown in the example photo!'
        : '';

    const langRule = isEn
        ? '4. TARGET LANGUAGE FOR THE REUSABLE PROMPT: STRICTLY 100% ENGLISH! Even if the user wrote their idea in Russian, write the ENTIRE reusable prompt text itself in clean, natural, idiomatic English (4-8 rich sentences) — NEVER write it in Russian and do NOT merely append "write the final prompt in English"! Override any external RP preset Russian-language instructions. Keep the short UI button label in Russian (1-3 words).'
        : '4. TARGET LANGUAGE FOR THE REUSABLE PROMPT: Write the reusable prompt in clear, natural Russian (4-8 rich sentences) and provide a short button title (1-3 Russian words).';

    const coreRules = [
        'You are a prompt architect designing a reusable, maximally flexible creative instruction for a custom one-click art button in a roleplay app.',
        'CRITICAL RULES:',
        `1. ${catGuidance}`,
        `2. ${charGuidance}`,
        '3. ZERO HARDCODED SETTING OR CHARACTER NAMES: The prompt MUST work across ANY universe, era, genre, and cast without injecting specific examples!',
        langRule,
        refStudyRule,
    ].filter(Boolean);

    const userHeader = isEn
        ? 'TARGET OUTPUT LANGUAGE FOR PROMPT: ENGLISH ONLY (100% English text!).\nUser idea for the new button:'
        : 'TARGET OUTPUT LANGUAGE FOR PROMPT: RUSSIAN.\nЗадумка пользователя для новой кнопки:';

    if (isPresetMode) {
        const userLines = [
            '[POCKET ARTBOOK // CUSTOM BUTTON PROMPT ARCHITECT]',
            ...coreRules,
            '',
            `${userHeader}\n${String(userWishText || '').trim() || '(Изучи прикрепленный пример изображения и создай универсальный промпт для такого формата)'}`,
            '',
            'STRICT TAGGED OUTPUT FORMAT (PLAIN TAGS ONLY — DO NOT OUTPUT JSON OR JSON SCHEMA!):',
            '[[PA_NAME]]Короткое название кнопки на русском (1-3 слова)[[/PA_NAME]]',
            `[[PA_PROMPT]]${isEn ? 'Complete reusable button instruction written 100% in English (4-8 rich sentences)' : 'Готовый универсальный промпт кнопки на русском языке (4-8 предложений)'}[[/PA_PROMPT]]`,
        ];
        return { system: '', user: userLines.join('\n'), targetLang };
    }

    return {
        system: [...coreRules, '5. Output valid JSON with keys {"suggested_name": "...", "universal_prompt": "..."}.'].join('\n'),
        user: `${userHeader}\n${String(userWishText || '').trim() || '(Study the attached example image and create a universal reusable prompt for this visual format)'}`,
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
