// The training rules, with no screen and no storage. tests/logic.mjs checks them against the written plan.

/* ---------- dates: always local, always YYYY-MM-DD ---------- */
import * as F from './foods.js';
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const shift = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
export const dow = s => (day(s).getDay() + 6) % 7;                 // 0 is Monday
export const monday = s => shift(s, -dow(s));
export const show = (s, o = { weekday: 'short', day: 'numeric', month: 'short' }) => day(s).toLocaleDateString('en-IE', o).replace(',', '');
export const round = (n, p = 1) => Math.round(n * 10 ** p) / 10 ** p;
export const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };

/* ---------- reading the log ---------- */
export const doneSets = entry => (entry?.sets ?? []).filter(s => s && s.done !== false && s.r > 0);

// "50 × 10, 9, then 45 × 9", the way the plan writes it
// A set you did and took to failure says so
const failed = s => s.fail && s.done !== false ? ' (failure)' : '';
export function write(sets, unit) {
  if (!sets?.length) return '';
  if (unit === 's') return sets.map(s => `${s.r} s${failed(s)}`).join(', ');
  const runs = [];
  for (const s of sets) { const l = runs.at(-1); const r = s.r + failed(s); if (l && l.kg === (s.kg ?? null)) l.r.push(r); else runs.push({ kg: s.kg ?? null, r: [r] }); }
  return runs.map(g => (!g.kg ? '' : `${g.kg} × `) + g.r.join(', ')).join(', then ');
}

export const USUAL = 'Usual', OTHER = 'Other machine';
// The versions that are only compared with themselves. Stack numbers differ between machines, so every machine has an "other".
export const versions = ex => ex.pin ? [...(ex.variants ?? [USUAL]), OTHER] : ex.variants;
// One you named yourself is kept as "Other machine: its name", so it can never be taken for one of the plan's
const NAMED = OTHER + ': ', tidy = t => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, 40).trim();
export const isOther = v => v === OTHER || !!v?.startsWith(NAMED);
export const machine = v => v?.startsWith(NAMED) ? v.slice(NAMED.length) : v ?? '';
// The ones you named for this exercise, last used first
export const others = (days, id, before = '9999') => [...new Set(history(days, id, { before, withDeload: true }).map(h => h.v).filter(v => v !== OTHER && isOther(v)))];
// What a typed name stands for: one that's already there, however it's written, or a new one
export function nameMachine(ex, days, text) {
  const n = tidy(text), is = v => machine(v).toLowerCase() === n.toLowerCase();
  return n ? [...(versions(ex) ?? []), ...others(days, ex.id)].find(is) ?? NAMED + n : OTHER;
}

// Every time an exercise was done, newest first. A deload is left out: it isn't a real comparison.
export function history(days, id, { before = '9999', variant, session, withDeload = false } = {}) {
  const out = [];
  for (const [date, d] of Object.entries(days)) {
    const e = d?.work?.ex?.[id], sets = doneSets(e);
    if (!sets.length || date >= before || (session && d.work.plan !== session)) continue;
    if (d.work.mode === 'deload' && !withDeload) continue;
    if (variant && (e.v ? e.v !== variant : isOther(variant))) continue;   // no machine noted: taken as one of the usual ones
    out.push({ date, sets, note: e.note, v: e.v, plan: d.work.plan });
  }
  return out.sort((a, b) => a.date < b.date ? 1 : -1);
}
// Same session first, because the order changes the result. Otherwise the last time it was done anywhere.
export function last(days, ex, session, before, variant) {
  return history(days, ex.id, { before, variant, session })[0] ?? history(days, ex.id, { before, variant })[0]
    ?? (ex.last && !isOther(variant) ? { date: null, sets: ex.last } : null);
}

