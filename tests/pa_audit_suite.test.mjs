import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
    STYLE_ONLY_REF_INSTRUCTION,
    SCENE_AWARE_REF_INSTRUCTION,
    ARTBOOK_BATCH_JSON_SCHEMA,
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
} from '../modules/pa_runtime_helpers.js';
import {
    buildPresetAlignedMessages,
    filterPresetPromptBlock,
    stripActiveChatMacrosFromPresetBlock,
    runLlmGeneration,
} from '../modules/pab_llm_runner.js';
import {
    __setLiveSillyImagesBridgeForTests,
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
        assert.ok(keys.length >= 12);
        for (const k of keys) {
            const html = views[k];
            assert.ok(typeof html === 'string' && html.length > 40, `View ${k} must render non-empty HTML`);
            assert.equal(/\bundefined\b/.test(html), false, `View "${k}" leaked literal "undefined"!`);
            assert.equal(/\bNaN\b/.test(html), false, `View "${k}" leaked literal "NaN"!`);
            assert.equal(html.includes('[object Object]'), false, `View "${k}" leaked "[object Object]"!`);
        }
        assert.ok(views.home.includes('Комиксы и Концепт-арты'), 'Home screen must display dedicated Комиксы и Концепт-арты row');
        assert.ok(views.sub_transport.includes('Текстовое определение {{user}}'), 'Transport screen must display 4 clean data checkboxes');
        assert.ok(views.sub_transport.includes('Текстовое определение {{char}}'));
        assert.ok(views.sub_transport.includes('Текстовое определение Сценария'));
        assert.ok(views.sub_transport.includes('Информацию из Лорбуков'));
        assert.ok(views.sub_formats.includes('Богатая многокадровая мозаика'), 'Formats screen must include Concept Density levels');
    } finally {
        setTestTavernContext(null);
    }
});

await test('14. CHANGELOG.md, README.md, README.ru.md, and manifest.json match current version v1.6.1-beta', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
    assert.equal(manifest.version, '1.6.1-beta');
    assert.ok(fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8').includes('[1.6.1-beta]'));
    assert.ok(fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8').includes('v1.6.1-beta'));
    assert.ok(fs.readFileSync(path.join(ROOT, 'README.ru.md'), 'utf8').includes('v1.6.1-beta'));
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

await test('17. Pure Scene mode (multi-frame) requests distinct camera angles and beats', () => {
    const t = buildInstantArtbookTask({ actionKind: 'scene', artCount: 3 });
    assert.match(t.user, /series of 3 distinct cinematic camera angles/);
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

await test('28. Comic preset Bara & all 6 comic formats mandate visual_prompt integration', () => {
    assert.equal(COMIC_PRESET_OPTIONS.length, 6);
    for (const cp of COMIC_PRESET_OPTIONS) {
        const rules = buildComicFormatRules(cp.id, 'Extra dynamic');
        assert.match(rules, /MANDATORY VISUAL PROMPT INTEGRATION/);
        assert.match(rules, /USER GLOBAL COMIC PREFERENCE: Extra dynamic/);
    }
    const bara = buildComicFormatRules('bara');
    assert.match(bara, /BARA MANGA \/ BARA COMIC/);
});

await test('29. Comic delivery: single_page with speech bubbles', () => {
    const t = buildInstantArtbookTask({ actionKind: 'comic', comicDelivery: 'single_page', comicPreset: 'bara', artCount: 1 });
    assert.equal(t.isArtPlusStory, false);
    assert.match(t.user, /MULTI-PANEL COMIC PAGE ON ONE SINGLE CANVAS/);
    assert.match(t.user, /BARA MANGA/);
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

await test('36. Story Development mode ("new_scene") requires spoken dialogues in hidden memory note', () => {
    const t = buildInstantArtbookTask({ actionKind: 'scene', sceneScope: 'new_scene' });
    assert.match(t.user, /STORY DEVELOPMENT \/ NEW SCENE/);
    assert.match(t.user, /MANDATORY DIALOGUES & EVENTS IN HIDDEN MEMORY NOTE/);
});

// ── LAYER 3: REFINING DOCTOR, CUSTOM BUTTONS, SCHEMAS & PARSERS (Tests 37-56) ──
await test('37. Visible story caption enforces strict anti-copypaste law', () => {
    const t = buildInstantArtbookTask({ actionKind: 'scene', withStoryCaption: true });
    assert.match(t.user, /STRICT ANTI-COPYPASTE LAW/);
});

await test('38. Recent layouts anti-repeat list keeps last 8 signatures cleanly', () => {
    const layouts = Array.from({ length: 12 }, (_, i) => `layout #${i + 1}`);
    const t = buildInstantArtbookTask({ actionKind: 'scene', recentLayouts: layouts });
    assert.ok(!t.user.includes('layout #4') && t.user.includes('layout #5') && t.user.includes('layout #12'));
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

await test('73. resolveEffectiveRefOptions enforces per-frame character guard (none / char_only / user_only / both)', () => {
    const { resolveEffectiveRefOptions } = __testRenderAllViewsForAudit();
    const cfg = { sendCharAvatar: true, sendUserAvatar: true, useExtraSiRefs: true, imageRefMode: 'auto_lorebook' };

    const rBoth = resolveEffectiveRefOptions(cfg, 'Дарий и Альберт', true, 'both');
    assert.equal(rBoth.sendCharAvatarOverride, 'on');
    assert.equal(rBoth.sendUserAvatarOverride, 'on');

    const rChar = resolveEffectiveRefOptions(cfg, 'Дарий', true, 'char_only');
    assert.equal(rChar.sendCharAvatarOverride, 'on');
    assert.equal(rChar.sendUserAvatarOverride, 'off');

    const rUser = resolveEffectiveRefOptions(cfg, 'Альберт', true, 'user_only');
    assert.equal(rUser.sendCharAvatarOverride, 'off');
    assert.equal(rUser.sendUserAvatarOverride, 'on');

    const rNone = resolveEffectiveRefOptions(cfg, 'Пустой зал', true, 'none');
    assert.equal(rNone.refMode, 'off');
    assert.equal(rNone.sendCharAvatarOverride, 'off');
    assert.equal(rNone.sendUserAvatarOverride, 'off');
});

await test('74. Live generateCharacterPortrait puts signed {{char}} & {{user}} photos FIRST ahead of 6 "always" lorebook refs & injects identity labels even when sendRefDescriptions=false!', async () => {
    let capturedPrompt = '';
    let capturedRefs = [];
    let capturedAspect = '';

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
        assert.ok(capturedPrompt.includes('Attached Reference Image #1 (Дарий): IDENTITY PHOTO FOR CHARACTER "Дарий"'), 'Photo #1 must be signed as Character Дарий even when sendRefDescriptions is false!');
        assert.ok(capturedPrompt.includes('Attached Reference Image #2 (Альберт): IDENTITY PHOTO FOR USER PERSONA "Альберт"'), 'Photo #2 must be signed as User Persona Альберт ahead of all 6 extra lorebook refs!');
        assert.ok(!capturedPrompt.includes('Lorebook desc 0'), 'Non-hero lorebook descriptions must still respect sendRefDescriptions=false');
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

console.log(`\nAll ${passed}/75 Pocket Artbook v1.6.1-beta Comprehensive Audit Tests PASSED!`);
assert.equal(passed, 75, 'Must run all 75 tests');
