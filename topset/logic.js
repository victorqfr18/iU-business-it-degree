// The training rules. No screen and no storage in here, so tests/unit.mjs can check all of it.
//
// S = { plan, days, set, targets, moves }
//   plan     { name, week: [7 of a day id | '-' | 'class'], days: [{ id, name, colour, ex: [slot] }], deloads: [{ from, to }] }
//   slot     { id, sets, lo, hi, rest?, cue?, first? }     first: 1 is dropped first when time is short
//   days     { 'YYYY-MM-DD': { kg, waist, arm, note, off, class: { taught, stuck }, s: session } }
//   session  { day, mode, gym, start, end, feel, order: [ids], ex: { id: entry } }
//   entry    { sets: [{ kg, r, t, fail }], n, v, note, pain, skip, draft }     only sets that were done are in here
import { MOVES, MUSCLES } from './moves.js';

/* ---------- dates: local, YYYY-MM-DD ---------- */
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const add = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
export const dow = s => (day(s).getDay() + 6) % 7;   // 0 is Monday
export const monday = s => add(s, -dow(s));
export const gap = (a, b) => Math.round((day(b) - day(a)) / 864e5);
export const show = (s, o = { day: 'numeric', month: 'short' }) => day(s).toLocaleDateString('en-IE', o).replace(',', '');
export const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s) && iso(day(s)) === s;
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const round = (n, p = 2) => Math.round((n + Number.EPSILON) * 10 ** p) / 10 ** p;
export const num = v => { const n = parseFloat(String(v ?? '').trim().replace(',', '.')); return Number.isFinite(n) ? n : null; };
const sum = l => l.reduce((a, b) => a + b, 0);

/* ---------- settings and exercises ---------- */
export const DEFAULTS = { bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25], db: 2.5, stack: 5, sound: true, goal: null, weighIns: 3, className: 'Class', gyms: [], rest: {}, bars: {} };
export const settings = S => ({ ...DEFAULTS, ...S.set });
export const moveOf = (S, id) => S.moves?.[id] ?? MOVES[id] ?? { id, name: id, gear: 'machine', main: '', also: [], pattern: '' };
export const allMoves = S => Object.values({ ...MOVES, ...S.moves });
export const timed = m => m.gear === 'hold';
export const weighted = m => m.gear !== 'hold';
export const dayOf = (S, id) => S.plan?.days.find(d => d.id === id);
export const slotOf = (S, dayId, id) => dayOf(S, dayId)?.ex.find(x => x.id === id) ?? { id, sets: 3, lo: timed(moveOf(S, id)) ? 30 : 8, hi: timed(moveOf(S, id)) ? 60 : 12, extra: true };

/* ---------- weights you can really load ---------- */
export const barOf = (S, m) => settings(S).bars[m.id] ?? settings(S).bar;
export const stepOf = (S, m) => { const s = settings(S); return m.step ?? (m.gear === 'bar' ? round(2 * Math.min(...s.plates), 3) : m.gear === 'db' ? s.db : m.gear === 'body' ? 2.5 : s.stack); };
// What goes on each side, biggest first. left: what can't be made with these plates
export function plates(kg, bar, set) {
  const each = []; let left = round((kg - bar) / 2, 3);
  if (left < 0) return { each, left, light: true };
  for (const p of [...set].sort((a, b) => b - a)) while (left >= p - 1e-6) { each.push(p); left = round(left - p, 3); }
  return { each, left, light: false };
}
// Every weight this machine or cable has been used at, so the next pin is a fact and not a guess
const pins = (S, m, v) => [...new Set(history(S, m.id, { v }).flatMap(h => h.sets.map(s => s.kg)).filter(k => k > 0))].sort((a, b) => a - b);
const onStack = m => m.gear === 'machine' || m.gear === 'cable';
export function heavier(S, m, kg, v) {
  if (onStack(m)) { const p = pins(S, m, v).find(k => k > kg + 1e-6); if (p) return { kg: p, sure: true }; return { kg: round(kg + stepOf(S, m)), sure: false }; }
  return { kg: round(kg + stepOf(S, m)), sure: true };
}
export function fit(S, m, kg, v, down = true) {
  if (!(kg > 0)) return 0;
  const f = down ? Math.floor : Math.round, step = stepOf(S, m);
  if (m.gear === 'bar') { const bar = barOf(S, m); return kg <= bar ? bar : round(bar + f((kg - bar) / step + 1e-6) * step); }
  if (onStack(m)) { const p = pins(S, m, v).filter(k => k <= kg + 1e-6).at(-1); const by = f(kg / step + 1e-6) * step; return round(p && kg - p < step ? p : by); }
  return round(f(kg / step + 1e-6) * step);
}

