import * as L from './logic.js';
import { drawing } from './art.js';
import { $, esc, film, filmButton, roll, list, caller, dress, paint, toast, wire } from './ui.js';

const slug = location.pathname.split('/')[2], call = caller(`/g/${slug}/api/`), KEY = 'gym:' + slug, main = $('main'), nav = $('nav');
const today = () => L.iso(new Date());
const GOALS = { muscle: 'Build muscle', strength: 'Get stronger', fatloss: 'Lose fat', fitness: 'General fitness', start: 'Start a habit' };
const LEVELS = { new: 'New to the gym', some: 'Trained for a few months', years: 'Trained for years' };

/* ---------- what's on the phone: the last answer from the server, and the sets it hasn't had yet ---------- */
let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* start empty */ }
let me = kept.me ?? null, out = kept.out ?? {};
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ me, out })); } catch { toast('This phone is out of space, so sets may not be kept offline.', true); } };
const ui = { tab: 'day', s: null, swap: {}, machine: null, find: '', form: false, own: '', join: true, offline: false };
const logs = () => { const l = me.logs.filter(x => !out[`${x.day}|${x.ex}`]); return [...l, ...Object.values(out)]; };

let sending = null;
const flush = () => sending ??= (async () => {
  // Until it's empty: another set can be ticked while one is on its way
  for (let k; (k = Object.keys(out)[0]);) {
    const row = out[k];
    try { await call('PUT', 'log', row); } catch (e) { if (e.status !== 400) throw e; }     // a set the server will never take mustn't hold up the rest
    if (out[k] === row) { delete out[k]; me.logs = [...me.logs.filter(x => x.day !== row.day || x.ex !== row.ex), row]; }
    keep();
  }
})().finally(() => { sending = null; });      // not inside: with nothing to send it would run before "sending" is set
async function load() {
  try { if (me) await flush(); me = await call('GET', 'me'); ui.offline = false; keep(); dress(me.gym); }
  catch (e) { if (e.status === 401) { me = null; out = {}; try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } } else if (e.status === 0 && me) ui.offline = true; else throw e; }
}
// The loops of the plan's machines, fetched ahead so they play in the basement. The service worker keeps them
const ahead = async () => { if (!me?.plan || navigator.connection?.saveData || !navigator.serviceWorker?.controller) return; const ids = new Set(me.plan.sessions.flatMap(s => s.exercises.map(e => e.machine))); for (const m of me.machines) if (m.clip && ids.has('m' + m.id)) try { await (await fetch(`clip/${m.id}/${m.clip}`)).blob(); } catch { return; } };
let timer; const watch = () => { clearTimeout(timer); if (me?.status === 'making') timer = setTimeout(async () => { try { await load(); } catch { /* tried again below */ } if (me?.status !== 'making') draw(); watch(); }, 2500); };

/* ---------- screens ---------- */
const machine = id => me.machines.find(m => 'm' + m.id === id), photo = (m, c = '') => m?.photo ? `<img class="${c}" src="photo/${m.id}" alt="" loading="lazy">` : `<span class="nophoto ${c}">${drawing(m)}</span>`;

function draw() {
  $('[data-tab=classes]').hidden = !me?.classes?.length; if (ui.tab === 'classes' && !me?.classes?.length) ui.tab = 'day';
  nav.hidden = !me || !!ui.own || !me.plan && !me.profile;
  for (const b of nav.querySelectorAll('button')) b.dataset.tab === ui.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  main.innerHTML = ui.own ? own() : !me ? (ui.join ? join() : signin()) : ui.machine ? about(ui.machine) : ui.tab === 'classes' ? classes() : ui.tab === 'kit' ? kit() : ui.tab === 'you' ? you() : ui.form || !me.plan && me.status !== 'making' ? form() : me.status === 'making' ? making() : day();
  roll();
}
const join = () => `<section><h1>Your plan, for this gym’s machines</h1><p class="note">Tell the app your goal. It writes a plan with the equipment on this floor and keeps track of your sets.</p>
  <form data-do="join" class="form"><label>First name<input name="name" maxlength="40" autocomplete="given-name" required></label>
  <label>Gym code<input name="code" value="${esc(decodeURIComponent(location.hash.slice(1)))}" maxlength="12" autocapitalize="characters" autocomplete="off" required><small>On the poster at the front desk</small></label>
  <label class="tick"><input type="checkbox" name="consent" required><span>I agree that the app stores what I enter, including anything about injuries or health, and sends it without my name to Claude, an AI made by Anthropic, to write my plan. I can delete it all at any time.</span></label>
  <button class="main">Start</button></form><button class="quiet" data-do="side">I already have a personal code</button></section>`;
