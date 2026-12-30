// The files for a page on claude.ai: no service worker, no manifest, no policy of its own. node tests/page.mjs <folder>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { files } from './stamp.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), to = process.argv[2]; if (!to) throw new Error('Which folder?');
for (const f of files.filter(f => !/^(icons|zxing)\/|webmanifest$/.test(f))) { fs.mkdirSync(path.dirname(path.join(to, f)), { recursive: true }); fs.copyFileSync(path.join(root, f), path.join(to, f)); }
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').split('\n').filter(l => !/Content-Security-Policy|rel="(manifest|icon|apple-touch-icon)"|name="(robots|mobile|apple)/.test(l)).join('\n').replace('</title>', '</title>\n<meta name="claude:search" content="Gym training log: strength sessions, sets and reps, records, warm-ups and plate loading, rest timer, body weight, weekly plan, coach">');
fs.writeFileSync(path.join(to, 'index.html'), html);
