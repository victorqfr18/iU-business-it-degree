// The training screen: the day before you start, one set at a time while you train, and what came out of it.
import { L, T, S, ui, set, D, esc, move, item, items, active, current, ahead, dayId, modeOf, gymOf, planned, colour, isToday, today, sessionOf, saveDay, saveSession, saveEntry, say, store, openSheet, closeSheet, go, icon, chips, stepper, hooks, $ } from './state.js';
import * as draw from './draw.js';
import { weekText } from './progress.js';

const kg = n => `${L.round(n)} kg`, ARROW = { up: 'Up', down: 'Lighter', first: 'New', given: 'Set by you' };
const weekdays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/* ---------- the top: this week ---------- */
function week() {
  const mon = L.monday(ui.date), next = new Map(L.ahead(S, today(), 14).map(x => [x.date, x]));
  return `<div class="week"><button data-do="week" data-n="-7" id="wk-l" aria-label="Week before">${icon('left')}</button><ol>${weekdays.map((w, i) => {
    const d = L.add(mon, i), s = D(d).s, did = L.trained(D(d)), plan = next.get(d), c = did ? L.dayOf(S, s.day)?.colour ?? 'black' : plan?.day ? L.dayOf(S, plan.day).colour : '', what = did ? 'trained' : plan?.day && d >= today() ? L.dayOf(S, plan.day).name : D(d).class ? set().className : 'no session';
    return `<li><button data-do="date" data-d="${d}" id="d-${d}" ${d > today() ? 'disabled' : ''} ${d === ui.date ? 'aria-current="date"' : ''} aria-label="${L.show(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${esc(what)}"><small>${w}</small><b>${L.day(d).getDate()}</b><i class="${did ? 'did' : d >= today() && plan?.day ? 'due' : ''} ${D(d).class ? 'class' : ''}" ${c ? `data-c="${c}"` : ''}></i></button></li>`;
  }).join('')}</ol><button data-do="week" data-n="7" id="wk-r" aria-label="Week after" ${L.add(mon, 7) > today() ? 'disabled' : ''}>${icon('right')}</button></div>`;
}
export function picture(m, w) {
  if (m.gear === 'bar') { const b = L.barOf(S, m); return draw.bar(L.plates(w ?? b, b, set().plates).each, w ?? b); }
  if (m.gear === 'db') return draw.dumbbell(w); if (m.gear === 'body') return draw.body(w); if (m.gear === 'hold') return '';
  return draw.stack(w, L.stepOf(S, m), [...new Set(L.history(S, m.id, { deload: true }).flatMap(h => h.sets.map(s => s.kg)))]);
}
export function load(m, w) {
  if (m.gear !== 'bar' || w == null) return m.gear === 'db' ? 'Each hand' : ''; const b = L.barOf(S, m), p = L.plates(w, b, set().plates);
  return p.light ? `The bar alone is ${kg(b)}` : p.left > .001 ? `${kg(p.left * 2)} can’t be made with your plates` : p.each.length ? `${p.each.join(' + ')} on each side` : `Just the bar, ${kg(b)}`;
}

/* ---------- before ---------- */
const facts = list => { const sets = list.reduce((n, x) => n + x.n, 0); return `${T.plural(list.filter(x => x.n).length, 'exercise')}, ${sets} sets, about ${Math.round(L.minutes(S, list) / 5) * 5} min`; };
const row = x => `<li class="ex ${x.n ? '' : 'out'}" id="x-${x.id}"><button data-do="peek" data-id="${x.id}"><b>${esc(x.m.name)}</b><span>${x.n ? esc(T.target(x.sug, x.m)) : 'Left out today'}</span>${x.n && ARROW[x.sug.kind] ? `<em class="${x.sug.kind}">${ARROW[x.sug.kind]}</em>` : ''}</button><button class="grip" id="g-${x.id}" aria-label="Move ${esc(x.m.name)}: drag, or use the arrow keys">${icon('grip')}</button></li>`;
function before() {
  const list = items(), d = L.dayOf(S, dayId()), first = list.find(x => x.n) ?? list[0], mode = modeOf(), gym = gymOf(), out = D().off;
  return `${week()}<section class="stage" data-c="${d.colour}"><p class="over">${isToday() ? 'Today' : L.show(ui.date, { weekday: 'long', day: 'numeric', month: 'long' })}${gym ? `, ${esc(gym)}` : ''}</p><h1>${esc(d.name)}</h1><p>${facts(list)}${mode === 'full' ? '' : `. ${L.MODES[mode]}`}</p><div class="pic">${first ? picture(first.m, first.sug.sets[0].kg) : ''}</div><button class="go" id="start" data-do="start">${isToday() ? 'Start' : 'Log this day'}</button></section>
  <div class="row2"><button data-do="sheet" data-sheet="setup" id="change">Change session</button><button data-do="off" id="off">${isToday() ? 'Not today' : 'Didn’t train'}</button></div>
  <ol class="list sort" data-sort="queue">${list.map(row).join('')}</ol>${around()}`;
}
const classMemory = () => { const c = L.lastClass(S, ui.date); return c ? `<p class="recall"><small>${c.stuck ? 'Last time you struggled with' : 'Last time you covered'}</small><b>${esc(c.stuck || c.taught)}</b></p>` : ''; };
const barNow = () => { const b = L.weekBar(S, today()); return `<div class="pic">${draw.weekBar(b.items, weekText(b))}</div><p class="load">This week: ${weekText(b)}</p>`; };
function resting() {
  const d = D(), up = L.ahead(S, today(), 8).find(x => x.day && !x.done), cls = planned(ui.date) === 'class', next = up && L.dayOf(S, up.day), name = set().className;
  return `${week()}<section class="stage" data-c="black"><p class="over">${isToday() ? 'Today' : L.show(ui.date, { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>${d.off ? 'Not training' : cls ? esc(name) : 'Rest'}</h1>${!d.off && cls && !d.class ? classMemory() : ''}<p>${next ? `Next: ${esc(next.name)}${up.date === today() ? '' : ` on ${L.show(up.date, { weekday: 'long' })}`}.` : ''} ${d.off ? 'The plan waits: nothing is skipped.' : ''}</p>${isToday() ? barNow() : ''}${d.off ? `<button class="go" data-do="on" id="on">${isToday() ? 'I’m training after all' : 'I did train'}</button>` : `<button class="go" data-do="lift" id="lift">${isToday() ? 'Train anyway' : 'Log a session'}</button>`}</section>${around()}`;
}
// Body weight, class and notes: the same on every kind of day
function around() {
  const d = D(), was = L.lastWeight(S, ui.date), n = L.weekWeight(S, L.monday(ui.date)).n, c = d.class, name = esc(set().className), tape = L.dow(ui.date) === 6 || d.waist || d.arm;
  return `<section class="block weigh"><label for="bw"><b>Body weight</b><span id="bwsay">${bodySay(d.kg, was, n)}</span></label><div class="stepper"><button data-do="bw" data-n="-0.1" id="bw-l" aria-label="Less">−</button><input id="bw" data-in="bw" inputmode="decimal" autocomplete="off" value="${d.kg ?? ''}" placeholder="${was?.kg ?? 'kg'}"><button data-do="bw" data-n="0.1" id="bw-m" aria-label="More">+</button></div></section>
  ${tape ? `<section class="block two"><label>Waist, cm<input id="waist" data-in="tape" inputmode="decimal" autocomplete="off" value="${d.waist ?? ''}"></label><label>Flexed arm, cm<input id="arm" data-in="tape" inputmode="decimal" autocomplete="off" value="${d.arm ?? ''}"></label></section>` : ''}
  <section class="block"><label class="tick"><input type="checkbox" id="class" data-in="class" ${c ? 'checked' : ''}>${planned(ui.date) === 'class' ? `I went to ${name}` : `I also went to ${name}`}</label>${c ? `<label>What was covered<input id="taught" data-in="taught" autocomplete="off" value="${esc(c.taught)}"></label><label>What you struggled with<input id="stuck" data-in="stuck" autocomplete="off" value="${esc(c.stuck)}"></label>` : ''}<label>Notes<textarea id="note" data-in="note" rows="2" placeholder="Sleep, energy, anything worth knowing later">${esc(d.note)}</textarea></label></section>`;
}
export function bodySay(now, was, n) { const need = set().weighIns; return now && was && Math.abs(now - was.kg) > 4 && L.gap(was.date, ui.date) < 30 ? `Is ${now} right? Last was ${was.kg}` : `${n >= need ? n : `${n} of ${need}`} this week`; }

