// Moving in from another app, and taking everything out again.
import * as L from './logic.js';
import { find, invent, sets as write } from './text.js';
import { MOVES, COLOURS } from './moves.js';

const plain = v => v && typeof v === 'object' && !Array.isArray(v), n = v => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null), text = (v, max = 400) => (typeof v === 'string' ? v.slice(0, max) : '');
const okId = id => /^[\w-]{1,60}$/.test(id) && !['__proto__', 'constructor', 'prototype'].includes(id);
const cleanSets = l => (Array.isArray(l) ? l : []).filter(plain).map(s => ({ kg: n(s.kg), r: Math.round(n(s.r) ?? 0), ...(n(s.t) ? { t: s.t } : {}), ...(s.fail === true ? { fail: true } : {}) })).filter(s => s.r > 0);

/* ---------- this app's own backup ---------- */
export const backup = S => JSON.stringify({ topset: 1, saved: L.iso(new Date()), plan: S.plan, set: S.set ?? {}, targets: S.targets ?? {}, moves: S.moves ?? {}, days: S.days });
const cleanFood = l => (Array.isArray(l) ? l : []).filter(e => plain(e) && /^[bom]:.{1,90}$/.test(e.id) && text(e.n) && n(e.g) && [e.c, e.f, e.p, e.k].every(v => n(v) !== null)).slice(0, 99).map(e => ({ id: e.id, n: text(e.n, 80), ...(e.b ? { b: text(e.b, 40) } : {}), c: e.c, f: e.f, p: e.p, x: n(e.x), k: e.k, ...(Array.isArray(e.u) && text(e.u[0]) && n(e.u[1]) ? { u: [text(e.u[0], 20), e.u[1]] } : {}), ...(e.ml === true ? { ml: true } : {}), g: e.g, ...(n(e.t) ? { t: e.t } : {}) }));
function cleanDay(x, known) {
  const ate = cleanFood(x.food);
  const y = {}; for (const k of ['kg', 'waist', 'arm']) if (n(x[k])) y[k] = x[k];
  if (x.note) y.note = text(x.note, 4000); if (x.off === true) y.off = true; if (ate.length) y.food = ate;
  if (plain(x.class)) y.class = { taught: text(x.class.taught), stuck: text(x.class.stuck) };
  if (plain(x.s) && okId(String(x.s.day))) {
    const s = x.s, ex = {};
    for (const [id, e] of Object.entries(plain(s.ex) ? s.ex : {})) if (okId(id) && plain(e)) ex[id] = { sets: cleanSets(e.sets), ...(e.v ? { v: text(e.v, 40) } : {}), ...(e.note ? { note: text(e.note) } : {}), ...([1, 2].includes(e.pain) ? { pain: e.pain } : {}), ...(e.skip === true ? { skip: true } : {}) };
    y.s = { day: s.day, mode: s.mode in L.MODES ? s.mode : 'full', ex, ...(s.gym ? { gym: text(s.gym, 40) } : {}), ...(n(s.start) ? { start: s.start } : {}), ...(n(s.end) ? { end: s.end } : {}), ...(['easy', 'right', 'hard'].includes(s.feel) ? { feel: s.feel } : {}), ...(Array.isArray(s.order) ? { order: s.order.filter(i => okId(String(i))) } : {}) };
    for (const id of Object.keys(ex)) known.add(id);
  }
  return y;
}
const cleanDays = (days, known) => Object.fromEntries(Object.entries(plain(days) ? days : {}).filter(([d, x]) => L.isDate(d) && plain(x)).map(([d, x]) => [d, cleanDay(x, known)]).filter(([, x]) => Object.keys(x).length));
const cleanMove = m => ({ id: m.id, name: text(m.name, 60) || m.id, gear: ['bar', 'db', 'machine', 'cable', 'body', 'hold'].includes(m.gear) ? m.gear : 'machine', main: text(m.main, 20), also: Array.isArray(m.also) ? m.also.filter(x => typeof x === 'string').slice(0, 4) : [], pattern: text(m.pattern, 20), aka: Array.isArray(m.aka) ? m.aka.filter(x => typeof x === 'string').slice(0, 12) : [], ...(n(m.step) ? { step: m.step } : {}) });
const pos = v => typeof v === 'number' && v > 0 && v < 1000;
function cleanSet(s) {
  const o = {}; if (!plain(s)) return o;
  for (const k of ['bar', 'db', 'stack']) if (pos(s[k])) o[k] = s[k];
  if (Array.isArray(s.plates) && s.plates.some(pos)) o.plates = s.plates.filter(pos);
  if (typeof s.sound === 'boolean') o.sound = s.sound; if (Array.isArray(s.goal) && s.goal.length === 2 && s.goal.every(pos) && s.goal[0] <= s.goal[1]) o.goal = s.goal;
  if (Number.isInteger(s.weighIns) && s.weighIns > 0 && s.weighIns < 8) o.weighIns = s.weighIns; if (s.className) o.className = text(s.className, 30) || 'Class'; if (Array.isArray(s.gyms)) o.gyms = s.gyms.filter(g => typeof g === 'string' && g).map(g => g.slice(0, 40)).slice(0, 12);
  if (plain(s.food)) { const g = Object.fromEntries(['c', 'f', 'p', 'x'].filter(k => s.food[k] > 0 && s.food[k] < 2000).map(k => [k, s.food[k]])); if (Object.keys(g).length) o.food = g; }
  for (const k of ['rest', 'bars']) if (plain(s[k])) o[k] = Object.fromEntries(Object.entries(s[k]).filter(([id, v]) => okId(id) && pos(v)));
  return o;
}
function own(d) {
  const bad = L.mistake(d.plan); if (bad) return { bad: `The plan in this backup can’t be used: ${bad}.` };
  const known = new Set(), days = cleanDays(d.days, known), moves = Object.fromEntries(Object.entries(plain(d.moves) ? d.moves : {}).filter(([id, m]) => okId(id) && plain(m)).map(([id, m]) => [id, cleanMove({ ...m, id })]));
  const plan = { name: text(d.plan.name, 60) || 'My plan', week: d.plan.week.map(String), days: d.plan.days.map(x => ({ id: x.id, name: text(x.name, 60), colour: COLOURS.includes(x.colour) ? x.colour : 'red', ex: x.ex.map(e => ({ id: e.id, sets: e.sets, lo: e.lo, hi: e.hi, ...(pos(e.rest) ? { rest: e.rest } : {}), ...(e.cue ? { cue: text(e.cue) } : {}), ...(e.first ? { first: 1 } : {}) })) })), ...(Array.isArray(d.plan.deloads) ? { deloads: d.plan.deloads.filter(p => L.isDate(p?.from ?? '') && L.isDate(p?.to ?? '')).map(({ from, to }) => ({ from, to })) } : {}) };
  const targets = {}; for (const [k, t] of Object.entries(plain(d.targets) ? d.targets : {})) if (plan.days.some(x => x.id === k) && plain(t)) for (const [id, g] of Object.entries(t)) { const l = cleanSets(g?.sets); if (okId(id) && l.length && L.isDate(g.from ?? '')) (targets[k] ??= {})[id] = { from: g.from, sets: l, why: text(g.why, 200) }; }
  return { from: 'Topset', plan, days, moves, set: cleanSet(d.set), targets };
}

