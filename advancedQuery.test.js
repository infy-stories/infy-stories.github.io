const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function setup(responseText = 'Query Posted Successfully') {
    const ids = [
        'advancedQueryForm', 'queryCategory', 'queryTitle', 'queryDescription',
        'queryLocation', 'otherLocationField', 'otherLocation', 'queryContext',
        'queryPreview', 'queryStatus', 'pq_button'
    ];
    const elements = Object.fromEntries(ids.map(id => [id, {
        value: '', textContent: '', hidden: false, required: false, disabled: false, selectedOptions: [],
        classList: { add() {} },
        listeners: {},
        addEventListener(name, callback) { this.listeners[name] = callback; }
    }]));
    let payload;
    let marked = false;
    const scope = {
        document: { getElementById: id => elements[id] },
        checkSubmissionCooldown: () => true,
        markSubmissionSuccessful: () => { marked = true; },
        maxChars: 2000,
        host: 'https://example.test',
        fetch: async (url, options) => {
            payload = JSON.parse(options.body);
            return { ok: true, text: async () => responseText };
        },
        window: { setTimeout() {} },
        console
    };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'advancedQuery.js'), 'utf8'), scope);
    return {
        elements,
        submit: () => elements.advancedQueryForm.listeners.submit({ preventDefault() {} }),
        update: () => elements.advancedQueryForm.listeners.change(),
        payload: () => payload,
        marked: () => marked
    };
}

test('preview contains only entered text and empty fields cannot be submitted', async () => {
    const page = setup();
    const e = page.elements;
    assert.equal(e.queryTitle.value, '');
    assert.equal(e.queryDescription.value, '');
    assert.equal(e.queryPreview.textContent, '#Query');
    e.queryCategory.value = 'Other';
    e.queryTitle.value = 'My question';
    page.update();
    assert.equal(e.queryPreview.textContent, '#Other\n\nMy question');
    await page.submit();
    assert.equal(page.payload(), undefined);
});

test('formats a category and custom location into the preview and request', async () => {
    const page = setup();
    const e = page.elements;
    e.queryCategory.value = 'ProjectsAndBench';
    e.queryTitle.value = 'Changing projects';
    e.queryDescription.value = 'How does this work for new employees?';
    e.queryLocation.value = 'other';
    e.otherLocation.value = 'Toronto, Canada';
    e.queryContext.value = 'Current employee';
    page.update();
    await page.submit();
    assert.equal(page.payload().message, '#ProjectsAndBench #Location_Toronto_Canada\n\nChanging projects\n\nHow does this work for new employees?\n\nLocation: Toronto, Canada\nContext: Current employee');
    assert.equal(page.payload().message, e.queryPreview.textContent);
    assert.equal(page.marked(), true);
    assert.equal(e.pq_button.disabled, true);
});

test('submits a description without a title, category, or location', async () => {
    const page = setup();
    const e = page.elements;
    e.queryDescription.value = 'How do I request a transfer at work?';
    e.queryLocation.value = 'other';
    page.update();
    await page.submit();
    assert.equal(page.payload().message, '#Query\n\nHow do I request a transfer at work?');
    assert.equal(page.marked(), true);
});

test('requires 20 trimmed description characters before submitting', async () => {
    const page = setup();
    const e = page.elements;
    e.queryDescription.value = '1234567890123456789';
    await page.submit();
    assert.match(e.queryStatus.textContent, /at least 20 characters/);
    assert.equal(page.payload(), undefined);
    assert.equal(e.pq_button.disabled, false);

    e.queryDescription.value = '🙂'.repeat(19);
    await page.submit();
    assert.match(e.queryStatus.textContent, /at least 20 characters/);
    assert.equal(page.payload(), undefined);

    e.queryDescription.value = '12345678901234567890';
    await page.submit();
    assert.equal(page.payload().message, '#Query\n\n12345678901234567890');
});

test('generic hashtag keeps a description starting with a dollar sign non-admin', async () => {
    const page = setup();
    page.elements.queryDescription.value = '$200 reimbursement question';
    await page.submit();
    assert.equal(page.payload().message, '#Query\n\n$200 reimbursement question');
});

test('does not treat an HTTP 200 cooldown response as a successful post', async () => {
    const page = setup('Please wait for a while before posting a new query');
    const e = page.elements;
    e.queryCategory.value = 'Other';
    e.queryTitle.value = 'A question';
    e.queryDescription.value = 'Details about changing projects';
    await page.submit();
    assert.match(e.queryStatus.textContent, /Please wait/);
    assert.equal(page.marked(), false);
    assert.equal(e.pq_button.disabled, false);
});

test('checks the complete formatted post length before sending', async () => {
    const page = setup();
    const e = page.elements;
    e.queryCategory.value = 'Other';
    e.queryTitle.value = 'Title';
    e.queryDescription.value = 'x'.repeat(2000);
    await page.submit();
    assert.match(e.queryStatus.textContent, /2000/);
    assert.equal(page.payload(), undefined);
});

test('formats a selected campus with city and campus hashtags', async () => {
    const page = setup();
    const e = page.elements;
    e.queryCategory.value = 'ProjectsAndBench';
    e.queryTitle.value = 'Campus question';
    e.queryDescription.value = 'Details about this question';
    e.queryLocation.value = 'Hyderabad - Pocharam (SEZ)';
    e.queryLocation.selectedOptions = [{ dataset: { city: 'Hyderabad', campus: 'Pocharam (SEZ)' } }];
    page.update();
    assert.match(e.queryPreview.textContent, /#Location_Hyderabad #Campus_Hyderabad_Pocharam_SEZ/);
    assert.match(e.queryPreview.textContent, /Location: Hyderabad\n/);
    assert.match(e.queryPreview.textContent, /Campus \/ DC: Pocharam \(SEZ\)/);
    await page.submit();
    assert.equal(page.payload().message, e.queryPreview.textContent);
});

test('a city-only choice does not add a campus hashtag', async () => {
    const page = setup();
    const e = page.elements;
    e.queryCategory.value = 'Other';
    e.queryTitle.value = 'A question';
    e.queryDescription.value = 'Please explain the process in more detail.';
    e.queryLocation.value = 'Hyderabad';
    e.queryLocation.selectedOptions = [{ dataset: {} }];
    page.update();
    await page.submit();
    assert.match(page.payload().message, /#Location_Hyderabad/);
    assert.doesNotMatch(page.payload().message, /#Campus_/);
});