/* ---------- reading the log ---------- */
export const setsOf = e => (e?.sets ?? []).filter(s => s?.r > 0);
export const trained = d => Object.values(d?.s?.ex ?? {}).some(e => setsOf(e).length);
// Every time an exercise was done, newest first. v: only on that machine. day: only in that session
export function history(S, id, { before = '9999', v, day: dayId, deload = false } = {}) {
  const out = [];
  for (const [date, d] of Object.entries(S.days ?? {})) {
    const e = d?.s?.ex?.[id], sets = setsOf(e);
    if (!sets.length || date >= before || (dayId && d.s.day !== dayId) || (!deload && d.s.mode === 'deload')) continue;
    if (v !== undefined && (e.v ?? '') !== v) continue;
    out.push({ date, sets, v: e.v ?? '', note: e.note, pain: e.pain, mode: d.s.mode, day: d.s.day });
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : -1));
}
// The same session comes first, because what you did before an exercise changes the result
export const previous = (S, id, dayId, o) => history(S, id, { ...o, day: dayId })[0] ?? history(S, id, o)[0] ?? null;
// The machine this is logged on: what was chosen today, else the gym you're in, else where it was done last
export function versionOf(S, m, session, before) {
  const e = session?.ex?.[m.id]; if (e?.v !== undefined) return e.v;
  if (!onStack(m)) return '';
  if (session?.gym) return session.gym;
  return history(S, m.id, { before, deload: true }).find(h => !(settings(S).gyms.includes(h.v)))?.v ?? '';
}
export const machines = (S, id) => [...new Set(history(S, id, { deload: true }).map(h => h.v).filter(Boolean))];

// The working weight is the heaviest one that reached the bottom of the range
export function working(sets, lo) {
  const ok = sets.filter(s => s.r >= lo).map(s => s.kg ?? 0);
  return ok.length ? Math.max(...ok) : Math.min(...sets.map(s => s.kg ?? 0));
}
const at = (sets, kg) => sets.filter(s => (s.kg ?? 0) === kg).map(s => s.r);
// 1 better, 0 the same, -1 worse, null when there is nothing to compare
export function compare(now, then, lo) {
  if (!now?.length || !then?.length) return null;
  const a = working(now, lo), b = working(then, lo);
  if (a !== b) return a > b ? (Math.max(...at(now, a)) >= lo ? 1 : 0) : -1;
  const x = at(now, a), y = at(then, b), n = Math.min(x.length, y.length);
  return Math.sign(sum(x.slice(0, n)) - sum(y.slice(0, n))) || Math.sign(x.length - y.length);
}
// Three sessions in a row without beating the one before them
export function stalled(S, slot, dayId, before, v) {
  const h = history(S, slot.id, { before, v, day: dayId }).slice(0, 4); if (h.length < 4) return false;
  if ([0, 1, 2].some(i => compare(h[i].sets, h[3].sets, slot.lo) === 1)) return false;
  return ![0, 1, 2].some(i => working(h[i].sets, slot.lo) < working(h[3].sets, slot.lo));   // already went lighter: building back
}