/* ---------- Gym log ---------- */
const PLURAL = { bodyweight: 'body' };
function gymlog(d) {
  const p = d.plan.current ?? d.plan, moves = {}, map = {}, kept = d.plan.targets ?? {}, order = d.plan.order ?? {};
  if (!plain(p?.sessions)) return { bad: 'There is no plan in this Gym log backup.' };
  // Its own id is kept for exercises the library doesn't have; the rest join the library, so muscles and swaps work
  const adopt = (id, e) => {
    if (map[id]) return map[id]; const f = find({ moves: {} }, e.name)?.m, gear = e.unit === 's' ? 'hold' : e.unit === 'reps' ? 'body' : null;
    const taken = f && Object.values(map).includes(f.id), fits = f && !taken && (gear ? f.gear === gear : f.gear !== 'hold' && f.gear !== 'body') && !(e.pin && ['bar', 'db'].includes(f.gear));
    // Your own name for it stays, and the library's name still finds it
    if (fits) { const step = e.step && !e.pin && e.step !== L.stepOf({ set: {} }, f) ? { step: e.step } : null, name = e.name !== f.name ? { name: text(e.name, 60), aka: [f.name, ...f.aka] } : null; if (step || name) moves[f.id] = { ...f, ...name, ...step }; return (map[id] = f.id); }
    const m = invent(e.name || id.replace(/^x-/, '').replace(/-/g, ' ')); if (gear) m.gear = PLURAL[gear] ?? gear; else if (e.pin && !['cable', 'machine'].includes(m.gear)) m.gear = 'machine'; else if (!e.pin && e.step && m.gear === 'machine') m.gear = f && ['bar', 'db'].includes(f.gear) ? f.gear : 'db';
    if (e.step && !e.pin) m.step = e.step; if (f && !m.main) Object.assign(m, { main: f.main, also: f.also, pattern: f.pattern }); while (moves[m.id]) m.id += '-2'; moves[m.id] = m; return (map[id] = m.id);
  };
  const days = Object.entries(p.sessions).filter(([k]) => okId(k)).map(([k, s], i) => ({ id: k, name: text(s.name, 60), colour: COLOURS.includes(s.colour) ? s.colour : COLOURS[i % COLOURS.length],
    ex: L.inOrder((s.ex ?? []).filter(e => okId(e?.id ?? '')), order[k]).map(e => ({ id: adopt(e.id, e), sets: e.sets, lo: e.lo, hi: e.hi, ...(e.rest ? { rest: e.rest } : {}), ...(e.cue ? { cue: text(e.cue) } : {}), ...(e.drop === 1 ? { first: 1 } : {}) })).filter((e, n, l) => l.findIndex(x => x.id === e.id) === n) }));
  const ids = new Set(days.map(x => x.id)), week = (p.week ?? []).map(w => (ids.has(w?.do) ? w.do : w?.do && w.do !== 'rest' ? 'class' : '-')), plan = { name: 'From Gym log', days, week, deloads: (p.periods ?? []).filter(x => x?.type === 'deload' && L.isDate(x.from ?? '') && L.isDate(x.to ?? '')).map(({ from, to }) => ({ from, to })) };
  const bad = L.mistake(plan); if (bad) return { bad: `The plan in it can’t be used: ${bad}.` };
  const machine = v => (!v || v === 'Usual' ? '' : v.replace(/^Other machine: /, '').slice(0, 40)), MODE = { deload: 'deload', ill: 'easy', short: 'short', shorter: 'short' }, out = {};
  for (const [date, x] of Object.entries(d.days ?? {})) {
    if (!L.isDate(date) || !plain(x)) continue; const y = {}, w = x.work;
    for (const k of ['kg', 'waist', 'arm']) if (n(x[k])) y[k] = x[k]; if (x.note) y.note = text(x.note, 4000); if (x.off) y.off = true;
    if (x.bjj?.done) y.class = { taught: text(x.bjj.taught), stuck: text(x.bjj.stuck) };
    if (plain(w) && ids.has(w.plan)) {
      const ex = {}; for (const [id, e] of Object.entries(w.ex ?? {})) { if (!okId(id) || !plain(e)) continue; const l = cleanSets((e.sets ?? []).filter(s => s?.done !== false)); if (!l.length) continue; const v = machine(e.v); ex[adopt(id, { name: e.name ?? id.replace(/^x-/, '').replace(/-/g, ' ') })] = { sets: l, ...(v ? { v } : {}), ...(e.note ? { note: text(e.note) } : {}) }; }
      if (Object.keys(ex).length) { const ts = Object.values(ex).flatMap(e => e.sets.map(s => s.t ?? 0)); y.s = { day: w.plan, mode: MODE[w.mode] ?? 'full', ex, ...(n(w.from) ? { start: w.from } : {}), end: n(w.end) || Math.max(...ts) || 1 }; }
    }
    if (Object.keys(y).length) out[date] = y;
  }
  // The last results written in the plan itself count as one session from before the log
  const first = Object.keys(out).sort()[0], old = {}; for (const s of Object.entries(p.sessions)) for (const e of s[1].ex ?? []) { const l = cleanSets(e?.last); if (l.length && map[e.id]) (old[s[0]] ??= {})[map[e.id]] = { sets: l }; }
  Object.entries(old).forEach(([k, ex], i) => { const date = L.add(first ?? L.iso(new Date()), -1 - i); out[date] ??= {}; out[date].s ??= { day: k, mode: 'full', ex, end: 1 }; });
  const targets = {}, put = (k, id, t) => { const l = cleanSets(t?.sets); if (l.length && L.isDate(t.from ?? '') && map[id]) (targets[k] ??= {})[map[id]] = { from: t.from, sets: l, why: text(t.why, 200) }; };
  for (const [k, s] of Object.entries(p.sessions)) for (const e of s.ex ?? []) { if (e?.next) put(k, e.id, e.next); if (kept[k]?.[e?.id]) put(k, e.id, kept[k][e.id]); }
  const g = p.targets?.goal, rest = Object.fromEntries(Object.entries(d.plan.rest ?? {}).filter(([id, v]) => map[id] && pos(v)).map(([id, v]) => [map[id], v]));
  return { from: 'Gym log', plan, moves, days: out, targets, set: cleanSet({ goal: g, weighIns: p.targets?.weighIns, rest, className: week.includes('class') || Object.values(out).some(x => x.class) ? 'BJJ' : 'Class' }) };
}

