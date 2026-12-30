// What every screen shares: the log, what is on screen, and how a change is saved.
import * as L from './logic.js';
import * as T from './text.js';
import { open } from './store.js';

export const $ = s => document.querySelector(s);
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const today = () => L.iso(new Date());
export const ui = { tab: 'train', date: today(), at: today(), live: '', ex: '', edit: null, fail: false, sheet: '', arg: null, stack: [], say: '', pick: {}, set: {}, chat: [], q: '', got: '', err: '', busy: false, room: '', restOff: 0, restBy: 0, hold: null, find: '', warm: {}, muscles: 'week' };
export let store, S, status = 'ok';
export const hooks = { draw() {}, sheet() {}, toast() {}, wake() {}, how: () => null, door: () => '' };
export function start() { store = open((next, info) => { S = next; status = info.state; hooks.draw(info.remote); }); S = store.S; return store; }

/* ---------- pieces of the log ---------- */
export const D = (date = ui.date) => S.days[date] ?? {};
export const set = () => L.settings(S);
export const move = id => L.moveOf(S, id);
export const isToday = () => ui.date === today();
export const sessionOf = date => D(date).s;
export const dayId = (date = ui.date) => (L.trained(D(date)) || sessionOf(date) ? sessionOf(date).day : ui.pick[date] ?? L.upcoming(S, date));
export const modeOf = (date = ui.date) => sessionOf(date)?.mode ?? ui.set[date]?.mode ?? (L.deloading(S, date) ? 'deload' : 'full');
export const gymOf = (date = ui.date) => sessionOf(date)?.gym ?? ui.set[date]?.gym ?? '';
export const planned = date => S.plan.week[L.dow(date)];
export const colour = date => L.dayOf(S, dayId(date))?.colour ?? 'black';

// Everything the screen needs to know about one exercise today
export function item(id, date = ui.date) {
  const s = sessionOf(date) ?? { ex: {}, gym: gymOf(date) }, e = s.ex[id], day = dayId(date), slot = { ...L.slotOf(S, day, id), ...(e?.as ?? {}) }, m = move(id), mode = modeOf(date);
  const v = L.versionOf(S, m, s, date), all = L.dayOf(S, day)?.ex ?? [], base = slot.extra ? slot.sets : L.setCount(slot, mode, all), n = Math.max(e?.n ?? base, 0), done = L.setsOf(e);
  const sug = L.suggest(S, slot, day, date, { v, mode, count: Math.max(n, 1) }), count = Math.max(n, done.length);
  return { id, slot, m, e, v, n: count, sug, done, skip: !!e?.skip, full: !!e?.skip || count === 0 || done.length >= count, extra: !!slot.extra };
}
export function items(date = ui.date) {
  const s = sessionOf(date), own = L.dayOf(S, dayId(date))?.ex.map(x => x.id) ?? [], more = Object.entries(s?.ex ?? {}).filter(([id, e]) => !own.includes(id) && (e.add || L.setsOf(e).length)).map(([id]) => id);
  return L.inOrder([...own, ...more], s?.order ?? ui.set[date]?.order, x => x).map(id => item(id, date));
}
export const active = (date = ui.date) => ui.live === date || (!!sessionOf(date) && !sessionOf(date).end && L.trained(D(date)));
export function current(list = items()) { const l = list.filter(x => x.n > 0 || x.id === ui.ex); return l.find(x => x.id === ui.ex) ?? l.find(x => !x.full) ?? l.at(-1); }
export const ahead = (list, x) => list.filter(y => y.n && !y.full && y.id !== x?.id);

