// The rules: money, dates, subscriptions, backup. No page and no clock in here, so all of it can be tested.
// Money is whole cents. Dates are 'YYYY-MM-DD' and months 'YYYY-MM', which also sort as text.

/* ---------- money ---------- */
export const MOST = 100_000_000;   // a million euro
// What you type, in cents. Null when it isn't clear: 1.234 could be 1.23 or 1,234, so it asks instead of guessing
export function cents(text) {
  const t = String(text ?? '').replace(/[€\s\u00a0]/g, '');
  const m = t.match(/^(\d+|\d{1,3}(?:,\d{3})+(?=\.)|\d{1,3}(?:\.\d{3})+(?=,))?(?:[.,](\d{0,2}))?$/);
  if (!m || !(m[1] || m[2])) return null;
  const n = Number((m[1] ?? '0').replace(/[.,]/g, '')) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  return n <= MOST ? n : null;
}
export const plain = c => `${c < 0 ? '-' : ''}${Math.floor(Math.abs(c) / 100)}.${String(Math.abs(c) % 100).padStart(2, '0')}`;
export const euro = c => plain(c).replace(/^(-?)(\d+)/, (_, s, n) => `${s}€${n.replace(/\B(?=(\d{3})+$)/g, ',')}`);
export const sum = list => list.reduce((n, x) => n + x.cents, 0);

/* ---------- dates ---------- */
const two = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const parts = d => d.split('-').map(Number), date = (y, m, d) => `${String(y).padStart(4, '0')}-${two(m)}-${two(d)}`;
export const inMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();   // m from 1
export const isDate = d => { if (typeof d !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(d)) return false; const [y, m, n] = parts(d); return y > 1999 && m > 0 && m < 13 && n > 0 && n <= inMonth(y, m); };
const days = d => { const [y, m, n] = parts(d); return Date.UTC(y, m - 1, n) / 864e5; };   // UTC, so summer time never makes a day longer
export const gap = (a, b) => days(b) - days(a);
export const plus = (d, n) => new Date((days(d) + n) * 864e5).toISOString().slice(0, 10);
export const month = d => d.slice(0, 7);
export const monthPlus = (m, n) => { const [y, k] = parts(m), i = y * 12 + k - 1 + n; return `${Math.floor(i / 12)}-${two(i % 12 + 1)}`; };
export const dayOf = d => parts(d)[2];
export const lastDay = d => { const [y, m, n] = parts(d); return n === inMonth(y, m); };

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (m, now = '') => { const [y, k] = parts(m); return MONTHS[k - 1] + (now && now.startsWith(String(y)) ? '' : ` ${y}`); };
export const monthShort = m => MONTHS[parts(m)[1] - 1].slice(0, 3);
// 5 Jan, and 5 Jan 2028 when it isn't this year. The day of the week only this year, or it gets too long
export const show = (d, now) => { const [y, m, n] = parts(d); return `${n} ${MONTHS[m - 1].slice(0, 3)}${now && parts(now)[0] === y ? '' : ` ${y}`}`; };
export const showDay = (d, now) => { const n = gap(d, now); return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : `${d.slice(0, 4) === now.slice(0, 4) ? `${DAYS[(days(d) + 4) % 7]} ` : ''}${show(d, now)}`; };
export const when = (d, now) => { const n = gap(now, d); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 0 ? `in ${n} days` : n === -1 ? 'yesterday' : `${-n} days ago`; };
export const slashed = d => d.split('-').reverse().join('/');

