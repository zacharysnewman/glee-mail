# Core Sync Engine Plan

Original design sketch for the sync engine using `imapflow` and `mailparser`.
This handles the "Raw" email network traffic: connect over IMAP, fetch
messages, parse raw MIME into structured data, and persist to a local SQLite
cache (the "source of truth" for offline reads).

```js
/**
 * Core Sync Engine logic using imapflow and mailparser.
 * This handles the "Raw" email network traffic.
 */
const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const sqlite3 = require('sqlite3').verbose();

// 1. Setup Local DB (The "Source of Truth")
const db = new sqlite3.Database('./email_cache.db');
db.run("CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, thread_id TEXT, sender TEXT, body TEXT, headers TEXT)");

// 2. Initialize IMAP Client
const client = new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: { user: 'your-email@gmail.com', pass: 'your-app-password' }
});

async function main() {
    await client.connect();

    // 3. Select Inbox
    let mailbox = await client.mailboxOpen('INBOX');

    // 4. Fetch the latest messages (The Sync)
    let lock = await client.getMailboxLock('INBOX');
    try {
        for await (let message of client.fetch('1:*', { source: true })) {
            // 5. Parse raw MIME into JSON
            let parsed = await simpleParser(message.source);

            // 6. Save to DB
            const stmt = db.prepare("INSERT OR IGNORE INTO messages VALUES (?, ?, ?, ?, ?)");
            stmt.run(parsed.messageId, parsed.references || parsed.messageId, parsed.from.text, parsed.text, JSON.stringify(parsed.headers));
        }
    } finally {
        lock.release();
    }
}

main().catch(err => console.error(err));
```

## Notes / known issues carried into the implementation

- Credentials must not be hardcoded; they are read from environment
  variables (`.env`, see `.env.example`).
- `parsed.headers` from `mailparser` is a `Map`, not a plain object —
  `JSON.stringify` on a `Map` yields `"{}"`. It must be converted via
  `Object.fromEntries(parsed.headers)` before serializing.
- `parsed.from` is not guaranteed to be present (e.g. malformed messages);
  guard against `undefined`.
- `references` on `parsed` is an array (or undefined), not a string — needs
  joining/fallback before being stored in a TEXT column.
- `mailboxOpen('INBOX')` followed by `getMailboxLock('INBOX')` opens the
  mailbox twice; `getMailboxLock` already opens the mailbox for us.
- The IMAP connection should be closed (`client.logout()`) and the prepared
  statement finalized when the sync completes.
