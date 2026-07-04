require('dotenv').config();
const { syncMailbox } = require('./src/syncEngine');

const config = {
    host: process.env.IMAP_HOST,
    port: Number(process.env.IMAP_PORT) || 993,
    secure: process.env.IMAP_SECURE !== 'false',
    user: process.env.IMAP_USER,
    password: process.env.IMAP_PASSWORD,
    dbPath: process.env.DB_PATH || './email_cache.db',
};

if (!config.user || !config.password) {
    console.error('IMAP_USER and IMAP_PASSWORD must be set (see .env.example).');
    process.exit(1);
}

syncMailbox(config)
    .then((count) => console.log(`Synced ${count} message(s) into ${config.dbPath}`))
    .catch((err) => {
        console.error('Sync failed:', err);
        process.exit(1);
    });
