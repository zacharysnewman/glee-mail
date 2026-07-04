const sqlite3 = require('sqlite3').verbose();

function openDb(dbPath) {
    return new Promise((resolve, reject) => {
        const db = new sqlite3.Database(dbPath, (openErr) => {
            if (openErr) {
                reject(openErr);
                return;
            }
            db.run(
                'CREATE TABLE IF NOT EXISTS messages (' +
                'id TEXT PRIMARY KEY, ' +
                'thread_id TEXT, ' +
                'sender TEXT, ' +
                'body TEXT, ' +
                'headers TEXT' +
                ')',
                (createErr) => (createErr ? reject(createErr) : resolve(db))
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

function closeDb(db) {
    return new Promise((resolve, reject) => {
        db.close((err) => (err ? reject(err) : resolve()));
    });
}

module.exports = { openDb, insertMessage, closeDb };