/* ---------- what to do today ---------- */
export const MODES = { full: 'Full session', short: 'Short on time', easy: 'Feeling rough', deload: 'Deload' };
export const deloading = (S, date) => (S.plan?.deloads ?? []).some(p => p.from <= date && date <= p.to);
export function setCount(slot, mode, all = []) {
  if (mode === 'deload') return Math.max(1, Math.round(slot.sets * 2 / 3));
  if (mode === 'easy') return Math.max(1, slot.sets - 1);
  // Short: the last third of the session goes, and one set of everything after the first two exercises
  if (mode === 'short') { const i = all.findIndex(x => x.id === slot.id); if (slot.first || (all.length > 3 && i >= Math.ceil(all.length * 2 / 3))) return 0; return i > 1 ? Math.max(1, slot.sets - 1) : slot.sets; }
  return slot.sets;
}
const kgs = n => `${round(n)} kg`;
// Weight and reps for each set, and one sentence that says why
export function suggest(S, slot, dayId, date, { v, mode = 'full', count = slot.sets } = {}) {
  const m = moveOf(S, slot.id), hold = timed(m), bare = hold || m.gear === 'body', unit = hold ? ' s' : '';
  const prev = previous(S, slot.id, dayId, { before: date, v }), n = Math.max(count, 1);
  const make = (kg, r) => Array.from({ length: n }, (_, i) => ({ kg, r: typeof r === 'function' ? r(i) : r }));
  const last = history(S, slot.id, { before: date, v })[0];
  const given = S.targets?.[dayId]?.[slot.id];
  if (given && !v && !history(S, slot.id, { before: date, day: dayId }).some(h => h.date >= given.from) && mode !== 'deload') {
    return { kind: 'given', prev, sets: Array.from({ length: n }, (_, i) => ({ ...(given.sets[i] ?? given.sets.at(-1)) })), why: given.why || 'The target you saved.' };
  }
  if (!prev) return { kind: 'first', prev, sets: make(null, slot.lo), why: hold ? 'First time. Stop while you still hold your shape.' : m.gear === 'body' ? 'First time. Stop with two reps left in you.' : v ? `First time on this machine. Find a weight you could lift ${slot.lo + 2} times.` : `First time. Find a weight you could lift ${slot.lo + 2} times.` };
  const kg = working(prev.sets, slot.lo), reps = at(prev.sets, kg), low = Math.min(...reps), none = prev.sets.every(s => s.kg == null), load = none ? null : kg;
  const same = r => make(load, i => r(reps[i] ?? low));
  const lighter = f => { const to = fit(S, m, kg * f, v); return to < kg ? to : Math.max(0, round(kg - stepOf(S, m))); };
  if (mode === 'deload') return { kind: 'deload', prev, sets: same(r => Math.max(1, r - (hold ? 10 : 2))), why: 'Deload: same weight, fewer sets, stop well before failure.' };
  if (prev.pain === 2 && !none) return { kind: 'down', prev, sets: make(lighter(.8), slot.lo), why: `It hurt last time, so start at about 80%. Stop if it comes back.` };
  if (prev.pain) return { kind: 'same', prev, sets: same(r => Math.min(r, slot.hi)), why: 'It hurt a little last time, so nothing goes up today.' };
  const away = gap(last.date, date);
  if (away > 20 && !none && !hold) return { kind: 'down', prev, sets: make(lighter(.9), slot.lo), why: `${Math.round(away / 7)} weeks since the last time. Start about 10% lighter and climb back.` };
  if (mode === 'easy') return { kind: 'same', prev, sets: same(r => Math.min(r, slot.hi)), why: 'Same as last time, one set fewer. Today only has to happen.' };
  if (stalled(S, slot, dayId, date, v) && !none) return { kind: 'down', prev, sets: make(lighter(.9), i => Math.min(slot.hi, slot.lo + 2)), why: `No progress in three sessions at ${kgs(kg)}. Drop about 10% and build back up.` };
  if (reps.length >= Math.min(n, slot.sets) && reps.slice(0, n).every(r => r >= slot.hi)) {
    if (hold) return { kind: 'up', prev, sets: make(null, slot.hi + 5), why: `Every set reached ${slot.hi} s. Hold longer, or make it harder.` };
    if (none) return { kind: 'up', prev, sets: make(null, slot.hi + 1), why: `Every set reached ${slot.hi}. Go past it, or add ${kgs(stepOf(S, m))}.` };
    const up = heavier(S, m, kg, v);
    return { kind: 'up', prev, sets: make(up.kg, slot.lo), why: up.sure ? `Every set reached ${slot.hi} last time, so ${kgs(up.kg - kg)} more.` : `Every set reached ${slot.hi} last time, so one pin up. Put in what the stack says.` };
  }
  const by = hold ? 5 : 1;
  return { kind: 'reps', prev, sets: same(r => (r >= slot.hi ? slot.hi : Math.max(slot.lo, Math.min(slot.hi, r + by)))), why: `Same ${bare && none ? 'thing' : 'weight'}, ${hold ? 'a little longer' : 'one more rep'}. It goes up once every set reaches ${slot.hi}${unit}.` };
}
// What's next inside the exercise, once some sets are in. It follows what you really did, not only the plan
export function nextSet(S, slot, sug, entry, v) {
  const done = setsOf(entry), i = done.length, plan = sug.sets[i] ?? sug.sets.at(-1), last = done.at(-1); if (!last) return { ...plan, note: '' };
  const m = moveOf(S, slot.id);
  if (timed(m)) return { kg: last.kg ?? plan.kg, r: plan.r, note: '' };
  if (last.kg == null) return { kg: null, r: plan.r, note: '' };
  // Under the range: take a little off, unless it was the last bit of a planned drop
  if (last.r < slot.lo && last.kg > 0) { const kg = fit(S, m, last.kg * (last.r < slot.lo - 3 ? .88 : .94), v), to = kg < last.kg ? kg : Math.max(0, round(last.kg - stepOf(S, m))); return { kg: to, r: slot.lo, note: `${last.r} is under ${slot.lo}, so a bit lighter for this one.` }; }
  if (last.kg !== done[0].kg || last.kg !== plan.kg) return { kg: last.kg, r: Math.max(slot.lo, Math.min(plan.r, slot.hi)), note: '' };
  return { ...plan, note: '' };
}
// Light sets before a heavy first exercise. Never logged and never counted
export function warmup(S, m, kg) {
  if (!(kg > 0) || timed(m) || m.gear === 'body') return [];
  const bar = m.gear === 'bar' ? barOf(S, m) : 0, out = [];
  if (bar && kg < bar * 1.4) return kg > bar ? [{ kg: bar, r: 10 }] : [];
  if (bar) out.push({ kg: bar, r: 10 });
  for (const [f, r] of bar ? [[.5, 6], [.7, 4], [.85, 2]] : [[.5, 10], [.75, 5]]) { const to = fit(S, m, kg * f); if (to > (out.at(-1)?.kg ?? 0) && to < kg) out.push({ kg: to, r }); }
  return out;
}
export const heavy = (slot, m) => ['press', 'incline', 'overhead', 'squat', 'hinge', 'row', 'pulldown', 'thrust', 'lunge'].includes(m.pattern) && weighted(m);
// What can stand in for a taken machine: same job first, then the same muscle. What you've done before leads
export function standIns(S, id, taken = []) {
  const m = moveOf(S, id);
  return allMoves(S).filter(x => x.id !== id && !taken.includes(x.id) && x.main && x.main === m.main && timed(x) === timed(m))
    .map(x => ({ m: x, last: history(S, x.id)[0], score: (x.pattern === m.pattern ? 4 : 0) + (history(S, x.id).length ? 3 : 0) + (x.gear !== m.gear ? 1 : 0) }))
    .sort((a, b) => b.score - a.score).slice(0, 6);
}
export function restFor(S, slot) {
  const own = settings(S).rest[slot.id] ?? slot.rest; if (own >= 15 && own <= 600) return own;
  const m = moveOf(S, slot.id); if (timed(m)) return 60;
  return heavy(slot, m) ? (slot.lo <= 6 ? 180 : slot.hi <= 10 ? 150 : 120) : slot.hi <= 10 ? 90 : 75;
}
// Minutes for a number of sets, at your own pace once a few are in
export function minutes(S, items, doneSets = 0, elapsed = 0) {
  const left = sum(items.map(x => x.n)), plan = sum(items.map(x => x.n * (45 + restFor(S, x.slot)) + (x.n ? 60 : 0))) / 60;
  if (doneSets < 4 || !left) return Math.round(plan);
  const pace = elapsed / doneSets; return Math.round(left * Math.min(plan / left * 1.5, Math.max(plan / left * .6, pace)));
}

