import * as L from './logic.js';
import { open } from './store.js';

const $ = s => document.querySelector(s), main = $('main'), sheet = $('#sheet');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const today = () => L.iso(new Date()), newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const ui = { tab: 'spend', month: null, day: today(), f: null, undo: null, y: 0 };
let store, D;   // D: what's kept, read again after each change

/* ---------- pieces ---------- */
const big = c => { const t = L.euro(c); return `<p class="big${t.length > 9 ? ' long' : ''}">${t}</p>`; };
const row = e => { const who = L.nameOf(D, e), c = L.cat(D, e.cat).name; return `<li><button data-do="entry" data-id="${esc(e.id)}" id="e-${esc(e.id)}"><span><b>${esc(who || e.note || c)}</b>${who || e.note ? `<small>${esc([c, who && 'subscription', who && e.note].filter(Boolean).join(' · '))}</small>` : ''}</span><span class="sum">${L.euro(e.cents)}</span></button></li>`; };
function entries(m) {
  const by = Map.groupBy ? Map.groupBy(L.inside(D, m), e => e.date) : L.inside(D, m).reduce((o, e) => o.set(e.date, [...o.get(e.date) ?? [], e]), new Map());
  return [...by].map(([d, l]) => `<h3>${L.showDay(d, today())}</h3><ul class="rows">${l.map(row).join('')}</ul>`).join('');
}
const trials = () => L.active(D).filter(s => s.trial && L.soon(s, today())).map(s => { const n = L.when(s.next, today()); return `<button class="trial" data-do="sub" data-id="${esc(s.id)}"><b>${esc(s.name)}: free trial ends ${n}</b>${n === 'tomorrow' ? 'Cancel it today' : `Cancel it before ${L.show(s.next, today())}`}, or it charges ${L.euro(s.cents)} ${L.EVERY[s.every][1]}.</button>`; }).join('');

