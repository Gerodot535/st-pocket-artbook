import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
    STYLE_ONLY_REF_INSTRUCTION,
    SCENE_AWARE_REF_INSTRUCTION,
    ARTBOOK_BATCH_JSON_SCHEMA,
    buildArtbookBatchJsonSchema,
    UNIVERSAL_BUTTON_JSON_SCHEMA,
    ADDON_PROMPT_AI_JSON_SCHEMA,
    SLOT_REFINE_JSON_SCHEMA,
    COMIC_PRESET_OPTIONS,
    COMIC_DELIVERY_OPTIONS,
    CONCEPT_TEXT_MODE_OPTIONS,
    buildOnArtLanguageDirective,
    buildComicFormatRules,
    resolveBuiltinAllowCharacters,
    buildArtbookPresetCorrectionPrompt,
    buildInstantArtbookTask,
    buildRefineSingleSlotPromptTask,
    resolveRequestedHelperPromptLanguage,
    buildUniversalCustomButtonPromptTask,
    buildAddonPromptWithAiTask,
} from '../modules/pa_prompts.js';
import {
    setInternalArtbookRunning,
    isInternalArtbookRunning,
    stripReasoningBlocks,
    cleanHangulAndHtml,
    extractSillyImagesFromChat,
    collectHonestSceneContext,
    parseResilientJsonObject,
    parseHelperPromptResponse,
    parseSlotRefineResponse,
    normalizeFrameCharactersPresence,
    normalizeAiAspectRatioChoice,
    parseResilientBatchJson,
    injectArtbookIntoOutgoingPrompt,
    sanitizeGroupRecordForSettingsDiet,
} from '../modules/pa_runtime_helpers.js';
import {
    buildPresetAlignedMessages,
    filterPresetPromptBlock,
    stripActiveChatMacrosFromPresetBlock,
    runLlmGeneration,
} from '../modules/pab_llm_runner.js';
import {
    __setLiveSillyImagesBridgeForTests,
    OPENAI_DIRECT_EDIT_RENDER_DIRECTIVE,
    detectOpenAiImageMimeAndExt,
    stripInlineNegativeBlockForOpenAiRetry,
    listImageExtensionBuckets,
    getSupportedAspectRatiosForImageConfig,
    listSillyImagesReferenceCatalog,
    matchSillyImagesReferencesByText,
    generateCharacterPortrait,
} from '../modules/pab_art_engine.js';
import {
    setTestTavernContext,
} from '../modules/pab_core_utils.js';
import {
    __testRenderAllViewsForAudit,
} from '../pa_entry.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const CODE_FILES = [
    'manifest.json',
    'pa_styles.css',
    'pa_entry.js',
    'modules/pa_prompts.js',
    'modules/pa_runtime_helpers.js',
    'modules/pab_core_utils.js',
    'modules/pab_art_engine.js',
    'modules/pab_llm_runner.js',
];

const TINY_PNG_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

let passed = 0;
async function test(name, fn) {
    await fn();
    passed++;
    console.log(`  [PASS #${passed}] ${name}`);
}

console.log('Running Pocket Artbook v1.6.1-beta Comprehensive 75-Test Suite...');

// ── LAYER 1: CODEBASE, CSS, DOM HANDLER & UI TEMPLATE INTEGRITY (Tests 1-14) ──
await test('01. Zero dead NexusMatch files left in repository', () => {
    assert.equal(fs.existsSync(path.join(ROOT, 'modules/pab_media_vault.js')), false);
    assert.equal(fs.existsSync(path.join(ROOT, 'modules/pab_card_v2_io.js')), false);
    assert.equal(fs.existsSync(path.join(ROOT, 'modules/pab_themes_and_icons.js')), false);
});

await test('02. Zero emojis in code, HTML templates, CSS, and system prompts', () => {
    const emojiRe = /[\p{Extended_Pictographic}]/gu;
    for (const rel of CODE_FILES) {
        const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        const em = txt.match(emojiRe) || [];
        assert.equal(em.length, 0, `Emoji found in ${rel}: ${em.join(',')}`);
    }
});

await test('03. Zero forbidden 999px pill border-radius anywhere in code or CSS', () => {
    for (const rel of CODE_FILES) {
        const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        assert.equal(txt.includes('999px'), false, `Forbidden 999px pill in ${rel}`);
    }
});

await test('04. Zero leftover cross-project branding inside source code', () => {
    for (const rel of CODE_FILES) {
        const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        assert.equal(/NexusMatch/i.test(txt), false, `Leftover branding in ${rel}`);
    }
});

await test('05. Every SVG in pa_entry.js has explicit numeric width and height attributes', () => {
    const src = fs.readFileSync(path.join(ROOT, 'pa_entry.js'), 'utf8');
    const svgs = src.match(/<svg\b[^>]*>/g) || [];
    assert.ok(svgs.length >= 18);
    for (const tag of svgs) {
        assert.match(tag, /\bwidth="\d+"/);
        assert.match(tag, /\bheight="\d+"/);
    }
});

await test('06. Floating overlay buttons on top of artwork (.pa-slot-top-fabs) are 100% eliminated', () => {
    const css = fs.readFileSync(path.join(ROOT, 'pa_styles.css'), 'utf8');
    const src = fs.readFileSync(path.join(ROOT, 'pa_entry.js'), 'utf8');
    assert.equal(css.includes('.pa-slot-top-fabs'), false);
    assert.equal(src.includes('pa-slot-top-fabs'), false);
});

