// node tests/run.mjs          checks the rules, on made-up numbers, and that the offline version is up to date
// node tests/run.mjs --stamp  writes the new version into sw.js after a change
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import A from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import * as L from '../logic.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), file = f => path.join(root, f), sw = fs.readFileSync(file('sw.js'), 'utf8');
const files = [...sw.match(/FILES = \[(.*?)\]/s)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== './');
const hash = crypto.createHash('sha256'); for (const f of files) hash.update(fs.readFileSync(file(f))); const version = hash.digest('hex').slice(0, 10);
if (process.argv.includes('--stamp')) { fs.writeFileSync(file('sw.js'), sw.replace(/VERSION = '[^']*'/, `VERSION = '${version}'`)); console.log('version', version); process.exit(); }
let n = 0; const test = (name, f) => { try { f(); n++; } catch (e) { console.error(`FAIL ${name}\n`, e); process.exitCode = 1; } }, eq = A.deepEqual;
const sub = (o = {}) => ({ id: 'a', name: 'Filmbox', cents: 999, every: 'month', next: '2027-01-15', day: 15, cat: 'fun', trial: false, ...o }), start = (...s) => ({ ...L.blank(), subs: Object.fromEntries(s.map(x => [x.id, x])) });
const dates = (d, id = 'a') => L.counted(d, id), run = (s, times) => { let d = s.next; const out = []; for (let i = 0; i < times; i++) { out.push(d); d = L.after(d, s.every, s.day); } return out; };

test('offline version', () => A.equal(sw.match(/VERSION = '([^']*)'/)[1], version, 'The files changed: run node tests/run.mjs --stamp, or phones keep the old version'));
test('every file of the app is kept offline', () => { const have = fs.readdirSync(root).filter(f => /\.(js|css|html|woff2|webmanifest)$/.test(f) && f !== 'sw.js'); eq(have.filter(f => !files.includes(f)), []); });

test('typing an amount', () => {
  for (const [t, c] of Object.entries({ '12.50': 1250, '12,50': 1250, '12,5': 1250, 12: 1200, '12.': 1200, '0.07': 7, ',99': 99, '.99': 99, '€4.20': 420, ' 4.20 € ': 420, '1,234.56': 123456, '1.234,56': 123456, '1 234,56': 123456, '1234.56': 123456, '1,234,567.89': null, '1000000': 100000000, '19.99': 1999, '1.10': 110, '4.35': 435, '8.2': 820, '0': 0 })) A.equal(L.cents(t), c, t);
  for (const t of ['', '.', ',', 'abc', '1.234', '1,234', '12.345', '1..2', '1,2,3', '-5', '1e3', '12.34.56', '12,34.56', '1000000.01', null, undefined]) A.equal(L.cents(t), null, String(t));
});
test('every cent up to 200 euro survives being typed and shown', () => { for (let c = 1; c <= 20000; c++) { A.equal(L.cents(L.plain(c)), c); A.equal(L.cents(L.plain(c).replace('.', ',')), c); } });
test('showing euro', () => { eq([0, 5, 1250, 123456, 100000000, -1250].map(L.euro), ['€0.00', '€0.05', '€12.50', '€1,234.56', '€1,000,000.00', '-€12.50']); });
test('Irish dates', () => { eq([L.show('2027-01-05', '2027-03-01'), L.show('2028-01-05', '2027-03-01'), L.showDay('2027-01-05', '2027-01-20'), L.showDay('2026-12-31', '2027-01-06'), L.showDay('2027-01-05', '2027-01-06'), L.slashed('2027-01-05'), L.monthName('2027-02', '2027-01-01'), L.monthName('2026-12', '2027-01-01')], ['5 Jan', '5 Jan 2028', 'Tue 5 Jan', '31 Dec 2026', 'Yesterday', '05/01/2027', 'February', 'December 2026']); });
test('how long until', () => { eq(['2027-01-31', '2027-02-01', '2027-02-03', '2027-01-30', '2027-01-20'].map(d => L.when(d, '2027-01-31')), ['today', 'tomorrow', 'in 3 days', 'yesterday', '11 days ago']); });
test('summer time doesn’t add or lose a day', () => { A.equal(L.gap('2027-03-27', '2027-03-29'), 2); A.equal(L.gap('2027-10-30', '2027-11-01'), 2); A.equal(L.plus('2027-03-27', 7), '2027-04-03'); });
test('real dates only', () => { eq(['2028-02-29', '2027-02-29', '2027-04-31', '2027-13-01', '2027-1-1', '', null].map(L.isDate), [true, false, false, false, false, false, false]); });

test('the 31st goes to the end of short months and back', () => eq(run(sub({ next: '2027-01-31', day: 31 }), 14), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31', '2027-06-30', '2027-07-31', '2027-08-31', '2027-09-30', '2027-10-31', '2027-11-30', '2027-12-31', '2028-01-31', '2028-02-29']));
test('the 30th and 29th', () => { eq(run(sub({ next: '2027-01-30', day: 30 }), 3), ['2027-01-30', '2027-02-28', '2027-03-30']); eq(run(sub({ next: '2028-01-29', day: 29 }), 3), ['2028-01-29', '2028-02-29', '2028-03-29']); });
test('29 February, once a year', () => eq(run(sub({ every: 'year', next: '2028-02-29', day: 29 }), 5), ['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']));
test('weekly, over new year and a leap day', () => { eq(run(sub({ every: 'week', next: '2027-12-27' }), 3), ['2027-12-27', '2028-01-03', '2028-01-10']); A.equal(L.after('2028-02-26', 'week'), '2028-03-04'); });
test('December to January', () => { A.equal(L.after('2027-12-31', 'month', 31), '2028-01-31'); A.equal(L.monthPlus('2027-01', -1), '2026-12'); A.equal(L.monthPlus('2027-01', -13), '2025-12'); });

test('totals: week, month and year', () => { const d = start(sub(), sub({ id: 'b', cents: 500, every: 'week' }), sub({ id: 'c', cents: 9900, every: 'year' }), sub({ id: 'd', cents: 1500, trial: true }), sub({ id: 'e', cents: 2000, cancelled: '2027-01-01' })), t = L.totals(d); A.equal(t.year, 999 * 12 + 500 * 52 + 9900); A.equal(t.month, Math.round(t.year / 12)); eq(t.trials, { year: 18000, month: 1500 }); A.equal(t.saved.year, 24000); });
test('monthly prices add up to the cent', () => A.equal(L.totals(start(sub(), sub({ id: 'b', cents: 1299 }), sub({ id: 'c', cents: 1 }))).month, 2299));
test('sorted by what renews next', () => eq(L.active(start(sub({ next: '2027-03-01' }), sub({ id: 'b', next: '2027-01-20' }), sub({ id: 'c', next: '2027-02-01', cancelled: '2027-01-01' }))).map(s => s.id), ['b', 'a']));
test('within 7 days is soon', () => eq(['2027-01-01', '2027-01-08', '2027-01-09'].map(next => L.soon({ next }, '2027-01-01')), [true, true, false]));

test('counted on the day it renews, not before', () => { const d = start(sub()); A.equal(L.settle(d, '2027-01-14'), d); const e = L.settle(d, '2027-01-15'); eq(dates(e), ['2027-01-15']); A.equal(e.subs.a.next, '2027-02-15'); A.equal(L.sum(L.inside(e, '2027-01')), 999); });
test('opened again and again: counted once', () => { let d = start(sub()); for (let i = 0; i < 20; i++) d = L.settle(d, '2027-01-15'); eq(dates(d), ['2027-01-15']); A.equal(L.settle(d, '2027-01-15'), d); });
test('not opened for months: each month gets its own', () => { const d = L.settle(start(sub({ next: '2027-01-31', day: 31 })), '2027-05-02'); eq(dates(d), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']); eq(L.months(d, '2027-05-02').map(x => x.cents), [0, 999, 999, 999, 999, 0]); });
test('opened every day or once: the same payments', () => {
  let seed = 7; const rnd = k => (seed = seed * 16807 % 2147483647) % k;
  for (let t = 0; t < 400; t++) {
    const next = L.plus('2027-01-01', rnd(800)), every = ['week', 'month', 'year'][rnd(3)], s = sub({ next, every, day: L.lastDay(next) && every === 'month' ? 31 : L.dayOf(next) }), end = L.plus(next, rnd(900));
    let d = start(s); for (let day = L.plus(next, -5); day <= end; day = L.plus(day, 1 + rnd(60))) d = L.settle(d, day); d = L.settle(d, end);
    eq(d.spend, L.settle(start(s), end).spend); const got = dates(d); A.equal(new Set(got).size, got.length); A.ok(d.subs.a.next > end);
    if (every !== 'week') A.equal(new Set(got.map(x => x.slice(0, every === 'month' ? 7 : 4))).size, got.length, 'one each month or year');
  }
});
test('a new price leaves the past alone', () => { let d = L.settle(start(sub()), '2027-02-20'); d = L.saveSub(d, { ...d.subs.a, cents: 1299 }, '2027-02-20'); d = L.settle(d, '2027-03-20'); eq(L.months(d, '2027-03-20').slice(-3).map(x => x.cents), [999, 999, 1299]); });
test('a new name shows on old payments, a new category doesn’t move them', () => { let d = L.settle(start(sub()), '2027-01-20'); d = L.saveSub(d, { ...d.subs.a, name: 'Filmbox Plus', cat: 'study' }, '2027-01-20'); const [e] = L.inside(d, '2027-01'); A.equal(L.nameOf(d, e), 'Filmbox Plus'); A.equal(e.cat, 'fun'); A.equal(L.nameOf(L.dropSub(d, 'a'), e), 'Filmbox'); });
test('a trial costs nothing until it ends, then it’s a normal one', () => { const d = start(sub({ trial: true })); A.equal(L.settle(d, '2027-01-14').subs.a.trial, true); const e = L.settle(d, '2027-01-15'); A.equal(e.subs.a.trial, false); eq(dates(e), ['2027-01-15']); A.equal(L.totals(e).month, 999); });
test('cancelled: stops counting, the past stays', () => { let d = L.settle(start(sub()), '2027-01-20'); d = L.settle(L.cancel(d, 'a', '2027-01-21'), '2027-06-01'); eq(dates(d), ['2027-01-15']); A.equal(L.totals(d).month, 0); A.equal(L.totals(d).saved.year, 11988); });
test('started again: the time in between isn’t counted', () => { let d = L.cancel(L.settle(start(sub({ next: '2027-01-31', day: 31 })), '2027-02-01'), 'a', '2027-02-02'); d = L.restart(d, 'a', '2027-04-10'); eq(dates(d), ['2027-01-31']); A.equal(d.subs.a.next, '2027-04-30'); A.equal(d.subs.a.cancelled, undefined); d = L.restart(L.cancel(d, 'a', '2027-04-10'), 'a', '2027-04-30'); eq(dates(d), ['2027-01-31', '2027-04-30']); });
test('cancelled and started again the same day: not counted twice', () => { let d = L.settle(start(sub()), '2027-01-15'); d = L.restart(L.cancel(d, 'a', '2027-01-15'), 'a', '2027-01-15'); eq(dates(d), ['2027-01-15']); });
test('a corrected date doesn’t count twice', () => {
  const d = L.settle(start(sub({ next: '2027-01-05', day: 5 })), '2027-01-10'), move = (next, now, same) => L.saveSub(d, { ...d.subs.a, next, day: L.dayOf(next) }, now, same);
  eq(dates(move('2027-01-08', '2027-01-10')), ['2027-01-08']); eq(dates(move('2027-01-03', '2027-01-10', false)), ['2027-01-03'], 'earlier: always replaced'); eq(dates(move('2027-01-05', '2027-01-10', false)), ['2027-01-05']);
  eq(dates(move('2027-01-12', '2027-01-12', false)), ['2027-01-05', '2027-01-12'], 'said to be another one'); eq(dates(move('2027-01-12', '2027-01-10')), [], 'still to come'); A.equal(L.clash(d, { ...d.subs.a, next: '2027-02-03' }, '2027-02-03'), null, 'a few days earlier next time is a new payment'); A.equal(L.clash(d, d.subs.a, '2027-02-05'), null);
});
test('removing or changing a payment lasts', () => { let d = L.dropEntry(L.settle(start(sub()), '2027-01-15'), 'a@2027-01-15'); A.equal(L.settle(d, '2027-01-31'), d); d = L.settle(start(sub()), '2027-01-15'); d = L.settle(L.saveEntry(d, { ...d.spend['a@2027-01-15'], cents: 500 }), '2027-02-20'); eq(L.months(d, '2027-02-20').slice(-2).map(x => x.cents), [500, 999]); });
test('typed in and counted by itself: noticed', () => { let d = L.settle(start(sub()), '2027-01-15'); A.equal(L.twin(d, 999, '2027-01-17', true).sub, 'a'); A.equal(L.twin(d, 999, '2027-01-19', true), undefined); A.equal(L.twin(d, 998, '2027-01-15', true), undefined); A.equal(L.twin(d, 999, '2027-01-15', false), undefined); });

const day = (id, date, cents, cat = 'groceries', note = '') => ({ id, date, cents, cat, note, at: 1 }), book = (...l) => ({ ...L.blank(), spend: Object.fromEntries(l.map(e => [e.id, e])) });
test('a month has its own first and last day', () => { const d = book(day('1', '2026-12-31', 100), day('2', '2027-01-01', 200), day('3', '2027-01-31', 300), day('4', '2027-02-01', 400)); eq(L.inside(d, '2027-01').map(e => e.id), ['3', '2']); });
test('this month against last month', () => { const d = book(day('1', '2026-12-31', 100), day('2', '2027-01-01', 250), day('3', '2026-12-01', 900, 'fun'), day('4', '2026-11-30', 5000)); eq(L.byCat(d, '2027-01').map(c => [c.id, c.now, c.was]), [['groceries', 250, 100], ['fun', 0, 900]]); });
test('the chart starts at the first entry and shows at least six months', () => { eq(L.months(L.blank(), '2027-01-10').map(x => x.m), ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01']); A.equal(L.months(book(day('1', '2025-01-01', 1)), '2027-01-10').length, 25); });
test('the chart’s top line is above the tallest bar', () => { for (const c of [0, 1, 999, 1000, 1001, 45000, 99999, 123456, 100000000]) { const t = L.ceiling(c); A.ok(t >= c && t <= Math.max(1000, c * 2.5), String(c)); } });
test('categories', () => { A.match(L.catMistake(L.blank(), ' fun '), /already/); A.equal(L.catMistake(L.blank(), 'Fun', 'fun'), ''); A.match(L.catMistake(L.blank(), '  '), /name/); });

test('a backup comes back the same', () => { const d = { ...L.settle(start(sub(), sub({ id: 'b', trial: true, next: '2027-03-01', day: 1 }), sub({ id: 'c', cancelled: '2027-01-01' })), '2027-02-20'), budget: 80000 }; d.cats = [...d.cats, { id: 'x', name: 'Café “é”', hidden: true }]; d.spend = { ...d.spend, z: day('z', '2027-02-01', 1234, 'x', '<b>"note"</b>') }; const b = L.readBackup(L.backup(d, '2027-02-20')); eq(b.data, d); A.equal(b.saved, '2027-02-20'); });
test('an old backup catches up without counting twice', () => { const old = L.settle(start(sub()), '2027-01-20'), b = L.readBackup(L.backup(old, '2027-01-20')).data; eq(L.settle(b, '2027-03-20').spend, L.settle(old, '2027-03-20').spend); });
test('a wrong or damaged file is refused', () => {
  for (const t of ['', 'x', '{}', 'null', '[]', '{"plan":{},"days":{}}']) A.match(L.readBackup(t).bad, /isn’t a backup/); A.match(L.readBackup('{"app":"money","v":2}').bad, /newer/);
  const hurt = f => { const d = JSON.parse(L.backup({ ...L.settle(start(sub()), '2027-01-20'), budget: 100 }, '2027-01-20')); f(d); return L.readBackup(JSON.stringify(d)).bad; }; A.equal(hurt(() => {}), undefined);
  for (const f of [d => { d.spend['a@2027-01-15'].cents = 9.99; }, d => { d.spend['a@2027-01-15'].date = '2027-02-30'; }, d => { d.spend['a@2027-01-15'].cat = 'no'; }, d => { d.subs.a.every = 'toString'; }, d => { d.subs.a.next = 'soon'; }, d => { d.subs.a.day = 0; }, d => { d.cats = []; }, d => { d.cats.forEach(c => { c.hidden = true; }); }, d => { d.budget = '100'; }, d => { d.subs = null; }, d => { d.subs.a.cents = -1; }]) A.match(hurt(f), /damaged/);
});
test('CSV for Excel', () => { let d = book(day('1', '2027-01-05', 1250, 'groceries', 'Bread, milk'), day('2', '2027-01-04', 99, 'fun', '=1+1'), day('3', '2027-01-06', 123456, 'home', 'say "hi"')); d = L.settle({ ...d, subs: { a: sub() } }, '2027-01-15'); eq(L.csv(d).split('\r\n'), ['\ufeffDate,Amount (EUR),Category,Note,Type', "04/01/2027,0.99,Fun,'=1+1,Spending", '05/01/2027,12.50,Groceries,"Bread, milk",Spending', '06/01/2027,1234.56,Home,"say ""hi""",Spending', '15/01/2027,9.99,Fun,Filmbox,Subscription', '']); });

test('the calendar event', () => {
  const t = L.ics(sub({ name: 'Films, music; more' }), '20270101T090000Z'); A.match(t, /DTSTART;VALUE=DATE:20270115\r\nDTEND;VALUE=DATE:20270116\r\n/); A.match(t, /SUMMARY:Films\\, music\\; more renews\\, €9\.99\r\n/); A.match(t, /RRULE:FREQ=MONTHLY\r\n/); A.match(t, /TRIGGER:-P1DT15H/); A.ok(!/[^\r]\n/.test(t));
  const rule = o => L.ics(sub(o), 'x').match(/RRULE:(.*)\r/)?.[1]; eq([rule({ day: 31, next: '2027-01-31' }), rule({ day: 30, next: '2027-01-30' }), rule({ day: 29, next: '2027-01-29' }), rule({ every: 'week' }), rule({ every: 'year' }), rule({ every: 'year', next: '2028-02-29', day: 29 }), rule({ trial: true })], ['FREQ=MONTHLY;BYMONTHDAY=-1', 'FREQ=MONTHLY;BYMONTHDAY=28,29,30;BYSETPOS=-1', 'FREQ=MONTHLY;BYMONTHDAY=28,29;BYSETPOS=-1', 'FREQ=WEEKLY', 'FREQ=YEARLY', 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1', undefined]);
  for (const l of L.ics(sub({ name: '€'.repeat(60) }), 'x').split('\r\n')) A.ok(Buffer.byteLength(l) <= 75);
});
test('the event survives the link to Safari', () => { for (const o of [{}, { name: 'A & B #1 + ü=?', trial: true, every: 'year' }]) eq(L.unpack(L.pack(sub(o))), { id: 'a', name: sub(o).name, cents: 999, every: sub(o).every, next: '2027-01-15', day: 15, trial: !!o.trial }); for (const t of ['', 'n=x', 'n=x&c=1&e=constructor&d=2027-01-01&k=1']) A.equal(L.unpack(t), null); });
if (!process.exitCode) console.log(`All ${n} good`);