/* ---------- the three pages ---------- */
function spendPage() {
  const now = today(), m = L.month(now), spent = L.sum(L.inside(D, m)), b = D.budget, left = b - spent;
  return `<h1>Spent in ${L.monthName(m, now)}</h1>${big(spent)}
    ${b ? `<div class="bar${left < 0 ? ' over' : ''}"><i style="width:${Math.min(100, spent / b * 100)}%"></i></div><p ${left < 0 ? 'class="warn"' : ''}>${left < 0 ? `${L.euro(-left)} over your budget of ${L.euro(b)}` : `<b>${L.euro(left)} left</b> of ${L.euro(b)}`}</p>` : ''}
    ${trials()}
    ${navigator.standalone === false ? '<p class="note" style="margin-top:18px">First put it on your Home Screen: tap Share, then Add to Home Screen, and log from there. What you log here in Safari doesn’t move over.</p>' : ''}
    ${entries(m) || `<p class="note" style="margin-top:24px">Nothing yet this month. Tap Add, type the amount and tap a category.</p>`}
    <div class="ends"><button class="quiet" data-do="budget" id="budget">${b ? 'Change the budget' : 'Set a monthly budget'}</button><button class="quiet" data-do="cats" id="cats">Categories</button></div>`;
}
function subsPage() {
  const now = today(), t = L.totals(D), on = L.active(D), off = L.cancelled(D);
  return `<h1>Subscriptions, a month</h1>${big(t.month)}<p>${L.euro(t.year)} a year</p>${t.trials.month ? `<p class="note">Free trials would add ${L.euro(t.trials.month)} a month.</p>` : ''}
    ${trials()}
    ${on.length ? `<h2>Next payments</h2><ul class="rows">${on.map(s => `<li ${L.soon(s, now) ? 'class="soon"' : ''}><button data-do="sub" data-id="${esc(s.id)}" id="s-${esc(s.id)}"><span><b>${esc(s.name)}</b><small>${s.trial ? 'Free until ' : ''}${L.show(s.next, now)} · <em>${L.when(s.next, now)}</em></small></span><span class="sum">${L.euro(s.cents)}<small>${L.EVERY[s.every][1]}</small></span></button></li>`).join('')}</ul>`
    : `<p class="note" style="margin-top:24px">${off.length ? 'Nothing active.' : 'Nothing yet. Tap Add to put in the first one.'}</p>`}
    ${off.length ? `<h2>Cancelled</h2><p>You save <b>${L.euro(t.saved.year)} a year</b>.</p><ul class="rows" style="margin-top:10px">${off.map(s => `<li class="gone"><button data-do="sub" data-id="${esc(s.id)}" id="s-${esc(s.id)}"><span><b>${esc(s.name)}</b><small>Cancelled ${L.show(s.cancelled, now)}</small></span><span class="sum">${L.euro(L.yearly(s))}<small>a year</small></span></button></li>`).join('')}</ul>` : ''}`;
}
function historyPage() {
  const now = today(), list = L.months(D, now), m = list.some(x => x.m === ui.month) ? ui.month : L.month(now), was = L.monthPlus(m, -1), at = list.find(x => x.m === m);
  const top = L.ceiling(Math.max(...list.map(x => x.cents))), cats = L.byCat(D, m), most = Math.max(...cats.flatMap(c => [c.now, c.was]), 1), before = cats.some(c => c.was), seen = localStorage.getItem('money.backup.v1');
  const short = c => `€${(c / 100).toLocaleString('en-IE')}`, tag = x => `${L.monthName(x)}${x === L.month(now) ? ' so far' : ''}`;
  const more = c => { const n = c.now - c.was; return !before ? '' : `<small>${!c.was ? 'nothing the month before' : n ? `${L.euro(Math.abs(n))} ${n > 0 ? 'more' : 'less'} than ${L.euro(c.was)}` : 'the same as the month before'}</small>`; };
  return `<h1>Spent in ${tag(m)}</h1>${big(at.cents)}
    <div id="plot"><div class="grid"><i style="top:0"></i><span style="top:0">${short(top)}</span><i style="top:50%"></i><span style="top:50%">${short(top / 2)}</span><i style="top:100%"></i></div>
    <div class="cols" id="cols" role="group" aria-label="Spending per month">${list.map(({ m: x, cents }, i) => `<button data-do="month" data-m="${x}" aria-pressed="${x === m}" aria-label="${L.monthName(x)}: ${L.euro(cents)}"><div><i style="height:${cents ? Math.max(cents / top * 100, 1.2) : 0}%"></i></div><span>${L.monthShort(x)}${x.endsWith('-01') || !i ? `<small>${x.slice(0, 4)}</small>` : ''}</span></button>`).join('')}</div></div>
    <h2>By category</h2>${cats.length ? `${before ? `<p class="legend"><span><i class="now"></i>${tag(m)}</span><span><i></i>${L.monthName(was)}</span></p>` : ''}<ul class="pair">${cats.map(c => `<li><p><span>${esc(c.name)}</span><b>${L.euro(c.now)}</b></p><div aria-hidden="true">${c.now ? `<i class="now" style="width:${c.now / most * 100}%"></i>` : ''}${c.was ? `<i style="width:${c.was / most * 100}%"></i>` : ''}</div>${more(c)}</li>`).join('')}</ul>` : '<p class="note">Nothing spent this month.</p>'}
    ${at.cents && m !== L.month(now) ? `<h2>${L.monthName(m)}</h2>${entries(m)}` : ''}
    <h2>Your data</h2><p class="note">Everything is on this phone only. Save a backup now and then.${seen ? ` The last one was ${L.showDay(seen, now).toLowerCase().replace(/^(\w)(.*\d)/, (_, a, b) => `on ${a.toUpperCase()}${b}`)}.` : ''}</p>
    <div class="stack"><button data-do="backup">Save a backup</button><label class="file">Restore a backup<input type="file" id="file" accept=".json,application/json,text/plain"></label><button data-do="csv">Export as CSV</button></div>`;
}
const PAGES = { spend: spendPage, subs: subsPage, history: historyPage };
function draw() {
  D = store.data; ui.day = today(); main.innerHTML = PAGES[ui.tab]();
  for (const b of document.querySelectorAll('nav button')) b.dataset.tab === ui.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  $('#dock').hidden = ui.tab === 'history'; $('#add').textContent = ui.tab === 'subs' ? 'Add a subscription' : 'Add';
  $('#say').hidden = store.ok; $('#say').textContent = store.ok ? '' : 'This phone isn’t letting the app save. Save a backup from History, then close the app and open it again.';
  const c = $('#cols'); if (c) { const b = c.querySelector('[aria-pressed=true]'); c.scrollLeft = b.offsetLeft - c.clientWidth + b.offsetWidth * 1.5; if (ui.month === null) c.scrollLeft = c.scrollWidth; }
}

