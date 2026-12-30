// Pocket Artbook v1.5.1-beta — Post-History Unified Prompt Architecture & 100% Anchor-Free Creative Freedom
// Strict rules: zero emojis in code/prompts, zero examples (no e.g. / such as / parenthetical lists), zero taste bans.

export const STYLE_ONLY_REF_INSTRUCTION = '[AESTHETIC & STYLE REFERENCE ONLY — DO NOT COPY REFERENCE CHARACTERS: Generate a completely new scene borrowing ONLY the artistic rendering style, brushwork, lighting mood, color harmony, and rendering quality from the attached reference image(s). Do NOT reproduce, keep, or copy the people, faces, hairstyles, outfits, or poses shown in the style reference(s) — depict strictly the scene described in the prompt below.]';
export const SCENE_AWARE_REF_INSTRUCTION = '[APPEARANCE REFERENCE RULE: Redraw and generate a new scene image using the attached reference image(s) for the character\'s canonical face structure, eye color, hair type, skin tone, and build, while actively applying the CURRENT CLOTHING, OUTFIT, POSE, and PHYSICAL STATE described in the scene prompt below.]';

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
                        negative_prompt: {
                            type: 'string',
                            description: 'Optional concise English negative prompt tailored specifically to this artwork (visual artifacts, anatomical flaws, or unwanted scene clutter — focus strictly on visual/compositional defects without moderation or NSFW keywords). Include ONLY when AI negative prompts are requested.',
                        },
                    },
                    required: ['caption', 'visual_prompt'],
                },
            },
        },
        required: ['overall_title', 'hidden_description', 'artworks'],
    },
};

export function buildArtbookBatchJsonSchema(allowedRatios = [], { needStory = false, needAiNegative = false } = {}) {
    const cleanRatios = Array.isArray(allowedRatios) && allowedRatios.length > 0
        ? allowedRatios.map((x) => String(x || '').trim()).filter(Boolean)
        : ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
    const itemProps = { ...ARTBOOK_BATCH_JSON_SCHEMA.value.properties.artworks.items.properties };
    if (!needStory) {
        delete itemProps.story_caption;
    }
    if (!needAiNegative) {
        delete itemProps.negative_prompt;
    }
    itemProps.aspect_ratio = {
        type: 'string',
        enum: cleanRatios,
        description: `Chosen frame aspect ratio strictly from the active image model's supported list: ${cleanRatios.join(', ')}.`,
    };
    const itemRequired = [
        'caption',
        ...(needStory ? ['story_caption'] : []),
        'visual_prompt',
        ...(needAiNegative ? ['negative_prompt'] : []),
    ];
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
        return 'ON-ART TEXT & LETTERING: STRICTLY DISABLED — keep the artwork purely visual without text; put only one ultra-short textless note on the very last line of visual_prompt without chaining repeated "no/zero" words.';
    }
    const verbatimMandate = ' VERBATIM READABLE TEXT MANDATE: Whenever the button, layout, or user request asks for readable text on the artwork, write the EXACT VERBATIM words inside double quotes directly inside the English visual_prompt instead of vague placeholders.';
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
        auto: 'COMIC REQUEST: Write a visual prompt for a multi-panel comic page based on this scene, freely choosing the page composition, panel arrangement, framing, and visual rhythm that best fit the moment.',
        manhwa: 'COMIC REQUEST: Write a visual prompt for a KOREAN MANHWA / WEBTOON page. GENRE REFERENCE: Korean manhwa and webtoons are renowned for cinematic vertical storytelling flow, expressive sense of space and dramatic pauses, emotional close-ups of eyes, hands, and gestures, and atmospheric lighting.',
        bara: 'COMIC REQUEST: Write a visual prompt for a BARA MANGA / BARA COMIC page. GENRE REFERENCE: Bara is an authorial manga and comic genre centered on expressive male characters, renowned for bold, weighty, tactile depiction of masculine physiques, vivid facial and bodily emotion, strong physical presence, and palpable chemistry between characters.',
        manga: 'COMIC REQUEST: Write a visual prompt for a JAPANESE MANGA page. GENRE REFERENCE: Japanese manga is renowned for expressive sequential page direction, dynamic contrasts of pace, emotion, and motion, expressive character postures, and punchy dramatic emphasis.',
        western: 'COMIC REQUEST: Write a visual prompt for a WESTERN COMIC / GRAPHIC NOVEL page. GENRE REFERENCE: Western comics and graphic novels are renowned for dramatic cinematic staging, deep spatial perspective, bold interplay of light, shadow, and environment, and rich visual storytelling.',
        yonkoma: 'COMIC REQUEST: Write a visual prompt for a 4-KOMA COMIC STRIP. GENRE REFERENCE: 4-koma (yonkoma) is a four-panel sequential comic strip renowned for its four-beat storytelling structure (setup, development, twist, and final punchline or emotional payoff), crisp timing, and expressive character reactions.',
    };
    const base = presetMap[comicPreset] || presetMap.auto;
    const custom = String(comicCustomNote || '').trim()
        ? `\nUSER GLOBAL COMIC PREFERENCE: ${String(comicCustomNote).trim()}`
        : '';
    const promptMandate = '\nVISUAL PROMPT INTEGRATION: Bring the character and spirit of this comic format naturally into your English visual_prompt without forcing rigid panel templates.';
    return base + custom + promptMandate;
}