/* ---------- what to do next ---------- */
// The working weight is the heaviest one that reached the bottom of the rep range
export function working(sets, lo) {
  const kgs = sets.map(s => s.kg ?? 0), ok = sets.filter(s => s.r >= lo).map(s => s.kg ?? 0);
  return ok.length ? Math.max(...ok) : Math.min(...kgs);
}
// One step up. Dumbbells and bars go up by a known step. A machine's next pin is only known once you've used it.
export function up(ex, kg, days = {}, variant) {
  if (!ex.pin) return round(kg + ex.step, 2);
  const seen = history(days, ex.id, { variant, withDeload: true }).flatMap(h => h.sets.map(s => s.kg ?? 0)).filter(k => k > kg);
  return seen.length ? Math.min(...seen) : null;
}
export function next(ex, sets, count = ex.sets, above = kg => up(ex, kg)) {
  const blank = Array.from({ length: count }, () => ({ kg: null, r: ex.lo }));
  if (!sets?.length) return { sets: blank, up: false, why: ex.unit === 'reps' || ex.unit === 's' ? 'First time.' : `First time. Find a weight for ${ex.lo}.` };
  const kg = working(sets, ex.lo), bare = ex.unit === 's' || sets.every(s => s.kg == null), at = sets.filter(s => (s.kg ?? 0) === kg).map(s => s.r);
  const step = ex.unit === 's' ? 5 : 1;
  if (at.length >= Math.min(count, ex.sets) && at.slice(0, count).every(r => r >= ex.hi)) {
    if (bare) return { sets: blank.map(() => ({ kg: null, r: ex.hi + (ex.unit === 's' ? 5 : 0) })), up: true, why: ex.topped ?? 'Top of the range in every set. Make it harder.' };
    const to = above(kg); return { sets: blank.map(() => ({ kg: to, r: ex.lo })), up: true, why: `Every set reached ${ex.hi}. ${to === null ? `One pin above ${kg}: type what it says.` : 'One step up.'}` };
  }
  const low = Math.min(...at);
  return { sets: blank.map((_, i) => { const r = at[i] ?? low; return { kg: bare ? null : kg, r: r >= ex.hi ? ex.hi : Math.max(ex.lo, Math.min(ex.hi, r + step)) }; }), up: false, why: `Stay here until every set reaches ${ex.hi}.` };
}
// The target written in the plan counts until the exercise is done again after that plan was written
export function target(ex, days, session, date, { variant, count = ex.sets, mode = 'full' } = {}) {
  // One borrowed from another session is measured against the last time anywhere, until it has its own history here
  if (ex.guest === 'day' || ex.guest && !history(days, ex.id, { before: date, variant, session }).length) session = undefined;
  const prev = last(days, ex, session, date, variant);
  if (ex.extra) return { sets: prev ? (ex.slot ? Array.from({ length: count }, (_, i) => prev.sets[i] ?? prev.sets.at(-1)) : prev.sets).map(s => ({ kg: s.kg ?? null, r: s.r })) : Array.from({ length: count }, () => ({ kg: null, r: ex.lo })), up: false, why: '', prev };
  const own = ex.next && !isOther(variant) && !history(days, ex.id, { before: date, variant, session }).some(h => h.date > ex.next.from) && (!variant || !ex.next.v || ex.next.v === variant);
  const fit = l => Array.from({ length: count }, (_, i) => ({ ...(l[i] ?? l.at(-1)) }));
  const above = kg => up(ex, kg, days, variant);
  let t = own ? { sets: fit(ex.next.sets), up: !!ex.next.up, why: ex.next.why ?? '' } : next(ex, prev?.sets, count, above);
  if (own && t.up && prev && t.sets[0].kg == null) { const kg = working(prev.sets, ex.lo), to = above(kg); t = { ...t, sets: t.sets.map(s => ({ ...s, kg: to })), why: to === null ? `One pin above ${kg}: type what it says.` : 'One step up.' }; }
  if (mode === 'deload' && prev) {
    const kg = working(prev.sets, ex.lo), bare = prev.sets.every(s => s.kg == null), less = ex.unit === 's' ? 10 : 2;
    const at = prev.sets.filter(s => (s.kg ?? 0) === kg).map(s => s.r);
    t = { sets: Array.from({ length: count }, (_, i) => ({ kg: bare ? null : kg, r: Math.max(1, (at[i] ?? Math.min(...at)) - less) })), up: false, why: '' };
  } else if (mode === 'ill' && prev && t.up) {
    t = { sets: fit(prev.sets.filter(s => (s.kg ?? 0) === working(prev.sets, ex.lo)).map(s => ({ kg: s.kg ?? null, r: s.r }))), up: false, why: 'Back from being ill: same weight as last time.' };
  }
  return { ...t, prev };
}
// How many sets today. drop 1: goes first when time is short. drop 2: loses one set after that. No drop: always stays.
export function setsToday(ex, mode) {
  if (mode === 'deload') return Math.max(1, Math.round(ex.sets * 2 / 3));
  if (mode === 'ill') return Math.max(1, ex.sets - 1);
  if (mode === 'short' || mode === 'shorter') { if (ex.drop === 1) return ex.dropAll ? 0 : ex.sets - 1; if (mode === 'shorter' && ex.drop === 2) return ex.sets - 1; }
  return ex.sets;
}

// -1 worse, 0 same, 1 better, null when it can't be compared
export function compare(ex, now, then) {
  if (!now?.length || !then?.length) return null;
  const a = working(now, ex.lo), b = working(then, ex.lo), of = (s, k) => s.filter(x => (x.kg ?? 0) === k).map(x => x.r);
  if (a !== b) return a > b ? (Math.max(...of(now, a)) >= ex.lo ? 1 : 0) : -1;
  const x = of(now, a), y = of(then, b), n = Math.min(x.length, y.length), sum = l => l.slice(0, n).reduce((p, c) => p + c, 0);
  return Math.sign(sum(x) - sum(y)) || (x.length === y.length ? 0 : Math.sign(x.length - y.length));
}
// Three sessions without getting better
export function stalled(ex, days, session, before, variant) {
  if (ex.extra) return null;
  const h = history(days, ex.id, { before, variant, session }).slice(0, 4);
  if (h.length < 4 || [0, 1, 2].some(i => compare(ex, h[i].sets, h[3].sets) === 1)) return null;
  if ([0, 1, 2].some(i => working(h[i].sets, ex.lo) < working(h[3].sets, ex.lo))) return null;   // already dropped: building back up
  const kg = working(h[0].sets, ex.lo); if (!kg) return { text: 'No progress in 3 sessions. Check your setup and depth.' };
  const s = ex.step || 1, a = round(Math.round(kg * .9 / s) * s, 2), b = round(Math.round(kg * .95 / s) * s, 2), lo = Math.min(a, b), hi = Math.min(b, round(kg - s, 2));
  return { text: `No progress in 3 sessions. Check your setup and depth, then drop to ${lo === hi || hi < lo ? Math.max(lo, 0) : `${lo}–${hi}`} kg and build back.` };
}