/* ---------- changing things ---------- */
let clock;
function toast(text, undo) { ui.undo = undo ?? null; clearTimeout(clock); $('#toast').innerHTML = `<div><p><span>${esc(text)}</span>${undo ? '<button data-do="undo">Undo</button>' : ''}</p></div>`; clock = setTimeout(quiet, 9000); }
function quiet() { clearTimeout(clock); ui.undo = null; $('#toast').innerHTML = ''; }
// Every change can be taken back: what was there before is put back whole
function change(data, text) { const was = store.data; store.set(data); shut(); toast(text, was); }

/* ---------- forms ---------- */
const HEAD = (title, left = 'Cancel') => `<header><button data-do="shut">${left}</button><h1 id="title" tabindex="-1">${title}</h1></header>`;
const SAVE = '<footer><button class="main" data-do="save">Save</button></footer>';
const amount = (v, label) => `<label class="sum1"><span aria-hidden="true">€</span><input id="amount" data-in="amount" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="0.00" maxlength="14" aria-label="${label}" aria-describedby="hint" value="${esc(v)}"></label><p class="hint" id="hint" role="status"></p>`;
const pick = (id, d, text, min, max) => `<label class="box pick" for="${id}"><span id="${id}say">${text}</span><input type="date" id="${id}" data-in="${id}" value="${d}" min="${min}" max="${max}" aria-label="Date"></label>`;
// Hidden ones only show where they're already used
const choices = (id, f) => D.cats.filter(c => !c.hidden || c.id === id).map(f).join('');
const FORMS = {
  entry: f => `${HEAD(f.id ? 'Change' : 'Add')}<div id="body">${amount(f.amount, 'Amount in euro')}
    ${f.sub ? `<p class="hint note">${esc(L.nameOf(D, f))}: counted by itself when it renewed. A change here is for this payment only.</p>` : ''}
    <div class="row">${pick('date', f.date, L.showDay(f.date, today()), '2000-01-01', today())}<input class="box" id="note" data-in="note" placeholder="Note" aria-label="Note, optional" autocomplete="off" maxlength="200" enterkeyhint="done" value="${esc(f.note)}"></div>
    <div class="cats" role="group" aria-label="${f.id ? 'Category' : 'Tap a category to save'}">${choices(f.cat, c => `<button data-do="cat" data-id="${esc(c.id)}" ${f.id ? `aria-pressed="${c.id === f.cat}"` : ''}>${esc(c.name)}</button>`)}</div>
    ${f.id ? '<div class="ends"><button class="quiet warn" data-do="drop">Remove</button></div>' : '<p class="hint note">Tap a category to save.</p>'}</div>${f.id ? SAVE : ''}`,
  sub: f => { const s = f.id && D.subs[f.id], last = s && L.counted(D, s.id).at(-1); return `${HEAD(s ? 'Subscription' : 'Add a subscription')}<div id="body">
    <label class="field" style="margin-top:4px">Name<input id="name" data-in="name" autocomplete="off" autocapitalize="words" enterkeyhint="done" maxlength="60" value="${esc(f.name)}"></label>
    <label class="field">Price<input id="amount" data-in="amount" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="€0.00" maxlength="14" aria-describedby="hint" value="${esc(f.amount)}"></label><p class="hint" id="hint" role="status"></p>
    <div class="seg" role="group" aria-label="How often">${Object.entries(L.EVERY).map(([k, [n]]) => `<button data-do="every" data-id="${k}" aria-pressed="${k === f.every}">${n}</button>`).join('')}</div>
    <label class="tick"><input type="checkbox" data-in="trial" id="trial" ${f.trial ? 'checked' : ''}>It’s a free trial now</label>
    <div class="field" style="margin-top:4px"><span id="nextlabel"></span>${pick('next', f.next, '', '2000-01-01', L.plus(today(), 1830))}</div><div id="nexthint"></div>
    <label class="field">Category<select id="subcat" data-in="subcat">${choices(f.cat, c => `<option value="${esc(c.id)}" ${c.id === f.cat ? 'selected' : ''}>${esc(c.name)}</option>`)}</select></label>
    ${!s ? '' : s.cancelled ? `<div class="stack"><button data-do="restart">Start it again</button></div>` : `<div class="stack"><a class="wide" id="cal" data-do="calendar" href="${esc(calLink(s))}">Add to calendar</a><button data-do="cancel">I cancelled it</button></div><p class="hint note" id="calsay">Your iPhone reminds you at 9:00, 2 days before ${s.trial ? 'the trial ends' : 'each payment'}. It opens in Safari, where you tap once more.</p>`}
    ${s ? `${last ? `<p class="hint note">Last counted: ${L.show(last, today())}.</p>` : ''}<div class="ends"><button class="quiet warn" data-do="drop">Remove</button></div>` : ''}</div>${SAVE}`; },
  budget: f => `${HEAD('Monthly budget')}<div id="body">${amount(f.amount, 'Budget in euro')}<p class="hint note">Leave it empty for no budget.</p></div>${SAVE}`,
  cats: () => `${HEAD('Categories', 'Done')}<div id="body"><p class="note">Hidden ones aren’t offered any more. What you spent on them stays.</p>${D.cats.map(c => `<div class="catrow${c.hidden ? ' off' : ''}"><input class="box" data-cat="${esc(c.id)}" aria-label="Category name" autocomplete="off" maxlength="24" enterkeyhint="done" value="${esc(c.name)}"><button data-do="hide" data-id="${esc(c.id)}" aria-label="${c.hidden ? 'Show' : 'Hide'} ${esc(c.name)}">${c.hidden ? 'Show' : 'Hide'}</button></div>`).join('')}
    <div class="catrow" style="margin-top:22px"><input class="box" id="newcat" placeholder="New category" aria-label="New category" autocomplete="off" maxlength="24" enterkeyhint="done"><button data-do="newcat">Add</button></div><p class="hint warn" id="hint" role="alert"></p></div>`,
  restore: f => { const { spend, subs } = f.data, n = Object.keys(spend).length, k = Object.keys(subs).length; return `${HEAD('Restore')}<div id="body"><p>This backup${f.saved ? ` from ${L.show(f.saved)}` : ''} has ${n} ${n === 1 ? 'payment' : 'payments'} and ${k} ${k === 1 ? 'subscription' : 'subscriptions'}.</p><p style="margin-top:12px"><b>It replaces everything in the app now.</b> You can undo it right after.</p></div><footer><button class="main" data-do="save">Replace with this backup</button></footer>`; },
};
function form(kind, f = {}, focus) {
  if (!ui.f) ui.y = scrollY;
  D = store.data; ui.f = { kind, ...f }; document.body.classList.add('form'); sheet.hidden = false; sheet.innerHTML = FORMS[kind](ui.f); quiet(); scrollTo(0, 0); hold();
  if (kind === 'sub') nextHint();
  // Straight away, in the same tap: an iPhone only opens its keyboard then
  if (focus) $(focus).focus({ preventScroll: true }); else $('#title').focus({ preventScroll: true });
}
function shut() { if (ui.f) { ui.f = null; document.activeElement?.blur(); sheet.hidden = true; sheet.innerHTML = ''; document.body.classList.remove('form'); fit(); draw(); scrollTo(0, ui.y); hold(); } else draw(); }
const hint = (t, bad) => { const h = $('#hint'); h.textContent = t; h.className = `hint ${bad ? 'warn' : 'note'}`; return null; };
const no = (t, id) => { hint(t, true); const e = $(id); e.focus({ preventScroll: true }); inView(e); return null; };
const unclear = v => /\d[.,]\d{3,}$/.test(v) ? 'Use two decimals at most, and no comma for thousands: 12.50 or 1234.' : v.trim() ? 'Type an amount like 12.50, up to a million.' : 'Type the amount first.';
const price = v => { const c = L.cents(v); return c || no(c === 0 ? 'The amount can’t be zero.' : unclear(v), '#amount'); };

