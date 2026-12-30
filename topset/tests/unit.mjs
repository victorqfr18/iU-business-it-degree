// node tests/unit.mjs — the rules, the text parsing and the importers, on made-up data
import A from 'node:assert/strict'; import { test } from 'node:test';
import * as L from '../logic.js'; import * as T from '../text.js'; import * as I from '../import.js'; import * as F from '../foods.js'; import { MOVES, STARTERS, MUSCLES, COLOURS } from '../moves.js';

const plan = { name: 'Test', week: ['a', '-', 'b', 'class', '-', '-', '-'], days: [
  { id: 'a', name: 'Upper A', colour: 'red', ex: [{ id: 'bench', sets: 3, lo: 6, hi: 8 }, { id: 'cable-row', sets: 3, lo: 8, hi: 12 }, { id: 'db-curl', sets: 2, lo: 10, hi: 12 }, { id: 'plank', sets: 2, lo: 30, hi: 60 }] },
  { id: 'b', name: 'Lower', colour: 'blue', ex: [{ id: 'squat', sets: 3, lo: 5, hi: 8 }] }] };
const sets = (kg, ...r) => r.map(x => ({ kg, r: x }));
const did = (day, ex, more = {}) => ({ s: { day, mode: 'full', end: 1, ex: Object.fromEntries(Object.entries(ex).map(([k, v]) => [k, Array.isArray(v) ? { sets: v } : v])), ...more } });
const S = (days = {}, more = {}) => ({ plan, days, set: {}, targets: {}, moves: {}, ...more });
const slot = id => plan.days.flatMap(d => d.ex).find(x => x.id === id);
const sug = (s, id, o, date = '2030-01-14') => L.suggest(s, slot(id), 'a', date, o), W = (s, id, o, date) => T.sets(sug(s, id, o, date).sets, L.moveOf(s, id));

