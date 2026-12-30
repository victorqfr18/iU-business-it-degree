// Settings, moving a log in and out, and the first screen of all.
import { L, T, S, ui, set, esc, today, store, saveSet, say, openSheet, closeSheet, icon, stepper, chips, copy, hooks, $ } from './state.js';
import { starters, pasteBox } from './plan.js';
import * as I from './import.js';
import { sample } from './sample.js';
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25, .5, .25], page = !!window.claude?.use, installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, iphone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.maxTouchPoints > 2 && /Mac/.test(navigator.userAgent));
let files = null; if (page) window.claude.use('downloads').then(d => { files = d; }).catch(() => {});

// Hands over a file: the share sheet on a phone, a download in a browser, or the text itself when neither works
async function hand(filename, type, data, done) {
  if (page) { if (!files) return copy(data, `${done}, as text on your clipboard`); try { await files.save({ filename, data }); say(done); } catch { copy(data, `${done}, as text on your clipboard`); } return; }
  const f = new File([data], filename, { type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); say(done); } catch (e) { if (e?.name !== 'AbortError') openSheet('text', data); } return; }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); say(done);
}

/* ---------- moving in ---------- */
const next = () => { try { const t = localStorage.getItem('gymlog.v1'), d = t && JSON.parse(t); return d?.plan?.current || Object.keys(d?.days ?? {}).length ? t : ''; } catch { return ''; } };
export function moveIn() {
  const near = page ? '' : next();
  return `${near ? '<button class="main" data-do="near" id="near">Bring in Gym log from this phone</button>' : `<ol class="steps"><li><b>Gym log</b> History, then Save a backup</li><li><b>Strong</b> Settings, then Export data</li><li><b>Hevy</b> Settings, then Export workouts</li></ol>`}
  <label class="filebtn">Choose the file<input type="file" id="file" data-in="file" accept=".json,.csv,.txt,application/json,text/csv,text/plain"></label><details><summary>Paste the text instead</summary><label class="sr" for="moved">Backup as text</label><textarea id="moved" data-in="moved" rows="4" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea></details><div id="got-in" aria-live="polite">${report()}</div>`;
}
function report() {
  const g = ui.in; if (!g) return ''; if (g.bad) return `<p class="warn" role="alert">${esc(g.bad)}</p>`; const n = Object.keys(g.days).filter(d => L.trained(g.days[d])).length, old = Object.keys(g.days).filter(d => S.days[d]).length, dates = Object.keys(g.days).sort();
  return `<div class="callout"><b>${T.plural(n, 'session')} from ${esc(g.from)}</b><p>${dates.length ? `${L.show(dates[0], { day: 'numeric', month: 'long', year: 'numeric' })} to ${L.show(dates.at(-1), { day: 'numeric', month: 'long', year: 'numeric' })}. ` : ''}${g.plan ? `Plan: ${esc(g.plan.name)}, ${T.plural(g.plan.days.length, 'session')}. ` : ''}${old ? `${T.plural(old, 'day')} already here ${old === 1 ? 'stays' : 'stay'} as ${old === 1 ? 'it is' : 'they are'}. ` : ''}${esc(typeof g.unsure === 'string' ? g.unsure : '')}</p></div>
  ${g.plan ? `<button class="main" data-do="takein" id="takein">${S.plan ? 'Bring in the results and the plan' : 'Move in'}</button>${S.plan ? '<button data-do="takein" data-keep="1" id="takekeep">Only the results</button>' : ''}` : S.plan ? '<button class="main" data-do="takein" data-keep="1" id="takekeep">Bring in the results</button>' : '<button class="main" data-do="takein" id="takein">Keep the results, then choose a plan</button>'}`;
}
function look(t) { try { ui.in = I.read(t, S); } catch { ui.in = { bad: 'I can’t read this file.' }; } $('#got-in').innerHTML = report(); $('#got-in').scrollIntoView({ block: 'nearest' }); }

/* ---------- the first screen ---------- */
export function welcome() {
  const n = Object.keys(S.days).length;
  return `<section class="stage first" data-c="red"><h1>Topset</h1><p>Every set has a number to beat. The bar shows you what to load.</p><div class="pic">${hooks.bar([20, 10, 5, 2.5], 95)}</div></section>
  ${n ? `<section class="block"><p>${T.plural(n, 'day')} brought in. Now choose a plan, or paste the one you follow.</p></section>` : `<section class="block"><h2>Coming from another app?</h2><p>Bring your results along, so your first set already has something to beat.</p>${moveIn()}</section>`}
  <section class="block"><h2>Start with a plan</h2><p class="soft">Change anything in it later.</p>${starters()}</section><section class="block"><h2>I have my own</h2><p class="soft">Paste it from your notes or a chat, one exercise a line.</p>${pasteBox()}</section>
  <section class="block"><button data-do="demo" id="demo">Look around with made-up data</button></section>${iphone && !installed && !page ? '<section class="block"><h2>Put it on your Home Screen</h2><p>Tap Share, then Add to Home Screen. Do it before you start: the app there keeps its own log, and it opens without a signal.</p></section>' : ''}`;
}