const signin = () => `<section><h1>Welcome back</h1><form data-do="signin" class="form"><label>Personal code<input name="code" placeholder="ABCD-EFGH-JKMN" autocapitalize="characters" autocomplete="off" required></label><button class="main">Sign in</button></form><button class="quiet" data-do="side">I’m new here</button></section>`;
const own = () => `<section><h1>Keep this code</h1><p>It opens your plan on another phone, or here if you’re signed out. Nobody can look it up for you.</p><p class="code">${esc(ui.own)}</p><button class="main" data-do="saved">I’ve saved it</button><button class="quiet" data-do="copy">Copy the code</button></section>`;
const making = () => `<section class="wait" role="status"><div class="spin" aria-hidden="true"></div><h1>Claude is writing your plan</h1><p class="note">It usually takes a minute or two. You can close the app and come back.</p></section>`;

function form() {
  const p = me.profile ?? { level: 'new', days: 3, minutes: 60 }, opt = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}"${String(v) === k ? ' selected' : ''}>${t}</option>`).join('');
  const range = a => Object.fromEntries(a.map(n => [n, n]));
  return `<section><h1>${me.plan ? 'Make a new plan' : `Hi ${esc(me.name)}, what do you want from training?`}</h1>${me.plan ? '<p class="note">It replaces the plan you have. Your logged sets stay.</p>' : ''}${me.status === 'failed' ? `<p class="bad" role="alert">${esc(me.error)}</p>` : ''}
  <form data-do="plan" class="form"><label>Goal<select name="goal" required><option value="">Choose</option>${opt(GOALS, p.goal)}</select></label>
  <label>Experience<select name="level">${opt(LEVELS, p.level)}</select></label>
  <div class="two"><label>Days a week<select name="days">${opt(range([1, 2, 3, 4, 5, 6]), p.days)}</select></label><label>Minutes each time<select name="minutes">${opt(range([30, 45, 60, 75, 90]), p.minutes)}</select></label></div>
  <label>Age<input name="age" inputmode="numeric" maxlength="3" value="${esc(p.age)}" required></label>
  <label>Anything the plan should respect?<textarea name="notes" rows="4" maxlength="800" placeholder="Injuries, exercises you like or hate, other sports">${esc(p.notes)}</textarea></label>
  <button class="main"${me.left ? '' : ' disabled'}>Write my plan</button><p class="note">${me.left ? `You can make ${me.left} more ${me.left === 1 ? 'plan' : 'plans'} this month.` : 'You’ve used this month’s plans. You get new ones on the 1st.'}</p></form>${me.plan ? '<button class="quiet" data-do="form">Keep the plan I have</button>' : ''}</section>`;
}