test('the library and the starter plans are whole', () => {
  for (const m of Object.values(MOVES)) { A.ok(m.name && m.gear && MUSCLES.includes(m.main), m.id); for (const a of m.also) A.ok(MUSCLES.includes(a), `${m.id}: ${a}`); }
  for (const s of STARTERS) { A.equal(L.mistake(s), '', s.name); for (const d of s.days) { A.ok(COLOURS.includes(d.colour)); for (const x of d.ex) A.ok(MOVES[x.id], x.id); } }
});
test('progression', () => {
  A.equal(sug(S(), 'bench').kind, 'first'); A.equal(sug(S(), 'bench').sets[0].kg, null);
  A.equal(W(S({ '2030-01-07': did('a', { bench: sets(60, 8, 7, 6) }) }), 'bench'), '60 × 8, 8, 7');
  A.equal(W(S({ '2030-01-07': did('a', { bench: sets(60, 8, 8, 8) }) }), 'bench'), '62.5 × 6, 6, 6');
  A.equal(sug(S({ '2030-01-07': did('a', { bench: sets(60, 8, 8) }) }), 'bench').kind, 'reps', 'two of three sets is not all of them');
  A.equal(W(S({ '2030-01-07': did('a', { plank: sets(null, 60, 60) }) }), 'plank'), '65 s, 65 s');
  A.equal(W(S({ '2030-01-07': did('a', { bench: sets(60, 8, 8, 8) }) }, { set: { plates: [20, 10, 5, 2.5, 1.25, .5] } }), 'bench'), '61 × 6, 6, 6', 'small plates give small steps');
});
test('a stack goes up to a pin that was really used, else it says it is a guess', () => {
  const known = S({ '2030-01-03': did('a', { 'cable-row': sets(57, 6) }), '2030-01-07': did('a', { 'cable-row': sets(50, 12, 12, 12) }) }); A.equal(sug(known, 'cable-row').sets[0].kg, 57);
  const g = sug(S({ '2030-01-07': did('a', { 'cable-row': sets(50, 12, 12, 12) }) }), 'cable-row'); A.equal(g.sets[0].kg, 55); A.match(g.why, /what the stack says/);
});
test('time off, pain, deload, rough days and stalls all change the target', () => {
  const s = S({ '2030-01-07': did('a', { bench: sets(100, 8, 8, 8) }) });
  A.equal(sug(s, 'bench', {}, '2030-02-11').sets[0].kg, 90); A.match(sug(s, 'bench', {}, '2030-02-11').why, /5 weeks/);
  A.equal(sug(s, 'bench', { mode: 'easy' }).sets[0].kg, 100); A.equal(T.sets(sug(s, 'bench', { mode: 'deload', count: 2 }).sets, MOVES.bench), '100 × 6, 6');
  A.equal(sug(S({ '2030-01-07': did('a', { bench: { sets: sets(100, 8, 8, 8), pain: 1 } }) }), 'bench').sets[0].kg, 100); A.equal(sug(S({ '2030-01-07': did('a', { bench: { sets: sets(100, 8, 8, 8), pain: 2 } }) }), 'bench').sets[0].kg, 80);
  const st = {}; for (const d of ['01', '04', '08', '11']) st[`2030-01-${d}`] = did('a', { bench: sets(100, 7, 6, 6) }); const x = sug(S(st), 'bench'); A.equal(x.kind, 'down'); A.equal(x.sets[0].kg, 90); A.match(x.why, /three sessions/);
  st['2030-01-12'] = did('a', { bench: sets(90, 8, 8, 7) }); A.notEqual(sug(S(st), 'bench').kind, 'down', 'already lighter: build back up');
});
test('a saved target counts until the exercise is done again', () => {
  const t = { a: { bench: { from: '2030-01-08', sets: sets(70, 6, 6, 6), why: 'x' } } };
  A.equal(sug(S({ '2030-01-07': did('a', { bench: sets(60, 8, 8, 8) }) }, { targets: t }), 'bench').sets[0].kg, 70);
  A.equal(sug(S({ '2030-01-09': did('a', { bench: sets(70, 7, 7, 7) }) }, { targets: t }), 'bench').kind, 'reps');
});
test('the next set follows the one you just did', () => {
  const s = S({ '2030-01-07': did('a', { bench: sets(100, 7, 7, 7) }) }), g = sug(s, 'bench');
  A.equal(L.nextSet(s, slot('bench'), g, { sets: sets(100, 8) }, '').kg, 100); const low = L.nextSet(s, slot('bench'), g, { sets: sets(100, 4) }, ''); A.equal(low.kg, 92.5); A.match(low.note, /4 is under 6/);
  A.equal(L.nextSet(s, slot('bench'), g, { sets: sets(105, 6) }, '').kg, 105, 'your own weight stays');
});
test('machines and gyms are only compared with themselves', () => {
  const s = S({ '2030-01-07': did('a', { 'cable-row': { sets: sets(50, 12, 12, 12) } }), '2030-01-10': did('a', { 'cable-row': { sets: sets(80, 9, 8, 8), v: 'Hotel' } }, { gym: 'Hotel' }) }, { set: { gyms: ['Hotel'] } });
  A.equal(L.versionOf(s, MOVES['cable-row'], null, '9999'), ''); A.equal(L.versionOf(s, MOVES['cable-row'], { gym: 'Hotel', ex: {} }, '9999'), 'Hotel'); A.equal(L.versionOf(s, MOVES.bench, { gym: 'Hotel', ex: {} }, '9999'), '');
  A.equal(sug(s, 'cable-row', { v: '' }).sets[0].kg, 55); A.equal(sug(s, 'cable-row', { v: 'Hotel' }).sets[0].kg, 80);
});
test('plates and warm-ups', () => {
  A.deepEqual(L.plates(62.5, 20, [20, 10, 1.25]).each, [20, 1.25]); A.deepEqual(L.plates(142.5, 20, L.DEFAULTS.plates).each, [25, 25, 10, 1.25]); A.equal(L.plates(61, 20, L.DEFAULTS.plates).left, .5); A.ok(L.plates(15, 20, [10]).light);
  A.deepEqual(L.warmup(S(), MOVES.bench, 100).map(w => `${w.kg}x${w.r}`), ['20x10', '50x6', '70x4', '85x2']); A.deepEqual(L.warmup(S(), MOVES.bench, 20), []); A.deepEqual(L.warmup(S(), MOVES.plank, 50), []);
  for (const kg of [22.5, 25, 30, 40, 60, 97.5]) { const w = L.warmup(S(), MOVES.squat, kg); A.ok(w.every((x, i) => x.kg < kg && (!i || x.kg > w[i - 1].kg)), String(kg)); }
});
test('records', () => {
  const s = S({ '2030-01-07': did('a', { bench: sets(100, 5) }) }), r = (kg, n, e) => L.record(s, 'bench', { kg, r: n }, { before: '2030-01-14', earlier: e });
  A.equal(r(102.5, 1), 'Heaviest yet'); A.equal(r(100, 6), 'Most reps at 100 kg'); A.equal(r(100, 5), ''); A.equal(r(90, 5), ''); A.equal(r(90, 12), 'Best set yet'); A.equal(r(102.5, 3, sets(102.5, 3)), ''); A.equal(L.record(S(), 'bench', { kg: 1, r: 1 }), '', 'the first time is not a record');
  A.equal(L.recordsOn(S({ ...s.days, '2030-01-09': did('a', { bench: sets(105, 5, 4) }) }), '2030-01-09').length, 1);
});
test('the calendar', () => {
  A.equal(L.upcoming(S(), '2030-01-14'), 'a'); const s = S({ '2030-01-07': did('a', { bench: sets(60, 8) }) }); A.equal(L.upcoming(s, '2030-01-20'), 'b', 'a missed day moves along'); A.equal(L.upcoming(s, '2030-01-07'), 'a');
  const ppl = STARTERS.find(x => x.key === 'ppl'); A.equal(L.upcoming({ plan: ppl, days: { '2030-01-07': did('a', { bench: sets(60, 8) }), '2030-01-08': did('b', { row: sets(60, 8) }), '2030-01-09': did('c', { squat: sets(60, 8) }) } }, '2030-01-10'), 'a');
  A.deepEqual(L.ahead(s, '2030-01-08', 3).map(x => x.day ?? (x.class ? 'class' : '-')), ['-', 'b', 'class']); A.equal(L.streak(s, '2030-01-15'), 1); A.equal(L.streak(s, '2030-01-25'), 0);
});
test('sets a muscle', () => { const v = L.volume(S({ '2030-01-07': did('a', { bench: sets(60, 8, 8, 8), 'db-curl': sets(10, 12) }) }), '2030-01-07', '2030-01-13'); A.equal(v.chest, 3); A.equal(v.triceps, 1.5); A.equal(v.biceps, 1); A.equal(L.planVolume(S()).chest, 3); });
test('body weight trend and goal', () => {
  const days = {}; for (let i = 0; i < 28; i++) days[L.add('2030-01-07', i)] = { kg: 84 - i / 14 }; const t = L.trend(S(days, { set: { goal: [78, 80] } }), '2030-02-03'); A.equal(t.rate, -.5); A.equal(t.eta.kg, 80); A.ok(L.gap('2030-02-03', t.eta.date) > 20);
  A.equal(L.trend(S(days, { set: { goal: [80, 90] } }), '2030-02-03').eta, 'there'); A.equal(L.trend(S(), '2030-01-01'), null);
});
test('short sessions keep the first exercises', () => { const l = plan.days[0].ex; A.deepEqual(l.map(x => L.setCount(x, 'short', l)), [3, 3, 1, 0]); A.deepEqual(l.map(x => L.setCount(x, 'deload')), [2, 2, 1, 1]); });

