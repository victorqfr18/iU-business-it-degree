// Every page and every request. Three kinds of people sign in: the operator (you), a gym's staff, and its members.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { readClasses } from '../public/logic.js';
import { cleanMachine, cleanProfile, cleanLog } from './shapes.js';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const files = new Map(fs.readdirSync(PUBLIC).filter(f => TYPES[path.extname(f)]).map(f => [f, fs.readFileSync(path.join(PUBLIC, f))]));
const VERSION = [...files].sort(([a], [b]) => a < b ? -1 : 1).reduce((h, [f, b]) => h.update(f).update(b), crypto.createHash('sha256')).digest('hex').slice(0, 12);
const SHELL = ['gym.html', 'member.js', 'ui.js', 'art.js', 'logic.js', 'style.css', 'archivo.woff2'];

const HOLD = .15;               // dollars set aside for each job that is still running, so a rush can't run past the cap
const AT_ONCE = 6, PLANS_A_MONTH = 4, YEAR = 365 * 864e5;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';     // nothing that looks like something else
const code = n => Array.from({ length: n }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join('');
const tidy = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const same = (a, b) => crypto.timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
const no = (status, say) => Object.assign(new Error(say), { status, say });
const text = (v, max) => String(v ?? '').trim().slice(0, max);
const now = () => new Date().toISOString(), month = () => now().slice(0, 7);
const accentOf = v => { if (!/^#[0-9a-f]{6}$/i.test(v ?? '')) throw no(400, 'Choose a colour.'); return v.toLowerCase(); };

export function createApp({ db, ai, adminKey, publicUrl = '', trustProxy = false, contact = '' }) {
  const running = new Map(), jobs = new Set(), misses = new Map();

  /* ---------- who is asking ---------- */
  const https = req => (trustProxy && req.headers['x-forwarded-proto'] === 'https') || publicUrl.startsWith('https:');
  const ipOf = req => (trustProxy && String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1).trim()) || req.socket.remoteAddress;
  const cookie = (req, name) => (req.headers.cookie ?? '').split(/;\s*/).find(c => c.startsWith(name + '='))?.slice(name.length + 1);
  function signIn(req, res, kind, where, gym = null, member = null) {
    const token = crypto.randomBytes(32).toString('base64url');
    db.run('INSERT INTO sessions VALUES (?, ?, ?, ?, ?)', sha(token), kind, gym, member, now());
    res.setHeader('Set-Cookie', `${kind}=${token}; Path=${where}; HttpOnly; SameSite=Strict; Max-Age=${YEAR / 1000}${https(req) ? '; Secure' : ''}`);
  }
  function session(req, kind, gym = null) {
    const t = cookie(req, kind), s = t && db.get('SELECT * FROM sessions WHERE hash = ? AND kind = ? AND created > ?', sha(t), kind, new Date(Date.now() - YEAR).toISOString());
    return s && s.gym_id === gym ? s : null;
  }
  // Wrong codes are counted, not visits: a whole gym can share one address
  function guarded(req, right, say) {
    const ip = ipOf(req), old = misses.get(ip), m = old && Date.now() - old.at < 10 * 60_000 ? old : { n: 0, at: Date.now() };
    if (m.n >= 20) throw no(429, 'Too many wrong codes. Wait ten minutes.');
    if (right) return;
    m.n++; misses.set(ip, m); if (misses.size > 5000) misses.delete(misses.keys().next().value);
    throw no(401, say);
  }

  /* ---------- Claude, inside each gym's monthly cap ---------- */
  const spent = gym => db.get("SELECT COALESCE(SUM(cost), 0) AS c FROM usage WHERE gym_id = ? AND at >= ?", gym, month()).c;
  function room(gym) {
    if (!ai) throw no(503, 'Claude isn’t connected yet. The app’s owner has to add a key.');
    const n = running.get(gym.id) ?? 0;
    if (n >= AT_ONCE) throw no(429, 'Claude is busy with this gym’s other requests. Try again in a minute.');
    if (spent(gym.id) + (n + 1) * HOLD > gym.budget) throw no(402, 'This gym has used its Claude allowance for the month.');
  }
  // Starts the job and returns at once: the phone can lock while Claude works
  function start(gym, kind, member, work, done, failed) {
    running.set(gym.id, (running.get(gym.id) ?? 0) + 1);
    let cost = 0, model = null, ok = 0;
    const job = (async () => {
      try { const r = await work((m, c) => { model = m; cost += c; }); ok = 1; done(r); }
      catch (e) { if (!e?.say) console.error(e); ok = 0; failed(e?.say ?? 'Something went wrong. Try again.'); }
      finally {
        running.set(gym.id, running.get(gym.id) - 1);
        // The member may have deleted their account meanwhile
        const who = member && db.get('SELECT id FROM members WHERE id = ?', member)?.id;
        if (db.get('SELECT id FROM gyms WHERE id = ?', gym.id)) db.run('INSERT INTO usage (gym_id, member_id, kind, ok, model, cost, at) VALUES (?, ?, ?, ?, ?, ?, ?)', gym.id, who ?? null, kind, ok, model, cost, now());
        jobs.delete(job);
      }
    })();
    jobs.add(job);
  }
  function readPhoto(gym, id, jpeg) {
    db.run("UPDATE machines SET status = 'reading', error = NULL WHERE id = ?", id);
    start(gym, 'machine', null, cost => ai.readMachine(jpeg, cost),
      d => db.run("UPDATE machines SET status = 'draft', data = ? WHERE id = ?", JSON.stringify(d), id),
      say => db.run("UPDATE machines SET status = 'failed', error = ? WHERE id = ?", say, id));
  }

  /* ---------- what each screen gets ---------- */
  const machineOut = m => ({ id: m.id, status: m.status, error: m.error, ...JSON.parse(m.data ?? '{}'), photo: !!m.has, clip: m.clip_v });
  const machines = (gym, where = '') => db.all(`SELECT id, status, error, data, clip_v, photo IS NOT NULL AS has FROM machines WHERE gym_id = ? ${where} ORDER BY id DESC`, gym).map(machineOut);
  const forMembers = gym => machines(gym, "AND status IN ('live', 'out')").map(({ check, people, error, ...m }) => m).sort((a, b) => a.name.localeCompare(b.name));
  const plansLeft = id => Math.max(0, PLANS_A_MONTH - db.get("SELECT COUNT(*) AS n FROM usage WHERE member_id = ? AND kind = 'plan' AND ok = 1 AND at >= ?", id, month()).n);
  const look = g => ({ name: g.name, accent: g.accent, style: g.style });
  function me(gym, id) {
    const m = db.get('SELECT * FROM members WHERE id = ?', id);
    return {
      gym: look(gym), classes: JSON.parse(gym.classes), name: m.name, profile: JSON.parse(m.profile ?? 'null'), plan: JSON.parse(m.plan ?? 'null'), status: m.plan_status, error: m.plan_error, left: plansLeft(id),
      machines: forMembers(gym.id), logs: db.all('SELECT day, ex, data FROM logs WHERE member_id = ? ORDER BY day DESC LIMIT 600', id).map(l => ({ day: l.day, ex: l.ex, ...JSON.parse(l.data) })),
    };
  }
  const base = req => publicUrl || `${https(req) ? 'https' : 'http'}://${req.headers.host}`;

  /* ---------- the operator ---------- */
  async function admin(req, res, route) {
    if (route === 'POST login') {
      const { key } = await json(req); guarded(req, !!adminKey && same(text(key, 200), adminKey), 'That key isn’t right.');
      signIn(req, res, 'admin', '/admin'); return {};
    }
    if (!session(req, 'admin')) throw no(401, 'Sign in first.');
    if (route === 'GET gyms') return { claude: !!ai, gyms: db.all(`SELECT id, slug, name, accent, budget, active, created,
      (SELECT COUNT(*) FROM machines WHERE gym_id = g.id AND status IN ('live', 'out')) AS machines, (SELECT COUNT(*) FROM members WHERE gym_id = g.id) AS members,
      (SELECT COALESCE(SUM(cost), 0) FROM usage WHERE gym_id = g.id AND at >= ?) AS spent FROM gyms g ORDER BY name`, month()) };
    if (route === 'POST gyms') {
      const b = await json(req), name = text(b.name, 60), slug = text(b.slug, 40), key = code(20);
      if (!name) throw no(400, 'Enter the gym’s name.');
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw no(400, 'The address can have small letters, numbers and single dashes.');
      if (db.get('SELECT id FROM gyms WHERE slug = ?', slug)) throw no(409, 'Another gym has this address.');
      db.run('INSERT INTO gyms (slug, name, accent, staff_hash, join_code, budget, created) VALUES (?, ?, ?, ?, ?, ?, ?)', slug, name, accentOf(b.accent), sha(key), code(6), money(b.budget), now());
      return { slug, key };
    }
    const [, verb, id, more] = route.match(/^(\w+) gyms\/(\d+)(?:\/(\w+))?$/) ?? [], gym = id && db.get('SELECT * FROM gyms WHERE id = ?', +id);
    if (!gym) throw no(404, 'There’s no such gym.');
    if (verb === 'PATCH' && !more) {
      const b = await json(req);
      db.run('UPDATE gyms SET budget = ?, active = ? WHERE id = ?', 'budget' in b ? money(b.budget) : gym.budget, 'active' in b ? +!!b.active : gym.active, gym.id); return {};
    }
    // A new key also signs out everyone who used the old one
    if (verb === 'POST' && more === 'key') { const key = code(20); db.run('UPDATE gyms SET staff_hash = ? WHERE id = ?', sha(key), gym.id); db.run("DELETE FROM sessions WHERE kind = 'staff' AND gym_id = ?", gym.id); return { slug: gym.slug, key }; }
    throw no(404, 'Not found.');
  }
  const money = v => { const n = Number(v); if (!Number.isFinite(n) || n < 0 || n > 10_000) throw no(400, 'Enter a monthly cap in dollars.'); return n; };

  /* ---------- a gym's staff ---------- */
  async function staff(req, res, gym, route) {
    if (route === 'POST login') {
      const { key } = await json(req); guarded(req, sha(tidy(key)) === gym.staff_hash, 'That key isn’t right.');
      signIn(req, res, 'staff', '/g/' + gym.slug, gym.id); return {};
    }
    if (!session(req, 'staff', gym.id)) throw no(401, 'Sign in first.');
    if (route === 'GET state') {
      const link = `${base(req)}/g/${gym.slug}/#${gym.join_code}`;
      return { gym: look(gym), classes: JSON.parse(gym.classes), icon: !!gym.icon, code: gym.join_code, link, qr: await QRCode.toString(link, { type: 'svg', margin: 1 }), machines: machines(gym.id), members: db.get('SELECT COUNT(*) AS n FROM members WHERE gym_id = ?', gym.id).n, spent: spent(gym.id), budget: gym.budget };
    }
    if (route === 'POST look') { const b = await json(req), name = text(b.name, 60); if (!name) throw no(400, 'Enter the gym’s name.'); if (!['clean', 'bold'].includes(b.style)) throw no(400, 'Choose a style.'); db.run('UPDATE gyms SET name = ?, accent = ?, style = ? WHERE id = ?', name, accentOf(b.accent), b.style, gym.id); return {}; }
    // The browser draws both: "icon" is the gym's initials, and never replaces a logo
    if (route === 'PUT icon' || route === 'PUT logo') {
      const png = await body(req, 1.5e6), logo = +(route === 'PUT logo'); if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw no(400, 'That picture can’t be used.');
      db.run('UPDATE gyms SET icon = ?, logo = ? WHERE id = ? AND logo <= ?', png, logo, gym.id, logo); return {};
    }
    if (route === 'PUT classes') { const r = readClasses((await json(req)).text); if (r.bad) throw no(400, `The app can’t read “${text(r.bad, 60)}”. Write it like: Mon 06:15 Yoga`); db.run('UPDATE gyms SET classes = ? WHERE id = ?', JSON.stringify(r.classes), gym.id); return {}; }
    if (route === 'POST code') { db.run('UPDATE gyms SET join_code = ? WHERE id = ?', code(6), gym.id); return {}; }
    if (route === 'POST machines') {
      room(gym); const jpeg = await body(req, 6e6);
      if (jpeg.subarray(0, 3).toString('hex') !== 'ffd8ff') throw no(400, 'That file isn’t a photo the app can read.');
      room(gym); const id = Number(db.run("INSERT INTO machines (gym_id, status, photo, created) VALUES (?, 'reading', ?, ?)", gym.id, jpeg, now()).lastInsertRowid);
      readPhoto(gym, id, jpeg); return { id };
    }
    const [, verb, id, more] = route.match(/^(\w+) machines\/(\d+)(?:\/(\w+))?$/) ?? [], m = id && db.get('SELECT * FROM machines WHERE id = ? AND gym_id = ?', +id, gym.id);
    if (!m) throw no(404, 'This machine isn’t here any more.');
    if (verb === 'DELETE' && !more) { db.run('DELETE FROM machines WHERE id = ?', m.id); return {}; }
    if (m.status === 'reading') throw no(409, 'Claude is still looking at this photo.');
    // A short loop that shows the machine moving. Its name changes with its content, so phones never keep an old one
    if (verb === 'PUT' && more === 'clip') {
      const mp4 = await body(req, 4e6); if (mp4.subarray(4, 8).toString('latin1') !== 'ftyp') throw no(400, 'Choose an MP4 video.');
      db.run('UPDATE machines SET clip = ?, clip_v = ? WHERE id = ?', mp4, sha(mp4).slice(0, 12), m.id); return {};
    }
    if (verb === 'DELETE' && more === 'clip') { db.run('UPDATE machines SET clip = NULL, clip_v = NULL WHERE id = ?', m.id); return {}; }
    if (verb === 'POST' && more === 'retry') { if (!m.photo) throw no(400, 'There’s no photo to read.'); room(gym); readPhoto(gym, m.id, m.photo); return {}; }
    if (verb === 'PUT' && !more) {
      const b = await json(req), d = cleanMachine(b); if (!d) throw no(400, 'Enter a name.');
      if (!['draft', 'live', 'out'].includes(b.status)) throw no(400, 'Unknown status.');
      db.run('UPDATE machines SET data = ?, status = ?, error = NULL WHERE id = ?', JSON.stringify(d), b.status, m.id); return {};
    }
    throw no(404, 'Not found.');
  }

  /* ---------- a member ---------- */
  async function member(req, res, gym, route) {
    if (route === 'GET gym') return look(gym);
    if (!gym.active) throw no(403, 'This gym’s app is paused. Ask at the front desk.');
    if (route === 'POST join') {
      const b = await json(req), name = text(b.name, 40); guarded(req, tidy(b.code) === gym.join_code, 'That gym code isn’t right. It’s on the poster at the front desk.');
      if (!name) throw no(400, 'Enter your name.'); if (b.consent !== true) throw no(400, 'Tick the box to agree first.');
      const own = code(12), id = Number(db.run('INSERT INTO members (gym_id, name, code_hash, consent_at, created) VALUES (?, ?, ?, ?, ?)', gym.id, name, sha(own), now(), now()).lastInsertRowid);
      signIn(req, res, 'member', '/g/' + gym.slug, gym.id, id); return { code: own.match(/.{4}/g).join('-') };
    }
    if (route === 'POST signin') {
      const { code: own } = await json(req), m = db.get('SELECT id FROM members WHERE code_hash = ? AND gym_id = ?', sha(tidy(own)), gym.id); guarded(req, !!m, 'That personal code isn’t right.');
      signIn(req, res, 'member', '/g/' + gym.slug, gym.id, m.id); return {};
    }
    const s = session(req, 'member', gym.id); if (!s) throw no(401, 'Sign in first.');
    const id = s.member_id;
    if (route === 'GET me') return me(gym, id);
    if (route === 'POST signout') { db.run('DELETE FROM sessions WHERE hash = ?', s.hash); return {}; }
    if (route === 'DELETE me') { db.run('DELETE FROM members WHERE id = ?', id); return {}; }
    if (route === 'POST code') { const own = code(12); db.run('UPDATE members SET code_hash = ? WHERE id = ?', sha(own), id); return { code: own.match(/.{4}/g).join('-') }; }
    if (route === 'PUT log') {
      const b = await json(req), d = cleanLog(b);
      if (!d || !/^\d{4}-\d\d-\d\d$/.test(b.day) || !/^m\d+:.{1,80}$/.test(b.ex)) throw no(400, 'That set can’t be saved.');
      db.run('INSERT INTO logs VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET data = excluded.data', id, b.day, b.ex, JSON.stringify(d));
      return {};
    }
    if (route === 'POST plan') {
      const p = cleanProfile(await json(req)); if (p.bad) throw no(400, p.bad);
      if (db.get('SELECT plan_status AS s FROM members WHERE id = ?', id).s === 'making') throw no(409, 'Claude is already writing your plan.');
      const kit = machines(gym.id, "AND status = 'live'"); if (kit.length < 3) throw no(409, 'The gym hasn’t added its machines yet. Come back soon.');
      if (!plansLeft(id)) throw no(429, `You can make ${PLANS_A_MONTH} plans a month. You get new ones on the 1st.`);
      room(gym);
      const recent = db.all('SELECT day, data FROM logs WHERE member_id = ? ORDER BY day DESC LIMIT 40', id).map(l => { const d = JSON.parse(l.data); return { day: l.day, exercise: d.name, unit: d.unit, sets: d.sets.filter(x => x.done).map(x => [x.kg, x.r]) }; }).filter(l => l.sets.length);
      db.run("UPDATE members SET profile = ?, plan_status = 'making', plan_error = NULL WHERE id = ?", JSON.stringify(p), id);
      start(gym, 'plan', id, cost => ai.makePlan(p, kit, recent, cost),
        plan => db.run("UPDATE members SET plan = ?, plan_status = 'ready' WHERE id = ?", JSON.stringify({ ...plan, made: now().slice(0, 10) }), id),
        say => db.run("UPDATE members SET plan_status = 'failed', plan_error = ? WHERE id = ?", say, id));
      return {};
    }
    throw no(404, 'Not found.');
  }

  /* ---------- requests ---------- */
  function send(res, status, type, data, cache = 'no-store') { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': cache }); res.end(data); }
  const safe = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const page = (res, f, fill = {}) => send(res, 200, TYPES['.html'], files.get(f).toString().replace(/%([A-Z]+)%/g, (all, k) => k in fill ? safe(fill[k]) : all), 'no-cache');
  const initials = n => n.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');

  async function route(req, res) {
    const url = new URL(req.url, 'http://x'), p = url.pathname, get = req.method === 'GET';
    if (!get) {
      // Only this site's own pages may change anything
      const from = req.headers.origin; if (from && ![req.headers.host, publicUrl && new URL(publicUrl).host].includes(URL.parse(from)?.host)) throw no(403, 'Not allowed.');
    }
    if (p.startsWith('/admin/api/')) return send(res, 200, 'application/json', JSON.stringify(await admin(req, res, `${req.method} ${p.slice(11)}`)));
    const [, slug, rest] = p.match(/^\/g\/([a-z0-9-]+)(\/.*)?$/) ?? [];
    if (slug) {
      const gym = db.get('SELECT * FROM gyms WHERE slug = ?', slug); if (!gym) throw no(404, 'There’s no gym at this address.');
      const api = rest?.match(/^\/api\/(staff\/)?(.+)$/);
      if (api) return send(res, 200, 'application/json', JSON.stringify(await (api[1] ? staff : member)(req, res, gym, `${req.method} ${api[2]}`)));
      if (!get) throw no(405, 'Not allowed.');
      if (!rest) { res.writeHead(308, { Location: p + '/' }); return res.end(); }
      const fill = { NAME: gym.name, ACCENT: gym.accent, STYLE: gym.style };
      if (rest === '/') return page(res, 'gym.html', fill);
      if (rest === '/staff') return page(res, 'staff.html', fill);
      if (rest === '/sw.js') return send(res, 200, TYPES['.js'], files.get('sw.js').toString().replace('%SLUG%', gym.slug).replace('%VERSION%', sha(VERSION + gym.name + gym.accent + gym.style).slice(0, 12)).replace("'%FILES%'", SHELL.filter(f => f !== 'gym.html').map(f => `'/app/${f}'`).join(', ')), 'no-cache');
      if (rest === '/manifest.webmanifest') return send(res, 200, 'application/manifest+json', JSON.stringify({ id: `/g/${slug}/`, name: gym.name, short_name: gym.name.slice(0, 14), start_url: './', scope: './', display: 'standalone', orientation: 'portrait', background_color: '#ffffff', theme_color: gym.accent, icons: gym.icon ? [{ src: 'icon', sizes: '512x512', type: 'image/png' }, { src: 'icon', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] : [{ src: 'icon', sizes: 'any', type: 'image/svg+xml' }] }), 'no-cache');
      if (rest === '/icon') return gym.icon ? send(res, 200, 'image/png', gym.icon, 'no-cache') : send(res, 200, 'image/svg+xml', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${gym.accent}"/><text x="256" y="336" font-family="sans-serif" font-weight="800" font-size="230" text-anchor="middle" fill="${onColour(gym.accent)}">${initials(gym.name)}</text></svg>`, 'no-cache');
      const file = rest.match(/^\/(?:photo\/(\d+)|clip\/(\d+)\/([0-9a-f]{12}))$/);
      if (file) {
        const isStaff = session(req, 'staff', gym.id); if (!isStaff && !session(req, 'member', gym.id)) throw no(401, 'Sign in first.');
        const m = db.get('SELECT photo, clip, clip_v, status FROM machines WHERE id = ? AND gym_id = ?', +(file[1] ?? file[2]), gym.id);
        if (!m || !isStaff && !['live', 'out'].includes(m.status) || (file[1] ? !m.photo : m.clip_v !== file[3])) throw no(404, 'There’s no such picture.');
        if (file[2]) return send(res, 200, 'video/mp4', m.clip, 'private, max-age=31536000, immutable');
        return send(res, 200, 'image/jpeg', m.photo, 'private, max-age=604800');
      }
      throw no(404, 'Not found.');
    }
    if (!get) throw no(405, 'Not allowed.');
    if (p === '/') return page(res, 'index.html', { CONTACT: contact });
    if (p === '/admin') return page(res, 'admin.html');
    if (p === '/health') return send(res, 200, 'text/plain', 'ok');
    const f = p.match(/^\/app\/([\w.-]+)$/)?.[1]; if (f && files.has(f) && !f.endsWith('.html')) return send(res, 200, TYPES[path.extname(f)], files.get(f), 'no-cache');
    throw no(404, 'Not found.');
  }

  async function handler(req, res) {
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; media-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
    if (https(req)) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    try { await route(req, res); }
    catch (e) {
      if (!e?.say) console.error(e);
      if (res.headersSent) return res.end();
      const say = e?.say ?? 'Something went wrong. Try again.', wantsPage = req.method === 'GET' && !req.url.includes('/api/');
      if (e?.status === 413) res.setHeader('Connection', 'close');
      send(res, e?.status ?? 500, wantsPage ? 'text/plain; charset=utf-8' : 'application/json', wantsPage ? say : JSON.stringify({ say }));
    }
  }
  // Tests, and a tidy shutdown, wait for Claude's jobs
  return { handler, idle: async () => { while (jobs.size) await Promise.all(jobs); } };
}

// Black or white, whichever reads better on the gym's colour
export function onColour(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4), l = .2126 * r + .7152 * g + .0722 * b;
  return 1.05 / (l + .05) >= (l + .05) / .05 ? '#ffffff' : '#000000';
}

async function body(req, max) {
  const parts = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > max) throw no(413, 'That’s too big to send.'); parts.push(c); }
  return Buffer.concat(parts);
}
async function json(req) {
  if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) throw no(415, 'Not allowed.');
  try { const v = JSON.parse(await body(req, 1e5)); if (v && typeof v === 'object') return v; } catch (e) { if (e?.say) throw e; }
  throw no(400, 'That request can’t be read.');
}