// Targets set by hand live in their own document, so changing one never touches the plan. One that makes no sense is ignored.
const goodSets = l => Array.isArray(l) && l.length > 0 && l.length < 13 && l.every(s => s && s.r > 0 && (s.kg == null || s.kg >= 0));
// Puts a list in the order of these ids. What the ids leave out stays behind the one it followed
export function inOrder(list, ids, id = x => x.id) {
  if (!Array.isArray(ids)) return list;
  const out = [...new Set(ids)].map(i => list.find(x => id(x) === i)).filter(Boolean);
  list.forEach((x, n) => { if (!out.includes(x)) out.splice(n ? out.indexOf(list[n - 1]) + 1 : 0, 0, x); });
  return out;
}
export const withOrder = (plan, kept) => kept ? { ...plan, sessions: Object.fromEntries(Object.entries(plan.sessions).map(([k, s]) => [k, { ...s, ex: inOrder(s.ex, kept[k]) }])) } : plan;
export function withTargets(plan, targets) {
  if (!targets) return plan;
  return { ...plan, sessions: Object.fromEntries(Object.entries(plan.sessions).map(([k, s]) => [k, { ...s, ex: s.ex.map(e => { const t = targets[k]?.[e.id]; return t && goodSets(t.sets) && /^\d{4}-\d\d-\d\d$/.test(t.from) && !(e.next?.from > t.from) ? { ...e, next: t } : e; }) }])) };
}
// Exercises you took out ('') or swapped for another: its id, or the name of one of your own. slot is the one whose place it has
const baseOf = s => s.base ?? s.ex;
function swapIn(plan, k, list, swaps, guest, stays = () => false) {
  const own = baseOf(plan.sessions[k]), find = to => { const mine = own.find(e => e.id === to); if (mine) return mine; const e = Object.values(plan.sessions).flatMap(baseOf).find(x => x.id === to) ?? extra(to); return e.id === 'x-' ? null : { ...e, guest }; };
  const to = e => typeof swaps?.[e.id] === 'string' && swaps[e.id] !== e.id ? swaps[e.id].trim() : null, out = [], has = id => out.some(o => o.id === id) || list.some(o => o.id === id && to(o) === null);
  for (const e of list) {
    const t = to(e); if (t === null) { out.push(e); continue; } if (stays(e.id)) out.push(e); const x = t && find(t); if (!x || has(x.id)) continue;
    const next = plan.hand?.[k]?.[x.id]; out.push({ ...x, ...(x.guest && next && goodSets(next.sets) ? { next } : {}), sets: e.sets, drop: e.drop, dropAll: e.dropAll, slot: e.id, instead: e.name });
  }
  return out;
}
// The same order with the new ones in the places of the old ones
const seat = (ids, list) => Array.isArray(ids) ? ids.map(i => list.some(e => e.id === i) ? i : list.find(e => e.slot === i)?.id ?? i) : ids;
// A session as it was on a day: a change for good counts from the day it was made, so older workouts stay as they were
export function sessionOn(plan, k, date = '9999') {
  const s = plan.sessions[k], sw = Object.fromEntries(Object.entries(s.swap ?? {}).filter(([, v]) => typeof v?.to === 'string' && !(v.from > date)).map(([id, v]) => [id, v.to]));
  const list = swapIn(plan, k, baseOf(s), sw, 'plan'), l = list.length ? list : baseOf(s); return inOrder(l, seat(s.kept, l));
}
// And with what was changed on that day only. One with sets in it always stays
export function dayOn(plan, k, w, date) { const l = swapIn(plan, k, sessionOn(plan, k, date), w?.swap?.[k], 'day', id => doneSets(w?.ex?.[id]).length > 0); return inOrder(l, seat(w?.order?.[k], l)); }
export function withChanges(plan, { targets, order, swap } = {}) {
  const p = withTargets(plan, targets), all = { ...p, hand: targets, sessions: Object.fromEntries(Object.entries(p.sessions).map(([k, s]) => [k, { ...s, base: s.ex, kept: order?.[k], swap: swap?.[k] }])) };
  return { ...all, sessions: Object.fromEntries(Object.entries(all.sessions).map(([k, s]) => [k, { ...s, ex: sessionOn(all, k) }])) };
}
// What's wrong with a plan, in words, or '' when it can be used
export function mistake(p) {
  if (!p || typeof p !== 'object') return 'it is empty'; if (!p.sessions || !Object.keys(p.sessions).length) return 'there are no sessions';
  if (!Array.isArray(p.week) || p.week.length !== 7 || p.week.some(w => !w?.do)) return 'the week needs seven days';
  if (!order(p).length) return 'no day of the week has a session';
  for (const [k, s] of Object.entries(p.sessions)) {
    if (!s?.name || !(s.min > 0)) return `session ${k} needs a name and its minutes`; if (!Array.isArray(s.ex) || !s.ex.length) return `${s.name} has no exercises`; const ids = new Set(); if (!/^[\w-]+$/.test(k)) return `session ${k} needs a simple id`;
    for (const e of s.ex) { if (!e?.id || !e.name) return `an exercise in ${s.name} has no id or name`; if (!/^[\w-]+$/.test(e.id)) return `${e.name} needs a simple id`; if (ids.has(e.id)) return `${e.name} is in ${s.name} twice`; ids.add(e.id); if (!(e.sets > 0 && e.lo > 0 && e.hi >= e.lo)) return `${e.name} needs its sets and rep range`; if (!e.pin && !e.unit && !(e.step > 0)) return `${e.name} needs its step in kg`; if (e.next && !goodSets(e.next.sets)) return `the next target for ${e.name} is not readable`; }
  }
  return !Array.isArray(p.targets?.goal) || !(p.targets.weighIns > 0) ? 'the weight goal is missing' : '';
}