/* ---------- the calendar ---------- */
export const order = S => S.plan.week.filter(x => dayOf(S, x));
export const sessions = (S, before = '9999') => Object.entries(S.days ?? {}).filter(([d, x]) => d < before && trained(x)).map(([date, x]) => ({ date, ...x.s })).sort((a, b) => (a.date < b.date ? 1 : -1));
// A missed day moves the plan along instead of skipping a session
export function upcoming(S, date) {
  const o = order(S), prev = sessions(S, date).find(s => o.includes(s.day)); if (!prev) return o[0] ?? S.plan.days[0]?.id;
  // The same session can be in the week twice (push, pull, legs, push…): the place in the week follows from the ones before
  const back = sessions(S, date).filter(s => o.includes(s.day)).slice(0, o.length).map(s => s.day), spots = o.map((_, i) => i).filter(i => o[i] === prev.day);
  const score = i => { let n = 0; while (n < back.length && o[(i - n + o.length * 9) % o.length] === back[n]) n++; return n; };
  return o[(spots.sort((a, b) => score(b) - score(a))[0] + 1) % o.length];
}
// What the coming days hold, with the sessions in order over the planned lifting days
export function ahead(S, today, count = 7) {
  const o = order(S), out = [], doneToday = trained(S.days?.[today]); let next = upcoming(S, doneToday ? add(today, 1) : today), i = o.indexOf(next);
  for (let n = 0; n < count; n++) {
    const d = add(today, n), w = S.plan.week[dow(d)];
    if (n === 0 && doneToday) out.push({ date: d, day: S.days[d].s.day, done: true });
    else if (dayOf(S, w) && !S.days?.[d]?.off) { out.push({ date: d, day: o[i % o.length] }); i++; }
    else out.push({ date: d, rest: w !== 'class', class: w === 'class' });
  }
  return out;
}
// Weeks in a row with at least one session, or all of them. This week only counts once it has one
export function streak(S, today) {
  let n = 0, m = monday(today); const has = w => sessions(S).some(s => s.date >= w && s.date < add(w, 7));
  if (!has(m)) m = add(m, -7); while (has(m)) { n++; m = add(m, -7); } return n;
}