/* ---------- one set at a time ---------- */
// What stands in the two big numbers: a set being corrected, what you typed, or the target
export function numbers(x) {
  if (ui.edit?.id === x.id && x.done[ui.edit.i]) return { ...x.done[ui.edit.i], ...ui.edit.draft, note: '' };
  const n = L.nextSet(S, x.slot, x.sug, x.e, x.v), d = x.e?.draft ?? {}; return { kg: d.kg !== undefined ? d.kg : n.kg, r: d.r ?? n.r, note: d.kg !== undefined ? '' : n.note };
}
const warm = x => { const list = items().filter(y => y.n), first = list.findIndex(y => L.heavy(y.slot, y.m)); if (x.done.length || !isToday() || !(L.heavy(x.slot, x.m)) || (list.indexOf(x) > first && list.slice(0, list.indexOf(x)).some(y => y.m.main === x.m.main && y.done.length)) || list.indexOf(x) > 2) return []; return L.warmup(S, x.m, numbers(x).kg); };
// What this set has to be to go in the books. Shown before the set, while it can still change something
export function beat(x, w) {
  if (modeOf() === 'deload') return ''; const b = L.toBeat(S, x.slot, L.timed(x.m) ? null : w, { before: ui.date, v: x.v, earlier: x.done }); if (!b) return ''; const n = numbers(x).r;
  return L.timed(x.m) ? `${b.r} seconds is your longest yet` : `${T.plural(b.r, 'rep')} ${b.what === 'Heaviest yet' ? 'is your heaviest set yet' : 'is a record'}${b.r <= n ? ', and that’s today’s target' : ''}`;
}
export function liveView() {
  const list = items(), x = current(list), d = L.dayOf(S, dayId()), s = sessionOf(ui.date); if (!x) return before();
  const total = list.filter(y => !y.skip).reduce((n, y) => n + y.n, 0), done = list.reduce((n, y) => n + y.done.length, 0), n = numbers(x), hold = L.timed(x.m), w = warm(x), at = ui.warm[x.id] ?? 0, warming = w.length > at && !ui.edit, now = warming ? w[at] : n, editing = ui.edit?.id === x.id;
  const which = editing ? `Correcting set ${ui.edit.i + 1}` : warming ? `Warm-up ${at + 1} of ${w.length}` : x.full ? `${T.plural(x.done.length, 'set')} done` : `Set ${x.done.length + 1} of ${x.n}`, prev = x.sug.prev, odd = !warming && L.odd(S, x.slot, n.kg, prev);
  const why = warming ? 'Light, and not counted. It’s here so the first real set isn’t the first set.' : n.note || (x.done.length && !editing ? '' : x.sug.why), rest = ahead(list, x), over = list.filter(y => y.n && y.full && y.id !== x.id);
  return `<header class="bar"><button class="round" data-do="leave" id="leave" aria-label="Back to the overview">${icon('left')}</button><div class="segs" role="img" aria-label="${done} of ${total} sets done">${list.filter(y => y.n && !y.skip).map(y => `<i style="flex:${y.n}" class="${y.id === x.id ? 'now' : ''}"><u style="width:${Math.min(1, y.done.length / y.n) * 100}%"></u></i>`).join('')}</div><span id="clock">${clock(list, s)}</span></header>
  <section class="stage live" data-c="${d?.colour ?? 'black'}"><div class="title"><h1>${esc(x.m.name)}</h1><button class="round" data-do="sheet" data-sheet="options" data-id="${x.id}" id="opt" aria-label="Machine, sets, rest, notes">${icon('more')}</button></div>
    <p class="which"><b>${which}</b>${x.v ? ` on ${esc(x.v)}` : ''}${prev ? `<span>Last time ${esc(T.sets(prev.sets, x.m))}</span>` : ''}</p>
    <div class="pic" id="pic">${hold ? holdPic(x, n) : picture(x.m, now.kg)}</div><p class="load" id="load">${esc(load(x.m, now.kg))}</p>
    ${warming ? `<div class="nums"><div><output>${L.round(now.kg)}</output><small>kg</small></div><div><output>${now.r}</output><small>reps</small></div></div>`
    : `<div class="nums ${hold ? 'one' : ''}">${hold ? '' : `<div><input id="kg" data-in="kg" inputmode="decimal" autocomplete="off" value="${n.kg ?? ''}" placeholder="${x.m.gear === 'body' ? '0' : '?'}" aria-label="Weight in kg"><small>${x.m.gear === 'body' ? 'kg added' : 'kg'}</small><button data-do="kg" data-n="-1" id="kg-l" aria-label="Lighter">−</button><button data-do="kg" data-n="1" id="kg-m" aria-label="Heavier">+</button></div>`}<div><input id="r" data-in="r" inputmode="numeric" autocomplete="off" value="${n.r}" aria-label="${hold ? 'Seconds' : 'Reps'}"><small>${hold ? 'seconds' : 'reps'}</small><button data-do="r" data-n="-1" id="r-l" aria-label="Fewer">−</button><button data-do="r" data-n="1" id="r-m" aria-label="More">+</button></div></div>`}
    <p class="beat" id="beat">${warming || editing || x.full ? '' : esc(beat(x, n.kg))}</p><p class="why" id="why">${esc(why)}</p><p class="odd" id="odd" ${odd ? '' : 'hidden'}>${esc(odd || '')}</p></section>
  ${x.done.length ? `<ol class="done">${x.done.map((q, i) => `<li><button data-do="edit" data-id="${x.id}" data-i="${i}" id="s-${i}" aria-pressed="${editing && ui.edit.i === i}"><small>${i + 1}</small><b>${hold ? `${q.r} s` : `${q.kg ? `${L.round(q.kg)} × ` : ''}${q.r}`}</b>${q.fail ? '<i>failure</i>' : ''}</button></li>`).join('')}</ol>` : ''}
  ${x.e?.note || L.history(S, x.id, { before: ui.date, v: x.v, deload: true }).find(h => h.note) || x.slot.cue ? `<p class="memo">${esc([x.slot.cue, x.e?.note ?? (h => (h ? `Your note: ${h.note}` : ''))(L.history(S, x.id, { before: ui.date, v: x.v, deload: true }).find(h => h.note))].filter(Boolean).join(' '))}</p>` : ''}
  <div class="row2">${x.full ? '' : `<button data-do="sheet" data-sheet="swap" data-id="${x.id}" id="taken">Taken? Swap it</button>`}<button data-do="sheet" data-sheet="pain" data-id="${x.id}" id="hurts">It hurts</button></div>
  ${rest.length ? `<h2 class="next">Coming up</h2><ol class="list sort" data-sort="queue">${rest.map(row).join('')}</ol>` : ''}${over.length ? `<h2 class="next">Done</h2><ol class="list">${over.map(y => `<li class="ex full"><button data-do="jump" data-id="${y.id}"><b>${esc(y.m.name)}</b><span>${y.done.length ? esc(T.sets(y.done, y.m)) : 'Skipped'}</span>${verdict(y)}</button></li>`).join('')}</ol>` : ''}
  <div class="row2"><button data-do="sheet" data-sheet="find" data-for="session" id="addex">Add an exercise</button><button data-do="finish" id="finish2">Finish</button></div>`;
}
const VERDICT = { 1: ['up', 'Better'], 0: ['same', 'Same'], '-1': ['down', 'Lower'] };
// Against last time. Fewer sets than then can't be judged as a whole, unless what was done is already better
const against = y => { const p = y.sug.prev; if (!p || modeOf() === 'deload' || !y.done.length) return null; const c = L.compare(y.done, p.sets, y.slot.lo); return y.done.length < p.sets.length && c < 1 ? (L.compare(y.done, p.sets.slice(0, y.done.length), y.slot.lo) < 0 ? -1 : 'fewer') : c; };
const verdict = y => { const c = against(y); return c === 'fewer' ? '<em class="same">Fewer sets</em>' : c === null ? '' : `<em class="${VERDICT[c][0]}">${VERDICT[c][1]}</em>`; };
export function clock(list = items(), s = sessionOf(ui.date)) {
  if (!isToday() || !s?.start || s.end) return ''; const past = (Date.now() - s.start) / 6e4; if (past > 300) return '';
  const left = list.filter(x => !x.full).map(x => ({ ...x, n: x.n - x.done.length })), done = list.reduce((n, x) => n + x.done.length, 0), min = L.minutes(S, left, done, past); return left.length ? `Ends ${new Date(Date.now() + min * 6e4).toLocaleTimeString('en-IE', { hour: '2-digit', minute: '2-digit' })}` : `${Math.round(past)} min`;
}
const inHold = () => (Date.now() - ui.hold.from) / 1000;
export function holdPic(x, n) { const h = ui.hold?.id === x.id ? ui.hold : null, t = h ? inHold() : 0; return draw.ring(Math.max(0, t), h?.goal ?? n.r, h ? (t < 0 ? Math.ceil(-t) : L.clock(t)) : L.clock(n.r)); }
// The one button at the bottom, always in reach of a thumb
export function dock() {
  if (ui.tab !== 'train' || !S.plan || !active()) return ''; const list = items(), x = current(list); if (!x) return '';
  if (ui.edit?.id === x.id) return `<div class="act"><button class="side" data-do="unset" id="unset">Remove</button><button class="log" data-do="log" id="log">Save set ${ui.edit.i + 1}</button></div>`;
  const w = warm(x), at = ui.warm[x.id] ?? 0; if (w.length > at) return `<div class="act"><button class="side" data-do="nowarm" id="nowarm">Skip warm‑up</button><button class="log" data-do="warm" id="log">Warm-up done</button></div>`;
  if (list.every(y => y.full) && !ui.ex) return `<div class="act"><button class="log" data-do="finish" id="log">Finish session</button></div>`;
  if (x.full) { const next = ahead(list, x)[0]; return `<div class="act"><button class="side" data-do="onemore" data-id="${x.id}" id="onemore">One more set</button><button class="log" data-do="${next ? 'jump' : 'finish'}" data-id="${next?.id ?? ''}" id="log">${next ? 'Next exercise' : 'Finish session'}</button></div>`; }
  if (L.timed(x.m) && isToday()) return ui.hold ? `<div class="act"><button class="side" data-do="nohold" id="nohold">Cancel</button><button class="log" data-do="hold" id="log">${inHold() < 0 ? 'Get ready' : 'Stop and log'}</button></div>` : `<div class="act"><button class="side" data-do="log" id="byhand">Log ${numbers(x).r} s</button><button class="log" data-do="hold" id="log">Start hold</button></div>`;
  return `<div class="act"><button class="side" data-do="fail" id="fail" aria-pressed="${ui.fail}">To failure</button><button class="log" data-do="log" id="log">Log set ${x.done.length + 1}</button></div>`;
}
// Rest runs from the last set logged today, so it is right again after you've been in another app
export function restNow() {
  const s = S.plan && sessionOf(today()); if (!s || s.end || ui.hold) return null; let t = 0, id = '';
  for (const [k, e] of Object.entries(s.ex)) for (const q of L.setsOf(e)) if (q.t > t) { t = q.t; id = k; } const gone = (Date.now() - t) / 1000; if (!t || ui.restOff === t || gone > 900) return null;
  if (items(today()).every(x => x.full)) return null; const whole = Math.max(5, L.restFor(S, L.slotOf(S, s.day, id)) + (ui.restFor === t ? ui.restBy : 0)); return { t, whole, left: whole - gone };
}
export const restSay = r => (r.left <= 0 ? `Go, +${L.clock(-r.left)}` : `Rest ${L.clock(Math.ceil(r.left))}`);
export function restBar() {
  const r = restNow(); if (!r) return ''; const over = r.left <= 0;
  return `<div class="rest ${over ? 'over' : ''}" style="--left:${over ? 1 : (r.left / r.whole).toFixed(4)}"><button data-do="rest" data-n="-15" id="rest-l" aria-label="15 seconds less">−15</button><b id="restnum" role="timer">${restSay(r)}</b>${over ? '' : `<button data-do="rest" data-n="15" id="rest-m" aria-label="15 seconds more">+15</button>`}<button data-do="norest" id="norest">${over ? 'Hide' : 'Skip'}</button></div>`;
}

