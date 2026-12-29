import test from 'node:test'; import A from 'node:assert/strict'; import http from 'node:http';
import Anthropic from '@anthropic-ai/sdk';
import { openDb } from '../server/db.js'; import { createApp, onColour } from '../server/app.js'; import { fill } from '../server/demo.js';
import { makeAI, price } from '../server/claude.js'; import { cleanProfile, planProblem } from '../server/shapes.js'; import * as L from '../public/logic.js';

const JPEG = Buffer.from('ffd8ffe000104a464946', 'hex'), PROFILE = { goal: 'muscle', level: 'new', days: 1, minutes: 45, age: 30, notes: 'sore knee' };
const machineData = { name: 'Leg press', kind: 'machine', muscles: ['thighs'], moves: ['Leg press'], setup: [], how: [], avoid: [], check: '', people: false };
const planFor = id => ({ summary: 'Hello.', see_first: '', sessions: [{ name: 'One', warmup: 'Walk.', exercises: [{ machine: id, name: 'Leg press', sets: 3, low: 8, high: 12, unit: 'reps', weight: true, rest: 90, cue: 'c', why: 'w', swap: null }] }] });
const listen = h => new Promise(ok => { const s = http.createServer(h).listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}`, close: () => s.close() })); });

async function setup(t, ai = {}) {
  const calls = [], db = openDb(':memory:'); let gate = null;
  const fake = { readMachine: async (_, cost) => { await gate; cost('claude-opus-5-6', .03); return ai.read ? ai.read() : machineData; }, makePlan: async (p, kit, recent, cost) => { calls.push({ p, kit, recent }); await gate; cost('claude-opus-5-6', .1); return ai.plan ? ai.plan(kit) : planFor('m' + kit[0].id); } };
  const app = createApp({ db, ai: fake, adminKey: 'operator-key-123' }), s = await listen(app.handler); t.after(s.close);
  // Each person is a browser with its own cookies
  const person = () => { const jar = {}; return async (method, path, data, headers = {}) => {
    const raw = Buffer.isBuffer(data), r = await fetch(s.url + path, { method, redirect: 'manual', headers: { ...(data === undefined ? {} : { 'content-type': raw ? 'image/jpeg' : 'application/json' }), cookie: Object.entries(jar).map(x => x.join('=')).join('; '), ...headers }, body: data === undefined ? undefined : raw ? data : JSON.stringify(data) });
    for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split('='); jar[k] = v; }
    const body = await r.text(); let out = body; try { out = JSON.parse(body); } catch { /* a page */ } return { status: r.status, out, headers: r.headers };
  }; };
  const op = person(); await op('POST', '/admin/api/login', { key: 'operator-key-123' });
  const gym = async (slug, budget = 25) => { const { out: { key } } = await op('POST', '/admin/api/gyms', { name: slug, slug, accent: '#112233', budget }), staff = person(); A.equal((await staff('POST', `/g/${slug}/api/staff/login`, { key })).status, 200); return { staff, key, code: (await staff('GET', `/g/${slug}/api/staff/state`)).out.code }; };
  const join = async (slug, code) => { const m = person(), r = await m('POST', `/g/${slug}/api/join`, { name: 'Ann', code, consent: true }); A.equal(r.status, 200, r.out.say); return Object.assign(m, { code: r.out.code }); };
  const stock = async (slug, staff, n = 3) => { const ids = []; for (let i = 0; i < n; i++) { const r = await staff('POST', `/g/${slug}/api/staff/machines`, JPEG); A.equal(r.status, 200, r.out.say); ids.push(r.out.id); await app.idle(); await staff('PUT', `/g/${slug}/api/staff/machines/${r.out.id}`, { ...machineData, name: 'Machine ' + i, status: 'live' }); } return ids; };
  return { app, db, calls, person, op, gym, join, stock, hold: p => { gate = p; } };
}

test('photo to published machine to plan to logged set', async t => {
  const { app, calls, gym, join, stock } = await setup(t), { staff, code } = await gym('iron');
  const { out: { id } } = await staff('POST', '/g/iron/api/staff/machines', JPEG); await app.idle();
  const m = await join('iron', code.toLowerCase());
  A.equal((await m('GET', '/g/iron/api/me')).out.machines.length, 0, 'members never see a page nobody checked');
  A.equal((await m('GET', `/g/iron/photo/${id}`)).status, 404); A.equal((await staff('GET', `/g/iron/photo/${id}`)).status, 200);
  A.equal((await m('POST', '/g/iron/api/plan', PROFILE)).status, 409, 'no machines yet');
  await staff('PUT', `/g/iron/api/staff/machines/${id}`, { ...machineData, status: 'live' }); await stock('iron', staff, 2);
  A.equal((await m('POST', '/g/iron/api/plan', PROFILE)).status, 200); await app.idle();
  A.ok(!JSON.stringify(calls).includes('Ann'), 'the name never goes to Claude');
  const me = (await m('GET', '/g/iron/api/me')).out; A.equal(me.status, 'ready'); A.equal(me.left, 3);
  const row = { day: '2030-01-07', ex: L.keyOf(me.plan.sessions[0].exercises[0]), name: 'Leg press', session: 'One', unit: 'reps', sets: [{ kg: 60, r: 10, done: true }] };
  A.equal((await m('PUT', '/g/iron/api/log', row)).status, 200); await m('PUT', '/g/iron/api/log', { ...row, sets: [{ kg: 62.5, r: 9, done: true }] });
  A.deepEqual((await m('GET', '/g/iron/api/me')).out.logs.map(l => l.sets), [[{ kg: 62.5, r: 9, done: true }]], 'sent twice, kept once');
  await m('POST', '/g/iron/api/plan', PROFILE); await app.idle(); A.deepEqual(calls.at(-1).recent, [{ day: '2030-01-07', exercise: 'Leg press', unit: 'reps', sets: [[62.5, 9]] }]);
});

test('gyms and members can’t reach each other', async t => {
  const { app, person, gym, join, stock } = await setup(t), a = await gym('aaa'), b = await gym('bbb'), [id] = await stock('aaa', a.staff);
  A.equal((await b.staff('GET', '/g/aaa/api/staff/state')).status, 401, 'another gym’s staff');
  A.equal((await b.staff('DELETE', `/g/bbb/api/staff/machines/${id}`)).status, 404, 'another gym’s machine through your own gym'); A.equal((await b.staff('GET', `/g/bbb/photo/${id}`)).status, 404);
  const m = await join('aaa', a.code); A.equal((await m('GET', '/g/bbb/api/me')).status, 401); A.equal((await m('GET', '/g/aaa/api/staff/state')).status, 401); A.equal((await m('GET', '/admin/api/gyms')).status, 401); A.equal((await a.staff('GET', '/admin/api/gyms')).status, 401);
  A.equal((await person()('POST', '/g/bbb/api/signin', { code: m.code })).status, 401, 'a personal code belongs to one gym'); A.equal((await person()('POST', '/g/aaa/api/signin', { code: m.code.toLowerCase().replaceAll('-', ' ') })).status, 200);
  A.equal((await person()('GET', `/g/aaa/photo/${id}`)).status, 401); A.equal((await m('POST', '/g/aaa/api/signout', undefined, { origin: 'https://evil.example' })).status, 403);
  await m('POST', '/g/aaa/api/plan', PROFILE); await app.idle(); A.equal((await m('DELETE', '/g/aaa/api/me')).status, 200); A.equal((await m('GET', '/g/aaa/api/me')).status, 401);
});

test('Claude’s cost stays inside the cap', async t => {
  const { app, db, op, hold, gym, join, stock } = await setup(t), { staff, code } = await gym('cap', .5);
  await stock('cap', staff); const ms = await Promise.all([1, 2, 3, 4].map(() => join('cap', code)));
  let go; hold(new Promise(r => { go = r; }));
  A.deepEqual((await Promise.all(ms.map(m => m('POST', '/g/cap/api/plan', PROFILE)))).map(r => r.status).sort(), [200, 200, 402, 402], '$0.09 spent and $0.15 held for each running job');
  go(); await app.idle(); A.ok(db.get('SELECT SUM(cost) AS c FROM usage').c < .5); const [g] = (await op('GET', '/admin/api/gyms')).out.gyms; A.equal(g.spent.toFixed(2), '0.29');
  await op('PATCH', `/admin/api/gyms/${g.id}`, { budget: 25 }); const m = await join('cap', code);
  for (let i = 0; i < 4; i++) { A.equal((await m('POST', '/g/cap/api/plan', PROFILE)).status, 200); await app.idle(); } A.equal((await m('POST', '/g/cap/api/plan', PROFILE)).status, 429, 'four plans a month');
  await op('PATCH', `/admin/api/gyms/${g.id}`, { active: false }); A.equal((await m('GET', '/g/cap/api/me')).status, 403); A.equal((await staff('GET', '/g/cap/api/staff/state')).status, 200, 'staff still get in');
});

test('when Claude fails', async t => {
  let bad = true; const { app, gym, join, stock } = await setup(t, { plan: kit => { if (bad) throw { say: 'Claude is busy.' }; return planFor('m' + kit[0].id); } }), { staff, code } = await gym('oops'); await stock('oops', staff);
  const m = await join('oops', code); await m('POST', '/g/oops/api/plan', PROFILE); await app.idle();
  let me = (await m('GET', '/g/oops/api/me')).out; A.deepEqual([me.status, me.error, me.left], ['failed', 'Claude is busy.', 4], 'a failed plan isn’t counted');
  bad = false; await m('POST', '/g/oops/api/plan', PROFILE); await app.idle(); bad = true; await m('POST', '/g/oops/api/plan', PROFILE); await app.idle(); me = (await m('GET', '/g/oops/api/me')).out; A.equal(me.status, 'failed'); A.ok(me.plan, 'the old plan survives');
});

test('wrong codes run out, and bad input is refused', async t => {
  const { person, gym } = await setup(t), { staff, key } = await gym('door'), p = person();
  A.equal((await staff('POST', '/g/door/api/staff/machines', Buffer.from('<svg onload=alert(1)>'))).status, 400); A.equal((await p('POST', '/g/door/api/join', { name: 'x', code: 'nope', consent: true }, { 'content-type': 'text/plain' })).status, 415);
  for (let i = 0; i < 20; i++) A.equal((await p('POST', '/g/door/api/staff/login', { key: 'nope' })).status, 401); A.equal((await p('POST', '/g/door/api/staff/login', { key })).status, 429);
  A.equal((await p('GET', '/g/nowhere/')).status, 404); for (const x of ['/app/..%2fserver%2fapp.js', '/app/gym.html', '/data/gyms.db', '/g/door/api/me']) A.ok((await p('GET', x)).status >= 400, x);
});

test('a gym’s name can’t break the page', async t => {
  const { op, person } = await setup(t); await op('POST', '/admin/api/gyms', { name: '"><script>x</script>', slug: 'xss', accent: '#ffffff', budget: 1 });
  const { out, headers } = await person()('GET', '/g/xss/'); A.ok(!out.includes('<script>x')); A.match(headers.get('content-security-policy'), /default-src 'self'/); A.ok(!(await person()('GET', '/g/xss/icon')).out.includes('<script>'));
  const sw = (await person()('GET', '/g/xss/sw.js')).out; A.ok(!sw.includes('%')); for (const [, f] of sw.matchAll(/'(\/app\/[^']+)'/g)) A.equal((await person()('GET', f)).status, 200, f);
});

test('what to do next', () => {
  const e = { machine: 'm1', name: 'Press', sets: 3, low: 8, high: 12, unit: 'reps', weight: true }, did = (kg, ...r) => ({ unit: 'reps', sets: r.map(x => ({ kg, r: x, done: true })) }), T = l => { const t = L.target(e, l); return [!!t.up, t.sets.map(s => s.r), t.sets[0].kg]; };
  A.deepEqual(T(null), [false, [8, 8, 8], null]); A.deepEqual(T(did(50, 10, 9, 8)), [false, [11, 10, 9], 50]); A.deepEqual(T(did(50, 12, 12, 12)), [true, [8, 8, 8], 50]);
  A.deepEqual(T(did(50, 12, 12)), [false, [12, 12, 12], 50], 'a set was left out: not yet'); A.deepEqual(T(did(50, 9, 6, 5)), [false, [10, 8, 8], 50]); A.equal(L.write(did(50, 10, 9)), '50 kg × 10, 9');
  const plan = { sessions: [{ name: 'A' }, { name: 'B' }] }, l = (day, session) => ({ day, session, ...did(50, 8) });
  A.equal(L.nextSession(plan, [], '2030-01-03'), 0); A.equal(L.nextSession(plan, [l('2030-01-01', 'A')], '2030-01-03'), 1); A.equal(L.nextSession(plan, [l('2030-01-03', 'A')], '2030-01-03'), 0); A.equal(L.nextSession(plan, [l('2030-01-01', 'B'), l('2030-01-02', 'old plan')], '2030-01-03'), 0);
  A.equal(onColour('#ffe600'), '#000000'); A.equal(onColour('#1551a4'), '#ffffff');
});

test('a machine’s animation', async t => {
  const { gym, join, stock } = await setup(t), a = await gym('clip'), b = await gym('else'), [id] = await stock('clip', a.staff), mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(50)]), at = `/g/clip/api/staff/machines/${id}/clip`;
  A.equal((await a.staff('PUT', at, JPEG)).status, 400); A.equal((await b.staff('PUT', at.replace('/g/clip', '/g/else'), mp4)).status, 404); A.equal((await a.staff('PUT', at, mp4)).status, 200);
  const m = await join('clip', a.code), one = async () => (await m('GET', '/g/clip/api/me')).out.machines.find(x => x.id === id), v = (await one()).clip; const r = await m('GET', `/g/clip/clip/${id}/${v}`); A.equal(r.status, 200); A.equal(r.headers.get('content-type'), 'video/mp4');
  A.equal((await b.staff('GET', `/g/clip/clip/${id}/${v}`)).status, 401); A.equal((await b.staff('GET', `/g/else/clip/${id}/${v}`)).status, 404); A.equal((await m('GET', `/g/clip/clip/${id}/000000000000`)).status, 404);
  await a.staff('PUT', at, Buffer.concat([mp4, Buffer.from('x')])); A.notEqual((await one()).clip, v, 'a new file gets a new address'); await a.staff('PUT', `/g/clip/api/staff/machines/${id}`, { ...machineData, status: 'live' }); A.ok((await one()).clip, 'editing the text keeps it');
  A.equal((await a.staff('DELETE', at)).status, 200); A.equal((await one()).clip, null); A.ok((await one()).photo, 'only the animation goes');
});

test('the class timetable', async t => {
  const R = x => L.readClasses(x); A.deepEqual(R('Tuesday 5:30 pm Lift\n\nmon 06:15 HYROX').classes, [{ d: 0, t: '06:15', name: 'HYROX' }, { d: 1, t: '17:30', name: 'Lift' }]);
  A.equal(R('Mon 12:15am A').classes[0].t, '00:15'); A.equal(R('Mon 12:15pm A').classes[0].t, '12:15'); for (const x of ['Yoga at 6', 'Mon 25:00 A', 'Mon 13:00pm A', 'Mon 6:15', 'Abc 06:15 A']) A.equal(R(x).bad, x); A.deepEqual(R(L.writeClasses(R('Sun 8.30 Yoga').classes)).classes, [{ d: 6, t: '08:30', name: 'Yoga' }]);
  const { gym, join } = await setup(t), { staff, code } = await gym('cls'), m = await join('cls', code); A.deepEqual((await m('GET', '/g/cls/api/me')).out.classes, []);
  A.equal((await m('PUT', '/g/cls/api/staff/classes', { text: '' })).status, 401); A.match((await staff('PUT', '/g/cls/api/staff/classes', { text: 'Mon 06:15 Yoga\nlater: Spin' })).out.say, /later: Spin/); await staff('PUT', '/g/cls/api/staff/classes', { text: 'Mon 06:15 Yoga' }); A.equal((await m('GET', '/g/cls/api/me')).out.classes.length, 1);
});

test('the demo’s plans pass the checks a real one has to', () => {
  const db = openDb(':memory:'); fill(db); for (const m of db.all('SELECT gym_id, plan, profile FROM members')) A.equal(planProblem(JSON.parse(m.plan), db.all('SELECT id FROM machines WHERE gym_id = ?', m.gym_id).map(x => 'm' + x.id), JSON.parse(m.profile).days), '');
  const p = planFor('m1'), but = f => { const c = structuredClone(p); f(c.sessions[0].exercises[0], c); return planProblem(c, ['m1'], 1); };
  A.equal(planProblem(p, ['m1'], 1), ''); A.match(but(e => { e.machine = 'm9'; }), /doesn't have/); A.match(but(e => { e.sets = 40; }), /out of range/); A.match(but(e => { e.high = 2; }), /out of range/); A.match(planProblem(p, ['m1'], 3), /exactly 3/);
  A.match(cleanProfile({ ...PROFILE, age: 14 }).bad, /16/); A.ok(cleanProfile({ ...PROFILE, goal: 'constructor' }).bad);
});

// The real SDK against a stand-in for the API: what goes out, and what happens to each kind of answer
test('requests to Claude', async t => {
  const sent = []; let answers = [];
  const s = await listen(async (req, res) => {
    let b = ''; for await (const c of req) b += c; sent.push({ beta: req.headers['anthropic-beta'], ...JSON.parse(b) }); const { text = '', stop = 'end_turn', status } = answers.shift();
    if (status) { res.writeHead(status, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'no' } })); }
    res.writeHead(200, { 'content-type': 'text/event-stream' }); const ev = d => res.write(`event: ${d.type}\ndata: ${JSON.stringify(d)}\n\n`);
    ev({ type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, usage: { input_tokens: 1000, output_tokens: 1 } } });
    ev({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }); ev({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } }); ev({ type: 'content_block_stop', index: 0 });
    ev({ type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: 1000 } }); ev({ type: 'message_stop' }); res.end();
  }); t.after(s.close);
  const quiet = console.error; console.error = () => {}; t.after(() => { console.error = quiet; });
  const ai = makeAI({ client: new Anthropic({ apiKey: 'test', baseURL: s.url, maxRetries: 0 }) }), run = async (list, f) => { answers = list; sent.length = 0; let cost = 0; try { return { out: await f((_, c) => { cost += c; }), get cost() { return cost; } }; } catch (e) { return { say: e.say, cost }; } };
  const kit = [{ id: 1, status: 'live', ...machineData }], plan = c => ai.makePlan(PROFILE, kit, [], c), good = { text: JSON.stringify(planFor('m1')) };
  let r = await run([good], plan); A.equal(r.out.sessions.length, 1); A.equal(r.cost.toFixed(4), '0.0240'); A.equal(sent[0].model, 'claude-opus-5-6'); A.match(sent[0].beta, /server-side-fallback/); A.deepEqual(sent[0].output_config.format.schema.properties.sessions.items.properties.exercises.items.properties.machine.enum, ['m1']);
  r = await run([{ text: '', stop: 'schema_enforcement_failed' }, good], plan); A.ok(r.out); A.equal(r.cost.toFixed(4), '0.0480', 'both tries are paid for');
  r = await run([{ text: JSON.stringify(planFor('m9')) }, good], plan); A.ok(r.out); A.match(JSON.stringify(sent[1].messages), /doesn't have/);
  r = await run([{ stop: 'max_tokens' }, { stop: 'max_tokens' }], plan); A.match(r.say, /couldn’t be used/); r = await run([{ stop: 'refusal' }], plan); A.match(r.say, /couldn’t help/); r = await run([{ status: 401 }], plan); A.match(r.say, /key isn’t accepted/);
  r = await run([{ text: JSON.stringify({ ...machineData, equipment: true }) }], c => ai.readMachine(JPEG, c)); A.equal(r.out.name, 'Leg press'); A.equal(sent[0].messages[0].content[0].source.data, JPEG.toString('base64'));
  r = await run([{ text: JSON.stringify({ ...machineData, name: '', equipment: false }) }], c => ai.readMachine(JPEG, c)); A.match(r.say, /no gym equipment/); A.equal(sent.length, 1);
  A.ok(price('some-new-model', { input_tokens: 1e6 }) >= price('claude-opus-5-6', { input_tokens: 1e6 }));
});
