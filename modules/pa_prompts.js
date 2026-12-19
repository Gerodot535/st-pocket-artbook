// Pocket Artbook v1.5.0-beta — Supreme-Priority Refining Prompts, Uninhabited Location/Item/Map Enforcement & Preset Correction
// Strict rules: zero emojis in code/prompts, zero chibi magnets, strict separation of scene content vs art style.

export const STYLE_ONLY_REF_INSTRUCTION = '[STYLE & ANATOMY REFERENCE RULE: Use the attached reference image(s) purely for artistic rendering style, brushwork, lighting mood, color harmony, and anatomical rendering quality. Do NOT copy the specific character identities or outfits from the style references — depict the actual scene described in the prompt below.]';
export const SCENE_AWARE_REF_INSTRUCTION = '[APPEARANCE REFERENCE RULE: Use the attached reference image(s) for the character\'s canonical face structure, eye color, hair type, skin tone, and build, while strictly following the current scene prompt below for CURRENT CLOTHING, OUTFIT, and PHYSICAL STATE.]';

export const ARTBOOK_BATCH_JSON_SCHEMA = {
    name: 'pocket_artbook_batch_v5',
    description: 'Generates 1 to 4 distinct visual prompts, thorough story/visual descriptions, and optional per-frame story captions.',
    strict: false,
    returnInvalid: true,
    value: {
        type: 'object',
        properties: {
            overall_title: { type: 'string', description: 'Short Russian title (2-6 words).' },
            hidden_description: {
                type: 'string',
                description: 'THOROUGH, RICHLY DETAILED Russian visual & narrative description (150-320+ words, never brief!) capturing every concrete outfit detail, garment state, accessory, facial expression, physical condition, prop, background clue, and spoken line/story shift so the RP AI never loses a single detail.',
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
                        caption: { type: 'string', description: 'Short Russian header for this artwork or frame.' },
                        story_caption: {
                            type: 'string',
                            description: 'Fresh, immersive Russian literary mini-story or lore commentary shown beneath the image when Story Description is enabled (3-6 vivid original sentences — NEVER copy or repeat sentences verbatim from the chat message!). Leave empty string when disabled.',
                        },
                        visual_prompt: {
                            type: 'string',
                            description: 'Complete, densely detailed English visual prompt for the image generator obeying ALL user refining rules with supreme priority. NEVER include XML tags, rule names, or meta-instructions — translate their effect into pure visual scene description!',
                        },
                    },
                    required: ['caption', 'visual_prompt'],
                },
            },
        },
        required: ['overall_title', 'hidden_description', 'artworks'],
    },
};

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

export function buildOnArtLanguageDirective(onArtLanguage = 'auto', customLang = '') {
    const mode = String(onArtLanguage || 'auto').trim();
    if (mode === 'none') {
        return 'ON-ART TEXT & LETTERING: STRICTLY DISABLED — produce a 100% textless pure visual image with ZERO written words, letters, titles, or speech bubbles.';
    }
    if (mode === 'ru') {
        return 'ON-ART TEXT LANGUAGE: RUSSIAN (РУССКИЙ ЯЗЫК) — write ALL titles, callout labels, notes, speech/thought bubbles, and SFX explicitly in clean, natural Russian Cyrillic inside double quotes!';
    }
    if (mode === 'en') {
        return 'ON-ART TEXT LANGUAGE: ENGLISH — write ALL titles, callout annotations, palette names, notes, quotes, speech/thought bubbles, and SFX explicitly in clean, idiomatic English inside double quotes!';
    }
    if (mode === 'custom' && String(customLang || '').trim()) {
        const cl = String(customLang).trim();
        return `ON-ART TEXT LANGUAGE: ${cl} — write ALL titles, labels, speech bubbles, and on-art text explicitly in ${cl} inside double quotes!`;
    }
    return 'ON-ART TEXT LANGUAGE: AUTO (MATCH CHAT DIALOGUE LANGUAGE) — write all titles, labels, quotes, speech/thought bubbles, and SFX in the same language used in the roleplay chat messages.';
}

