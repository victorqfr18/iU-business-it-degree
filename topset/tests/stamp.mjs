// Phones keep the version they have until sw.js changes. This checks the stamp, and --write renews it
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), at = f => path.join(root, f), sw = fs.readFileSync(at('sw.js'), 'utf8');
export const files = [...sw.match(/FILES = \[(.*?)\]/s)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== './');
const h = createHash('sha256'); for (const f of files) h.update(f).update(fs.readFileSync(at(f)));
export const version = h.digest('hex').slice(0, 10), stamped = sw.match(/VERSION = '([^']*)'/)[1];
export const needed = fs.readdirSync(root).filter(f => /\.(js|css|html|webmanifest)$/.test(f) && f !== 'sw.js').concat(fs.readdirSync(at('fonts')).filter(f => f.endsWith('.woff2')).map(f => `fonts/${f}`));
if (process.argv.includes('--write')) { fs.writeFileSync(at('sw.js'), sw.replace(/VERSION = '[^']*'/, `VERSION = '${version}'`)); console.log('version', version); }
