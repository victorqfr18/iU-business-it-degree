import * as L from './logic.js';
import { open, LINK } from './store.js';
import * as claude from './claude.js';
import { MOVES, STEPS } from './bjj.js';
import * as F from './foods.js';

const $ = s => document.querySelector(s), main = $('main');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const today = () => L.iso(new Date());
let S = { plan: {}, days: {}, sure: {}, status: 'ok' }, ui = { tab: 'day', date: today(), at: today(), pick: {}, open: null, more: null, setup: false, paste: '', lift: null, add: false, name: null, aims: '', back: '', q: '', chat: [], err: '', busy: false, asked: '', got: '', undo: null, move: '' }, store, held = false;

let read = {}, planNow = null, wrong = '';
// The plan with the targets set by hand, worked out once for each change
const plan = () => { const { current: c, targets: t, order: o, swap: w } = S.plan; if (read.c !== c || read.t !== t || read.o !== o || read.w !== w) { read = { c, t, o, w }; wrong = c ? L.mistake(c) : ''; planNow = c && !wrong ? L.withChanges(c, { targets: t, order: o, swap: w }) : null; } return planNow; };
const D = (d = ui.date) => S.days[d] ?? {}, save = patch => store.save('days/' + ui.date, patch);
const planned = () => plan().week[L.dow(ui.date)].do;

/* ---------- the session on screen ---------- */
const started = () => Object.values(D().work?.ex ?? {}).some(e => L.doneSets(e).length);
const sessionId = () => (started() ? D().work.plan : null) ?? ui.pick[ui.date] ?? D().work?.plan ?? L.upcoming(plan(), S.days, ui.date).id;
const mode = () => D().work?.mode ?? (L.period(plan(), ui.date, 'deload') ? 'deload' : 'full');
const lifting = () => started() || !D().off && (ui.lift === ui.date || !!plan().sessions[planned()]);
function exercise(ex) {
  const e = D().work?.ex?.[ex.id], v = e?.v ?? (D().work?.away && ex.pin ? L.others(S.days, ex.id, ui.date)[0] ?? L.OTHER : L.version(ex, S.days, sessionId(), ui.date));
  const count = L.setsToday(ex, mode()), t = L.target(ex, S.days, sessionId(), ui.date, { variant: v, count: Math.max(count, 1), mode: mode() });
  const sets = e?.sets ?? t.sets.map(s => ({ ...s, done: false }));
  return { ex, e, v, count: e?.sets ? sets.length : count, t, sets, done: L.doneSets(e), full: count === 0 && !e?.sets || sets.length > 0 && sets.every(s => s.done) };
}
// The session as planned for this day, and with what you took out or swapped today
const planEx = () => L.sessionOn(plan(), sessionId(), ui.date), own = () => L.dayOn(plan(), sessionId(), D().work, ui.date), swaps = () => D().work?.swap?.[sessionId()] ?? {};
const exOf = id => own().find(x => x.id === id) ?? L.byId(plan(), sessionId(), id, S.days);
const all = () => { const mine = own(), more = Object.entries(D().work?.ex ?? {}).filter(([id, e]) => e?.sets && !mine.some(x => x.id === id)).map(([id]) => exOf(id)).filter(Boolean); return (more.length ? L.inOrder([...mine, ...more], D().work?.order?.[sessionId()]) : mine).map(exercise); };
const isExtra = id => !own().some(x => x.id === id);
// The planned exercise whose place this one has today. Nothing for an extra
const slotOf = id => { const x = own().find(e => e.id === id); return x ? x.slot && swaps()[x.slot] != null ? x.slot : id : null; };
const total = list => list.reduce((n, x) => n + x.count, 0), made = list => list.reduce((n, x) => n + x.done.length, 0);
const wants = x => !x.ex.unit && x.sets.some(s => s.kg == null);
const goal = x => wants(x) ? `${x.t.prev ? `one pin above ${L.working(x.t.prev.sets, x.ex.lo)}` : 'find a weight'}, ${x.sets.map(s => s.r).join(', ')}` : L.write(x.sets, x.ex.unit);