export function buildComicFormatRules(comicPreset = 'auto', comicCustomNote = '') {
    const presetMap = {
        auto: 'COMIC AESTHETIC & PACING: DYNAMIC ADAPTIVE — choose varied, cinematic camera angles and emotional pacing tailored to the scene.',
        manhwa: 'COMIC AESTHETIC & PACING: KOREAN MANHWA / VERTICAL WEBTOON — vertical cinematic flow, expressive eye/hand close-ups, dramatic atmospheric transitions, and strong emotional framing.',
        bara: 'COMIC AESTHETIC & PACING: BARA MANGA / BARA COMIC — bold, high-impact framing emphasizing powerful, heavy, muscular/broad masculine physique, tactile anatomy & presence, intense or warm expressive facial acting, tight impactful camera angles, and rich physical charisma.',
        manga: 'COMIC AESTHETIC & PACING: JAPANESE MANGA — dynamic asymmetric and diagonal action/emotion angles, dramatic perspective foreshortening, expressive reaction cuts, and kinetic flow.',
        western: 'COMIC AESTHETIC & PACING: WESTERN GRAPHIC NOVEL — widescreen cinematic storytelling shots, moody dramatic lighting & staging, and rich environmental depth.',
        yonkoma: 'COMIC AESTHETIC & PACING: 4-BEAT COMEDIC / SLICE-OF-LIFE TIMING — setup, development, twist/reaction, and punchline/payoff.',
    };
    const base = presetMap[comicPreset] || presetMap.auto;
    const custom = String(comicCustomNote || '').trim()
        ? `\nUSER GLOBAL COMIC PREFERENCE: ${String(comicCustomNote).trim()}`
        : '';
    return base + custom;
}

function buildConceptDensityRules(density = 'max_almanac', kind = 'character', conceptCustomNote = '') {
    const extra = String(conceptCustomNote || '').trim()
        ? `\nUSER GLOBAL CONCEPT PREFERENCE: ${String(conceptCustomNote).trim()}`
        : '';

    if (density === 'focused') {
        return [
            'CONCEPT SHEET DENSITY: CLEAN FOCUSED STUDY — showcase 1 large expressive hero view plus 3-4 crisp, large-scale detail breakdowns without overcrowding the canvas.',
            extra,
        ].filter(Boolean).join('\n');
    }
    if (density === 'balanced') {
        return [
            'CONCEPT SHEET DENSITY: BALANCED ARTBOOK SPREAD — combine a strong main view, 4-5 varied sub-panels, color swatches, and 1 bespoke lore widget.',
            extra,
        ].filter(Boolean).join('\n');
    }

    if (kind === 'item') {
        return [
            'CONCEPT SHEET DENSITY: ULTRA-RICH ARTIFACT COMPENDIUM SPREAD (NEVER JUST 2-3 ISOLATED OBJECTS ON EMPTY BACKGROUND!):',
            'Fill the page like an illustrated master-craftsman folio with rich thematic framing: large dramatic hero angle of the object on its surface, orthographic front/back/open-closed views, internal cutaway / exploded mechanism diagram, strip of 5-7 macro close-ups (engravings, material grain, clasps, wear marks, hidden compartment, accessories), and material/color swatch palette.',
            extra,
        ].filter(Boolean).join('\n');
    }
    if (kind === 'location') {
        return [
            'CONCEPT SHEET DENSITY: ULTRA-RICH ARCHITECTURAL & ENVIRONMENT ARTBOOK SPREAD (UNINHABITED ENVIRONMENT):',
            'Compose a multi-layered worldbuilding board with zero empty filler and zero figures: sweeping atmospheric hero shot of the uninhabited space, isometric or cross-section architectural cutaway revealing interior layout and secret corners, 5-7 close-up prop & texture vignettes, lighting/color mood swatches, and lived-in environmental details.',
            extra,
        ].filter(Boolean).join('\n');
    }
    if (kind === 'map') {
        return [
            'CONCEPT SHEET DENSITY: ULTRA-RICH ILLUSTRATED CARTOGRAPHER FOLIO:',
            'Fill the entire map spread with rich cartographic artistry: detailed main illustrated map of routes, inset zoomed floorplan or tactical close-up, bespoke compass rose & scale bar, 4-6 illustrated landmark vignettes and legend icons along borders, plus margin sketches.',
            extra,
        ].filter(Boolean).join('\n');
    }

    return [
        'CONCEPT SHEET DENSITY: ULTRA-RICH COLLECTOR ALMANAC SPREAD (MAXIMUM VISUAL DENSITY — NEVER DRAW A SPARSE SHEET WITH JUST 2-3 FLOATING ITEMS!):',
        'Pack the entire canvas into a lush, cohesive, museum-grade illustrated compendium page with atmospheric world-themed framing/background (parchment, ornate borders, workshop desk, festival glow, or scenic backdrop fitting the character\'s culture — NEVER a bare blank void!).',
        'Organize a BRAND-NEW asymmetric multi-zone layout combining ALL of the following rich zones (varying their positions, shapes, and visual rhythm every time):',
        '- ZONE A (Hero Focal Illustration): Large, charismatic dynamic pose or in-environment action gesture, wearing their exact current scene outfit & physical condition.',
        '- ZONE B (Full-Body Turnaround & Scale): Crisp front / side / back full-body views showing outfit construction, silhouette, and height/scale comparison.',
        '- ZONE C (Expressive Face & Reaction Grid): 5 to 8 distinct, lively facial expression close-ups capturing contrasting moods, quirks, and reactions.',
        '- ZONE D (Macro Close-Up Strip — 5 to 8 tactile details): Tight macro crops of eyes/gaze, hands/scars/wings/hair texture, embroidery, buckles, footwear, jewelry, and pocket belongings.',
        '- ZONE E (Bespoke Lore Infographic & Candid Story Vignettes): Invent 1-2 unique visual widgets exclusive to THIS character\'s craft, biology, or secret (open treatise/diagram, custom gauge/core schematic, recipe/notes, heraldry, or inventory breakdown) + a 4-6 swatch Color Palette + 1-2 candid story mini-scenes!',
        extra,
    ].filter(Boolean).join('\n');
}

