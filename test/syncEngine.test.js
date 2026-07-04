const test = require('node:test');
const assert = require('node:assert/strict');
const { openDb, getLastUid, closeDb } = require('../src/db');
const { nextFetchRange, processMessages } = require('../src/syncEngine');

function rawMessage({ id, subject, from }) {
    return (
        `From: ${from}\r\n` +
        `To: bob@example.com\r\n` +
        `Subject: ${subject}\r\n` +
        `Message-ID: ${id}\r\n` +
        `\r\n` +
        `Body of ${subject}\r\n`
    );
}

test('nextFetchRange starts at 1:* when nothing has been synced, and after the last uid otherwise', () => {
    assert.equal(nextFetchRange(0), '1:*');
    assert.equal(nextFetchRange(11), '12:*');
});

test('processMessages inserts fetched messages and advances last_uid to the highest uid seen', async () => {
    const db = await openDb(':memory:');
    const messages = [
        { uid: 10, source: rawMessage({ id: '<m10@example.com>', subject: 'First', from: 'alice@example.com' }) },
        { uid: 11, source: rawMessage({ id: '<m11@example.com>', subject: 'Second', from: 'bob@example.com' }) },
    ];

    const synced = await processMessages(db, 'INBOX', messages);

    assert.equal(synced, 2);
    assert.equal(await getLastUid(db, 'INBOX'), 11);

    const rows = await new Promise((resolve, reject) => {
        db.all('SELECT id FROM messages ORDER BY id', (err, r) => (err ? reject(err) : resolve(r)));
    });
    assert.deepEqual(rows.map((r) => r.id), ['<m10@example.com>', '<m11@example.com>']);

    await closeDb(db);
});

test('a second incremental sync only processes messages after the stored last_uid', async () => {
    const db = await openDb(':memory:');
    await processMessages(db, 'INBOX', [
        { uid: 10, source: rawMessage({ id: '<m10@example.com>', subject: 'First', from: 'alice@example.com' }) },
    ]);
    assert.equal(await getLastUid(db, 'INBOX'), 10);

    // Simulates what syncMailbox does on the next run: compute the range from the stored uid,
    // and only new messages (as the IMAP server would return for that range) get passed in.
    const lastUid = await getLastUid(db, 'INBOX');
    assert.equal(nextFetchRange(lastUid), '11:*');

    const synced = await processMessages(db, 'INBOX', [
        { uid: 11, source: rawMessage({ id: '<m11@example.com>', subject: 'Second', from: 'bob@example.com' }) },
    ]);

    assert.equal(synced, 1);
    assert.equal(await getLastUid(db, 'INBOX'), 11);

    const rows = await new Promise((resolve, reject) => {
        db.all('SELECT id FROM messages ORDER BY id', (err, r) => (err ? reject(err) : resolve(r)));
    });
    assert.deepEqual(rows.map((r) => r.id), ['<m10@example.com>', '<m11@example.com>']);

    await closeDb(db);
});
