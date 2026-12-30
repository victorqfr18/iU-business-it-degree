// Puts the screens together: drawing, taps, sheets, timers, sorting. What a screen shows lives in its own file.
import { L, T, S, ui, $, esc, icon, set, D, today, start, store, status, hooks, say, openSheet, closeSheet, active, items, sessionOf, dayId, savePlan, copy, current } from './state.js';
import * as train from './train.js';
import * as progress from './progress.js';
import * as plan from './plan.js';
import * as coach from './coach.js';
import * as food from './food.js';
import * as settings from './settings.js';
import * as draw from './draw.js';
const parts = [train, food, progress, plan, coach, settings], all = k => Object.assign({}, ...parts.map(p => p[k] ?? {})), TABS = [['train', 'Train'], ['food', 'Food'], ['progress', 'Progress'], ['plan', 'Plan'], ['coach', 'Coach']];
const views = { train: train.view, food: food.view, progress: progress.view, plan: plan.view, coach: coach.view }, sheets = all('sheets'), inputs = all('inputs');
let ready = false, sorting = null, wait = false, coming = !!window.claude?.use;   // coming: a saved log may still be on its way

/* ---------- drawing ---------- */
const typing = () => { const a = document.activeElement; return a?.matches?.('input:not([type=checkbox]):not([type=radio]),textarea,select') && a.closest('main,dialog') ? a : null; };
// The same markup leaves the page alone, and the field you were in stays the field you're in
function fill(box, html) {
  if (box.last === html) return; const a = document.activeElement, id = box.contains(a) ? a.id : '', at = id && a.selectionStart !== undefined ? (() => { try { return [a.selectionStart, a.selectionEnd]; } catch { return null; } })() : null, open = [...box.querySelectorAll('details')].map(d => d.open);
  box.innerHTML = box.last = html; box.querySelectorAll('details').forEach((d, i) => { if (open[i]) d.open = true; });
  if (id) { const n = document.getElementById(id) ?? null; n?.focus({ preventScroll: true }); if (at?.[0] != null && n?.setSelectionRange) try { n.setSelectionRange(...at); } catch { /* not a text field */ } }
}
const strip = () => (status === 'demo' ? '<p class="strip">Made-up data. Nothing here is saved. <button data-do="nodemo" id="nodemo">Start with my own</button></p>' : status === 'risk' ? '<p class="strip bad" role="alert">This phone isn’t keeping your log. Private browsing or a full phone can cause that. <button data-do="save" id="riskcopy">Save a backup</button></p>' : status === 'late' && ui.lateLong ? '<p class="strip">Some of this isn’t online yet. It’s safe here and is sent when there’s a signal.</p>' : '');
function drawAll(remote) {
  if (!ready || hooks.quiet || sorting) return; if (remote && typing()) { wait = true; return; } wait = false;
  const live = !!S.plan && ui.tab === 'train' && active(), main = $('main'); let html;
  try { html = S.plan ? views[ui.tab]() : coming ? '<section class="block"><h1>Topset</h1><p class="soft" role="status">Getting your log…</p></section>' : settings.welcome(); } catch (e) { console.error(e); html = '<section class="block"><h1>Something went wrong here</h1><p>Your log is safe. Save a backup, then open the app again.</p><button class="main" data-do="save" id="save3">Save a backup</button><button data-do="home" id="home">Go to today</button></section>'; }
  document.body.dataset.live = live ? '1' : ''; document.body.dataset.tab = S.plan ? ui.tab : 'welcome'; $('#strip').innerHTML = strip(); fill(main, html); foot(); progress.charts(); settings.mark(); shade();
}
function foot() {
  const live = document.body.dataset.live === '1'; fill($('#rest'), S.plan ? train.restBar() : ''); fill($('#dock'), S.plan ? train.dock() : '');
  fill($('nav'), S.plan && !live ? TABS.map(([k, n]) => `<button data-do="tab" data-v="${k}" id="t-${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${icon(k)}<span>${n}</span></button>`).join('') : '');
}
// The bar at the top of the phone takes the colour of the session
function shade() { const s = $('main .stage'), c = s && !$('#strip').firstChild ? getComputedStyle(s).backgroundColor : getComputedStyle(document.body).backgroundColor; document.querySelector('meta[name=theme-color]').content = ui.tab === 'train' && document.body.dataset.live === '1' || !S.plan ? c : getComputedStyle(document.body).backgroundColor; }
let from = null; const sayBox = $('#say');
function drawSheet(fresh) {
  if (ui.sheet !== 'scan') food.stopScan();
  const box = $('dialog'), made = ui.sheet && sheets[ui.sheet]?.(); if (!made) { ui.sheet = ''; ui.stack = []; if (box.open) { box.close(); if (from) document.getElementById(from)?.focus({ preventScroll: true }); } from = null; toast(); drawAll(); return; }
  if (!box.open) from = document.activeElement?.id || null; const top = $('#sheetbody')?.scrollTop ?? 0;
  if (fresh) box.last = ''; fill(box, `<header>${ui.stack.length ? `<button class="round" data-do="back" id="sheetback" aria-label="Back">${icon('left')}</button>` : ''}<h2 id="sheettitle" tabindex="-1">${esc(made.title)}</h2><button class="round" data-do="close" id="sheetclose" aria-label="Close">${icon('close')}</button></header><div id="sheetbody">${made.body}</div>`);
  if (!box.open) box.showModal(); if (fresh) { $('#sheettitle').focus({ preventScroll: true }); $('#sheetbody').scrollTop = 0; } else $('#sheetbody').scrollTop = top; progress.charts(); toast();
}
// Messages get a line of their own above the buttons, so they never cover one. An open sheet has its own
function toast() {
  const t = sayBox, box = $('dialog'), home = box.open ? box : $('#foot'); if (t.parentNode !== home) { if (box.open) home.append(t); else home.prepend(t); }
  t.innerHTML = ui.say ? `<span>${esc(ui.say)}</span>${ui.more ? `<button data-do="${ui.more[1]}" id="saymore">${ui.more[0]}</button>` : ''}${ui.undo && store.last ? '<button data-do="undo" id="undo">Undo</button>' : ''}` : ''; t.classList.toggle('on', !!ui.say);
}