function keepEntry(cat) {
  const f = ui.f, c = price(f.amount); if (!c) return;
  if (!L.isDate(f.date) || f.date > today()) return no('Pick today or a day before it.', '#amount');
  const old = f.id && store.data.spend[f.id], e = { ...(old || { id: newId(), at: Date.now() }), date: f.date, cents: c, cat, note: f.note.trim() };
  change(L.saveEntry(store.data, e), old ? 'Changed.' : `${L.euro(c)}, ${L.cat(D, cat).name}${L.month(f.date) === L.month(today()) ? '' : `, in ${L.monthName(L.month(f.date), today())}`}`);
}
// What the form says now, as it would be kept. A date you didn't touch is read again: it may have moved on while the form was open
function subNow() {
  const f = ui.f, old = f.id ? store.data.subs[f.id] : null, next = old && !f.moved ? old.next : f.next, day = f.last ?? (old && !f.moved && old.every === f.every ? old.day : L.dayOf(next));
  return { ...(old ?? { id: f.newId }), name: f.name.trim(), cents: L.cents(f.amount), every: f.every, next, day: f.every === 'week' ? L.dayOf(next) : day, cat: f.cat, trial: f.trial };
}
function nextHint() {
  const s = subNow(), now = today(), f = ui.f, [, m, n] = s.next.split('-').map(Number), out = [], old = store.data.subs[s.id];
  $('#nextlabel').textContent = s.trial ? 'Trial ends, and the first payment' : 'Next payment'; $('#nextsay').textContent = `${L.showDay(s.next, now).replace(/^(\w+) (\d.*)$/, '$1 $2')}${s.next > now ? ` · ${L.when(s.next, now)}` : ''}`;
  if (!s.cancelled) {
    const c = L.clash(store.data, s, s.next);
    if (c) { const l = c.dates.map(d => L.show(d, now)).join(', '); out.push(c.must ? `<p class="hint">Already counted: ${l}. From this date it’s counted again instead, not twice.</p>` : `<label class="tick"><input type="checkbox" data-in="same" ${f.same ? 'checked' : ''}><span>This is the payment already counted on ${l}. Don’t count it twice.</span></label>`); }
    if (s.next <= now) { const l = []; for (let d = s.next; d <= now; d = L.after(d, s.every, s.day)) l.push(d); const t = L.twin(store.data, s.cents, s.next, false);
      out.push(`<p class="hint">${s.next === now ? 'That’s today, so it counts today' : `That has passed, so ${l.length === 1 ? 'it’s' : `${l.length} payments are`} counted from then`}. After that: ${L.show(L.after(l.at(-1), s.every, s.day), now)}.</p>`);
      if (t) out.push(`<p class="hint warn">You typed in ${L.euro(t.cents)} on ${L.show(t.date, now)}. If that was this, remove it or it counts twice.</p>`); }
  }
  // The last day of a short month could mean the 28th or the 31st, so it asks
  if (s.every === 'month' && L.lastDay(s.next) && n < 31) out.push(`<label class="tick"><input type="checkbox" data-in="last" ${s.day > n ? 'checked' : ''}><span>${s.day > n && s.day < 31 ? `Paid on the ${s.day}th, or the last day of a shorter month` : 'Paid on the last day of every month'}</span></label>`);
  if (s.every === 'year' && m === 2 && n === 28 && L.lastDay(s.next)) out.push(`<label class="tick"><input type="checkbox" data-in="last" ${s.day === 29 ? 'checked' : ''}><span>On 29 February in leap years</span></label>`);
  if (old && s.cents && s.cents !== old.cents && L.counted(store.data, s.id).length) out.push(`<p class="hint note">The new price starts with this payment. What’s already counted keeps the old one.</p>`);
  $('#nexthint').innerHTML = out.join('');
}
function keepSub() {
  const s = subNow(), f = ui.f, now = today(); if (!s.name) return no('Give it a name.', '#name'); if (!price(f.amount)) return;
  if (!L.isDate(s.next) || s.next < L.plus(now, -366) || s.next > L.plus(now, 1830)) return no('Pick a date from the last year on.', '#amount');
  change(s.cancelled ? { ...store.data, subs: { ...store.data.subs, [s.id]: s } } : L.saveSub(store.data, s, now, f.same), store.data.subs[s.id] ? 'Changed.' : `${s.name} added.`);
}
const KEEP = {
  entry: () => keepEntry(ui.f.cat), sub: keepSub,
  budget: () => { const v = ui.f.amount.trim(), c = v ? price(v) : null; if (v && !c) return; change({ ...store.data, budget: c }, c ? 'Budget saved.' : 'No budget.'); },
  restore: () => { const d = L.settle(ui.f.data, today()); ui.month = null; change(d, 'Backup restored.'); },
};

