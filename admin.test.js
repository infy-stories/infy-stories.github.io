const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function setup() {
    const elements = {};
    function element(id) {
        if (!elements[id]) {
            elements[id] = {
                id, value: '', textContent: '', disabled: false, hidden: false, open: false,
                dataset: {}, validity: { badInput: false }, listeners: {},
                addEventListener(name, callback) {
                    (this.listeners[name] ||= []).push(callback);
                },
                emit(name, event = {}) {
                    return Promise.all((this.listeners[name] || []).map(callback =>
                        callback({ preventDefault() {}, currentTarget: this, ...event })));
                },
                querySelectorAll() { return []; },
                querySelector() { return { textContent: '' }; },
                replaceChildren() {}, appendChild() {}, append() {}, focus() {},
                reportValidity() { return true; },
            };
        }
        return elements[id];
    }
    const data = new Map();
    const sessionStorage = {
        getItem: key => data.get(key) || null,
        setItem: (key, value) => data.set(key, value),
        removeItem: key => data.delete(key),
    };
    const calls = [];
    let revealResponse = async () => ({ access_token: 'fake-token' });
    const scope = {
        document: {
            getElementById: element,
            createElement: () => element('created'),
            createDocumentFragment: () => ({ appendChild() {} }),
        },
        window: { host: 'https://example.test', location: {} },
        sessionStorage, navigator: {}, Headers, Response, AbortController,
        URLSearchParams, Date, Intl, Number, setTimeout, clearTimeout, console,
        showConfirmationModal: async () => true,
        fetch: async (url, options) => {
            calls.push({ path: new URL(url).pathname, options });
            let body = {};
            if (url.endsWith('/admin/instagram/tokens')) {
                body = {
                    instagram: { configured: true, refreshedAt: 1700000000, expiresAt: 1705184000, nextRefreshAt: 1702000000 },
                    facebook: { configured: true, status: 'invalid', refreshedAt: null, expiresAt: null },
                };
            } else if (url.endsWith('/reveal')) {
                body = await revealResponse();
            } else if (url.endsWith('/token/refresh')) {
                body = { refreshed: true };
            }
            return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
        },
    };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'admin.js'), 'utf8'), scope);
    sessionStorage.setItem('infy:adminKey', 'fake-admin');
    return {
        element, calls, sessionStorage,
        setRevealResponse: fn => { revealResponse = fn; },
        async open() {
            element('tokenSection').open = true;
            await element('tokenSection').emit('toggle');
            await new Promise(resolve => setImmediate(resolve));
        },
    };
}

test('reveals only on request, hides on close, and shows known metadata', async () => {
    const page = setup();
    await page.open();
    assert.equal(page.element('instagramCurrentToken').value, '••••••••');
    assert.match(page.element('instagramTokenTimes').textContent, /2023/);
    assert.match(page.element('facebookTokenTimes').textContent, /invalid/);
    assert.match(page.element('facebookTokenTimes').textContent, /Provider expiry: Not available/);
    await page.element('instagramTokenReveal').emit('click');
    assert.equal(page.element('instagramCurrentToken').value, 'fake-token');
    page.element('tokenSection').open = false;
    await page.element('tokenSection').emit('toggle');
    assert.equal(page.element('instagramCurrentToken').value, '');
    assert.equal(page.calls.filter(call => call.path.endsWith('/reveal')).length, 1);
});

test('does not display a reveal response received after the section closes', async () => {
    const page = setup();
    await page.open();
    let resolve;
    page.setRevealResponse(() => new Promise(done => { resolve = done; }));
    const pending = page.element('facebookTokenReveal').emit('click');
    await new Promise(done => setImmediate(done));
    page.element('tokenSection').open = false;
    await page.element('tokenSection').emit('toggle');
    resolve({ access_token: 'fake-late-token' });
    await pending;
    assert.equal(page.element('facebookCurrentToken').value, '');
});

test('locking admin clears revealed and newly entered tokens', async () => {
    const page = setup();
    await page.open();
    await page.element('facebookTokenReveal').emit('click');
    page.element('instagramNewToken').value = 'fake-new-token';
    await page.element('adminLogout').emit('click');
    assert.equal(page.element('facebookCurrentToken').value, '');
    assert.equal(page.element('instagramNewToken').value, '');
    assert.equal(page.sessionStorage.getItem('infy:adminKey'), null);
});

test('saves a Facebook token and forces an Instagram refresh', async () => {
    const page = setup();
    await page.open();
    page.element('facebookNewToken').value = 'fake-new-token';
    await page.element('facebookTokenForm').emit('submit');
    const save = page.calls.find(call => call.path === '/admin/instagram/collaboration/token');
    assert.equal(save.options.body, JSON.stringify({ access_token: 'fake-new-token' }));
    assert.equal(page.element('facebookNewToken').value, '');
    await page.element('instagramTokenRefresh').emit('click');
    const refresh = page.calls.find(call => call.path === '/admin/instagram/token/refresh');
    assert.equal(refresh.options.body, JSON.stringify({ force: true }));
});
