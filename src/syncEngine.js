/**
 * Core Sync Engine logic using imapflow and mailparser.
 * This handles the "Raw" email network traffic.
 */
const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const { openDb, insertMessage, closeDb } = require('./db');

function normalizeMessage(parsed, fallbackId) {
    const id = parsed.messageId || fallbackId;
    const references = parsed.references
        ? [].concat(parsed.references).join(' ')
        : id;

    return {
        id,
        threadId: references,
        sender: parsed.from ? parsed.from.text : null,
        body: parsed.text || '',
        // parsed.headers is a Map, which JSON.stringify does not serialize
        headers: JSON.stringify(Object.fromEntries(parsed.headers || [])),
    };
}

async function syncMailbox(config) {
    const client = new ImapFlow({
        host: config.host,
        port: config.port,
        secure: config.secure,
        auth: { user: config.user, pass: config.password },
    });

    const db = await openDb(config.dbPath);

    await client.connect();
    let lock = await client.getMailboxLock('INBOX');
    let synced = 0;

    try {
        for await (let message of client.fetch('1:*', { source: true, uid: true })) {
            const parsed = await simpleParser(message.source);
            const record = normalizeMessage(parsed, `uid-${message.uid}`);
            await insertMessage(db, record);
            synced += 1;
        }
    } finally {
        lock.release();
        await client.logout();
        await closeDb(db);
    }

    return synced;
}

module.exports = { syncMailbox, normalizeMessage };
