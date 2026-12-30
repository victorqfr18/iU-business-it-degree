// node tests/run.mjs          checks the rules and that the offline version is up to date
// node tests/run.mjs --stamp  writes the new version into sw.js after a change
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import A from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import * as L from '../logic.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), file = f => path.join(root, f), sw = fs.readFileSync(file('sw.js'), 'utf8');
const files = [...sw.match(/FILES = \[(.*?)\]/s)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== './');
const hash = crypto.createHash('sha256'); for (const f of files) hash.update(fs.readFileSync(file(f))); const version = hash.digest('hex').slice(0, 10);
const pics = [...sw.match(/PICS = \[(.*?)\]/s)[1].matchAll(/'([^']+)'/g)].map(m => `bjj/${m[1]}.webp`), ph = crypto.createHash('sha256'); for (const f of pics) ph.update(fs.readFileSync(file(f))); const photos = ph.digest('hex').slice(0, 10);
const goods = [...sw.match(/GOODS = \[(.*?)\]/s)[1].matchAll(/'([^']+)'/g)].map(m => m[1]), gh = crypto.createHash('sha256'); for (const f of goods) gh.update(fs.readFileSync(file(f))); const stock = gh.digest('hex').slice(0, 10);
if (process.argv.includes('--stamp')) { fs.writeFileSync(file('sw.js'), sw.replace(/VERSION = '[^']*'/, `VERSION = '${version}'`).replace(/PHOTOS = '[^']*'/, `PHOTOS = '${photos}'`).replace(/STOCK = '[^']*'/, `STOCK = '${stock}'`)); console.log('version', version); process.exit(); }
A.equal(sw.match(/VERSION = '([^']*)'/)[1], version, 'The files changed: run node tests/run.mjs --stamp, or phones keep the old version');
A.equal(sw.match(/PHOTOS = '([^']*)'/)[1], photos, 'The photos changed: run node tests/run.mjs --stamp'); A.equal(sw.match(/STOCK = '([^']*)'/)[1], stock, 'The products changed: run node tests/run.mjs --stamp'); A.deepEqual(pics.toSorted(), fs.readdirSync(file('bjj')).map(f => `bjj/${f}`).toSorted());
for (const m of fs.readFileSync(file('index.html'), 'utf8').matchAll(/(?:src|href)="([^"#]+)"|url\(([^)]+)\)/g)) A.ok(files.includes(m[1] ?? m[2]), `${m[1] ?? m[2]} isn't kept for offline use`);

// A made-up plan
const ex = (id, name, o) => ({ id, name, sets: 3, lo: 8, hi: 10, step: 2.5, ...o });
const plan = { sessions: { a: { name: 'Day one', colour: 'blue', min: 60, cue: '', ex: [ex('bench', 'Bench press'), ex('row', 'Cable row', { pin: true, step: undefined }), ex('plank', 'Plank', { unit: 's', lo: 30, hi: 45 })] }, b: { name: 'Day two', colour: 'red', min: 60, cue: '', ex: [ex('squat', 'Squat'), ex('row', 'Cable row', { pin: true })] } },
  week: ['a', 'rest', 'b', 'rest', 'rest', 'rest', 'rest'].map(x => ({ do: x })), targets: { goal: [70, 75], weighIns: 4 } };
const S = (kg, ...r) => r.map(x => ({ kg, r: x, done: true })), days = { '2030-01-07': { date: '2030-01-07', kg: 80, work: { plan: 'a', mode: 'full', ex: { bench: { sets: S(60, 10, 10, 10) }, row: { sets: S(50, 10, 10, 10) } } } } };
const at = (s, id) => L.target(plan.sessions[s].ex.find(e => e.id === id), days, s, '2030-01-14');
A.equal(L.mistake(plan), ''); A.equal(L.write(at('a', 'bench').sets), '62.5 × 8, 8, 8'); A.equal(at('a', 'row').sets[0].kg, null, 'the next pin is never guessed'); A.equal(L.upcoming(plan, days, '2030-01-09').id, 'b');
// Out and back in: the same log
const back = L.readBackup(`Here it is:\n${L.backup({ plan: { current: plan }, days })}\n`); A.deepEqual(back.days['2030-01-07'].work.ex, days['2030-01-07'].work.ex); A.equal(L.dayText(plan, back.days, '2030-01-07'), L.dayText(plan, days, '2030-01-07'));
for (const t of ['', 'hello', '{"a":1}', L.backup({ plan: { current: plan }, days }).slice(0, -40), L.backup({ plan: { current: { ...plan, week: [] } }, days })]) A.ok(L.readBackup(t).bad, t.slice(0, 30));
const nasty = L.readBackup(JSON.stringify({ trainingLog: 1, plan: { current: plan }, days: { '2030-01-08': { kg: '"><img src=x>', work: { plan: 'a', ex: { bench: { sets: [{ kg: '"><b>', r: 'x', done: 1 }] }, '"><b>': { sets: [] } } } }, 'x"': {}, '2030-01-09': { work: { plan: 'zz', ex: {} } } } }));
A.deepEqual(Object.keys(nasty.days), ['2030-01-08']); A.equal(nasty.days['2030-01-08'].kg, null); A.deepEqual(nasty.days['2030-01-08'].work.ex, { bench: { sets: [{ kg: null, r: 0, done: true }] } });
// Targets from a chat
const T = t => L.readTargets(plan, days, t).map(g => g.bad ? 'bad' : `${g.k} ${g.ex.id} ${L.write(g.sets, g.ex.unit)}`);
A.deepEqual(T('**Day one**\n- Bench press: 57.5 x 10, 10, 10\n- Cable row 52,5 x 8, 8\n- Plank 40 s, 40 s\n\nDay two: Squat 80 x 8, 8, 8\nCable row 50 x 10'), ['a bench 57.5 × 10, 10, 10', 'a row 52.5 × 8, 8', 'a plank 40 s, 40 s', 'b squat 80 × 8, 8, 8', 'b row 50 × 10']);
A.deepEqual(T('Squat 80 x 8'), ['b squat 80 × 8']); A.deepEqual(T('Cable row 50 x 10'), ['bad'], 'in two sessions: ask'); A.deepEqual(T('Lunges 20 x 10\nBench press maybe 60'), ['bad', 'bad']);
// What Claude reads, and what comes back
const chat = L.forChat(plan, days, '2030-01-14', { date: '2030-01-14', k: 'a' }); for (const t of ['Bench press: 3 sets of 8–10, steps of 2.5 kg', '60 × 10, 10, 10', 'Goal weight: 70 to 75 kg', 'as Day one unless']) A.ok(chat.includes(t), t); A.ok(!/undefined|null|NaN|\[object/.test(chat));
const ans = L.readAnswer('Good session.\n\n```targets\nDay one\nBench press 62.5 x 8, 8, 8\n```\n```log\nDay two\nSquat 80 x 8, 8, felt easy\n```'); A.deepEqual(ans, { say: 'Good session.', targets: 'Day one\nBench press 62.5 x 8, 8, 8', log: 'Day two\nSquat 80 x 8, 8, felt easy', off: '' });
const lg = L.readLog(plan, days, ans.log, 'a'); A.equal(lg.k, 'b'); A.equal(L.write(lg.got[0].sets), '80 × 8, 8'); A.equal(lg.got[0].note, 'felt easy');
for (const t of ['Fine.\n```targets\nDay one\nBench', 'Fine.\n```targ', 'Fine.\n``']) A.deepEqual(L.readAnswer(t), { say: 'Fine.', targets: '', log: '', off: '' }, 'a block still being written stays hidden: ' + t);
A.deepEqual(L.readTargets(plan, days, chat.match(/```targets\n([\s\S]*?)```/)[1]).map(g => !!g.bad), [false, false], 'the example Claude is shown can be read');
// Days without training
const off = { ...days, '2030-01-09': { date: '2030-01-09', off: true }, '2030-01-08': { date: '2030-01-08', off: true, kg: 80 } }; A.match(L.dayText(plan, off, '2030-01-09'), /Didn’t train \(a lifting day in the plan\)/); A.match(L.dayText(plan, off, '2030-01-08'), /80 kg\nDidn’t train$/); A.ok(!L.dayText(plan, { '2030-01-07': { ...days['2030-01-07'], off: true } }, '2030-01-07').includes('Didn’t'));
A.equal(L.upcoming(plan, off, '2030-01-14').id, 'b', 'a missed day never moves the order on'); A.match(L.brief(plan, off, '2030-01-14'), /Didn’t train/);
A.deepEqual(L.readOff('2030-01-09\n2030-01-09\n2030-02-31\n2030-01-07\n2030-01-20', days, '2030-01-14').map(x => [x.d, !!x.bad]), [['2030-01-09', false], ['2030-01-07', true], ['2030-01-20', true]]);
// Another order: what the ids leave out stays behind the one it followed, and junk changes nothing
const abc = ['a', 'b', 'c', 'd'].map(id => ({ id })), ids = l => l.map(x => x.id).join('');
for (const [o, want] of [[['b', 'a', 'c', 'd'], 'bacd'], [['d', 'c'], 'abdc'], [['c', 'a'], 'cdab'], [['x', 'b', 'b'], 'abcd'], [[], 'abcd'], [null, 'abcd'], ['ba', 'abcd'], [{ 0: 'b' }, 'abcd']]) A.equal(ids(L.inOrder(abc, o)), want, JSON.stringify(o));
const two = plan.sessions.a.ex.length > 1 ? 'a' : 'b', turned = plan.sessions[two].ex.map(e => e.id).reverse(); A.deepEqual(L.withOrder(plan, { [two]: turned }).sessions[two].ex.map(e => e.id), turned); A.equal(L.withOrder(plan, undefined), plan);
A.deepEqual(L.readBackup(L.backup({ plan: { current: plan, order: { a: ['bench'] } }, days: { '2030-01-07': { ...days['2030-01-07'], work: { ...days['2030-01-07'].work, order: { a: ['bench'] } } } } })).days['2030-01-07'].work.order, { a: ['bench'] }, 'a backup keeps the order');
// Rest: your own time wins, junk is ignored, low reps rest longer than high ones
const R = (lo, hi, more) => L.restFor({ id: 'x', lo, hi, ...more }, more?.own);
A.deepEqual([R(6, 10), R(8, 10), R(8, 12), R(10, 15), R(15, 20), R(30, 45, { unit: 's' }), R()], [180, 150, 120, 90, 60, 60, 90]);
A.equal(R(6, 10, { rest: 200 }), 200); A.equal(R(6, 10, { rest: 200, own: { x: 45 } }), 45);
for (const x of [0, -15, 9999, '90', null, 90.5, NaN, {}]) A.equal(R(6, 10, { own: { x } }), 180, String(x));
A.deepEqual([0, 9, 60, 119.9, 600].map(L.mmss), ['0:00', '0:09', '1:00', '1:59', '10:00']);
console.log('All good');