/* ---------- records ---------- */
// Estimated one-rep max (Epley). Above 12 reps it says little, so those sets don't count
export const oneRep = s => (s.kg > 0 && s.r > 0 && s.r <= 12 ? (s.r === 1 ? s.kg : s.kg * (1 + s.r / 30)) : 0);
export const best = (S, id, o) => Math.max(0, ...history(S, id, { deload: true, ...o }).flatMap(h => h.sets.map(oneRep)));
// Is this set a record against everything before it? Says which kind, in words
export function record(S, id, set, { before, v, earlier = [] } = {}) {
  const past = history(S, id, { before, v, deload: true }).flatMap(h => h.sets); if (!past.length) return '';
  const all = [...past, ...earlier], m = moveOf(S, id);
  if (timed(m)) return set.r > Math.max(...all.map(s => s.r)) ? 'Longest hold yet' : '';
  if (set.kg == null) return all.every(s => s.kg == null) && set.r > Math.max(...all.map(s => s.r)) ? 'Most reps yet' : '';
  if (set.kg > Math.max(...all.map(s => s.kg ?? 0))) return 'Heaviest yet';
  const here = all.filter(s => s.kg === set.kg).map(s => s.r);
  if (here.length && set.r > Math.max(...here) && !all.some(s => s.kg > set.kg && s.r >= set.r)) return `Most reps at ${kgs(set.kg)}`;
  return oneRep(set) > Math.max(...all.map(oneRep)) + .01 ? 'Best set yet' : '';
}
export function recordsOn(S, date) {
  const s = S.days[date]?.s, out = []; if (!s) return out;
  for (const [id, e] of Object.entries(s.ex)) { const l = setsOf(e); let top = null; l.forEach((x, i) => { const t = record(S, id, x, { before: date, v: e.v ?? '', earlier: l.slice(0, i) }); if (t) top = { id, set: x, what: t }; }); if (top) out.push(top); }
  return out;
}
// One point per session: the best estimated max, or the top reps for what has no weight
export function curve(S, id, v) {
  const h = history(S, id, { v }).reverse(), bare = h.every(x => x.sets.every(s => !oneRep(s)));
  return { bare, points: h.map(x => ({ date: x.date, y: bare ? Math.max(...x.sets.map(s => s.r)) : round(Math.max(...x.sets.map(oneRep)), 1), sets: x.sets })).filter(p => p.y > 0) };
}
export const tonnage = s => sum(Object.values(s?.ex ?? {}).flatMap(setsOf).map(x => (x.kg ?? 0) * x.r));