/* ---------- when a subscription renews ---------- */
export const EVERY = { week: ['Weekly', 'a week', 52], month: ['Monthly', 'a month', 12], year: ['Yearly', 'a year', 1] };
// The payment after this one. `day` is the day it really belongs to: 31 gives 28 Feb and then 31 Mar again, 29 gives 28 Feb until the next leap year
export function after(d, every, day = dayOf(d)) {
  if (every === 'week') return plus(d, 7);
  const [y, m] = parts(every === 'year' ? monthPlus(month(d), 12) : monthPlus(month(d), 1));
  return date(y, m, Math.min(day, inMonth(y, m)));
}
export const yearly = s => s.cents * EVERY[s.every][2];
export const active = data => Object.values(data.subs).filter(s => !s.cancelled).sort((a, b) => a.next.localeCompare(b.next) || a.name.localeCompare(b.name));
export const cancelled = data => Object.values(data.subs).filter(s => s.cancelled).sort((a, b) => b.cancelled.localeCompare(a.cancelled) || a.name.localeCompare(b.name));
// Trials cost nothing yet, so they are kept apart
export function totals(data) {
  const of = list => { const year = list.reduce((n, s) => n + yearly(s), 0); return { year, month: Math.round(year / 12) }; }, on = active(data);
  return { ...of(on.filter(s => !s.trial)), trials: of(on.filter(s => s.trial)), saved: of(cancelled(data)) };
}
export const SOON = 7;
export const soon = (s, now) => gap(now, s.next) <= SOON;

/* ---------- what is kept ---------- */
export const CATS = [['groceries', 'Groceries'], ['eating', 'Eating out'], ['transport', 'Transport'], ['home', 'Home'], ['gym', 'Gym and BJJ'], ['study', 'Study'], ['fun', 'Fun'], ['other', 'Other']];
export const blank = () => ({ v: 1, budget: null, cats: CATS.map(([id, name]) => ({ id, name })), spend: {}, subs: {} });

// Writes down every payment that has come due, with the price of that moment. A payment is named after its subscription and date,
// and `next` moves on past it: opening the app ten times, or after a month, counts each one once. Later changes don't touch it.
export function settle(data, now) {
  let spend = data.spend, subs = data.subs;
  for (const s of Object.values(data.subs)) {
    if (s.cancelled || s.next > now) continue;
    let next = s.next; const add = {};
    while (next <= now) { const id = `${s.id}@${next}`; if (!spend[id]) add[id] = { id, date: next, cents: s.cents, cat: s.cat, note: '', sub: s.id, name: s.name }; next = after(next, s.every, s.day); }
    spend = { ...spend, ...add }; subs = { ...subs, [s.id]: { ...s, next, trial: false } };
  }
  return subs === data.subs ? data : { ...data, spend, subs };
}
// The renewal dates already counted for a subscription, oldest first
export const counted = (data, id) => Object.values(data.spend).filter(e => e.sub === id).map(e => e.id.split('@')[1]).sort();
// A new date for a subscription can mean a payment that was already counted. Those on or after it have to go, or they count twice.
// One less than half a period before it is probably the same payment, so the form asks
export function clash(data, s, next) {
  const old = data.subs[s.id]; if (!old || old.next === next) return null;
  const half = { week: 3, month: 15, year: 182 }[s.every], dates = counted(data, s.id).filter(d => gap(d, next) <= half);
  return dates.length ? { dates, must: dates.some(d => d >= next) } : null;
}
export function saveSub(data, s, now, same = true) {
  const c = clash(data, s, s.next), spend = { ...data.spend };
  if (c && (c.must || same)) for (const d of c.dates) delete spend[`${s.id}@${d}`];
  return settle({ ...data, spend, subs: { ...data.subs, [s.id]: s } }, now);
}
export const cancel = (data, id, now) => ({ ...data, subs: { ...data.subs, [id]: { ...data.subs[id], cancelled: now } } });
// Starting again skips what would have been paid while it was off
export function restart(data, id, now) {
  const { cancelled: _, ...s } = data.subs[id]; let next = s.next, moved = false;
  while (next < now) { next = after(next, s.every, s.day); moved = true; }
  return settle({ ...data, subs: { ...data.subs, [id]: { ...s, next, trial: s.trial && !moved } } }, now);
}
const without = (o, id) => { const { [id]: _, ...rest } = o; return rest; };
export const dropSub = (data, id) => ({ ...data, subs: without(data.subs, id) });
export const saveEntry = (data, e) => ({ ...data, spend: { ...data.spend, [e.id]: e } });
export const dropEntry = (data, id) => ({ ...data, spend: without(data.spend, id) });
// The same amount within three days: one typed in and one counted by itself are probably the same payment
export const twin = (data, c, d, bySub) => c == null ? undefined : Object.values(data.spend).find(e => !!e.sub === bySub && e.cents === c && Math.abs(gap(e.date, d)) <= 3);