/* ---------- sound, and a screen that stays on ---------- */
let audio = null, lock = null;
function beep(times = 1, high = 880) {
  if (!set().sound || !audio) return; try { audio.resume?.(); for (let i = 0; i < times; i++) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .28; o.frequency.value = high; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .2); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .22); } } catch { /* silence is fine */ } navigator.vibrate?.(Array(times).fill([120, 120]).flat());
}
async function wake() { if (lock || document.hidden || !navigator.wakeLock) return; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { lock = null; } }
addEventListener('pointerdown', () => { try { audio ??= new (window.AudioContext ?? window.webkitAudioContext)(); if (audio.state !== 'running') audio.resume(); } catch { /* no sound here */ } });

/* ---------- once a second ---------- */
let rung = 0, held = '';
function tick() {
  if (!ready) return; const now = today();
  if (ui.at !== now) { const was = ui.at; ui.at = now; if (ui.date === was && !(S.plan && active(was))) { ui.date = now; Object.assign(ui, { live: '', ex: '', warm: {} }); } drawAll(true); }
  if (!S.plan || sorting) return; const r = train.restNow(), on = active();
  if (r) { const old = $('#rest .rest'); if (r.left <= 0 && rung !== r.t) { rung = r.t; if (r.left > -4) beep(2); foot(); } else if (old) { old.style.setProperty('--left', r.left <= 0 ? 1 : (r.left / r.whole).toFixed(4)); $('#restnum').textContent = train.restSay(r); } else foot(); } else if ($('#rest').firstChild) foot();
  if (on && ui.tab === 'train') { const c = $('#clock'), t = train.clock(); if (c && c.textContent !== t) c.textContent = t; if (sessionOf(now) && !sessionOf(now).end) wake(); } else lock?.release?.().catch(() => {});
  if (ui.hold) { const t = (Date.now() - ui.hold.from) / 1000, p = $('#pic'), x = current(); if (p && x) p.innerHTML = train.holdPic(x, { r: ui.hold.goal }); const k = t < 0 ? 'ready' : t < ui.hold.goal ? 'on' : 'done'; if (k !== held) { if (k === 'on') beep(1, 660); if (k === 'done') beep(3); held = k; foot(); } } else held = '';
}
setInterval(tick, 250); document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); drawAll(true); } });