// The exercise on screen: the one in the plan, or its swap
function shown(s, i) {
  const e = s.exercises[i], sw = e.swap && { ...e, ...e.swap, swap: null }, has = x => logs().some(l => l.day === today() && l.ex === L.keyOf(x) && L.done(l).length);
  const on = sw && (ui.swap[`${s.name}|${i}`] ?? (has(sw) && !has(e))); return { e: on ? sw : e, on, other: on ? e : sw };
}
function row(s, e) {
  const ex = L.keyOf(e), l = logs().find(l => l.day === today() && l.ex === ex), before = L.last(logs(), ex, today()), t = L.target(e, before);
  return { ex, before, t, row: l ?? { day: today(), ex, name: e.name, session: s.name, unit: e.unit, sets: t.sets } };
}
function day() {
  const p = me.plan, at = ui.s ?? L.nextSession(p, logs(), today()), s = p.sessions[at];
  return `<section class="head"><div class="pills" role="group" aria-label="Sessions">${p.sessions.map((x, i) => `<button data-do="session" data-i="${i}" aria-pressed="${i === at}">${esc(x.name)}</button>`).join('')}</div>
    <h1>${esc(s.name)}</h1><p class="count">${s.exercises.length} ${s.exercises.length === 1 ? 'exercise' : 'exercises'}, about ${me.profile.minutes} minutes</p>${ui.offline ? '<p class="note">No connection. Your sets are kept on this phone and sent later.</p>' : ''}${me.status === 'failed' ? `<p class="bad">Your new plan wasn’t made, so this is still the old one. ${esc(me.error)}</p>` : ''}
    ${p.see_first ? `<p class="care">${esc(p.see_first)}</p>` : ''}<p>${esc(s.warmup)}</p></section>
    ${s.exercises.map((_, i) => card(s, i)).join('')}<section><details><summary>About this plan</summary><p>${esc(p.summary)}</p><p class="note">Written by Claude, an AI. It hasn’t seen you train: stop if something hurts, and ask the staff.</p></details></section>`;
}
function card(s, i) {
  const { e, on, other } = shown(s, i), m = machine(e.machine), { t, before, row: r } = row(s, e), all = r.sets.length && r.sets.every(x => x.done), u = { reps: 'reps', seconds: 'sec', minutes: 'min' }[e.unit];
  const trouble = !m ? 'This machine has been removed.' : m.status === 'out' ? 'Out of order right now.' : '';
  return `<section class="ex${all ? ' full' : ''}" id="ex${i}"><div class="top"><button class="pic${m?.clip ? ' moves' : ''}" data-do="about" data-m="${esc(e.machine)}" aria-label="How to use ${esc(m?.name ?? e.name)}"${m ? '' : ' disabled'}>${photo(m)}</button><div><h2>${esc(e.name)}</h2><p class="note">${esc(m && m.name !== e.name ? m.name + ' · ' : '')}${e.sets} × ${L.range(e)}</p></div></div>
    ${trouble ? `<p class="bad">${trouble}${other ? '' : ' Skip it, or ask the staff.'}</p>` : ''}
    <p><b>${esc(t.say)}</b>${before ? ` <span class="note">Last time: ${esc(L.write(before))}</span>` : ''}</p>
    <ol class="sets">${r.sets.map((x, n) => `<li><span>${n + 1}</span>${e.weight ? `<label><input data-set="${i}" data-n="${n}" data-f="kg" inputmode="decimal" autocomplete="off" value="${x.kg ?? ''}" aria-label="Set ${n + 1}, kilos"> kg</label>` : ''}<label><input data-set="${i}" data-n="${n}" data-f="r" inputmode="numeric" autocomplete="off" value="${x.r}" aria-label="Set ${n + 1}, ${u}"> ${u}</label><button class="ok" data-do="tick" data-i="${i}" data-n="${n}" aria-pressed="${x.done}" aria-label="Set ${n + 1} done"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button></li>`).join('')}</ol>
    <p class="note">${e.rest ? `Rest ${e.rest >= 90 ? `${Math.round(e.rest / 30) / 2} min` : `${e.rest} s`}. ` : ''}${esc(e.cue)}</p><details><summary>Why this one</summary><p>${esc(e.why)}</p></details>
    ${other ? `<button class="quiet" data-do="swap" data-i="${i}">${on ? 'Back to' : 'Machine taken? Do'} ${esc(other.name)}</button>` : ''}</section>`;
}
const found = () => { const f = ui.find.trim().toLowerCase(), l = me.machines.filter(m => !f || [m.name, ...m.muscles, ...m.moves].some(x => x.toLowerCase().includes(f))); return l.length ? l.map(m => `<li><button data-do="about" data-m="m${m.id}">${photo(m)}<span><b>${esc(m.name)}</b><small>${m.status === 'out' ? 'Out of order' : esc(m.muscles.join(', '))}</small></span></button></li>`).join('') : `<li class="note">${me.machines.length ? 'Nothing here matches.' : 'The gym hasn’t added its machines yet.'}</li>`; };
// A week from today. Times are the gym's, so the phone's clock only decides what's already over
function classes() {
  const now = new Date(), at = ui.d ?? 0, on = new Date(now.getFullYear(), now.getMonth(), now.getDate() + at, 12), clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const l = me.classes.filter(c => c.d === (on.getDay() + 6) % 7), day = n => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n, 12).toLocaleDateString('en-IE', { weekday: 'short' });
  return `<section class="head"><div class="pills" role="group" aria-label="Days">${[0, 1, 2, 3, 4, 5, 6].map(n => `<button data-do="date" data-n="${n}" aria-pressed="${n === at}">${n ? day(n) : 'Today'}</button>`).join('')}</div><h1>${on.toLocaleDateString('en-IE', { weekday: 'long' })}</h1><p class="count">${l.length ? `${l.length} ${l.length === 1 ? 'class' : 'classes'}` : 'No classes'}</p></section>
    <section class="times"><ul>${l.map(c => `<li${!at && c.t < clock ? ' class="over"' : ''}><time>${c.t}</time><b>${esc(c.name)}</b></li>`).join('')}</ul><p class="note">Usual weekly timetable. Book the way you normally do.</p></section>`;
}
const kit = () => `<section><h1>Machines</h1><input id="find" type="search" value="${esc(ui.find)}" placeholder="Name or muscle" aria-label="Search machines"><ul class="kit">${found()}</ul></section>`;
function about(id) {
  const m = machine(id); if (!m) { ui.machine = null; return kit(); }
  return `<section class="about"><button class="quiet back" data-do="back">‹ Back</button>${m.clip ? film(m) : photo(m, 'big')}<h1>${esc(m.name)}</h1><p class="note">${esc(m.muscles.join(', '))}</p>${m.status === 'out' ? '<p class="bad">Out of order right now.</p>' : ''}
  ${m.setup.length ? `<h2>Set it up</h2>${list(m.setup)}` : ''}${m.how.length ? `<h2>Do it</h2>${list(m.how)}` : ''}${m.avoid.length ? `<h2>Avoid</h2>${list(m.avoid)}` : ''}${m.moves.length > 1 ? `<h2>Exercises</h2><p>${esc(m.moves.join(', '))}</p>` : ''}</section>`;
}
function you() {
  const days = [...new Set(logs().filter(l => L.done(l).length).map(l => l.day))].sort().reverse(), p = me.profile;
  return `<section><h1>${esc(me.name)}</h1>${p ? `<p class="note">${GOALS[p.goal]}, ${p.days} ${p.days === 1 ? 'day' : 'days'} a week, ${p.minutes} minutes</p>` : ''}<button data-do="form"${me.status === 'making' ? ' disabled' : ''}>Make a new plan</button></section>
  <section><h2>Your training</h2>${days.length ? days.slice(0, 30).map(d => `<details><summary>${new Date(d + 'T12:00').toLocaleDateString('en-IE', { weekday: 'short', day: 'numeric', month: 'short' })}<span class="note">${esc(logs().find(l => l.day === d && L.done(l).length).session)}</span></summary><ul>${logs().filter(l => l.day === d && L.done(l).length).map(l => `<li><b>${esc(l.name)}</b> ${esc(L.write(l))}</li>`).join('')}</ul></details>`).join('') : '<p class="note">Sets you tick show up here.</p>'}</section>
  <section class="stack"><h2>Your account</h2><button data-do="newcode">Get a new personal code</button><button data-do="signout">Sign out</button><button class="danger" data-do="remove">Delete my account and data</button></section>`;
}