/* ---------- Strong and Hevy: CSV ---------- */
export function csv(t) {
  const head = t.slice(0, t.search(/\r?\n|$/)), sep = (head.match(/;/g) ?? []).length > (head.match(/,/g) ?? []).length ? ';' : ',', rows = [[]]; let cell = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === sep) { rows.at(-1).push(cell); cell = ''; } else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); } else cell += c; }
  rows.at(-1).push(cell); const names = rows.shift().map(x => x.trim().toLowerCase().replace(/^\ufeff/, '')); return rows.filter(r => r.length > 1).map(r => Object.fromEntries(names.map((k, i) => [k, r[i] ?? ''])));
}
const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function when(t) {   // "2025-03-01 18:04:11" or "1 Mar 2025, 18:04"
  let m = t.match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d?):(\d\d))?/); if (m) return new Date(+m[1], m[2] - 1, +m[3], +(m[4] ?? 12), +(m[5] ?? 0));
  m = t.match(/^(\d{1,2}) ([a-z]{3})[a-z]* (\d{4})(?:,? (\d\d?):(\d\d))?/i); const i = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1; return i < 0 ? null : new Date(+m[3], i, +m[1], +(m[4] ?? 12), +(m[5] ?? 0));
}
function table(t, S) {
  const rows = csv(t), hevy = rows[0] && 'exercise_title' in rows[0], strong = rows[0] && 'exercise name' in rows[0]; if (!hevy && !strong) return null;
  const lb = hevy ? 'weight_lbs' in rows[0] : /lb/i.test(rows[0]['weight unit'] ?? '') || 'weight (lbs)' in rows[0], moves = {}, map = {}, out = {}, names = {};
  const adopt = name => (map[name] ??= (() => { const f = find(S, name); if (f?.m) return f.m.id; const m = invent(name.replace(/\s*\((.*?)\)/, ' ($1)')); moves[m.id] = m; return m.id; })());
  for (const r of rows) {
    const d = when(hevy ? r.start_time : r.date); if (!d) continue; if (/^w$|warm/i.test((hevy ? r.set_type : r['set order']) ?? '') || /rest|note/i.test(r['set order'] ?? '')) continue;
    const kg = L.num(hevy ? r.weight_kg || r.weight_lbs : r.weight || r['weight (kg)'] || r['weight (lbs)']), secs = L.num(hevy ? r.duration_seconds : r.seconds), name = hevy ? r.exercise_title : r['exercise name']; if (!name) continue;
    const id = adopt(name), m = moves[id] ?? MOVES[id] ?? S.moves?.[id]; let reps = L.num(r.reps); if (!(reps > 0) && secs > 0) { reps = secs; if (moves[id]) moves[id].gear = 'hold'; } if (!(reps > 0)) continue;
    const date = L.iso(d), title = (hevy ? r.title : r['workout name']) || 'Workout', end = hevy ? when(r.end_time ?? '') : null; names[title] = (names[title] ?? 0) + 1;
    const s = (out[date] ??= { s: { day: title, mode: 'full', start: +d, end: end ? +end : +d + 36e5, ex: {} } }).s, e = (s.ex[id] ??= { sets: [] });
    e.sets.push({ kg: kg > 0 && L.weighted(m) ? L.round(lb ? kg * .45359237 : kg, 2) : null, r: Math.round(reps), ...(/fail/i.test(r.set_type ?? '') || /^f$/i.test(r['set order'] ?? '') ? { fail: true } : {}) });
    const note = text(hevy ? r.exercise_notes : r.notes); if (note && !e.note) e.note = note;
  }
  const count = Object.keys(out).length; if (!count) return { bad: 'There are no sets in that file.' };
  // A plan from what was really done: the workouts of the last ten weeks, as they were the last time
  const dates = Object.keys(out).sort(), recent = [...new Set(dates.filter(x => L.gap(x, dates.at(-1)) <= 70).reverse().map(x => out[x].s.day))].filter(k => dates.filter(x => out[x].s.day === k).length > 1 || dates.length < 4).slice(0, 6), ids = {};
  const days = recent.reverse().map((title, i) => { const date = dates.filter(x => out[x].s.day === title).at(-1); ids[title] = `d${i + 1}`; return { id: ids[title], name: title.slice(0, 60), colour: COLOURS[i % COLOURS.length], ex: Object.entries(out[date].s.ex).map(([id, e]) => { const hold = (moves[id] ?? MOVES[id] ?? S.moves?.[id])?.gear === 'hold', top = Math.max(...e.sets.map(s => s.r)), lo = hold ? Math.max(10, Math.round(top / 15) * 15 - 15) : top <= 6 ? 4 : top <= 8 ? 6 : top <= 12 ? 8 : top <= 15 ? 10 : 12; return { id, sets: Math.min(e.sets.length, 10), lo, hi: hold ? lo + 30 : lo <= 6 ? lo + 2 : lo + 4 }; }) }; });
  for (const x of Object.values(out)) x.s.day = ids[x.s.day] ?? 'old';
  const spread = { 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] }, week = Array(7).fill('-'); (spread[days.length] ?? []).forEach((at, i) => { week[at] = days[i].id; });
  return { from: hevy ? 'Hevy' : 'Strong', plan: days.length ? { name: `From ${hevy ? 'Hevy' : 'Strong'}`, days, week } : null, moves, days: out, set: {}, targets: {}, unsure: !hevy && !('weight unit' in rows[0]) && !('weight (lbs)' in rows[0]) && !('weight (kg)' in rows[0]) ? 'This file doesn’t say its unit. The weights are taken as kg.' : '' };
}