/* ---------- the calendar ---------- */
export const period = (plan, date, type) => (plan.periods ?? []).find(p => p.type === type && p.from <= date && date <= p.to) ?? null;
export const order = plan => plan.week.filter(w => plan.sessions[w.do]).map(w => w.do);
export const didLift = d => Object.values(d?.work?.ex ?? {}).some(e => doneSets(e).length);
export function lifted(days, before = '9999') {
  return Object.entries(days).filter(([d, x]) => d < before && x?.work?.plan && Object.values(x.work.ex ?? {}).some(e => doneSets(e).length)).map(([date, x]) => ({ date, plan: x.work.plan })).sort((a, b) => a.date < b.date ? 1 : -1);
}
// The next session in order after the last one, so a missed day moves the plan along instead of skipping it
export function upcoming(plan, days, date) {
  const o = order(plan), prev = lifted(days, date)[0];
  return { id: prev ? o[(o.indexOf(prev.plan) + 1) % o.length] : o[0], prev };
}

/* ---------- catching what usually goes wrong ---------- */
// A weight that doesn't fit the last time: a typing slip, or a jump bigger than one step
export function odd(ex, kg, prev) {
  if (kg == null || ex.unit || !prev?.sets?.length) return '';
  const was = working(prev.sets, ex.lo); if (!was) return '';
  if (kg > was * 1.8 || kg < was / 1.8) return `Is ${kg} kg right? Last time it was ${was}.`;
  const most = ex.pin || ex.extra ? Math.max(was * 1.12, was + 5) : was + ex.step;
  return kg > most + .01 ? `That’s ${round(kg - was, 2)} kg more than last time.${ex.extra ? '' : ` The plan is one ${ex.pin ? 'pin' : `step: ${round(was + ex.step, 2)}`}.`}` : '';
}
// Seconds to rest after a set: what you set yourself, then the plan's, then longer for low reps than for high ones
const goodRest = v => Number.isInteger(v) && v >= 15 && v <= 600;
export function restFor(ex, own) {
  if (goodRest(own?.[ex.id])) return own[ex.id]; if (goodRest(ex.rest)) return ex.rest;
  return ex.unit ? 60 : !(ex.hi > 0) ? 90 : ex.lo <= 6 ? 180 : ex.hi <= 10 ? 150 : ex.hi <= 12 ? 120 : ex.hi <= 15 ? 90 : 60;
}
export const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// Minutes left at your own pace. Until a few sets are in, the plan's pace counts.
export function minutesLeft(s, total, done, elapsed) {
  const own = s.min / s.ex.reduce((n, e) => n + e.sets, 0), rate = done >= 5 ? Math.min(own * 1.6, Math.max(own * .6, elapsed / done)) : own;
  return Math.round((total - done) * rate);
}

// Lifts that got worse twice in a row. Three or more in the last two weeks is a pattern, one is a bad day.
export function sliding(plan, days, date) {
  const from = shift(date, -14), out = [];
  for (const [k, s] of Object.entries(plan.sessions)) for (const ex of s.ex) {
    const h = history(days, ex.id, { session: k, before: shift(date, 1), variant: version(ex, days, k, shift(date, 1)) }).slice(0, 3);
    if (h.length === 3 && h[0].date >= from && compare(ex, h[0].sets, h[1].sets) === -1 && compare(ex, h[1].sets, h[2].sets) === -1 && !out.includes(ex.name)) out.push(ex.name);
  }
  return out;
}
// Now against about four weeks ago, for every exercise that has both
export function trend(plan, days, date) {
  const r = { up: [], same: [], down: [] };
  for (const [k, s] of Object.entries(plan.sessions)) for (const ex of s.ex) {
    const h = history(days, ex.id, { session: k, before: shift(date, 1), variant: version(ex, days, k, shift(date, 1)) }).filter(x => x.date >= shift(date, -42)), old = h.filter(x => x.date <= shift(h[0].date, -21))[0];
    if (old) r[['down', 'same', 'up'][compare(ex, h[0].sets, old.sets) + 1]].push(ex.name);
  }
  return r;
}