/* ---------- a nudge that doesn't need a server ---------- */
const badge = () => !page && 'setAppBadge' in navigator;
export function mark() { if (!badge() || !S.plan || store.demo) return; (set().badge && L.weekBar(S, today()).left ? navigator.setAppBadge(L.weekBar(S, today()).left) : navigator.clearAppBadge()).catch(() => {}); }
function calendar(at) {
  const two = n => String(n).padStart(2, '0'), stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), [h, m] = at.split(':').map(Number), DAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'], safe = t => t.replace(/[\\;,]/g, '\\$&').replace(/\n/g, ' ');
  const ev = S.plan.week.map((w, i) => { const d = L.dayOf(S, w); if (!d) return ''; let date = L.add(L.monday(today()), i); if (date < today()) date = L.add(date, 7); const day = date.replaceAll('-', ''), end = h * 60 + m + 75, to = Math.min(end, 1439); return ['BEGIN:VEVENT', `UID:topset-${DAY[i]}-${w}@topset`, `DTSTAMP:${stamp}`, `DTSTART:${day}T${two(h)}${two(m)}00`, `DTEND:${day}T${two(Math.floor(to / 60))}${two(to % 60)}00`, `RRULE:FREQ=WEEKLY;BYDAY=${DAY[i]}`, `SUMMARY:${safe(d.name)}`, ...(page ? [] : [`URL:${location.href.split(/[?#]/)[0]}`]), 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${safe(d.name)}`, 'TRIGGER:-PT45M', 'END:VALARM', 'END:VEVENT'].join('\r\n'); }).filter(Boolean);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Topset//EN', ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n';
}

export const sheets = {
  settings: () => { const s = set(), g = s.goal, how = hooks.how(); return { title: 'Settings', body: `
    <h3>Goals</h3><div class="row2 in"><label>Goal weight from, kg<input id="goal0" data-in="goal" inputmode="decimal" autocomplete="off" value="${g?.[0] ?? ''}"></label><label>to, kg<input id="goal1" data-in="goal" inputmode="decimal" autocomplete="off" value="${g?.[1] ?? ''}"></label></div><p class="warn" id="goalsay" role="alert"></p>
    <div class="pair"><span>Weigh-ins a week</span>${stepper('weighs', s.weighIns, 'weighs')}</div><label>What your class is called<input id="cname" data-in="cname" maxlength="30" autocomplete="off" value="${esc(s.className)}"></label>
    ${S.plan ? `<h3>Reminders</h3><div class="add"><input type="time" id="caltime" value="${s.time ?? '18:00'}" aria-label="When you usually train"><button data-do="cal" id="cal">Add training days to my calendar</button></div>${badge() ? `<label class="tick"><input type="checkbox" id="badge" data-in="badge" ${s.badge ? 'checked' : ''}>Show the plates still to go this week on the app icon</label>` : ''}` : ''}
    <h3>Weights</h3><fieldset><legend>Plates in your gym, kg</legend><div class="chips">${PLATES.map(p => `<button data-do="plate" data-v="${p}" aria-pressed="${s.plates.includes(p)}" id="plate-${String(p).replace('.', '-')}">${p}</button>`).join('')}</div></fieldset>
    <div class="pair"><span>Barbell</span>${stepper('sbar', s.bar, 'sbar', 'kg')}</div><div class="pair"><span>Dumbbells go up by</span>${stepper('sdb', s.db, 'sdb', 'kg')}</div><div class="pair"><span>Machines go up by</span>${stepper('sstack', s.stack, 'sstack', 'kg')}</div><p class="soft">A machine you’ve used learns its own pins from what you log.</p>
    ${s.gyms.length ? `<h3>Other gyms</h3>${s.gyms.map((n, i) => `<div class="pair"><span>${esc(n)}</span><button class="danger" data-do="delgym" data-i="${i}" id="delgym-${i}">Remove</button></div>`).join('')}` : ''}
    <h3>Sound</h3><label class="tick"><input type="checkbox" id="sound" data-in="sound" ${s.sound ? 'checked' : ''}>Beep when a rest or a hold is over</label>
    <h3>Claude</h3><button data-do="sheet" data-sheet="claude" data-push="1" id="toclaude">${how === 'page' ? 'Built into this page' : how === 'key' ? 'Answers in the app, with your key' : ui.room ? 'By copy and paste, always the same chat' : 'By copy and paste'}</button>
    <h3>Your data</h3><p class="soft">${page ? 'Your log is kept in this page’s own private storage on claude.ai, with a copy on this device.' : 'Your log is only on this phone. Save a backup now and then.'}</p><button data-do="save" id="save">Save a backup</button><button data-do="sheet" data-sheet="movein" data-push="1" id="tomovein">Bring in a backup, Gym log, Strong or Hevy</button><button data-do="csv" id="csv">Save as a spreadsheet</button><button class="danger" data-do="sheet" data-sheet="wipe" data-push="1" id="towipe">Remove everything</button>` }; },
  movein: () => ({ title: 'Bring in your results', body: moveIn() }),
  wipe: () => ({ title: 'Remove everything?', body: `<p>This removes your plan and ${T.plural(L.sessions(S).length, 'session')}${Object.values(S.days).some(d => d.food) ? ', and your food log' : ''}${page ? ', on every device' : ' from this phone'}. Save a backup first if you may want them back.</p><button data-do="save" id="save2">Save a backup</button><button class="danger" data-do="wipe" id="wipe">Remove everything</button>` }),
  text: () => ({ title: 'Copy it by hand', body: `<p class="soft">This browser won’t copy for me. Hold the text, choose Select All, then Copy.</p><textarea rows="12" readonly id="byhandtext">${esc(ui.arg)}</textarea>` }),
};
const num = (k, by, lo, hi) => b => { saveSet({ [k]: Math.max(lo, Math.min(hi, L.round(set()[k] + by * +b.dataset.n))) }); hooks.sheet(); };
export const actions = {
  near() { ui.in = I.read(next(), S); actions.takein({ dataset: {} }); },
  takein(b) { const g = ui.in; if (!g || g.bad) return; const n = Object.values(g.days).filter(L.trained).length, first = !S.plan; store.replace(I.join(S, g, { keepPlan: !!b.dataset.keep }), 'Results brought in'); ui.in = null; Object.assign(ui, { pick: {}, set: {}, live: '', ex: '', date: today() }); closeSheet(); hooks.draw(); scrollTo(0, 0); say(`${T.plural(n, 'session')} brought in`, !first); },
  demo() { store.show(sample(today())); Object.assign(ui, { tab: 'train', date: today(), chat: [] }); hooks.draw(); scrollTo(0, 0); }, nodemo() { store.hide(); Object.assign(ui, { tab: 'train', date: today(), live: '', ex: '', chat: [], pick: {}, set: {} }); closeSheet(); hooks.draw(); scrollTo(0, 0); },
  weighs: num('weighIns', 1, 0, 7), sbar: num('bar', 2.5, 5, 30), sdb: num('db', .5, .5, 5), sstack: num('stack', .5, .5, 20),
  plate(b) { const v = +b.dataset.v, p = set().plates, l = p.includes(v) ? p.filter(x => x !== v) : [...p, v].sort((a, c) => c - a); if (!l.length) return; saveSet({ plates: l }); hooks.sheet(); }, delgym(b) { saveSet({ gyms: set().gyms.filter((_, i) => i !== +b.dataset.i) }); hooks.sheet(); },
  save: () => hand(`topset-${today()}.json`, 'application/json', I.backup(S), 'Backup saved'), csv: () => hand(`topset-${today()}.csv`, 'text/csv', '\ufeff' + I.toCsv(S), 'Spreadsheet saved'),
  cal() { const t = $('#caltime').value; if (!/^\d\d:\d\d$/.test(t)) { $('#caltime').focus(); return; } saveSet({ time: t }); hand('topset.ics', 'text/calendar', calendar(t), 'Open the file to add your training days'); },
  wipe() { store.replace({ plan: null, set: {}, targets: {}, moves: {}, days: {} }, 'Everything removed'); Object.assign(ui, { tab: 'train', live: '', ex: '', date: today(), pick: {}, set: {} }); closeSheet(); hooks.draw(); scrollTo(0, 0); say('Everything removed', true); },
};
export const inputs = {
  async file(e) { const f = e.target.files[0]; if (!f) return; if (f.size > 2e7) { ui.in = { bad: 'This file is too big to be a training log.' }; $('#got-in').innerHTML = report(); return; } look(await f.text()); e.target.value = ''; }, moved: e => { if (e.target.value.trim()) look(e.target.value); },
  goal() { const a = L.num($('#goal0').value), b = L.num($('#goal1').value), empty = !$('#goal0').value.trim() && !$('#goal1').value.trim(), ok = v => v > 30 && v < 250; $('#goalsay').textContent = ''; if (empty) { hooks.quietly(() => saveSet({ goal: null })); return; } if (!ok(a) && !ok(b)) return; const l = [ok(a) ? a : b, ok(b) ? b : a]; if (l[0] > l[1]) { $('#goalsay').textContent = 'The first number has to be the lower one.'; return; } hooks.quietly(() => saveSet({ goal: l })); },
  cname: e => { const v = e.target.value.trim(); if (v) hooks.quietly(() => saveSet({ className: v })); }, sound: e => saveSet({ sound: e.target.checked }),
  async badge(e) { const on = e.target.checked; if (on && 'Notification' in window && Notification.permission !== 'granted') { const p = await Notification.requestPermission().catch(() => 'denied'); if (p !== 'granted') { e.target.checked = false; say('Your phone doesn’t allow it. Turn on notifications for Topset first'); return; } } saveSet({ badge: on }); mark(); },
};
