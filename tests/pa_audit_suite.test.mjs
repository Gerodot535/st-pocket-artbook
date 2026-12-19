import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
    ARTBOOK_BATCH_JSON_SCHEMA,
    UNIVERSAL_BUTTON_JSON_SCHEMA,
    ADDON_PROMPT_AI_JSON_SCHEMA,
    SLOT_REFINE_JSON_SCHEMA,
    COMIC_DELIVERY_OPTIONS,
    resolveBuiltinAllowCharacters,
    buildInstantArtbookTask,
    buildRefineSingleSlotPromptTask,
    buildUniversalCustomButtonPromptTask,
    buildAddonPromptWithAiTask,
    resolveRequestedHelperPromptLanguage,
} from '../modules/pa_prompts.js';
import {
    cleanHangulAndHtml,
    extractSillyImagesFromChat,
    collectHonestSceneContext,
    parseResilientBatchJson,
    parseHelperPromptResponse,
    injectArtbookIntoOutgoingPrompt,
} from '../modules/pa_runtime_helpers.js';
import {
    buildPresetAlignedMessages,
    filterPresetPromptBlock,
} from '../modules/pab_llm_runner.js';
import {
    setTestTavernContext,
} from '../modules/pab_core_utils.js';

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

let passed = 0;
async function test(name, fn) {
    await fn();
    passed++;
    console.log(`  [PASS] ${name}`);
}

console.log('Running Pocket Artbook v1.5.0-beta Pre-GitHub Release Audit Suite...');

await test('Zero emojis in code/CSS/prompts, zero 999px pills, and zero leftover NexusMatch dead files', () => {
    assert.equal(fs.existsSync(path.join(ROOT, 'modules/pab_media_vault.js')), false, 'Dead pab_media_vault.js must be deleted');
    assert.equal(fs.existsSync(path.join(ROOT, 'modules/pab_card_v2_io.js')), false, 'Dead pab_card_v2_io.js must be deleted');
    const emojiRe = /[\p{Extended_Pictographic}]/gu;
    for (const rel of CODE_FILES) {
        const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        const em = txt.match(emojiRe) || [];
        assert.equal(em.length, 0, `Emoji found in ${rel}: ${em.join(',')}`);
        assert.equal(txt.includes('999px'), false, `Forbidden 999px pill in ${rel}`);
        assert.equal(/NexusMatch/i.test(txt), false, `Leftover NexusMatch reference in ${rel}`);
    }
});