/* ---------- calendar ---------- */
// Only Safari opens calendar files. An app on the Home Screen doesn't, so there the link goes to Safari by name
const home = navigator.standalone === true, calUrl = s => `${new URL('calendar.html', location.href).href}#${L.pack(s)}`;
const calLink = s => home ? calUrl(s).replace(/^https:/, 'x-safari-https:') : calUrl(s);

/* ---------- files ---------- */
async function send(text, name, type) {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); return true;
}

/* ---------- taps and typing ---------- */
const cats = list => { store.set({ ...store.data, cats: list }); D = store.data; };
const DO = {
  tab: b => { ui.tab = b.dataset.tab; ui.month = null; draw(); scrollTo(0, 0); }, shut, undo: () => { const u = ui.undo; quiet(); if (!u) return; store.set(u); store.settle(); draw(); },
  add: () => ui.tab === 'subs' ? form('sub', { newId: newId(), name: '', amount: '', every: 'month', next: L.after(today(), 'month'), moved: true, cat: D.cats.find(c => c.id === 'fun' && !c.hidden)?.id ?? D.cats.find(c => !c.hidden).id, trial: false, same: true }, '#name') : form('entry', { amount: '', date: today(), note: '' }, '#amount'),
  entry: b => { const e = store.data.spend[b.dataset.id]; if (e) form('entry', { ...e, amount: L.plain(e.cents) }); }, cat: b => { if (ui.f.id) { ui.f.cat = b.dataset.id; for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); } else keepEntry(b.dataset.id); },
  sub: b => { const s = store.data.subs[b.dataset.id]; if (s) form('sub', { ...s, amount: L.plain(s.cents), same: true }); },
  every: b => { ui.f.every = b.dataset.id; ui.f.last = null; for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); nextHint(); },
  save: () => KEEP[ui.f.kind](),
  drop: () => { const { kind, id } = ui.f; kind === 'sub' ? change(L.dropSub(store.data, id), `${store.data.subs[id].name} removed. Payments already counted stay.`) : change(L.dropEntry(store.data, id), 'Removed.'); },
  cancel: () => { const s = store.data.subs[ui.f.id]; change(L.cancel(store.data, s.id, today()), `You save ${L.euro(L.yearly(s))} a year. Delete it from your calendar too.`); },
  restart: () => { const id = ui.f.id, d = L.restart(store.data, id, today()); change(d, `${d.subs[id].name}: next payment ${L.show(d.subs[id].next, today())}. Tap it if that’s wrong.`); },
  calendar: () => { if (home) $('#calsay').innerHTML = 'Safari didn’t open? <button class="quiet" data-do="copy">Copy the link</button> and paste it in Safari.'; },
  copy: async b => { const u = calUrl(store.data.subs[ui.f.id]); try { await navigator.clipboard.writeText(u); b.textContent = 'Copied'; } catch { await navigator.share?.({ url: u }).catch(() => {}); } },
  budget: () => form('budget', { amount: D.budget ? L.plain(D.budget) : '' }, '#amount'), cats: () => form('cats'),
  hide: b => { const c = D.cats.find(x => x.id === b.dataset.id); if (!c.hidden && D.cats.filter(x => !x.hidden).length === 1) return hint('Keep at least one.', true); cats(D.cats.map(x => x === c ? { id: c.id, name: c.name, ...(c.hidden ? {} : { hidden: true }) } : x)); again(); },
  newcat: () => { const e = $('#newcat'), bad = L.catMistake(D, e.value); if (bad) return no(bad, '#newcat'); cats([...D.cats, { id: newId(), name: e.value.trim() }]); again(); $('#newcat').scrollIntoView({ block: 'nearest' }); },
  month: b => { ui.month = b.dataset.m; const x = $('#cols').scrollLeft, m = ui.month; draw(); $('#cols').scrollLeft = x; if (byKey) $(`[data-m="${m}"]`).focus({ preventScroll: true }); },
  backup: async () => { if (await send(L.backup(store.data, today()), `money-${today()}.json`, 'application/json')) { try { localStorage.setItem('money.backup.v1', today()); } catch { /* only the note about the date */ } draw(); } },
  csv: () => send(L.csv(store.data), `money-${today()}.csv`, 'text/csv'),
};
const again = () => { const y = $('#body').scrollTop; sheet.innerHTML = FORMS[ui.f.kind](ui.f); $('#body').scrollTop = y; };
const IN = {
  amount: e => { const f = ui.f; f.amount = e.value; const c = L.cents(e.value); hint('');
    if (f.kind === 'entry' && !f.id) { const t = L.twin(D, c, f.date, true); if (t) hint(`${L.nameOf(D, t)}, ${L.euro(c)}, is already counted on ${L.show(t.date, today())}.`); } if (f.kind === 'sub') nextHint(); },
  note: e => { ui.f.note = e.value; }, name: e => { ui.f.name = e.value; const n = e.value.trim().toLowerCase(); hint(n && L.active(D).some(s => s.id !== ui.f.id && s.name.toLowerCase() === n) ? 'You already have one with this name.' : ''); },
  date: e => { if (!L.isDate(e.value) || e.value > today()) e.value = today(); ui.f.date = e.value; $('#datesay').textContent = L.showDay(e.value, today()); },
  next: e => { if (!L.isDate(e.value)) e.value = ui.f.next; if (e.value === ui.f.next && ui.f.moved) return; ui.f.next = e.value; ui.f.moved = true; ui.f.last = null; ui.f.same = true; nextHint(); },
  trial: e => { ui.f.trial = e.checked; nextHint(); }, same: e => { ui.f.same = e.checked; }, subcat: e => { ui.f.cat = e.value; },
  last: e => { const n = L.dayOf(ui.f.next); ui.f.last = !e.checked ? n : ui.f.every === 'year' ? 29 : 31; nextHint(); },
};
// After the screen changes, a second quick tap would land on whatever is there now. It's ignored
let byKey = false; addEventListener('keydown', () => { byKey = true; }, true); addEventListener('pointerdown', () => { byKey = false; }, true);
let still = 0; const hold = () => { still = performance.now() + 350; };
document.addEventListener('click', e => {
  const b = e.target.closest('[data-do]'), i = e.target.closest('input[type=date]');
  if (performance.now() < still) { e.preventDefault(); return; }
  if (i && matchMedia('(pointer: fine)').matches) try { i.showPicker(); } catch { /* it opens by itself */ }
  if (b && !b.disabled) DO[b.dataset.do](b);
});
document.addEventListener('input', e => IN[e.target.dataset.in]?.(e.target));
document.addEventListener('change', async e => {
  const { cat } = e.target.dataset;
  if (cat) { const bad = L.catMistake(D, e.target.value, cat), c = D.cats.find(x => x.id === cat); if (bad) { hint(bad, true); e.target.value = c.name; } else { hint(''); cats(D.cats.map(x => x === c ? { ...c, name: e.target.value.trim() } : x)); } }
  if (e.target.id === 'file' && e.target.files[0]) { const b = L.readBackup(await e.target.files[0].text().catch(() => '')); e.target.value = ''; b.bad ? toast(b.bad) : form('restore', b); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && ui.f) return shut();
  if (e.key !== 'Enter' || e.isComposing || !e.target.matches('#sheet input:not([type=date],[type=checkbox])')) return;
  e.preventDefault(); if (e.target.id === 'newcat') DO.newcat(); else e.target.blur();
});
document.addEventListener('focusin', e => { if (e.target.id === 'amount') e.target.select(); });

