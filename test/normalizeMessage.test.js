const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeMessage } = require('../src/syncEngine');

test('normalizes a well-formed parsed message', () => {
    const parsed = {
        messageId: '<abc@example.com>',
        references: ['<root@example.com>', '<mid@example.com>'],
        from: { text: 'Alice <alice@example.com>' },
        text: 'hello world',
        headers: new Map([['subject', 'Hi'], ['date', '2026-07-04']]),
    };

    const record = normalizeMessage(parsed, 'fallback-1');

    assert.equal(record.id, '<abc@example.com>');
    assert.equal(record.threadId, '<root@example.com> <mid@example.com>');
    assert.equal(record.sender, 'Alice <alice@example.com>');
    assert.equal(record.body, 'hello world');
    assert.deepEqual(JSON.parse(record.headers), { subject: 'Hi', date: '2026-07-04' });
});

test('falls back to the supplied id and mirrors it as the thread id when messageId/references are missing', () => {
    const parsed = { headers: new Map() };

    const record = normalizeMessage(parsed, 'uid-42');

    assert.equal(record.id, 'uid-42');
    assert.equal(record.threadId, 'uid-42');
    assert.equal(record.sender, null);
    assert.equal(record.body, '');
    assert.equal(record.headers, '{}');
});

test('serializes Map headers to a plain JSON object (mailparser returns a Map, not an object)', () => {
    const parsed = {
        messageId: '<x@example.com>',
        headers: new Map([['x-custom', 'value']]),
    };

    const record = normalizeMessage(parsed, 'fallback');

    assert.equal(typeof record.headers, 'string');
    assert.deepEqual(JSON.parse(record.headers), { 'x-custom': 'value' });
});
