const test = require('node:test');
const assert = require('node:assert/strict');
const { openDb, insertMessage, getLastUid, setLastUid, closeDb } = require('../src/db');

async function freshDb() {
    return openDb(':memory:');
}

test('openDb creates the messages and sync_state tables', async () => {
    const db = await freshDb();
    const tables = await new Promise((resolve, reject) => {
        db.all("SELECT name FROM sqlite_master WHERE type = 'table'", (err, rows) => (err ? reject(err) : resolve(rows.map((r) => r.name))));
    });
    assert.ok(tables.includes('messages'));
    assert.ok(tables.includes('sync_state'));
    await closeDb(db);
});

test('insertMessage stores a row and ignores duplicate ids', async () => {
    const db = await freshDb();
    const message = { id: 'm1', threadId: 't1', sender: 'a@b.com', body: 'hi', headers: '{}' };

    await insertMessage(db, message);
    await insertMessage(db, message); // duplicate id, should be silently ignored

    const rows = await new Promise((resolve, reject) => {
        db.all('SELECT * FROM messages', (err, r) => (err ? reject(err) : resolve(r)));
    });
    assert.equal(rows.length, 1);
    assert.equal(rows[0].id, 'm1');
    await closeDb(db);
});

test('getLastUid defaults to 0 for an unknown mailbox', async () => {
    const db = await freshDb();
    assert.equal(await getLastUid(db, 'INBOX'), 0);
    await closeDb(db);
});

test('setLastUid then getLastUid round-trips, and a second call updates rather than duplicates', async () => {
    const db = await freshDb();

    await setLastUid(db, 'INBOX', 5);
    assert.equal(await getLastUid(db, 'INBOX'), 5);

    await setLastUid(db, 'INBOX', 9);
    assert.equal(await getLastUid(db, 'INBOX'), 9);

    const rows = await new Promise((resolve, reject) => {
        db.all('SELECT * FROM sync_state', (err, r) => (err ? reject(err) : resolve(r)));
    });
    assert.equal(rows.length, 1);
    await closeDb(db);
});