/* ---------- typed notes: "incline 32.5 10 10 9", one exercise a line ---------- */
const words = t => t.toLowerCase().replace(/dumbbells?/g, 'db').replace(/romanian deadlifts?/g, 'rdl').normalize('NFD').replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(w => w.length > 1 && !/^(kg|kgs|reps?|sets?|then|with|and|the|at|per|each|left|right|side)$/.test(w));
// 1 for the word itself or its plural, less for the start of it: "lat" is the lats before it is a lateral raise
const same = (a, b) => a === b || a === b + 's' || b === a + 's' ? 1 : a.length > 2 && b.startsWith(a) ? .4 : 0;
export function findExercise(list, text) {
  const w = words(text); if (!w.length) return null;
  const all = list.map(ex => words(`${ex.name} ${ex.aka ?? ''}`)), fit = (x, l) => Math.max(0, ...l.map(y => same(x, y))), rare = x => 1 / all.filter(l => fit(x, l)).length;
  const got = list.map((ex, i) => ({ ex, n: w.reduce((s, x) => s + (fit(x, all[i]) && fit(x, all[i]) * rare(x)), 0) })).sort((a, b) => b.n - a.n);
  return got.length && got[0].n > 0 && got[0].n > (got[1]?.n ?? 0) + .01 ? got[0].ex : got[0]?.n > 0 ? undefined : null;   // undefined: more than one fits
}
const N = '\\d+(?:\\.\\d+)?';
export function readSets(text, unit) {
  // 32,5 is a decimal in front of an ×, a kg or a space; 10,10,9 is a list
  let t = text.toLowerCase().replace(/[×*]/g, 'x').replace(/(^|[^\d,])(\d+),(\d{1,2})(?=\s*(?:kg|x)|\s+\d)/g, '$1$2.$3').replace(/\bthen\b|;/g, ' ').trim();
  const nums = s => (s.match(new RegExp(N, 'g')) ?? []).map(Number), ok = l => l.length && l.length < 13 && l.every(s => Number.isInteger(s.r) && s.r > 0 && s.r <= 300 && (s.kg ?? 0) < 1000) ? l : null;
  if (unit) return ok(nums(t).map(r => ({ kg: null, r })));
  const by = t.match(new RegExp(`^(\\d)\\s*x\\s*(\\d+)\\s*(?:reps?)?\\s*(?:@|at|x)\\s*(${N})\\s*(?:kg)?$`)) ?? t.match(new RegExp(`^(\\d)\\s*x\\s*(\\d+)\\s*(?:reps?)?\\s+(${N})\\s*kg$`));
  if (by) return ok(Array.from({ length: +by[1] }, () => ({ kg: +by[3], r: +by[2] })));
  const heads = [...t.matchAll(new RegExp(`(${N})\\s*(?:kg\\s*x|kg|x)`, 'g'))];
  if (heads.length) { if (heads[0].index > 0 && /\d/.test(t.slice(0, heads[0].index))) return null; return ok(heads.flatMap((h, i) => nums(t.slice(h.index + h[0].length, heads[i + 1]?.index)).map(r => ({ kg: +h[1], r })))); }
  const [kg, ...r] = nums(t); return ok(r.map(x => ({ kg, r: x })));
}
// An exercise that isn't in any session. The same name gives the same id, so it has a history too.
export const extra = name => ({ id: 'x-' + name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40), name: name[0].toUpperCase() + name.slice(1), sets: 3, lo: 8, hi: 12, extra: true });
// Anything in the log by its id: from this session, another one, or an extra
export function byId(plan, session, id, days = {}) {
  const s = plan.sessions[session], mine = [...s.ex, ...baseOf(s)].find(e => e.id === id); if (mine) return mine;
  const other = Object.values(plan.sessions).flatMap(x => [...x.ex, ...baseOf(x)]).find(e => e.id === id); if (other) return { ...other, guest: 'day' };
  const name = Object.values(days).map(d => d?.work?.ex?.[id]?.name).find(Boolean); return name ? { ...extra(name), id } : null;
}
// Never a guess: every word has to fit. undefined means "ask".
export function lookUp(plan, session, days, name) {
  const w = words(name), mine = plan.sessions[session].ex, own = new Set(mine.map(e => e.id)); if (!w.length) return undefined;
  const old = byId(plan, session, extra(name).id, days); if (old) return old;
  const of = e => words(`${e.name} ${e.aka ?? ''}`), here = findExercise(mine.filter(e => w.every(x => of(e).some(y => same(x, y)))), name); if (here !== null) return here;
  const others = new Map(Object.values(plan.sessions).flatMap(s => s.ex).filter(e => !own.has(e.id)).map(e => [e.id, e]));
  const there = findExercise([...others.values()].filter(e => (w.length > 1 || words(e.name).length === 1) && w.every(x => of(e).some(y => same(x, y) === 1))), name); if (there !== null) return there;
  return mine.some(e => w.some(x => of(e).some(y => same(x, y) === 1))) ? undefined : extra(name.replace(/[\s:,.\-]+$/, '').trim());
}
const FAILURE = /(?<=\d\s?(?:kg|reps?|s)?)\s*,?\s*\(?(?:to )?failure\)?\s*(?:[.,;:]\s*|$)/i;
export function readNotes(plan, session, days, text) {
  return text.split('\n').map(l => l.trim()).filter(l => /\d/.test(l)).map(line => {
    const at = line.search(/(?<![a-z])\d/i), ex = lookUp(plan, session, days, line.slice(0, at)), raw = line.slice(at), f = raw.match(FAILURE), tail = f ? `${raw.slice(0, f.index)} ${raw.slice(f.index + f[0].length)}` : raw, m = tail.match(/[a-z]{3,}(?<!then|reps|rep|sets)(?:\s.*)?$/i);
    const sets = ex && readSets(m ? tail.slice(0, m.index) : tail, ex.unit), hit = f && sets && readSets(raw.slice(0, f.index), ex.unit)?.length;
    if (hit) sets[hit - 1].fail = true;   // it belongs to the set it is written after
    return ex && sets ? { line, ex, sets, note: m ? m[0].trim() : '' } : { line, bad: ex ? 'The numbers aren’t clear' : 'Which exercise? Use its name below, or add it there first' };
  });
}