/* ---------- sets per muscle ---------- */
// A set counts one for the main muscle and a half for the others it works
export function volume(S, from, to) {
  const v = Object.fromEntries(MUSCLES.map(m => [m, 0]));
  for (const s of sessions(S, add(to, 1))) { if (s.date < from) break; for (const [id, e] of Object.entries(s.ex)) addTo(v, moveOf(S, id), setsOf(e).length); }
  return v;
}
const addTo = (v, m, n) => { if (m.main in v) v[m.main] += n; for (const a of m.also ?? []) if (a in v) v[a] += n / 2; };
export function planVolume(S) {
  const v = Object.fromEntries(MUSCLES.map(m => [m, 0]));
  for (const id of order(S)) for (const x of dayOf(S, id).ex) addTo(v, moveOf(S, x.id), x.sets);
  return v;
}

/* ---------- body weight ---------- */
export function weekWeight(S, mon) {
  const l = Array.from({ length: 7 }, (_, i) => S.days?.[add(mon, i)]?.kg).filter(k => k > 0);
  return { n: l.length, avg: l.length ? round(sum(l) / l.length) : null };
}
export function weights(S) {
  const ds = Object.keys(S.days ?? {}).filter(d => S.days[d].kg > 0).sort(), out = [];
  if (ds.length) for (let m = monday(ds[0]); m <= ds.at(-1); m = add(m, 7)) { const w = weekWeight(S, m); if (w.avg) out.push({ m, ...w }); }
  return out;
}
export const lastWeight = (S, before) => { const d = Object.keys(S.days ?? {}).filter(x => x < before && S.days[x].kg > 0).sort().at(-1); return d ? { date: d, kg: S.days[d].kg } : null; };
// Kilos a week over the last five weekly averages, and when that reaches the goal
export function trend(S, today) {
  const w = weights(S).filter(x => gap(x.m, today) < 42).slice(-5); if (w.length < 3) return null;
  const xs = w.map(p => gap(w[0].m, p.m) / 7), mx = sum(xs) / xs.length, my = sum(w.map(p => p.avg)) / w.length;
  const rate = round(sum(xs.map((x, i) => (x - mx) * (w[i].avg - my))) / sum(xs.map(x => (x - mx) ** 2)), 2), now = w.at(-1).avg, g = settings(S).goal; let eta = null;
  if (g) { const [lo, hi] = g, to = now > hi ? hi : now < lo ? lo : null; if (to === null) eta = 'there'; else if (Math.sign(to - now) === Math.sign(rate) && Math.abs(rate) >= .05) { const weeks = (to - now) / rate; if (weeks < 104) eta = { date: add(w.at(-1).m, Math.round(weeks * 7)), kg: to }; } }
  return { rate, now, eta };
}