const NO_CHARACTERS_ENFORCEMENT_BLOCK = [
    '### STRICT NO-CHARACTERS RULE (UNINHABITED OBJECT / MAP / ENVIRONMENT FOCUS ONLY):',
    '- Depict ONLY the inanimate object, room, architecture, landscape, or cartography — do NOT include any characters, human/humanoid figures, faces, hands holding items, or silhouettes anywhere in the scene!',
    '- Even though characters appear in the roleplay chat text, use the chat ONLY to understand the object, room, or geography.',
    '- Explicitly establish an uninhabited scene inside every English visual_prompt (for example: "uninhabited environment, empty space devoid of figures, still-life / architectural focus, no people, no humans, no characters in frame").',
].join('\n');

const CORE_DIRECTOR_RULES = [
    'You are a master visual scene, artbook, and comic director working from canonical character definitions and untruncated roleplay context.',
    'CRITICAL HIERARCHY & DIRECTOR LAWS:',
    '0. SUPREME PRIORITY OF USER REFINING RULES: Whenever "USER MANDATORY REFINING RULES" or "USER REFINEMENT" are provided below, they hold ABSOLUTE SUPREME OVERRIDE PRIORITY over every default framing, shot-size, density, proportion, clothing, or staging guideline in this prompt! If a user refining rule conflicts with a default mode template, ALWAYS obey the user refining rule 100%!',
    '1. LIVE CLOTHING & PHYSICAL STATE TRACKING (WHEN CHARACTERS ARE ALLOWED): Use canonical character/persona definitions for core anatomy, face, hair, and build, while reading recent chat messages chronologically up to the target message for ACTUAL CURRENT OUTFIT and CURRENT PHYSICAL/EXTERNAL STATE in this exact moment (changed or removed garments, torn/wet/stained clothes, disheveled hair, injuries, blush, held props, or a brand-new outfit if requested) — never fall back to outdated default clothes!',
    '2. ANTI-TEMPLATE VARIETY: Never reuse a rigid grid or repetitive composition. Invent a fresh spatial layout, camera angle, and visual hierarchy structurally distinct from recently used layouts.',
    '3. MULTI-ART SERIES (WHEN COUNT > 1): Every requested artwork MUST show a genuinely different angle, card, page, sub-focus, or sequential beat — NEVER produce duplicate or near-identical prompts!',
    '4. STRICT STYLE SEPARATION & META-TAG HYGIENE: Describe ONLY visual composition, lighting, subjects, poses, details, and requested on-art text. Do NOT inject default painting/medium tags. When user refining prompts contain meta-rules, censorship/framing directives, or XML tags (like <...>), OBEY their creative/framing instructions completely, and NEVER copy the XML tags, raw tag names, rule titles, or negative meta-words ("censorship", "do not show", etc.) into the visual prompt — translate them into positive, concrete visual staging (camera angles, shadows, steam, foreground objects, fabric folds)!',
    '5. RICH, UNABRIDGED HIDDEN MEMORY NOTE (MANDATORY): Write a thorough, vivid, high-detail Russian canon note (150-320+ words) covering EVERY concrete visual detail (exact garments, colors, fabric state, accessories, poses, facial expressions, physical/emotional condition, props, environment, inscriptions) AND every spoken dialogue line / plot shift depicted across the artwork(s) or comic panels so the RP narrator retains 100% of the story and dialogues even when images are not attached to chat!',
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
        lines.push(`- Output ONLY the exact tags [[PA_TITLE]], [[PA_LAYOUT]], [[PA_NOTE]], and [[PA_ART]] (${wantVisibleStory ? 'containing [[PA_CAPTION]], [[PA_STORY]], and 100% English [[PA_PROMPT]]' : 'containing [[PA_CAPTION]] and 100% English [[PA_PROMPT]]'}) — zero JSON and zero text outside tags!`);
    }
    return lines.join('\n');
}

