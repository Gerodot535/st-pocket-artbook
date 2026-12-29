import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const artbook = import.meta.url.includes('st-pocket-artbook');
const prefix = artbook ? 'pab' : 'nmf';
const engineUrl = new URL(`../modules/${prefix}_art_engine.js`, import.meta.url);
const source = fs.readFileSync(engineUrl, 'utf8');
const coreSpec = source.match(/from ['"]([^'"]+(?:pab_core_utils|nmf_card_v2_io)\.js[^'"]*)['"]/)[1];
const core = await import(new URL(coreSpec, engineUrl));
const productionSource = source.replace('liveSillyImagesTestInjected = Boolean(mockBridge);', 'liveSillyImagesTestInjected = false;')
    .replace(/(from\s+['"])(\.[^'"]+)(['"])/g, (_, a, spec, b) => a + new URL(spec, engineUrl).href + b);
const engine = await import('data:text/javascript;base64,' + Buffer.from(productionSource).toString('base64'));
const domSizes = ['1024x1024', '1792x1024', '1024x1792', '512x512'];
const cleanGptSizes = ['1024x1024', '1024x1536', '1536x1024'];
const photo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const profile = { enabled: true, apiType: 'openai', endpoint: 'https://provider.invalid', apiKey: 'test-only', model: 'openai/gpt-image-2.6-sunburst', size: '1024x1792', quality: 'high', sendCharAvatar: false, sendUserAvatar: false };

async function withProvider(run, { rejectDalleSizeOnLive = false } = {}) {
    const oldFetch = globalThis.fetch;
    const oldDocument = globalThis.document;
    const settings = structuredClone(profile);
    const calls = [];
    globalThis.fetch = async () => { throw new Error('External network forbidden in native size tests'); };
    globalThis.document = { querySelectorAll: selector => selector === '#iig_size option' ? domSizes.map(value => ({ value })) : [] };
    core.setTestTavernContext({ extensionSettings: { inline_image_gen: settings } });
    engine.__setLiveSillyImagesBridgeForTests({
        isSplitProvidersFork: true,
        classifyOpenAIModel: () => 'gpt-image-2',
        isGptImageFamily: () => true,
        aspectRatioToSize: () => '2048x1152',
        getOpenAIModelMaxReferences: () => 10,
        resolveActiveProvider: () => ({
            id: 'openai', displayName: 'Nya-Imagen test', capabilities: { referencesFormat: 'base64' },
            supportsReferences: () => true,
            generate: async args => {
                calls.push(structuredClone({ size: args.options?.providerSettings?.size, aspectRatio: args.options?.aspectRatio, references: args.references }));
                if (rejectDalleSizeOnLive && args.options?.providerSettings?.size === '1024x1792') {
                    throw Object.assign(new Error('OpenAI /generations 400 Bad Request: Invalid image generation request. Please modify your request.'), { status: 400, code: 'Bad Request' });
                }
                return photo;
            },
        }),
    });
    try { await run({ calls, settings }); }
    finally {
        globalThis.fetch = oldFetch;
        if (oldDocument === undefined) delete globalThis.document; else globalThis.document = oldDocument;
        core.setTestTavernContext(null);
        engine.__setLiveSillyImagesBridgeForTests(null);
    }
}

function options(aspect) {
    return { imageSource: 'auto', aspectRatio: aspect, refMode: 'custom_photo', customRefDataUrls: [photo], sendCharAvatarOverride: 'off', sendUserAvatarOverride: 'off', maxAttempts: 1 };
}

test('OpenAI GPT Image catalog filters legacy DALL-E sizes (1024x1792, 1792x1024, 512x512) and exposes clean GPT Image sizes', () => withProvider(async () => {
    const catalog = engine.getSupportedAspectRatiosForImageConfig('auto');
    assert.deepEqual(catalog.supportedIds, cleanGptSizes);
    assert.deepEqual(catalog.options.map(x => x.id), cleanGptSizes);
    assert.equal(catalog.supportedIds.includes('1024x1792'), false);
    assert.equal(catalog.supportedIds.includes('1792x1024'), false);
    assert.equal(catalog.supportedIds.includes('512x512'), false);
    assert.equal(catalog.supportedIds.includes('2048x1152'), false);
}));

test('Explicit native GPT Image size survives selection, sanitizing, photos and production delegation', () => withProvider(async ({ calls, settings }) => {
    assert.equal(core.coerceAspectToSupported('1536x1024', cleanGptSizes), '1536x1024');
    assert.equal(core.sanitizeAspectForProvider('1536x1024', 'openai'), '1536x1024');
    const result = await engine.generateCharacterPortrait('Photo parameter test', options('1536x1024'));
    assert.equal(result, photo);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].size, '1536x1024');
    assert.equal(calls[0].aspectRatio, undefined);
    assert.deepEqual(calls[0].references, [photo.split(',')[1]]);
    assert.deepEqual(settings, profile);
    assert.equal(core.lastRequestDiagnostics.art.artContext.aspectRatio, '1536x1024');
}));

test('16:9 resolves to valid GPT Image 1536x1024 instead of legacy DALL-E 1792x1024', () => withProvider(async ({ calls }) => {
    assert.equal(core.coerceAspectToSupported('16:9', cleanGptSizes), '1536x1024');
    await engine.generateCharacterPortrait('Legacy parameter test', options('16:9'));
    assert.equal(calls.length, 1);
    assert.equal(calls[0].size, '1536x1024');
    assert.equal(calls[0].aspectRatio, undefined);
}));

test('Live Nya-Imagen 400 Bad Request on stored profile 1024x1792 automatically falls back to GPT Image 1024x1536', () => withProvider(async ({ calls }) => {
    const res = await engine.generateCharacterPortrait('Profile fallback test', options('native'));
    assert.equal(res, photo);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].size, '1024x1792');
    assert.equal(calls[1].size, '1024x1536');
    assert.equal(core.lastRequestDiagnostics.art.ok, true);
    assert.equal(core.lastRequestDiagnostics.art.artContext.aspectRatio, '1024x1536');
}, { rejectDalleSizeOnLive: true }));