/* ---------- after ---------- */
function after() {
  const s = sessionOf(ui.date), list = items().filter(x => x.done.length), d = L.dayOf(S, s.day), n = list.reduce((a, x) => a + x.done.length, 0), min = s.start && s.end > s.start ? Math.round((s.end - s.start) / 6e4) : 0, rec = L.recordsOn(S, ui.date), t = L.tonnage(s), not = items().filter(x => !x.done.length && x.n && !x.extra), up = L.ahead(S, today(), 9).find(x => x.day && !x.done);
  const best = list.map(x => ({ x, c: against(x) })), better = best.filter(b => b.c === 1).length, seen = best.filter(b => b.c !== null).length;
  return `${week()}<section class="stage" data-c="${d?.colour ?? 'black'}"><p class="over">${L.show(ui.date, { weekday: 'long', day: 'numeric', month: 'long' })}${s.gym ? `, ${esc(s.gym)}` : ''}</p><h1>${esc(d?.name ?? 'Session')} done</h1><dl class="figs"><div><dt>sets</dt><dd>${n}</dd></div>${min > 4 && min < 300 ? `<div><dt>minutes</dt><dd>${min}</dd></div>` : ''}${t ? `<div><dt>kg lifted</dt><dd>${Math.round(t).toLocaleString('en-IE')}</dd></div>` : ''}</dl><p>${seen ? better ? `${better} of ${seen} better than last time.` : 'Nothing beat last time. That happens, and it still counts.' : s.mode === 'deload' ? 'A deload: nothing here had to be better.' : 'Your first one. Next time there’s something to beat.'}</p></section>
  ${isToday() ? `<section class="block weekly"><h2>${L.weekBar(S, today()).full ? 'This week’s bar is full' : 'One more plate on this week’s bar'}</h2>${barNow()}</section>` : ''}
  ${rec.length ? `<section class="block records"><h2>${rec.length === 1 ? 'A record' : `${rec.length} records`}</h2><ul>${rec.map(r => `<li><b>${esc(T.sets([{ ...r.set, fail: false }], move(r.id)))}</b><span>${esc(move(r.id).name)}<small>${r.what}</small></span></li>`).join('')}</ul></section>` : ''}
  <section class="block"><h2>How was it?</h2>${chips('feel', [['easy', 'Easy'], ['right', 'Right'], ['hard', 'Hard']], s.feel ?? '')}</section>
  <ol class="list">${list.map(x => `<li class="ex full"><button data-do="fix" data-id="${x.id}"><b>${esc(x.m.name)}</b><span>${esc(T.sets(x.done, x.m))}</span>${verdict(x)}</button></li>`).join('')}</ol>${not.length ? `<p class="memo">Not done: ${esc(not.map(x => x.m.name).join(', '))}.</p>` : ''}
  <section class="block">${hooks.how() === '' ? `<a class="main" href="${hooks.door()}" target="_blank" rel="noopener" data-do="feedback" id="feedback">Copy it and ask Claude</a>` : '<button class="main" data-do="feedback" id="feedback">Ask Claude about this session</button>'}<div class="row2 in"><button data-do="reopen" id="reopen">Add or fix sets</button><button data-do="copyday" id="copyday">Copy the day</button></div><button class="quiet" data-do="copygym" id="copygym">Copy it for Gym log</button>${up && isToday() ? `<p class="soft">Next: ${esc(L.dayOf(S, up.day).name)} on ${L.show(up.date, { weekday: 'long' })}.</p>` : ''}</section>
  ${around()}<section class="block"><button class="quiet" data-do="sheet" data-sheet="moveday" id="wrong">Logged on the wrong day, or by mistake?</button></section>`;
}
export function view() { const d = D(); if (active()) return liveView(); if (L.trained(d)) return after(); if (d.off || (!ui.pick[ui.date] && !L.dayOf(S, planned(ui.date)))) return resting(); return before(); }

