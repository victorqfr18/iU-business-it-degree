// Where the log lives. On your own phone: only there. As a page on claude.ai: in that page's private database,
// with a copy here, so a dead signal in the gym never costs a set.
const KEY = 'topset.v1', LATE = 'topset.late.v1', BEFORE = 'topset.before.v1';
export const EMPTY = { plan: null, set: {}, targets: {}, moves: {}, days: {} };
const parse = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const copy = v => (v == null ? v : JSON.parse(JSON.stringify(v)));

// path is 'plan', 'set', 'targets', 'moves' or 'days/2030-01-07'
const read = (S, path) => (path.startsWith('days/') ? S.days[path.slice(5)] : S[path]);
function put(S, path, v) {
  if (!path.startsWith('days/')) return { ...S, [path]: v ?? EMPTY[path] };
  const days = { ...S.days }; if (v == null) delete days[path.slice(5)]; else days[path.slice(5)] = v; return { ...S, days };
}

export function open(onChange) {
  let S = { ...EMPTY, ...parse(KEY) }, kept = true, trail = [], demo = null, db = null;
  const late = new Set(parse(LATE) ?? []), busy = new Set();
  const state = () => (demo ? 'demo' : !kept ? 'risk' : db && late.size ? 'late' : 'ok'), tell = remote => onChange(demo ?? S, { remote, state: state() });
  const keep = () => { kept = write(KEY, S); };

  function set(path, v) {
    if (demo) { demo = put(demo, path, v); return; }
    S = put(S, path, v); keep(); if (db) { late.add(path); write(LATE, [...late]); send(path); }
  }
  // One write at a time for each document, always with the newest value
  async function send(path) {
    if (!db || busy.has(path)) return; busy.add(path);
    try {
      for (let sent; late.has(path);) {
        sent = JSON.stringify(read(S, path) ?? null); const ref = db.doc(path.startsWith('days/') ? path : `me/${path}`), v = JSON.parse(sent);
        await (v === null ? ref.delete() : ref.set(v)); if (JSON.stringify(read(S, path) ?? null) === sent) { late.delete(path); write(LATE, [...late]); }
      }
    } catch { /* it stays in the late list and goes with the next try */ } finally { busy.delete(path); tell(true); }
  }
  const flush = () => { for (const p of [...late]) send(p); };

  const api = {
    get S() { return demo ?? S; }, get demo() { return !!demo; }, get online() { return !!db; },
    // label: what an undo button says. Changes with the same tag, like typing in one field, are undone together
    save(changes, label, tag) {
      const was = Object.keys(changes).map(p => [p, copy(read(api.S, p))]), top = trail.at(-1);
      if (label) { if (tag && top?.tag === tag) { for (const [p, v] of was) if (!top.was.some(w => w[0] === p)) top.was.push([p, v]); } else trail.push({ label, tag, was }); trail = trail.slice(-30); }
      for (const [p, v] of Object.entries(changes)) set(p, copy(v)); tell(false);
    },
    get last() { return trail.at(-1)?.label ?? ''; },
    undo() { const t = trail.pop(); if (!t) return ''; for (const [p, v] of t.was) set(p, v); tell(false); return t.label; },
    replace(next, label) {   // a whole new state: an import or a fresh start. The one before it is kept once
      if (demo) { demo = null; } write(BEFORE, S); const all = new Set([...['plan', 'set', 'targets', 'moves'], ...Object.keys(S.days).map(d => `days/${d}`), ...Object.keys(next.days).map(d => `days/${d}`)]);
      const changes = {}; for (const p of all) { const a = read(S, p), b = read(next, p); if (JSON.stringify(a ?? null) !== JSON.stringify(b ?? null)) changes[p] = b ?? null; } api.save(changes, label);
    },
    show(sample) { demo = sample; trail = []; tell(false); }, hide() { demo = null; trail = []; tell(false); },
  };

  addEventListener('storage', e => { if (e.key === KEY && !db) { S = { ...EMPTY, ...parse(KEY) }; tell(true); } });
  try { navigator.storage?.persist?.().catch(() => {}); if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.claude?.use) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch { /* a page inside another page may not */ }
  addEventListener('online', flush); setInterval(flush, 20000);

  // The database, if this page has one. What waits to be sent wins over what comes in
  api.ready = (async () => {
    const got = window.claude?.use ? await window.claude.use('db').catch(() => null) : null; if (!got) return false;
    const seen = {}, take = (paths, docs) => { for (const [p, v] of docs) if (!late.has(p)) S = put(S, p, copy(v)); for (const p of paths()) if (!late.has(p) && !docs.some(d => d[0] === p)) S = put(S, p, null); keep(); };
    const listen = (name, path, paths) => new Promise(ok => {
      const timer = setTimeout(() => ok(false), 10000);
      got.collection(name).onSnapshot(q => { if (q.metadata?.fromCache && !q.docs.length) return; take(paths, q.docs.map(d => [path(d.id), d.data()])); seen[name] = true; clearTimeout(timer); ok(true); tell(true); }, () => { clearTimeout(timer); ok(false); });
    });
    db = got; await Promise.all([listen('me', id => id, () => ['plan', 'set', 'targets', 'moves']), listen('days', id => `days/${id}`, () => Object.keys(S.days).map(d => `days/${d}`))]); flush(); tell(true); return true;
  })();
  return api;
}
