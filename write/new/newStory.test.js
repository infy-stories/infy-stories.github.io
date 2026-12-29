const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, 'newStory.js'), 'utf8');
const start = source.indexOf('    async function submitStory(event) {');
const end = source.indexOf("    generateTitlesInput.addEventListener('change'", start);
assert.ok(start !== -1 && end !== -1, 'Story submission function must be available');
const submitStorySource = source.slice(start, end);
const closingStart = source.indexOf('    function createClosingSlide(theme) {');
const closingEnd = source.indexOf('    function setAdminTitleScale()', closingStart);
assert.ok(closingStart !== -1 && closingEnd !== -1, 'Closing card function must be available');
const closingSlideSource = source.slice(closingStart, closingEnd);

test('custom titles are available when AI generation fails', () => {
    const start = source.indexOf('    function syncTitleStatus(snapshot) {');
    const end = source.indexOf('    function createThemedSlide(', start);
    const fieldset = {};
    const snapshot = { generateTitles: true, titleError: 'Title generation failed.' };
    const context = {
        submittedStory: snapshot,
        titleSuggestions: {},
        titleGenerationStatus: {},
        retryTitles: {},
        titleForm: {},
        titleOptions: { closest: () => fieldset, querySelectorAll: () => [] },
        customTitleInput: {},
        submitTitleButton: {},
        skipTitleButton: {},
        MAX_TITLE_RETRIES: 1,
    };
    vm.runInNewContext(source.slice(start, end), context);
    context.syncTitleStatus(snapshot);
    assert.equal(context.titleForm.hidden, false);
    assert.equal(fieldset.hidden, true);
    assert.equal(context.customTitleInput.disabled, false);
    assert.equal(context.submitTitleButton.disabled, true);
    snapshot.selectedTitle = 'My own title';
    context.syncTitleStatus(snapshot);
    assert.equal(context.submitTitleButton.disabled, false);
});

test('custom title input enforces the limit, clears suggestions, and resets an empty cover', () => {
    const start = source.indexOf("    customTitleInput.addEventListener('input',");
    const end = source.indexOf("    retryTitles.addEventListener('click'", start);
    const snapshot = { selectedTitle: 'Suggested title', titleSlide: {}, uploadSlides: [] };
    const radio = { checked: true };
    let onInput;
    let previews = 0;
    let storyPreviews = 0;
    const context = {
        submittedStory: snapshot,
        customTitleInput: { value: '', addEventListener: (_, callback) => { onInput = callback; } },
        customTitleCount: {},
        MAX_TITLE_LENGTH: 40,
        titleOptions: { querySelectorAll: () => [radio] },
        showTitlePreview: () => { previews++; },
        previewTabs: {},
        previewNavigation: {},
        showSlide: () => { storyPreviews++; },
        activeSlide: 0,
        syncTitleStatus() {},
    };
    vm.runInNewContext(source.slice(start, end), context);
    context.customTitleInput.value = 'W'.repeat(41);
    onInput();
    assert.equal(snapshot.selectedTitle.length, 40);
    assert.equal(snapshot.customTitle, true);
    assert.equal(radio.checked, false);
    assert.equal(snapshot.titleSlide, null);
    assert.equal(snapshot.uploadSlides, null);
    assert.equal(previews, 1);
    context.customTitleInput.value = 'My\tTitle\nHere\r123! \u{1F4D6}';
    onInput();
    assert.equal(snapshot.selectedTitle, 'MyTitleHere');
    assert.match(context.customTitleCount.textContent, /other characters were removed/);
    context.customTitleInput.value = '   ';
    onInput();
    assert.equal(snapshot.selectedTitle, '');
    assert.equal(snapshot.customTitle, false);
    assert.equal(context.previewTabs.hidden, true);
    assert.equal(context.previewNavigation.hidden, false);
    assert.equal(storyPreviews, 1);
    context.customTitleInput.value = '\u{1F4D6}\t\n123!';
    onInput();
    assert.equal(snapshot.selectedTitle, '');
    assert.equal(snapshot.customTitle, false);
    assert.equal(context.customTitleInput.value, '');
    assert.match(context.customTitleCount.textContent, /Only English letters and spaces/);
});

test('closing icon is a square SVG colored for the selected theme', () => {
    function element(tagName) {
        return {
            tagName, children: [],
            append(...children) { this.children.push(...children); },
            setAttribute(name, value) { this[name] = value; },
        };
    }
    const body = element('div');
    const context = {
        createThemedSlide: () => ({ classList: { add() {} }, querySelector: () => body }),
        document: { createElement: element },
        btoa: value => Buffer.from(value, 'binary').toString('base64'),
    };
    vm.runInNewContext(closingSlideSource, context);
    for (const color of ['#F5F1E8', '#292725']) {
        body.children = [];
        context.createClosingSlide({ text: color });
        const icon = body.children[0].children[0];
        assert.equal(icon.tagName, 'img');
        assert.equal(icon.alt, '');
        assert.match(icon.src, /^data:image\/svg\+xml;base64,/);
        const svg = Buffer.from(icon.src.split(',')[1], 'base64').toString('utf8');
        const dimensions = svg.match(/width="(\d+)" height="(\d+)"/);
        assert.ok(dimensions);
        assert.equal(dimensions[1], dimensions[2]);
        assert.ok(svg.includes(`stroke="${color}"`));
    }
});