/* ---------- taps ---------- */
const own = {
  tab(b) { if (ui.tab === b.dataset.v && ui.tab === 'train' && !active()) ui.date = today(); ui.tab = b.dataset.v; ui.edit = null; drawAll(); scrollTo(0, 0); }, home() { Object.assign(ui, { tab: 'train', date: today(), live: '', ex: '', edit: null }); drawAll(); },
  sheet(b) { const d = b.dataset; if (d.sheet === 'find') ui.find = ''; if (d.sheet === 'movein') ui.in = null; openSheet(d.sheet, d.for ? { for: d.for } : d.id ?? null, !!d.push || (!!ui.sheet && d.sheet !== 'find')); if (d.sheet === 'find') $('#find')?.focus(); },
  close: () => closeSheet(), back: () => closeSheet(false), undo() { const t = store.undo(); ui.edit = null; if (!t) return; if (ui.sheet) drawSheet(); drawAll(); say(`Undone: ${t[0].toLowerCase()}${t.slice(1)}`); },
  copyday: () => copy(T.dayText(S, ui.date), 'The day is copied'), copygym: () => copy(T.plainSession(S, ui.date), 'Copied. In Gym log: Type the session, then paste'),
  keeporder() { const day = dayId(), ids = items().map(x => x.id); savePlan(p => { const d = p.days.find(x => x.id === day); d.ex = L.inOrder(d.ex, ids); }, 'Order kept'); say('Kept for every session', true); },
};
const actions = { ...all('actions'), ...own };
document.addEventListener('click', e => {
  if (e.target === $('dialog')) { closeSheet(); return; } const b = e.target.closest('[data-do]'); if (!b && sayBox.contains(e.target)) { ui.say = ''; toast(); return; } if (!b || b.disabled) return; if (b.tagName !== 'A') e.preventDefault(); actions[b.dataset.do]?.(b, e);
});
document.addEventListener('input', e => { const f = inputs[e.target.dataset?.in]; if (f) f(e); });
document.addEventListener('focusin', e => { if (e.target.matches?.('.nums input,#bw')) setTimeout(() => { try { e.target.select(); } catch { /* fine */ } }, 0); });
document.addEventListener('focusout', () => setTimeout(() => { if (wait && !typing()) drawAll(true); }, 200));
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches?.('input')) { const go = food.enter(e.target.id); if (go) { e.preventDefault(); e.target.blur(); go(); return; } if (e.target.id === 'kg') { $('#r')?.focus(); return; } const add = e.target.closest('.add')?.querySelector('button'); if (add) { add.click(); return; } e.target.blur(); }
  const g = e.target.closest?.('.grip'); if (g && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); const li = g.closest('li'), to = e.key === 'ArrowUp' ? li.previousElementSibling : li.nextElementSibling; if (!to) return; if (e.key === 'ArrowUp') to.before(li); else to.after(li); sorted(li.parentNode); document.getElementById(g.id)?.focus(); }
});
$('dialog').addEventListener('cancel', e => { e.preventDefault(); closeSheet(false); });

/* ---------- sorting by dragging ---------- */
function sorted(ol) { const k = ol.dataset.sort, cut = k === 'queue' ? 2 : k.length - 2, ids = [...ol.children].map(li => li.id.slice(cut)); $('main').last = ''; if (k === 'queue') { actions.sorted(ids); say('Order changed for today', false, ['Keep it for every session', 'keeporder']); } else actions.sortedPlan(k.slice(5), ids); }
document.addEventListener('pointerdown', e => { const g = e.target.closest?.('.grip'); if (!g || e.button) return; const li = g.closest('li'); e.preventDefault(); g.focus({ preventScroll: true }); try { g.setPointerCapture(e.pointerId); } catch { /* mouse */ } sorting = { li, ol: li.parentNode, y: e.clientY, last: e.clientY, was: [...li.parentNode.children].indexOf(li), id: e.pointerId }; li.classList.add('drag'); });
document.addEventListener('pointermove', e => {
  if (!sorting || e.pointerId !== sorting.id) return; const { li, ol } = sorting; sorting.last = e.clientY; li.style.transform = ''; let box = li.getBoundingClientRect();
  for (const o of [li.previousElementSibling, li.nextElementSibling]) { if (!o) continue; const q = o.getBoundingClientRect(), before = q.top < box.top, by = e.clientY - sorting.y; if (before ? box.top + by < q.top + q.height / 2 - 4 : box.bottom + by > q.top + q.height / 2 + 4) { const t = box.top; if (before) o.before(li); else o.after(li); box = li.getBoundingClientRect(); sorting.y += box.top - t; break; } }
  li.style.transform = `translateY(${e.clientY - sorting.y}px)`; const edge = e.clientY < 90 ? -10 : e.clientY > innerHeight - 130 ? 10 : 0; if (edge) { const was = scrollY; scrollBy(0, edge); sorting.y -= scrollY - was; }
});
function drop(e) { if (!sorting || e.pointerId !== sorting.id) return; const { li, ol, was } = sorting; li.classList.remove('drag'); li.style.transform = ''; sorting = null; if (e.type === 'pointercancel' || [...ol.children].indexOf(li) === was) { if (wait || e.type === 'pointercancel') { $('main').last = ''; drawAll(); } return; } sorted(ol); }
document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);
document.addEventListener('gesturestart', e => e.preventDefault());   // no zooming by accident, on iPhones too

/* ---------- start ---------- */
Object.assign(hooks, { draw: drawAll, sheet: drawSheet, toast, wake, how: () => coach.how, door: coach.door, bar: draw.bar, quietly: train.quiet });
start(); ready = true;
const back = window.claude?.hot?.data; if (back?.date) Object.assign(ui, back);
drawAll(); coach.connect(); const arrived = () => { coming = false; drawAll(true); }; if (coming) setTimeout(arrived, 12000); store.ready.then(on => { arrived(); if (on) setTimeout(() => { ui.lateLong = true; }, 15000); });
window.claude?.hot?.snapshot?.(() => ({ tab: ui.tab, date: ui.date, live: ui.live, ex: ui.ex, warm: ui.warm, hold: ui.hold, q: ui.q })); window.claude?.hot?.ready?.(() => {});
new ResizeObserver(([e]) => { document.body.style.paddingBottom = `${Math.ceil(e.target.offsetHeight) + 24}px`; }).observe($('#foot'));
let width = innerWidth; addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; progress.charts(); } });
