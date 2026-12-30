// Words in, words out: typed sessions, pasted plans, what Claude reads and what it answers.
import * as L from './logic.js';
import * as F from './foods.js';
import { MOVES, COLOURS } from './moves.js';

/* ---------- writing ---------- */
// "60 × 10, 9, then 55 × 10"
export function sets(list, m) {
  const runs = []; if (!list?.length) return '';
  if (L.timed(m)) return list.map(s => `${s.r} s${s.kg ? ` with ${s.kg} kg` : ''}${s.fail ? ' (failure)' : ''}`).join(', ');
  for (const s of list) { const kg = s.kg || null, r = s.r + (s.fail ? ' (failure)' : ''), last = runs.at(-1); if (last && last.kg === kg) last.r.push(r); else runs.push({ kg, r: [r] }); }
  return runs.map(x => `${x.kg ? `${x.kg} × ` : ''}${x.r.join(', ')}`).join(', then ');
}
export const target = (sug, m) => (sug.sets[0].kg == null && L.weighted(m) && m.gear !== 'body' ? `find a weight for ${sug.sets[0].r}` : sets(sug.sets, m));
export const range = (x, m) => `${x.lo}${x.hi > x.lo ? `–${x.hi}` : ''}${L.timed(m) ? ' s' : ''}`;
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export function dayText(S, date) {
  const d = S.days[date] ?? {}, s = d.s, out = [L.show(date, { weekday: 'long', day: 'numeric', month: 'long' })];
  if (d.kg) out.push(`Weight: ${d.kg} kg`); if (d.waist) out.push(`Waist: ${d.waist} cm`); if (d.arm) out.push(`Upper arm, flexed: ${d.arm} cm`);
  if (L.trained(d)) {
    const plan = L.dayOf(S, s.day), mins = s.start && s.end ? Math.round((s.end - s.start) / 6e4) : 0;
    out.push(`${plan?.name ?? 'Session'}${s.mode && s.mode !== 'full' ? `, ${L.MODES[s.mode].toLowerCase()}` : ''}${s.gym ? `, at ${s.gym}` : ''}${mins > 4 && mins < 300 ? `, ${mins} min` : ''}${s.feel ? `, felt ${s.feel}` : ''}`);
    const ids = L.inOrder([...new Set([...(plan?.ex.map(x => x.id) ?? []), ...Object.keys(s.ex)])], s.order, x => x), not = [];
    for (const id of ids) {
      const e = s.ex[id], l = L.setsOf(e), m = L.moveOf(S, id), pain = e?.pain === 2 ? 'Stopped: it hurt' : e?.pain ? 'Hurt a little' : '';
      if (l.length || pain) out.push(`- ${m.name}${e.v ? ` (${e.v})` : ''}: ${[sets(l, m), pain, e.note].filter(Boolean).join('. ')}`); else not.push(m.name);
    }
    if (not.length) out.push(`Not done: ${not.join(', ')}`);
  } else if (d.off) out.push('Didn’t train');
  if (d.class) out.push(`${L.settings(S).className}${d.class.taught ? `. Covered: ${d.class.taught}` : ''}${d.class.stuck ? `. Struggled with: ${d.class.stuck}` : ''}`);
  if (d.food?.length) { const t = F.total(d.food); out.push(`Ate: ${F.KEYS.map(k => `${F.NAMES[k].toLowerCase()} ${Math.round(t[k])} g`).join(', ')}, ${Math.round(t.k)} kcal${t.unknown ? ` (fibre unknown for ${plural(t.unknown, 'food')})` : ''}`); }
  if (d.note) out.push(d.note);
  return out.join('\n');
}
// The same session in the way Gym log reads it, for anyone running both next to each other
export const plainSession = (S, date) => { const s = S.days[date]?.s; return s ? L.inOrder(Object.keys(s.ex), s.order, x => x).filter(id => L.setsOf(s.ex[id]).length).map(id => { const m = L.moveOf(S, id); return `${m.name} ${sets(L.setsOf(s.ex[id]), m).replace(/×/g, 'x').replace(/, then /g, ' then ').replace(/ \(failure\)(?=.*\(failure\))/g, '')}`; }).join('\n') : ''; };
const slotText = (S, x) => { const m = L.moveOf(S, x.id); return `${m.name} ${x.sets} x ${x.lo}${x.hi > x.lo ? `-${x.hi}` : ''}${L.timed(m) ? ' s' : ''}`; };
export const planText = S => S.plan.days.map(d => [d.name, ...d.ex.map(x => slotText(S, x))].join('\n')).join('\n\n');
// Four weeks of results, the plan, and what the app would do next
export function brief(S, today) {
  const from = L.add(L.monday(today), -21), set = L.settings(S), w = L.weights(S).slice(-4), t = L.trend(S, today), out = [`My training log, ${L.show(from)} to ${L.show(today)}`];
  out.push('', `Plan: ${S.plan.name}. Week: ${S.plan.week.map((x, i) => `${WEEK[i]} ${L.dayOf(S, x)?.name ?? (x === 'class' ? set.className : 'rest')}`).join(', ')}.`, '', planText(S));
  if (set.goal) out.push('', `Goal weight: ${set.goal[0]} to ${set.goal[1]} kg`);
  if (set.food) out.push('', `Daily food targets: ${F.KEYS.filter(k => set.food[k]).map(k => `${F.NAMES[k].toLowerCase()} ${set.food[k]} g`).join(', ')}`);
  if (w.length) out.push('', 'Average weight per week', ...w.map(x => `- week of ${L.show(x.m)}: ${x.avg} kg (${plural(x.n, 'weigh-in')})`), ...(t ? [`Trend: ${t.rate > 0 ? '+' : ''}${t.rate} kg a week`] : []));
  for (const d of Object.keys(S.days).filter(x => x >= from && x <= today).sort()) { const x = dayText(S, d); if (x.includes('\n')) out.push('', x); }
  out.push('', 'Next targets');
  for (const d of S.plan.days) { out.push(d.name); for (const x of d.ex) { const m = L.moveOf(S, x.id), v = L.versionOf(S, m, null, '9999'), g = L.suggest(S, x, d.id, L.add(today, 1), { v }); out.push(`- ${m.name}${v ? ` (${v})` : ''}: ${target(g, m)}. ${g.why}`); } }
  return out.join('\n');
}
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/* ---------- finding an exercise by what someone typed ---------- */
const SAME = { db: 'dumbbell', dbs: 'dumbbell', dumbbells: 'dumbbell', bb: 'barbell', bar: 'barbell', bicep: 'biceps', tricep: 'triceps', delts: 'delt', extensions: 'extension', ext: 'extension', pullup: 'pull up', pullups: 'pull up', chinup: 'chin up', chinups: 'chin up', pushups: 'push up', pushup: 'push up', pulldowns: 'pulldown', romanian: 'rdl', ohp: 'overhead press', facepull: 'face pull', facepulls: 'face pull', bodyweight: '', body: '', assisted: 'assisted' };
const words = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, ' ').trim().split(' ').map(w => SAME[w] ?? w).join(' ').split(' ').filter(w => w && !/^(kg|kgs|reps?|sets?|the|with|and|on|a|of|at|per|each)$/.test(w));
const one = w => (w === 'ups' ? 'up' : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && w !== 'biceps' && w !== 'triceps' && w !== 'abs' ? w.slice(0, -1) : w);
const GEARS = { bar: 'barbell', db: 'dumbbell', machine: 'machine', cable: 'cable', body: '', hold: '' };
// { m } when one fits best, { many } when it could be several, null when nothing does
export function find(S, text, first = []) {
  const q = words(text).map(one); if (!q.length) return null;
  const key = q.slice().sort().join(' '), got = [];
  for (const m of L.allMoves(S)) {
    const name = words(m.name).map(one), aka = (m.aka ?? []).map(x => words(x).map(one)), pool = [...name, ...aka.flat(), GEARS[m.gear] ?? ''], sorted = l => l.filter(Boolean).sort().join(' ');
    if ([name, ...aka].some(x => sorted([...x]) === key || (GEARS[m.gear] && sorted([...x, GEARS[m.gear]]) === key))) { got.push({ m, score: (sorted([...name]) === key ? 100 : 90) + (first.includes(m.id) ? 15 : 0) }); continue; }
    let n = 0; for (const w of q) { const hit = pool.includes(w) ? 1 : w.length > 2 && pool.some(p => p.startsWith(w)) ? .7 : 0; if (!hit) { n = -1; break; } n += hit; }
    // The more of the exercise's own name is said, the better it fits; one from today's session wins a draw
    if (n > 0) got.push({ m, score: n / q.length * 10 + 10 * name.filter(w => q.some(x => w.startsWith(x))).length / name.length + (first.includes(m.id) ? 12 : 0) });
  }
  got.sort((a, b) => b.score - a.score); if (!got.length) return null;
  return got.length === 1 || got[0].score > got[1].score + .5 ? { m: got[0].m } : { many: got.filter(x => x.score > got[0].score - .5).slice(0, 4).map(x => x.m) };
}
export const search = (S, text) => { const q = words(text).map(one); return L.allMoves(S).filter(m => { const p = [...words(m.name), ...(m.aka ?? []).flatMap(words), ...words(m.main), GEARS[m.gear]].map(one); return q.every(w => p.some(x => x.startsWith(w))); }); };
// A name that isn't in the library becomes an exercise of your own, with a fair guess at what it works
const GUESS = [[/leg curl|hamstring/, 'hamstrings', 'knee flexion'], [/calf|calves/, 'calves', 'calf'], [/leg ext|quad/, 'quads', 'knee extension'], [/squat|leg press|lunge|step.?up/, 'quads', 'squat', 'glutes'], [/deadlift|rdl|good morning/, 'hamstrings', 'hinge', 'glutes'], [/glute|hip thrust|abduct/, 'glutes', 'thrust'], [/adduct/, 'adductors', 'adduction'], [/lateral|side raise/, 'side delts', 'lateral'], [/rear delt|reverse fly|face pull/, 'rear delts', 'rear'], [/tricep|pushdown|skull/, 'triceps', 'triceps'], [/curl/, 'biceps', 'curl'], [/pull.?down|pull.?up|chin.?up|lat /, 'lats', 'pulldown', 'biceps'], [/row/, 'upper back', 'row', 'lats,biceps'], [/shoulder|overhead press|military/, 'front delts', 'overhead', 'triceps'], [/fly|flye|pec/, 'chest', 'fly'], [/bench|chest|push.?up|dip/, 'chest', 'press', 'triceps'], [/crunch|ab |abs|sit.?up|plank|leg raise/, 'abs', 'abs'], [/shrug|trap/, 'upper back', 'shrug'], [/wrist|grip|hang/, 'forearms', 'grip']];
export function invent(name, more = {}) {
  const t = name.replace(/\s+/g, ' ').trim().slice(0, 60), low = t.toLowerCase(), g = GUESS.find(([r]) => r.test(low + ' ')) ?? [];
  const gear = /plank|hang\b|hold|wall sit/.test(low) ? 'hold' : /dumbbell|\bdb\b|kettlebell/.test(low) ? 'db' : /barbell|\bbar\b|\bez\b/.test(low) ? 'bar' : /cable|rope/.test(low) ? 'cable' : /bodyweight|push.?up|pull.?up|chin.?up|sit.?up|\bdips?\b/.test(low) ? 'body' : 'machine';
  return { id: 'x-' + (low.normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'move'), name: t[0].toUpperCase() + t.slice(1), gear, main: g[1] ?? '', also: g[3]?.split(',') ?? [], pattern: g[2] ?? '', ...more };
}