/* ---------- the day ---------- */
function status(list) {
  const n = made(list), of = total(list), s = plan().sessions[sessionId()], from = D().work?.from, live = ui.date === today() && from && Date.now() - from < 4 * 36e5;
  if (n === of) return 'All sets done';
  const min = L.minutesLeft(s, of, n, live ? (Date.now() - from) / 6e4 : 0);
  return `${mode() === 'full' ? '' : `${L.MODES[mode()].split(':')[0]}, `}${of} sets, ${live ? `ends about ${new Date(Date.now() + min * 6e4).toLocaleTimeString('en-IE', { hour: '2-digit', minute: '2-digit' })}` : `about ${Math.round(min / 5) * 5} min`}`;
}
// Putting a day right: not trained, logged by mistake, or logged on the wrong day
const skip = () => `<button class="quiet" data-do="off">${ui.date === today() ? 'Not training today' : 'I didn’t train'}</button>`;
const viewFix = () => `<label>Logged on the wrong day? Move it to<input type="date" id="move" data-in="move" max="${today()}" value="${esc(ui.move)}"></label><p class="warn" id="movesay" hidden></p><button data-do="move">Move this workout</button><button data-do="off">Remove this workout</button>`;
const viewUndo = () => ui.undo ? `<section class="undo"><p role="status">${esc(ui.undo.say)}</p><button data-do="undo">Undo</button></section>` : '';
// Another order for today, for when a machine is busy. It stays with the day unless it's kept for the session
const grip = ex => `<button class="grip" id="g-${ex.id}" aria-label="Move ${esc(ex.name)}: drag, or use the up and down arrow keys"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h14M5 15h14"/></svg></button>`;
const after = id => { const l = all().filter(x => x.count); return l.slice(l.findIndex(x => x.ex.id === id) + 1).find(x => !x.full); };
const viewOrder = (list, s) => { const k = sessionId(), usual = L.dayOn(plan(), k, { ...D().work, order: null }, ui.date), mine = list.filter(x => !isExtra(x.ex.id)); return mine.every((x, i) => x.ex.id === usual[i].id) ? '' : `<div class="order"><p>${ui.date === today() ? 'Order changed for today' : 'Order changed for this day'}</p><button class="quiet" data-do="usual">Back to the usual order</button><button class="quiet" data-do="keep">Keep it for every ${esc(s.name)}</button></div>`; };
function viewLift() {
  const id = sessionId(), s = plan().sessions[id], list = all(), prev = L.upcoming(plan(), S.days, ui.date).prev, away = D().work?.away, out = list.filter(x => x.count === 0);
  const openId = ui.open ?? list.find(x => !x.full)?.ex.id;
  return `<section class="head"><h1>${esc(s.name)}</h1><div class="bar" role="img" aria-label="${made(list)} of ${total(list)} sets done"><i style="width:${made(list) / total(list) * 100}%"></i></div>
  <details id="setup" ${ui.setup ? 'open' : ''}><summary><span data-live="status">${status(list)}</span><u>Change</u></summary><div class="form">
    <label>Session<select id="sess" data-in="sess" ${started() ? 'disabled' : ''}>${Object.entries(plan().sessions).map(([k, x]) => `<option value="${k}" ${k === id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    <label>Today<select id="mode" data-in="mode">${Object.entries(L.MODES).map(([k, n]) => `<option value="${k}" ${k === mode() ? 'selected' : ''}>${n}${/set/.test(n) ? '' : ` (${own().reduce((t, x) => t + L.setsToday(x, k), 0)} sets)`}</option>`).join('')}</select></label>
    <label class="tick"><input type="checkbox" id="away" data-in="away" ${away ? 'checked' : ''}>Another gym today, so other machines</label>
    ${viewPaste()}${started() ? viewFix() : ''}${viewKept(id, s)}</div></details>
  <p class="note">${esc(mode() === 'deload' ? 'Same weights, a third fewer sets, stop 3 reps short.' : mode() === 'ill' ? 'Same weights, one set fewer, stop 2–3 reps short.' : s.cue)}${out.length ? ` Left out: ${esc(out.map(x => x.ex.name.toLowerCase()).join(', '))}.` : ''}${!started() && prev ? ` Last session: ${esc(plan().sessions[prev.plan].name)}, ${L.show(prev.date)}.` : ''}</p>${started() ? '' : skip()}</section>
  <ol class="lifts">${withGone(list.filter(x => x.count).map(x => [x.ex, x.ex.id === openId ? viewOpen(x) : `<li class="shut ${x.full ? 'full' : ''}" id="l-${x.ex.id}"><button data-do="open" data-id="${x.ex.id}"><b>${esc(x.ex.name)}</b><span>${esc(x.done.length ? L.write(x.done, x.ex.unit) : goal(x))}${x.full ? verdict(x) : ''}</span></button>${grip(x.ex)}</li>`]), s)}</ol>${viewOrder(list, s)}
  <details id="add" class="more" ${ui.add ? 'open' : ''}><summary>Add an exercise</summary><div class="form"><label>Exercise<select id="addex" data-in="addex">${pickEx(id)}</select></label>${ui.swap ? '' : viewNew()}</div></details>`;
}
/* taken out or swapped, for today or for good */
const forNow = () => ui.date === today() ? 'today' : 'on this day';
// What's out today keeps a line in its place, so it's easy to put back
function withGone(rows, s) {
  const list = planEx(), sw = swaps(), at = rows.map(([ex]) => ex.slot && sw[ex.slot] != null ? ex.slot : ex.id), html = rows.map(r => r[1]);
  list.forEach((e, i) => { if (sw[e.id] !== '' || rows.some(([ex]) => ex.id === e.id)) return; let j = -1; for (let n = i - 1; n >= 0 && j < 0; n--) j = at.lastIndexOf(list[n].id);
    at.splice(j + 1, 0, e.id); html.splice(j + 1, 0, `<li class="gone"><p>${esc(e.name)} is out ${forNow()}</p><button class="quiet" data-do="putback" data-id="${e.id}">Put it back</button><button class="quiet" data-do="keepswap" data-id="${e.id}">Leave it out of every ${esc(s.name)}</button></li>`); });
  if (ui.out?.date === ui.date && ui.out.slot === null && !rows.some(([ex]) => ex.id === ui.out.id)) html.push(`<li class="gone"><p>${esc(ui.out.name)} is out ${forNow()}</p><button class="quiet" data-do="putback" data-id="">Put it back</button></li>`);
  return html.join('');
}
const viewKept = (k, s) => { const l = Object.entries(s.swap ?? {}).filter(([id, v]) => typeof v?.to === 'string' && s.base.some(e => e.id === id)), name = to => [...Object.values(plan().sessions).flatMap(x => x.base)].find(e => e.id === to)?.name ?? to;
  return l.length ? `<div class="kept"><p>Changed in every ${esc(s.name)}</p><ul>${l.map(([id, v]) => `<li><span>${esc(s.base.find(e => e.id === id).name)}${v.to ? `, now ${esc(name(v.to))}` : ', left out'}</span><button class="quiet" data-do="unkeep" data-id="${esc(id)}">Put it back</button></li>`).join('')}</ul></div>` : ''; };
const viewSwap = x => {
  const { ex } = x, id = ex.id, slot = slotOf(id), stays = slot === id && swaps()[id] != null, many = all().filter(q => q.count).length > 1, s = plan().sessions[sessionId()], left = !x.full && after(id);
  return `<div class="ends">${left ? `<button class="quiet" data-do="later" data-id="${id}">Busy? Do it later</button>` : ''}${x.full || stays ? '' : `<span class="swap"><span aria-hidden="true">Swap</span><select id="s-${id}" data-in="swapex" data-id="${id}" aria-label="Swap ${esc(ex.name)} for another exercise">${pickEx(sessionId(), 'Swap it for', ui.swap === id)}</select></span>`}${many ? `<button class="quiet" data-do="dropex" data-id="${id}" aria-label="Remove ${esc(ex.name)}">Remove${x.done.length ? `, with its ${x.done.length === 1 ? 'set' : `${x.done.length} sets`}` : ''}</button>` : ''}</div>${ui.swap === id ? `<div class="form">${viewNew()}</div>` : ''}
  ${slot !== null && slot !== id ? `<div class="order"><p>Instead of ${esc(ex.instead)} ${forNow()}</p><button class="quiet" data-do="putback" data-id="${slot}">Back to ${esc(ex.instead)}</button><button class="quiet" data-do="keepswap" data-id="${slot}">Keep it for every ${esc(s.name)}</button></div>` : ''}`;
};
const setSlot = (slot, to, ex = {}) => save({ work: { plan: sessionId(), ...(slot === null ? {} : { swap: { [sessionId()]: { [slot]: to } } }), ex } });
// Sets you did stay in the log under the old exercise. Only what was left of it goes
const rest = e => e ? L.doneSets(e).length ? { sets: L.doneSets(e) } : null : undefined;
function swapFor(id, ex) {
  const slot = slotOf(id), e = D().work?.ex?.[id], r = rest(e), was = ui.open;
  ui.out = { date: ui.date, slot, id, entry: e ?? null, prev: slot === null ? null : swaps()[slot] ?? null, name: exOf(id).name }; if (slot === null) ui.out = null;
  setSlot(slot, ex.id === slot ? null : ex.extra ? ex.name : ex.id, { ...(r === undefined ? {} : { [id]: r }), ...(ex.extra ? { [ex.id]: { name: ex.name } } : {}) });
  if (slot === null || ex.extra) saveSets(ex.id, exercise(exOf(ex.id)).sets, ex.extra ? { name: ex.name } : {});
  Object.assign(ui, { open: ex.id, more: null, swap: null, name: null }); draw(); $('.open')?.scrollIntoView({ block: 'center' });
}
// Everything you train on other days, and what you added yourself before. Each is there once, and not when it's on today's page already
const everyEx = s => [...s.ex, ...s.base];
const pickEx = (id, first = 'Pick one', on = !ui.swap) => {
  const has = new Set(all().map(x => x.ex.id)), left = l => l.filter(e => !has.has(e.id) && has.add(e.id)).map(e => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('');
  const own = [...new Set(Object.values(S.days).flatMap(d => Object.entries(d?.work?.ex ?? {})).filter(([k, e]) => k.startsWith('x-') && e?.name).map(([k]) => k))].map(exOf).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const groups = [...Object.entries(plan().sessions).sort(([a], [b]) => (b === id) - (a === id)).map(([, s]) => [s.name, left(everyEx(s))]), ['Added before', left(own)]].filter(([, l]) => l);
  return `<option value="">${first}</option>${groups.map(([n, l]) => `<optgroup label="${esc(n)}">${l}</optgroup>`).join('')}<option ${ui.name == null || !on ? '' : 'selected'}>${NEW}</option>`;
};
const viewNew = () => ui.name == null ? '' : `<div class="two new"><label>What is it called?<input id="newname" data-in="newname" autocomplete="off" maxlength="60" value="${esc(ui.name)}"></label><button data-do="addex">${ui.swap ? 'Swap' : 'Add'}</button></div>`;
const addEx = ex => {
  if (swaps()[ex.id] === '') setSlot(ex.id, null);   // it was only out for today
  if (isExtra(ex.id) && !D().work?.ex?.[ex.id]?.sets) { if (ex.extra) begin(ex); saveSets(ex.id, exercise(ex).sets, ex.extra ? { name: ex.name } : {}); }
  Object.assign(ui, { open: ex.id, more: null, add: false, name: null }); draw(); $('.open')?.scrollIntoView({ block: 'center' });
};
const verdict = x => L.compare(x.ex, x.done, x.t.prev?.sets) === 1 && mode() !== 'deload' ? ' <em>better</em>' : '';
const machines = ({ ex, v }) => { const l = L.versions(ex), mine = L.others(S.days, ex.id); return [...new Set([...l.filter(n => n !== L.OTHER), ...(L.isOther(v) && v !== L.OTHER ? [v] : []), ...mine, ...l.filter(n => n === L.OTHER)])]; };
// Its name can be typed or corrected until it has been used on another day. Then it's picked from the list
function viewName({ ex, v }) {
  const id = `vn-${ex.id}`, typing = document.activeElement?.id === id ? document.activeElement.value : null, used = v !== L.OTHER && Object.keys(S.days).some(d => d !== ui.date && S.days[d]?.work?.ex?.[ex.id]?.v === v);
  return typing !== null || L.isOther(v) && !used ? `<label>Which machine is it?<input id="${id}" data-in="vname" data-id="${ex.id}" maxlength="40" autocomplete="off" placeholder="For example Technogym" value="${esc(typing ?? (v === L.OTHER ? '' : L.machine(v)))}"></label>` : '';
}
function viewOpen(x) {
  const { ex, t, sets, v, e } = x, id = ex.id, stall = mode() === 'deload' ? null : L.stalled(ex, S.days, sessionId(), ui.date, v), old = e?.note ? '' : L.history(S.days, id, { before: ui.date, variant: v, withDeload: true }).find(h => h.note)?.note;
  const range = mode() === 'deload' || ex.extra ? '' : `${ex.lo}–${ex.hi} ${ex.unit === 's' ? 'seconds' : 'reps'}${ex.per ? ` per ${ex.per}` : ''}.`;
  return `<li class="open" id="l-${id}"><div class="name"><h2>${esc(ex.name)}</h2>${grip(ex)}</div>
  <p class="was">${t.prev ? `Last time <b>${esc(L.write(t.prev.sets, ex.unit))}</b>${t.prev.date ? `, ${L.show(t.prev.date, L.DM)}` : ''}${ex.variants && !t.prev.v && t.prev.date ? ', machine not noted' : ''}` : L.isOther(v) ? 'First time on this machine' : 'First time'}</p>
  <p class="note">${esc([range, ex.cue, t.why].filter(Boolean).join(' '))}${old ? `<br>Your note: ${esc(old)}` : ''}</p>${stall ? `<p class="warn">${esc(stall.text)}</p>` : ''}
  <ol class="sets">${sets.map((s, i) => `<li class="${s.done ? 'done' : ''}">${ex.unit ? `<span class="n">Set ${i + 1}</span>` : `<input id="w-${id}-${i}" data-in="w" data-id="${id}" data-i="${i}" inputmode="decimal" autocomplete="off" value="${s.kg ?? ''}" placeholder="kg" aria-label="Set ${i + 1}, weight in kg"><span class="x" aria-hidden="true">×</span>`}
    <div class="st"><button data-do="rep" data-id="${id}" data-i="${i}" data-n="${ex.unit === 's' ? -5 : -1}" id="m-${id}-${i}" aria-label="Fewer">−</button><input id="r-${id}-${i}" data-in="r" data-id="${id}" data-i="${i}" inputmode="numeric" autocomplete="off" value="${s.r}" aria-label="Set ${i + 1}, ${ex.unit === 's' ? 'seconds' : 'reps'}"><button data-do="rep" data-id="${id}" data-i="${i}" data-n="${ex.unit === 's' ? 5 : 1}" id="p-${id}-${i}" aria-label="More">+</button></div>
    <button class="ok" data-do="set" data-id="${id}" data-i="${i}" id="t-${id}-${i}" aria-pressed="${!!s.done}" aria-label="Set ${i + 1} done"><svg viewBox="0 0 24 24"><path d="M5 12.5l5 5L19 7"/></svg></button>${i === sets.length - 1 || s.fail ? `<label class="tick fail"><input type="checkbox" id="f-${id}-${i}" data-in="fail" data-id="${id}" data-i="${i}" ${s.fail ? 'checked' : ''} aria-label="Set ${i + 1} to failure">To failure</label>` : ''}</li>`).join('')}</ol>
  ${viewHold(x)}<p class="warn" id="odd" ${oddOf(x) ? '' : 'hidden'}>${esc(oddOf(x))}</p>
  ${viewSwap(x)}
  <details class="more" id="more" data-id="${id}" ${ui.more === id ? 'open' : ''}><summary>${v === L.OTHER ? 'Name this machine, sets, rest, note' : L.versions(ex) && v !== L.USUAL ? `${esc(L.machine(v))}, sets, rest, note` : L.versions(ex) ? 'Machine, sets, rest, note' : 'Sets, rest, note'}</summary><div class="form">
    ${L.versions(ex) ? `<label>Machine<select id="v-${id}" data-in="v" data-id="${id}">${machines(x).map(n => `<option value="${esc(n)}" ${n === v ? 'selected' : ''}>${esc(L.machine(n))}</option>`).join('')}</select></label>${viewName(x)}` : ''}
    <div class="two"><button data-do="addset" data-id="${id}">Add a set</button><button data-do="dropset" data-id="${id}" ${sets.length < 2 || sets.at(-1).done ? 'disabled' : ''}>Remove a set</button></div>
    <div class="pause"><span>Rest after a set</span><div class="st"><button data-do="restby" data-id="${id}" data-n="-15" id="rl-${id}" aria-label="15 seconds less">−</button><output id="ro-${id}">${L.mmss(L.restFor(ex, S.plan.rest))}</output><button data-do="restby" data-id="${id}" data-n="15" id="rm-${id}" aria-label="15 seconds more">+</button></div></div>
    <label>Seat, pin, how it felt<input id="n-${id}" data-in="lnote" data-id="${id}" autocomplete="off" value="${esc(e?.note)}"></label></div></details></li>`;
}
const oddOf = x => x.sets.map(s => L.odd(x.ex, s.kg, x.t.prev)).find(Boolean) ?? '';
function viewPaste() {
  const got = ui.paste.trim() ? readAll() : [], good = got.filter(g => !g.bad);
  return `<label>Or type the whole session, one exercise a line<textarea id="paste" data-in="paste" rows="4" placeholder="incline 20 10 10 9&#10;pulldown 50 12 11, then 45 10">${esc(ui.paste)}</textarea></label><div id="read">${viewRead(got, good)}</div>`;
}
// A typed line with a weight that can't be right waits in the box: once saved, it would set the next target
const readAll = () => L.readNotes(plan(), sessionId(), S.days, ui.paste).map(g => { if (g.bad) return g; const o = oddOf({ ...exercise(g.ex), sets: g.sets }); return o.startsWith('Is ') ? { line: g.line, bad: o } : { ...g, odd: o }; });
const viewRead = (got, good) => got.length ? `<ul>${got.map(g => `<li class="${g.bad ? 'warn' : ''}">${g.bad ? `${esc(g.line)}: ${g.bad}` : `<b>${isExtra(g.ex.id) ? 'Extra: ' : ''}${esc(g.ex.name)}</b> ${esc(L.write(g.sets, g.ex.unit))}${g.note ? `. ${esc(g.note)}` : ''}${g.odd ? `<span class="warn">${esc(g.odd)}</span>` : ''}`}</li>`).join('')}</ul>${good.length ? `<button class="main" data-do="paste">Save ${good.length} ${good.length === 1 ? 'exercise' : 'exercises'}</button>` : ''}` : '';

function viewDay() {
  const d = D(), todo = planned(), lift = lifting(), b = d.bjj ?? {}, next = L.upcoming(plan(), S.days, L.shift(ui.date, 1)), day = [1, 2, 3, 4, 5, 6, 7].map(n => L.shift(ui.date, n)).find(x => plan().sessions[plan().week[L.dow(x)].do]);
  const out = d.off && !b.done, off = lift ? viewLift() : `<section class="head"><h1>${out ? 'Didn’t train' : todo === 'bjj' ? 'BJJ day' : 'Rest'}</h1><p class="note">Next: ${esc(plan().sessions[next.id].name)} on ${L.show(day, { weekday: 'long' })}.</p>${out ? `<button class="quiet" data-do="on">${ui.date === today() ? 'I’m training after all' : 'I did train'}</button>` : b.done ? '' : skip()}</section>`;
  const tape = L.dow(ui.date) === 6 || d.waist || d.arm ? `<section class="form two"><label>Waist, cm<input id="waist" data-in="tape" inputmode="decimal" autocomplete="off" value="${d.waist ?? ''}"></label><label>Flexed arm, cm<input id="arm" data-in="tape" inputmode="decimal" autocomplete="off" value="${d.arm ?? ''}"></label></section>` : '';
  const text = L.dayText(plan(), S.days, ui.date);
  const bjj = lift || out || todo !== 'bjj' && !b.done ? '' : `<section><button data-do="tab" data-tab="bjj">${b.done ? `${L.KINDS[L.kind(b)]} logged` : 'Log BJJ'}</button></section>`;
  return `${viewUndo()}${off}${bjj}${tape}${lift || out ? '' : '<section><button data-do="lift">Lift today instead</button></section>'}
  <section class="form"><label>Notes<textarea id="note" data-in="note" rows="2">${esc(d.note)}</textarea></label>${lift && made(all()) ? viewFinish() : `<button data-do="copy" data-what="day" ${text.includes('\n') ? '' : 'disabled'}>Copy the day for Claude</button>`}</section>`;
}
/* ---------- BJJ ---------- */
const NEW = 'Something else';
const steps = m => { const s = Object.hasOwn(STEPS, m) ? STEPS[m] : null, n = s?.say.length; return s ? `<details class="more steps-of" data-steps="${esc(m)}" ${ui.steps === m ? 'open' : ''}><summary>${n > 1 ? 'Step by step' : 'What it looks like'}${s.from ? `, ${s.from}` : ''}</summary><ol class="figs" tabindex="0" aria-label="${esc(m)}, step by step">${s.say.map((t, i) => `<li style="width:${Math.round(Math.min(280, Math.max(170, 230 * s.r)))}px"><div style="aspect-ratio:${s.r};background-image:url(bjj/${s.f}.webp);background-position:0 ${n > 1 ? i / (n - 1) * 100 : 0}%"></div><p>${n > 1 ? `<b>${i + 1}</b> ` : ''}${t}</p></li>`).join('')}</ol><p class="credit">Photos: US Army, TC 3-25.150</p></details>` : ''; };
const pickMove = has => { const known = Object.values(MOVES).flat(), own = L.moveLog(S.days).map(x => x.m).filter(m => !known.includes(m)).sort(), left = l => l.filter(m => !has.includes(m)).map(m => `<option>${esc(m)}</option>`).join('');
  return `<label>Add a technique<select id="addmove" data-in="addmove"><option value="">Pick one</option>${own.length ? `<optgroup label="Yours">${left(own)}</optgroup>` : ''}${Object.entries(MOVES).map(([g, l]) => `<optgroup label="${g}">${left(l)}</optgroup>`).join('')}<option ${ui.newmove == null ? '' : 'selected'}>${NEW}</option></select></label>${ui.newmove == null ? '' : `<div class="two new"><label>What is it called?<input id="newmove" data-in="newmove" autocomplete="off" maxlength="60" value="${esc(ui.newmove)}"></label><button data-do="newmove">Add</button></div>`}`; };
function viewBjj() {
  const b = D().bjj ?? {}, k = L.kind(b), open = k === 'open', now = L.moves(b), log = L.moveLog(S.days), past = log.map(x => ({ m: x.m, at: x.at.filter(a => a.date !== ui.date) })).filter(x => x.at.length), from = L.shift(today(), -28), n = Object.keys(S.days).filter(d => d > from && S.days[d].bjj?.done).length;
  const kinds = `<div class="kinds" role="group" aria-label="What was it?">${Object.entries(L.KINDS).map(([id, name]) => `<button data-do="kind" data-k="${id}" aria-pressed="${!!b.done && k === id}">${name}</button>`).join('')}</div>`;
  const card = (x, i) => { const was = log.find(l => l.m === x.m)?.at.find(a => a.date < ui.date && a.cue); return `<li><div class="name"><h3>${esc(x.m)}</h3><button class="off" data-do="dropmove" data-i="${i}" aria-label="Take out ${esc(x.m)}">×</button></div>${was ? `<p class="note">${L.show(was.date, L.DM)}: ${esc(was.cue)}</p>` : ''}<label>Cues<textarea id="cue-${i}" data-in="cue" data-i="${i}" rows="2" placeholder="What to remember">${esc(x.cue)}</textarea></label>${steps(x.m)}</li>`; };
  return `${viewUndo()}<section class="head"><h1>BJJ</h1><p class="note">${b.done || !D().off ? n ? `${n} ${n === 1 ? 'session' : 'sessions'} in four weeks` : 'What did you train?' : 'Didn’t train'}</p>${kinds}${b.done || D().off || lifting() ? '' : skip()}</section>
  ${b.done ? `<section class="form learned"><h2>${open ? 'What I worked on' : 'What I learned'}</h2>${now.length ? `<ul>${now.map(card).join('')}</ul>` : ''}${pickMove(now.map(x => x.m))}<label>${now.length ? 'Anything else' : 'Or in your own words'}<textarea id="taught" data-in="taught" rows="3">${esc(b.taught)}</textarea></label><label>What I struggled with<textarea id="stuck" data-in="stuck" rows="2">${esc(b.stuck)}</textarea></label><button data-do="copy" data-what="day">Copy the day for Claude</button><button class="quiet" data-do="unbjj">Remove this ${open ? 'open mat' : 'class'}</button></section>` : ''}
  ${past.length ? `<section><h2>My cues</h2>${past.map(x => `<details class="hist cues"><summary><b>${esc(x.m)}</b><span>${x.at.length > 1 ? `${x.at.length} times` : L.show(x.at[0].date, L.DM)}</span></summary><ol>${x.at.slice(0, 12).map(a => `<li><button data-do="day" data-to="bjj" data-d="${a.date}">${L.show(a.date, L.DM)}</button><span class="${a.cue ? '' : 'note'}">${esc(a.cue) || 'No cues'}</span></li>`).join('')}</ol>${steps(x.m)}</details>`).join('')}</section>` : ''}`;
}
const addMove = m => { m = m.trim(); if (!m) return; const l = L.moves(D().bjj), all = [...Object.values(MOVES).flat(), ...L.moveLog(S.days).map(x => x.m)], same = all.find(x => x.toLowerCase() === m.toLowerCase()) ?? m; ui.newmove = null; if (!l.some(x => x.m === same)) save({ bjj: { moves: [...l, { m: same, cue: '' }] } }); draw(); };
// On BJJ days it opens on BJJ, unless there is lifting logged already
const pickMode = () => { if (ui.tab === 'day' || ui.tab === 'bjj') ui.tab = planned() === 'bjj' && !started() && ui.lift !== ui.date ? 'bjj' : 'day'; };
/* ---------- food ---------- */
// The page, and four that take its place: finding a food, how much of it, its label, and the camera
const SHORT = { c: 'C', f: 'F', p: 'P', x: 'Fi' }, SHOP = 'gym.shop.v1', PAGE = 40;
let goods = null, scan = null; ui.shop = ''; try { ui.shop = localStorage.getItem(SHOP) ?? ''; } catch { /* any shop */ }
// The product list is read once, the first time it's needed
const load = () => goods ??= fetch('products.txt').then(a => { if (!a.ok) throw 0; return a.text(); }).then(t => goods = F.stock(t)).catch(() => { goods = null; ui.noList = true; return null; }).finally(hits);
const here = () => goods?.lines ? goods : null, aside = () => ui.lab ?? ui.eat ?? ui.scan ?? ui.find ?? null;
const shut = () => { scan?.stop(); Object.assign(ui, { find: null, eat: null, lab: null, scan: null, net: null, brand: '', again: null }); };
const four = e => F.KEYS.map(k => `<i>${SHORT[k]} ${e[k] == null ? '?' : F.gram(F.part(e, k))}</i>`).join('');
const foodRow = (f, id, what, i, plus) => { const e = { ...f, g: f.g ?? f.last ?? f.u?.[1] ?? 100 }; return `<li class="shut"><button data-do="${what}" data-i="${i}" id="${id}"><b>${esc(f.n)}${f.b ? ` <small>${esc(f.b)}</small>` : ''}</b><span>${esc(F.amount(e))}</span><span class="mac">${four(e)}</span></button>${plus ? `<button class="plus" data-do="again" data-i="${i}" id="${id}-p" aria-label="Add ${esc(f.n)}, ${esc(F.amount(e))}">+</button>` : ''}</li>`; };
const sums = () => { const t = F.total(F.eaten(D())), g = S.plan.food ?? {}; return F.KEYS.map(k => `<div><b>${Math.round(t[k])}${g[k] > 0 ? '' : '<em>g</em>'}</b><span>${F.NAMES[k]}</span>${g[k] > 0 ? `<small>of ${g[k]} g</small><div class="bar"><i style="width:${Math.min(100, t[k] / g[k] * 100)}%"></i></div>` : ''}</div>`).join(''); };
// From other days: today's own list is right below
const usualNow = () => { const { [ui.date]: _, ...rest } = S.days, m = F.known(rest); return F.usual(S.days, ui.date, new Date().getHours()).filter(f => m.has(f.id)); };
const kcalSay = () => { const t = F.total(F.eaten(D())), g = S.plan.food?.k; return `${F.kcal(t.k)}${g > 0 ? ` of ${F.kcal(g)}` : ''} kcal`; };
function viewFood() {
  if (ui.lab) return viewLabel(); if (ui.eat) return viewEat(); if (ui.scan) return viewScan(); if (ui.find != null) return viewFind();
  const list = F.eaten(D()), g = S.plan.food ?? {}, no = F.total(list).unknown, kg = L.latest(S.days, '9999')?.kg, again = ui.again ??= usualNow().slice(0, 5);
  return `${viewUndo()}<section class="head"><h1>Food</h1><div id="sums" class="sums">${sums()}</div>
  <details id="goals" ${ui.goals ? 'open' : ''}><summary><span id="kcalsay">${kcalSay()}</span><u>Targets</u></summary><div class="form"><div class="two">${[...F.KEYS, 'k'].map(k => `<label>${k === 'k' ? 'Calories, kcal' : `${F.NAMES[k]}, g`}<input id="aim-${k}" data-in="foodaim" data-k="${k}" inputmode="numeric" autocomplete="off" value="${g[k] ?? ''}"></label>`).join('')}</div><p class="note">Leave one empty to only count it. For building muscle, 1.6 to 2.2 g of protein per kilo of body weight is usual${kg ? `: ${Math.round(kg * 1.6)} to ${Math.round(kg * 2.2)} g for you` : ''}.</p></div></details>
  <div class="${store.local ? 'add2' : 'form'}"><button class="main" data-do="find">Add food</button>${store.local ? '<button data-do="scan">Scan</button>' : ''}</div></section>
  ${again.length ? `<section><h2>Again</h2><ul class="foods">${again.map((f, i) => foodRow(f, `u-${i}`, 'usualfood', i, true)).join('')}</ul></section>` : ''}
  ${list.length ? `<section><h2>${ui.date === today() ? 'Today' : L.show(ui.date, { weekday: 'long' })}</h2><ul class="foods">${list.map((e, i) => foodRow(e, `e-${i}`, 'ate', i)).join('')}</ul>${no ? `<p class="note">Fibre isn’t known for ${no} ${no === 1 ? 'food' : 'foods'}.</p>` : ''}</section>` : again.length ? '' : `<section><p class="note">What you log shows up here, ready to add again with one tap.</p></section>`}`;
}
const pickBrand = () => { const [near, far] = here() ? F.brands(goods, ui.shop) : [[], []], o = l => l.map(([b, n]) => `<option value="${esc(b)}" ${b === ui.brand ? 'selected' : ''}>${esc(b)} (${n})</option>`).join(''); return near.length + far.length > 5 ? `<select id="brand" data-in="brand" aria-label="Brand"><option value="">All brands</option>${o(near)}${far.length ? `<optgroup label="Lidl in other countries">${o(far)}</optgroup>` : ''}</select>` : ''; };
const viewFind = () => `<section class="find"><div class="seek"><input id="find" data-in="find" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Food or brand" aria-label="Food or brand" value="${esc(ui.find)}"><button data-do="unfind">Cancel</button></div>
  <div class="two" id="shops"><select id="shop" data-in="shop" aria-label="Shop"><option value="">Any shop</option>${Object.entries(F.SHOPS).map(([k, n]) => `<option value="${k}" ${k === ui.shop ? 'selected' : ''}>${n}</option>`).join('')}</select><div id="brands">${ui.shop === 'L' ? pickBrand() : ''}</div></div><div id="hits">${viewHits()}</div></section>`;
const NET = { off: 'Can’t reach the product database. Check your signal, then try again.', busy: 'The product database is busy. Try again in a minute.' };
function viewHits() {
  const q = ui.find.trim(), mine = F.known(S.days), own = ui.shop ? [] : q ? F.search(S.days, q) : F.usual(S.days, ui.date, new Date().getHours()).slice(0, 20), had = new Set(own.map(f => f.id));
  const lines = here() ? F.find(goods, q, { shop: ui.shop, brand: ui.brand }) : [], list = lines.slice(0, ui.many).map(F.product).map(f => mine.get(f.id) ?? f).filter(f => !had.has(f.id)); for (const f of list) had.add(f.id);
  const net = ui.net?.q === q ? ui.net : null, more = (net?.list ?? []).filter(f => !had.has(f.id)); ui.hits = [...own, ...list, ...more];
  const rows = (l, from) => l.length ? `<ul class="foods">${l.map((f, i) => foodRow(f, `f-${i + from}`, 'eat', i + from)).join('')}</ul>` : '';
  return `${rows([...own, ...list], 0)}${lines.length > ui.many ? `<button class="quiet" data-do="many">Show more</button>` : ''}
  ${here() ? '' : ui.noList ? '<p class="note">The product list didn’t load. Everyday foods still work.</p><button class="quiet" data-do="reload">Try again</button>' : '<p class="note" role="status">Loading the products…</p>'}
  ${q && here() && !ui.hits.length ? '<p class="note">Nothing by that name.</p>' : ''}
  ${more.length ? `<h2>Online</h2>${rows(more, own.length + list.length)}` : ''}
  ${q.length > 2 && here() && store.local && lines.length <= ui.many ? net?.busy ? '<p class="note" role="status">Searching online…</p>' : net?.bad ? `<p class="warn" role="alert">${NET[net.bad]}</p><button class="quiet" data-do="net">Try again</button>` : net ? more.length ? '' : '<p class="note">Nothing more online.</p>' : '<button class="quiet" data-do="net">Search online</button>' : ''}
  ${q ? '<button class="quiet" data-do="label">Type it in from the label</button>' : ''}<p class="credit">Products: Open Food Facts, typed in by its users.</p>`;
}
function hits() { const h = $('#hits'); if (!h) return; h.innerHTML = viewHits(); const b = $('#brands'); if (ui.shop === 'L' && here() && !b.children.length) b.innerHTML = pickBrand(); }
// ui.eat: { f: the food, n: how many as typed, m: which measure, i: the entry being changed }
const choose = (f, i = null) => { ui.lab = ui.scan = null; ui.eat = { f, i, ...F.begin(f) }; draw(); scrollTo(0, 0); };
const grams = () => { const { f, n, m } = ui.eat, g = (L.num(n) ?? 0) * F.measures(f)[m][1]; return g > 0 && g <= 5000 ? L.round(g, 1) : 0; };
const nowIn = () => { const e = { ...ui.eat.f, g: grams() }; return `${F.KEYS.map(k => `<div><b>${e[k] == null ? '?' : F.gram(F.part(e, k))}${e[k] == null ? '' : '<em>g</em>'}</b><span>${F.NAMES[k]}</span></div>`).join('')}`; };
const nowSay = () => `${F.kcal(ui.eat.f.k * grams() / 100)} kcal${F.measures(ui.eat.f)[ui.eat.m][1] === 1 ? '' : ` in ${L.round(grams(), 1)} ${ui.eat.f.ml ? 'ml' : 'g'}`}`;
function viewEat() {
  const { f, n, m, i } = ui.eat, ms = F.measures(f);
  return `<section class="eat"><h2>${esc(f.n)}</h2>${f.b ? `<p class="note">${esc(f.b)}</p>` : ''}
  <div class="much"><div class="st"><button data-do="much" data-n="-1" aria-label="Less">−</button><input id="much" data-in="much" inputmode="decimal" autocomplete="off" value="${esc(n)}" aria-label="How much"><button data-do="much" data-n="1" aria-label="More">+</button></div>${ms.length > 1 ? `<select id="measure" data-in="measure" aria-label="Measured in">${ms.map(([t], j) => `<option value="${j}" ${j === m ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : `<span>${ms[0][0]}</span>`}</div>
  <div id="macs" class="sums">${nowIn()}</div><p class="note" id="nowsay">${nowSay()}</p>${F.odd(f) ? '<p class="warn">These numbers don’t add up. Compare them with the label.</p>' : ''}
  <button class="main" data-do="put" id="put" ${grams() ? '' : 'disabled'}>${i === null ? 'Add' : 'Save'}</button>
  <div class="ends">${i === null ? '' : '<button class="quiet" data-do="unfood">Remove</button>'}<button class="quiet" data-do="fixfood">Correct the numbers</button><button class="quiet" data-do="uneat">Cancel</button></div></section>`;
}
function viewLabel() {
  const l = ui.lab, u = l.ml ? 'ml' : 'g', box = (k, t, more = '') => `<label>${t}<input id="lab-${k}" data-in="lab" data-k="${k}" inputmode="decimal" autocomplete="off" value="${esc(l.v[k])}" ${more}></label>`;
  return `<section class="eat"><h2>${l.is ? 'Correct the numbers' : 'From the label'}</h2>${l.id?.startsWith('o:') && !l.is ? '<p class="note">This product isn’t in the list yet. Type its label once and it’s remembered.</p>' : ''}<div class="form"><label>Name<input id="lab-n" data-in="lab" data-k="n" autocomplete="off" maxlength="80" value="${esc(l.v.n)}"></label><p class="note">In 100 ${u}</p>
  <div class="two">${box('c', 'Carbs, g')}${box('f', 'Fat, g')}${box('p', 'Protein, g')}${box('x', 'Fibre, g', 'placeholder="If it’s there"')}${box('k', 'Calories, kcal', 'placeholder="Worked out"')}${box('u', `One ${esc(l.u?.[0] ?? 'serving')}, ${u}`, 'placeholder="If it helps"')}</div><p class="warn" id="labsay" role="alert" hidden></p><button class="main" data-do="labsave">Next</button><button class="quiet" data-do="unlab">Cancel</button></div></section>`;
}
function viewScan() {
  const s = ui.scan; return `<section class="eat"><h2>Scan</h2>${s.code ? s.bad ? `<p class="warn" role="alert">${NET[s.bad]}</p><div class="form"><button class="main" data-do="recode">Try again</button><button data-do="codelabel">Type it in from the label</button></div>` : `<p class="note" role="status">Looking up ${esc(s.code)}…</p>` : `<video id="cam" playsinline muted></video><p class="note" id="scansay" role="status">Starting the camera…</p>
  <div class="form"><div class="two new"><label>Number under the barcode<input id="code" inputmode="numeric" autocomplete="off"></label><button data-do="code">Look up</button></div><label>Or a photo of it<input type="file" id="shot" accept="image/*" capture="environment"></label></div>`}<button class="quiet" data-do="unscan">Cancel</button></section>`;
}
const scanSay = t => { const e = $('#scansay'); if (e) e.textContent = t; };
async function camera() { try { scan ??= await import('./scan.js'); } catch { scanSay('The scanner didn’t load. Type the number instead.'); return; } if ($('#cam')) scan.start($('#cam'), scanSay, lookUp); }
async function lookUp(code) {
  scan?.stop(); const me = ui.scan = { code }; draw(); const list = await load(), f = F.byCode(S.days, list ?? here(), code); if (ui.scan !== me) return; if (f) return choose(f);
  try { const n = await F.netCode(code); if (ui.scan !== me) return; if (n && !n.short) return choose(n); label({ id: `o:${code}`, ...n }); } catch (e) { if (ui.scan === me) { me.bad = e.message === 'busy' ? 'busy' : 'off'; draw(); } }
}
// A label to type in, or one to correct: is says the food was there already
const label = (f, is = false, i = null) => { ui.scan = null; ui.lab = { ...f, is, i, v: { n: f.n ?? '', c: f.c ?? '', f: f.f ?? '', p: f.p ?? '', x: f.x ?? '', k: f.k ?? '', u: f.u?.[1] ?? '' } }; draw(); scrollTo(0, 0); };
const saveFood = list => save({ food: list });
const eat = (f, g) => { const { last, g: _, t, ...e } = f; saveFood([...F.eaten(D()), { ...e, g, ...(ui.date === today() ? { t: Date.now() } : {}) }]); };

// Closes the session and asks Claude about it. The sets are saved as they're ticked, so this never decides what's kept
const setsIn = w => Object.values(w?.ex ?? {}).flatMap(L.doneSets), ended = w => !!w?.end && !setsIn(w).some(s => s.t > w.end);
function viewFinish() {
  const list = all(), n = made(list), left = total(list) - n, w = D().work, min = w.from ? Math.round((Math.max(...setsIn(w).map(s => s.t ?? 0)) - w.from) / 6e4) : 0, end = ended(w), label = end ? 'Ask for feedback again' : 'Finish and get feedback';
  return `<div id="finish">${end ? `<p role="status">Logged: ${n} ${n === 1 ? 'set' : 'sets'}${min > 4 && min < 240 ? ` in ${min} min` : ''}.</p>` : left > 0 ? `<p class="note">${left} ${left === 1 ? 'set isn’t' : 'sets aren’t'} ticked. ${left === 1 ? 'It counts' : 'They count'} as not done.</p>` : ''}
  ${can === '' ? `<a class="main" href="${door()}" target="_blank" rel="noopener" data-do="finish">${label}</a><p class="note">Copies the session and opens ${where()}. Paste it there.</p>` : `<button class="main" data-do="finish" ${can && !ui.busy ? '' : 'disabled'}>${label}</button>`}
  <button class="quiet" data-do="copy" data-what="day">Copy the day</button></div>`;
}

/* ---------- moving things in and out ---------- */
// A target that can't be right is never saved: it would be filled in at the gym
const aimsIn = t => t.trim() ? L.readTargets(plan(), S.days, t).map(g => { if (g.bad) return g; const { prev } = L.target(g.ex, S.days, g.k, L.shift(today(), 1), { variant: L.version(g.ex, S.days, g.k, '9999') }), o = g.sets.map(x => L.odd(g.ex, x.kg, prev)).find(Boolean) ?? ''; return o.startsWith('Is ') ? { line: g.line, bad: o } : { ...g, odd: o }; }) : [];
const viewAims = () => { const got = aimsIn(ui.aims), good = got.filter(g => !g.bad); return got.length ? `<ul>${got.map(g => `<li class="${g.bad ? 'warn' : ''}">${g.bad ? `${esc(g.line)}: ${esc(g.bad)}` : `<b>${esc(plan().sessions[g.k].name)}, ${esc(g.ex.name)}</b> ${esc(L.write(g.sets, g.ex.unit))}${g.odd ? `<span class="warn">${esc(g.odd)}</span>` : ''}`}</li>`).join('')}</ul>${good.length ? `<button class="main" data-do="aims">Save ${good.length} ${good.length === 1 ? 'target' : 'targets'}</button>` : ''}` : ''; };
const viewBack = () => {
  if (!ui.back.trim()) return ''; const b = L.readBackup(ui.back); if (b.bad) return `<p class="warn">${esc(b.bad)}</p>`;
  const ds = Object.keys(b.days).sort(), here = ds.filter(d => S.days[d]).length;
  return `<p>${ds.length ? `${ds.length} ${ds.length === 1 ? 'day' : 'days'}, up to ${L.show(ds.at(-1))}.` : 'A plan with no days yet.'}${here ? ` ${here} ${here === 1 ? 'is' : 'are'} already on this phone and will stay as they are here.` : ''}</p><button class="main" data-do="restore">${plan() ? 'Put it back' : 'Start with this'}</button>`;
};
const backBox = `<label>Paste it here<textarea id="back" data-in="back" rows="3" autocomplete="off"></textarea></label><div id="backsay"></div>`;
function viewStart() {
  const phone = /iPhone|iPad/.test(navigator.userAgent), app = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (phone && !app) return `<section class="head"><h1>Gym log</h1><p>Put it on your Home Screen first. It then opens like any other app, also without a signal.</p><ol class="steps"><li>Tap the Share button in Safari.</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open <b>Gym log</b> from your Home Screen.</li></ol></section>`;
  return `<section class="head"><h1>Gym log</h1><p>Bring your plan and results over from the training log on claude.ai: open its History, tap <b>Copy everything for the iPhone app</b>, and paste it here.</p><div class="form">${backBox}</div></section>`;
}
const viewData = () => `<section><h2>${store.local ? 'Your data' : 'Moving it'}</h2>
  <details id="aimbox" class="more"><summary>Paste new targets from Claude</summary><div class="form"><label>One exercise a line, under the session’s name<textarea id="aims" data-in="aims" rows="4" placeholder="Upper B&#10;shoulder press 15 x 10, 10, 10">${esc(ui.aims)}</textarea></label><div id="aimsay">${viewAims()}</div></div></details>
  ${store.local ? `<p class="note">Everything is on this phone only. Save a backup now and then.</p><div class="form"><button data-do="backup">Save a backup</button></div><details id="backbox" class="more"><summary>Put a backup back</summary><div class="form">${backBox}<label>Or choose the file<input type="file" id="file" accept=".json,.txt,application/json,text/plain"></label></div></details>` : `<div class="form"><button data-do="copy" data-what="all">Copy everything for the iPhone app</button></div>`}</section>`;

/* ---------- Claude ---------- */
const CHAT = 'gym.chat.v1'; let can = null, stop = null, soFar = '';
const keepChat = () => { ui.chat = ui.chat.slice(-24); while (ui.chat[0]?.role === 'assistant') ui.chat.shift(); try { ui.chat.length ? localStorage.setItem(CHAT, JSON.stringify(ui.chat)) : localStorage.removeItem(CHAT); } catch { /* the chat is only a convenience */ } };
const again = () => room ? 'My gym log as it is now. It replaces any earlier copy in this chat.\n\n' : '';   // the same chat gets it every time
const rules = () => L.forChat(plan(), S.days, today(), { date: ui.date, k: sessionId(), food: S.plan.food });
// Claude's words are text, never markup: escaped first, then only bold, bullets and paragraphs
const prose = t => esc(t).replace(/^#+\s*(.+)$/gm, '**$1**').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').split(/\n{2,}/).map(p => { const l = p.split('\n'), li = /^\s*(?:[-*•]|\d+[.)])\s+/, out = []; for (const x of l) { if (li.test(x)) { if (!Array.isArray(out.at(-1))) out.push([]); out.at(-1).push(x.replace(li, '')); } else if (x.trim()) out.push(x); } return out.map(x => Array.isArray(x) ? `<ul>${x.map(y => `<li>${y}</li>`).join('')}</ul>` : `<p>${x}</p>`).join(''); }).join('');
const logOf = m => {
  const { k: asked, got } = L.readLog(plan(), S.days, L.readAnswer(m.text).log, m.k), w = S.days[m.date]?.work, k = Object.values(w?.ex ?? {}).some(e => L.doneSets(e).length) ? w.plan : asked;
  return { k, got: got.map(g => { if (g.bad) return g; const { prev } = L.target(g.ex, S.days, k, m.date, { variant: L.version(g.ex, S.days, k, m.date) }), o = g.sets.map(s => L.odd(g.ex, s.kg, prev)).find(Boolean) ?? '', was = L.doneSets(w?.ex?.[g.ex.id]); return o.startsWith('Is ') ? { line: g.line, bad: o } : { ...g, odd: o, was: was.length ? L.write(was, g.ex.unit) : '' }; }) };
};
const aimsOf = m => aimsIn(L.readAnswer(m.text).targets);
const card = (title, items, i, what, saved, label) => { const n = items.filter(g => !g.bad).length; return items.length ? `<div class="card"><b>${esc(title)}</b><ul>${items.map(g => `<li class="${g.bad ? 'warn' : ''}">${g.bad ? `${esc(g.line)}: ${esc(g.bad)}` : `<b>${esc(g.ex.name)}</b> ${esc(L.write(g.sets, g.ex.unit))}${g.note ? `. ${esc(g.note)}` : ''}${g.was && !saved ? `<small>Replaces ${esc(g.was)}</small>` : ''}${g.odd ? `<small class="warn">${esc(g.odd)}</small>` : ''}`}</li>`).join('')}</ul>${saved ? '<p role="status">Saved</p>' : n ? `<button class="main" data-do="${what}" data-i="${i}">${label}</button>` : ''}</div>` : ''; };
const viewOff = (m, i, ds) => { const n = ds.filter(x => !x.bad).length; return ds.length ? `<div class="card"><b>Didn’t train</b><ul>${ds.map(x => `<li class="${x.bad ? 'warn' : ''}">${L.show(x.d)}${x.bad ? `: ${x.bad}` : ''}</li>`).join('')}</ul>${m.saved?.off ? '<p role="status">Saved</p>' : n ? `<button class="main" data-do="takeoff" data-i="${i}">Save ${n === 1 ? 'this day' : 'these days'}</button>` : ''}</div>` : ''; };
function viewTurn(m, i) {
  if (m.sent) return `<details class="me sent"><summary><span>${esc(m.sent)}</span><u>Show</u></summary>${esc(m.text).replace(/\n/g, '<br>')}</details>`;
  if (m.role === 'user') return `<div class="me">${esc(m.text).replace(/\n/g, '<br>')}</div>`;
  const a = L.readAnswer(m.text), aims = aimsOf(m), names = [...new Set(aims.filter(g => !g.bad).map(g => plan().sessions[g.k].name))], log = a.log ? logOf(m) : null;
  return `<div class="it">${prose(a.say)}${m.cut ? '<p class="note">The answer stopped here.</p>' : ''}${card(`New targets${names.length ? ` for ${names.join(' and ')}` : ''}`, aims.map(g => names.length > 1 && !g.bad ? { ...g, note: plan().sessions[g.k].name } : g), i, 'takeaims', m.saved?.aims, 'Save these targets')}${log ? card(`${plan().sessions[log.k].name}, ${L.show(m.date)}`, log.got, i, 'takelog', m.saved?.log, 'Save these sets') : ''}${viewOff(m, i, L.readOff(a.off, m.saved?.off ? {} : S.days, today()))}</div>`;
}
const START = ['How did my last session go?', 'Set the targets for my next session', 'Am I on track for my goal weight?'];
function viewAsk() {
  const cost = ui.chat.reduce((n, m) => n + (m.cost ?? 0), 0);
  return `<section class="head chat"><h1>Claude</h1>${ui.chat.length ? ui.chat.map(viewTurn).join('') : `<p class="note">Claude sees your plan and the last four weeks. Nothing changes in your log until you save it.</p>${can && !ui.busy ? `<div class="starts">${[...START, ...(Object.values(S.days).some(d => F.eaten(d).length) ? ['How was my food this week?'] : [])].map(q => `<button data-do="ask" data-q="${q}">${q}</button>`).join('')}</div>` : ''}`}
  ${ui.busy ? `<div class="it" id="now">${prose(L.readAnswer(soFar).say) || '<p class="note">Thinking…</p>'}</div>` : ''}<p class="warn" id="err" role="alert" ${ui.err ? '' : 'hidden'}>${esc(ui.err)}</p>
  <div class="form"><label>${ui.chat.length ? 'Your reply' : 'Your question'}<textarea id="q" data-in="q" rows="3" placeholder="Or tell it what you did today">${esc(ui.q)}</textarea></label>
  ${ui.sent && can === '' ? `<p role="status">Your session is copied. Paste it in ${where()}, then bring the answer back here.</p>` : ''}${ui.busy ? '<button data-do="halt">Stop</button>' : can === null ? '<button disabled>Connecting to Claude…</button>' : can ? '<button class="main" data-do="ask">Ask</button>' : `<a class="main" id="out" href="${door()}" target="_blank" rel="noopener" data-do="out">${ui.sent ? 'Copy it again and open Claude' : 'Copy it and open Claude'}</a>${ui.sent ? '' : `<p class="note">Your question is copied with your log. Paste it in ${where()}, then bring the answer back here.</p>`}<label>Claude’s answer<textarea id="got" data-in="got" rows="3">${esc(ui.got)}</textarea></label><button data-do="bring">Add the answer</button>`}
  ${ui.chat.length && !ui.busy ? '<button data-do="fresh">New chat</button>' : ''}</div>${cost ? `<p class="note">This chat has cost about $${cost.toFixed(2)}.</p>` : ''}</section>${can === '' ? viewRoom() : ''}${claude.keyed ? viewKey() : ''}`;
}
// One chat for everything, if you want: its link is kept on this phone, and every copy goes there
const ROOM = 'gym.room.v1'; let room = ''; try { room = L.readRoom(localStorage.getItem(ROOM) ?? '').url ?? ''; } catch { /* a new chat each time */ }
const door = () => room || 'https://claude.ai/new', where = () => !room ? 'Claude' : room.includes('/project/') ? 'your project' : 'your chat';
const viewRoom = () => `<section><details class="more" id="roombox" ${ui.roomBad ? 'open' : ''}><summary>${room ? 'Your chat in Claude' : 'Always use the same chat'}</summary><div class="form">${room ? `<p>Everything you copy opens <a href="${room}" target="_blank" rel="noopener">${where()}</a>.</p><button data-do="unroom">Use a new chat each time</button>`
  : `<p>Start a chat in your project in Claude, then paste its link here once. In a browser, that’s the address at the top while the chat is open.</p><label>Link to your chat<input id="room" data-in="room" type="url" inputmode="url" autocomplete="off" autocapitalize="off" placeholder="claude.ai/chat/…" value="${esc(ui.room)}"></label><p class="warn" role="alert" ${ui.roomBad ? '' : 'hidden'}>${esc(ui.roomBad)}</p><button data-do="room">Save the link</button>`}</div></details></section>`;
const viewKey = () => can ? `<section><details class="more" id="keybox"><summary>Your API key</summary><div class="form"><p class="note">Saved on this phone only. It isn’t in your backups.</p><button data-do="unkey">Remove the key</button></div></details></section>`
  : `<section><details class="more" id="keybox"><summary>Get answers right here instead</summary><div class="form"><p>This needs an API key from <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener">Claude Console</a>. It’s paid by use, separately from your Claude plan: a question costs a few cents. Set a monthly spend limit there first.</p><label>API key<input id="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-…"></label><p class="note">It’s saved on this phone only and sent only to Claude. It isn’t in your backups.</p><button data-do="key">Save the key</button></div></details></section>`;
async function ask(q, sent) {
  if (!q || ui.busy || !can) return;
  const m = { date: ui.date, k: sessionId() }, ctl = stop = new AbortController(); ui.chat.push({ role: 'user', text: q, ...(sent ? { sent } : {}) }); Object.assign(ui, { q: sent ? ui.q : '', err: '', busy: true }); soFar = ''; document.activeElement?.blur(); draw(); $('#now').scrollIntoView({ block: 'center' });
  const mine = () => stop === ctl;
  try {
    const a = await claude.ask(rules(), ui.chat.map(({ role, text }) => ({ role, content: text })), { signal: ctl.signal, onText: t => { if (!mine()) return; soFar = t; const e = $('#now'); if (e) e.innerHTML = prose(L.readAnswer(t).say) || '<p class="note">Thinking…</p>'; } });
    if (mine()) ui.chat.push({ role: 'assistant', text: a.text, cut: a.cut, cost: a.cost, ...m });
  } catch (e) {
    if (!mine()) return;
    if (!e.lost && soFar.trim()) ui.chat.push({ role: 'assistant', text: soFar, cut: true, ...m }); else { ui.chat.pop(); ui.q = q; }   // the question goes back in the box
    ui.err = e.say ?? 'Something went wrong. Your question is still here.'; if (e.off) can = '';
  }
  if (mine()) { stop = null; ui.busy = false; soFar = ''; keepChat(); if (ui.tab === 'ask') { draw(); [...document.querySelectorAll('.me')].at(-1)?.scrollIntoView({ block: 'start' }); } }
}

/* ---------- history ---------- */
function weeksOf() {
  const ds = Object.keys(S.days).filter(d => S.days[d].kg > 0).sort(), out = [];
  if (ds.length) for (let m = L.monday(ds[0]); m <= ds.at(-1); m = L.shift(m, 7)) { const w = L.weekWeight(S.days, m); if (w.avg) out.push({ m, ...w }); }
  return out;
}
const last = k => Object.keys(S.days).filter(d => S.days[d][k] > 0).sort().slice(-2).reverse().map(d => `${S.days[d][k]} cm on ${L.show(d, L.DM)}`).join(', before that ');
const viewFoodDays = () => { const ds = Object.keys(S.days).filter(d => F.eaten(S.days[d]).length).sort().reverse(); if (!ds.length) return ''; const l = ds.slice(0, 7).map(d => F.total(F.eaten(S.days[d]))), avg = k => l.reduce((n, t) => n + t[k], 0) / l.length;
  return `<section><h2>Food</h2><p class="note">${l.length > 1 ? `Average of the last ${l.length} days logged: ${F.kcal(avg('k'))} kcal, ${F.KEYS.map(k => `${F.NAMES[k].toLowerCase()} ${Math.round(avg(k))} g`).join(', ')}` : 'One day logged'}</p><ul class="bjj">${ds.slice(0, 14).map(d => { const t = F.total(F.eaten(S.days[d])); return `<li><button data-do="day" data-to="food" data-d="${d}">${L.show(d, L.DM)}</button><span>${F.kcal(t.k)} kcal<small>${F.KEYS.map(k => `${SHORT[k]} ${Math.round(t[k])}`).join('  ')}</small></span></li>`; }).join('')}</ul></section>`; };
function viewHistory() {
  const ws = weeksOf(), w = ws.at(-1);
  const now = today(), sl = L.sliding(plan(), S.days, now), tr = L.trend(plan(), S.days, now), n = tr.up.length + tr.same.length + tr.down.length;
  const classes = Object.keys(S.days).filter(d => S.days[d].bjj?.done).sort().reverse(), month = classes.filter(d => d > L.shift(now, -28)).length;
  const extras = [...new Set(Object.values(S.days).flatMap(d => Object.keys(d?.work?.ex ?? {})).filter(id => !Object.values(plan().sessions).some(s => s.ex.some(e => e.id === id))))].map(id => L.byId(plan(), Object.keys(plan().sessions)[0], id, S.days)).filter(ex => ex && L.history(S.days, ex.id).length);
  return `<section class="head"><h1>History</h1><button class="main" data-do="copy" data-what="brief">Copy 4 weeks for a new chat</button></section>
  <section><h2>Weight</h2>${ws.length > 1 ? '<div id="chart"><svg role="img" aria-label="Weekly average weight against the goal"></svg><div id="tip" hidden></div></div>' : `<p class="note">${w ? `${w.avg} kg in the week of ${L.show(w.m, L.DM)}. The chart starts with a second week.` : 'No weigh-ins yet.'}</p>`}${last('waist') ? `<p>Waist: ${last('waist')}</p>` : ''}${last('arm') ? `<p>Arm: ${last('arm')}</p>` : ''}</section>
  ${viewFoodDays()}${n ? `<section><h2>Strength</h2><p>Against four weeks ago: ${[[tr.up, 'up'], [tr.same, 'the same'], [tr.down, 'down']].filter(([l]) => l.length).map(([l, w]) => `${l.length} ${w}`).join(', ')}.${tr.down.length && sl.length < 3 ? ` Down: ${esc(tr.down.join(', '))}.` : ''}</p>${sl.length > 2 ? `<p class="warn">${sl.length} lifts went down twice in a row: ${esc(sl.join(', '))}. If sleep or energy is low too, your plan says to deload early.</p>` : ''}</section>` : ''}
  ${[...Object.entries(plan().sessions), ...(extras.length ? [[undefined, { name: 'Extras', ex: extras }]] : [])].map(([k, s]) => `<section><h2>${esc(s.name)}</h2>${s.ex.map(ex => {
    const h = L.history(S.days, ex.id, { session: k, withDeload: true }), one = h[0];
    const rows = h.slice(0, 12).map(r => { const then = h.find(q => q.date < r.date && (q.v ?? '') === (r.v ?? '') && S.days[q.date].work.mode !== 'deload'), c = S.days[r.date].work.mode === 'deload' ? 'deload' : then ? ['lower', 'same', 'better'][L.compare(ex, r.sets, then.sets) + 1] : ''; return `<li><button data-do="day" data-d="${r.date}">${L.show(r.date, L.DM)}</button><span>${esc(L.write(r.sets, ex.unit))}${r.v && r.v !== L.USUAL ? ` <small>${esc(L.machine(r.v))}</small>` : ''}${r.note ? ` <small>${esc(r.note)}</small>` : ''}</span><em class="${c}">${c}</em></li>`; });
    return one ? `<details class="hist"><summary><b>${esc(ex.name)}</b><span>${esc(L.write(one.sets, ex.unit))}</span></summary><ol>${rows.join('')}</ol></details>` : `<p class="hist none"><b>${esc(ex.name)}</b><span>${ex.last ? esc(L.write(ex.last, ex.unit)) : 'Not logged yet'}</span></p>`; }).join('')}</section>`).join('')}
  ${classes.length ? `<section><h2>BJJ</h2><p class="note">${month} ${month === 1 ? 'session' : 'sessions'} in four weeks</p><ul class="bjj">${classes.slice(0, 40).map(d => { const b = S.days[d].bjj; return `<li><button data-do="day" data-to="bjj" data-d="${d}">${L.show(d, L.DM)}</button><span>${[L.kind(b) === 'open' ? 'Open mat' : '', esc(L.moves(b).map(x => x.m).join(', ')), esc(b.taught)].filter(Boolean).join('. ') || (b.stuck ? '' : 'Class')}${b.stuck ? `<small>Struggled with: ${esc(b.stuck)}</small>` : ''}</span></li>`; }).join('')}</ul></section>` : ''}
  ${viewData()}`;
}
function chart() {
  const svg = $('#chart svg'); if (!svg) return;
  const ws = weeksOf(), g = plan().targets.goal, wd = svg.clientWidth || 320, ht = 230, L0 = 34, R = 12, T = 14, B = 28;
  const t0 = L.day(ws[0].m).getTime(), t1 = L.day(ws.at(-1).m).getTime(), lo = Math.floor(Math.min(g[0], ...ws.map(w => w.avg)) - .5), hi = Math.ceil(Math.max(...ws.map(w => w.avg)) + .5);
  const x = m => L0 + (L.day(m).getTime() - t0) / (t1 - t0) * (wd - L0 - R), y = v => T + (hi - v) / (hi - lo) * (ht - T - B), every = Math.ceil((hi - lo) / 5), ticks = []; for (let v = lo; v <= hi; v += every) ticks.push(v);
  const end = ws.at(-1); svg.setAttribute('viewBox', `0 0 ${wd} ${ht}`);
  svg.innerHTML = `<rect class="goal" x="${L0}" width="${wd - L0 - R}" y="${y(g[1])}" height="${y(g[0]) - y(g[1])}"/>${ticks.map(v => `<line class="gr" x1="${L0}" x2="${wd - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L0 - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
  <text x="${L0}" y="${ht - 6}">${L.show(ws[0].m, L.DM)}</text><text x="${wd - R}" y="${ht - 6}" text-anchor="end">${L.show(end.m, L.DM)}</text><path class="ln" d="${ws.map((w, i) => (i ? 'L' : 'M') + x(w.m) + ' ' + y(w.avg)).join('')}"/>${ws.map(w => `<circle class="pt" cx="${x(w.m)}" cy="${y(w.avg)}" r="4.5"/>`).join('')}
  <text class="gl" x="${L0 + 8}" y="${y(g[1]) - 7}">Goal ${g[0]}–${g[1]} kg</text><text class="lv" x="${x(end.m)}" y="${y(end.avg) - 12}" text-anchor="end">${L.round(end.avg, 1)} kg</text>`;
  const tip = $('#tip'); svg.onpointermove = svg.onpointerdown = e => { const px = e.clientX - svg.getBoundingClientRect().left, w = ws.reduce((a, b) => Math.abs(x(b.m) - px) < Math.abs(x(a.m) - px) ? b : a); tip.hidden = false; tip.textContent = `${L.show(w.m, L.DM)}: ${L.round(w.avg, 2)} kg, ${w.n} ${w.n === 1 ? 'weigh-in' : 'weigh-ins'}`; tip.style.left = Math.min(Math.max(x(w.m), 100), wd - 100) + 'px'; tip.style.top = y(w.avg) + 'px'; }; svg.onpointerleave = () => { tip.hidden = true; };
}

/* ---------- drawing ---------- */
const SAY = { late: 'Can’t reach your saved log. Keep going: it’s kept on this phone and sent later.', local: 'Kept on this phone only. Open the page again to send it.', risk: 'This browser can’t keep a copy. Leave the page open until this message goes.', sending: '', ok: '' };
function weighSay() {
  const mon = L.monday(ui.date), n = L.weekWeight(S.days, mon).n, l = L.latest(S.days, ui.date), kg = D().kg, need = plan().targets.weighIns;
  if (kg && l && Math.abs(kg - l.kg) > 4 && L.day(ui.date) - L.day(l.date) < 30 * 864e5) return `Is ${kg} right? Last was ${l.kg}.`;
  return n >= need ? `${n} this week` : `${n}/${need} this week`;
}
function say() { $('#say').textContent = SAY[S.status]; $('#say').hidden = !SAY[S.status]; }
function draw() {
  if (ui.tab === 'food' && ui.scan && !ui.scan.code && $('#cam')) return;   // drawing over the camera would stop it
  if (drag) { held = true; return; }   // never redraw under a finger that is moving an exercise
  const p = plan(), known = p && (S.sure.days || Object.keys(S.days).length || S.status === 'late' || S.status === 'local');
  if (known && !ui.opened) { ui.opened = true; pickMode(); }
  say(); for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-current', b.dataset.tab === ui.tab ? 'page' : 'false');
  $('#top').hidden = !known || !/^(day|bjj|food)$/.test(ui.tab) || ui.tab === 'food' && aside() != null;
  document.querySelector('nav').hidden = !!store?.local && !p;
  if (!known) { main.innerHTML = store?.local && !wrong ? viewStart() : wrong ? `<section class="head"><h1>The plan has a mistake</h1><p>In the plan, ${esc(wrong)}. Your logged sessions are safe. Ask Claude to fix <b>plan/current</b> in this page’s data.</p></section>` : S.sure.plan && !p ? '<section class="head"><h1>No plan yet</h1><p>Ask Claude to add your training plan to this page.</p></section>' : ''; return; }
  document.body.dataset.c = ui.tab === 'bjj' || ui.tab === 'food' ? ui.tab : ui.tab === 'day' && lifting() ? p.sessions[sessionId()].colour : '';
  $('#date').textContent = ui.date === today() ? `Today, ${L.show(ui.date, L.DM)}` : L.show(ui.date); $('#fwd').disabled = ui.date >= today();
  const kg = $('#kg'); if (document.activeElement !== kg) kg.value = D().kg ?? ''; $('#kgsay').textContent = weighSay();
  const f = document.activeElement?.id, sel = [document.activeElement?.selectionStart, document.activeElement?.selectionEnd], y = scrollY, shown = [...document.querySelectorAll('details.hist[open] b')].map(b => b.closest('section').querySelector('h2').textContent + b.textContent);
  main.innerHTML = ui.tab === 'day' ? viewDay() : ui.tab === 'bjj' ? viewBjj() : ui.tab === 'food' ? viewFood() : ui.tab === 'ask' ? viewAsk() : viewHistory();
  for (const b of document.querySelectorAll('details.hist b')) if (shown.includes(b.closest('section').querySelector('h2').textContent + b.textContent)) b.closest('details').open = true;
  scrollTo(0, y);
  const e = f && document.getElementById(f); if (e && main.contains(e)) { e.focus({ preventScroll: true }); try { if (sel[0] != null) e.setSelectionRange(...sel); } catch { /* not a text field */ } }
  if (ui.tab === 'history') chart();
  if (hold && ui.tab === 'day' && !$('.hold.on')) hold = null;   // the set was ticked by hand, or something else was opened
  clock();
}
// While you type, only what's around the field changes, never the field
function live() {
  if (!plan()) return;
  $('#kgsay').textContent = weighSay();
  const c = $('[data-what=day]'); if (c) c.disabled = !L.dayText(plan(), S.days, ui.date).includes('\n');
  const o = $('#odd'), id = o?.closest('.open').id.slice(2); if (o) { const t = oddOf(exercise(exOf(id))); o.textContent = t; o.hidden = !t; }
}
/* ---------- rest ---------- */
// The rest runs from the last set ticked today, so it's still right after leaving the app
let finished = false, before = null, sound = null, lock = null;
function resting() {
  const w = S.days[today()]?.work; let t = 0, id = '';
  for (const [k, e] of Object.entries(w?.ex ?? {})) for (const s of e?.sets ?? []) if (s.done && s.t > t) { t = s.t; id = k; }
  if (ui.date === today()) finished = lifting() && all().every(x => !x.count || x.full);
  const ex = t && plan().sessions[w.plan] && L.byId(plan(), w.plan, id, S.days), gone = (Date.now() - t) / 1000; if (!ex || finished || w.end >= t || gone < 0 || gone > 900) return null;
  const whole = L.restFor(ex, S.plan.rest); return { t, whole, left: whole - gone };
}
// A phone only lets a page make a sound after a tap. "Ambient" plays along with your music and is quiet when the phone is on silent
function wakeSound() { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; sound ??= new (window.AudioContext ?? window.webkitAudioContext)(); if (sound.state !== 'running') sound.resume().catch(() => {}); } catch { /* no sound here: the colour still says it */ } }
function beep(times = [0, .22]) {
  if (sound?.state !== 'running') return;
  for (const at of times) { const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime + at; o.frequency.value = 880; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + .01); g.gain.setValueAtTime(.5, t + .12); g.gain.linearRampToValueAtTime(0, t + .15); o.connect(g).connect(sound.destination); o.start(t); o.stop(t + .16); }
}
/* ---------- holding: a hang or a plank ---------- */
// Five seconds to get in place, then it counts up. Both hands are busy, so sound says when to start and when the target is reached
const LEAD = 5, inHold = () => (Date.now() - hold.from) / 1000;
let hold = null, stopped = 0, side = null, ticks = null;
const holdText = () => { const t = inHold(); return t < 0 ? [Math.ceil(-t), 'Get ready. Tap to cancel'] : [L.mmss(t), t < hold.goal ? `Target ${L.mmss(hold.goal)}. Tap to stop` : 'Target reached. Tap to stop']; };
function viewHold({ ex, sets }) {
  const i = sets.findIndex(s => !s.done); if (ex.unit !== 's' || i < 0 || ui.date !== today()) return '';
  const on = hold?.id === ex.id && hold.i === i, [n, t] = on ? holdText() : [], second = side?.id === ex.id && side.i === i;
  return `<button class="hold ${on ? 'on' : ''}" id="hold" data-do="hold" data-id="${ex.id}" data-i="${i}">${on ? `<b>${n}</b><span>${t}</span>` : second ? 'Start the other side' : sets.length > 1 ? `Start timer, set ${i + 1}` : 'Start timer'}</button>`;
}
function holding() {
  if (!hold) { clearInterval(ticks); ticks = null; return; } const t = inHold(), b = $('.hold.on'); if (t > 900) { hold = null; draw(); return; }
  if (t >= 0 && !hold.went) { hold.went = true; if (t < 2) beep([0]); } if (t >= hold.goal && !hold.rang) { hold.rang = true; if (t < hold.goal + 2) beep(); }
  if (b) holdText().forEach((x, i) => { const e = b.children[i]; if (e.textContent !== String(x)) e.textContent = x; });
  clock();
}
// The screen stays on while you rest, and a minute longer. false: the phone said no, so wait for the next tap
async function stayOn(on) {
  if (!on) { if (lock?.release) { lock.release().catch(() => {}); lock = null; } return; }
  if (lock !== null || document.hidden || !navigator.wakeLock) return; lock = 'asking';
  try { const l = await navigator.wakeLock.request('screen'); lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); } catch { lock = false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (lock === false) lock = null; if (sound && sound.state !== 'running') sound.resume().catch(() => {}); clock(); } });
function clock() {
  if (!plan()) return;
  const r = hold ? null : resting(), nav = document.querySelector('nav'), over = r && r.left <= 0;
  $('#rest').textContent = hold ? inHold() < 0 ? 'Get ready' : `Hold ${L.mmss(inHold())}` : !r ? 'Gym' : over ? `Go +${L.mmss(-r.left)}` : `Rest ${L.mmss(Math.ceil(r.left))}`;
  nav.classList.toggle('go', !!over && r.left > -60); nav.style.setProperty('--left', r && !over ? (r.left / r.whole).toFixed(3) : 0);
  if (over && r.left > -3 && before?.t === r.t && before.left > 0 && !document.hidden) beep();
  before = r; stayOn(!!hold || !!r && r.left > -60);
  const e = main.querySelector('[data-live=status]'); if (e) { const x = status(all()); if (e.textContent !== x) e.textContent = x; }
}
setInterval(() => { clock(); if (ui.at !== today()) { if (ui.date === ui.at) { ui.date = today(); ui.newmove = null; if (plan()) pickMode(); } ui.at = today(); if (!typing()) draw(); } }, 1000);
const typing = () => !!drag || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !/checkbox/.test(document.activeElement.type);
document.addEventListener('focusout', () => setTimeout(() => { if (held && !typing()) { held = false; draw(); } }, 250));

/* ---------- moving exercises ---------- */
const setOrder = ids => save({ work: { order: { [sessionId()]: L.inOrder(all(), ids, x => x.ex.id).map(x => x.ex.id) } } });
// What's half done stays open. Otherwise the first one left to do opens
function moved(ids, id) { const open = $('.open')?.id.slice(2), x = open && pick(open); setOrder(ids); ui.open = x && !x.full && (x.done.length || ui.open && open !== id) ? open : null; ui.more = null; }
const idsOf = ol => [...ol.children].filter(li => li.id).map(li => li.id.slice(2));
let drag = null;
function place() {
  const { li, ol, grab, y } = drag, box = e => e.getBoundingClientRect(); li.style.transform = '';
  for (let n = 0; n < 50; n++) {
    // The others move around the one in your hand, which must stay in place in the page or the finger loses it
    const top = y - grab, end = top + li.offsetHeight, a = li.previousElementSibling, b = li.nextElementSibling;
    if (b && end > box(b).top + box(b).height / 2) ol.insertBefore(b, li); else if (a && top < box(a).top + box(a).height / 2) ol.insertBefore(a, li.nextElementSibling); else break;
  }
  li.style.transform = `translateY(${y - grab - box(li).top}px)`;
}
function glide() { if (!drag) return; const by = drag.y < 90 ? -9 : drag.y > innerHeight - 140 ? 9 : 0; if (by && drag.on) { scrollBy(0, by); place(); } requestAnimationFrame(glide); }
main.addEventListener('pointerdown', e => {
  const g = e.target.closest('.grip'); if (!g || drag || e.button) return;
  const li = g.closest('li'); g.setPointerCapture(e.pointerId); drag = { li, ol: li.parentNode, p: e.pointerId, y: e.clientY, from: e.clientY, grab: e.clientY - li.getBoundingClientRect().top, was: idsOf(li.parentNode).join() }; glide();
});
main.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.p) return; drag.y = e.clientY; if (!drag.on && Math.abs(drag.y - drag.from) < 5) return; if (!drag.on) { drag.on = true; drag.li.classList.add('held'); } place(); });
const drop = e => { if (!drag || e.pointerId !== drag.p) return; const { li, ol, was, on } = drag, ids = idsOf(ol); drag = null; held = false; if (on && e.type === 'pointerup' && ids.join() !== was) moved(ids, li.id.slice(2)); draw(); };
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) main.addEventListener(t, drop);
// A call or another app can take the finger away without a word: let go, or the screen would stay still
const letGo = () => { if (drag) { drag = null; held = false; draw(); } };
addEventListener('blur', letGo); document.addEventListener('visibilitychange', letGo);
main.addEventListener('keydown', e => {
  const g = e.target.closest('.grip'), by = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!g || !by) return; e.preventDefault();
  const li = g.closest('li'), ids = idsOf(li.parentNode), id = li.id.slice(2), i = ids.indexOf(id), to = i + by; if (to < 0 || to >= ids.length) return;
  ids.splice(i, 1); ids.splice(to, 0, id); moved(ids, id); draw(); document.getElementById('g-' + id)?.scrollIntoView({ block: 'nearest' });
});

/* ---------- changes ---------- */
const pick = id => exercise(exOf(id)), sheet = id => { const x = pick(id); return { x, sets: x.sets.map(s => ({ ...s })) }; };
function saveSets(id, sets, extra = {}) {
  const x = pick(id), v = extra.v ?? x.v, w = { plan: sessionId(), mode: mode(), ex: { [id]: { sets: sets.map(s => ({ kg: s.kg ?? null, r: s.r ?? 0, done: !!s.done, ...(s.t ? { t: s.t } : {}), ...(s.fail ? { fail: true } : {}) })), ...extra, ...(v && v !== L.USUAL || x.e?.v ? { v } : {}) } } };
  if (!D().work?.from && ui.date === today() && sets.some(s => s.done)) w.from = Date.now();
  save({ work: w, ...(D().off && w.ex[id].sets.some(s => s.done) ? { off: false } : {}) });
}
const go = (d, tab) => { ui.date = d > today() ? today() : d; Object.assign(ui, { open: null, more: null, setup: false, paste: '', add: false, name: null, swap: null, out: null, undo: null, move: '', newmove: null }); shut(); if (tab) ui.tab = tab; draw(); scrollTo(0, 0); };
const flash = (b, t) => { const was = b.textContent; b.textContent = t; setTimeout(() => { if (b.isConnected) b.textContent = was; }, 2500); };
// A new exercise needs its name in the log before anything can be looked up by its id
const saveAims = good => { const t = {}; for (const g of good) (t[g.k] ??= {})[g.ex.id] = { from: today(), sets: g.sets.map(s => ({ kg: s.kg ?? null, r: s.r })), why: 'Agreed with Claude.' }; store.save('plan/targets', t); };
const saveRead = got => { for (const g of got) { if (g.ex.extra) begin(g.ex); saveSets(g.ex.id, g.sets.map(s => ({ ...s, done: true })), { ...(g.ex.extra ? { name: g.ex.name } : {}), ...(g.note ? { note: g.note } : {}) }); } };
const begin = ex => save({ work: { plan: sessionId(), ex: { [ex.id]: { name: ex.name } } } });
let tapped = 0, lastTap = '';
// After the last set the exercise closes and the next one comes up
function ticked(id, sets, s) {
  saveSets(id, sets); if (side?.id === id) side = null;
  if (s.done && sets.every(q => q.done)) { ui.open = ui.more = null; draw(); const o = $('.lifts .open'); (o ?? $('#finish')).scrollIntoView({ block: o ? 'center' : 'end' }); } else draw();
}
const DO = {
  tab: b => { const sub = ui.tab === 'food' && aside() != null; shut(); if (sub && b.dataset.tab === 'food') { draw(); return scrollTo(0, 0); } if (/^(day|bjj|food)$/.test(b.dataset.tab) && ui.tab === b.dataset.tab && ui.date !== today()) return go(today()); const back = ui.tab !== b.dataset.tab; ui.tab = b.dataset.tab; draw(); const o = $('.open'); if (back) scrollTo(0, 0); if (ui.tab === 'day' && o && started()) o.scrollIntoView({ block: 'center' }); },
  go: b => go(L.shift(ui.date, +b.dataset.n)), day: b => go(b.dataset.d, b.dataset.to ?? 'day'), lift: () => { ui.lift = ui.date; draw(); scrollTo(0, 0); },
  open: b => { ui.open = b.dataset.id; ui.more = null; draw(); $('.open').scrollIntoView({ block: 'nearest' }); },
  rep: b => { const { x, sets } = sheet(b.dataset.id), s = sets[b.dataset.i]; s.r = Math.max(0, (s.r || 0) + +b.dataset.n); ui.open = x.ex.id; saveSets(x.ex.id, sets); draw(); },
  set: b => {
    if (Date.now() - tapped < 400 && lastTap !== b.dataset.id) return; tapped = Date.now(); lastTap = b.dataset.id;   // a double tap must not tick the next exercise
    const { x, sets } = sheet(b.dataset.id), i = +b.dataset.i, s = sets[i], id = x.ex.id; ui.open = id;
    if (!s.done && !x.ex.unit && s.kg == null) { $(`#w-${id}-${i}`).focus(); return; }
    s.done = !s.done; if (s.done) { s.t = Date.now(); if (!s.r) s.r = x.ex.lo; } else delete s.t;
    ticked(id, sets, s);
  },
  hold: b => {
    const id = b.dataset.id, i = +b.dataset.i; if (Date.now() - stopped < 700) return; wakeSound();   // a double tap on stop must not start the next one
    if (!hold) { const { x, sets } = sheet(id); hold = { id, i, goal: sets[i].r || x.ex.lo, from: Date.now() + LEAD * 1000 }; ticks ??= setInterval(holding, 100); ui.open = id; draw(); return; }
    const t = Math.floor(inHold()), { goal } = hold; hold = null; stopped = tapped = Date.now(); lastTap = id; if (t < 1) { draw(); return; }
    // Walking back to the phone isn't part of it: up to three seconds past the target counts as the target
    let r = t > goal && t <= goal + 3 ? goal : t; const { x, sets } = sheet(id), s = sets[i]; ui.open = id;
    if (x.ex.per && !(side?.id === id && side.i === i)) { side = { id, i, r }; draw(); return; }
    if (x.ex.per) { r = Math.min(r, side.r); side = null; } Object.assign(s, { r, done: true, t: Date.now() }); ticked(id, sets, s);
  },
  // Yours for this exercise from now on, in every session
  restby: b => { const id = b.dataset.id, v = Math.min(600, Math.max(15, L.restFor(exOf(id), S.plan.rest) + +b.dataset.n)); ui.open = ui.more = id; store.save('plan/rest', { [id]: v }); draw(); },
  addset: b => { const { x, sets } = sheet(b.dataset.id), l = sets.at(-1); sets.push({ kg: l?.kg ?? null, r: l?.r ?? x.ex.lo, done: false }); ui.open = x.ex.id; saveSets(x.ex.id, sets); draw(); },
  dropset: b => { const { x, sets } = sheet(b.dataset.id); sets.pop(); ui.open = x.ex.id; saveSets(x.ex.id, sets); draw(); },
  addex: () => {
    const n = (ui.name ?? '').trim(); if (!n) { $('#newname').focus(); return; }
    // A name from the list is that exercise; anything else is new
    const got = Object.values(plan().sessions).flatMap(everyEx).find(e => e.name.toLowerCase() === n.toLowerCase()), ex = got ? exOf(got.id) : L.extra(n); if (ex.id === 'x-') return;
    if (!ui.swap) return addEx(ex); if (all().some(x => x.ex.id === ex.id)) { Object.assign(ui, { open: ex.id, more: null, swap: null, name: null }); return draw(); } swapFor(ui.swap, ex);
  },
  dropex: b => {
    const id = b.dataset.id, slot = slotOf(id), stays = slot === id && swaps()[id] != null, e = D().work?.ex?.[id] ?? null, put = stays ? null : slot;   // stays: only here for the sets done before it was swapped
    ui.out = { date: ui.date, slot: put, id, entry: e, prev: put === null ? null : swaps()[put] ?? null, name: exOf(id).name };
    setSlot(put, '', e ? { [id]: null } : {}); Object.assign(ui, { open: null, more: null, swap: null, name: null }); draw(); $('.lifts .gone')?.scrollIntoView({ block: 'nearest' });
  },
  putback: b => {
    const slot = b.dataset.id || null, o = ui.out?.date === ui.date && ui.out.slot === slot ? ui.out : null, now = slot && own().find(x => x.slot === slot && swaps()[slot]), r = now ? rest(D().work?.ex?.[now.id]) : undefined;
    setSlot(slot, o?.prev ?? null, { ...(r === undefined ? {} : { [now.id]: r }), ...(o?.entry ? { [o.id]: o.entry } : {}) }); ui.out = null; Object.assign(ui, { open: o?.id ?? slot, more: null, swap: null, name: null }); draw(); $('.open')?.scrollIntoView({ block: 'center' });
  },
  // From this day on, in this session. The plan itself isn't touched, so it can always go back
  keepswap: b => { const slot = b.dataset.id, k = sessionId(), to = swaps()[slot], root = planEx().find(e => e.id === slot)?.slot ?? slot; if (to == null) return; store.save('plan/swap', { [k]: { [root]: to === root ? null : { to, from: ui.date } } }); setSlot(slot, null); ui.out = null; draw(); },
  unkeep: b => { store.save('plan/swap', { [sessionId()]: { [b.dataset.id]: null } }); draw(); },
  paste: () => { const read = readAll(); saveRead(read.filter(g => !g.bad)); ui.paste = read.filter(g => g.bad).map(g => g.line).join('\n'); ui.setup = !!ui.paste; draw(); scrollTo(0, 0); },
  aims: () => { saveAims(aimsIn(ui.aims).filter(g => !g.bad)); ui.aims = aimsIn(ui.aims).filter(g => g.bad).map(g => g.line).join('\n'); draw(); const b = $('#aimbox'); b.open = true; if (!ui.aims) $('#aimsay').innerHTML = '<p role="status">Saved. They’re filled in the next time you do them.</p>'; },
  restore: () => { const b = L.readBackup(ui.back); if (b.bad) return; store.restore(b); ui.back = ''; ui.tab = 'day'; go(today()); },
  backup: async b => {
    const name = `gym-log-${today()}.json`, t = L.backup(S), file = new File([t], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); flash(b, 'Saved'); } catch (e) { if (e.name !== 'AbortError') DO.copy(b); } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); flash(b, 'Saved');
  },
  copy: async (b, own) => { const w = b.dataset.what, t = own ?? (w === 'day' ? L.dayText(plan(), S.days, ui.date) + (LINK && `\n\nThe full log: ${LINK}`) : w === 'brief' ? `${L.brief(plan(), S.days, today())}\n\n${LINK ? `The full log: ${LINK}` : 'If we agree on new targets, write them one exercise a line under the session’s name, like “Seated row 50 x 10, 10, 10”, so I can paste them into my log.'}` : L.backup(S)); try { await navigator.clipboard.writeText(t); flash(b, 'Copied'); return true; } catch { const a = document.createElement('textarea'); a.value = t; a.rows = 8; a.readOnly = true; a.setAttribute('aria-label', 'Text to copy'); b.after(a); a.focus(); a.select(); flash(b, 'Copy it from here'); } },
};
// Every entry is set to empty by name, because a save adds to what is there and never clears it by leaving it out
const empty = w => ({ from: null, end: null, order: null, swap: null, ex: Object.fromEntries(Object.keys(w?.ex ?? {}).map(id => [id, null])) });
Object.assign(DO, {
  off: () => { const w = D().work, had = started(), date = ui.date, was = !!D().off; save({ off: true, ...(had ? { work: empty(w) } : {}) }); go(date); if (had) { ui.undo = { say: 'Workout removed.', back: [[date, { work: w, off: was }]] }; draw(); } },
  on: () => { save({ off: false }); ui.lift = ui.date; draw(); scrollTo(0, 0); },
  undo: () => { const u = ui.undo; ui.undo = null; for (const [d, patch] of u.back) store.save('days/' + d, patch); go(u.back[0][0]); },
  move: () => {
    const to = $('#move').value, from = ui.date, w = D().work, say = t => { $('#movesay').textContent = t; $('#movesay').hidden = false; };
    if (!to || to === from) return say('Pick the day you trained.'); if (to > today()) return say('That day hasn’t come yet.'); if (L.didLift(S.days[to])) return say(`There’s already a workout on ${L.show(to)}.`);
    const old = S.days[to], fits = Object.fromEntries(Object.keys(old?.work?.ex ?? {}).map(id => [id, null]));
    store.save('days/' + to, { work: { ...w, away: !!w.away, ex: { ...fits, ...w.ex } }, off: false }); save({ work: empty(w) }); go(to);
    ui.undo = { say: `Moved here from ${L.show(from)}.`, back: [[from, { work: w }], [to, { work: { ...empty(w), plan: old?.work?.plan ?? w.plan, mode: old?.work?.mode ?? null, order: old?.work?.order ?? null, swap: old?.work?.swap ?? null }, off: !!old?.off }]] }; draw();
  },
  later: b => { const id = b.dataset.id, next = after(id).ex.id, ids = all().map(x => x.ex.id).filter(x => x !== id); ids.splice(ids.indexOf(next) + 1, 0, id); setOrder(ids); ui.open = next; ui.more = null; draw(); $('.open').scrollIntoView({ block: 'center' }); },
  usual: () => { save({ work: { order: { [sessionId()]: null } } }); ui.open = ui.more = null; draw(); },
  keep: () => { store.save('plan/order', { [sessionId()]: all().map(x => slotOf(x.ex.id)).filter(id => id !== null) }); draw(); },
  takeoff: b => { const m = ui.chat[b.dataset.i]; for (const x of L.readOff(L.readAnswer(m.text).off, S.days, today())) if (!x.bad) store.save('days/' + x.d, { off: true }); m.saved = { ...m.saved, off: true }; keepChat(); draw(); },
  finish: async b => {
    const s = plan().sessions[sessionId()], n = made(all()), sent = `${s.name}, ${L.show(ui.date, L.DM)}: ${n} ${n === 1 ? 'set' : 'sets'}`;
    const q = `I’ve finished this session:\n\n${L.dayText(plan(), S.days, ui.date)}\n\nGive me feedback on it against last time: what went well, what to watch and what to change. Then suggest targets for my next ${s.name}, only where they should differ from the next targets in my log.`;
    if (!ended(D().work)) save({ work: { end: Date.now() } });
    const show = () => { ui.tab = 'ask'; draw(); };
    if (can) { show(); return ask(q, sent); }
    ui.asked = q; ui.sent = sent;   // without Claude in here, the link opens it and the copy goes along
    if (await DO.copy(b, `${again()}${rules()}\n\n${q}`)) setTimeout(() => { show(); $('#got')?.scrollIntoView({ block: 'center' }); }, 600);
  },
  ask: b => ask(b.dataset.q ?? ui.q.trim()), halt: () => stop?.abort(),
  fresh: () => { ui.chat = []; ui.err = ui.asked = ui.sent = ui.got = ''; keepChat(); draw(); scrollTo(0, 0); },
  takeaims: b => { const m = ui.chat[b.dataset.i], good = aimsOf(m).filter(g => !g.bad); saveAims(good); m.saved = { ...m.saved, aims: true }; keepChat(); draw(); },
  takelog: b => {
    const m = ui.chat[b.dataset.i], { k, got } = logOf(m); go(m.date); ui.lift = m.date; if (!started()) ui.pick[m.date] = k;
    saveRead(got.filter(g => !g.bad)); m.saved = { ...m.saved, log: true }; keepChat(); ui.tab = 'day'; draw(); scrollTo(0, 0);
  },
  // The link opens Claude by itself; the copy has to start in the same tap
  out: b => { if (ui.q.trim()) ui.sent = ''; ui.asked = ui.q.trim() || ui.asked || START[0]; const past = ui.chat.length && !room ? `\n\nOur chat so far\n${ui.chat.map(m => `${m.role === 'user' ? 'Me' : 'You'}: ${m.text}`).join('\n\n')}` : ''; DO.copy(b, `${again()}${rules()}${past}\n\nMy question: ${ui.asked}`); },
  bring: () => {
    let t = ui.got.trim(); if (!t) { $('#got').focus(); return; }
    // Copied without its block marks: whatever reads as a target still counts
    const a = L.readAnswer(t); if (!a.targets && !a.log && !a.off) { const good = L.readTargets(plan(), S.days, t).filter(g => !g.bad); if (good.length) t += `\n\n\`\`\`targets\n${good.map(g => `${plan().sessions[g.k].name} ${g.ex.name} ${L.write(g.sets, g.ex.unit)}`).join('\n')}\n\`\`\``; }
    ui.chat.push({ role: 'user', text: ui.asked || ui.q.trim() || 'My question', ...(ui.sent ? { sent: ui.sent } : {}) }, { role: 'assistant', text: t, date: ui.date, k: sessionId() }); ui.got = ui.asked = ui.sent = ui.q = ui.err = ''; keepChat(); draw(); [...document.querySelectorAll('.it')].at(-1).scrollIntoView({ block: 'start' });
  },
  kind: b => { save({ bjj: { done: true, kind: b.dataset.k }, ...(D().off ? { off: false } : {}) }); draw(); },
  unbjj: () => { const b = D().bjj, date = ui.date; save({ bjj: { done: false, kind: null, taught: null, stuck: null, moves: null } }); go(date); ui.undo = { say: `${L.KINDS[L.kind(b)]} removed.`, back: [[date, { bjj: { done: true, kind: L.kind(b), taught: b.taught ?? null, stuck: b.stuck ?? null, moves: b.moves ?? null } }]] }; draw(); },
  newmove: () => addMove(ui.newmove ?? ''),
  dropmove: b => { const was = L.moves(D().bjj), date = ui.date, x = was[b.dataset.i]; if (!x) return; save({ bjj: { moves: was.filter(y => y !== x) } }); ui.undo = x.cue ? { say: `${x.m} taken out.`, back: [[date, { bjj: { moves: was } }]] } : null; draw(); if (x.cue) scrollTo(0, 0); },
  room: () => { const { url, bad } = L.readRoom(ui.room ?? ''); ui.roomBad = bad ?? ''; if (url) { room = url; ui.room = ''; try { localStorage.setItem(ROOM, url); } catch { /* until the app closes */ } } draw(); if (url) $('#roombox').open = true; else $('#room').focus({ preventScroll: true }); },
  unroom: () => { room = ''; try { localStorage.removeItem(ROOM); } catch { /* nothing kept */ } draw(); },
  key: () => { const k = $('#key').value.trim(); ui.err = claude.setKey(k) ? '' : 'That doesn’t look like a Claude API key. It starts with sk-ant-.'; if (!ui.err) can = 'key'; draw(); scrollTo(0, 0); },
  unkey: () => { claude.setKey(''); can = ''; draw(); },
  /* food */
  find: () => { shut(); Object.assign(ui, { find: '', many: PAGE, undo: null }); draw(); scrollTo(0, 0); $('#find').focus({ preventScroll: true }); if (!here()) { ui.noList = false; load(); } },   // in the same tap, or an iPhone keeps the keyboard shut
  unfind: () => { shut(); draw(); scrollTo(0, 0); }, many: () => { ui.many += PAGE; hits(); }, reload: () => { ui.noList = false; load(); hits(); },
  net: async () => { const q = ui.find.trim(), me = ui.net = { q, busy: true }; hits(); try { me.list = await F.netFind(q); } catch (e) { me.bad = e.message === 'busy' ? 'busy' : 'off'; } me.busy = false; if (ui.net === me) hits(); },
  eat: b => { const f = ui.hits[b.dataset.i]; if (f) choose(f); }, usualfood: b => { const f = ui.again?.[b.dataset.i]; if (f) choose(f); },
  again: b => { const f = ui.again?.[b.dataset.i]; if (!f || Date.now() - tapped < 400) return; tapped = Date.now(); lastTap = ''; eat(f, f.last); draw(); const now = document.getElementById(b.id); if (now) flash(now, '✓'); },
  ate: b => { const e = F.eaten(D())[b.dataset.i]; if (e) choose({ ...e, last: e.g }, +b.dataset.i); },
  much: b => { const x = ui.eat; x.n = String(F.step(L.num(x.n) ?? 0, +b.dataset.n, F.measures(x.f)[x.m][1])); $('#much').value = x.n; nowDraw(); },
  put: () => { const { f, i } = ui.eat, g = grams(); if (!g) return; if (i === null) eat(f, g); else saveFood(F.eaten(D()).map((e, j) => { if (j !== i) return e; const { last, ...n } = f; return { ...n, g, ...(e.t ? { t: e.t } : {}) }; })); shut(); draw(); scrollTo(0, 0); },
  unfood: () => { const { i } = ui.eat, was = F.eaten(D()), date = ui.date; saveFood(was.filter((_, j) => j !== i)); shut(); ui.undo = { say: `${was[i].n} removed.`, back: [[date, { food: was }]] }; draw(); scrollTo(0, 0); },
  uneat: () => { if (ui.find == null) shut(); else ui.eat = null; draw(); scrollTo(0, 0); }, fixfood: () => { const { f, i } = ui.eat; label({ ...f, last: grams() || f.last }, true, i); },
  label: () => { const q = ui.find.trim(); label({ n: q && q[0].toUpperCase() + q.slice(1) }); }, unlab: () => { ui.lab = null; if (!aside()) shut(); draw(); scrollTo(0, 0); },
  labsave: () => {
    const { v, is, i, ...l } = ui.lab, o = {}, bad = (k, t) => { const e = $('#labsay'); e.textContent = t; e.hidden = false; $(`#lab-${k}`).focus(); }, n = v.n.trim(); if (!n) return bad('n', 'Give it a name.');
    for (const k of [...F.KEYS, 'k', 'u']) { const t = String(v[k]).trim(), x = t ? L.num(t) : null; if (t && (x === null || x < 0 || x > (k === 'k' ? 905 : k === 'u' ? 5000 : 100))) return bad(k, k === 'k' ? 'Calories have to be between 0 and 905 in 100 g.' : k === 'u' ? 'That weight can’t be right.' : 'In 100 g there can be 0 to 100 g of it.'); o[k] = x; }
    if ([o.c, o.f, o.p].every(x => x === null)) return bad('c', 'Type at least one of carbs, fat and protein.'); if ((o.c ?? 0) + (o.f ?? 0) + (o.p ?? 0) + (o.x ?? 0) > 106) return bad('c', 'Together that is more than 100 g. Use the column for 100 g on the label.');
    const f = { id: l.id ?? `m:${Date.now().toString(36)}`, n, ...(l.b ? { b: l.b } : {}), c: o.c ?? 0, f: o.f ?? 0, p: o.p ?? 0, x: o.x, ...(l.ml ? { ml: true } : {}), ...(o.u ? { u: [l.u?.[0] ?? 'serving', o.u] } : {}), ...(l.q ? { q: l.q } : {}), ...(l.last ? { last: l.last } : {}) }; f.k = o.k ?? Math.round(F.energy(f)); choose(f, i);
  },
  scan: () => { shut(); ui.scan = {}; ui.undo = null; draw(); scrollTo(0, 0); camera(); }, unscan: () => { shut(); draw(); scrollTo(0, 0); }, recode: () => lookUp(ui.scan.code), codelabel: () => label({ id: `o:${ui.scan.code}` }),
  code: () => { const c = $('#code').value.replace(/\D/g, ''); if (!F.isCode(c)) return scanSay('A barcode has 8, 12 or 13 digits.'); lookUp(c); },
});
const nowDraw = () => { $('#macs').innerHTML = nowIn(); $('#nowsay').textContent = nowSay(); $('#put').disabled = !grams(); };
const text = k => e => save({ [k]: e.value }), IN = {
  kg: e => { const n = L.num(e.value); save({ kg: n > 30 && n < 250 ? n : null }); }, tape: e => { const n = L.num(e.value); save({ [e.id]: n > 10 && n < 200 ? n : null }); }, note: text('note'),
  move: e => { ui.move = e.value; }, addmove: e => { if (e.value === NEW) { ui.newmove ??= ''; draw(); $('#newmove').focus({ preventScroll: true }); } else { ui.newmove = null; e.value ? addMove(e.value) : draw(); } }, newmove: e => { ui.newmove = e.value; },
  cue: e => { const l = L.moves(D().bjj), x = l[e.dataset.i]; if (x) { x.cue = e.value; save({ bjj: { moves: l } }); } }, taught: e => save({ bjj: { taught: e.value } }), stuck: e => save({ bjj: { stuck: e.value } }),
  lnote: e => { const { sets } = sheet(e.dataset.id); ui.open = e.dataset.id; saveSets(e.dataset.id, sets, { note: e.value }); },
  // A new weight also goes to the sets you haven't done yet
  w: e => { const { sets } = sheet(e.dataset.id), i = +e.dataset.i, kg = L.num(e.value); sets.forEach((s, j) => { if (j === i || (j > i && !s.done)) { s.kg = kg; if (j !== i) $(`#w-${e.dataset.id}-${j}`).value = kg ?? ''; } }); ui.open = e.dataset.id; saveSets(e.dataset.id, sets); },
  r: e => { const { sets } = sheet(e.dataset.id); sets[e.dataset.i].r = Math.round(L.num(e.value) ?? 0); ui.open = e.dataset.id; saveSets(e.dataset.id, sets); },
  fail: e => { const { sets } = sheet(e.dataset.id); sets[e.dataset.i].fail = e.checked; ui.open = e.dataset.id; saveSets(e.dataset.id, sets); },
  sess: e => { ui.pick[ui.date] = e.value; ui.open = null; draw(); }, mode: e => { save({ work: { mode: e.value } }); ui.open = null; draw(); }, away: e => { save({ work: { away: e.checked } }); ui.open = null; draw(); },
  // Another machine has its own history, so sets not yet done get that machine's target
  v: e => { const id = e.dataset.id, x = pick(id), t = L.target(x.ex, S.days, sessionId(), ui.date, { variant: e.value, count: Math.max(x.count, 1), mode: mode() }); ui.open = ui.more = id; saveSets(id, x.sets.map((s, i) => s.done ? s : { ...(t.sets[i] ?? t.sets.at(-1)), done: false }), { v: e.value }); draw(); if (e.value === L.OTHER) $(`#vn-${id}`)?.focus({ preventScroll: true }); },
  vname: e => { const id = e.dataset.id, x = pick(id); ui.open = ui.more = id; saveSets(id, x.sets, { v: L.nameMachine(x.ex, {}, e.value) }); },
  aims: e => { ui.aims = e.value; $('#aimsay').innerHTML = viewAims(); }, back: e => { ui.back = e.value; $('#backsay').innerHTML = viewBack(); },
  find: e => { ui.find = e.value; ui.many = PAGE; hits(); if (scrollY) scrollTo(0, 0); }, brand: e => { ui.brand = e.value; ui.many = PAGE; hits(); },
  shop: e => { ui.shop = e.value; ui.brand = ''; ui.many = PAGE; try { localStorage.setItem(SHOP, ui.shop); } catch { /* until the app closes */ } $('#brands').innerHTML = ''; hits(); },
  much: e => { ui.eat.n = e.value; nowDraw(); }, measure: e => { const x = ui.eat, g = grams(); x.m = +e.value; x.n = F.measures(x.f)[x.m][1] === 1 ? String(g || 100) : '1'; $('#much').value = x.n; nowDraw(); },
  lab: e => { ui.lab.v[e.dataset.k] = e.value; $('#labsay').hidden = true; }, foodaim: e => { const n = L.num(e.value); store.save('plan/food', { [e.dataset.k]: n > 0 && n < 10000 ? Math.round(n) : null }); $('#sums').innerHTML = sums(); $('#kcalsay').textContent = kcalSay(); },
  swapex: e => { const id = e.dataset.id; if (e.value === NEW) { ui.swap = id; ui.name ??= ''; draw(); $('#newname').focus({ preventScroll: true }); } else { ui.name = ui.swap = null; const ex = e.value && exOf(e.value); ex ? swapFor(id, ex) : draw(); } },
  newname: e => { ui.name = e.value; }, addex: e => { if (e.value === NEW) { ui.swap = null; ui.add = true; ui.name ??= ''; draw(); $('#newname').focus({ preventScroll: true }); } else { ui.name = ui.swap = null; const ex = e.value && exOf(e.value); ex ? addEx(ex) : draw(); } }, room: e => { ui.room = e.value; }, q: e => { ui.q = e.value; }, got: e => { ui.got = e.value; },
  paste: e => { ui.paste = e.value; const got = readAll(); $('#read').innerHTML = viewRead(got, got.filter(g => !g.bad)); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) DO[b.dataset.do](b); if (plan() && resting()) { wakeSound(); if (lock === false) lock = null; } });
