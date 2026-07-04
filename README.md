# glee-mail

## Core Sync Engine

Fetches raw mail over IMAP (`imapflow`), parses MIME into structured
records (`mailparser`), and caches the result in a local SQLite database
(`sqlite3`) as the offline source of truth. Syncs incrementally: the
highest UID synced per mailbox is stored in `sync_state`, so re-running
only fetches messages newer than the last sync instead of the whole
mailbox every time.

This is currently a backend/CLI sync engine only — there's no UI. Running
it populates `email_cache.db`; reading/browsing that cache is a separate,
unbuilt piece.

The original design sketch lives in
[`docs/plans/core-sync-engine.md`](docs/plans/core-sync-engine.md), along
with the bugs it had that this implementation fixes.

### Setup

```bash
npm install
cp .env.example .env   # fill in IMAP_USER / IMAP_PASSWORD (use an app password)
npm start
npm test               # runs the automated test suite (node's built-in test runner)
```

### Layout

- `src/db.js` — SQLite cache: schema setup (`messages`, `sync_state`), insert, UID tracking, close.
- `src/syncEngine.js` — IMAP connection, incremental fetch by UID, MIME parsing, normalization.
- `index.js` — entry point; loads config from environment variables.
- `test/` — unit tests for normalization, the DB layer, and incremental sync behavior.