/* ---------- categories ---------- */
export const cat = (data, id) => data.cats.find(c => c.id === id) ?? { id, name: 'Other' };
export const nameOf = (data, e) => e.sub ? data.subs[e.sub]?.name ?? e.name : '';
export function catMistake(data, name, id) {
  const n = name.trim(); if (!n) return 'Give it a name.';
  return data.cats.some(c => c.id !== id && c.name.toLowerCase() === n.toLowerCase()) ? `There’s already a category called ${n}.` : '';
}

/* ---------- months ---------- */
export const inside = (data, m) => Object.values(data.spend).filter(e => month(e.date) === m).sort((a, b) => b.date.localeCompare(a.date) || (b.at ?? 0) - (a.at ?? 0) || a.id.localeCompare(b.id));
// Every month from the first entry to this one, and at least six
export function months(data, now) {
  const all = {}; let first = monthPlus(month(now), -5);
  for (const e of Object.values(data.spend)) { const m = month(e.date); all[m] = (all[m] ?? 0) + e.cents; if (m < first) first = m; }
  const list = []; for (let m = first; m <= month(now); m = monthPlus(m, 1)) list.push({ m, cents: all[m] ?? 0 });
  return list;
}
export function byCat(data, m) {
  const was = monthPlus(m, -1), got = {};
  for (const e of Object.values(data.spend)) { const k = month(e.date); if (k !== m && k !== was) continue; const c = cat(data, e.cat), g = got[c.id] ??= { ...c, now: 0, was: 0 }; g[k === m ? 'now' : 'was'] += e.cents; }
  return Object.values(got).sort((a, b) => b.now - a.now || b.was - a.was);
}
// A round number the tallest bar fits under
export const ceiling = c => { const e = Math.max(c, 1000), p = 10 ** Math.floor(Math.log10(e)); return [1, 2, 3, 4, 5, 6, 8, 10].map(k => k * p).find(k => k >= e); };