/* ---------- body weight ---------- */
export function weekWeight(days, mon) {
  const kg = Array.from({ length: 7 }, (_, i) => days[shift(mon, i)]?.kg).filter(n => n > 0);
  return { n: kg.length, avg: kg.length ? round(kg.reduce((a, b) => a + b) / kg.length, 2) : null };
}
export const latest = (days, before) => { const d = Object.keys(days).filter(x => x < before && days[x].kg > 0).sort().at(-1); return d ? { date: d, kg: days[d].kg } : null; };

/* ---------- BJJ ---------- */
export const KINDS = { class: 'Class', open: 'Open mat' }, kind = b => b?.kind === 'open' ? 'open' : 'class';
// The techniques of a day, always as copies. Anything else that got in there is left out
export const moves = b => (Array.isArray(b?.moves) ? b.moves : []).filter(x => typeof x?.m === 'string' && x.m.trim()).map(x => ({ m: x.m, cue: typeof x.cue === 'string' ? x.cue : '' }));
// Every technique logged, the latest first, with the cues of each day
export function moveLog(days) {
  const out = new Map();
  for (const date of Object.keys(days).filter(d => days[d].bjj?.done).sort().reverse()) for (const { m, cue } of moves(days[date].bjj)) out.set(m, [...(out.get(m) ?? []), { date, cue: cue.trim() }]);
  return [...out].map(([m, at]) => ({ m, at }));
}

/* ---------- text for Claude ---------- */
const named = v => v && v !== USUAL ? ` (${v})` : '';
export function dayText(plan, days, date, short) {
  const d = days[date] ?? {}, w = d.work, s = plan.sessions[w?.plan], out = [show(date, { weekday: 'long', day: 'numeric', month: 'long' })];
  if (d.kg) out.push(`Weight: ${d.kg} kg`);
  if (d.waist) out.push(`Waist: ${d.waist} cm`); if (d.arm) out.push(`Upper arm, flexed: ${d.arm} cm`);
  if (s && Object.values(w.ex ?? {}).some(x => doneSets(x).length)) {
    const ts = Object.values(w.ex).flatMap(x => doneSets(x).map(q => q.t ?? 0)), mins = w.from ? Math.round((Math.max(...ts) - w.from) / 6e4) : 0, left = [];
    out.push(`${s.name}${w.mode && w.mode !== 'full' ? `, ${MODES[w.mode].toLowerCase()}` : ''}${mins > 4 && mins < 240 ? `, ${mins} min` : ''}`);
    const list = dayOn(plan, w.plan, w, date), sw = w.swap?.[w.plan] ?? {}, out0 = sessionOn(plan, w.plan, date).filter(e => typeof sw[e.id] === 'string' && !list.some(x => x.id === e.id || x.slot === e.id));
    for (const x of list) { const l = w.ex[x.id], sets = doneSets(l); if (sets.length) out.push(`- ${x.name}${named(l.v)}${sw[x.slot] != null ? `, instead of ${x.instead}` : ''}: ${write(sets, x.unit)}${l.note ? `. ${l.note}` : ''}`); else left.push(x.name); }
    for (const [id, l] of Object.entries(w.ex)) { const x = !list.some(e => e.id === id) && doneSets(l).length && byId(plan, w.plan, id, days); if (x) out.push(`- Extra: ${x.name}${named(l.v)}: ${write(doneSets(l), x.unit)}${l.note ? `. ${l.note}` : ''}`); }
    if (left.length) out.push(`Not done: ${left.join(', ')}`); if (out0.length) out.push(`Taken out that day: ${out0.map(e => e.name).join(', ')}`);
  }
  if (d.off && out.length === 1 + !!d.kg + !!d.waist + !!d.arm && !d.bjj?.done) { const p = plan.week[dow(date)].do; out.push(`Didn’t train${plan.sessions[p] ? ' (a lifting day in the plan)' : p === 'bjj' ? ' (a BJJ day in the plan)' : ''}`); }
  if (d.bjj?.done) {
    out.push(`BJJ, ${KINDS[kind(d.bjj)].toLowerCase()}`, ...moves(d.bjj).map(x => `- ${x.m}${x.cue.trim() ? `. Cues: ${x.cue.trim()}` : ''}`));
    if (d.bjj.taught?.trim()) out.push(`${kind(d.bjj) === 'open' ? 'Worked on' : 'Learned'}: ${d.bjj.taught.trim()}`); if (d.bjj.stuck?.trim()) out.push(`Struggled with: ${d.bjj.stuck.trim()}`);
  }
  const food = F.eaten(d); if (food.length) out.push(`Food: ${F.sum(F.total(food))}`, ...(short ? [] : food.map(e => `- ${e.n}${e.b ? ` (${e.b})` : ''}: ${F.amount(e)}`)));
  if (d.note) out.push(d.note);
  return out.join('\n');
}
// Everything a new chat needs to know: four weeks of results and what comes next
export function brief(plan, days, date) {
  const from = shift(monday(date), -21), ds = Object.keys(days).filter(d => d >= from && d <= date).sort(), out = [`My training log, ${show(from, DM)} to ${show(date, DM)}`, '', 'Average weight per week'];
  for (let m = from; m <= date; m = shift(m, 7)) { const w = weekWeight(days, m); out.push(`- ${show(m, DM)}: ${w.avg ? `${w.avg} kg (${w.n} ${w.n === 1 ? 'weigh-in' : 'weigh-ins'})` : 'no weigh-ins'}`); }
  for (const d of ds) { const t = dayText(plan, days, d, true); if (t.includes('\n')) out.push('', t); }
  out.push('', 'Next targets');
  for (const [k, s] of Object.entries(plan.sessions)) out.push(`${s.name}: ${s.ex.map(x => { const v = version(x, days, k, shift(date, 1)), t = target(x, days, k, shift(date, 1), { variant: v }); return `${x.name} ${t.sets[0].kg == null && !x.unit ? (t.prev ? `one pin above ${working(t.prev.sets, x.lo)}` : 'weight to find') : write(t.sets, x.unit)}`; }).join('; ')}`);
  return out.join('\n');
}
// Which version to expect: the last one used, but never "other machine" by itself
export function version(ex, days, session, before) {
  if (!versions(ex)) return undefined; if (!ex.variants) return USUAL;
  return history(days, ex.id, { before }).filter(h => h.v && !isOther(h.v)).sort((a, b) => (b.plan === session) - (a.plan === session))[0]?.v ?? ex.next?.v ?? ex.variants[0];
}
export const DM = { day: 'numeric', month: 'short' };
export const MODES = { full: 'Full session', short: 'Short on time', shorter: 'Very short on time', ill: 'Tired or ill: one set fewer', deload: 'Deload' };