/* ---------- typing slips ---------- */
export function odd(S, slot, kg, prev) {
  if (kg == null || !prev?.sets?.length) return ''; const was = working(prev.sets, slot.lo); if (!was) return '';
  if (kg > was * 1.8 || kg < was / 2.2) return `Is ${kgs(kg)} right? Last time it was ${round(was)}.`;
  const m = moveOf(S, slot.id), step = stepOf(S, m); return kg > Math.max(was + step * 2, was * 1.12) + .01 ? `That’s ${kgs(kg - was)} more than last time.` : '';
}

/* ---------- what the log is telling you, without asking anyone ---------- */
export function sliding(S, today) {
  const out = [];
  for (const d of S.plan.days) for (const slot of d.ex) {
    const v = versionOf(S, moveOf(S, slot.id), null, add(today, 1)), h = history(S, slot.id, { day: d.id, v, before: add(today, 1) }).slice(0, 3);
    if (h.length === 3 && gap(h[0].date, today) <= 14 && compare(h[0].sets, h[1].sets, slot.lo) === -1 && compare(h[1].sets, h[2].sets, slot.lo) === -1 && !out.includes(slot.id)) out.push(slot.id);
  }
  return out;
}
export function changes(S, today) {
  const r = { up: [], same: [], down: [] };
  for (const d of S.plan.days) for (const slot of d.ex) {
    const v = versionOf(S, moveOf(S, slot.id), null, add(today, 1)), h = history(S, slot.id, { day: d.id, v, before: add(today, 1) }).filter(x => gap(x.date, today) <= 42);
    const old = h.find(x => gap(x.date, h[0].date) >= 21); if (old) r[['down', 'same', 'up'][compare(h[0].sets, old.sets, slot.lo) + 1]].push({ id: slot.id, day: d.id });
  }
  return r;
}
export function insights(S, today) {
  const out = [], name = id => moveOf(S, id).name, slide = sliding(S, today), all = sessions(S);
  if (slide.length >= 3 && !deloading(S, today)) out.push({ kind: 'deload', head: 'Time for a lighter week', text: `${slide.length} exercises went down twice in a row: ${slide.map(name).join(', ')}. That is usually tiredness, not weakness.`, action: 'Plan a deload week' });
  const t = trend(S, today);
  if (t && t.rate < -1 * t.now / 100) out.push({ kind: 'weight', head: 'Losing weight fast', text: `${Math.abs(t.rate)} kg a week is more than 1% of your body weight. Strength is easier to keep at half that.` });
  const from = add(today, -27); if (all.filter(s => s.date >= from).length >= 6) {
    const v = volume(S, from, today), p = planVolume(S), low = MUSCLES.filter(m => p[m] >= 6 && v[m] / 4 < p[m] * .6);
    if (low.length) out.push({ kind: 'volume', head: `${low[0][0].toUpperCase() + low[0].slice(1)} fell behind`, text: `About ${round(v[low[0]] / 4, 0)} sets a week in the last four weeks. Your plan has ${round(p[low[0]], 0)}.` });
  }
  const p = planVolume(S), none = ['chest', 'upper back', 'lats', 'quads', 'hamstrings'].filter(m => p[m] < 4);
  if (none.length) out.push({ kind: 'plan', head: `Your plan has little ${none[0]} work`, text: `${round(p[none[0]], 1)} sets a week. Most plans aim for at least 6 to 10.` });
  return out;
}

