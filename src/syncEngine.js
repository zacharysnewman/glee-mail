/**
 * Core Sync Engine logic using imapflow and mailparser.
 * This handles the "Raw" email network traffic.
 */
const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const { openDb, insertMessage, getLastUid, setLastUid, closeDb } = require('./db');

// UID range that covers everything not yet synced ('1:*' when nothing has been synced yet).
function nextFetchRange(lastUid) {
    return `${lastUid + 1}:*`;
}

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

// Parses+stores each fetched message, then advances sync_state to the highest UID seen.
// `messages` just needs to be async-iterable ({ uid, source }), so this can be driven by
// either a live client.fetch() generator or a plain array of fixtures in tests.
async function processMessages(db, mailbox, messages) {
    let maxUid = await getLastUid(db, mailbox);
    let synced = 0;

    for await (let message of messages) {
        const parsed = await simpleParser(message.source);
        const record = normalizeMessage(parsed, `uid-${message.uid}`);
        await insertMessage(db, record);
        synced += 1;
        if (message.uid > maxUid) {
            maxUid = message.uid;
        }
    }

    await setLastUid(db, mailbox, maxUid);
    return synced;
}

async function syncMailbox(config) {
    const client = new ImapFlow({
        host: config.host,
        port: config.port,
        secure: config.secure,
        auth: { user: config.user, pass: config.password },
    });

    const db = await openDb(config.dbPath);
    const mailbox = 'INBOX';

    await client.connect();
    let lock = await client.getMailboxLock(mailbox);
    let synced = 0;

    try {
        const lastUid = await getLastUid(db, mailbox);
        const range = nextFetchRange(lastUid);
        const messages = client.fetch(range, { source: true }, { uid: true });
        synced = await processMessages(db, mailbox, messages);
    } finally {
        lock.release();
        await client.logout();
        await closeDb(db);
    }

    return synced;
}

module.exports = { syncMailbox, normalizeMessage, nextFetchRange, processMessages };
