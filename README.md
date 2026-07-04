# glee-mail

## Core Sync Engine

Fetches raw mail over IMAP (`imapflow`), parses MIME into structured
records (`mailparser`), and caches the result in a local SQLite database
(`sqlite3`) as the offline source of truth.

The original design sketch lives in
[`docs/plans/core-sync-engine.md`](docs/plans/core-sync-engine.md), along
with the bugs it had that this implementation fixes.

### Setup

```bash
npm install
cp .env.example .env   # fill in IMAP_USER / IMAP_PASSWORD (use an app password)
npm start
```

### Layout

- `src/db.js` — SQLite cache: schema setup, insert, close.
- `src/syncEngine.js` — IMAP connection, fetch, MIME parsing, normalization.
- `index.js` — entry point; loads config from environment variables.