function setup({ storySlides = 1, title = '', failFirst = false, warning = '' } = {}) {
    const theme = { name: 'Test theme' };
    const story = 'TEST ONLY: a story';
    const timestamp = {};
    const slides = Array.from({ length: storySlides }, (_, index) => ({
        kind: `story-${index + 1}`,
        querySelector: () => timestamp,
    }));
    const snapshot = {
        story, ageGender: '', theme, timestamp: 'test time',
        titleChosen: true, selectedTitle: title, intent: 'test-intent',
    };
    const requests = [];
    const closingCards = [];
    let attempts = 0;
    class TestFormData {
        constructor() { this.fields = []; }
        append(...field) { this.fields.push(field); }
    }
    const button = {
        disabled: false,
        classList: { add() {}, remove() {} },
        setAttribute() {},
        removeAttribute() {},
    };
    const elements = {
        submissionWarning: {},
        storyHomeControls: {},
        adminTitleTool: {},
    };
    const heading = {};
    const layout = {};
    let toastShown = false;
    const context = {
        submittedStory: snapshot,
        submitButton: button,
        storyForSubmission: () => story,
        checkSubmissionCooldown: () => true,
        NORMAL_STORY_LIMIT: 2000,
        storyError: {},
        storyInput: { focus() {} },
        ageGenderInput: { value: '' },
        selectedTheme: theme,
        getFormattedTimestamp: () => 'test time',
        syncPaletteSelection() {},
        applySlideColors() {},
        form: { querySelectorAll: () => [] },
        generateTitlesInput: { checked: Boolean(title) },
        setPaletteDisabled() {},
        slides,
        syncTitleStatus() {},
        submitControls: {},
        createTitleSlide: () => ({ kind: 'title' }),
        createClosingSlide: selected => {
            const card = { kind: 'closing', theme: selected };
            closingCards.push(card);
            return card;
        },
        createUploadBatches: count => Math.ceil(count / 10),
        SLIDES_PER_UPLOAD: 10,
        FormData: TestFormData,
        renderJpeg: async slide => slide,
        setSubmittingMessage() {},
        requestAnimationFrame: callback => callback(),
        apiJson: async (route, options) => {
            assert.equal(route, 'postConfession');
            requests.push(options.body.fields.filter(field => field[0] === 'images'));
            attempts++;
            if (failFirst && attempts === 1) {
                throw Object.assign(new Error('TEST: retry'), { httpStatus: 400 });
            }
            return { submissionToken: 'test-token', nextUploadToken: 'test-next', warning };
        },
        storyCompose: {},
        paletteSettings: {},
        submissionSuccess: { hidden: true },
        document: {
            getElementById: id => elements[id],
            querySelector: selector => selector === '.new-story-heading' ? heading : layout,
        },
        showToast() { toastShown = true; },
        markSubmissionSuccessful() {},
        submitStatus: {},
        revealPanel() {},
        updateSubmitButtonLabel() {},
        window: { location: {} },
    };
    vm.runInNewContext(submitStorySource, context);
    return {
        requests, closingCards, snapshot, elements, heading, layout, context,
        toastShown: () => toastShown,
        submit: () => context.submitStory({ preventDefault() {} }),
    };
}

test('appends a themed closing card after an untitled story', async () => {
    const page = setup();
    await page.submit();
    assert.deepEqual(page.requests[0].map(field => field[2]), ['slide-1.jpg', 'closing-slide.jpg']);
    assert.equal(page.closingCards[0].theme, page.snapshot.theme);
});

test('shows a dedicated thank-you screen with delivery warnings instead of a preview and toast', async () => {
    const page = setup({ warning: 'TEST: confirmation could not be saved. Do not resubmit.' });
    await page.submit();
    assert.equal(page.context.submissionSuccess.hidden, false);
    assert.equal(page.heading.hidden, true);
    assert.equal(page.layout.hidden, true);
    assert.equal(page.elements.adminTitleTool.hidden, true);
    assert.equal(page.elements.submissionWarning.hidden, false);
    assert.match(page.elements.submissionWarning.textContent, /Do not resubmit/);
    assert.equal(page.toastShown(), false);
});

test('does not show the thank-you screen when submission fails', async () => {
    const page = setup({ failFirst: true });
    await page.submit();
    assert.equal(page.context.submissionSuccess.hidden, true);
    assert.notEqual(page.layout.hidden, true);
    assert.equal(page.snapshot.storySent, undefined);
});

test('keeps the title first and reuses one closing card when retrying', async () => {
    const page = setup({ title: 'Test title', failFirst: true });
    await page.submit();
    await page.submit();
    assert.equal(page.closingCards.length, 1);
    assert.equal(page.requests.length, 2);
    for (const request of page.requests) {
        assert.deepEqual(request.map(field => field[2]), ['title-slide.jpg', 'slide-1.jpg', 'closing-slide.jpg']);
        assert.equal(request[2][1], page.closingCards[0]);
    }
});

test('places the closing card in the final batch at the ten-image boundary', async () => {
    const page = setup({ storySlides: 10 });
    await page.submit();
    assert.equal(page.requests.length, 2);
    assert.equal(page.requests[0].length, 10);
    assert.deepEqual(page.requests[1].map(field => field[2]), ['closing-slide.jpg']);
});