function buildConceptCreativeFreedomRules(density = 'max_almanac', kind = 'character', conceptCustomNote = '', { hasCustomBlueprint = false } = {}) {
    const extra = String(conceptCustomNote || '').trim()
        ? `\nUSER GLOBAL CONCEPT PREFERENCE: ${String(conceptCustomNote).trim()}`
        : '';

    const densityScale = density === 'auto'
        ? (hasCustomBlueprint
            ? 'CUSTOM CONCEPT BLUEPRINT EXECUTION: Follow EVERY category, layout zone, inset panel, decorative frame, graphic ornament, and focal hierarchy specified in the Custom Button Blueprint above at FULL, BOLD, COMMANDING PRINT-POSTER / ARTBOOK SCALE — fill the canvas richly with large expressive figures, crisp readable sub-panels, and clean visual separation between frames so neighboring poses and garments stay distinct.'
            : 'FULL-SCALE CONCEPT PRESENTATION: Compose a bold, generous, high-detail artbook page with commanding focal scale, crisp readable visual elements, and clean breathing room or dividers between separate views so neighboring figures and limbs never merge.')
        : density === 'focused'
            ? 'CONCEPT COMPOSITION SCALE: FOCUSED STUDY — compose a clean, spacious layout centered on a dominant large primary view with a small number of large, expressive complementary panels clearly separated from one another.'
            : density === 'balanced'
                ? 'CONCEPT COMPOSITION SCALE: BALANCED SPREAD — compose a harmonious multi-panel concept page with a clear focal hierarchy, large readable figures, varied complementary sub-views, and clean panel separation.'
                : 'CONCEPT COMPOSITION SCALE: RICH MULTI-PANEL ARTBOOK SPREAD — compose a full, richly detailed multi-panel visual study with commanding scale, varied panel proportions, and clean visual separation between panels so bodies, clothing, and hands stay anatomically distinct.';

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

export function buildSystemArtStyleHarmonyBlock(attachedStyleText = '') {
    const clean = String(attachedStyleText || '').trim();
    if (!clean) return '';
    return [
        '\n### SYSTEM-ATTACHED ART STYLE (CONTEXT FOR PROMPT HARMONY):',
        'The system will automatically attach the <STYLE> block below to the final image generation request on its own. Read this style as your artistic reference and adapt the scene staging, lighting, mood, textures, and visual details in your visual_prompt so your prompt and this style blend harmoniously as one cohesive artwork — while leaving the style text itself for the system to insert rather than repeating, copying, paraphrasing, or re-describing it inside visual_prompt:',
        '<STYLE>',
        clean,
        '</STYLE>',
    ].join('\n');
}

function buildCoreDirectorRules({ roleMode = 'scene', allowCharacters = true, artCount = 1, hasCustomButton = false, hasAttachedStyle = false } = {}) {
    const roleMap = {
        portrait: 'You are a character portrait artist working from the character definitions and roleplay context above.',
        scene: 'You are a standalone scene illustrator working from the character definitions and roleplay context above.',
        comic: 'You are a comic artist and storyboarder working from the character definitions and roleplay context above.',
        concept: 'You are a concept artist working from the definitions and roleplay context above.',
        special: 'You are a visual artist and layout designer working from the definitions and roleplay context above.',
    };
    const rules = [
        roleMap[roleMode] || roleMap.scene,
        'RULES:',
        '0. USER PRIORITY: Any "USER MANDATORY REFINING RULES" or "USER SPECIFIC SCENE REFINEMENT" below override conflicting defaults 100%. Never copy raw XML tag names or negative meta-words into visual_prompt.',
    ];
    if (allowCharacters) {
        rules.push('1. CONTINUITY: Use canonical definitions for core appearance and build, and follow the chat chronologically for current outfit and physical state.');
    }
    rules.push('2. COMPOSITIONAL FREEDOM: Choose expressive framing, perspective, asymmetry, depth, and poses freely to serve the mood — avoid falling into stiff, centered passport-style symmetry unless the moment truly calls for it.');
    if (artCount > 1) {
        rules.push('3. DISTINCT SERIES: Make every requested artwork genuinely distinct.');
    }
    if (hasAttachedStyle) {
        rules.push('4. STYLE HARMONY: Shape staging, lighting, atmosphere, and visual details so your prompt pairs naturally with the system-attached <STYLE> reference below without repeating, paraphrasing, or re-describing the style text itself.');
    } else if (!hasCustomButton && (roleMode === 'scene' || roleMode === 'portrait')) {
        rules.push('4. STYLE SEPARATION: Keep medium and brushwork unforced unless requested by the user so their external style preset works cleanly.');
    } else {
        rules.push('4. CREATIVE EXECUTION: Decide the visual presentation, composition, and staging freely to fit the requested format, custom button, or genre without stereotyped templates.');
    }
    rules.push(
        '5. MULTI-LINE CATEGORIES: Format visual_prompt as separate lines "CATEGORY TITLE: description" (separated by line breaks, never one merged paragraph). Invent the category titles and count freely for each artwork.' + ((roleMode === 'concept' || roleMode === 'special') ? ' Put each view or section on its own line.' : ''),
        '6. ARTWORK DESCRIPTION: Write [[PA_NOTE]] / hidden_description strictly in the chat language (3-6 sentences) describing ONLY what is depicted on the generated artwork itself — never retell earlier chat history.',
    );
    return rules.join('\n');
}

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
    allowUserDialogue = false,
    requestedCount = 1,
    aiNegativePrompt = false,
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
        lines.push(`- Output ONLY the exact tags [[PA_TITLE]], [[PA_CATEGORY]], [[PA_LAYOUT]], [[PA_NOTE]] (describing ONLY the artwork itself in chat language, ZERO chat history retelling!), and ${artCountClause} (each containing [[PA_CAPTION]], [[PA_CHARS]], [[PA_ASPECT]], ${wantVisibleStory ? '[[PA_STORY]], ' : ''}100% English [[PA_PROMPT]]${aiNegativePrompt ? ', and 100% English [[PA_NEG]]' : ''}) — zero JSON and zero text outside tags!`);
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
    imageFormatContext = null,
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
    aiNegativePrompt = false,
    transportMode = 'json_schema',
    attachedStyleText = '',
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
    const effectiveIsPortrait = ['portrait', 'portrait_closeup', 'portrait_full', 'portrait_custom'].includes(actionKind) || (Boolean(cbPrompt) && cbType === 'portrait');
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
        ? 'ON-ART TEXT & LETTERING: STRICTLY DISABLED — keep the artwork purely visual without text; put only one ultra-short textless note on the very last line of visual_prompt without chaining repeated "no/zero" words.'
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
    const cleanAttachedStyle = String(attachedStyleText || '').trim();
    const roleMode = effectiveIsComic
        ? 'comic'
        : (effectiveIsConcept ? 'concept' : (effectiveIsPortrait ? 'portrait' : (effectiveIsSpecialBtn ? 'special' : 'scene')));
    const dynamicCoreRules = buildCoreDirectorRules({
        roleMode,
        allowCharacters: effectiveAllowChars,
        artCount: safeCount,
        hasCustomButton: Boolean(cbPrompt),
        hasAttachedStyle: Boolean(cleanAttachedStyle),
    });
    lines.push('[POCKET ARTBOOK // COMPLETE VISUAL DIRECTOR INSTRUCTIONS — APPLY TO THE CONTEXT ABOVE]');
    if (isPresetMode) {
        lines.push(dynamicCoreRules);
    } else {
        lines.push('HIERARCHY REMINDER: Apply all rules and obey USER MANDATORY REFINING RULES below with supreme override priority.');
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
    const profileAspect = String(imageFormatContext?.profileAspect || '').trim();
    if (!requestedAspectRatio || requestedAspectRatio === 'ai_auto') {
        lines.push(`### FRAME ASPECT RATIO (AI AUTO-CHOICE): Select the best-fitting aspect ratio for each artwork from [${allowedRatios.join(', ')}] and output it inside [[PA_ASPECT]]...[[/PA_ASPECT]].`);
    } else if (requestedAspectRatio === 'native') {
        lines.push(`### FRAME ASPECT RATIO (FROM PROFILE): Compose for the configured canvas ratio.${profileAspect ? ` Output [[PA_ASPECT]]${profileAspect}[[/PA_ASPECT]].` : ''}`);
    } else {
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
                : cbType === 'portrait'
                    ? 'CUSTOM CHARACTER PORTRAIT BUTTON (STANDALONE PORTRAIT, NOT A COMIC OR CONCEPT SHEET)'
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
                lines.push('COMIC PANEL & BUBBLE STRUCTURE INSIDE English visual_prompt: Format the English visual_prompt as separate "CATEGORY: description" lines, choosing the panel composition, pacing, and visual style freely according to the button blueprint and scene' + (onArtLanguage === 'none' ? ' with one ultra-short textless note on the final line.' : ', inviting the image generator to draw comic speech bubbles / thought bubbles containing exact spoken lines in double quotes — always anchoring each bubble tail to the speaker using their name PLUS a 1-3 word visual appearance tag (especially when the line addresses another character by name!) and freely giving the player persona lively spoken dialogue alongside other characters!'));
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
        const portraitFocus = actionKind === 'portrait_closeup'
            ? 'Create an intimate close-up character portrait focusing tightly on the face, eyes, micro-expression, hair, and light across skin in the current atmosphere.'
            : actionKind === 'portrait_full'
                ? 'Create a full-body character portrait showing the character from head to toe in a natural expressive stance, clearly presenting their full current outfit, silhouette, posture, and surrounding space.'
                : actionKind === 'portrait_custom'
                    ? 'Create a custom standalone character portrait tailored strictly to the user\'s specific portrait request below, freely choosing the best framing, shot scale, camera angle, lighting, pose, and composition to bring their vision to life.'
                    : 'Create an expressive standalone portrait focusing directly on the character(s) — showcasing their face, expression, current clothing, physical condition, lighting, and atmosphere.';
        lines.push([
            `\n### SUBJECT: CHARACTER PORTRAIT (${safeCount === 1 ? '1 focused character portrait illustration' : `series of ${safeCount} distinct character portrait illustrations`})`,
            `${portraitFocus} Standalone portrait illustration (not a concept sheet and not a comic grid) — use expressive perspective, depth, and natural off-center or dynamic framing freely instead of stiff centered symmetry.`,
        ].join('\n'));
    } else if (effectiveIsComic) {
        if (isComicArtPlusStory) {
            if (safeCount === 1) {
                lines.push([
                    '\n### SUBJECT: SILENT TEXTLESS MULTI-PANEL COMIC PAGE ON 1 SINGLE ARTWORK + LITERARY STORY BENEATH',
                    buildComicFormatRules(comicPreset, comicCustomNote),
                    'Decide the panel composition, framing, and sequential flow freely to suit this scene and comic genre, formatting visual_prompt as separate "CATEGORY: description" lines and telling the beat purely through expressive acting, staging, and body language, accompanied by a vivid literary story block beneath the artwork. Keep one ultra-short textless note on the final line of visual_prompt.',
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
                `\n### SUBJECT: MULTI-PANEL COMIC PAGE ON ONE SINGLE CANVAS (${safeCount === 1 ? '1 full multi-panel comic page' : `${safeCount} sequential multi-panel comic pages continuing beat-by-beat`})`,
                buildComicFormatRules(comicPreset, comicCustomNote),
                'CREATIVE MULTI-PANEL STORYBOARDING INSIDE English visual_prompt:',
                '- Freely decide the page composition, panel count, panel shapes, framing, and visual rhythm that best bring this scene and comic genre to life without relying on fixed layout templates, keeping characters\' faces, hair, and current clothing consistent across the page.',
                '- Organize visual_prompt as separate "CATEGORY: description" lines with freely chosen headings.',
                onArtLanguage === 'none'
                    ? '- Let the story shine purely through expressive acting, gestures, and dynamic panel staging, closing visual_prompt with one ultra-short textless note on the last line.'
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
            lines.push('\n### STRICT NO-NUMBERING RULE (USER ENABLED "БЕЗ НУМЕРАЦИИ"): Do NOT put numbers, digits, or index badges on blocks, panels, or elements anywhere on the artwork.');
        } else if (conceptNumbering === 'numbered') {
            lines.push('\n### SEQUENTIAL NUMBERING RULE (USER ENABLED "С НУМЕРАЦИИ"): Number the blocks, panels, or elements neatly in sequence.');
        }
        if (safeBlockCount > 0) {
            lines.push(`\n### TARGET BLOCK / ELEMENT COUNT ON ARTWORK: Structure each artwork around approximately ${safeBlockCount} distinct visual blocks, sections, or elements.`);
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

    const cleanRefiningList = (Array.isArray(activeRefiningPrompts) ? activeRefiningPrompts : [])
        .map((x) => String(x || '').trim())
        .filter(Boolean);

    if (cleanAttachedStyle) {
        lines.push(buildSystemArtStyleHarmonyBlock(cleanAttachedStyle));
    }

    if (cleanRefiningList.length > 0) {
        lines.push([
            '\n### USER MANDATORY REFINING RULES (SUPREME OVERRIDE PRIORITY):',
            cleanRefiningList.map((rule) => `---\n${rule}`).join('\n'),
        ].join('\n'));
    }

    if (String(userRefinement || '').trim()) {
        lines.push(`\n### USER SPECIFIC SCENE REFINEMENT (HIGHEST PRIORITY):\n${String(userRefinement).trim()}`);
    }

    if (aiNegativePrompt) {
        lines.push([
            '\n### AI-GENERATED NEGATIVE PROMPT PER ARTWORK (ENABLED):',
            isPresetMode
                ? '- For each artwork, write your own concise tailored English negative prompt inside [[PA_NEG]]...[[/PA_NEG]] listing purely visual/anatomical artifacts or unwanted background clutter (keep it clean of moderation/NSFW keywords), keeping [[PA_PROMPT]] focused on what should appear.'
                : '- For each artwork, write your own concise tailored English negative prompt inside "negative_prompt" listing purely visual/anatomical artifacts or unwanted background clutter (keep it clean of moderation/NSFW keywords), keeping "visual_prompt" focused on what should appear.',
        ].join('\n'));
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
            `[[PA_ASPECT]]${requestedAspectRatio === 'native' ? profileAspect : ((requestedAspectRatio && requestedAspectRatio !== 'ai_auto') ? requestedAspectRatio : 'YOUR_CHOSEN_ALLOWED_RATIO')}[[/PA_ASPECT]]`,
            ...(wantVisibleStory ? ['[[PA_STORY]]Живой сюжетный блок (новые действия и реплики без копипасты сообщения чата!)[[/PA_STORY]]'] : []),
            '[[PA_PROMPT]]Complete, richly detailed English visual prompt formatted as multi-line "CATEGORY: description" lines[[/PA_PROMPT]]',
            ...(aiNegativePrompt ? ['[[PA_NEG]]Concise tailored English negative prompt for this exact frame[[/PA_NEG]]'] : []),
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
                aiNegativePrompt: Boolean(aiNegativePrompt),
            }),
            count: safeCount,
            isArtPlusStory: wantVisibleStory,
            hasAiNegativePrompt: Boolean(aiNegativePrompt),
        };
    }

    const jsonSystem = [
        dynamicCoreRules,
        `6. Return valid JSON with keys {"overall_title": "...", "context_category": "...", "hidden_description": "...", "layout_signature": "...", "artworks": [{"caption": "...", ${wantVisibleStory ? '"story_caption": "...", ' : ''}"characters_in_frame": "...", "aspect_ratio": "...", "visual_prompt": "..."${aiNegativePrompt ? ', "negative_prompt": "..."' : ''}}]}.${safeCount > 1 ? ` The "artworks" array MUST contain EXACTLY ${safeCount} distinct artwork entries!` : ''}`,
    ].join('\n');

    return {
        system: jsonSystem,
        user: lines.join('\n'),
        presetCorrectionPrompt: '',
        count: safeCount,
        isArtPlusStory: wantVisibleStory,
        hasAiNegativePrompt: Boolean(aiNegativePrompt),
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
    attachedStyleText = '',
    activeRefiningPrompts = [],
    transportMode = 'json_schema',
}) {
    const isPresetMode = transportMode === 'prefill_user_msg';
    const cleanAttachedStyle = String(attachedStyleText || '').trim();
    const langRule = forceTextless
        ? 'ON-ART TEXT & LETTERING: STRICTLY DISABLED — keep the illustration purely visual without text; put only one ultra-short textless note on the final line of the revised visual_prompt.'
        : buildOnArtLanguageDirective(onArtLanguage, customOnArtLanguage);
    const rules = [
        'You are a visual prompt editor performing a targeted, surgical revision of an existing English image prompt based on user feedback.',
        'RULES:',
        '0. USER PRIORITY: User feedback and any USER MANDATORY REFINING RULES below override everything else.',
        '1. SURGICAL PRESERVATION: Preserve the full richness, length, multi-line "CATEGORY TITLE: description" structure, and all working details of PREVIOUS VISUAL PROMPT — change ONLY what the user asked to fix or adjust instead of rewriting it into a short summary!',
        '2. CLEAN OUTPUT: Output pure visual English without raw XML tags or negative meta-words.',
        `3. ${langRule}`,
    ];
    if (cleanAttachedStyle) {
        rules.push('4. STYLE HARMONY: Keep the revised prompt naturally harmonious with the system-attached <STYLE> reference below without repeating, paraphrasing, or re-describing the style text itself.');
    }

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
    if (cleanAttachedStyle) {
        parts.push(buildSystemArtStyleHarmonyBlock(cleanAttachedStyle));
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
        system: [...rules, `${cleanAttachedStyle ? '5' : '4'}. Output valid JSON matching the schema with caption (Russian) and revised_visual_prompt (English).`].join('\n'),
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
            ? 'TYPE: COMIC / SEQUENTIAL STORY — design an adaptable comic instruction covering genre mood, visual style (whenever part of the user\'s idea or example image), pacing, panel composition, natural character acting, and dialogue/SFX.'
            : buttonType === 'portrait'
                ? 'TYPE: CHARACTER PORTRAIT — design a standalone character portrait instruction (no panels, no concept diagrams, characters always present) focusing on expressive framing, lighting, pose, emotion, and atmosphere.'
                : buttonType === 'scene'
                    ? 'TYPE: PURE SCENE ILLUSTRATION — design a single full-bleed scene instruction (no panels, no concept diagrams), letting the model pick framing and perspective naturally.'
                    : 'TYPE: FREEFORM SPECIAL / UNRESTRICTED FORMAT (GRIDS, COLLAGES, POSTERS, CARDS, ENCYCLOPEDIAS, SPREADS, OR ANY CUSTOM IDEA) — grids, multi-panel layouts, collages, editorial spreads, and graphic cards are 100% welcome here! Structure the blueprint into clear numbered visual/design categories whenever the format involves multiple zones, panels, cards, or decorative styling.';

    const charGuidance = buttonType === 'portrait'
        ? 'CHARACTERS: ALWAYS INCLUDED (PORTRAIT) — instruct the generator to focus on the active character(s) with their canonical appearance and current RP clothing/state.'
        : allowCharacters === 'auto'
            ? 'CHARACTERS: FLEXIBLE / AI-DECIDED PER SCENE — allow the visual director to include characters in their current RP clothing OR depict an uninhabited subject/environment depending on context.'
            : (allowCharacters
                ? 'CHARACTERS: ALLOWED — instruct the generator to reflect characters\' current clothing, anatomy, and physical state from the active RP scene (or canonical card definitions when off-plot).'
                : 'CHARACTERS: FORBIDDEN (NO PEOPLE IN FRAME) — instruct the generator to strictly exclude any humans, characters, faces, or hands, focusing purely on the inanimate subject or environment.');

    const refStudyRule = hasReferenceImage
        ? [
            'ATTACHED EXAMPLE IMAGE (ONE-TIME STRUCTURE STUDY ONLY — DEEP 5-10 CATEGORY DESIGN BLUEPRINT):',
            '- Inspect the attached reference image carefully and dynamically invent 5 to 10 clearly titled, numbered categories that break down ONLY what is actually present on THIS specific image — never use a fixed checklist and never invent elements absent from the reference.',
            '- Whenever the reference contains readable text blocks, instruct the artist to write exact verbatim text in double quotes in the chosen on-art language rather than vague placeholders.',
            '- FULL-SCALE ANTI-MINIATURE MANDATE: Instruct the artist to render figures, panels, and details at bold, commanding full-canvas scale rather than tiny sparse miniatures.',
            '- 100% UNIVERSAL REUSABILITY: Transfer the layout architecture and visual design into a reusable blueprint without copying the specific character identity, names, text content, or franchise from the example image.',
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
