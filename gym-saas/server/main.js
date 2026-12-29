import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { openDb } from './db.js'; import { createApp } from './app.js'; import { makeAI } from './claude.js';

const env = process.env, dir = env.DATA_DIR ?? 'data', port = +(env.PORT ?? 3000);
if ((env.ADMIN_KEY ?? '').length < 16) { console.error('Set ADMIN_KEY to a secret of 16 characters or more. It opens /admin.'); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });
const db = openDb(path.join(dir, 'gyms.db'));
const ai = env.ANTHROPIC_API_KEY ? makeAI({ model: env.CLAUDE_MODEL || undefined }) : null;
if (!ai) console.warn('ANTHROPIC_API_KEY isn’t set: everything works except photos and plans.');
const app = createApp({ db, ai, adminKey: env.ADMIN_KEY, publicUrl: (env.PUBLIC_URL ?? '').replace(/\/$/, ''), trustProxy: env.TRUST_PROXY === '1', contact: env.CONTACT_EMAIL ?? '' });
const server = http.createServer(app.handler).listen(port, () => console.log(`http://localhost:${port}`));
for (const s of ['SIGINT', 'SIGTERM']) process.once(s, async () => { server.close(); await app.idle(); db.close(); process.exit(); });