export function buildInstantArtbookTask({
    actionKind = 'scene', // 'scene' | 'character' | 'item' | 'location' | 'map' | 'comic' | 'idea' | 'custom'
    customButton = null, // { name, prompt, buttonType: 'scene'|'concept'|'comic'|'special', allowCharacters: boolean }
    artCount = 1,
    sceneScope = 'from_scene', // 'from_scene' | 'new_scene'
    allowCharacters = undefined,
    onArtLanguage = 'auto',
    customOnArtLanguage = '',
    conceptDensity = 'max_almanac',
    conceptCustomNote = '',
    comicPreset = 'auto',
    comicDelivery = 'single_page', // 'single_page' | 'art_plus_story'
    comicCustomNote = '',
    withStoryCaption = false,
    transportMode = 'json_schema', // 'prefill_user_msg' (tags, zero JSON!) | 'json_schema'
    activeRefiningPrompts = [], // Array of strings — SENT STRICTLY TO TEXT AI ONLY WITH SUPREME PRIORITY!
    userRefinement = '',
    sceneContext = '',
    recentLayouts = [],
}) {
    const cbPrompt = String(customButton?.prompt || '').trim();
    const cbType = customButton?.buttonType || customButton?.category || 'special';

    const effectiveAllowChars = allowCharacters !== undefined
        ? Boolean(allowCharacters)
        : (customButton && customButton.allowCharacters !== undefined
            ? Boolean(customButton.allowCharacters)
            : resolveBuiltinAllowCharacters(actionKind));

    const effectiveIsComic = actionKind === 'comic' || (Boolean(cbPrompt) && cbType === 'comic');
    const effectiveIsConcept = ['character', 'item', 'location', 'map'].includes(actionKind) || (Boolean(cbPrompt) && cbType === 'concept');
    const effectiveIsPureScene = actionKind === 'scene' || (Boolean(cbPrompt) && cbType === 'scene');

    const isComicArtPlusStory = effectiveIsComic && comicDelivery === 'art_plus_story';
    const wantVisibleStory = Boolean(withStoryCaption || isComicArtPlusStory);
    const isPresetMode = transportMode === 'prefill_user_msg';

    const safeCount = Math.max(1, Math.min(4, Number(artCount) || 1));

    const langRule = (isComicArtPlusStory || effectiveIsPureScene)
        ? 'ON-ART TEXT & LETTERING: STRICTLY DISABLED — produce a 100% textless illustration with ZERO written words, ZERO letters, ZERO speech bubbles, and ZERO title banners.'
        : buildOnArtLanguageDirective(onArtLanguage, customOnArtLanguage);

    const lines = [];
    if (isPresetMode) {
        lines.push('[POCKET ARTBOOK // VISUAL DIRECTOR TASK]');
        lines.push(CORE_DIRECTOR_RULES);
        lines.push('');
    }

    lines.push(`### REQUESTED ARTWORK COUNT: ${safeCount} (produce EXACTLY ${safeCount} ${safeCount === 1 ? 'artwork' : 'COMPLETELY DISTINCT artworks — every single one #1..' + safeCount + ' must have a different composition, focus, card/page, or sequential beat, zero duplicates!'})`);
    lines.push(`### ${langRule}`);

    if (!effectiveAllowChars) {
        lines.push(NO_CHARACTERS_ENFORCEMENT_BLOCK);
    }

    if (sceneScope === 'new_scene') {
        lines.push([
            '### TEMPORAL & NARRATIVE MODE: STORY DEVELOPMENT / NEW SCENE (РАЗВИТИЕ СЮЖЕТА)',
            'Do NOT merely repeat what already happened in the last message! Advance the plot forward into a vivid new beat, event, reaction, dialogue exchange, arrival, or timeskip (guided by user refinement if provided).',
            'MANDATORY DIALOGUES & EVENTS IN HIDDEN MEMORY NOTE: Because the player may advance the story through this artwork or comic WITHOUT attaching the image file itself to chat, write a rich, complete Russian canon record (160-320+ words) containing the exact new events, outfit/state changes, props, AND all spoken character dialogue lines / exchanges that take place in this new scene or comic!',
        ].join('\n'));
    } else {
        lines.push([
            '### TEMPORAL & NARRATIVE MODE: FROM CURRENT SCENE',
            effectiveAllowChars
                ? 'Ground the visual depiction faithfully in the current roleplay scene, preserving characters\' exact current clothing, physical state, injuries/weather effects, and props.'
                : 'Ground the object, map, or environment faithfully in the current roleplay scene with ZERO people or characters present.',
            effectiveIsComic
                ? 'In the hidden memory note (150-300+ words in Russian), record every concrete visual detail, outfit state, expression, action, AND every spoken line / thought bubble appearing in the comic panels so zero dialogue or visual detail is ever lost!'
                : 'In the hidden memory note (150-300+ words in Russian), write a thorough, comprehensive description of every concrete visual and narrative detail depicted across the artwork(s) so zero details are lost!',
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
            lines.push(buildConceptDensityRules(conceptDensity, effectiveAllowChars ? 'character' : 'item', conceptCustomNote));
        } else if (effectiveIsComic) {
            lines.push(buildComicFormatRules(comicPreset, comicCustomNote));
        }
    } else if (effectiveIsPureScene) {
        lines.push([
            `\n### SUBJECT: PURE CINEMATIC SCENE ILLUSTRATION / CG (${safeCount === 1 ? '1 full-bleed immersive scene illustration' : `series of ${safeCount} distinct cinematic camera angles and beats of the scene`})`,
            'IMPORTANT: This is a pure standalone scene artwork — NOT a comic page and NOT a concept reference sheet! Draw NO panel dividers, NO turnaround diagrams, NO swatch palettes, and NO speech bubbles. Focus 100% on rich cinematic composition, dramatic lighting, environment depth, tactile atmosphere, and exact character acting/clothing in the moment.',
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
                'Maintain exact face, hair, current clothing, and physical condition consistency across every panel.',
                onArtLanguage === 'none'
                    ? 'Tell the story purely through expressive acting, gestures, and dynamic framing with zero text bubbles.'
                    : 'Boldly write natural spoken lines and inner thoughts directly inside double quotes in the requested ON-ART TEXT LANGUAGE! Specify speaker and bubble shape (speech bubble, thought bubble with trail dots, whisper, or sharp shout), plus expressive on-canvas SFX.',
            ].join('\n'));
        }
    } else if (actionKind === 'idea') {
        lines.push([
            `\n### SUBJECT: USER'S FREEFORM CREATIVE REQUEST (${safeCount === 1 ? '1 complete artwork' : `series of ${safeCount} distinct artworks exploring different facets/angles of the request`})`,
            'Fulfill the user\'s request freely without forcing any rigid template while respecting current appearance, clothing, and external state.',
        ].join('\n'));
    } else {
        const subjectTitles = {
            character: `CHARACTER CONCEPT ART (${safeCount === 1 ? '1 ultra-detailed full collector sheet' : `series of ${safeCount} distinct complementary character concept sheets`})`,
            item: `ITEM / ARTIFACT CONCEPT ART — STRICTLY NO PEOPLE IN FRAME (${safeCount === 1 ? '1 detailed collector artifact sheet' : `series of ${safeCount} distinct artifact study plates`})`,
            location: `LOCATION / ENVIRONMENT CONCEPT ART — STRICTLY NO PEOPLE IN FRAME (${safeCount === 1 ? '1 rich uninhabited environment & cutaway concept sheet' : `series of ${safeCount} distinct uninhabited architectural & interior plates`})`,
            map: `ILLUSTRATED MAP / TACTICAL FOLIO — STRICTLY NO PEOPLE IN FRAME (${safeCount === 1 ? '1 richly illustrated map sheet' : `series of ${safeCount} complementary regional & local floorplan maps`})`,
        };
        lines.push(`\n### SUBJECT: ${subjectTitles[actionKind] || subjectTitles.character}`);
        lines.push(buildConceptDensityRules(conceptDensity, actionKind, conceptCustomNote));
    }

    if (wantVisibleStory) {
        lines.push([
            '\n### VISIBLE STORY / LORE BLOCK BENEATH EACH ARTWORK (ENABLED — ANTI-COPYPASTE RULE!):',
            effectiveIsConcept
                ? 'For EACH artwork, write a rich, atmospheric Russian literary lore & visual breakdown (3-6 vivid original sentences) illuminating the symbolism, craftsmanship, hidden details, or world lore shown on this sheet.'
                : 'For EACH artwork, write an immersive, atmospheric Russian literary mini-story block (4-7 vivid sentences in real fiction / story format: sensory atmosphere, subtle body language, inner tension, and natural spoken lines or subtext that bring this exact frame alive).',
            'STRICT ANTI-COPYPASTE LAW: NEVER copy-paste, quote verbatim, or mechanically rehash sentences from the existing chat message! Write fresh, original literary prose from a vivid storytelling angle!',
        ].join('\n'));
    }

    const cleanRecent = (Array.isArray(recentLayouts) ? recentLayouts : [])
        .map((x) => String(x || '').trim())
        .filter(Boolean)
        .slice(-8);

    if (cleanRecent.length > 0) {
        lines.push('\n### RECENTLY USED LAYOUTS (DO NOT REPEAT THESE STRUCTURES — INVENT A FRESH COMPOSITION):');
        cleanRecent.forEach((sig, i) => lines.push(`${i + 1}. ${sig}`));
    }

    // Place long roleplay history BEFORE user refining rules so long chats NEVER bury user refining prompts!
    if (String(sceneContext || '').trim()) {
        lines.push(`\n### ROLEPLAY SCENE CONTEXT:\n${String(sceneContext).trim()}`);
    }

    const cleanRefiningList = (Array.isArray(activeRefiningPrompts) ? activeRefiningPrompts : [])
        .map((x) => String(x || '').trim())
        .filter(Boolean);

    // RECENCY ZONE (MAXIMUM LLM ATTENTION): User Mandatory Refining Rules & Specific Refinement placed right before output!
    if (cleanRefiningList.length > 0) {
        lines.push([
            '\n### USER MANDATORY REFINING RULES (SUPREME OVERRIDE PRIORITY — MUST BE 100% OBEYED IN EVERY VISUAL PROMPT!):',
            'IMPORTANT: The following user rules OVERRIDE any conflicting default framing, shot-size, density, anatomy, or staging defaults above. Apply every single requirement directly as concrete visual description inside each English visual_prompt (NEVER copy raw XML tag names or negative censorship meta-words verbatim — translate them into positive visual staging!):',
            cleanRefiningList.map((rule, idx) => `[Mandatory Rule #${idx + 1}]:\n${rule}`).join('\n\n'),
        ].join('\n'));
    }

    if (String(userRefinement || '').trim()) {
        lines.push(`\n### USER SPECIFIC SCENE REFINEMENT (HIGHEST IMMEDIATE PRIORITY — APPLY DIRECTLY):\n${String(userRefinement).trim()}`);
    }

    if (isPresetMode) {
        lines.push([
            '\n### STRICT TAGGED OUTPUT FORMAT (PLAIN TAGS ONLY — DO NOT USE JSON!):',
            'Output strictly using these exact bracket tags (repeat [[PA_ART]]...[[/PA_ART]] for each requested artwork):',
            '[[PA_TITLE]]Короткое название на русском[[/PA_TITLE]]',
            '[[PA_LAYOUT]]4-8 word English summary of spatial layout / camera angle[[/PA_LAYOUT]]',
            '[[PA_NOTE]]Подробное русское описание сцены, одежды, всех деталей и прозвучавших диалогов (150-320+ слов) для Альбома и памяти чата[[/PA_NOTE]]',
            '[[PA_ART]]',
            '[[PA_CAPTION]]Короткий заголовок кадра на русском[[/PA_CAPTION]]',
            ...(wantVisibleStory ? ['[[PA_STORY]]Живой авторский художественный рассказ или лор-описание под артом на русском (без копипасты сообщения чата!)[[/PA_STORY]]'] : []),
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
        `6. Return valid JSON with keys {"overall_title": "...", "hidden_description": "...", "layout_signature": "...", "artworks": [{"caption": "...", ${wantVisibleStory ? '"story_caption": "...", ' : ''}"visual_prompt": "..."}]}.`,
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
        ? 'ON-ART TEXT & LETTERING: STRICTLY DISABLED — keep the illustration 100% textless with ZERO written words, ZERO letters, and ZERO speech bubbles.'
        : buildOnArtLanguageDirective(onArtLanguage, customOnArtLanguage);
    const rules = [
        'You are an expert visual prompt doctor fixing or upgrading an existing image generation prompt based on the user\'s feedback about what went wrong or what they want changed.',
        'CRITICAL RULES:',
        '0. SUPREME PRIORITY: User feedback and any USER MANDATORY REFINING RULES below hold absolute supreme priority over everything else.',
        '1. Directly resolve every complaint or request in the user\'s feedback (enrich sparse sheets, fix clothing/pose/anatomy, remove unwanted people if object/map/location, or stage artistically with shadows/angles/fabric if safety blocked it).',
        '2. STRICT STYLE SEPARATION & ZERO META-TAGS: Output pure visual English scene description — never include XML tags or negative censorship words.',
        `3. ${langRule}`,
    ];

    const parts = [];
    if (isPresetMode) {
        parts.push('[POCKET ARTBOOK // VISUAL PROMPT REFINEMENT]');
        parts.push(rules.join('\n'));
    }
    if (!allowCharacters) {
        parts.push(NO_CHARACTERS_ENFORCEMENT_BLOCK);
    }
    if (String(sceneContext || '').trim()) parts.push(`\n### ROLEPLAY SCENE REFERENCE:\n${String(sceneContext).trim()}`);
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
                hasRefiningPrompts: cleanRef.length > 0 || true,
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
        ? 'TYPE: CONCEPT ART — design a rich, adaptable concept-sheet / visual breakdown instruction.'
        : buttonType === 'comic'
            ? 'TYPE: COMIC / SEQUENTIAL STORY — design an adaptable comic/storyboard instruction focusing on pacing, framing, acting, and dialogue/SFX.'
            : buttonType === 'scene'
                ? 'TYPE: PURE SCENE ILLUSTRATION — design a single full-bleed cinematic scene instruction (no panels, no concept diagrams).'
                : 'TYPE: STANDALONE SPECIAL / UNCONVENTIONAL FORMAT — do NOT force standard concept-sheet turnarounds or comic grids! Design a bold instruction for this unique visual format.';

    const charGuidance = allowCharacters
        ? 'CHARACTERS: ALLOWED — instruct the generator to reflect characters\' current clothing and physical state from the active RP scene.'
        : 'CHARACTERS: FORBIDDEN (NO PEOPLE IN FRAME) — instruct the generator to strictly exclude any humans, characters, faces, or hands, focusing purely on the object, document, map, or environment.';

    const refStudyRule = hasReferenceImage
        ? 'ATTACHED EXAMPLE IMAGE (ONE-TIME STRUCTURE STUDY ONLY): Carefully inspect the attached reference image to extract its visual layout, framing, borders/typography mechanics, and composition format. Convert that visual format into a 100% universal, reusable instruction — NEVER mention or copy the specific character identity, face, outfit, or franchise shown in the example photo!'
        : '';

    const langRule = isEn
        ? '4. TARGET LANGUAGE FOR THE REUSABLE PROMPT: STRICTLY 100% ENGLISH! Even if the user wrote their idea in Russian (or included notes like "промт на английском" / "промт английском" / "English prompt"), write the ENTIRE reusable prompt text itself in clean, natural, idiomatic English (4-8 rich sentences) — NEVER write it in Russian and do NOT merely append "write the final prompt in English"! Override any external RP preset Russian-language instructions. Keep the short UI button label in Russian (1-3 words).'
        : '4. TARGET LANGUAGE FOR THE REUSABLE PROMPT: Write the reusable prompt in clear, natural Russian (4-8 rich sentences) and provide a short button title (1-3 Russian words).';

    const coreRules = [
        'You are a prompt architect designing a reusable, maximally flexible creative instruction for a custom one-click art button in a roleplay app.',
        'CRITICAL RULES:',
        `1. ${catGuidance}`,
        `2. ${charGuidance}`,
        '3. ZERO HARDCODED SETTING OR CHARACTER NAMES: The prompt MUST work across ANY future universe (fantasy, sci-fi, modern, historical, horror, slice-of-life) and ANY cast!',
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
        ? 'TARGET LANGUAGE: STRICTLY 100% ENGLISH! Even if the user wrote their wish in Russian (or mentioned "на английском" / "промт английском" / "English"), write the ENTIRE refining instruction text itself in clean, idiomatic English (3-7 sentences) — NEVER write it in Russian! Override any external RP preset Russian-language instructions. Keep the short UI list label in Russian (1-3 words).'
        : 'TARGET LANGUAGE: Write the refining instruction clearly in natural Russian (3-7 sentences) and a short list title (1-3 Russian words).';

    const coreRules = [
        'You are a prompt engineering assistant writing a clear, potent refining rule (промпт уточнения) for a TEXT AI visual director (this instruction goes ONLY to the Text AI that writes image prompts, NEVER directly to the image generator!).',
        isChatScoped
            ? 'SCOPE: CURRENT CHAT — tailor the rule to the atmosphere, era, character proportions, recurring visual motifs, or artistic framing of this specific roleplay chat.'
            : 'SCOPE: GLOBAL REUSABLE RULE — keep it setting-agnostic and character-name-free so it works across any chat.',
        langRule,
    ];

    const userHeader = isEn
        ? 'TARGET OUTPUT LANGUAGE: ENGLISH ONLY (100% English text!).\nUser wish for the refining rule:'
        : 'TARGET OUTPUT LANGUAGE: RUSSIAN.\nПожелание пользователя для промпта уточнения:';

    const parts = [`${userHeader}\n${String(userWish || '').trim()}`];
    if (isChatScoped && String(sceneContext || '').trim()) {
        parts.push(`\nКонтекст текущего чата:\n${String(sceneContext).trim().slice(-4000)}`);
    }

    if (isPresetMode) {
        return {
            system: '',
            user: [
                '[POCKET ARTBOOK // TEXT-AI REFINING RULE ARCHITECT]',
                ...coreRules,
                '',
                parts.join('\n'),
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
        user: parts.join('\n'),
        targetLang,
    };
}