/* ---------- targets agreed in a chat, one exercise a line, under the session's name ---------- */
export function readTargets(plan, days, text) {
  let k = null; const out = [];
  for (const line of text.split('\n').map(l => l.replace(/^[\s*•#-]+|[*]+/g, '').trim()).filter(Boolean)) {
    const head = Object.entries(plan.sessions).find(([, s]) => line.toLowerCase().startsWith(s.name.toLowerCase())); if (head) k = head[0];
    const rest = head ? line.slice(head[1].name.length).replace(/^[\s:,.-]+/, '') : line; if (!/\d/.test(rest)) continue;
    const at = rest.search(/(?<![a-z])\d/i), name = rest.slice(0, at), fits = Object.keys(plan.sessions).filter(x => !k || x === k).map(x => [x, lookUp(plan, x, days, name)]).filter(([x, ex]) => ex && plan.sessions[x].ex.includes(ex));
    const sets = fits.length === 1 && readSets(rest.slice(at), fits[0][1].unit);
    out.push(fits.length > 1 ? { line, bad: 'It’s in more than one session. Put the session’s name on the line above' } : !fits.length ? { line, bad: 'Which exercise? Use its name from the plan' } : sets ? { line, k: fits[0][0], ex: fits[0][1], sets } : { line, bad: 'The numbers aren’t clear' });
  }
  return out;
}

/* ---------- talking to Claude ---------- */
const aims = g => { const l = g ? [...(g.k > 0 ? [`${g.k} kcal`] : []), ...F.KEYS.filter(k => g[k] > 0).map(k => `${F.NAMES[k].toLowerCase()} ${g[k]} g`)] : []; return l.length ? ` My daily targets: ${l.join(', ')}.` : ''; };
export function forChat(plan, days, date, open) {
  const s = plan.sessions, day = plan.week[dow(open.date)].do, now = (plan.periods ?? []).filter(p => p.to >= date);
  return `You are the coach inside my gym log. My plan and results are below.

How to answer
- Lead with the answer. Plain words, short sentences, usually under 120 words. No headings and no tables.
- Use only what is in the log or what I tell you. If something you need isn't there, say so and don't guess.
- Weights are in kg. Results on different machines can't be compared. In a deload the sets are fewer on purpose. All sets at the top of the range means one step up. A machine's next pin is only known if it is in the log. "(failure)" after a set means I took that set to failure. Without it, I didn't mark it.
- I also train BJJ. Those days list the techniques, with my own cues.
${Object.values(days).some(d => F.eaten(d).length) || Object.values(open.food ?? {}).some(Boolean) ? `- Food is what I logged that day. Carbs are without fibre. A day can be incomplete, so don't read a low total as eating little unless I say so.${aims(open.food)}\n` : ''}- If I mention pain, tell me to leave out what hurts, and to see a doctor or physio if it lasts or is sharp. Don't diagnose.

You can't change the log. You can suggest a block, and I tap to save it. Put it at the very end, one exercise a line, with the exercise names exactly as in the plan and the session's name on the first line. Leave out what doesn't change.
For new targets, when I ask for them or agree to them:
\`\`\`targets
${Object.values(s)[0].name}
${Object.values(s)[0].ex.slice(0, 2).map((e, i) => `${e.name} ${e.unit ? '30, 25' : i ? '40 x 10, then 45 x 8, 8' : '20 x 10, 10, 9'}`).join('\n')}
\`\`\`
For sets I tell you I have done, with only the numbers I gave, the same way but starting with \`\`\`log. They are saved on ${show(open.date, { weekday: 'long', day: 'numeric', month: 'long' })}, as ${s[open.k].name} unless you name another session. If I say the last set went to failure, end that line with: failure. If a weight or the reps are missing, ask me first.
For days I tell you I didn't train, a block starting with \`\`\`off, one date a line, like ${date}.

Today is ${show(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.${s[day] ? '' : ` On the day open in my log there is no lifting planned (${day === 'bjj' ? 'BJJ' : 'rest'}).`}

My plan
Week, Monday first: ${plan.week.map(w => s[w.do]?.name ?? (w.do === 'bjj' ? 'BJJ' : 'rest')).join(', ')}.
Goal weight: ${plan.targets.goal.join(' to ')} kg.${now.length ? ` ${now.map(p => `${p.type[0].toUpperCase() + p.type.slice(1)} from ${show(p.from, DM)} to ${show(p.to, DM)}.`).join(' ')}` : ''}
${Object.values(s).map(x => `${x.name}${x.min ? `, about ${x.min} min` : ''}${x.cue ? `. ${x.cue}` : ''}\n${x.ex.map(e => `- ${e.name}: ${e.sets} sets of ${e.lo}–${e.hi}${e.unit === 's' ? ' seconds' : ''}${e.per ? ` per ${e.per}` : ''}${e.pin ? ', machine' : e.step ? `, steps of ${e.step} kg` : ''}`).join('\n')}`).join('\n')}

${brief(plan, days, date)}`;
}
// The link to a chat or a project in Claude, and nothing else: it ends up behind a button
export function readRoom(text) {
  const m = text.match(/(?:^|\s|\/\/)claude\.ai\/(chat|project)\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?![\w-])/i); if (m) return { url: `https://claude.ai/${m[1].toLowerCase()}/${m[2].toLowerCase()}` };
  return { bad: /claude\.ai\/share\//i.test(text) ? 'That’s a link to a shared copy, which can’t be written in. Use the address of the chat itself: it starts with claude.ai/chat/.' : 'That isn’t a link to a Claude chat. It starts with claude.ai/chat/.' };
}
// What Claude wrote, and the blocks in it that can be saved. A block that isn't finished yet is left out of both
export function readAnswer(text) {
  const out = { say: '', targets: '', log: '', off: '' };
  out.say = text.replace(/```[ \t]*(targets|log|off)[ \t]*\n([\s\S]*?)(?:```|$)/gi, (all, k, body) => { if (all.trimEnd().endsWith('```') && all.trim().length > 3 + k.length) out[k.toLowerCase()] += (out[k.toLowerCase()] ? '\n' : '') + body.trim(); return ''; }).replace(/`{1,3}[a-z]*\s*$/i, '').trim();
  return out;
}
export const readOff = (text, days, date) => [...new Set(text.match(/\d{4}-\d\d-\d\d/g) ?? [])].filter(d => iso(day(d)) === d).map(d => d > date ? { d, bad: 'that day hasn’t come yet' } : didLift(days[d]) || days[d]?.bjj?.done ? { d, bad: 'training is logged on that day. Remove it there first' } : { d });
export function readLog(plan, days, text, k) {
  const lines = text.split('\n').map(l => l.replace(/^[\s*•#-]+|[*]+/g, '').trim()).filter(Boolean), head = Object.entries(plan.sessions).find(([, s]) => lines[0]?.replace(/[:.]$/, '').toLowerCase() === s.name.toLowerCase());
  if (head) k = head[0];
  return { k, got: readNotes(plan, k, days, lines.slice(head ? 1 : 0).join('\n')) };
}

/* ---------- moving the whole log to another place ---------- */
export const backup = S => JSON.stringify({ trainingLog: 1, plan: S.plan, days: S.days });
export function readBackup(text) {
  let d; try { d = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { return { bad: 'That isn’t a whole backup. Copy it again and paste all of it.' }; }
  if (d?.trainingLog !== 1 || !d.plan?.current) return { bad: 'That isn’t a backup of this log.' };
  const m = mistake(d.plan.current); if (m) return { bad: `The plan in it has a mistake: ${m}.` };
  const days = {}, n = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
  for (const [date, x] of Object.entries(d.days ?? {})) {
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !plain(x)) continue;
    const y = { ...x, kg: n(x.kg), waist: n(x.waist), arm: n(x.arm) };
    const w = v => typeof v === 'string' ? v : null; if (x.bjj != null) y.bjj = plain(x.bjj) ? { done: x.bjj.done === true, kind: kind(x.bjj), taught: w(x.bjj.taught), stuck: w(x.bjj.stuck), moves: moves(x.bjj) } : null; if (x.food != null) y.food = F.eaten(x);
    if (plain(x.work)) y.work = { ...x.work, ex: Object.fromEntries(Object.entries(x.work.ex ?? {}).filter(([id, e]) => /^[\w-]+$/.test(id) && (e === null || plain(e))).map(([id, e]) => [id, e && { ...e, ...(e.sets ? { sets: e.sets.map(s => ({ kg: n(s.kg), r: n(s.r) ?? 0, done: !!s.done, ...(n(s.t) ? { t: s.t } : {}), ...(s.fail === true ? { fail: true } : {}) })) } : {}) }])) };
    if (y.work?.plan && !d.plan.current.sessions[y.work.plan]) continue;
    days[date] = y;
  }
  return { plan: d.plan, days };
}

/* ---------- edits as small patches, so two devices don't overwrite each other ---------- */
const plain = v => v && typeof v === 'object' && !Array.isArray(v);
export function merge(a, b) { if (!plain(b)) return b; const o = plain(a) ? { ...a } : {}; for (const k in b) o[k] = merge(o[k], b[k]); return o; }