document.addEventListener('input', e => { const f = IN[e.target.dataset.in]; if (f) { f(e.target); live(); } });
main.addEventListener('toggle', e => { if (e.target.id === 'setup') ui.setup = e.target.open; if (e.target.id === 'add') ui.add = e.target.open; if (e.target.id === 'goals') ui.goals = e.target.open; if (e.target.dataset.steps) { if (e.target.open) ui.steps = e.target.dataset.steps; else if (ui.steps === e.target.dataset.steps) ui.steps = null; } if (e.target.id === 'more') { if (e.target.open) ui.more = ui.open = e.target.dataset.id; else if (ui.more === e.target.dataset.id) ui.more = null; } }, true);
main.addEventListener('focusin', e => { if (/^[wr]-|^much$|^aim-/.test(e.target.id)) e.target.select(); });
main.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; const go = { find: '', much: 'put', code: 'code' }[e.target.id]; if (go == null) return; e.preventDefault(); e.target.blur(); if (go) DO[go](); });
main.addEventListener('change', async e => { const f = e.target.id === 'shot' && e.target.files[0]; if (!f) return; scan?.stop(); $('#cam').hidden = true; scanSay('Reading the photo…'); let code; try { scan ??= await import('./scan.js'); code = await scan.photo(f); } catch { /* same answer as no barcode */ } if (ui.scan && !ui.scan.code) code ? lookUp(code) : scanSay('There’s no barcode to read in that photo. Get closer, or type the number.'); });
document.addEventListener('visibilitychange', () => { if (document.hidden) scan?.stop(); else if ($('#cam') && !$('#cam').hidden) camera(); });
// An iPhone lays its keyboard over the page. What you type in is kept above it, and the page can scroll far enough to see the rest
const view = window.visualViewport; let kb = 0;
view?.addEventListener('resize', () => {
  const h = Math.max(0, Math.round(innerHeight - view.height * view.scale)); if (h === kb) return; const up = h > kb; kb = h; document.body.style.setProperty('--kb', `${kb}px`); const e = document.activeElement; if (!up || !typing() || !main.contains(e)) return;
  const b = e.getBoundingClientRect(); if (b.bottom > view.offsetTop + view.height - 12 || b.top < view.offsetTop) scrollBy(0, b.top - Math.max(16, (view.height - b.height) / 3));
});
main.addEventListener('change', e => {
  if (e.target.dataset.in !== 'vname') return; const id = e.target.dataset.id, date = ui.date, x = pick(id), v = L.nameMachine(x.ex, S.days, e.target.value);
  if (v !== x.v) saveSets(id, x.sets, { v });
  // A little later, so a tap that ended the typing still lands. A machine you know fills in what is still empty
  setTimeout(() => {
    if (ui.tab !== 'day' || ui.date !== date || /^[wr]-|^vn-/.test(document.activeElement?.id ?? '')) return; const now = pick(id);
    if (now.v === v && now.t.prev && wants(now)) saveSets(id, now.sets.map((s, i) => s.done || s.kg != null ? s : { ...(now.t.sets[i] ?? now.t.sets.at(-1)), done: false, ...(s.fail ? { fail: true } : {}) }));
    draw();
  }, 350);
});
main.addEventListener('change', async e => { if (e.target.id === 'file' && e.target.files[0]) { ui.back = await e.target.files[0].text(); $('#backsay').innerHTML = viewBack(); } });
document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });   // Safari's own pinch: fast taps on + and − must never zoom
addEventListener('resize', () => { if (ui.tab === 'history') chart(); });

/* ---------- start ---------- */
const start = was => {
  try { ui.chat = JSON.parse(localStorage.getItem(CHAT)) ?? []; } catch { /* no chat kept */ }
  if (was?.ui) ui = { ...ui, ...was.ui, at: today(), busy: false };
  claude.ready().then(k => { can = k; if (ui.tab === 'history') return; if (typing()) held = true; else draw(); });
  store = open((s, remote) => { S = s; if (!remote) return say(); if (typing()) held = true; else draw(); });
  store.start();
};
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ ui }));
if (hot?.ready) hot.ready(start); else start(hot?.data);