/* ---------- reading numbers ---------- */
const N = '\\d+(?:\\.\\d+)?', good = l => (l.length && l.length < 16 && l.every(s => Number.isInteger(s.r) && s.r > 0 && s.r <= 600 && (s.kg ?? 0) < 1000) ? l : null);
// "60 10 10 9", "60 x 10, 9 then 55 x 10", "3x10 @ 60", "3 x 10 x 60 kg", and seconds for holds
export function readSets(text, hold) {
  const t = text.toLowerCase().replace(/[×*]/g, 'x').replace(/(^|[^\d,])(\d+),(\d{1,2})(?=\s*(?:kg|x)|\s+\d)/g, '$1$2.$3').replace(/\bthen\b|;/g, ' ').trim(), all = s => (s.match(new RegExp(N, 'g')) ?? []).map(Number);
  if (hold) return good(all(t.replace(/(\d+):(\d\d)/g, (_, m, s) => String(m * 60 + +s))).map(r => ({ kg: null, r })));
  const by = t.match(new RegExp(`^(\\d)\\s*(?:sets?)?\\s*x\\s*(\\d+)\\s*(?:reps?)?\\s*(?:@|at|x)\\s*(${N})\\s*(?:kg)?$`)) ?? t.match(new RegExp(`^(\\d)\\s*x\\s*(\\d+)\\s*(?:reps?)?\\s+(${N})\\s*kg$`));
  if (by) return good(Array.from({ length: +by[1] }, () => ({ kg: +by[3], r: +by[2] })));
  const heads = [...t.matchAll(new RegExp(`(${N})\\s*(?:kg\\s*x|kg|x)`, 'g'))];
  if (heads.length) { if (/\d/.test(t.slice(0, heads[0].index))) return null; return good(heads.flatMap((h, i) => all(t.slice(h.index + h[0].length, heads[i + 1]?.index)).map(r => ({ kg: +h[1], r })))); }
  // "50 12 11, then 45 10": after "then" comes a new weight, unless it's one number, which is one more set
  let kg; const out = []; text.toLowerCase().split(/\bthen\b|;/).forEach(part => { const l = all(part.replace(/(^|[^\d,])(\d+),(\d{1,2})(?=\s*kg|\s+\d)/g, '$1$2.$3')); if (kg === undefined || l.length > 1) kg = l.shift(); out.push(...l.map(r => ({ kg, r }))); });
  return good(out);
}
const FAIL = /\s*,?\s*\(?(?:to )?failure\)?/i;
const header = (S, l) => { const t = l.replace(/[:#*]/g, ' ').trim().toLowerCase(); return S.plan.days.find(d => d.name.toLowerCase() === t) ?? null; };
// One exercise a line, under a session's name if there is one. Nothing is guessed: a line that isn't clear says so
export function readLines(S, text, dayId) {
  let d = dayId; const out = [];
  for (const raw of text.split('\n')) {
    let line = raw.replace(/^\s*[-•*]\s*/, '').replace(/\*\*/g, '').trim(); if (!line) continue;
    const h = header(S, line); if (h) { d = h.id; continue; }
    const front = S.plan.days.find(x => line.toLowerCase().startsWith(x.name.toLowerCase() + ':')); if (front) { d = front.id; line = line.slice(front.name.length + 1).trim(); }
    if (!/\d/.test(line)) continue;
    const cut = line.search(/(?<![a-z])\d/i), name = line.slice(0, cut).replace(/[\s:,.\-–]+$/, ''), ids = L.dayOf(S, d)?.ex.map(x => x.id) ?? [], f = find(S, name, ids);
    if (!name || !f) { out.push({ line, day: d, bad: name ? 'Not an exercise I know. Add it first, or check the spelling' : 'Which exercise?', name }); continue; }
    if (f.many) { out.push({ line, day: d, bad: `Which one: ${f.many.map(m => m.name).join(' or ')}?` }); continue; }
    let rest = line.slice(cut); const fail = rest.match(FAIL), upTo = fail ? rest.slice(0, fail.index) : ''; if (fail) rest = upTo + rest.slice(fail.index + fail[0].length);
    const note = rest.match(/[a-z]{3,}(?<!then|reps|rep|sets|sec|secs)(?:\s.*)?$/i), body = note ? rest.slice(0, note.index) : rest;
    const kgless = f.m.gear === 'body' && !/x|kg|@/i.test(body), l = kgless ? readSets(body, true) : readSets(body, L.timed(f.m)); if (!l) { out.push({ line, day: d, bad: 'The numbers aren’t clear. Try “60 x 10, 10, 9”' }); continue; }
    if (fail) { const n = (kgless ? readSets(upTo, true) : readSets(upTo, L.timed(f.m)))?.length; if (n) l[n - 1].fail = true; }
    out.push({ line, day: d, m: f.m, sets: l, note: note ? note[0].trim() : '' });
  }
  return out;
}

/* ---------- a whole plan from plain text ---------- */
const SPREAD = { 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };
const LINE = /^(.*?[a-z)].*?)[\s:,\-–]+(\d{1,2})\s*(?:sets?)?\s*(?:x|×|of|\*)\s*(\d{1,3})(?:\s*(?:-|–|to)\s*(\d{1,3}))?\s*(s|sec|secs|seconds|min)?\b/i;
export function readPlan(S, text) {
  const days = [], moves = {}, unsure = []; let d = null, last = '';
  for (const raw of text.split('\n')) {
    const line = raw.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').replace(/\*\*|^#+\s*/g, '').trim(); if (!line) continue;
    const e = line.match(LINE);
    if (!e) { last = line.replace(/:$/, '').trim(); if (/[a-z]/i.test(last) && last.length < 50) d = null; continue; }
    if (!d) { const name = last || `Day ${days.length + 1}`; d = { id: `d${days.length + 1}`, name, colour: COLOURS[days.length % COLOURS.length], ex: [] }; days.push(d); last = ''; }
    const [, name, n, lo, hi, unit] = e, k = /min/i.test(unit ?? '') ? 60 : 1, f = find({ ...S, moves: { ...S.moves, ...moves } }, name); let m = f?.m ?? f?.many?.[0];
    if (!m) { m = invent(name); if (unit) m.gear = 'hold'; moves[m.id] = m; unsure.push({ name: m.name, now: 'New exercise' }); } else if (f.many) unsure.push({ name, now: m.name });
    if (!d.ex.some(x => x.id === m.id)) d.ex.push({ id: m.id, sets: Math.min(+n, 20), lo: +lo * k, hi: Math.max(+lo, +(hi ?? lo)) * k });
  }
  if (!days.length) return { bad: 'I need a session’s name, then lines like “Bench press 3 x 8-10”.' };
  const week = Array(7).fill('-'), named = days.map(x => WEEK.findIndex(w => new RegExp(`\\b${w}[a-z]*\\b`, 'i').test(x.name)));
  if (named.every(i => i >= 0) && new Set(named).size === days.length) days.forEach((x, i) => { week[named[i]] = x.id; });
  else (SPREAD[Math.min(days.length, 7)]).forEach((at, i) => { week[at] = days[i].id; });
  const plan = { name: days.length === 1 ? days[0].name : `${days.length}-day plan`, days: days.slice(0, 14), week }, bad = L.mistake(plan); return bad ? { bad: `That can’t be used: ${bad}.` } : { plan, moves, unsure };
}

/* ---------- Claude ---------- */
export function rules(S, today) {
  const set = L.settings(S);
  return `You coach one person through their gym log app, Topset. Today is ${L.show(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.

Answer in plain text, short and direct: what the log shows, what to do next, and why. Use the numbers in the log and never make any up. If something isn't in the log, say so. Weights are in kg; dumbbell weights are for one dumbbell. For pain that is sharp, or lasts, tell them to see a doctor or physio.

How the app works: each exercise has a rep range. Once every set reaches the top of the range, the weight goes up one step (bar ${2 * Math.min(...set.plates)} kg, dumbbells ${set.db} kg, machines one pin) and the reps start at the bottom again. A result only counts against the same session and the same machine.

When you suggest something they can save, add it once at the end as one of these blocks. The app shows it with a Save button, so don't repeat it in your text. Use the exercise names from the log exactly.

New targets for a session:
\`\`\`targets
${S.plan.days[0].name}
${(x => { const m = L.moveOf(S, x.id); return `${m.name}: ${L.weighted(m) ? '50 x ' : ''}${Array(x.sets).fill(`${x.lo}${L.timed(m) ? ' s' : ''}`).join(', ')}`; })(S.plan.days[0].ex[0])}
\`\`\`

Sets they tell you they did, with the date first:
\`\`\`log
${today}
${S.plan.days[0].name}
${L.moveOf(S, S.plan.days[0].ex[0].id).name}: ${L.timed(L.moveOf(S, S.plan.days[0].ex[0].id)) ? '30 s, 30 s' : '50 x 10, 10, 9'}
\`\`\`

A new plan, only if they ask to change the plan. Always give all of it:
\`\`\`plan
Upper A
Bench press 3 x 6-8
Plank 2 x 30-60 s
\`\`\`

The log:

${brief(S, today)}`;
}
const BLOCK = /```(targets|log|plan)[^\n]*\n([\s\S]*?)(?:```|$)/g;
// Splits an answer into what to read and what can be saved. A block that is still being written stays hidden
export function readAnswer(text) {
  const out = { say: '', targets: '', log: '', plan: '' }; for (const [, k, body] of text.matchAll(BLOCK)) if (text.includes('```', text.indexOf(body) + body.length)) out[k] = [out[k], body.trim()].filter(Boolean).join('\n');
  out.say = text.replace(BLOCK, '').replace(/`{1,3}[a-z]*\s*$/, '').trim(); return out;
}
// A log block starts with its date. Without one it is today
export function readLog(S, text, today) {
  const l = text.split('\n'), date = l[0]?.trim(); const has = L.isDate(date), k = has && date <= today ? date : today, own = S.days[k]?.s, dayId = L.trained(S.days[k]) ? own.day : L.upcoming(S, k);
  const items = readLines(S, (has ? l.slice(1) : l).join('\n'), dayId), said = l.map(x => header(S, x)).find(Boolean)?.id;
  return { date: k, future: has && date > today, day: L.trained(S.days[k]) ? own.day : said ?? items.find(x => x.m)?.day ?? dayId, items };
}
// Only links into Claude itself are kept: a chat or a project
export function readRoom(text) {
  const t = String(text ?? '').trim(); if (!t) return '';
  try { const u = new URL(/^https?:/.test(t) ? t : 'https://' + t); return u.protocol === 'https:' && u.hostname === 'claude.ai' && /^\/(chat|project)\/[\w-]+/.test(u.pathname) ? `https://claude.ai${u.pathname.match(/^\/(?:chat|project)\/[\w-]+/)[0]}` : null; } catch { return null; }
}
export { MOVES };