/* ---------- saving ---------- */
const clean = d => { for (const k of ['kg', 'waist', 'arm', 'note', 'off', 'class']) if (d[k] === null || d[k] === '' || d[k] === false || d[k] === undefined) delete d[k]; return Object.keys(d).length ? d : null; };
// Change one day through a function. label is what Undo will say
export function saveDay(change, label, tag, date = ui.date) { const d = JSON.parse(JSON.stringify(S.days[date] ?? {})); change(d); store.save({ [`days/${date}`]: clean(d) }, label, tag); }
export function saveSession(change, label, tag, date = ui.date) {
  const day = dayId(date), mode = modeOf(date), gym = gymOf(date), order = ui.set[date]?.order;
  saveDay(d => { d.s ??= { day, mode, ex: {}, ...(gym ? { gym } : {}), ...(order ? { order } : {}), ...(date === today() ? { start: Date.now() } : { end: 1 }) }; delete d.off; change(d.s, d); }, label, tag, date);
}
export const saveEntry = (id, change, label, tag, date) => saveSession(s => change((s.ex[id] ??= { sets: [] }), s), label, tag, date);
export const saveSet = (more, label, tag) => store.save({ set: { ...S.set, ...more } }, label, tag);
export const savePlan = (change, label, tag) => { const p = JSON.parse(JSON.stringify(S.plan)); change(p); store.save({ plan: p }, label, tag); };
let sayTimer; export function say(text, undo = false, more = null) { ui.say = text; ui.undo = undo; ui.more = more; clearTimeout(sayTimer); sayTimer = setTimeout(() => { ui.say = ''; hooks.toast(); }, undo || more ? 7000 : 4000); hooks.toast(); }

export function openSheet(name, arg = null, push = false) { if (push && ui.sheet) ui.stack.push([ui.sheet, ui.arg]); else ui.stack = []; ui.sheet = name; ui.arg = arg; hooks.sheet(true); }
export function closeSheet(all = true) { const back = all ? null : ui.stack.pop(); if (all) ui.stack = []; ui.sheet = back?.[0] ?? ''; ui.arg = back?.[1] ?? null; hooks.sheet(true); }
export function go(date, tab = 'train') { ui.date = date > today() ? today() : date; Object.assign(ui, { tab, ex: '', edit: null, fail: false, live: '' }); closeSheet(); hooks.draw(); scrollTo(0, 0); }
export async function copy(text, done = 'Copied') { try { await navigator.clipboard.writeText(text); say(done); return true; } catch { openSheet('text', text); return false; } }

/* ---------- small parts used on several screens ---------- */
const I = { gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', grip: '<path d="M5 9h14M5 15h14"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 12.500l5 5L19 7"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.500"/>', up: '<path d="M12 19V6M6 12l6-6 6 6"/>', down: '<path d="M12 5v13M6 12l6 6 6-6"/>',
  food: '<path d="M3.500 3v5a3.500 3.500 0 0 0 7 0V3M7 11.500V21M19 21V3c-3 2-4 5-4 10h4"/>', train: '<path d="M3 12h18M6.500 7v10M17.500 7v10M4 9.500v5M20 9.500v5"/>', progress: '<path d="M4 18l5-6 4 3 7-9M15 6h5v5"/>', plan: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', coach: '<path d="M4 5h16v11H11l-5 4v-4H4z"/>' };
export const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
export const head = (title, sub = '') => `<header class="head"><div><h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div><button class="round" data-do="sheet" data-sheet="settings" id="gear" aria-label="Settings">${icon('gear')}</button></header>`;
export const chips = (name, options, value, attr = '') => `<div class="chips" role="group">${options.map(([v, t]) => `<button data-do="${name}" data-v="${esc(v)}" ${attr} aria-pressed="${v === value}" id="${name}-${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
export const stepper = (id, value, act, unit, by = '') => `<div class="stepper"><button data-do="${act}" data-n="-1" ${by} id="${id}-l" aria-label="Less">−</button><output id="${id}">${value}${unit ? `<small> ${unit}</small>` : ''}</output><button data-do="${act}" data-n="1" ${by} id="${id}-m" aria-label="More">+</button></div>`;
export { L, T };