test('typed names find the right exercise', () => {
  const f = (t, first) => { const r = T.find(S(), t, first); return r?.m?.id ?? (r?.many ? 'many' : null); };
  for (const [t, id] of Object.entries({ 'Bench Press (Barbell)': 'bench', 'Incline Bench Press (Dumbbell)': 'incline-db', 'incline db press': 'incline-db', squat: 'squat', 'Squat (Barbell)': 'squat', 'Lat Pulldown (Cable)': 'pulldown', rdl: 'rdl', 'Romanian Deadlift (Barbell)': 'rdl', 'pull ups': 'pull-up', pullups: 'pull-up', 'Lateral Raise (Dumbbell)': 'lateral', 'Bicep Curl (Dumbbell)': 'db-curl', 'Leg Extension (Machine)': 'leg-ext', 'Triceps Pushdown': 'pushdown', 'Face Pull': 'face-pull', 'Overhead Press (Barbell)': 'ohp', 'Hammer Curl (Dumbbell)': 'hammer', 'Deadlift (Barbell)': 'deadlift', deadlift: 'deadlift', 'hip thrust': 'hip-thrust', plank: 'plank', 'dead hang': 'hang', dips: 'dip', 'Push Up': 'push-up', 'leg press': 'leg-press', 'Chest Press (Machine)': 'chest-press' })) A.equal(f(t), id, t);
  A.equal(f('curl', ['db-curl']), 'db-curl'); A.equal(f('zercher'), null); A.equal(f(''), null);
});
test('typed sets', () => {
  const r = (t, h) => { const x = T.readSets(t, h); return x && T.sets(x, h ? MOVES.plank : MOVES.bench); };
  for (const [t, w] of [['60 10 10 9', '60 × 10, 10, 9'], ['60 x 10, 10, 9', '60 × 10, 10, 9'], ['60x10 then 55x10', '60 × 10, then 55 × 10'], ['3x10 @ 60', '60 × 10, 10, 10'], ['3 x 10 x 62.5kg', '62.5 × 10, 10, 10'], ['32,5 x 8, 8', '32.5 × 8, 8'], ['32,5 8 8', '32.5 × 8, 8'], ['60', null], ['10 60 x 5', null], ['60 x 10.5', null]]) A.equal(r(t), w, t);
  A.equal(r('40 s, 35 s', true), '40 s, 35 s'); A.equal(r('1:05', true), '65 s');
});
test('typed sessions', () => {
  const g = T.readLines(S(), 'bench 60 8 8 7 felt heavy\nplank 45 40\nzercher 50 10\nbench maybe 60\nLower:\nsquat 100 x 5 to failure', 'a');
  A.deepEqual(g.map(x => x.bad ? 'bad' : `${x.day} ${x.m.id} ${T.sets(x.sets, x.m)}${x.note ? ` (${x.note})` : ''}`), ['a bench 60 × 8, 8, 7 (felt heavy)', 'a plank 45 s, 40 s', 'bad', 'bad', 'b squat 100 × 5 (failure)']);
  A.equal(T.sets(T.readLines(S(), 'pull-ups 8 7 6', 'a')[0].sets, MOVES['pull-up']), '8, 7, 6'); A.equal(T.sets(T.readLines(S(), 'pull-ups 10 x 8, 7', 'a')[0].sets, MOVES['pull-up']), '10 × 8, 7');
});
test('a plan from plain text', () => {
  const r = T.readPlan(S(), '**Push day**\n- Bench press 4 x 6-8\n- Lateral raise: 3x12-15\n1. Zercher thing 3 x 10\n\nPull day\nBarbell row 4 sets of 6 to 8\nDead hang 2 x 30-60 s'); A.ok(r.plan, r.bad);
  A.deepEqual(r.plan.days.map(d => [d.name, ...d.ex.map(x => `${x.id} ${x.sets} ${x.lo} ${x.hi}`)]), [['Push day', 'bench 4 6 8', 'lateral 3 12 15', 'x-zercher-thing 3 10 10'], ['Pull day', 'row 4 6 8', 'hang 2 30 60']]); A.deepEqual(r.plan.week, ['d1', '-', '-', 'd2', '-', '-', '-']); A.deepEqual(r.unsure.map(x => x.now), ['New exercise']);
  A.deepEqual(T.readPlan(S(), 'Tuesday\nSquat 3x5\nFriday\nBench 3x5').plan.week, ['-', 'd1', '-', '-', 'd2', '-', '-']); A.ok(T.readPlan(S(), 'hello').bad);
  for (const st of STARTERS) { const back = T.readPlan(S(), T.planText({ plan: st, moves: {} })); A.deepEqual(back.plan.days.map(d => d.ex), st.days.map(d => d.ex), st.name); }
});
test('Claude: what it reads and what comes back', () => {
  const s = S({ '2030-01-07': { kg: 80, ...did('a', { bench: sets(60, 8, 8, 8) }) } }), t = T.rules(s, '2030-01-14'); for (const x of ['Bench press 3 x 6-8', '60 × 8, 8, 8', '62.5 × 6, 6, 6', 'Not done:']) A.ok(t.includes(x), x); A.ok(!/undefined|NaN|\[object/.test(t));
  const a = T.readAnswer('Good.\n\n```targets\nUpper A\nBench press: 62.5 x 6, 6, 6\n```\n'); A.equal(a.say, 'Good.'); A.equal(T.readLines(s, a.targets)[0].sets.length, 3); for (const x of ['Fine.\n```targets\nUpper', 'Fine.\n```tar', 'Fine.\n``']) A.deepEqual(T.readAnswer(x), { say: 'Fine.', targets: '', log: '', plan: '' }, x);
  const l = T.readLog(s, '2030-01-10\nLower\nSquat: 100 x 5, 5', '2030-01-14'); A.equal(l.date, '2030-01-10'); A.equal(l.day, 'b'); A.ok(T.readLog(s, '2030-02-10\nLower\nSquat 100 x 5', '2030-01-14').future);
  A.equal(T.readRoom('claude.ai/chat/abc-1?x=1'), 'https://claude.ai/chat/abc-1'); for (const x of ['https://evil.com/chat/a', 'javascript:alert(1)', 'https://claude.ai.evil.com/chat/a', 'claude.ai/settings']) A.equal(T.readRoom(x), null, x);
});

test('own backup: out and back in, and nothing nasty gets through', () => {
  const s = S({ '2030-01-07': { kg: 80, note: 'x', ...did('a', { bench: sets(60, 8, 8, 8) }) } }, { set: { bar: 15, goal: [70, 75] } }), b = I.read(`Here:\n${I.backup(s)}\n`); A.deepEqual(b.days['2030-01-07'].s.ex, s.days['2030-01-07'].s.ex); A.equal(b.set.bar, 15); A.equal(T.dayText({ ...s, ...b }, '2030-01-07'), T.dayText(s, '2030-01-07'));
  for (const t of ['', 'hello', '{"a":1}', I.backup(s).slice(0, -30)]) A.ok(I.read(t).bad, t.slice(0, 20));
  const n = I.read(JSON.stringify({ topset: 1, plan: { ...plan, days: plan.days.map(d => ({ ...d, colour: '"><img src=x>' })) }, set: { bar: '<b>', plates: ['x'] }, days: { '2030-01-08': { kg: '"><img>', s: { day: 'a', ex: { bench: { sets: [{ kg: '"', r: '9' }] }, '"><b>': { sets: sets(1, 1) } } } }, bad: {} } })); A.deepEqual(n.set, {}); A.equal(n.plan.days[0].colour, 'red'); A.deepEqual(n.days['2030-01-08'].s.ex, { bench: { sets: [] } });
});
test('moving in from Gym log', () => {
  const ex = (id, name, o) => ({ id, name, sets: 3, lo: 8, hi: 10, step: 2.5, ...o }), g = { trainingLog: 1, plan: { current: { sessions: { u: { name: 'Upper A', colour: 'blue', min: 60, ex: [ex('b1', 'Bench press'), ex('r1', 'Cable row', { pin: true, step: undefined }), ex('h1', 'Dead hang', { unit: 's', lo: 20, hi: 40 }), ex('q', 'Strange press thing', { step: 1 })] }, l: { name: 'Lower', colour: 'red', min: 50, ex: [ex('s1', 'Squat', { last: sets(90, 8, 8, 8) })] } }, week: ['u', 'rest', 'l', 'bjj', 'rest', 'rest', 'rest'].map(x => ({ do: x })), targets: { goal: [70, 75], weighIns: 4 } }, rest: { b1: 200 } },
    days: { '2030-01-07': { kg: 80, bjj: { done: true, taught: 'guard' }, work: { plan: 'u', mode: 'ill', from: 1000, ex: { b1: { sets: [{ kg: 60, r: 10, done: true, fail: true }, { kg: 60, r: 9, done: false }] }, r1: { v: 'Other machine: Technogym', sets: [{ kg: 40, r: 10, done: true }] } } } }, '2030-01-08': { off: true } } };
  const r = I.read(JSON.stringify(g)); A.ok(!r.bad, r.bad); A.equal(r.from, 'Gym log'); A.deepEqual(r.plan.week, ['u', '-', 'l', 'class', '-', '-', '-']); A.deepEqual(r.plan.days[0].ex.map(x => x.id), ['bench', 'cable-row', 'hang', 'x-strange-press-thing']); A.deepEqual(r.set.goal, [70, 75]); A.equal(r.set.rest.bench, 200); A.equal(r.set.className, 'BJJ');
  A.deepEqual(r.days['2030-01-07'].s.ex.bench.sets, [{ kg: 60, r: 10, fail: true }]); A.equal(r.days['2030-01-07'].s.ex['cable-row'].v, 'Technogym'); A.equal(r.days['2030-01-07'].class.taught, 'guard'); A.equal(L.history({ ...r }, 'squat')[0].sets[0].kg, 90);
});
test('moving in from Strong and Hevy', () => {
  const strong = 'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n' + ['2030-01-07', '2030-01-14'].map(d => `${d} 18:00:00,"Push, heavy",1h,Bench Press (Barbell),W,20,10,0,0,,,\n${d} 18:00:00,"Push, heavy",1h,Bench Press (Barbell),1,60,8,0,0,"said ""ok""",,\n${d} 18:00:00,"Push, heavy",1h,Plank,1,0,0,0,45,,,\n${d} 18:00:00,"Push, heavy",1h,Svend Press (Plate),1,10,12,0,0,,,`).join('\n');
  const r = I.read(strong); A.equal(r.from, 'Strong'); A.deepEqual(r.days['2030-01-07'].s.ex.bench, { sets: [{ kg: 60, r: 8 }], note: 'said "ok"' }); A.equal(r.days['2030-01-07'].s.ex.plank.sets[0].r, 45); A.equal(r.plan.days[0].name, 'Push, heavy'); A.equal(L.mistake(r.plan), ''); A.match(r.unsure, /unit/);
  const hevy = '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_lbs","reps","distance_miles","duration_seconds","rpe"\n"Legs","7 Jan 2030, 18:00","7 Jan 2030, 19:10","","Squat (Barbell)","","",0,"failure",220.46,5,"","",""'; const h = I.read(hevy); A.equal(h.from, 'Hevy'); A.equal(h.days['2030-01-07'].s.ex.squat.sets[0].kg, 100); A.ok(h.days['2030-01-07'].s.ex.squat.sets[0].fail); A.equal((h.days['2030-01-07'].s.end - h.days['2030-01-07'].s.start) / 6e4, 70);
  const j = I.join(S({ '2030-01-07': { kg: 1 } }), h, { keepPlan: true }); A.deepEqual(j.days['2030-01-07'], { kg: 1 }, 'what is here stays'); A.equal(j.plan, plan);
  A.match(I.toCsv({ ...S(), days: r.days, plan: r.plan, moves: r.moves }), /2030-01-07,"Push, heavy",Bench press,,1,60,8/);
});
test('the week’s bar, and weeks that were full', () => {
  const s = S({ '2030-01-07': { kg: 80, ...did('a', { bench: sets(60, 8) }) }, '2030-01-09': { kg: 80, ...did('b', { squat: sets(90, 5) }) }, '2030-01-10': { kg: 80, class: { taught: 'x', stuck: '' } }, '2030-01-14': { kg: 80 } });
  const old = L.weekBar(s, '2030-01-13'), now = L.weekBar(s, '2030-01-14'); A.ok(old.full); A.equal(old.left, 0); A.deepEqual(old.items.slice(0, 2).map(x => x.colour), ['red', 'blue']);
  A.deepEqual([now.sessions, now.classes, now.weighs, now.left], [{ done: 0, of: 2 }, { done: 0, of: 1 }, { done: 1, of: 3 }, 5]); A.deepEqual(L.fullWeeks(s, '2030-01-14', 3).map(w => w.full), [false, true, false]);
  const extra = L.weekBar(S({ ...s.days, '2030-01-12': did('a', { bench: sets(60, 8) }) }), '2030-01-13'); A.equal(extra.sessions.done, 3); A.ok(extra.full, 'more than planned is still full');
});
test('the reps that would be a record', () => {
  const s = S({ '2030-01-07': did('a', { bench: sets(60, 8, 8, 7), plank: sets(null, 40) }) }), o = { before: '2030-01-14', v: '' };
  A.equal(L.toBeat(S(), slot('bench'), 60, o), null, 'nothing to beat the first time'); A.equal(L.toBeat(s, slot('bench'), 60, o).r, 9); A.equal(L.toBeat(s, slot('plank'), null, o).r, 41);
  const up = L.toBeat(s, slot('bench'), 62.5, o); A.equal(up.what, 'Heaviest yet'); A.equal(up.r, 6); A.equal(L.toBeat(s, slot('bench'), 60, { ...o, earlier: sets(60, 9) }).r, 10);
  const b = L.toBeat(s, slot('bench'), 60, o); A.ok(L.record(s, 'bench', { kg: 60, r: b.r }, o)); A.ok(!L.record(s, 'bench', { kg: 60, r: b.r - 1 }, o));
});
test('sets typed quickly', () => { const r = (t, h) => T.readSets(t, h)?.map(s => `${s.kg ?? '-'}:${s.r}`).join(' '); A.equal(r('50 12 11, then 45 10'), '50:12 50:11 45:10'); A.equal(r('60 8 8 then 7'), '60:8 60:8 60:7'); A.equal(r('32,5 10 9'), '32.5:10 32.5:9'); A.equal(r('60 x 8, 8 then 50 x 10'), '60:8 60:8 50:10'); A.equal(r('45 40', true), '-:45 -:40'); });
test('what was hard in the last class', () => { const s = S({ '2030-01-08': { class: { taught: 'guard', stuck: 'grips' } }, '2030-01-10': { class: { taught: '', stuck: '' } } }); A.equal(L.lastClass(s, '2030-01-14').stuck, 'grips'); A.equal(L.lastClass(s, '2030-01-08'), null); });
test('a session copied for Gym log is read by Gym log', async () => {
  const G = await import('../../gym/logic.js'), ex = (id, name, unit) => ({ id, name, sets: 3, lo: 6, hi: 8, ...(unit ? { unit } : {}) }), g = { sessions: { a: { name: 'Upper A', ex: [ex('b', 'Bench press'), ex('r', 'Seated cable row'), ex('c', 'Dumbbell curl'), ex('p', 'Plank', 's')] } }, week: [] };
  const s = S({ '2030-01-07': did('a', { bench: [...sets(62.5, 8, 8), { kg: 60, r: 7, fail: true }], 'cable-row': sets(50, 12, 11, 10), 'db-curl': [{ kg: 12.5, r: 12, fail: true }, { kg: 12.5, r: 10, fail: true }], plank: sets(null, 45, 40) }) });
  const r = G.readNotes(g, 'a', {}, T.plainSession(s, '2030-01-07')); A.deepEqual(r.filter(x => x.bad), []); A.deepEqual(r.map(x => x.ex.id), ['b', 'r', 'c', 'p']); A.deepEqual(r[0].sets, [{ kg: 62.5, r: 8 }, { kg: 62.5, r: 8 }, { kg: 60, r: 7, fail: true }]); A.deepEqual(r[3].sets.map(x => x.r), [45, 40]); A.equal(r[2].sets.length, 2);
});
test('names from Gym log stay as they were, and the library still knows them', () => {
  const g = { trainingLog: 1, plan: { current: { sessions: { u: { name: 'U', colour: 'blue', ex: [{ id: 'b1', name: 'Barbell bench press', sets: 3, lo: 8, hi: 10 }] } }, week: [{ do: 'u' }, ...Array(6).fill({ do: 'rest' })] } }, days: {} }, r = I.read(JSON.stringify(g)), id = r.plan.days[0].ex[0].id;
  A.equal(id, 'bench'); A.equal(r.moves.bench?.name ?? 'Barbell bench press', 'Barbell bench press'); A.equal(T.find({ ...S(), ...r }, 'bench press')?.id ?? T.find({ ...S(), ...r }, 'bench press')?.m?.id, 'bench');
});
test('the made-up data makes sense', async () => { const { sample } = await import('../sample.js'); for (const d of ['2030-03-14', '2027-02-01', '2026-12-28']) { const s = sample(d); A.equal(L.mistake(s.plan), ''); A.ok(!s.days[d]?.s, 'no training yet today'); const c = L.changes(s, d); A.ok(c.up.length > 3 * c.down.length, d); A.ok(!/undefined|NaN/.test(T.rules(s, d))); } });
test('every file the app needs is kept offline, and the stamp is fresh', async () => {
  const { files, needed, version, stamped } = await import('./stamp.mjs'); for (const f of needed) A.ok(files.includes(f), `${f} is missing from sw.js`); A.equal(stamped, version, 'files changed: run node tests/stamp.mjs --write');
});

const egg = F.BASICS.find(f => f.n === 'Egg'), ate = (n, g, t) => { const { aka, ...f } = F.BASICS.find(x => x.n === n); return { ...f, g, ...(t ? { t } : {}) }; };
test('food: the list is whole and its numbers fit together', () => {
  A.ok(F.BASICS.length > 170); A.equal(new Set(F.BASICS.map(f => f.id)).size, F.BASICS.length); for (const f of F.BASICS) { A.ok([f.c, f.f, f.p, f.x, f.k].every(v => Number.isFinite(v) && v >= 0), f.n); A.ok(!f.u || (f.u[0] && f.u[1] > 0), f.n); A.equal(F.odd(f), false, `${f.n}: ${F.energy(f)} for ${f.k}`); }
  A.deepEqual([egg.c, egg.f, egg.p, egg.x, egg.k, egg.u], [.7, 9.5, 12.6, 0, 143, ['egg', 50]]);
});
test('food: adding up, unknown fibre, the average', () => {
  const t = F.total([ate('Egg', 100), { ...ate('Egg', 50), x: null }]); A.equal(Math.round(t.p * 10), 189); A.equal(t.unknown, 1); A.equal(t.x, 0);
  const d = { '2030-01-10': { food: [ate('Egg', 100)] }, '2030-01-11': { food: [ate('Egg', 200)] } }; A.equal(F.average(S(d), '2030-01-14'), null); d['2030-01-12'] = { food: [ate('Egg', 300)] }; d['2030-01-14'] = { food: [ate('Egg', 900)] }; const a = F.average(S(d), '2030-01-14'); A.equal(a.n, 3); A.equal(Math.round(a.p * 10), 252);
});
test('food: search and what is offered again', () => {
  const s = S({ '2030-01-12': { food: [{ id: 'o:5011038133795', n: 'Egg Protein Pot', b: 'Acme', c: 1, f: 8, p: 11, x: null, k: 120, g: 105 }] } }), n = (q, x = S()) => F.search(x, q).map(f => f.n);
  A.equal(n('egg')[0], 'Egg'); A.equal(n('egg', s)[0], 'Egg Protein Pot'); A.ok(n('zucchini').includes('Courgette')); A.ok(n('chicken cooked').every(x => /chicken/i.test(x))); A.ok(n('greek yogurt').length === 2); A.ok(n('strawberry')[0] === 'Strawberries' || n('strawberries')[0] === 'Strawberries'); A.deepEqual(n('zzz'), []); A.equal(n('acme', s)[0], 'Egg Protein Pot');
  A.ok(n('zucchini', S({ '2030-01-12': { food: [ate('Courgette', 200)] } })).includes('Courgette'), 'other names still work once it is logged');
  const at = (d, h) => +new Date(`${d}T${String(h).padStart(2, '0')}:00:00`), days = {}; for (const d of ['2030-01-10', '2030-01-11', '2030-01-12']) days[d] = { food: [ate('Oats, dry', 80, at(d, 8)), ate('Salmon, cooked', 140, at(d, 20))] };
  A.equal(F.usual(S(days), '2030-01-14', 8)[0].n, 'Oats, dry'); A.equal(F.usual(S(days), '2030-01-14', 20)[0].n, 'Salmon, cooked'); A.equal(F.usual(S(days), '2030-01-14', 8)[0].last, 80); days['2030-01-14'] = { food: [ate('Oats, dry', 60, at('2030-01-14', 8))] }; A.equal(F.usual(S(days), '2030-01-14', 9)[0].n, 'Salmon, cooked', 'not what you just had');
});
test('food: products from the database', () => {
  const nut = { carbohydrates_100g: 6, fat_100g: 1, proteins_100g: '5.4', 'energy-kcal_100g': 55 }, p = F.product({ code: '5011038133795', product_name: ' Protein Milk ', brands: 'Avonmore, Other', nutriments: nut, serving_quantity: '500', product_quantity_unit: 'ml' });
  A.deepEqual(p, { id: 'o:5011038133795', n: 'Protein Milk', b: 'Avonmore', c: 6, f: 1, p: 5.4, x: null, u: ['serving', 500], ml: true, k: 55 }); A.equal(F.odd(p), false);
  A.ok(F.product({ code: '5011038133795', product_name: 'X', nutriments: { fat_100g: 1 } }).short); A.equal(F.product({ code: 'x', nutriments: nut }), null); A.equal(F.product({ code: '5011038133795', product_name: 'Milk', nutriments: { ...nut, 'energy-kcal_100g': undefined, energy_100g: 230 } }).k, 55);
  A.ok(F.odd({ n: 'Bread', c: 102.75, f: 5.75, p: 24.25, x: 2.75, k: 582 })); A.ok(F.odd({ n: 'Bar', c: 40, f: 10, p: 30, x: 5, k: 90 }));
});
test('food: in a backup, in the coach’s text, and nothing bad gets in', () => {
  const s = S({ '2030-01-12': { food: [ate('Egg', 100, 5), { ...ate('Egg', 50), x: null }] } }, { set: { food: { c: 250, p: 160 } } }), back = I.read(I.backup(s), S()); A.deepEqual(back.days['2030-01-12'].food, s.days['2030-01-12'].food); A.deepEqual(back.set.food, { c: 250, p: 160 });
  const bad = JSON.parse(I.backup(s)); bad.days['2030-01-12'].food.push({ id: 'b:X', n: 'X', c: 'no', f: 1, p: 1, k: 1, g: 5 }, null, { ...ate('Egg', 50), id: '"><img>' }); A.equal(I.read(JSON.stringify(bad), S()).days['2030-01-12'].food.length, 2);
  A.match(T.dayText(s, '2030-01-12'), /Ate: carbs 1 g, fat 14 g, protein 19 g, fibre 0 g, 215 kcal \(fibre unknown for 1 food\)/); A.match(T.brief(s, '2030-01-14'), /Daily food targets: carbs 250 g, protein 160 g/);
});