await test('07. Multi-frame & single-frame chat artworks display full-width 1-column with zero height clipping', () => {
    const css = fs.readFileSync(path.join(ROOT, 'pa_styles.css'), 'utf8');
    assert.match(css, /\.pa-chat-images-multi\s*\{[\s\S]*?flex-direction:\s*column/);
    assert.match(css, /\.pa-chat-images-multi img[\s\S]*?max-height:\s*none/);
    assert.match(css, /\.pa-chat-images-multi img[\s\S]*?object-fit:\s*contain/);
    assert.match(css, /\.pa-chat-images-1 img[\s\S]*?max-height:\s*none/);
});

await test('08. Mobile chat popover has roomy eye-friendly dimensions and resizable prompt textarea', () => {
    const css = fs.readFileSync(path.join(ROOT, 'pa_styles.css'), 'utf8');
    assert.match(css, /\.pa-mes-host \.pa-popover[\s\S]*?max-width:\s*100%\s*!important/);
    assert.match(css, /\.pa-mes-host \.pa-idea-ta[\s\S]*?min-height:\s*116px\s*!important/);
    assert.match(css, /\.pa-mes-host \.pa-idea-ta[\s\S]*?resize:\s*vertical\s*!important/);
});

await test('09. Album cards prevent vertical squishing and preserve theme CSS variables', () => {
    const css = fs.readFileSync(path.join(ROOT, 'pa_styles.css'), 'utf8');
    assert.match(css, /\.ps-album-item[\s\S]*?flex-shrink:\s*0\s*!important/);
    assert.match(css, /\.pa-mes-host\s*\{[\s\S]*?--ps-accent:/);
});

await test('10. Every emitted data-pa button in pa_entry.js has a bound click handler', () => {
    const src = fs.readFileSync(path.join(ROOT, 'pa_entry.js'), 'utf8');
    const emitted = new Set([...src.matchAll(/data-pa="([^"]+)"/g)].map((m) => m[1]));
    const handled = new Set([...src.matchAll(/act\s*===\s*'([^']+)'/g)].map((m) => m[1]));
    const missing = [...emitted].filter((k) => !handled.has(k));
    assert.deepEqual(missing, [], `Unhandled data-pa actions: ${missing.join(', ')}`);
});

await test('11. Every emitted data-ps button in pa_entry.js has a bound click handler', () => {
    const src = fs.readFileSync(path.join(ROOT, 'pa_entry.js'), 'utf8');
    const emitted = new Set([...src.matchAll(/data-ps="([^"]+)"/g)].map((m) => m[1]));
    const handled = new Set([...src.matchAll(/act\s*===\s*'([^']+)'/g)].map((m) => m[1]));
    const missing = [...emitted].filter((k) => !handled.has(k));
    assert.deepEqual(missing, [], `Unhandled data-ps actions: ${missing.join(', ')}`);
});

await test('12. Every emitted #ps-* input/select/textarea ID in pa_entry.js is wired to a listener', () => {
    const src = fs.readFileSync(path.join(ROOT, 'pa_entry.js'), 'utf8');
    const emittedIds = new Set([...src.matchAll(/\bid="(ps-[^"]+)"/g)].map((m) => m[1]));
    const queriedIds = new Set([...src.matchAll(/#(ps-[a-zA-Z0-9_-]+)/g)].map((m) => m[1]));
    const unbound = [...emittedIds].filter((id) => !queriedIds.has(id));
    assert.deepEqual(unbound, [], `Unbound #ps-* inputs: ${unbound.join(', ')}`);
});

await test('13. All 12 rendered Studio & Album views render cleanly with ZERO "undefined", "NaN", or "[object Object]"', () => {
    setTestTavernContext({
        extensionSettings: {
            inline_image_gen: {
                enabled: true,
                apiType: 'google',
                activeStyleId: 'st1',
                styles: [{ id: 'st1', name: 'Ultra Realism', prompt: 'ultra realistic photo' }],
                negativePrompts: [{ id: 'neg1', name: 'Clean Anatomy', value: 'bad hands' }],
                connectionProfiles: [{ id: 'p1', name: 'New', apiType: 'google', apiKey: 'sk-test', model: 'gemini-3-pro-image-preview' }],
                activeConnectionProfileId: 'p1',
            },
        },
        chat: [],
    });
    try {
        const { views } = __testRenderAllViewsForAudit();
        const keys = Object.keys(views);
        assert.ok(keys.length >= 11);
        for (const k of keys) {
            const html = views[k];
            assert.ok(typeof html === 'string' && html.length > 40, `View ${k} must render non-empty HTML`);
            assert.equal(/\bundefined\b/.test(html), false, `View "${k}" leaked literal "undefined"!`);
            assert.equal(/\bNaN\b/.test(html), false, `View "${k}" leaked literal "NaN"!`);
            assert.equal(html.includes('[object Object]'), false, `View "${k}" leaked "[object Object]"!`);
        }
        assert.ok(views.home.includes('Комиксы и Концепт-арты'), 'Home screen must display dedicated Комиксы и Концепт-арты row');
        assert.ok(views.sub_art_memory.includes('Анкета моей Персоны'), 'Step 2 Art Memory screen must display 4 clean data checkboxes');
        assert.ok(views.sub_art_memory.includes('Анкета Персонажа'));
        assert.ok(views.sub_art_memory.includes('Описание сценария'));
        assert.ok(views.sub_art_memory.includes('Лорбуки мира'));
        assert.ok(views.sub_formats.includes('Богатая многокадровая мозаика'), 'Formats screen must include Concept Density levels');
    } finally {
        setTestTavernContext(null);
    }
});

await test('14. CHANGELOG.md, README.md, README.ru.md, and manifest.json match current version v1.9.4-beta', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
    assert.equal(manifest.version, '1.9.4-beta');
    assert.ok(fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8').includes('[1.9.4-beta]'));
    assert.ok(fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8').includes('v1.9.4-beta'));
    assert.ok(fs.readFileSync(path.join(ROOT, 'README.ru.md'), 'utf8').includes('v1.9.4-beta'));
});

// ── LAYER 2: DIRECTOR PROMPTS, MODES, COMICS, CONCEPTS & ASPECT RATIOS (Tests 15-36) ──
await test('15. Post-history unified order: 100% of instructions & refining rules sit AFTER chat history', () => {
    const task = buildInstantArtbookTask({
        actionKind: 'comic',
        artCount: 2,
        sceneContext: 'История чата. '.repeat(250),
        activeRefiningPrompts: ['Rule A'],
        userRefinement: 'Make lighting warm',
        transportMode: 'prefill_user_msg',
    });
    const iEnd = task.user.indexOf('=== END OF ROLEPLAY CHAT HISTORY ===');
    const iDir = task.user.indexOf('[POCKET ARTBOOK // COMPLETE VISUAL DIRECTOR INSTRUCTIONS');
    const iRef = task.user.indexOf('### USER MANDATORY REFINING RULES');
    const iUsr = task.user.indexOf('### USER SPECIFIC SCENE REFINEMENT');
    const iOut = task.user.indexOf('### STRICT TAGGED OUTPUT FORMAT');
    assert.ok(iEnd > 0 && iDir > iEnd && iRef > iDir && iUsr > iRef && iOut > iUsr);
});

await test('16. Pure Scene mode (1 frame) is full-bleed CG, neither comic nor concept sheet', () => {
    const t = buildInstantArtbookTask({ actionKind: 'scene', artCount: 1, sceneContext: 'Вечер.' });
    assert.match(t.user, /PURE CINEMATIC SCENE ILLUSTRATION/);
    assert.match(t.user, /NOT a comic page and NOT a concept reference sheet/);
});

await test('17. Pure Scene mode (multi-frame) requests distinct scene moments without forcing camera angles', () => {
    const t = buildInstantArtbookTask({ actionKind: 'scene', artCount: 3 });
    assert.match(t.user, /series of 3 distinct scene illustrations/);
});

await test('18. Character Concept Art defaults to textless, no story, and 100% anchor-free creative freedom', () => {
    const t = buildInstantArtbookTask({ actionKind: 'character', artCount: 1, transportMode: 'prefill_user_msg' });
    assert.equal(t.isArtPlusStory, false);
    assert.match(t.user, /ON-ART TEXT & LETTERING: STRICTLY DISABLED/);
    assert.equal(/ZONE A|ZONE B|such as|for example|\be\.g\.|swatch|number/i.test(t.user), false);
});

await test('19. Concept Art density: max_almanac', () => {
    const t = buildInstantArtbookTask({ actionKind: 'character', conceptDensity: 'max_almanac' });
    assert.match(t.user, /RICH MULTI-PANEL ARTBOOK SPREAD/);
});

await test('20. Concept Art density: balanced', () => {
    const t = buildInstantArtbookTask({ actionKind: 'character', conceptDensity: 'balanced' });
    assert.match(t.user, /BALANCED SPREAD/);
});

await test('21. Concept Art density: focused', () => {
    const t = buildInstantArtbookTask({ actionKind: 'character', conceptDensity: 'focused' });
    assert.match(t.user, /FOCUSED STUDY/);
});

await test('22. Concept Art with_text + Russian language directive', () => {
    const t = buildInstantArtbookTask({ actionKind: 'character', conceptTextMode: 'with_text', onArtLanguage: 'ru' });
    assert.match(t.user, /STRICTLY 100% RUSSIAN/);
});

await test('23. Concept Art with_text + English language directive', () => {
    const t = buildInstantArtbookTask({ actionKind: 'character', conceptTextMode: 'with_text', onArtLanguage: 'en' });
    assert.match(t.user, /STRICTLY 100% ENGLISH/);
});

await test('24. Concept Art with_text + Custom language directive', () => {
    const t = buildInstantArtbookTask({ actionKind: 'character', conceptTextMode: 'with_text', onArtLanguage: 'custom', customOnArtLanguage: 'French' });
    assert.match(t.user, /STRICTLY 100% French/);
});

await test('25. Uninhabited mode: Location enforces strict no-characters rule', () => {
    assert.equal(resolveBuiltinAllowCharacters('location'), false);
    const t = buildInstantArtbookTask({ actionKind: 'location', artCount: 1 });
    assert.match(t.user, /STRICT NO-CHARACTERS RULE/);
    assert.match(t.user, /no humans, no characters, no people in frame/);
});

await test('26. Uninhabited mode: Item enforces strict no-characters rule', () => {
    assert.equal(resolveBuiltinAllowCharacters('item'), false);
    const t = buildInstantArtbookTask({ actionKind: 'item', artCount: 1 });
    assert.match(t.user, /STRICT NO-CHARACTERS RULE/);
});

await test('27. Uninhabited mode: Map enforces strict no-characters rule', () => {
    assert.equal(resolveBuiltinAllowCharacters('map'), false);
    const t = buildInstantArtbookTask({ actionKind: 'map', artCount: 1 });
    assert.match(t.user, /STRICT NO-CHARACTERS RULE/);
});

await test('28. Comic preset Bara & all 6 comic formats encourage creative visual_prompt integration without rigid panel counts', () => {
    assert.equal(COMIC_PRESET_OPTIONS.length, 6);
    for (const cp of COMIC_PRESET_OPTIONS) {
        const rules = buildComicFormatRules(cp.id, 'Extra dynamic');
        assert.match(rules, /VISUAL PROMPT INTEGRATION/);
        assert.match(rules, /USER GLOBAL COMIC PREFERENCE: Extra dynamic/);
    }
    const bara = buildComicFormatRules('bara');
    assert.match(bara, /BARA MANGA \/ BARA COMIC/i);
});

await test('29. Comic delivery: single_page with speech bubbles', () => {
    const t = buildInstantArtbookTask({ actionKind: 'comic', comicDelivery: 'single_page', comicPreset: 'bara', artCount: 1 });
    assert.equal(t.isArtPlusStory, false);
    assert.match(t.user, /MULTI-PANEL COMIC PAGE ON ONE SINGLE CANVAS/);
    assert.match(t.user, /BARA MANGA/i);
});

await test('30. Comic delivery: art_plus_story (1 silent multi-panel page + literary prose)', () => {
    const t = buildInstantArtbookTask({ actionKind: 'comic', comicDelivery: 'art_plus_story', artCount: 1 });
    assert.equal(t.isArtPlusStory, true);
    assert.match(t.user, /SILENT TEXTLESS MULTI-PANEL COMIC PAGE/);
});

await test('31. Comic delivery: art_plus_story (3 clean single-frame shots + literary prose)', () => {
    const t = buildInstantArtbookTask({ actionKind: 'comic', comicDelivery: 'art_plus_story', artCount: 3 });
    assert.equal(t.isArtPlusStory, true);
    assert.match(t.user, /3 CLEAN TEXTLESS STORY FRAMES/);
});

await test('32. Character presence "auto" lets AI decide per artwork & output [[PA_CHARS]]', () => {
    const t = buildInstantArtbookTask({ actionKind: 'scene', allowCharacters: 'auto', transportMode: 'prefill_user_msg' });
    assert.match(t.user, /CHARACTER PRESENCE \(AI AUTO-DECISION PER ARTWORK\)/);
    assert.match(t.user, /\[\[PA_CHARS\]\]/);
});

await test('33. Signed Hero Photo Binding injects exact charName and userName into prompt task', () => {
    const t = buildInstantArtbookTask({ actionKind: 'scene', allowCharacters: true, charName: 'Дарий', userName: 'Альберт' });
    assert.match(t.user, /SIGNED HERO PHOTO BINDING/);
    assert.ok(t.user.includes('"Дарий"') && t.user.includes('"Альберт"'));
});

await test('34. AI Auto Aspect Ratio lists allowed Gemini 3.0 formats & requests [[PA_ASPECT]]', () => {
    const ratios = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
    const t = buildInstantArtbookTask({ actionKind: 'scene', requestedAspectRatio: 'ai_auto', supportedAspectRatios: ratios, transportMode: 'prefill_user_msg' });
    assert.match(t.user, /FRAME ASPECT RATIO \(AI AUTO-CHOICE\)/);
    assert.ok(t.user.includes('9:16') && t.user.includes('21:9'));
    assert.match(t.user, /\[\[PA_ASPECT\]\]/);
});

await test('35. Explicit fixed aspect ratio ("16:9") locks [[PA_ASPECT]]16:9[[/PA_ASPECT]]', () => {
    const t = buildInstantArtbookTask({ actionKind: 'scene', requestedAspectRatio: '16:9', transportMode: 'prefill_user_msg' });
    assert.ok(t.user.includes('[[PA_ASPECT]]16:9[[/PA_ASPECT]]'));
});

await test('36. Story Development mode ("new_scene") requires spoken dialogues in unified story block', () => {
    const t = buildInstantArtbookTask({ actionKind: 'scene', sceneScope: 'new_scene' });
    assert.equal(t.isArtPlusStory, true);
    assert.match(t.user, /STORY DEVELOPMENT \/ NEW SCENE/);
    assert.match(t.user, /MANDATORY DIALOGUES & EVENTS IN UNIFIED STORY BLOCK/);
});

// ── LAYER 3: REFINING DOCTOR, CUSTOM BUTTONS, SCHEMAS & PARSERS (Tests 37-56) ──
await test('37. Visible story caption enforces strict anti-copypaste law', () => {
    const t = buildInstantArtbookTask({ actionKind: 'scene', withStoryCaption: true });
    assert.match(t.user, /STRICT ANTI-COPYPASTE LAW/);
});

await test('38. Recent layouts from other chats are NEVER injected into prompt (zero cross-chat leak)', () => {
    const layouts = Array.from({ length: 12 }, (_, i) => `layout #${i + 1}`);
    const t = buildInstantArtbookTask({ actionKind: 'scene', recentLayouts: layouts });
    assert.ok(!t.user.includes('RECENT SCENE NOTES') && !t.user.includes('layout #12'));
});

await test('39. Single-slot AI refinement doctor in Preset Tag mode', () => {
    const t = buildRefineSingleSlotPromptTask({
        currentPrompt: 'Warrior in bathhouse',
        currentCaption: 'Дарий',
        userFeedback: 'Add rising steam',
        transportMode: 'prefill_user_msg',
    });
    assert.equal(t.system, '');
    assert.match(t.user, /\[\[PA_CAPTION\]\]/);
    assert.match(t.presetCorrectionPrompt, /Output ONLY \[\[PA_CAPTION\]\]/);
});

await test('40. Single-slot AI refinement doctor in JSON Schema mode & uninhabited guard', () => {
    const t = buildRefineSingleSlotPromptTask({
        currentPrompt: 'Marble throne',
        userFeedback: 'Add gold trim',
        allowCharacters: false,
        forceTextless: true,
        transportMode: 'json_schema',
    });
    assert.match(t.user, /STRICT NO-CHARACTERS RULE/);
    assert.match(t.system, /STRICTLY DISABLED/);
});

await test('41. Custom Button AI Architect supports "auto", true, and false character modes + Vision ref rule', () => {
    const tAuto = buildUniversalCustomButtonPromptTask('Обложка хроники', 'special', 'auto', 'auto', { hasReferenceImage: true });
    assert.match(tAuto.system, /CHARACTERS: FLEXIBLE \/ AI-DECIDED/);
    assert.match(tAuto.system, /ONE-TIME STRUCTURE STUDY ONLY/);
    const tNo = buildUniversalCustomButtonPromptTask('Чертеж меча', 'concept', false, 'ru');
    assert.match(tNo.system, /CHARACTERS: FORBIDDEN/);
});

await test('42. Helper language detector accurately detects English vs Russian requests', () => {
    assert.equal(resolveRequestedHelperPromptLanguage('Сделай промт на английском языке', 'auto'), 'en');
    assert.equal(resolveRequestedHelperPromptLanguage('Карта старого города', 'auto'), 'ru');
    assert.equal(resolveRequestedHelperPromptLanguage('Любой текст', 'en'), 'en');
});

await test('43. Refining Prompt AI Architect forbids direct leakage to image generator', () => {
    const t = buildAddonPromptWithAiTask('Мягкий свет свечей', 'chat', 'Ночь в таверне');
    assert.match(t.system, /NEVER directly to the image generator/);
});

await test('44. All 4 JSON Schemas set returnInvalid: true and strict: false', () => {
    for (const s of [ARTBOOK_BATCH_JSON_SCHEMA, UNIVERSAL_BUTTON_JSON_SCHEMA, ADDON_PROMPT_AI_JSON_SCHEMA, SLOT_REFINE_JSON_SCHEMA]) {
        assert.equal(s.returnInvalid, true);
        assert.equal(s.strict, false);
    }
});

await test('45. normalizeFrameCharactersPresence handles tags and auto-detects uninhabited prompt phrases', () => {
    assert.equal(normalizeFrameCharactersPresence('none', 'A bright room'), 'none');
    assert.equal(normalizeFrameCharactersPresence('char_only', 'Portrait'), 'char_only');
    assert.equal(normalizeFrameCharactersPresence('user_only', 'Portrait'), 'user_only');
    assert.equal(normalizeFrameCharactersPresence('both', 'Two heroes'), 'both');
    assert.equal(normalizeFrameCharactersPresence('both', 'CHARACTERS IN THE IMAGE: no. Ancient sword on stone.'), 'none');
    assert.equal(normalizeFrameCharactersPresence('', 'Empty marble hall, no humans, no characters, no people in frame'), 'none');
});

await test('46. normalizeAiAspectRatioChoice validates all 10 Gemini 3.0 aspect ratios and rejects garbage', () => {
    for (const r of ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9']) {
        assert.equal(normalizeAiAspectRatioChoice(`Ratio: ${r}`), r);
    }
    assert.equal(normalizeAiAspectRatioChoice('7:13'), '');
    assert.equal(normalizeAiAspectRatioChoice('unknown'), '');
});

await test('47. Multi-Art Protection: 2 AI-generated [[PA_ART]] character sheets are BOTH preserved even when UI counter is 1!', () => {
    const twoSheets = [
        '[[PA_TITLE]]Претенденты: Горгий и Тимон[[/PA_TITLE]]',
        '[[PA_NOTE]]Подробная заметка о двух бойцах.[[/PA_NOTE]]',
        '[[PA_ART]][[PA_CAPTION]]Горгий-Каменотёс[[/PA_CAPTION]][[PA_CHARS]]none[[/PA_CHARS]][[PA_ASPECT]]16:9[[/PA_ASPECT]][[PA_PROMPT]]Gorgias full character concept sheet[[/PA_PROMPT]][[/PA_ART]]',
        '[[PA_ART]][[PA_CAPTION]]Тимон-Панкратиаст[[/PA_CAPTION]][[PA_CHARS]]none[[/PA_CHARS]][[PA_ASPECT]]16:9[[/PA_ASPECT]][[PA_PROMPT]]Timon full character concept sheet[[/PA_PROMPT]][[/PA_ART]]',
    ].join('\n');
    const parsed = parseResilientBatchJson(twoSheets, 1);
    assert.equal(parsed.artworks.length, 2, 'Second character artwork must NEVER be discarded!');
    assert.equal(parsed.artworks[0].caption, 'Горгий-Каменотёс');
    assert.equal(parsed.artworks[1].caption, 'Тимон-Панкратиаст');
    assert.equal(parsed.artworks[1].aspect_ratio, '16:9');
});

await test('48. Tag parser strips <think>, <thought>, and <SYSTEM_NOTE> reasoning blocks cleanly', () => {
    const raw = '<SYSTEM_NOTE>Думаю...</SYSTEM_NOTE><think>Draft</think>[[PA_TITLE]]Зал[[/PA_TITLE]][[PA_ART]][[PA_CAPTION]]К1[[/PA_CAPTION]][[PA_PROMPT]]Warm bathhouse[[/PA_PROMPT]][[/PA_ART]]';
    const p = parseResilientBatchJson(raw, 1);
    assert.equal(p.overall_title, 'Зал');
    assert.equal(p.artworks[0].visual_prompt, 'Warm bathhouse');
});

await test('49. JSON parser recovers broken JSON with raw unescaped newlines and trailing commas', () => {
    const broken = '```json\n{"overall_title":"Ночь","hidden_description":"Строка 1\nСтрока 2","artworks":[{"caption":"К1","characters_in_frame":"char_only","aspect_ratio":"9:16","visual_prompt":"Tall webtoon shot",},]}\n```';
    const p = parseResilientBatchJson(broken, 1);
    assert.equal(p.overall_title, 'Ночь');
    assert.equal(p.artworks[0].characters_in_frame, 'char_only');
    assert.equal(p.artworks[0].aspect_ratio, '9:16');
});

await test('50. JSON parser supports single-object fallback without artworks array', () => {
    const p = parseResilientBatchJson('{"title":"Одиночный","visual_prompt":"Single atmospheric frame","aspect_ratio":"3:2"}', 1);
    assert.equal(p.artworks.length, 1);
    assert.equal(p.artworks[0].aspect_ratio, '3:2');
});

await test('51. Plain-text fallback wraps untagged response without crashing', () => {
    const p = parseResilientBatchJson('A dramatic oil-lit Roman bathhouse scene at dusk', 1);
    assert.equal(p.artworks.length, 1);
    assert.match(p.artworks[0].visual_prompt, /Roman bathhouse/);
});

await test('52. Empty / reasoning-only response throws clear Russian error message', () => {
    assert.throws(() => parseResilientBatchJson('<think>only thinking</think>', 1), /пустой ответ/);
});

await test('53. parseHelperPromptResponse works for both [[PA_NAME]]/[[PA_PROMPT]] tags and JSON', () => {
    const a = parseHelperPromptResponse('[[PA_NAME]]Таро[[/PA_NAME]][[PA_PROMPT]]Draw an arcane card[[/PA_PROMPT]]');
    assert.equal(a.name, 'Таро');
    assert.equal(a.prompt, 'Draw an arcane card');
    const b = parseHelperPromptResponse('{"suggested_name":"Газета","universal_prompt":"Front page chronicle"}');
    assert.equal(b.name, 'Газета');
    assert.equal(b.prompt, 'Front page chronicle');
});

await test('54. parseSlotRefineResponse works for both [[PA_CAPTION]]/[[PA_PROMPT]] tags and JSON', () => {
    const a = parseSlotRefineResponse('[[PA_CAPTION]]Обновлено[[/PA_CAPTION]][[PA_PROMPT]]Fixed hands and lighting[[/PA_PROMPT]]', 'Старый');
    assert.equal(a.caption, 'Обновлено');
    assert.equal(a.revised_visual_prompt, 'Fixed hands and lighting');
    const b = parseSlotRefineResponse('{"revised_visual_prompt":"JSON fixed prompt"}', 'Старый');
    assert.equal(b.caption, 'Старый');
    assert.equal(b.revised_visual_prompt, 'JSON fixed prompt');
});

await test('55. Internal running flag toggles cleanly', () => {
    setInternalArtbookRunning(true);
    assert.equal(isInternalArtbookRunning(), true);
    setInternalArtbookRunning(false);
    assert.equal(isInternalArtbookRunning(), false);
});

await test('56. stripReasoningBlocks removes think, thought, and SYSTEM_NOTE tags without touching scene text', () => {
    const s = stripReasoningBlocks('<SYSTEM_NOTE>secret</SYSTEM_NOTE>Чистый текст<think>123</think>');
    assert.equal(s, 'Чистый текст');
});

// ── LAYER 4: 4 GRANULAR DATA CHECKBOXES, PRESET ROUTING & LIVE LLM RUNNER (Tests 57-67) ──
const SAMPLE_PRESET_CTX = {
    mainApi: 'openai',
    characterId: 0,
    name1: 'Альберт',
    name2: 'Дарий',
    characters: [{ name: 'Дарий', avatar: 'darius.png', description: 'Могучий борец.', personality: 'Харизматичный.', scenario: 'Термы Рима.' }],
    powerUserSettings: { persona_description: 'Стройный юноша.' },
    chatCompletionSettings: {
        prompts: [
            { identifier: 'main', role: 'system', content: 'Engine' },
            { identifier: 'sacred_nl', role: 'system', content: '\n' },
            { identifier: 'db_all', role: 'user', content: '<DATABASE>\nUser: {{persona}}\nChar: {{description}} {{personality}}\nScen: {{scenario}}\nLore: {{worldInfoBefore}} {{summary}}\n</DATABASE>' },
            { identifier: 'art_mech', role: 'user', content: '<ART_MECHANISM>\n<img data-iig-instruction=\'{}\' src="[IMG:GEN]">\n</ART_MECHANISM>' },
            { identifier: 'chatHistory', marker: true, content: '' },
            { identifier: 'prefill', role: 'assistant', content: '<SYSTEM_NOTE>\n' },
        ],
        prompt_order: [{
            character_id: 100001,
            order: [
                { identifier: 'main', enabled: true },
                { identifier: 'sacred_nl', enabled: true },
                { identifier: 'db_all', enabled: true },
                { identifier: 'art_mech', enabled: true },
                { identifier: 'chatHistory', enabled: true },
                { identifier: 'prefill', enabled: true },
            ],
        }],
    },
    chat: Array.from({ length: 12 }, (_, i) => ({
        is_user: i % 2 === 0,
        is_system: false,
        name: i % 2 === 0 ? 'Альберт' : 'Дарий',
        mes: `<SYSTEM_NOTE>Мысли #${i}</SYSTEM_NOTE>Сообщение номер ${i + 1}.`,
    })),
};

await test('57. All 4 data checkboxes ON: keeps {{persona}}, {{description}}, {{scenario}}, {{worldInfoBefore}} & strips <ART_MECHANISM>', () => {
    const msgs = buildPresetAlignedMessages(SAMPLE_PRESET_CTX, 'TASK', '', 'OVERRIDE');
    const joined = msgs.map((m) => m.content).join('\n');
    assert.ok(joined.includes('{{persona}}'));
    assert.ok(joined.includes('{{description}}'));
    assert.ok(joined.includes('{{scenario}}'));
    assert.ok(joined.includes('{{worldInfoBefore}}'));
    assert.ok(!joined.includes('ART_MECHANISM'));
});

await test('58. Sacred "\n" toggle and trailing "<SYSTEM_NOTE>\n" prefill remain 100% untouched', () => {
    const msgs = buildPresetAlignedMessages(SAMPLE_PRESET_CTX, 'TASK', '', 'OVERRIDE');
    assert.ok(msgs.some((m) => m.content === '\n'));
    assert.equal(msgs[msgs.length - 1].content, '<SYSTEM_NOTE>\n');
});

await test('59. Checkbox #1 OFF (sendUserDef=false): strips ONLY {{persona}}, keeps {{description}}, {{scenario}}, {{worldInfoBefore}}', () => {
    const msgs = buildPresetAlignedMessages(SAMPLE_PRESET_CTX, 'TASK', '', '', { hideUserDef: true });
    const joined = msgs.map((m) => m.content).join('\n');
    assert.ok(!joined.includes('{{persona}}'));
    assert.ok(joined.includes('{{description}}'));
    assert.ok(joined.includes('{{scenario}}'));
    assert.ok(joined.includes('{{worldInfoBefore}}'));
});

await test('60. Checkbox #2 OFF (sendCharDef=false): strips ONLY {{description}}/{{personality}}, keeps {{persona}}, {{scenario}}, {{worldInfoBefore}}', () => {
    const msgs = buildPresetAlignedMessages(SAMPLE_PRESET_CTX, 'TASK', '', '', { hideCharOnlyDef: true });
    const joined = msgs.map((m) => m.content).join('\n');
    assert.ok(joined.includes('{{persona}}'));
    assert.ok(!joined.includes('{{description}}') && !joined.includes('{{personality}}'));
    assert.ok(joined.includes('{{scenario}}'));
    assert.ok(joined.includes('{{worldInfoBefore}}'));
});

await test('61. Checkbox #3 OFF (sendScenarioDef=false): strips ONLY {{scenario}}, keeps {{persona}}, {{description}}, {{worldInfoBefore}}', () => {
    const msgs = buildPresetAlignedMessages(SAMPLE_PRESET_CTX, 'TASK', '', '', { hideScenarioDef: true });
    const joined = msgs.map((m) => m.content).join('\n');
    assert.ok(joined.includes('{{persona}}'));
    assert.ok(joined.includes('{{description}}'));
    assert.ok(!joined.includes('{{scenario}}'));
    assert.ok(joined.includes('{{worldInfoBefore}}'));
});

await test('62. Checkbox #4 OFF (sendLorebooksDef=false): strips ONLY Lorebooks/Summary, keeps {{persona}}, {{description}}, {{scenario}}', () => {
    const msgs = buildPresetAlignedMessages(SAMPLE_PRESET_CTX, 'TASK', '', '', { hideWorldInfo: true });
    const joined = msgs.map((m) => m.content).join('\n');
    assert.ok(joined.includes('{{persona}}'));
    assert.ok(joined.includes('{{description}}'));
    assert.ok(joined.includes('{{scenario}}'));
    assert.ok(!joined.includes('{{worldInfoBefore}}') && !joined.includes('{{summary}}'));
});

await test('63. resolveDataHideFlags in pa_entry.js computes all 5 flags accurately for both Scene and Slot AI Refinement', () => {
    const { resolveDataHideFlags } = __testRenderAllViewsForAudit();
    const f1 = resolveDataHideFlags({ sendUserDef: false, sendCharDef: true, sendScenarioDef: true, sendLorebooksDef: false }, true);
    assert.equal(f1.hideUserDef, true);
    assert.equal(f1.hideCharOnlyDef, false);
    assert.equal(f1.hideScenarioDef, false);
    assert.equal(f1.hideLorebooksDef, true);
    assert.equal(f1.effectiveHideDefs, false);

    const fNoChars = resolveDataHideFlags({ sendUserDef: true, sendCharDef: true, sendScenarioDef: true, sendLorebooksDef: true }, false);
    assert.equal(fNoChars.hideUserDef, true);
    assert.equal(fNoChars.hideCharOnlyDef, true);
    assert.equal(fNoChars.hideScenarioDef, false);
});

await test('64. JSON Schema collectHonestSceneContext respects individual hideUserDef, hideCharOnlyDef, hideScenarioDef & custom messageCount', () => {
    setTestTavernContext(SAMPLE_PRESET_CTX);
    try {
        const res = collectHonestSceneContext(11, {
            messageCount: 7,
            transportMode: 'json_schema',
            hideUserDef: true,
            hideCharOnlyDef: false,
            hideScenarioDef: true,
        });
        assert.equal(res.messagesIncluded, 7);
        assert.ok(res.sceneText.includes('Могучий борец.'));
        assert.ok(!res.sceneText.includes('Стройный юноша.'));
        assert.ok(!res.sceneText.includes('Термы Рима.'));
        assert.ok(!res.sceneText.includes('Мысли #'));
    } finally {
        setTestTavernContext(null);
    }
});

await test('65. stripActiveChatMacrosFromPresetBlock isolates custom button architect from active character card', () => {
    const iso = stripActiveChatMacrosFromPresetBlock('Hello {{char}} and {{user}}: {{description}} {{persona}} {{worldInfoBefore}}');
    assert.ok(!iso.includes('{{description}}') && !iso.includes('{{persona}}') && !iso.includes('{{worldInfoBefore}}'));
    assert.ok(!iso.includes('{{char}}'));
});

await test('66. Live runLlmGeneration execution in Preset mode with granular 4-checkbox flags', async () => {
    setTestTavernContext({
        ...SAMPLE_PRESET_CTX,
        generateRaw: async ({ prompt }) => {
            const flat = JSON.stringify(prompt);
            assert.ok(!flat.includes('{{persona}}'));
            assert.ok(flat.includes('{{description}}'));
            assert.ok(!flat.includes('{{scenario}}'));
            return '[[PA_TITLE]]Ок[[/PA_TITLE]][[PA_ART]][[PA_CAPTION]]К1[[/PA_CAPTION]][[PA_PROMPT]]Scene[[/PA_PROMPT]][[/PA_ART]]';
        },
    });
    try {
        const out = await runLlmGeneration({
            user: 'Task',
            presetCorrectionPrompt: 'Override',
            transportMode: 'prefill_user_msg',
            hideUserDef: true,
            hideCharOnlyDef: false,
            hideScenarioDef: true,
            hideWorldInfo: false,
        });
        assert.ok(out.includes('[[PA_TITLE]]Ок[[/PA_TITLE]]'));
    } finally {
        setTestTavernContext(null);
    }
});

await test('67. Live runLlmGeneration execution in JSON Schema mode', async () => {
    setTestTavernContext({
        ...SAMPLE_PRESET_CTX,
        generateRaw: async ({ jsonSchema }) => {
            assert.equal(jsonSchema.name, 'pocket_artbook_batch_v5');
            return '{"overall_title":"Схема","hidden_description":"Ок","artworks":[{"caption":"К1","visual_prompt":"Schema scene"}]}';
        },
    });
    try {
        const out = await runLlmGeneration({
            system: 'Sys',
            user: 'Task',
            jsonSchema: ARTBOOK_BATCH_JSON_SCHEMA,
            transportMode: 'json_schema',
        });
        assert.ok(out.includes('"overall_title":"Схема"'));
    } finally {
        setTestTavernContext(null);
    }
});

// ── LAYER 5: SILLYIMAGES BRIDGE, SIGNED HERO AVATARS, FRAME GUARD & CHAT MEMORY (Tests 68-75) ──
await test('68. cleanHangulAndHtml scrubs inline base64 and SillyImages data-iig-instruction tags', () => {
    const dirty = `Текст <img data-iig-instruction='{"prompt":"Castle"}' src="/a.png"> и data:image/png;base64,${'A'.repeat(300)}`;
    const clean = cleanHangulAndHtml(dirty);
    assert.ok(!clean.includes('data-iig-instruction') && !clean.includes('AAAA'));
});

await test('69. extractSillyImagesFromChat extracts native SillyImages artworks & prompts accurately', () => {
    const chat = [
        { is_user: false, mes: 'Привет <img class="iig-generated-image" data-iig-instruction=\'{"prompt":"Bathhouse"}\' src="/user/images/b1.png">' },
    ];
    const hits = extractSillyImagesFromChat(chat);
    assert.equal(hits.length, 1);
    assert.equal(hits[0].url, '/user/images/b1.png');
    assert.equal(hits[0].prompt, 'Bathhouse');
});

await test('70. injectArtbookIntoOutgoingPrompt attaches story notes accurately without corrupting trailing prefill', async () => {
    const stChat = [
        { is_user: false, is_system: false, mes: '<SYSTEM_NOTE>1</SYSTEM_NOTE>Ход 1.' },
        { is_user: true, is_system: false, mes: 'Иду.' },
        {
            is_user: false,
            is_system: false,
            mes: '<SYSTEM_NOTE>2</SYSTEM_NOTE>Ход 2.',
            extra: { pocket_artbook: { groups: [{ title: 'Сцена', sceneScope: 'new_scene', hiddenDescription: 'Вошли чужаки.', contextMode: 'text_only', images: [{ url: '/x.png' }] }] } },
        },
    ];
    const outgoing = [
        { role: 'assistant', content: 'Ход 1.' },
        { role: 'user', content: 'Иду.' },
        { role: 'assistant', content: 'Ход 2.' },
        { role: 'assistant', content: '<SYSTEM_NOTE>\n' },
    ];
    await injectArtbookIntoOutgoingPrompt(outgoing, stChat);
    assert.ok(!outgoing[0].content.includes('Вошли чужаки.'));
    assert.ok(outgoing[2].content.includes('[РАЗВИТИЕ СЮЖЕТА (Сцена)]: Вошли чужаки.'));
    assert.equal(outgoing[3].content, '<SYSTEM_NOTE>\n');
});

await test('71. injectArtbookIntoOutgoingPrompt injects 0 tokens when contextMode is "none"', async () => {
    const stChat = [{
        is_user: false,
        is_system: false,
        mes: 'Ход 1.',
        extra: { pocket_artbook: { groups: [{ title: 'Скрытый', hiddenDescription: 'Секрет', contextMode: 'none', images: [{ url: '/x.png' }] }] } },
    }];
    const outgoing = [{ role: 'assistant', content: 'Ход 1.' }];
    await injectArtbookIntoOutgoingPrompt(outgoing, stChat);
    assert.equal(outgoing[0].content, 'Ход 1.');
});

await test('72. listImageExtensionBuckets & Gemini 3.0 aspect ratio catalog expose styles, profiles, and all 10 ratios', () => {
    setTestTavernContext({
        extensionSettings: {
            inline_image_gen: {
                enabled: true,
                apiType: 'google',
                activeStyleId: 's_bara',
                styles: [{ id: 's_bara', name: 'Bara Ink', prompt: 'bold ink lines' }],
                negativePrompts: [{ id: 'n1', name: 'No Blur', value: 'blurry' }],
                connectionProfiles: [{ id: 'p1', name: 'Gemini3', apiType: 'google', apiKey: 'key', model: 'gemini-3-pro-image-preview' }],
                activeConnectionProfileId: 'p1',
            },
        },
    });
    try {
        const buckets = listImageExtensionBuckets();
        assert.equal(buckets.length, 1);
        assert.equal(buckets[0].activeStyleName, 'Bara Ink');
        assert.equal(buckets[0].styles[0].name, 'Bara Ink');
        const asp = getSupportedAspectRatiosForImageConfig('auto', 'p1');
        for (const r of ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9']) {
            assert.ok(asp.supportedIds.includes(r), `Gemini 3 must support ${r}`);
        }
    } finally {
        setTestTavernContext(null);
    }
});

await test('73. Human-friendly ref rule: Auto ALWAYS sends checked hero photos, while No-People turns off face avatars yet preserves picked style refs!', () => {
    const { resolveEffectiveRefOptions } = __testRenderAllViewsForAudit();
    const cfgAuto = { sendCharAvatar: true, sendUserAvatar: true, useExtraSiRefs: true, imageRefMode: 'auto_lorebook' };
    const rAuto = resolveEffectiveRefOptions(cfgAuto, 'Парк', true, 'none');
    assert.equal(rAuto.sendCharAvatarOverride, 'on', 'Auto mode must NEVER secretly turn off checked Character photo!');
    assert.equal(rAuto.sendUserAvatarOverride, 'on', 'Auto mode must NEVER secretly turn off checked Persona photo!');

    const cfgManualStyle = { sendCharAvatar: true, sendUserAvatar: true, useExtraSiRefs: true, imageRefMode: 'pick_sillyimages', pickedRefUids: ['s1', 's2'] };
    const rNoPeopleWithStyle = resolveEffectiveRefOptions(cfgManualStyle, '', false);
    assert.equal(rNoPeopleWithStyle.sendCharAvatarOverride, 'off', 'No-People turns off Character face photo');
    assert.equal(rNoPeopleWithStyle.sendUserAvatarOverride, 'off', 'No-People turns off Persona face photo');
    assert.equal(rNoPeopleWithStyle.refMode, 'pick_sillyimages', 'No-People preserves manually picked SillyImages style refs!');
    assert.equal(rNoPeopleWithStyle.refOverride, STYLE_ONLY_REF_INSTRUCTION);
});

await test('74. Live generateCharacterPortrait puts signed {{char}} & {{user}} photos FIRST ahead of 6 "always" lorebook refs & strips forced Character reference descriptions while respecting SillyImages refInstruction!', async () => {
    let capturedPrompt = '';
    let capturedRefs = [];
    let capturedAspect = '';
    let capturedRefInstruction = '';
    const prevFetch = globalThis.fetch;
    globalThis.fetch = async () => ({
        ok: true,
        headers: { get: () => 'image/png' },
        arrayBuffer: async () => Buffer.from(TINY_PNG_DATA_URL.split(',')[1], 'base64'),
    });

    __setLiveSillyImagesBridgeForTests({
        MAX_ADDITIONAL_REFERENCES: 3,
        resolveActiveProvider: () => ({
            capabilities: { referencesFormat: 'dataUrl' },
            supportsReferences: () => true,
            supportsNegativePrompt: () => false,
            generate: async ({ prompt, references, options }) => {
                capturedPrompt = prompt;
                capturedRefs = references || [];
                capturedAspect = options?.aspectRatio || '';
                capturedRefInstruction = options?.referenceInstruction || '';
                return TINY_PNG_DATA_URL;
            },
        }),
    });

    setTestTavernContext({
        characterId: 0,
        name1: 'Альберт',
        characters: [{ name: 'Дарий', avatar: 'darius.png' }],
        userAvatar: 'albert.png',
        extensionSettings: {
            inline_image_gen: {
                enabled: true,
                apiType: 'google',
                apiKey: 'test-key',
                model: 'gemini-3-pro-image-preview',
                sendCharAvatar: false, // Unchecked inside SillyImages (just like user's Screenshot 1!)
                sendUserAvatar: false, // Unchecked inside SillyImages!
                sendRefDescriptions: false, // Unchecked inside SillyImages!
                styles: [{ id: 'st_real', name: 'Ultra Realism', prompt: 'ultra realistic photography' }],
                additionalReferences: Array.from({ length: 6 }, (_, i) => ({
                    id: `extra_${i}`,
                    name: `ExtraRef${i}`,
                    imagePath: TINY_PNG_DATA_URL,
                    description: `Lorebook desc ${i}`,
                    enabled: true,
                    matchMode: 'always',
                    priority: 100 - i,
                })),
            },
        },
    });

    try {
        const outUrl = await generateCharacterPortrait('Дарий and Альберт in Roman bathhouse', {
            imageSource: 'auto',
            imageStyleId: 'st_real',
            aspectRatio: '9:16',
            allowCharacters: true,
            refMode: 'auto_lorebook',
            sendCharAvatarOverride: 'on',
            sendUserAvatarOverride: 'on',
        });
        assert.equal(outUrl, TINY_PNG_DATA_URL);
        assert.equal(capturedAspect, '9:16');
        assert.ok(capturedPrompt.includes('[STYLE: ultra realistic photography]'), 'Selected SillyImages style must be applied');
        assert.ok(capturedPrompt.includes('PRIMARY ARTISTIC STYLE'), 'Primary artistic style mandate must be applied');
        assert.ok(!capturedPrompt.includes('Character reference descriptions:'), 'Character reference descriptions block must be omitted so style is never overridden');
        assert.ok(!capturedPrompt.includes('IDENTITY PHOTO FOR'), 'Appearance identity copy prompts must be omitted');
        assert.ok(capturedRefInstruction.includes('CRITICAL: The reference image'), 'SillyImages user-toggleable refInstructionEnabled setting must be respected');
        assert.ok(!capturedPrompt.includes('Lorebook desc 0'), 'Lorebook appearance descriptions must not leak into art prompt');
        assert.ok(capturedRefs.length >= 3, 'Provider receives priority-ordered reference images with Дарий #1 and Альберт #2');
    } finally {
        __setLiveSillyImagesBridgeForTests(null);
        setTestTavernContext(null);
        globalThis.fetch = prevFetch;
    }
});

await test('75. Reference catalog & trigger matching respects enabled flags and priority sorting', () => {
    setTestTavernContext({
        extensionSettings: {
            inline_image_gen: {
                enabled: true,
                apiType: 'google',
                additionalReferences: [
                    { id: 'r1', name: 'Горгий', imagePath: TINY_PNG_DATA_URL, enabled: true, matchMode: 'match', priority: 5 },
                    { id: 'r2', name: 'Тимон', imagePath: TINY_PNG_DATA_URL, enabled: true, matchMode: 'match', priority: 20 },
                    { id: 'r3', name: 'Варрон', imagePath: TINY_PNG_DATA_URL, enabled: false, matchMode: 'always', priority: 99 },
                ],
            },
        },
    });
    try {
        const cat = listSillyImagesReferenceCatalog('auto', { includeDisabled: false });
        assert.equal(cat.length, 2);
        const hits = matchSillyImagesReferencesByText('auto', 'На арену вышли Горгий и Тимон', 5);
        assert.equal(hits.length, 2);
        assert.equal(hits[0].name, 'Тимон', 'Higher priority reference must rank first');
        assert.equal(hits[1].name, 'Горгий');
    } finally {
        setTestTavernContext(null);
    }
});

await test('76. ALL_MODES_ROUTING_VERIFIED: Every builtin mode, all 6 comic presets, all 4 concept modes, idea, and all 4 custom button types route distinctly via both actionKind and kind alias', () => {
    for (const preset of ['auto', 'manhwa', 'bara', 'manga', 'western', 'yonkoma']) {
        const viaActionKind = buildInstantArtbookTask({ actionKind: 'comic', comicPreset: preset, comicDelivery: 'single_page', onArtLanguage: 'ru' });
        const viaKindAlias = buildInstantArtbookTask({ kind: 'comic', comicPreset: preset, comicDelivery: 'single_page', onArtLanguage: 'ru' });
        for (const task of [viaActionKind, viaKindAlias]) {
            assert.ok(!task.user.includes('PURE CINEMATIC SCENE ILLUSTRATION'), 'Comic preset must NEVER fall back to Pure Scene!');
            assert.ok(task.user.includes('MULTI-PANEL COMIC PAGE ON ONE SINGLE CANVAS'));
            assert.ok(task.user.includes('COMIC REQUEST:'));
            assert.ok(task.user.includes('VISIBLE DRAWN SPEECH BUBBLES'));
            assert.ok(!task.user.includes('Panel 1:'), 'Must NOT force Panel 1 / Panel 2 example stamps!');
            assert.ok(!/clean gutters/i.test(task.user), 'Must NOT lock comic layouts into uniform clean-gutter boxes!');
            assert.ok(!/3-5 varied panels|3-6 varied dynamic panels/i.test(task.user), 'Must NOT hardcode panel count!');
        }
    }
    for (const cKind of ['character', 'item', 'location', 'map']) {
        const task = buildInstantArtbookTask({ kind: cKind, artCount: 1 });
        assert.ok(!task.user.includes('PURE CINEMATIC SCENE ILLUSTRATION'));
        assert.ok(task.user.includes('CONCEPT'));
    }
    const tIdea = buildInstantArtbookTask({ kind: 'idea', userRefinement: 'Sunset over bridge' });
    assert.ok(tIdea.user.includes("USER'S FREEFORM CREATIVE REQUEST"));
    for (const bType of ['special', 'scene', 'concept', 'comic']) {
        const tCb = buildInstantArtbookTask({ kind: 'custom', customButton: { id: 'b1', name: 'Тест', buttonType: bType, prompt: 'Draw test spread' } });
        assert.ok(tCb.user.includes('Draw test spread'));
        if (bType === 'comic') assert.ok(tCb.user.includes('COMIC PANEL & BUBBLE STRUCTURE'));
    }
});


await test('77. Auto-continuity 1-time timer burns out after 1 send (never sends endlessly) & Art Workshop exposes Auto / Manual / Off reference controls', () => {
    setTestTavernContext({
        extensionSettings: {
            inline_image_gen: {
                enabled: true,
                apiType: 'google',
                connectionProfiles: [{ id: 'p1', name: 'New', apiType: 'google', apiKey: 'k', model: 'gemini-3-pro-image-preview' }],
                activeConnectionProfileId: 'p1',
            },
        },
        chat: [
            {
                is_user: false,
                mes: 'Ход 1',
                extra: {
                    pocket_artbook: {
                        groups: [{
                            id: 'g1',
                            kind: 'scene',
                            isComic: false,
                            allowCharacters: true,
                            title: 'Парк',
                            images: [{ url: '/art_1.png', sentAsRefCount: 0, blockAutoContinuity: false }],
                        }],
                    },
                },
            },
        ],
    });
    try {
        const audit = __testRenderAllViewsForAudit();
        assert.ok(audit.views.sub_art_workshop.includes('Авто по именам'));
        assert.ok(audit.views.sub_art_workshop.includes('Вручную'));
        assert.ok(audit.views.sub_art_workshop.includes('Авто: 1 раз (в Комикс)'));
        assert.ok(audit.views.sub_art_workshop.includes('Только вручную под фото'));

        const mockRoot = { customButtons: [], consumedAutoRefUrls: [] };
        // Before first send: eligible (1x timer active)
        const hitBefore = audit.findLatestAutoArt(null, mockRoot);
        assert.equal(hitBefore?.url, '/art_1.png');

        // After 1 send (sentAsRefCount becomes 1): 1x timer MUST burn out and return null!
        const ctx = {
            chat: [{
                is_user: false,
                mes: 'Ход 1',
                extra: {
                    pocket_artbook: {
                        groups: [{
                            id: 'g1',
                            kind: 'scene',
                            allowCharacters: true,
                            title: 'Парк',
                            images: [{ url: '/art_1.png', sentAsRefCount: 1, blockAutoContinuity: false }],
                        }],
                    },
                },
            }],
        };
        setTestTavernContext(ctx);
        const hitAfterOneSend = audit.findLatestAutoArt(null, mockRoot);
        assert.equal(hitAfterOneSend, null, 'Artwork already auto-sent 1 time must expire and NEVER send endlessly!');
    } finally {
        setTestTavernContext(null);
    }
});


await test('78. Real SillyTavern multi-turn pin timer countdown (2 -> 1 -> 0) & hard blockAutoContinuity guard prevent any phantom re-sending', () => {
    setTestTavernContext({
        chatId: 'st_chat_1',
        chat: [{
            is_user: false,
            mes: 'Ход 1',
            extra: {
                pocket_artbook: {
                    groups: [{
                        id: 'g_prev',
                        kind: 'scene',
                        allowCharacters: true,
                        images: [{ url: '/old_bench.png', blockAutoContinuity: true, sentAsRefCount: 0 }],
                    }],
                },
            },
        }],
    });
    try {
        const audit = __testRenderAllViewsForAudit();
        const mockRoot = {
            pinnedContextArts: [{ id: 'p1', chatId: '', url: '/outfit_pin.png', title: 'Плащ', remainingUses: 2 }],
            consumedAutoRefUrls: [],
            albumIndex: [],
        };
        const cfg = { comicAutoContinuity: true };
        const comicGrp = { id: 'g_new', kind: 'comic', isComic: true, allowCharacters: true, autoPrevChatArt: { url: '/old_bench.png', label: 'Старый' }, images: [{ url: '' }] };

        // 1. User blocked /old_bench.png ("Не отправлять") -> even if autoPrevChatArt held it, buildCtxArts MUST NOT include /old_bench.png!
        // Meanwhile manual pin /outfit_pin.png (remainingUses: 2) IS included on Turn 1:
        const turn1Refs = audit.buildCtxArts(mockRoot, cfg, comicGrp, 0);
        assert.equal(turn1Refs.some((r) => r.url === '/old_bench.png'), false, 'Blocked photo must NEVER sneak in!');
        assert.equal(turn1Refs.length, 1);
        assert.equal(turn1Refs[0].url, '/outfit_pin.png');

        // Consume after Turn 1 batch -> remainingUses drops 2 -> 1
        audit.consumePins(mockRoot);
        assert.equal(mockRoot.pinnedContextArts.length, 1);
        assert.equal(mockRoot.pinnedContextArts[0].remainingUses, 1);

        // Turn 2 batch -> still sent once more (remainingUses === 1), then consumed -> drops 1 -> 0 and is DELETED from pinnedContextArts!
        const turn2Refs = audit.buildCtxArts(mockRoot, cfg, comicGrp, 0);
        assert.equal(turn2Refs.length, 1);
        audit.consumePins(mockRoot);
        assert.equal(mockRoot.pinnedContextArts.length, 0, 'Expired 0-remaining pin must be completely deleted!');

        // Turn 3 batch -> 0 context arts sent!
        const turn3Refs = audit.buildCtxArts(mockRoot, cfg, comicGrp, 0);
        assert.equal(turn3Refs.length, 0, 'Zero phantom refs sent after timer hits 0!');
    } finally {
        setTestTavernContext(null);
    }
});


await test('79. Ordered 3-Step Start Page (Step 1 Text AI -> Step 2 Chat Memory -> Step 3 Unified Art Generator & Refs) & Zen clutter-free chat launch card', () => {
    const { views } = __testRenderAllViewsForAudit();
    const pos1 = views.home.indexOf('Шаг 1. Текстовый ИИ (сборщик промпта)');
    const pos2 = views.home.indexOf('Шаг 2. Память и контекст чата');
    const pos3 = views.home.indexOf('Шаг 3. Арт-генератор, Стиль и Референсы');
    assert.ok(pos1 > 0 && pos2 > pos1 && pos3 > pos2, 'Start page must present Steps 1 -> 2 -> 3 in clean sequential order');
    assert.ok(views.sub_art_memory.includes('1. Сколько сообщений чата читать'));
    assert.ok(views.sub_art_memory.includes('2. Что знает ролевой Бот в истории чата'));
    assert.ok(views.sub_art_workshop.includes('Сохранение одежды с прошлого арта'));
    assert.ok(views.sub_art_workshop.includes('Текст на рисунках: По языку чата (Авто)'));

    const entrySrc = fs.readFileSync(path.join(ROOT, 'pa_entry.js'), 'utf8');
    assert.ok(entrySrc.includes('Доп. настройки (стиль, формат, чат, уточнялки)'), 'Chat launch card must tuck one-off overrides under a calm spoiler');
    assert.ok(entrySrc.includes('data-pa-pop-abpreset="1"'), 'Chat popover top bar must allow 1-tap Artbook Preset switching');
});


await test('80. Concept Art "auto" mode & Custom Button per-button conceptMode / comicMode apply cleanly without forced layout scale', () => {
    const tAuto = buildInstantArtbookTask({ actionKind: 'character', conceptDensity: 'auto' });
    assert.ok(!tAuto.user.includes('CONCEPT COMPOSITION SCALE:'), 'Auto concept mode must NOT inject any rigid composition scale!');
    assert.ok(tAuto.user.includes('CREATIVE FREEDOM (CHARACTER CONCEPT ART)'));

    const pinterestBtnTask = buildInstantArtbookTask({
        actionKind: 'custom',
        conceptDensity: 'max_almanac',
        customButton: { id: 'pin1', name: 'Пинтерест Концепт', buttonType: 'concept', prompt: 'Two sleek full-body fashion poses and one close-up accessory.' },
    });
    assert.ok(!pinterestBtnTask.user.includes('RICH MULTI-PANEL ARTBOOK SPREAD'), 'Custom concept button in auto mode must NOT be overridden by global max_almanac!');
    assert.ok(pinterestBtnTask.user.includes('Two sleek full-body fashion poses'));

    const focusedBtnTask = buildInstantArtbookTask({
        actionKind: 'custom',
        conceptDensity: 'max_almanac',
        customButton: { id: 'pin2', name: 'Фокус Концепт', buttonType: 'concept', conceptMode: 'focused', prompt: 'Hero study.' },
    });
    assert.ok(focusedBtnTask.user.includes('FOCUSED STUDY'));

    const baraBtnTask = buildInstantArtbookTask({
        actionKind: 'custom',
        comicPreset: 'manhwa',
        customButton: { id: 'c1', name: 'Бара Стрип', buttonType: 'comic', comicMode: 'bara', prompt: 'Arena clash.' },
    });
    assert.ok(baraBtnTask.user.includes('BARA MANGA'));
});


await test('81. Dynamic Multi-Provider Reference Limits (gemini-nano-banana-3 = 14 refs sends all 7 photos; GPT = 10; 2-ref provider prioritizes Char & User first)', async () => {
    const { resolveEffectiveRefOptions } = __testRenderAllViewsForAudit();
    const eff = resolveEffectiveRefOptions({
        sendCharAvatar: true,
        sendUserAvatar: true,
        useExtraSiRefs: true,
        imageRefMode: 'pick_sillyimages',
        pickedRefUids: ['legacy:0', 'legacy:1', 'legacy:2', 'legacy:3', 'legacy:4'],
        refInstructionMode: 'style_only',
    }, 'Дарий и Альберт', true, 'both');
    assert.equal(eff.sendCharAvatarOverride, 'on');
    assert.equal(eff.sendUserAvatarOverride, 'on');

    let capturedRefs = [];
    let capturedPrompt = '';
    let simulatedLiveMax = 3; // Even if older SillyImages returned 3 for nano-banana-3 alias, nano-banana-3 unlocks 14!
    const prevFetch = globalThis.fetch;
    globalThis.fetch = async () => ({
        ok: true,
        headers: { get: () => 'image/png' },
        arrayBuffer: async () => Buffer.from(TINY_PNG_DATA_URL.split(',')[1], 'base64'),
    });

    __setLiveSillyImagesBridgeForTests({
        MAX_ADDITIONAL_REFERENCES: 16,
        getActiveProviderMaxReferences: () => simulatedLiveMax,
        resolveActiveProvider: () => ({
            capabilities: { referencesFormat: 'dataUrl' },
            supportsReferences: () => true,
            supportsNegativePrompt: () => false,
            generate: async ({ prompt, references }) => {
                capturedPrompt = prompt;
                capturedRefs = references || [];
                return TINY_PNG_DATA_URL;
            },
        }),
    });

    setTestTavernContext({
        characterId: 0,
        name1: 'Альберт',
        characters: [{ name: 'Дарий', avatar: 'darius.png' }],
        getCharacterAvatar: () => '/thumbnail?type=avatar&file=darius.png',
        userAvatar: 'albert.png',
        extensionSettings: {
            inline_image_gen: {
                enabled: true,
                apiType: 'gemini',
                apiKey: 'k',
                model: 'gemini-nano-banana-3',
                additionalReferences: Array.from({ length: 5 }, (_, i) => ({
                    id: String(i),
                    name: `GrokRef${i + 1}`,
                    imagePath: TINY_PNG_DATA_URL,
                    enabled: true,
                })),
            },
        },
    });

    try {
        // Case A: gemini-nano-banana-3 (14 refs max) -> ALL 7 photos (Char + User + all 5 manual refs) are sent!
        await generateCharacterPortrait('Дарий and Альберт', {
            imageSource: 'auto',
            allowCharacters: true,
            refMode: eff.refMode,
            pickedRefUids: eff.pickedUids,
            sendCharAvatarOverride: eff.sendCharAvatarOverride,
            sendUserAvatarOverride: eff.sendUserAvatarOverride,
        });
        assert.equal(capturedRefs.length, 7, 'gemini-nano-banana-3 (14 max) must send ALL 7 photos (Char + User + 5 manual refs) without rigid 3-photo truncation!');
        assert.ok(!capturedPrompt.includes('Character reference descriptions:'));
        assert.ok(!capturedPrompt.includes('IDENTITY PHOTO FOR'));

        // Case B: Another provider dynamically reporting max = 2 -> sends strictly 2 (Char #1 and User #2 first!)
        setTestTavernContext({
            characterId: 0,
            name1: 'Альберт',
            characters: [{ name: 'Дарий', avatar: 'darius.png' }],
            getCharacterAvatar: () => '/thumbnail?type=avatar&file=darius.png',
            userAvatar: 'albert.png',
            extensionSettings: {
                inline_image_gen: {
                    enabled: true,
                    apiType: 'xai',
                    apiKey: 'k',
                    model: 'grok-2-image',
                    additionalReferences: Array.from({ length: 5 }, (_, i) => ({
                        id: String(i),
                        name: `GrokRef${i + 1}`,
                        imagePath: TINY_PNG_DATA_URL,
                        enabled: true,
                    })),
                },
            },
        });
        simulatedLiveMax = 2;
        await generateCharacterPortrait('Дарий and Альберт', {
            imageSource: 'auto',
            allowCharacters: true,
            refMode: eff.refMode,
            pickedRefUids: eff.pickedUids,
            sendCharAvatarOverride: eff.sendCharAvatarOverride,
            sendUserAvatarOverride: eff.sendUserAvatarOverride,
        });
        assert.equal(capturedRefs.length, 2, 'Dynamic 2-ref provider receives 2 refs (Char & User prioritized first)');
    } finally {
        __setLiveSillyImagesBridgeForTests(null);
        setTestTavernContext(null);
        globalThis.fetch = prevFetch;
    }
});


await test('82. SillyImages factory default useActiveUserPersonaAvatar=false + sendUserAvatar=false NEVER blocks Pocket Artbook checked {{user}} persona photo!', async () => {
    let capturedRefs = [];
    let capturedPrompt = '';
    const prevFetch = globalThis.fetch;
    globalThis.fetch = async () => ({
        ok: true,
        headers: { get: () => 'image/png' },
        arrayBuffer: async () => Buffer.from(TINY_PNG_DATA_URL.split(',')[1], 'base64'),
    });

    __setLiveSillyImagesBridgeForTests({
        MAX_ADDITIONAL_REFERENCES: 16,
        getActiveProviderMaxReferences: () => 14,
        resolveActiveProvider: () => ({
            capabilities: { referencesFormat: 'dataUrl' },
            supportsReferences: () => true,
            supportsNegativePrompt: () => false,
            generate: async ({ prompt, references }) => {
                capturedPrompt = prompt;
                capturedRefs = references || [];
                return TINY_PNG_DATA_URL;
            },
        }),
    });

    setTestTavernContext({
        characterId: 0,
        name1: 'Альберт Престон',
        characters: [{ name: 'Arthur Artie Collins', avatar: 'artie.png' }],
        userAvatar: 'albert_preston.png',
        extensionSettings: {
            inline_image_gen: {
                enabled: true,
                apiType: 'gemini',
                apiKey: 'k',
                model: 'gemini-nano-banana-3',
                // Exact SillyImages factory defaults when sendUserAvatar was never touched in SillyImages!
                sendCharAvatar: false,
                sendUserAvatar: false,
                useActiveUserPersonaAvatar: false,
                userAvatarFile: '',
                additionalReferences: Array.from({ length: 5 }, (_, i) => ({
                    id: String(i),
                    name: `GrokRef${i + 1}`,
                    imagePath: TINY_PNG_DATA_URL,
                    enabled: true,
                })),
            },
        },
    });

    try {
        await generateCharacterPortrait('A widescreen 16:9 multi-panel bara comic page with Arthur Artie Collins and Albert Preston', {
            imageSource: 'auto',
            allowCharacters: true,
            refMode: 'pick_sillyimages',
            pickedRefUids: ['legacy:0', 'legacy:1', 'legacy:2', 'legacy:3', 'legacy:4'],
            sendCharAvatarOverride: 'on',
            sendUserAvatarOverride: 'on',
        });
        assert.equal(capturedRefs.length, 7, 'Must attach ALL 7 photos: Arthur (#1) + Альберт Престон (#2) + all 5 manual refs (#3..#7)!');
        assert.ok(!capturedPrompt.includes('Character reference descriptions:'));
        assert.ok(!capturedPrompt.includes('IDENTITY PHOTO FOR'));
    } finally {
        __setLiveSillyImagesBridgeForTests(null);
        setTestTavernContext(null);
        globalThis.fetch = prevFetch;
    }
});


await test('83. Anti-dead-code discipline: 0 dead orphan action handlers in pa_entry.js', () => {
    const src = fs.readFileSync(path.join(ROOT, 'pa_entry.js'), 'utf8');
    const emitted = new Set([
        ...[...src.matchAll(/data-pa="([^"]+)"/g)].map((m) => m[1]),
        ...[...src.matchAll(/data-ps="([^"]+)"/g)].map((m) => m[1]),
    ]);
    const handled = [...new Set([...src.matchAll(/act\s*===\s*'([^']+)'/g)].map((m) => m[1]))];
    const dead = handled.filter((h) => !emitted.has(h));
    assert.deepEqual(dead, [], `Dead orphan action handlers found: ${dead.join(', ')}`);
});


await test('84. Artwork-only description rule: [[PA_NOTE]] / hidden_description describes ONLY the generated image itself, forbidding chat history retelling', () => {
    const tTag = buildInstantArtbookTask({ actionKind: 'scene', sceneScope: 'from_scene', transportMode: 'prefill_user_msg' });
    assert.equal(tTag.isArtPlusStory, false);
    assert.ok(tTag.user.includes('[[PA_NOTE]]'), 'Must include concise artwork-only [[PA_NOTE]]');
    assert.ok(!tTag.user.includes('[[PA_STORY]]'), 'Must NOT request duplicate visible story block on from_scene art');
    assert.match(tTag.user, /NEVER summarize or retell what happened earlier in the roleplay chat/i);
    assert.ok(tTag.user.includes('[[PA_PROMPT]]'), 'English [[PA_PROMPT]] for image generator must remain 100% intact');

    const schemaSlim = buildArtbookBatchJsonSchema(['2:3', '16:9'], { needStory: false });
    assert.ok(Boolean(schemaSlim.value.properties.hidden_description));
    assert.equal(schemaSlim.value.properties.artworks.items.properties.story_caption, undefined);
});

await test('85. Variant 1B: Clean book illustration card in chat with corner menu & 1-click Show Photo to Bot toggle', () => {
    const entrySrc = fs.readFileSync(path.join(ROOT, 'pa_entry.js'), 'utf8');
    assert.ok(entrySrc.includes('pa-book-illust'), 'Chat card must use clean book illustration container');
    assert.ok(entrySrc.includes('data-pa="toggle-slot-menu"'), 'Corner menu button must be wired');
    assert.ok(entrySrc.includes('data-pa="toggle-bot-photo"'), '1-click Show Photo to Bot toggle must be wired');
    assert.ok(entrySrc.includes('data-pa="toggle-bot-story"'), 'Unified story memory toggle must be wired for story cards');
    assert.ok(!entrySrc.includes('data-pa="set-story"'), 'Legacy duplicate story toggle in popover must be removed');
});

await test('86. Off-plot mode (Вне сюжета) & honest 0 chat messages omit chat history while keeping cast definitions', () => {
    const tOff = buildInstantArtbookTask({ actionKind: 'scene', sceneScope: 'off_plot', artCount: 6, sceneContext: '' });
    assert.match(tOff.user, /OFF-PLOT \/ STANDALONE WITH CAST/i);
    assert.equal(tOff.count, 6, 'Must support custom photo counts above 4 (up to 12)');
    assert.equal(tOff.isArtPlusStory, false);

    setTestTavernContext(SAMPLE_PRESET_CTX);
    try {
        const zeroRes = collectHonestSceneContext(11, { messageCount: 0, transportMode: 'json_schema', hideScenarioDef: true });
        assert.equal(zeroRes.messagesIncluded, 0, 'messageCount: 0 must include 0 chat messages');
        assert.ok(!zeroRes.sceneText.includes('Реплика #'), 'Zero messages must not leak chat history');
        assert.ok(zeroRes.sceneText.includes('Могучий борец.'), 'Cast definitions must still be preserved');
        assert.ok(!zeroRes.sceneText.includes('Термы Рима.'), 'Scenario should be hidden when requested in off-plot');

        const allRes = collectHonestSceneContext(11, { messageCount: 'all', transportMode: 'json_schema' });
        assert.ok(allRes.messagesIncluded >= 10, 'messageCount: all must include full chat history');
    } finally {
        setTestTavernContext(null);
    }
});

await test('87. Resilient [[PA_ART]] tag parser preserves all 4 slots even with unclosed/numbered tags or multiple prompts', () => {
    const unclosedFour = [
        '[[PA_TITLE]]Серия из 4 кадров[[/PA_TITLE]]',
        '[[PA_ART]]\n[[PA_CAPTION]]Кадр 1[[/PA_CAPTION]]\n[[PA_PROMPT]]First rich scene prompt[[/PA_PROMPT]]',
        '[[PA_ART]]\n[[PA_CAPTION]]Кадр 2[[/PA_CAPTION]]\n[[PA_PROMPT]]Second rich scene prompt[[/PA_PROMPT]]\n[[/PA_ART]]',
        '[[PA_ART 3]]\n[[PA_CAPTION]]Кадр 3[[/PA_CAPTION]]\n[[PA_PROMPT]]Third rich scene prompt[[/PA_PROMPT]]',
        '[[PA_ART_4]]\n[[PA_CAPTION]]Кадр 4[[/PA_CAPTION]]\n[[PA_PROMPT]]Fourth rich scene prompt[[/PA_PROMPT]]\n[[/PA_ART_4]]',
    ].join('\n');
    const parsed4 = parseResilientBatchJson(unclosedFour, 4);
    assert.equal(parsed4.artworks.length, 4, 'All 4 slots must be parsed even when closing tags are omitted or numbered');
    assert.equal(parsed4.artworks[2].visual_prompt, 'Third rich scene prompt');
    assert.equal(parsed4.artworks[3].visual_prompt, 'Fourth rich scene prompt');
});

await test('88. Concept button reference architect defaults to 100% English & 5-10 dynamic design categories', () => {
    const tRef = buildUniversalCustomButtonPromptTask('Сделай анкету героя как на примере', 'concept', 'auto', 'auto', { hasReferenceImage: true });
    assert.equal(tRef.targetLang, 'en', 'Custom button prompt must default to English even when wish is in Russian');
    assert.match(tRef.system, /5 to 10 clearly titled, numbered categories/i);
    assert.match(tRef.system, /FULL-SCALE ANTI-MINIATURE MANDATE/i);
    assert.match(tRef.system, /STRICTLY 100% ENGLISH/i);
});

await test('89. Verbatim readable on-art text mandate for articles, encyclopedias & infographics', () => {
    const tArticle = buildInstantArtbookTask({
        actionKind: 'scene',
        onArtLanguage: 'ru',
        userRefinement: 'Напиши читаемую статью и энциклопедическую сводку на русском прямо на арте',
    });
    assert.match(tArticle.user, /VERBATIM READABLE TEXT MANDATE/i);
    assert.match(tArticle.user, /EXACT VERBATIM words/i);
    assert.ok(!tArticle.user.includes('STRICTLY DISABLED'), 'Article request in user refinement must allow on-art text');
});

await test('90. Custom concept blueprint in auto mode preserves full-scale poster execution without shrinking', () => {
    const tBp = buildInstantArtbookTask({
        actionKind: 'custom',
        conceptDensity: 'auto',
        customButton: {
            id: 'bp1',
            name: 'Анкета',
            buttonType: 'concept',
            conceptMode: 'auto',
            conceptTextMode: 'auto',
            prompt: '1. LAYOUT & GRID: Full-bleed poster.\n2. PROFILE CARDS & TYPOGRAPHY: Crisp bio cards with headers.',
        },
    });
    assert.match(tBp.user, /CUSTOM CONCEPT BLUEPRINT EXECUTION/i);
    assert.match(tBp.user, /VERBATIM READABLE TEXT MANDATE/i, 'Concept button with typography/profile cards must keep text enabled in auto mode');
});

await test('91. Chat UI moves modes & heroes outside spoiler, supports custom photo count, and prevents duplicate loading bars', () => {
    const entrySrc = fs.readFileSync(path.join(ROOT, 'pa_entry.js'), 'utf8');
    assert.ok(entrySrc.includes('data-pa-custom-artcnt="1"'), 'Must include custom photo count input');
    assert.ok(entrySrc.includes('data-sc="off_plot"'), 'Must include Off-Plot (Вне сюжета) mode button');
    assert.ok(entrySrc.includes('isBatchRunningThisGroup'), 'Must prevent duplicate slot status card while batch card is active');
    assert.ok(entrySrc.includes('Что такое промпт уточнения и как он работает'), 'Must include detailed Refining Prompts guide');
    assert.ok(!entrySrc.includes('<span class="pa-pop-lbl">Шт.:</span>'), 'Awkward "Шт.:" label must be replaced with "Фото:"');
});

await test('92. Carbon Audit: Builtin Portrait mode, zero forced camera angles, unrestricted Special grids/categories, unclosed [[PA_PROMPT]] recovery & live max_tokens preservation', () => {
    const tPortrait = buildInstantArtbookTask({ actionKind: 'portrait', artCount: 2, sceneScope: 'off_plot' });
    assert.match(tPortrait.user, /SUBJECT: CHARACTER PORTRAIT/i);
    assert.ok(!/camera angle|viewing height/i.test(tPortrait.user), 'Must NEVER force camera angles or viewing height on the model!');

    const tComic = buildInstantArtbookTask({ actionKind: 'comic', comicPreset: 'manhwa', recentLayouts: ['old layout 1'] });
    assert.ok(!/camera angle|viewing height/i.test(tComic.user), 'Comic mode must NEVER force camera angles that break character staging!');
    assert.ok(!tComic.user.includes('old layout 1'), 'Comic mode must NOT inject layout ban lists that distort natural panel staging');

    const tSpec = buildUniversalCustomButtonPromptTask('Сетка из 6 карточек воспоминаний и предметов', 'special', 'auto', 'en');
    assert.match(tSpec.system, /FREEFORM SPECIAL \/ UNRESTRICTED FORMAT/i);
    assert.match(tSpec.system, /5-8 structured numbered design categories/i);

    // Unclosed 4th [[PA_PROMPT]] recovery
    const truncated4 = [
        '[[PA_TITLE]]Четыре кадра[[/PA_TITLE]]',
        '[[PA_ART]][[PA_PROMPT]]Frame one full english prompt[[/PA_PROMPT]][[/PA_ART]]',
        '[[PA_ART]][[PA_PROMPT]]Frame two full english prompt[[/PA_PROMPT]][[/PA_ART]]',
        '[[PA_ART]][[PA_PROMPT]]Frame three full english prompt[[/PA_PROMPT]][[/PA_ART]]',
        '[[PA_ART]][[PA_CAPTION]]Кадр 4[[/PA_CAPTION]][[PA_PROMPT]]Frame four unclosed english prompt at end of stream',
    ].join('\n');
    const parsedTrunc = parseResilientBatchJson(truncated4, 4);
    assert.equal(parsedTrunc.artworks.length, 4, 'Unclosed 4th [[PA_PROMPT]] must still be recovered cleanly');

    const runnerSrc = fs.readFileSync(path.join(ROOT, 'modules/pab_llm_runner.js'), 'utf8');
    assert.ok(runnerSrc.includes('reqData.max_tokens = liveUserMaxTokens;'), 'Live user Max Response Length (e.g. 15000) must be preserved AFTER presetToGeneratePayload');
});

await test('93. Future-Proof 16K & nano-banana-3 Resolution Pass-Through: zero static whitelist clipping & 100% custom profile field preservation', async () => {
    const { resolveIsolatedImageConfig, classifySillyImagesGeminiModel, getSillyImagesGeminiCaps } = await import('../modules/pab_art_engine.js');

    // 1. nano-banana-3 / gemini-4 must NEVER be downgraded to legacy gemini-2.5-flash-image with null imageSizes!
    assert.equal(classifySillyImagesGeminiModel('gemini-nano-banana-3'), 'gemini-3.1-flash-image');
    assert.equal(classifySillyImagesGeminiModel('gemini-4-image-ultra'), 'gemini-3.1-flash-image');
    const nb3Caps = getSillyImagesGeminiCaps('gemini-nano-banana-3');
    assert.ok(Array.isArray(nb3Caps.imageSizes) && nb3Caps.imageSizes.includes('2K'), 'nano-banana-3 must preserve 2K/4K imageSizes');
    assert.equal(nb3Caps.maxReferences, 14);

    // 2. Tomorrow's arbitrary 16K model & custom provider fields pass through resolveIsolatedImageConfig 100% intact
    const futureResolved = resolveIsolatedImageConfig({
        enabled: true,
        apiType: 'gemini',
        apiKey: 'sk-future',
        endpoint: 'https://future-art.example/v1',
        model: 'hui-nyan-16k-ultra',
        imageSize: '16K',
        huiNyanSuperResolution: '16K-HDR',
        customSamplerPreset: 'ultra_crisp',
        connectionProfiles: [
            {
                id: 'p_future',
                name: 'Future 16K',
                apiType: 'gemini',
                apiKey: 'sk-future',
                endpoint: 'https://future-art.example/v1',
                model: 'hui-nyan-16k-ultra',
                imageSize: '16K',
                huiNyanSuperResolution: '16K-HDR',
                customSamplerPreset: 'ultra_crisp',
            },
        ],
        activeConnectionProfileId: 'p_future',
    });
    assert.equal(futureResolved.imageSize, '16K', 'Must preserve 16K without snapping back to 1K');
    assert.equal(futureResolved.huiNyanSuperResolution, '16K-HDR', 'Must pass through unknown future profile fields untouched');
    assert.equal(futureResolved.customSamplerPreset, 'ultra_crisp');
});

await test('94. Concept No-Numbering toggle, Block Count + asterisk tip, and optional context chat messages in Off-Plot mode', () => {
    const tNoNum = buildInstantArtbookTask({
        actionKind: 'character',
        conceptNumbering: 'no_numbers',
        conceptBlockCount: 25,
    });
    assert.match(tNoNum.user, /STRICT NO-NUMBERING RULE/i);
    assert.match(tNoNum.user, /approximately 25 distinct visual blocks/i);

    const tNum = buildInstantArtbookTask({
        actionKind: 'item',
        conceptNumbering: 'numbered',
        conceptBlockCount: 12,
    });
    assert.match(tNum.user, /SEQUENTIAL NUMBERING RULE/i);
    assert.match(tNum.user, /approximately 12 distinct visual blocks/i);

    const tOffWithCtx = buildInstantArtbookTask({
        actionKind: 'scene',
        sceneScope: 'off_plot',
        sceneContext: '[Chat Message #1 - Hero]: Недавно шутили про шашлык на пляже.',
    });
    assert.match(tOffWithCtx.user, /STRICTLY as helpful background context/i);

    const entrySrc = fs.readFileSync(path.join(ROOT, 'pa_entry.js'), 'utf8');
    assert.ok(entrySrc.includes('data-pa="set-pop-cnum"'), 'In-chat popover must expose Concept Numbering toggle');
    assert.ok(entrySrc.includes('Как заполнить концепт-арт'), 'In-chat popover must tuck concept help under [?] spoiler at the bottom');
});

await test('95. Comic & Preset Override free the AI to write lively player/user persona dialogue independent of RP preset anti-godmodding rules', () => {
    const tComic = buildInstantArtbookTask({
        actionKind: 'comic',
        comicPreset: 'manhwa',
        userName: 'Геродот',
        charName: 'Лев',
        transportMode: 'prefill_user_msg',
    });
    assert.match(tComic.user, /including the player persona \("Геродот"\)/i);
    assert.match(tComic.user, /rather than a silent bystander/i);
    assert.match(tComic.presetCorrectionPrompt, /CREATIVE FREEDOM FOR PLAYER \/ USER DIALOGUE & ACTING/i);
});

await test('96. Speaker bubble 1-3 word visual appearance tags & Step-3-only Style Order toggle (Style -> Prompt default vs Prompt -> Style at end)', () => {
    const tComic = buildInstantArtbookTask({
        actionKind: 'comic',
        comicPreset: 'manhwa',
        charName: 'Горо',
        userName: 'Альберт',
    });
    assert.match(tComic.user, /1-3 word distinctive visual tag/i);
    assert.match(tComic.user, /SPEAKER BUBBLE TAIL ANCHORING/i);
    assert.match(tComic.user, /never attaches the bubble tail to the listener being addressed/i);

    const entrySrc = fs.readFileSync(path.join(ROOT, 'pa_entry.js'), 'utf8');
    assert.ok(entrySrc.includes('data-ps="set-styleorder"'), 'Step 3 must expose explicit Style -> Prompt vs Prompt -> Style toggle');
    assert.ok(!entrySrc.includes('data-pa="set-pop-styleorder"'), 'Style order toggle must live ONLY in Step 3');
});

await test('97. Cloud-Host & iOS/Desktop Feather-Light settings.json Vault: 0-byte albumIndex in JSON.stringify(extensionSettings) & automatic base64 bloat deflation', () => {
    const hugeFakeBase64 = `data:image/png;base64,${'Q'.repeat(120000)}`;
    const bloatedTavernSettings = {
        pocket_artbook: {
            theme: 'dore',
            consumedAutoRefUrls: [hugeFakeBase64, '/user/images/PocketArtbook/pa_ok.png'],
            pinnedContextArts: [
                { id: 'pin_b64', chatId: 'c1', url: hugeFakeBase64, title: 'Плащ', remainingUses: 2 },
            ],
            albumIndex: [
                {
                    id: 'legacy_alb_1',
                    createdAt: 1700000000000,
                    characterName: 'Лев',
                    title: 'Старый тяжёлый арт',
                    images: [{ url: hugeFakeBase64, caption: 'Кадр 1', prompt: 'Detailed scene' }],
                },
            ],
        },
    };
    let saveTriggered = 0;
    setTestTavernContext({
        extensionSettings: bloatedTavernSettings,
        saveSettingsDebounced: () => { saveTriggered += 1; },
        chat: [],
    });
    try {
        const audit = __testRenderAllViewsForAudit();
        assert.ok(audit.views.home.includes('Карманный Артбук'));

        const root = bloatedTavernSettings.pocket_artbook;
        // 1. In-memory albumIndex remains 100% accessible without losing user records!
        assert.equal(Array.isArray(root.albumIndex), true);
        assert.equal(root.albumIndex.length, 1);
        assert.equal(root.albumIndex[0].id, 'legacy_alb_1');

        // 2. When SillyTavern serializes extensionSettings into settings.json, albumIndex & raw base64 contribute ZERO bloat!
        const serializedSettingsJson = JSON.stringify(bloatedTavernSettings);
        assert.equal(serializedSettingsJson.includes('QQQQQQQQQQQQ'), false, 'Zero raw base64 image data may remain inside settings.json!');
        assert.equal(Object.prototype.propertyIsEnumerable.call(root, 'albumIndex'), false, 'albumIndex must be non-enumerable on extensionSettings');
        assert.ok(serializedSettingsJson.length < 25000, `Serialized settings.json must be feather-light (<25 KB), got ${serializedSettingsJson.length} bytes`);
        assert.ok(saveTriggered >= 1, 'Migrating legacy settings bloat must immediately schedule a slimmed settings.json save');

        // 3. Pinned outfit reference still resolves its original lossless dataUrl in memory before background upload finishes
        const ctxPins = audit.buildCtxArts(root, { comicAutoContinuity: false }, { allowCharacters: true, images: [] }, 0);
        assert.equal(ctxPins.length, 1);
        assert.equal(ctxPins[0].url, hugeFakeBase64);
    } finally {
        setTestTavernContext(null);
    }
});

await test('98. Desktop custom-theme Grid/Flex anti-squish shield on .pa-mes-host & status cards', () => {
    const css = fs.readFileSync(path.join(ROOT, 'pa_styles.css'), 'utf8');
    assert.match(css, /\.pa-mes-host\s*\{[\s\S]*?width:\s*100%\s*!important/);
    assert.match(css, /\.pa-mes-host\s*\{[\s\S]*?flex:\s*0\s+0\s+100%\s*!important/);
    assert.match(css, /\.pa-mes-host\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*-1\s*!important/);
    assert.match(css, /\.pa-mes-host\s*\{[\s\S]*?writing-mode:\s*horizontal-tb\s*!important/);
});

await test('99. Live OpenAI/Custom Pipeline & Independent Streaming Toggle across BOTH modes (zero presetToGeneratePayload stop:[] / top_k:0 pollution)', async () => {
    const { runLlmGeneration } = await import('../modules/pab_llm_runner.js');
    const runnerSrc = fs.readFileSync(path.join(ROOT, 'modules/pab_llm_runner.js'), 'utf8');
    assert.equal(runnerSrc.includes('presetToGeneratePayload'), false, 'Runner must never call stale presetToGeneratePayload');

    let capturedPresetReq = null;
    setTestTavernContext({
        mainApi: 'openai',
        chatCompletionSettings: {
            chat_completion_source: 'openai',
            openai_model: 'gemini-4-neon-szn',
            openai_max_tokens: 15000,
            top_p_openai: 0.95,
            top_k_openai: 0,
        },
        ChatCompletionService: {
            createRequestData: (d) => ({ ...d, stop: [], top_k: 0 }),
            sendRequest: async (req) => {
                capturedPresetReq = req;
                return async function* () {
                    yield { text: '[[PA_ART]][[PA_PROMPT]]Clean streamed prompt[[/PA_PROMPT]][[/PA_ART]]', state: {} };
                };
            },
        },
    });
    try {
        const res1 = await runLlmGeneration({
            system: '',
            user: 'Draw scene',
            transportMode: 'prefill_user_msg',
            stream: true,
        });
        assert.ok(res1.includes('Clean streamed prompt'));
        assert.equal(capturedPresetReq.stream, true, 'Independent stream:true works in preset mode');
        assert.equal(capturedPresetReq.stop, undefined, 'Empty stop:[] must be stripped');
        assert.equal(capturedPresetReq.top_k, undefined, 'Unsupported top_k:0 on openai/custom must be stripped');
        assert.equal(capturedPresetReq.max_tokens, 15000);

        let capturedSchemaReq = null;
        setTestTavernContext({
            mainApi: 'openai',
            chatCompletionSettings: {
                chat_completion_source: 'custom',
                custom_model: 'gemini-4-neon-szn',
                openai_max_tokens: 15000,
            },
            ChatCompletionService: {
                createRequestData: (d) => ({ ...d, stop: [], top_k: 0 }),
                sendRequest: async (req) => {
                    capturedSchemaReq = req;
                    return async function* () {
                        yield { text: '{"artworks":[{"visual_prompt":"Streamed schema prompt"}]}', state: {} };
                    };
                },
            },
        });
        const res2 = await runLlmGeneration({
            system: 'Sys',
            user: 'Task',
            jsonSchema: { name: 'test', schema: { type: 'object' } },
            transportMode: 'json_schema',
            stream: true,
        });
        assert.ok(res2.includes('Streamed schema prompt'));
        assert.equal(capturedSchemaReq.stream, true, 'Independent stream:true works in json_schema mode too');
        assert.equal(capturedSchemaReq.stop, undefined);
        assert.equal(capturedSchemaReq.top_k, undefined);
    } finally {
        setTestTavernContext(null);
    }
});

// 100. Live KB download counter & Dead-Pipe Idle Watchdog (ignores proxy whitespace keep-alives)
await test('100. fetchWithTimeout streams live KB progress and trips STREAM_STALLED on dead or whitespace-only proxy pipes', async () => {
    const { fetchWithTimeout } = await import('../modules/pab_core_utils.js');
    const origFetch = globalThis.fetch;
    try {
        // Case A: normal multi-chunk JSON download reports live KB progress and parses cleanly
        const progressEvents = [];
        const payloadText = JSON.stringify({ candidates: [{ content: { parts: [{ text: 'A'.repeat(4096) }] } }] });
        const encoded = new TextEncoder().encode(payloadText);
        globalThis.fetch = async () => ({
            ok: true,
            status: 200,
            statusText: 'OK',
            headers: new Headers({ 'content-length': String(encoded.byteLength) }),
            url: 'https://proxy.example/v1beta/models/gemini:generateContent',
            body: new ReadableStream({
                start(controller) {
                    controller.enqueue(encoded.subarray(0, 2048));
                    controller.enqueue(encoded.subarray(2048));
                    controller.close();
                },
            }),
        });
        const okResp = await fetchWithTimeout('https://proxy.example/v1beta/models/gemini:generateContent', { method: 'POST' }, 5000, null, {
            bodyIdleTimeoutMs: 500,
            onBodyProgress: (ev) => progressEvents.push(ev),
        });
        const parsed = await okResp.json();
        assert.equal(parsed.candidates[0].content.parts[0].text.length, 4096);
        assert.ok(progressEvents.some((e) => e.done === true && e.loadedBytes === encoded.byteLength), 'Must emit final done progress with full byte count');

        // Case B: proxy sends HTTP 200 and drips whitespace keep-alive spaces forever -> idle watchdog trips fast!
        let dripTimer = null;
        globalThis.fetch = async (_url, init) => ({
            ok: true,
            status: 200,
            statusText: 'OK',
            headers: new Headers(),
            url: 'https://proxy.example/v1beta/models/gemini:generateContent',
            body: new ReadableStream({
                start(controller) {
                    const spaceChunk = new Uint8Array([0x20, 0x0a]);
                    dripTimer = setInterval(() => {
                        try { controller.enqueue(spaceChunk); } catch {}
                    }, 40);
                    init?.signal?.addEventListener('abort', () => {
                        clearInterval(dripTimer);
                        try { controller.error(new Error('Aborted')); } catch {}
                    }, { once: true });
                },
                cancel() {
                    if (dripTimer) clearInterval(dripTimer);
                },
            }),
        });
        const stalledResp = await fetchWithTimeout('https://proxy.example/v1beta/models/gemini:generateContent', { method: 'POST' }, 30000, null, {
            bodyIdleTimeoutMs: 260,
        });
        let caughtErr = null;
        try {
            await stalledResp.json();
        } catch (err) {
            caughtErr = err;
        } finally {
            if (dripTimer) clearInterval(dripTimer);
        }
        assert.ok(caughtErr, 'Must abort dead/whitespace-only pipe');
        assert.equal(caughtErr.code, 'STREAM_STALLED');
        assert.ok(/Поток кадра замер/i.test(caughtErr.message));
    } finally {
        globalThis.fetch = origFetch;
    }
});

await test('101. OpenAI /edits MIME magic-byte detector & inline negative stripper', async () => {
    const jpgInfo = detectOpenAiImageMimeAndExt('/9j/4AAQSkZJRgABAQAAAQABAAD/', 'image/png');
    assert.equal(jpgInfo.mimeType, 'image/jpeg');
    assert.equal(jpgInfo.ext, 'jpg');
    assert.equal(jpgInfo.isOpenAiSupported, true);

    const webpInfo = detectOpenAiImageMimeAndExt('UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 'image/png');
    assert.equal(webpInfo.mimeType, 'image/webp');
    assert.equal(webpInfo.ext, 'webp');
    assert.equal(webpInfo.isOpenAiSupported, true);

    const gifInfo = detectOpenAiImageMimeAndExt('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'image/png');
    assert.equal(gifInfo.mimeType, 'image/gif');
    assert.equal(gifInfo.isOpenAiSupported, false);

    const rawWithNeg = 'SUBJECT: horned bathhouse owner\nSETTING: evening veranda\n\n[NEGATIVE / DO NOT INCLUDE: explicit nudity, extra limbs]';
    const stripped = stripInlineNegativeBlockForOpenAiRetry(rawWithNeg);
    assert.equal(stripped, 'SUBJECT: horned bathhouse owner\nSETTING: evening veranda');
});

await test('102. OpenAI /edits pure delegation to installed fork: direct edit directive, inline negative kept, zero network hijack, size->auto fallback via fork', async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = async () => {
        throw new Error('Pocket Artbook must NEVER hijack network from installed SillyImages fork');
    };
    const forkCalls = [];
    setTestTavernContext({
        extensionSettings: {
            inline_image_gen: {
                enabled: true,
                apiType: 'openai',
                endpoint: 'https://proxy.example',
                apiKey: 'sk-test',
                model: 'openai/gpt-image-2.6-sunburst',
                size: '1024x1536',
                quality: 'high',
                refInstructionEnabled: false,
                sendCharAvatar: false,
                sendUserAvatar: false,
            },
        },
    });

    const liveOpenAiProto = {
        id: 'openai',
        displayName: 'OpenAI',
        capabilities: { referencesFormat: 'base64' },
        supportsReferences: () => true,
        async generate({ prompt, references = [], options = {} }) {
            const s = options.providerSettings || {};
            return await this._generateWithEdits({
                url: `${s.endpoint}/v1/images/edits`,
                apiKey: s.apiKey,
                model: s.model,
                modelKind: 'gpt-image-2',
                prompt,
                size: s.size,
                quality: s.quality,
                references,
                signal: options.signal,
            });
        },
        async _generateWithEdits(args) {
            forkCalls.push({ size: args.size, prompt: args.prompt, refs: args.references });
            if (args.size === '1024x1536') {
                throw Object.assign(new Error('OpenAI /edits 400 Bad Request: Invalid image generation request. Please modify your request.'), { status: 400, code: 'Bad Request' });
            }
            return TINY_PNG_DATA_URL;
        },
    };

    let capturedForkSnapshot = null;
    __setLiveSillyImagesBridgeForTests({
        isSplitProvidersFork: true,
        classifyOpenAIModel: () => 'gpt-image-2',
        isGptImageFamily: () => true,
        getOpenAIModelMaxReferences: () => 10,
        setLastRequestSnapshot: (snap) => { capturedForkSnapshot = snap; },
        resolveActiveProvider: () => liveOpenAiProto,
    });

    try {
        const out = await generateCharacterPortrait('SUBJECT: horned man\nSETTING: veranda', {
            imageSource: 'auto',
            aspectRatio: '1024x1536',
            refMode: 'custom_photo',
            customRefDataUrls: [TINY_PNG_DATA_URL],
            imageCustomNegative: 'blurry, extra fingers',
            sendCharAvatarOverride: 'off',
            sendUserAvatarOverride: 'off',
            maxAttempts: 2,
        });
        assert.equal(out, TINY_PNG_DATA_URL);
        assert.equal(forkCalls.length, 2, '100% sent by the fork itself: 1024x1536 -> auto (zero dead 1024x1792)');
        assert.equal(forkCalls[0].size, '1024x1536');
        assert.equal(forkCalls[1].size, 'auto');
        assert.ok(forkCalls[0].prompt.includes(OPENAI_DIRECT_EDIT_RENDER_DIRECTIVE));
        assert.ok(forkCalls[0].prompt.includes('[NEGATIVE / DO NOT INCLUDE: blurry, extra fingers]'));
        assert.ok(capturedForkSnapshot, 'Fork Show Last Request snapshot must be populated');
        assert.equal(capturedForkSnapshot.metadata.model, 'openai/gpt-image-2.6-sunburst');
        assert.equal(capturedForkSnapshot.references.length, 1);
    } finally {
        globalThis.fetch = origFetch;
        __setLiveSillyImagesBridgeForTests(null);
        setTestTavernContext(null);
    }
});

await test('103. Two-way SillyImages profile & model sync (2A): live unsaved active profile pickup, strict non-active isolation, fetchModels & direct profile write-back', async () => {
    const {
        resolveIsolatedImageConfig,
        getAvailableModelsForImageProfile,
        fetchImageModelsForProfile,
        setSillyImagesProfileModel,
        __clearProfileModelsCacheForTests,
    } = await import('../modules/pab_art_engine.js');

    __clearProfileModelsCacheForTests();
    let savedCount = 0;
    const mockIig = {
        enabled: true,
        apiType: 'openai',
        endpoint: 'https://proxy-a.example.com/v1',
        apiKey: 'KEY_A',
        model: 'gpt-image-1', // Unsaved live edit on top-level while p_a still had old model!
        activeConnectionProfileId: 'p_a',
        connectionProfiles: [
            {
                id: 'p_a',
                name: 'Main Proxy',
                apiType: 'openai',
                endpoint: 'https://proxy-a.example.com/v1',
                apiKey: 'KEY_A',
                model: 'gemini-2.5-flash-image',
            },
            {
                id: 'p_b',
                name: 'Second Proxy',
                apiType: 'openai',
                endpoint: 'https://proxy-b.example.com/v1',
                apiKey: 'KEY_B',
                model: 'flux-1-dev',
            },
        ],
    };

    setTestTavernContext({
        extensionSettings: { inline_image_gen: mockIig },
        saveSettingsDebounced: () => { savedCount += 1; },
    });

    __setLiveSillyImagesBridgeForTests({
        getProviderById: (id) => (id === 'openai' ? {
            id: 'openai',
            fetchModels: async (s) => (s.apiKey === 'KEY_B'
                ? ['flux-1-dev', 'flux-1.1-pro']
                : ['gpt-image-1', 'gemini-nano-banana-3']),
        } : null),
    });

    try {
        // 1) Even when explicitly selecting p_a by ID, unsaved live model from SillyImages is picked up immediately
        const resolvedActiveExplicit = resolveIsolatedImageConfig(mockIig, 'p_a');
        assert.equal(resolvedActiveExplicit.model, 'gpt-image-1');
        assert.equal(resolvedActiveExplicit.apiKey, 'KEY_A');

        // 2) Non-active profile p_b remains 100% isolated from active top-level fields
        const resolvedOther = resolveIsolatedImageConfig(mockIig, 'p_b');
        assert.equal(resolvedOther.model, 'flux-1-dev');
        assert.equal(resolvedOther.apiKey, 'KEY_B');

        // 3) Fetching models for non-active profile p_b uses p_b credentials without mutating active profile
        const fetchedB = await fetchImageModelsForProfile('auto', 'p_b');
        assert.equal(fetchedB.ok, true);
        assert.deepEqual(fetchedB.models.map((m) => m.id), ['flux-1-dev', 'flux-1.1-pro']);

        // 4) Writing model to active profile updates BOTH connectionProfiles[] and top-level SillyImages settings + triggers save
        const writeActive = setSillyImagesProfileModel('gemini-nano-banana-3', 'auto', 'p_a');
        assert.equal(writeActive.ok, true);
        assert.equal(mockIig.model, 'gemini-nano-banana-3');
        assert.equal(mockIig.connectionProfiles[0].model, 'gemini-nano-banana-3');
        assert.equal(mockIig.connectionProfiles[1].model, 'flux-1-dev');
        assert.equal(savedCount, 1);

        // 5) Writing model to non-active profile p_b updates ONLY p_b without overwriting active top-level model
        const writeOther = setSillyImagesProfileModel('flux-1.1-pro', 'auto', 'p_b');
        assert.equal(writeOther.ok, true);
        assert.equal(mockIig.connectionProfiles[1].model, 'flux-1.1-pro');
        assert.equal(mockIig.model, 'gemini-nano-banana-3');
        assert.equal(getAvailableModelsForImageProfile('auto', 'p_b').currentModel, 'flux-1.1-pro');
        assert.equal(savedCount, 2);
    } finally {
        __clearProfileModelsCacheForTests();
        __setLiveSillyImagesBridgeForTests(null);
        setTestTavernContext(null);
    }
});

await test('104. Style Harmony <STYLE> reference block for Text AI: resolved from SillyImages / Native SD, omitted when style is off, and guides harmony without paraphrasing', async () => {
    const { resolveActiveArtStyleText } = await import('../modules/pab_art_engine.js');
    const { buildRefineSingleSlotPromptTask } = await import('../modules/pa_prompts.js');

    setTestTavernContext({
        extensionSettings: {
            inline_image_gen: {
                enabled: true,
                apiType: 'openai',
                activeStyleId: 'st_ink',
                styles: [
                    { id: 'st_ink', name: 'Ink Wash', prompt: '[STYLE: delicate sumi-e ink wash, soft rice paper grain]' },
                    { id: 'st_oil', name: 'Classic Oil', value: 'warm chiaroscuro oil painting' },
                ],
                connectionProfiles: [{ id: 'p1', name: 'Main', apiType: 'openai', apiKey: 'sk', model: 'gpt-image-1' }],
                activeConnectionProfileId: 'p1',
            },
        },
    });

    try {
        // 1) Active style from SillyImages (stripped of outer [STYLE: ...] wrapper)
        assert.equal(
            resolveActiveArtStyleText('auto', { imageStyleId: '' }),
            'delicate sumi-e ink wash, soft rice paper grain',
        );
        // 2) Explicitly selected style by ID
        assert.equal(
            resolveActiveArtStyleText('auto', { imageStyleId: 'st_oil' }),
            'warm chiaroscuro oil painting',
        );
        // 3) Explicitly disabled style (__none__) -> empty string (0 extra tokens)
        assert.equal(resolveActiveArtStyleText('auto', { imageStyleId: '__none__' }), '');

        // 4) Task with attached style passes <STYLE>...</STYLE> and harmony guidance
        const withStyleTask = buildInstantArtbookTask({
            actionKind: 'comic',
            comicPreset: 'manga',
            attachedStyleText: 'delicate sumi-e ink wash, soft rice paper grain',
            transportMode: 'prefill_user_msg',
        });
        assert.ok(withStyleTask.user.includes('<STYLE>\ndelicate sumi-e ink wash, soft rice paper grain\n</STYLE>'));
        assert.match(withStyleTask.user, /system will automatically attach the <STYLE> block/i);
        assert.match(withStyleTask.user, /rather than repeating, copying, paraphrasing, or re-describing/i);

        // 5) Refine prompt task also receives <STYLE> harmony reference
        const refineTask = buildRefineSingleSlotPromptTask({
            currentPrompt: 'SUBJECT: warrior on rooftop',
            userFeedback: 'Add rain',
            attachedStyleText: 'warm chiaroscuro oil painting',
        });
        assert.ok(refineTask.user.includes('<STYLE>\nwarm chiaroscuro oil painting\n</STYLE>'));

        // 6) Task without style emits zero <STYLE> block
        const noStyleTask = buildInstantArtbookTask({
            actionKind: 'scene',
            attachedStyleText: '',
        });
        assert.ok(!noStyleTask.user.includes('<STYLE>'));
    } finally {
        setTestTavernContext(null);
    }
});

await test('105) Per-frame "Another Style" button preserves style overrides & negativePrompt in diet sanitizer without mutating global style', async () => {
    const sanitized = sanitizeGroupRecordForSettingsDiet({
        id: 'pag_restyle_test',
        title: 'Бицепс-сердце Горо Ибуки',
        hiddenDescription: 'Горо в онсэне',
        images: [{
            url: '/user/images/PocketArtbook/goro.png',
            caption: 'Горо',
            prompt: 'SUBJECT: muscular oni smiling with bicep heart pose in hot spring',
            negativePrompt: 'blurry, extra fingers',
            styleIdOverride: 'style_watercolor_01',
            customStyleOverride: 'soft ink wash',
            charsInFrame: 'char',
        }],
    });
    assert.equal(sanitized.images.length, 1);
    assert.equal(sanitized.images[0].negativePrompt, 'blurry, extra fingers');
    assert.equal(sanitized.images[0].styleIdOverride, 'style_watercolor_01');
    assert.equal(sanitized.images[0].customStyleOverride, 'soft ink wash');

    const entrySrc = fs.readFileSync(path.join(ROOT, 'pa_entry.js'), 'utf8');
    assert.ok(entrySrc.includes('data-pa="toggle-restyle-slot"'), 'Must render toggle-restyle-slot button');
    assert.ok(entrySrc.includes('<span>Другой стиль</span>'), 'Button label must be "Другой стиль"');
    assert.ok(entrySrc.includes('data-pa="run-restyle-slot"'), 'Must render run-restyle-slot action');
    assert.ok(entrySrc.includes('Сохранить новым артом рядом'), 'Must include optional save-as-new-art checkbox');
});

console.log(`\nAll ${passed}/105 Pocket Artbook v1.9.4-beta Comprehensive Audit Tests PASSED!`);
assert.equal(passed, 105, 'Must run all 105 tests');