await test('Every SVG in pa_entry.js carries explicit width and height & Album/Multi-Frame CSS prevents squishing and cropping', () => {
    const src = fs.readFileSync(path.join(ROOT, 'pa_entry.js'), 'utf8');
    const svgs = src.match(/<svg\b[^>]*>/g) || [];
    assert.ok(svgs.length >= 16);
    for (const tag of svgs) {
        assert.match(tag, /\bwidth="\d+"/);
        assert.match(tag, /\bheight="\d+"/);
    }
    const css = fs.readFileSync(path.join(ROOT, 'pa_styles.css'), 'utf8');
    assert.match(css, /\.ps-album-item[\s\S]*?flex-shrink:\s*0\s*!important/);
    assert.match(css, /\.pa-chat-images-multi img[\s\S]*?object-fit:\s*contain/);
    assert.match(css, /\.pa-mes-host\s*\{[\s\S]*?--ps-accent:/);
});

await test('Pure Scene mode is neither comic nor concept sheet', () => {
    const t = buildInstantArtbookTask({ actionKind: 'scene', artCount: 1, sceneContext: 'Вечер у камина.' });
    assert.match(t.user, /PURE CINEMATIC SCENE ILLUSTRATION/);
    assert.match(t.user, /NOT a comic page and NOT a concept reference sheet/);
});

await test('No-characters rule strictly enforced for Location, Item, Map, custom buttons, and AI slot refinement', () => {
    assert.equal(resolveBuiltinAllowCharacters('item'), false);
    assert.equal(resolveBuiltinAllowCharacters('map'), false);
    assert.equal(resolveBuiltinAllowCharacters('location'), false, 'Location must exclude characters automatically!');
    assert.equal(resolveBuiltinAllowCharacters('scene'), true);

    for (const kind of ['item', 'map', 'location']) {
        const task = buildInstantArtbookTask({ actionKind: kind, artCount: 1 });
        assert.match(task.user, /STRICT NO-CHARACTERS RULE/);
        assert.match(task.user, /no people, no humans, no characters in frame/);
    }

    const slotRefineNoChars = buildRefineSingleSlotPromptTask({
        currentPrompt: 'Ancient sword on pedestal',
        userFeedback: 'Make blade bigger',
        allowCharacters: false,
        forceTextless: true,
    });
    assert.match(slotRefineNoChars.user, /STRICT NO-CHARACTERS RULE/);
    assert.match(slotRefineNoChars.system, /STRICTLY DISABLED/);

    const customNoChars = buildUniversalCustomButtonPromptTask('Чертеж корабля', 'special', false);
    assert.match(customNoChars.system, /CHARACTERS: FORBIDDEN/);
});

await test('Refining prompts hold SUPREME OVERRIDE PRIORITY in Recency Zone AFTER chat history & never touch Art-Gen', () => {
    for (const opt of COMIC_DELIVERY_OPTIONS) {
        assert.equal(opt.modelsHint, undefined, 'No model restriction hints allowed on Art+Story');
    }
    const longScene = 'Длинная история чата. '.repeat(400);
    const comicArtStory = buildInstantArtbookTask({
        actionKind: 'comic',
        artCount: 1,
        comicDelivery: 'art_plus_story',
        sceneContext: longScene,
        activeRefiningPrompts: ['<CINEMATIC_CENSORSHIP> Always frame waist-up with dramatic steam </CINEMATIC_CENSORSHIP>'],
        transportMode: 'prefill_user_msg',
    });
    assert.equal(comicArtStory.isArtPlusStory, true);
    assert.equal(comicArtStory.count, 1);
    assert.match(comicArtStory.user, /SILENT TEXTLESS MULTI-PANEL COMIC PAGE ON 1 SINGLE ARTWORK/);
    assert.match(comicArtStory.user, /SUPREME OVERRIDE PRIORITY/);
    assert.match(comicArtStory.presetCorrectionPrompt, /MANDATORY FINAL CHECK/);

    const posHistory = comicArtStory.user.indexOf('### ROLEPLAY SCENE CONTEXT:');
    const posRefining = comicArtStory.user.indexOf('### USER MANDATORY REFINING RULES');
    const posOutput = comicArtStory.user.indexOf('### STRICT TAGGED OUTPUT FORMAT');
    assert.ok(posHistory > 0 && posRefining > posHistory && posOutput > posRefining, 'Refining rules must be placed AFTER long chat history right before output tags!');

    const jsonTask = buildInstantArtbookTask({
        actionKind: 'comic',
        artCount: 3,
        comicDelivery: 'art_plus_story',
        transportMode: 'json_schema',
    });
    assert.equal(jsonTask.count, 3);
    assert.match(jsonTask.system, /NEVER copy the XML tags/);

    const aiAddon = buildAddonPromptWithAiTask('Киношная светотень', 'chat', 'Готический особняк');
    assert.match(aiAddon.system, /NEVER directly to the image generator/);
    assert.equal(ARTBOOK_BATCH_JSON_SCHEMA.returnInvalid, true);
    assert.equal(UNIVERSAL_BUTTON_JSON_SCHEMA.returnInvalid, true);
    assert.equal(ADDON_PROMPT_AI_JSON_SCHEMA.returnInvalid, true);
    assert.equal(SLOT_REFINE_JSON_SCHEMA.returnInvalid, true);
});

await test('Preset <DATABASE> definitions ({{persona}}, {{description}}) are NOT duplicated in chat history & checkboxes toggle cleanly', () => {
    const mockCtxWithDb = {
        characterId: 0,
        name1: 'Алиса',
        name2: 'Артур',
        characters: [{ name: 'Артур', avatar: 'arthur.png', description: 'Высокий рыцарь с серебряными волосами.' }],
        powerUserSettings: { persona_description: 'Рыжеволосая чародейка в изумрудном плаще.' },
        chatCompletionSettings: {
            prompts: [
                { identifier: 'main', role: 'system', content: 'Core engine' },
                { identifier: 'nsfw', role: 'system', content: '\n' },
                { identifier: 'db_user', role: 'user', content: '<USER_PROFILE>\n{{persona}}\n</USER_PROFILE>' },
                { identifier: 'db_char', role: 'user', content: '<CHARACTER_PROFILE>\n{{description}}\n{{personality}}\n</CHARACTER_PROFILE>' },
                { identifier: 'db_wi', role: 'user', content: '<LORE>\n{{worldInfoBefore}}\n{{summary}}\n</LORE>' },
                { identifier: 'art_ext', role: 'user', content: '<ART_MECHANISM>\n<img data-iig-instruction=\'{}\' src="[IMG:GEN]">\n</ART_MECHANISM>' },
                { identifier: 'chatHistory', marker: true, content: '' },
                { identifier: 'prefill', role: 'assistant', content: '<SYSTEM_NOTE>\n' },
            ],
            prompt_order: [{
                character_id: 100001,
                order: [
                    { identifier: 'main', enabled: true },
                    { identifier: 'nsfw', enabled: true },
                    { identifier: 'db_user', enabled: true },
                    { identifier: 'db_char', enabled: true },
                    { identifier: 'db_wi', enabled: true },
                    { identifier: 'art_ext', enabled: true },
                    { identifier: 'chatHistory', enabled: true },
                    { identifier: 'prefill', enabled: true },
                ],
            }],
        },
        chat: Array.from({ length: 14 }, (_, i) => ({
            is_user: i % 2 === 0,
            is_system: false,
            name: i % 2 === 0 ? 'Алиса' : 'Артур',
            mes: `<SYSTEM_NOTE>Черновик ГМ #${i}</SYSTEM_NOTE>Реплика в чате номер ${i + 1}.`,
        })),
    };

    setTestTavernContext(mockCtxWithDb);
    try {
        // 1. Default Preset Mode (checkboxes unchecked): definitions stay in <DATABASE>, NOT duplicated in chat history!
        const ctxPreset = collectHonestSceneContext(13, {
            messageCount: 11,
            transportMode: 'prefill_user_msg',
            hideCharDefinitions: false,
        });
        assert.equal(ctxPreset.messagesIncluded, 11, 'Custom messageCount=11 must be honored exactly');
        assert.ok(!ctxPreset.sceneText.includes('Высокий рыцарь'), 'Must NOT duplicate {{description}} inside chat history when preset carries <DATABASE>');
        assert.ok(!ctxPreset.sceneText.includes('Черновик ГМ'), 'Must strip <SYSTEM_NOTE> reasoning drafts from chat history');

        const msgsDefault = buildPresetAlignedMessages(mockCtxWithDb, 'TASK_HERE', '', 'CORRECTION', {
            hideCharDefinitions: false,
            hideWorldInfo: false,
        });
        const joinedDefault = msgsDefault.map((m) => m.content).join('\n');
        assert.ok(joinedDefault.includes('{{persona}}'), 'Unchecked checkbox keeps {{persona}} in preset <DATABASE>');
        assert.ok(joinedDefault.includes('{{description}}'), 'Unchecked checkbox keeps {{description}} in preset <DATABASE>');
        assert.ok(joinedDefault.includes('{{worldInfoBefore}}'), 'Unchecked checkbox keeps Lorebooks in preset <DATABASE>');
        assert.ok(!joinedDefault.includes('ART_MECHANISM'), 'Competing <ART_MECHANISM> toggle must be stripped automatically');
        assert.ok(msgsDefault.some((m) => m.content === '\n'), 'Sacred \\n toggle must remain 100% untouched');
        assert.equal(msgsDefault[msgsDefault.length - 1].content, '<SYSTEM_NOTE>\n', 'Assistant prefill must remain intact');

        // 2. Checkboxes checked: definitions & world info stripped cleanly
        const msgsHidden = buildPresetAlignedMessages(mockCtxWithDb, 'TASK_HERE', '', '', {
            hideCharDefinitions: true,
            hideWorldInfo: true,
        });
        const joinedHidden = msgsHidden.map((m) => m.content).join('\n');
        assert.ok(!joinedHidden.includes('{{persona}}'), 'Checked hideCharDefinitions hides {{persona}}');
        assert.ok(!joinedHidden.includes('{{description}}'), 'Checked hideCharDefinitions hides {{description}}');
        assert.ok(!joinedHidden.includes('{{worldInfoBefore}}'), 'Checked hideWorldInfo hides Lorebooks');

        // 3. JSON Schema mode (checkbox unchecked): definitions included cleanly as fallback block
        const ctxJson = collectHonestSceneContext(13, {
            messageCount: 0, // 0 = All messages!
            transportMode: 'json_schema',
            hideCharDefinitions: false,
        });
        assert.equal(ctxJson.messagesIncluded, 14, 'messageCount=0 must include all 14 chat messages');
        assert.ok(ctxJson.sceneText.includes('Высокий рыцарь'), 'JSON Schema mode includes character card when checkbox is unchecked');
    } finally {
        setTestTavernContext(null);
    }
});

await test('Base64 & SillyImages <img> scrubbing + SillyImages chat art extraction + Prefill-safe outgoing memory injection', async () => {
    const fakeB64 = 'data:image/png;base64,' + 'A'.repeat(400);
    const cleaned = cleanHangulAndHtml(`Текст сцены <img data-iig-instruction='{"prompt":"Night castle"}' src="/user/images/castle.png"> и инлайн ${fakeB64}`);
    assert.ok(!cleaned.includes('AAAA'), 'Inline base64 must never leak into Text AI context');
    assert.ok(!cleaned.includes('data-iig-instruction'), 'Raw SillyImages tag attributes must be scrubbed from Text AI text');

    const stChat = [
        { is_user: false, is_system: false, mes: '<SYSTEM_NOTE>Думалка хода 1</SYSTEM_NOTE>Первый ответ бота в замке.' },
        { is_user: true, is_system: false, mes: 'Иду дальше по коридору.' },
        {
            is_user: false,
            is_system: false,
            mes: '<SYSTEM_NOTE>Думалка хода 2</SYSTEM_NOTE>Второй ответ бота у дверей. <img class="iig-generated-image" data-iig-instruction=\'{"prompt":"Ornate gothic door"}\' src="/user/images/test/door_1.png">',
            extra: {
                pocket_artbook: {
                    groups: [{
                        title: 'Тайный разговор',
                        sceneScope: 'new_scene',
                        hiddenDescription: 'Герои открыли дверь и произнесли пароль.',
                        contextMode: 'text_only',
                        images: [{ url: '/2.png' }],
                    }],
                },
            },
        },
        { is_user: true, is_system: false, mes: 'Что за дверью?' },
    ];

    const siFound = extractSillyImagesFromChat(stChat);
    assert.equal(siFound.length, 1);
    assert.equal(siFound[0].url, '/user/images/test/door_1.png');
    assert.equal(siFound[0].prompt, 'Ornate gothic door');

    // Outgoing array where Tavern regex stripped <SYSTEM_NOTE> AND preset appended trailing SUGAR RUSH assistant prefill!
    const outgoing = [
        { role: 'assistant', content: 'Первый ответ бота в замке.' },
        { role: 'user', content: 'Иду дальше по коридору.' },
        { role: 'assistant', content: 'Второй ответ бота у дверей.' },
        { role: 'user', content: 'Что за дверью?' },
        { role: 'assistant', content: '<SYSTEM_NOTE>\n' }, // Trailing assistant prefill!
    ];
    await injectArtbookIntoOutgoingPrompt(outgoing, stChat);
    assert.ok(!outgoing[0].content.includes('Герои открыли дверь'), 'Must NEVER mis-attach turn #2 note onto turn #1!');
    assert.ok(outgoing[2].content.includes('[РАЗВИТИЕ СЮЖЕТА (Тайный разговор)]: Герои открыли дверь'), 'Must attach note accurately onto turn #2!');
    assert.equal(outgoing[4].content, '<SYSTEM_NOTE>\n', 'Must NEVER corrupt trailing assistant prefill!');
});

await test('One-time button reference passes visionImageUrls in pa_entry.js & English/Russian helper prompt modes work cleanly', () => {
    const entrySrc = fs.readFileSync(path.join(ROOT, 'pa_entry.js'), 'utf8');
    assert.ok(entrySrc.includes('visionImageUrls: oneTimeRef ? [oneTimeRef] : []'), 'pa_entry.js must pass visionImageUrls');
    assert.ok(!entrySrc.includes('visionImageDataUrls:'), 'Typo visionImageDataUrls must be removed from pa_entry.js');

    const tarotWish = 'Карта Таро которая раскроет тайну будущего сюжета. Промт английском. Персонажи - это лишь образы.';
    assert.equal(resolveRequestedHelperPromptLanguage(tarotWish, 'auto'), 'en');
    assert.equal(resolveRequestedHelperPromptLanguage('Карта сокровищ старого замка', 'auto'), 'ru');

    const enBtnTask = buildUniversalCustomButtonPromptTask(tarotWish, 'concept', true, 'auto');
    assert.equal(enBtnTask.targetLang, 'en');
    assert.match(enBtnTask.system, /STRICTLY 100% ENGLISH/);

    const taggedResponse = [
        '[[PA_TITLE]]Разговор у причала[[/PA_TITLE]]',
        '[[PA_LAYOUT]]wide harbour night shot[[/PA_LAYOUT]]',
        '[[PA_NOTE]]Подробная скрытая заметка с прямой речью в кавычках: "Мы уходим на рассвете".[[/PA_NOTE]]',
        '[[PA_ART]][[PA_CAPTION]]Кадр 1[[/PA_CAPTION]][[PA_STORY]]Живой рассказ без копипасты.[[/PA_STORY]][[PA_PROMPT]]Cinematic harbour pier at night[[/PA_PROMPT]][[/PA_ART]]',
    ].join('\n');
    const parsedBatch = parseResilientBatchJson(taggedResponse, 4);
    assert.equal(parsedBatch.overall_title, 'Разговор у причала');
    assert.equal(parsedBatch.artworks[0].story_caption, 'Живой рассказ без копипасты.');

    const parsedBtn = parseHelperPromptResponse('[[PA_NAME]]Пророческое Таро[[/PA_NAME]]\n[[PA_PROMPT]]Create a symbolic vertical tarot card.[[/PA_PROMPT]]');
    assert.equal(parsedBtn.name, 'Пророческое Таро');
    assert.equal(parsedBtn.prompt, 'Create a symbolic vertical tarot card.');
});

console.log(`\nAll ${passed} Pocket Artbook v1.5.0-beta Pre-GitHub Release audit tests PASSED!`);