/* ---------- actions ---------- */
const values = f => Object.fromEntries(new FormData(f)), top = () => scrollTo(0, 0);
const current = () => me.plan.sessions[ui.s ?? L.nextSession(me.plan, logs(), today())];
function change(i, fn) {
  const s = current(), { e } = shown(s, i), { row: r } = row(s, e), next = { ...r, sets: r.sets.map(x => ({ ...x })) }; ui.s ??= me.plan.sessions.indexOf(s);
  fn(next.sets); out[`${next.day}|${next.ex}`] = next; keep(); flush().then(() => { ui.offline = false; }, x => { ui.offline = x.status === 0; if (x.status !== 0) toast(x.say, true); });
}
wire({
  side: () => { ui.join = !ui.join; draw(); },
  join: async f => { const v = values(f); const r = await call('POST', 'join', { name: v.name, code: v.code, consent: v.consent === 'on' }); ui.own = r.code; history.replaceState(null, '', location.pathname); await load(); draw(); top(); },
  signin: async f => { await call('POST', 'signin', values(f)); await load(); draw(); watch(); top(); },
  saved: () => { ui.own = ''; draw(); top(); },
  copy: async () => { await navigator.clipboard.writeText(ui.own); toast('Copied.'); },
  plan: async f => { const v = values(f); await call('POST', 'plan', { goal: v.goal, level: v.level, days: +v.days, minutes: +v.minutes, age: L.num(v.age), notes: v.notes }); Object.assign(ui, { form: false, tab: 'day', s: null, swap: {} }); await load(); draw(); watch(); top(); },
  form: () => { ui.form = !ui.form; ui.tab = 'day'; draw(); top(); },
  tab: b => { ui.tab = b.dataset.tab; ui.machine = null; ui.form = false; draw(); top(); },
  date: b => { ui.d = +b.dataset.n; draw(); },
  session: b => { ui.s = +b.dataset.i; draw(); top(); },
  about: b => { ui.at = scrollY; ui.machine = b.dataset.m; draw(); top(); },
  film: filmButton,
  back: () => { ui.machine = null; draw(); scrollTo(0, ui.at ?? 0); },
  swap: b => { const s = current(), k = `${s.name}|${b.dataset.i}`; ui.swap[k] = !shown(s, +b.dataset.i).on; $('#ex' + b.dataset.i).outerHTML = card(s, +b.dataset.i); },
  tick: b => { const i = +b.dataset.i; change(i, sets => { const x = sets[+b.dataset.n]; if (!x.done && !x.r) throw { say: 'Enter what you did first.' }; x.done = !x.done; }); $('#ex' + i).outerHTML = card(current(), i); document.querySelector(`#ex${i} [data-do=tick][data-n="${b.dataset.n}"]`)?.focus({ preventScroll: true }); },
  newcode: async () => { if (!confirm('Your old personal code stops working. Go on?')) return; ui.own = (await call('POST', 'code')).code; draw(); top(); },
  signout: async () => { if (!confirm('You need your personal code to come back. Sign out?')) return; await flush(); await call('POST', 'signout'); await load(); ui.tab = 'day'; ui.join = false; draw(); },
  remove: async () => { if (!confirm('This deletes your plan and every set you logged, for good. Delete?')) return; await call('DELETE', 'me'); await load(); ui.tab = 'day'; ui.join = true; draw(); toast('Your account and data are deleted.'); },
}, e => { if (e?.status !== 401 || !me) return false; load().then(draw); return true; });
main.addEventListener('change', e => {
  const d = e.target.dataset; if (d.set == null) return;
  change(+d.set, sets => { const v = L.num(e.target.value), n = +d.n; if (d.f === 'kg') sets.forEach((x, i) => { if (i === n || i > n && !x.done) x.kg = v; }); else sets[n].r = Math.round(v ?? 0); });
  const { row: r } = row(current(), shown(current(), +d.set).e); for (const el of document.querySelectorAll(`[data-set="${d.set}"]`)) el.value = r.sets[+el.dataset.n][el.dataset.f] ?? '';
});
main.addEventListener('focusin', e => { if (e.target.dataset.set != null) e.target.select(); });
main.addEventListener('input', e => { if (e.target.id === 'find') { ui.find = e.target.value; $('.kit').innerHTML = found(); } });
addEventListener('online', () => { if (me) load().then(() => { if (!document.activeElement?.matches('input, textarea')) draw(); }, () => {}); });
// Back on screen after a while: a fresh look, unless someone is typing
document.addEventListener('visibilitychange', () => { if (!document.hidden && me && !ui.form && !ui.own) load().then(() => { if (!document.activeElement?.matches('input, textarea, select')) draw(); watch(); }, () => {}); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

paint(document.querySelector('meta[name=theme-color]').content);
if (me) draw();
try { await load(); draw(); watch(); ahead(); } catch (e) { if (me) draw(); else main.innerHTML = `<section><h1>${e.status === 403 ? 'Paused' : 'Can’t open the app'}</h1><p>${esc(e.say)}</p></section>`; if (me) toast(e.say, true); }
