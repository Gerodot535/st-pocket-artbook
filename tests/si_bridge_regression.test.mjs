import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const isArtbook = import.meta.url.includes('st-pocket-artbook');
const prefix = isArtbook ? 'pab' : 'nmf';
const engineUrl = new URL(`../modules/${prefix}_art_engine.js`, import.meta.url);
const source = fs.readFileSync(engineUrl, 'utf8');
const contextSpec = source.match(/from ['"]([^'"]+(?:pab_core_utils|nmf_card_v2_io)\.js[^'"]*)['"]/)[1];
const core = await import(new URL(contextSpec, engineUrl));
// Exercise production routing, not the test-only routing flag, without modifying installed code.
const productionSource = source.replace('liveSillyImagesTestInjected = Boolean(mockBridge);', 'liveSillyImagesTestInjected = false;')
    .replace(/(from\s+['"])(\.[^'"]+)(['"])/g, (_, a, spec, b) => a + new URL(spec, engineUrl).href + b);
const engine = await import('data:text/javascript;base64,' + Buffer.from(productionSource).toString('base64'));
const photoA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const photoB = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2m8AAAAASUVORK5CYII=';
const profile = { enabled: true, apiType: 'openai', endpoint: 'https://provider.invalid', apiKey: 'test-only', model: 'openai/gpt-image-2.6-sunburst', size: '1024x1792', quality: 'high', sendCharAvatar: false, sendUserAvatar: false };

async function exercise({ split = true, mode = 'custom_photo', aspect = 'native', fail = false, photos = [photoA, photoB] } = {}) {
    const previousFetch = globalThis.fetch;
    let calls = 0;
    let unexpectedNetwork = 0;
    let captured;
    globalThis.fetch = async (url) => {
        unexpectedNetwork++;
        throw new Error('Network forbidden in regression tests: ' + String(url).slice(0, 80));
    };
    const settings = structuredClone(profile);
    const context = { extensionSettings: { inline_image_gen: settings } };
    core.setTestTavernContext(context);
    engine.__setLiveSillyImagesBridgeForTests({
        isSplitProvidersFork: split,
        classifyOpenAIModel: () => 'gpt-image-2',
        isGptImageFamily: kind => kind.startsWith('gpt-image'),
        getOpenAIModelMaxReferences: () => 10,
        resolveActiveProvider: () => ({
            id: 'openai', displayName: split ? 'Nya-Imagen test provider' : 'SillyImages test provider',
            capabilities: { referencesFormat: 'base64' }, supportsReferences: () => true,
            generate: async args => {
                calls++; captured = args;
                if (fail) throw Object.assign(new Error('Provider rejected the test request: exact error retained'), { status: 422, code: 'invalid_parameter', retryable: false });
                return photoA;
            },
        }),
    });
    try {
        let result; let error;
        try {
            result = await engine.generateCharacterPortrait('Character reference test', {
                imageSource: 'auto', aspectRatio: aspect, refMode: mode,
                customRefDataUrls: photos, maxAttempts: 3,
                sendCharAvatarOverride: 'off', sendUserAvatarOverride: 'off',
            });
        } catch (err) { error = err; }
        assert.equal(calls, 1, 'Production OpenAI must use the installed provider once; error=' + String(error?.message || 'none'));
        assert.equal(unexpectedNetwork, 0, 'No private fallback network requests');
        assert.deepEqual(settings, profile, 'User profile must remain unchanged');
        assert.equal(captured.options.providerSettings.model, profile.model, 'Selected model preserved');
        const expectedSize = aspect === 'native' ? profile.size : '1536x1024';
        assert.equal(captured.options.providerSettings.size, expectedSize, 'Resolved native size passed cleanly to provider');
        assert.equal(captured.options.providerSettings.quality, profile.quality);
        assert.equal(captured.options.providerSettings.endpoint, profile.endpoint);
        assert.equal(captured.options.aspectRatio, undefined, 'OpenAI native pixel size must not be reconverted by the provider aspect table');
        assert.equal(engine.classifySillyImagesOpenAIModel(profile.model), 'gpt-image-2', 'Fork classification retained');
        if (mode === 'custom_photo') {
            const expected = photos.map(p => p.split(',')[1]);
            assert.deepEqual(captured.references, split ? expected : expected.map(image => ({ image, description: '', source: 'additional' })), 'Photo bytes and order preserved in correct provider format');
        } else assert.deepEqual(captured.references, []);
        if (fail) {
            assert.ok(error);
            assert.match(error.message, /exact error retained/);
            assert.equal(core.lastRequestDiagnostics.art.httpStatus, 422);
            assert.equal(core.lastRequestDiagnostics.art.ok, false);
            assert.match(core.lastRequestDiagnostics.art.responsePreview, /exact error retained/);
        } else {
            assert.ifError(error);
            assert.equal(result, photoA);
            assert.equal(core.lastRequestDiagnostics.art.ok, true);
        }
    } finally {
        globalThis.fetch = previousFetch;
        engine.__setLiveSillyImagesBridgeForTests(null);
        core.setTestTavernContext(null);
    }
}

test('Production OpenAI delegates to Nya-Imagen with unchanged photos and selected model', () => exercise());
test('Original SillyImages receives object references, not fork base64 strings', () => exercise({ split: false }));
test('Explicit aspect is passed to installed provider without private size retries', () => exercise({ aspect: '16:9' }));
test('No-reference request still uses installed provider', () => exercise({ mode: 'off', photos: [] }));
test('Provider failure stays visible in Inspector and is not retried privately', () => exercise({ fail: true }));
test('Production routing contains no OpenAI test-only bypass', () => {
    assert.doesNotMatch(source, /bypassLiveBridgeForOpenAiProxy/);
    const bypass = source.match(/const liveBridgeUsesOpaqueFetch[^;]+;/)?.[0] || '';
    assert.doesNotMatch(bypass, /openai/);
    assert.doesNotMatch(source, /liveKind !== 'gpt-image-2'/);
});