// Anything that is dropped in: works out what it is and returns { from, plan, days, … } or { bad }
export function read(t, S = {}) {
  const s = String(t ?? '').trim(); if (!s) return { bad: 'There’s nothing in it.' };
  if (/^\ufeff?"?(date|title)"?[,;]/i.test(s)) { const r = table(s, S); if (r) return r; }
  let d; try { d = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); } catch { return { bad: 'That isn’t a whole backup. Copy or choose it again, all of it.' }; }
  if (d?.topset === 1) return own(d); if (d?.trainingLog === 1 && plain(d.plan)) return gymlog(d); if (plain(d?.plan?.current) && plain(d.days)) return gymlog(d);
  return { bad: 'I don’t know this file. I can read backups from Topset and Gym log, and the CSV exports of Strong and Hevy.' };
}
// Days that are already here stay as they are: an import fills gaps
export function join(S, got, { keepPlan = false } = {}) {
  return { plan: keepPlan || !got.plan ? S.plan : got.plan, set: { ...got.set, ...S.set }, targets: keepPlan ? S.targets ?? {} : got.targets ?? {}, moves: { ...got.moves, ...S.moves }, days: { ...got.days, ...S.days } };
}
// Every set in a spreadsheet, for anyone who wants their data elsewhere
export function toCsv(S) {
  const q = v => { const t = String(v ?? ''); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : /^[=+@-]/.test(t) && !/^-?\d/.test(t) ? `'${t}` : t; }, out = [['date', 'session', 'exercise', 'machine', 'set', 'weight_kg', 'reps', 'seconds', 'failure', 'note']];
  for (const s of L.sessions(S).reverse()) for (const [id, e] of Object.entries(s.ex)) { const m = L.moveOf(S, id); L.setsOf(e).forEach((x, i) => out.push([s.date, L.dayOf(S, s.day)?.name ?? '', m.name, e.v ?? '', i + 1, x.kg ?? '', L.timed(m) ? '' : x.r, L.timed(m) ? x.r : '', x.fail ? 'yes' : '', i ? '' : e.note ?? ''])); }
  return out.map(r => r.map(q).join(',')).join('\n');
}
export { write };
