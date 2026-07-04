const sqlite3 = require('sqlite3').verbose();

function openDb(dbPath) {
    return new Promise((resolve, reject) => {
        const db = new sqlite3.Database(dbPath, (openErr) => {
            if (openErr) {
                reject(openErr);
                return;
            }
            db.exec(
                `CREATE TABLE IF NOT EXISTS messages (
                    id TEXT PRIMARY KEY,
                    thread_id TEXT,
                    sender TEXT,
                    body TEXT,
                    headers TEXT
                );
                CREATE TABLE IF NOT EXISTS sync_state (
                    mailbox TEXT PRIMARY KEY,
                    last_uid INTEGER NOT NULL DEFAULT 0
                );`,
                (execErr) => (execErr ? reject(execErr) : resolve(db))
            );
        });
    });
}

function insertMessage(db, message) {
    return new Promise((resolve, reject) => {
        db.run(
            'INSERT OR IGNORE INTO messages (id, thread_id, sender, body, headers) VALUES (?, ?, ?, ?, ?)',
            [message.id, message.threadId, message.sender, message.body, message.headers],
            (err) => (err ? reject(err) : resolve())
        );
    });
}

// Highest UID already synced for a mailbox, so a re-sync only fetches what's new.
function getLastUid(db, mailbox) {
    return new Promise((resolve, reject) => {
        db.get('SELECT last_uid FROM sync_state WHERE mailbox = ?', [mailbox], (err, row) => {
            if (err) return reject(err);
            resolve(row ? row.last_uid : 0);
        });
    });
}

function setLastUid(db, mailbox, uid) {
    return new Promise((resolve, reject) => {
        db.run(
            `INSERT INTO sync_state (mailbox, last_uid) VALUES (?, ?)
             ON CONFLICT(mailbox) DO UPDATE SET last_uid = excluded.last_uid`,
            [mailbox, uid],
            (err) => (err ? reject(err) : resolve())
        );
    });
}

function closeDb(db) {
    return new Promise((resolve, reject) => {
        db.close((err) => (err ? reject(err) : resolve()));
    });
}

module.exports = { openDb, insertMessage, getLastUid, setLastUid, closeDb };