/* ---------- sheets ---------- */
export const sheets = {
  setup: () => ({ title: 'This session', body: `<label>Session<select id="pickday" data-in="pickday" ${L.trained(D()) ? 'disabled' : ''}>${S.plan.days.map(d => `<option value="${d.id}" ${d.id === dayId() ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></label>
    <fieldset><legend>How much today</legend><div class="opts">${[['full', 'Everything in the plan'], ['short', 'Keeps the first exercises, trims the rest'], ['easy', 'Back from being ill, or no sleep: one set fewer, nothing goes up'], ['deload', 'Same weights, a third fewer sets, far from failure']].map(([k, t]) => `<label><input type="radio" name="mode" data-in="mode" value="${k}" id="mode-${k}" ${modeOf() === k ? 'checked' : ''}><span><b>${L.MODES[k]}</b>${t}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>Which gym</legend><p class="soft">Machines differ between gyms, so each gym keeps its own numbers. Barbells and dumbbells carry over.</p>${chips('gym', [['', 'My usual gym'], ...set().gyms.map(g => [g, g])], gymOf())}<div class="add"><input id="newgym" autocomplete="off" maxlength="40" placeholder="Another gym’s name" aria-label="Another gym’s name"><button data-do="newgym" id="addgym">Add</button></div></fieldset>
    <button class="quiet" data-do="sheet" data-sheet="type" id="totype">Type the whole session instead</button>` }),
  options: () => {
    const x = item(ui.arg), names = [...new Set([...L.machines(S, x.id), ...(x.v ? [x.v] : [])])], stack = ['machine', 'cable'].includes(x.m.gear), n = L.restFor(S, x.slot);
    return { title: x.m.name, body: `${x.sug.prev || L.history(S, x.id).length ? `<button data-do="sheet" data-sheet="exercise" data-id="${x.id}" data-push="1" id="toex">Results and records</button>` : ''}
    ${stack ? `<fieldset><legend>Which machine</legend><p class="soft">Each machine is compared only with itself.</p>${chips('machine', [['', 'The usual one'], ...names.map(v => [v, v])], x.v, `data-id="${x.id}"`)}<div class="add"><input id="newmachine" autocomplete="off" maxlength="40" placeholder="Another machine’s name" aria-label="Another machine’s name"><button data-do="newmachine" data-id="${x.id}" id="addmachine">Use</button></div></fieldset>` : ''}
    <div class="pair"><span>Sets today</span>${stepper('nsets', x.n, 'nsets', '', `data-id="${x.id}"`)}</div><div class="pair"><span>Rest after a set</span>${stepper('restset', L.clock(n), 'restset', '', `data-id="${x.id}"`)}</div>${x.m.gear === 'bar' ? `<div class="pair"><span>Weight of the bar</span>${stepper('barset', L.barOf(S, x.m), 'barset', 'kg', `data-id="${x.id}"`)}</div>` : ''}
    <label>Seat, pin, how it felt<input id="lnote" data-in="lnote" data-id="${x.id}" autocomplete="off" value="${esc(x.e?.note)}"></label>
    <div class="row2 in"><button data-do="later" data-id="${x.id}" id="later">Do it later</button><button data-do="skip" data-id="${x.id}" id="skip">${x.extra && !x.done.length ? 'Take it out' : x.done.length ? 'Stop here' : 'Skip today'}</button></div>` };
  },
  swap: () => {
    const x = item(ui.arg), l = L.standIns(S, x.id, items().map(y => y.id));
    return { title: 'Machine taken?', body: `<button class="card" data-do="later" data-id="${x.id}" id="later"><b>Do it later</b><span>Moves it to the end of today</span></button><h3>Same muscle instead</h3><div class="cards">${l.map(o => `<button class="card" data-do="swap" data-id="${x.id}" data-to="${o.m.id}" id="to-${o.m.id}"><b>${esc(o.m.name)}</b><span>${o.last ? `You did ${esc(T.sets(o.last.sets, o.m))} on ${L.show(o.last.date)}` : 'You haven’t done this one yet'}</span></button>`).join('')}</div><button class="quiet" data-do="skip" data-id="${x.id}" id="skip">Skip it today</button><p class="soft">Your target for ${esc(x.m.name.toLowerCase())} stays as it is for next time.</p>` };
  },
  pain: () => { const x = item(ui.arg); return { title: `${x.m.name} hurts`, body: `<button class="card" data-do="pain" data-id="${x.id}" data-v="1" id="pain-1"><b>A little</b><span>Carry on if it stays mild. The weight won’t go up next time.</span></button><button class="card" data-do="pain" data-id="${x.id}" data-v="2" id="pain-2"><b>Enough to stop</b><span>Ends this exercise today. Next time starts at about 80%.</span></button>${x.e?.pain ? `<button class="quiet" data-do="pain" data-id="${x.id}" data-v="0" id="pain-0">It’s fine after all</button>` : ''}<p class="soft">It’s kept in your log, and Claude sees it too. Sharp pain, or pain that lasts for days, is one for a doctor or physio.</p>` }; },
  type: () => ({ title: 'Type the session', body: `<label>One exercise a line<textarea id="typed" data-in="typed" rows="6" placeholder="bench 60 8 8 7&#10;pulldown 50 12 11, then 45 10&#10;plank 45 40">${esc(ui.typed ?? '')}</textarea></label><div id="readout">${readout()}</div>` }),
  moveday: () => ({ title: 'Put this day right', body: `<label>It was really on<input type="date" id="moveto" max="${today()}" value="${ui.date}"></label><button data-do="moveday" id="domove">Move the session</button><p class="warn" id="movesay" role="alert"></p><button class="danger" data-do="dropday" id="dropday">Remove this session</button>` }),
};
const lines = () => T.readLines(S, ui.typed ?? '', dayId()).map(g => { if (g.bad) return g; const x = item(g.m.id), o = L.weighted(g.m) ? g.sets.map(q => L.odd(S, x.slot, q.kg, x.sug.prev)).find(Boolean) : ''; return o?.startsWith('Is ') ? { line: g.line, bad: o } : { ...g, odd: o }; });
export const readout = () => { const g = lines(), ok = g.filter(x => !x.bad).length; return g.length ? `<ul class="read">${g.map(x => `<li>${x.bad ? `<span class="warn">${esc(x.line)}: ${esc(x.bad)}</span>` : `<b>${esc(x.m.name)}</b> ${esc(T.sets(x.sets, x.m))}${x.note ? `. ${esc(x.note)}` : ''}${x.odd ? `<small class="warn">${esc(x.odd)}</small>` : ''}`}</li>`).join('')}</ul>${ok ? `<button class="main" data-do="savetyped" id="savetyped">Save ${T.plural(ok, 'exercise')}</button>` : ''}` : ''; };

/* ---------- what the buttons do ---------- */
const leaveEdit = () => { ui.edit = null; ui.fail = false; }, big = m => (m.gear === 'body' ? 2.5 : 0);
function change(x, patch, tag) { if (ui.edit?.id === x.id) { ui.edit.draft = { ...ui.edit.draft, ...patch }; hooks.draw(); } else saveEntry(x.id, e => { e.draft = { ...e.draft, ...patch }; if (!e.sets) e.sets = []; }, '', tag); }
const setOrder = ids => { if (sessionOf(ui.date)) saveSession(s => { s.order = ids; }); else { ui.set[ui.date] = { ...ui.set[ui.date], order: ids }; hooks.draw(); } };
function logSet(x, r) {
  const n = numbers(x), reps = r ?? n.r; if (!(reps > 0)) { say(L.timed(x.m) ? 'Type the seconds first' : 'Type the reps first'); $('#r')?.focus(); return; }
  if (n.kg == null && !L.timed(x.m) && x.m.gear !== 'body') { say('Type the weight first'); $('#kg')?.focus(); return; }
  const q = { kg: L.timed(x.m) ? null : n.kg || null, r: Math.round(reps) };
  if (ui.edit?.id === x.id) { const i = ui.edit.i, was = x.done[i]; saveEntry(x.id, e => { e.sets[i] = { ...was, ...q }; }, `Set ${i + 1} changed`); leaveEdit(); hooks.draw(); say('Set corrected', true); return; }
  const rec = L.record(S, x.id, q, { before: ui.date, v: x.v, earlier: x.done }), last = x.done.length + 1 >= x.n;
  saveEntry(x.id, (e, s) => { e.sets.push({ ...q, ...(isToday() ? { t: Date.now() } : {}), ...(ui.fail ? { fail: true } : {}) }); delete e.draft; delete e.skip; if (x.v && e.v === undefined) e.v = x.v; delete s.warming; }, 'Set logged');
  Object.assign(ui, { fail: false, restBy: 0, restFor: 0 }); if (last) { ui.ex = ''; if (ui.live !== ui.date && !isToday()) ui.live = ui.date; } else ui.ex = x.id;
  hooks.draw(); if (rec) say(`${rec}: ${T.sets([q], x.m)}`); if (last) scrollTo(0, 0);
}
const X = b => item(b.dataset.id || current().id);
export const actions = {
  date: b => go(b.dataset.d), week: b => { const d = L.add(ui.date, +b.dataset.n); go(d > today() ? today() : d); },
  start() { ui.live = ui.date; ui.ex = ''; hooks.draw(); scrollTo(0, 0); }, leave() { leaveEdit(); ui.live = ''; if (sessionOf(ui.date) && !sessionOf(ui.date).end && L.trained(D())) { ui.tab = 'progress'; } hooks.draw(); scrollTo(0, 0); },
  peek(b) { if (active()) { leaveEdit(); ui.ex = b.dataset.id; hooks.draw(); scrollTo(0, 0); } else openSheet('exercise', b.dataset.id); }, jump(b) { leaveEdit(); ui.ex = b.dataset.id; hooks.draw(); scrollTo(0, 0); },
  fix(b) { ui.live = ui.date; ui.ex = b.dataset.id; hooks.draw(); scrollTo(0, 0); }, reopen() { ui.live = ui.date; ui.ex = ''; hooks.draw(); scrollTo(0, 0); },
  off() { saveDay(d => { d.off = true; delete d.s; }, 'Not training'); say('The plan waits for you', true); }, on() { saveDay(d => { d.off = false; }); ui.pick[ui.date] = L.upcoming(S, ui.date); hooks.draw(); }, lift() { ui.pick[ui.date] = L.upcoming(S, ui.date); hooks.draw(); },
  kg(b) { const x = current(), n = numbers(x), step = L.stepOf(S, x.m), up = +b.dataset.n > 0; let to; if (n.kg == null) to = x.m.gear === 'bar' ? L.barOf(S, x.m) : up ? step : 0; else if (up) to = L.heavier(S, x.m, n.kg, x.v).kg; else { const p = ['machine', 'cable'].includes(x.m.gear) ? L.fit(S, x.m, n.kg - .01, x.v) : L.round(n.kg - step); to = Math.max(x.m.gear === 'bar' ? Math.min(L.barOf(S, x.m), n.kg) : big(x.m) * 0, p < n.kg ? p : n.kg - step); } change(x, { kg: to > 0 ? L.round(to) : null }, `kg-${x.id}`); },
  r(b) { const x = current(), n = numbers(x), by = L.timed(x.m) ? 5 : 1; change(x, { r: Math.max(1, n.r + by * +b.dataset.n) }, `r-${x.id}`); },
  log: () => logSet(current()), fail() { ui.fail = !ui.fail; hooks.draw(); },
  edit(b) { const i = +b.dataset.i, same = ui.edit?.id === b.dataset.id && ui.edit.i === i; ui.edit = same ? null : { id: b.dataset.id, i, draft: {} }; hooks.draw(); },
  unset() { const { id, i } = ui.edit; saveEntry(id, e => { e.sets.splice(i, 1); }, `Set ${i + 1} removed`); leaveEdit(); ui.ex = id; hooks.draw(); say(`Set ${i + 1} removed`, true); },
  warm() { const x = current(); ui.warm[x.id] = (ui.warm[x.id] ?? 0) + 1; hooks.draw(); }, nowarm() { ui.warm[current().id] = 99; hooks.draw(); },
  onemore(b) { const x = X(b); saveEntry(x.id, e => { e.n = x.done.length + 1; delete e.skip; }); ui.ex = x.id; hooks.draw(); },
  hold() { const x = current(); if (!ui.hold) { ui.hold = { id: x.id, from: Date.now() + 5000, goal: numbers(x).r }; hooks.wake(); hooks.draw(); return; } const t = Math.round(inHold()); if (t < 1) return; ui.hold = null; logSet(x, t); }, nohold() { ui.hold = null; hooks.draw(); },
  rest(b) { const r = restNow(); if (!r) return; ui.restBy = (ui.restFor === r.t ? ui.restBy : 0) + +b.dataset.n; ui.restFor = r.t; if (r.left <= 0) ui.restBy = 0; hooks.draw(); }, norest() { ui.restOff = restNow()?.t ?? 0; hooks.draw(); },
  finish() { const s = sessionOf(ui.date); if (!L.trained(D())) { ui.live = ''; hooks.draw(); return; } saveSession(q => { const t = Object.values(q.ex).flatMap(L.setsOf).map(z => z.t ?? 0); q.end = isToday() && !(s.end > 1) ? Date.now() : s.end > 1 ? s.end : Math.max(1, ...t); for (const [id, e] of Object.entries(q.ex)) { delete e.draft; if (!e.sets.length && !e.pain && !e.note && !e.skip) delete q.ex[id]; } }, 'Session finished'); ui.live = ''; ui.ex = ''; leaveEdit(); hooks.draw(); scrollTo(0, 0); },
  feel: b => saveSession(s => { if (s.feel === b.dataset.v) delete s.feel; else s.feel = b.dataset.v; }),
  bw(b) { const now = D().kg ?? L.lastWeight(S, ui.date)?.kg; if (!now) { $('#bw').focus(); return; } saveDay(d => { d.kg = L.round(d.kg ? now + +b.dataset.n : now, 1); }, 'Body weight', 'bw'); },
  gym(b) { const g = b.dataset.v; if (sessionOf(ui.date)) saveSession(s => { s.gym = g; }); ui.set[ui.date] = { ...ui.set[ui.date], gym: g }; hooks.draw(); hooks.sheet(); },
  newgym() { const g = $('#newgym').value.trim().slice(0, 40); if (!g) { $('#newgym').focus(); return; } if (!set().gyms.includes(g)) store.save({ set: { ...S.set, gyms: [...set().gyms, g] } }); actions.gym({ dataset: { v: g } }); },
  machine(b) { saveEntry(b.dataset.id, e => { e.v = b.dataset.v; if (!e.sets.length) delete e.draft; }); hooks.sheet(); }, newmachine(b) { const v = $('#newmachine').value.replace(/\s+/g, ' ').trim(), known = L.machines(S, b.dataset.id).find(n => n.toLowerCase() === v.toLowerCase()); if (!v) { $('#newmachine').focus(); return; } actions.machine({ dataset: { id: b.dataset.id, v: known ?? v } }); },
  nsets(b) { const x = X(b); saveEntry(x.id, e => { e.n = Math.max(x.done.length, 1, Math.min(15, x.n + +b.dataset.n)); }); hooks.sheet(); }, restset(b) { const x = X(b), to = Math.max(15, Math.min(600, L.restFor(S, x.slot) + 15 * +b.dataset.n)); store.save({ set: { ...S.set, rest: { ...S.set?.rest, [x.id]: to } } }); hooks.sheet(); }, barset(b) { const x = X(b), to = Math.max(0, Math.min(60, L.barOf(S, x.m) + 2.5 * +b.dataset.n)); store.save({ set: { ...S.set, bars: { ...S.set?.bars, [x.id]: to } } }); hooks.sheet(); },
  later(b) { const l = items().map(x => x.id).filter(id => id !== b.dataset.id); setOrder([...l, b.dataset.id]); ui.ex = ''; closeSheet(); hooks.draw(); scrollTo(0, 0); say(`${move(b.dataset.id).name} moved to the end`); },
  skip(b) { const x = X(b); saveEntry(x.id, (e, s) => { if (x.extra && !x.done.length) { delete s.ex[x.id]; return; } if (x.done.length) e.n = x.done.length; else e.skip = true; }, `${x.m.name} skipped`); ui.ex = ''; closeSheet(); hooks.draw(); say(x.done.length ? `${x.m.name} stops here` : `${x.m.name} skipped`, true); },
  swap(b) { const x = X(b), to = b.dataset.to, n = Math.max(1, x.n - x.done.length); saveSession(s => { const ids = items().map(y => y.id); s.ex[x.id] = { ...(s.ex[x.id] ?? { sets: [] }), ...(x.done.length ? { n: x.done.length } : { skip: true }) }; s.ex[to] = { sets: [], ...s.ex[to], add: true, n, as: { sets: n, lo: x.slot.lo, hi: x.slot.hi } }; s.order = ids.flatMap(id => (id === x.id ? [id, to] : [id])); }, `Swapped to ${move(to).name}`); ui.ex = to; closeSheet(); hooks.draw(); scrollTo(0, 0); say(`Swapped to ${move(to).name.toLowerCase()}`, true); },
  pain(b) { const x = X(b), v = +b.dataset.v; saveEntry(x.id, e => { if (v) e.pain = v; else delete e.pain; if (v === 2) { if (x.done.length) e.n = x.done.length; else e.skip = true; } }, 'Pain noted'); if (v === 2) ui.ex = ''; closeSheet(); hooks.draw(); say(v === 2 ? 'Stopped, and noted' : v ? 'Noted' : 'Taken out again', true); },
  savetyped() { const ok = lines().filter(g => !g.bad); if (!ok.length) return; saveSession(s => { for (const g of ok) s.ex[g.m.id] = { ...s.ex[g.m.id], sets: g.sets, add: true, ...(g.note ? { note: g.note } : {}) }; s.end = isToday() ? Date.now() : 1; }, `${T.plural(ok.length, 'exercise')} saved`); ui.typed = ''; ui.live = ''; closeSheet(); hooks.draw(); say(`${T.plural(ok.length, 'exercise')} saved`, true); },
  moveday() { const to = $('#moveto').value, from = ui.date, why = !L.isDate(to) || to > today() ? 'Choose a day up to today.' : to === from ? 'That’s the day it is on now.' : L.trained(D(to)) ? 'There’s already a session on that day.' : ''; if (why) { $('#movesay').textContent = why; return; } const a = { ...D(from) }, s = { ...a.s }; delete a.s; if (s.start) { const by = L.gap(from, to) * 864e5; s.start += by; if (s.end > 1) s.end += by; } const b = { ...D(to), s }; delete b.off; store.save({ [`days/${from}`]: Object.keys(a).length ? a : null, [`days/${to}`]: b }, 'Session moved'); go(to); say('Session moved', true); },
  dropday() { saveDay(d => { delete d.s; }, 'Session removed'); go(ui.date); say('Session removed', true); },
  sorted(ids) { const list = items(), rest = list.map(x => x.id).filter(id => !ids.includes(id)), x = active() ? current(list) : null; setOrder(x ? [...rest, ...ids] : ids); if (x) ui.ex = x.done.length || ui.ex ? x.id : ''; hooks.draw(); },
};
export const inputs = {
  kg(e) { const x = current(), v = e.target.value.trim() === '' ? null : L.num(e.target.value), b = x.m; if (v !== null && (v < 0 || v > 999)) return; if (ui.edit?.id === x.id) ui.edit.draft.kg = v; else quiet(() => saveEntry(x.id, d => { d.draft = { ...d.draft, kg: v }; })); $('#pic').innerHTML = picture(b, v); $('#load').textContent = load(b, v); $('#beat').textContent = ui.edit ? '' : beat(x, v); const o = L.odd(S, x.slot, v, x.sug.prev); $('#odd').textContent = o; $('#odd').hidden = !o; },
  r(e) { const x = current(), v = Math.round(L.num(e.target.value) ?? 0); if (!(v > 0 && v < 1000)) return; if (ui.edit?.id === x.id) ui.edit.draft.r = v; else quiet(() => saveEntry(x.id, d => { d.draft = { ...d.draft, r: v }; })); if (L.timed(x.m)) { $('#pic').innerHTML = holdPic(x, { r: v }); const b = $('#byhand'); if (b) b.textContent = `Log ${v} s`; } },
  bw(e) { const v = L.num(e.target.value); if (e.target.value.trim() && !(v > 20 && v < 400)) return; quiet(() => saveDay(d => { d.kg = v; }, 'Body weight', 'bw')); $('#bwsay').textContent = bodySay(v, L.lastWeight(S, ui.date), L.weekWeight(S, L.monday(ui.date)).n); },
  tape(e) { const v = L.num(e.target.value), k = e.target.id; if (e.target.value.trim() && !(v > 5 && v < 300)) return; quiet(() => saveDay(d => { d[k] = v; })); },
  class: e => saveDay(d => { if (e.target.checked) d.class = { taught: '', stuck: '' }; else delete d.class; }, e.target.checked ? '' : 'Class removed'), taught: e => quiet(() => saveDay(d => { d.class = { ...d.class, taught: e.target.value }; })), stuck: e => quiet(() => saveDay(d => { d.class = { ...d.class, stuck: e.target.value }; })), note: e => quiet(() => saveDay(d => { d.note = e.target.value; })),
  pickday(e) { ui.pick[ui.date] = e.target.value; delete ui.set[ui.date]?.order; if (sessionOf(ui.date)) saveDay(d => { delete d.s; }); hooks.draw(); }, mode(e) { const v = e.target.value; ui.set[ui.date] = { ...ui.set[ui.date], mode: v }; if (sessionOf(ui.date)) saveSession(s => { s.mode = v; }); hooks.draw(); },
  lnote: e => quiet(() => saveEntry(e.target.dataset.id, d => { d.note = e.target.value; })), typed(e) { ui.typed = e.target.value; $('#readout').innerHTML = readout(); },
};
// While you type, nothing is redrawn: the field must not move under your thumb
export const quiet = f => { hooks.quiet = true; f(); hooks.quiet = false; };