/* ---------- files ---------- */
export const backup = (data, now) => JSON.stringify({ app: 'money', saved: now, ...data }, null, 1);
// Reads a backup. Anything odd and the whole file is refused, because restoring replaces what's on the phone
export function readBackup(text) {
  let b; try { b = JSON.parse(text); } catch { return { bad: 'That isn’t a backup of this app.' }; }
  if (b?.app !== 'money') return { bad: 'That isn’t a backup of this app.' };
  if (b.v !== 1) return { bad: 'That backup is from a newer version. Open the app with a signal first, so it updates.' };
  const str = s => typeof s === 'string', sane = n => Number.isInteger(n) && n > 0 && n <= MOST, all = o => o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o) : null;
  const spend = all(b.spend), subs = all(b.subs), hurt = { bad: 'That backup is damaged, so nothing was changed.' };
  if (!spend || !subs || !Array.isArray(b.cats) || !b.cats.length || !(b.budget === null || sane(b.budget))) return hurt;
  if (!b.cats.every(c => str(c?.id) && c.id && str(c.name) && c.name) || !b.cats.some(c => !c.hidden) || new Set(b.cats.map(c => c.id)).size !== b.cats.length) return hurt;
  const known = new Set(b.cats.map(c => c.id));
  if (!spend.every(([id, e]) => e?.id === id && isDate(e.date) && sane(e.cents) && known.has(e.cat) && (e.sub === undefined || str(e.sub) && str(e.name) && id.startsWith(`${e.sub}@`) && isDate(id.split('@')[1])))) return hurt;
  if (!subs.every(([id, s]) => s?.id === id && !id.includes('@') && str(s.name) && s.name && sane(s.cents) && Object.hasOwn(EVERY, s.every) && isDate(s.next) && Number.isInteger(s.day) && s.day > 0 && s.day < 32 && known.has(s.cat) && (s.cancelled === undefined || isDate(s.cancelled)))) return hurt;
  return {
    saved: isDate(b.saved) ? b.saved : null,
    data: {
      v: 1, budget: b.budget, cats: b.cats.map(c => ({ id: c.id, name: c.name, ...(c.hidden ? { hidden: true } : {}) })),
      spend: Object.fromEntries(spend.map(([id, e]) => [id, { id, date: e.date, cents: e.cents, cat: e.cat, note: str(e.note) ? e.note : '', ...(e.sub ? { sub: e.sub, name: e.name } : {}), ...(Number.isFinite(e.at) ? { at: e.at } : {}) }])),
      subs: Object.fromEntries(subs.map(([id, s]) => [id, { id, name: s.name, cents: s.cents, every: s.every, next: s.next, day: s.day, cat: s.cat, trial: !!s.trial, ...(s.cancelled ? { cancelled: s.cancelled } : {}) }])),
    },
  };
}
// A note that starts with = or + would run as a formula in Excel
const cell = v => { const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return /[",\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t; };
export const csv = data => '\ufeff' + [['Date', 'Amount (EUR)', 'Category', 'Note', 'Type'], ...Object.values(data.spend).sort((a, b) => a.date.localeCompare(b.date) || (a.at ?? 0) - (b.at ?? 0))
  .map(e => [slashed(e.date), plain(e.cents), cat(data, e.cat).name, [nameOf(data, e), e.note].filter(Boolean).join(': '), e.sub ? 'Subscription' : 'Spending'])].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';

/* ---------- calendar ---------- */
// The event goes to a page in Safari in the part of the link after #, which a browser never sends to the website
export const pack = s => new URLSearchParams({ i: s.id, n: s.name, c: s.cents, e: s.every, d: s.next, k: s.day, ...(s.trial ? { t: 1 } : {}) }).toString();
export function unpack(text) {
  const p = new URLSearchParams(text), s = { id: p.get('i') ?? '', name: (p.get('n') ?? '').slice(0, 200), cents: Number(p.get('c')), every: p.get('e') ?? '', next: p.get('d'), day: Number(p.get('k')), trial: p.has('t') };
  return s.name && Number.isInteger(s.cents) && s.cents > 0 && Object.hasOwn(EVERY, s.every) && isDate(s.next) && Number.isInteger(s.day) && s.day > 0 && s.day < 32 ? s : null;
}
function rule({ every, day, next }) {
  if (every === 'week') return 'FREQ=WEEKLY';
  if (every === 'year') return day === 29 && parts(next)[1] === 2 ? 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1' : 'FREQ=YEARLY';
  // A plain "monthly on the 31st" skips short months in a calendar. The last of 28, 29 and 30 is the 30th, or the end of February
  return day === 31 ? 'FREQ=MONTHLY;BYMONTHDAY=-1' : day > 28 ? `FREQ=MONTHLY;BYMONTHDAY=${[28, 29, 30].filter(n => n <= day)};BYSETPOS=-1` : 'FREQ=MONTHLY';
}
export const eventName = s => s.trial ? `${s.name}: free trial ends, then ${euro(s.cents)} ${EVERY[s.every][1]}` : `${s.name} renews, ${euro(s.cents)}`;
const fold = l => { const out = ['']; let n = 0; for (const ch of l) { const w = new TextEncoder().encode(ch).length; if (n + w > 73) { out.push(''); n = 0; } out[out.length - 1] += ch; n += w; } return out.join('\r\n '); };
export function ics(s, stamp) {
  const text = t => t.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, ' '), d = t => t.replaceAll('-', '');
  // Safari ignores an event it already has, even when it changed. So a change makes a new one, and the same one twice doesn't
  const uid = `${s.id}-${s.every}-${d(s.next)}-${s.cents}${s.trial ? '-trial' : ''}@money.app`.replace(/[^\w@.-]/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Money//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d(s.next)}`, `DTEND;VALUE=DATE:${d(plus(s.next, 1))}`,
    `SUMMARY:${text(eventName(s))}`, 'TRANSP:TRANSPARENT', ...(s.trial ? [] : [`RRULE:${rule(s)}`]),
    // An all-day event starts at midnight, so 1 day and 15 hours before it is 9 in the morning, 2 days before
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(eventName(s))}`, 'TRIGGER:-P1DT15H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