/* ---------- small helpers for the app ---------- */
export function inOrder(list, ids, id = x => x.id) {
  if (!Array.isArray(ids)) return list;
  const out = [...new Set(ids)].map(i => list.find(x => id(x) === i)).filter(Boolean);
  list.forEach((x, n) => { if (!out.includes(x)) out.splice(n ? out.indexOf(list[n - 1]) + 1 : 0, 0, x); });
  return out;
}
// What is wrong with a plan, in words, or '' when it can be used
export function mistake(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.days) || !p.days.length) return 'there are no sessions in it';
  if (!Array.isArray(p.week) || p.week.length !== 7) return 'the week needs seven days';
  const seen = new Set();
  for (const d of p.days) {
    if (!d?.name || !/^[\w-]{1,40}$/.test(d.id ?? '')) return 'a session has no name'; if (seen.has(d.id)) return `${d.name} is in it twice`; seen.add(d.id);
    if (!Array.isArray(d.ex)) return `${d.name} has no exercises`; const ids = new Set();
    for (const x of d.ex) { if (!/^[\w-]{1,60}$/.test(x?.id ?? '') || ids.has(x.id)) return `an exercise in ${d.name} is there twice or can’t be read`; ids.add(x.id); if (!(x.sets > 0 && x.sets < 21 && x.lo > 0 && x.hi >= x.lo)) return `an exercise in ${d.name} needs its sets and reps`; }
  }
  return p.week.some(w => seen.has(w)) ? '' : 'no day of the week has a session';
}

/* ---------- reasons to come back ---------- */
// The week as a bar to load: a big plate for each planned session, a middle one for each class, a small one for each weigh-in.
// Rest days cost nothing, and anything on top of the plan still goes on
export function weekBar(S, today) {
  const mon = monday(today), days = Array.from({ length: 7 }, (_, i) => add(mon, i)), out = [], set = settings(S);
  const done = days.filter(d => trained(S.days?.[d])).map(d => ({ kind: 'session', on: true, date: d, colour: dayOf(S, S.days[d].s.day)?.colour ?? 'black', name: dayOf(S, S.days[d].s.day)?.name ?? 'Session' })), want = order(S).length;
  out.push(...done); for (let i = done.length; i < want; i++) out.push({ kind: 'session', on: false });
  const cls = days.filter(d => S.days?.[d]?.class), plan = S.plan.week.filter(x => x === 'class').length; for (let i = 0; i < Math.max(cls.length, plan); i++) out.push({ kind: 'class', on: i < cls.length });
  const w = days.filter(d => S.days?.[d]?.kg > 0).length; for (let i = 0; i < set.weighIns; i++) out.push({ kind: 'weigh', on: i < w });
  const count = k => { const l = out.filter(x => x.kind === k); return { done: l.filter(x => x.on).length, of: l.length }; };
  return { items: out, sessions: count('session'), classes: count('class'), weighs: count('weigh'), full: out.every(x => x.on), left: out.filter(x => !x.on).length };
}
// Full bars before this week, newest first, and how many in a row
export function fullWeeks(S, today, count = 12) { return Array.from({ length: count }, (_, i) => { const m = add(monday(today), -7 * i), b = weekBar(S, m); return { m, ...b }; }); }
// The fewest reps at this weight that would be a record, or null when none within reach would
export function toBeat(S, slot, kg, { before, v, earlier = [], reach = 4 } = {}) {
  const top = (timed(moveOf(S, slot.id)) ? 3600 : Math.max(slot.hi, slot.lo + reach)); if (!history(S, slot.id, { before, v, deload: true }).length) return null;
  if (timed(moveOf(S, slot.id))) { const best = Math.max(...history(S, slot.id, { before, v, deload: true }).flatMap(h => h.sets.map(s => s.r)), ...earlier.map(s => s.r)); return { r: best + 1, what: 'Longest hold yet' }; }
  for (let r = 1; r <= top; r++) { const what = record(S, slot.id, { kg: kg || null, r }, { before, v, earlier }); if (what) return { r: what === 'Heaviest yet' ? Math.max(r, slot.lo) : r, what }; } return null;
}
// What was hard in the last classes, for the minutes before the next one
export const lastClass = (S, before) => { const d = Object.keys(S.days ?? {}).filter(x => x < before && (S.days[x].class?.stuck || S.days[x].class?.taught)).sort().at(-1); return d ? { date: d, ...S.days[d].class } : null; };