/* ---------- the keyboard ---------- */
// An iPhone lays its keyboard over the page and may push the page up. The form takes the part you can still see, so its Save button
// is always above the keyboard, and the box you type in is scrolled into it
const view = window.visualViewport, typing = () => !!document.activeElement?.matches('#sheet input:not([type=checkbox],[type=date],[type=file])');
function inView(e) { const s = $('#body'); if (!s?.contains(e)) return; const b = (e.closest('.field,.sum1,.row,.catrow') ?? e).getBoundingClientRect(), r = s.getBoundingClientRect(); if (b.top < r.top + 6) s.scrollTop += b.top - r.top - 6; else if (b.bottom > r.bottom - 12) s.scrollTop += b.bottom - r.bottom + 12; }
let up = false;
function fit() {
  const st = document.documentElement.style, was = up; up = !!view && !!ui.f && typing() && innerHeight - view.height * view.scale > 40;
  if (up) { st.setProperty('--top', `${Math.max(0, view.offsetTop)}px`); st.setProperty('--high', `${view.height}px`); inView(document.activeElement); }
  else { st.removeProperty('--top'); st.removeProperty('--high'); if (was && ui.f) scrollTo(0, 0); }   // some versions leave the page pushed up after the keyboard has gone
  document.body.classList.toggle('keys', up);
}
view?.addEventListener('resize', fit); view?.addEventListener('scroll', fit); addEventListener('resize', fit);
document.addEventListener('focusin', () => setTimeout(fit, 0)); document.addEventListener('focusout', () => setTimeout(fit, 60));
document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });   // Safari's own pinch
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });

/* ---------- start ---------- */
store = open(today, () => { quiet(); if (!ui.f) draw(); }); draw();
// A new day, or back after a while: count what has renewed since
const wake = () => { if (document.hidden) return; const news = store.settle(); if (!ui.f && (news || ui.day !== today())) draw(); };
document.addEventListener('visibilitychange', wake); addEventListener('pageshow', wake); setInterval(wake, 30000);
