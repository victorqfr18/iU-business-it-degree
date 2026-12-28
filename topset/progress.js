// Progress: the week so far, what the log is telling you, strength, muscles, body weight and every session.
import { L, T, S, ui, set, D, esc, move, today, store, savePlan, say, openSheet, closeSheet, go, head, chips, icon, copy, hooks, $ } from './state.js';
import { MUSCLES } from './moves.js';
import * as draw from './draw.js';
const cap = t => t[0].toUpperCase() + t.slice(1), signed = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;

export function weekText(b) {
  const p = [b.sessions.of && `${b.sessions.done} of ${T.plural(b.sessions.of, 'session')}`, b.classes.of && `${b.classes.done} of ${b.classes.of} ${esc(set().className)}`, b.weighs.of && `${b.weighs.done} of ${T.plural(b.weighs.of, 'weigh-in')}`].filter(Boolean); return p.join(', ');
}
export function weekStage() {
  const b = L.weekBar(S, today()), n = L.fullWeeks(S, today()), run = (() => { let i = n[0].full ? 0 : 1, c = 0; while (n[i]?.full) { c++; i++; } return c; })();
  return `<section class="stage" data-c="black"><p class="over">This week’s bar</p><h1>${b.full ? 'Fully loaded' : `${T.plural(b.left, 'plate')} to go`}</h1><p>${weekText(b)}.</p><div class="pic">${draw.weekBar(b.items, weekText(b))}</div>${run > 1 ? `<p><b>${run} full weeks in a row.</b></p>` : ''}
  <ol class="weeks" aria-label="The last twelve weeks">${n.slice().reverse().map(w => { const f = w.items.filter(x => x.on).length / Math.max(1, w.items.length); return `<li class="${w.full ? 'full' : ''}" title="${L.show(w.m)}"><i style="height:${Math.round(f * 100)}%"></i><span class="sr">Week of ${L.show(w.m)}: ${Math.round(f * 100)}%</span></li>`; }).join('')}</ol><p class="over">The last twelve weeks</p></section>`;
}
// The change over about six weeks, in the estimated one-rep max or in reps
function lifts() {
  const seen = new Map(); for (const s of L.sessions(S)) for (const [id, e] of Object.entries(s.ex)) if (L.setsOf(e).length) seen.set(id, (seen.get(id) ?? 0) + 1);
  const mine = new Set(S.plan.days.flatMap(d => d.ex.map(x => x.id)));
  return [...seen].map(([id, n]) => { const v = L.versionOf(S, move(id), null, '9999'), c = L.curve(S, id, v), end = c.points.at(-1); if (!end) return null; const old = c.points.filter(p => L.gap(p.date, end.date) >= 21 && L.gap(p.date, end.date) <= 70).at(0); return { id, n, c, end, by: old ? L.round(end.y - old.y, 1) : null, mine: mine.has(id) }; }).filter(Boolean).sort((a, b) => b.mine - a.mine || (a.end.date < b.end.date ? 1 : a.end.date > b.end.date ? -1 : b.n - a.n));
}
function strength() {
  const l = lifts(), show = ui.allLifts ? l : l.slice(0, 8), with6 = l.filter(x => x.by !== null), up = with6.filter(x => x.by > 0).length;
  return `<section class="block"><h2>Strength</h2>${l.length ? `<p class="soft">${with6.length ? `${up} of ${T.plural(with6.length, 'exercise')} up over the last weeks. ` : ''}Weights are the estimated most you could lift once.</p><ol class="list tight">${show.map(x => `<li class="ex"><button data-do="sheet" data-sheet="exercise" data-id="${x.id}" id="l-${x.id}"><b>${esc(move(x.id).name)}</b><span>${x.c.bare ? (L.timed(move(x.id)) ? `${x.end.y} s` : T.plural(x.end.y, 'rep')) : `${x.end.y} kg`}</span>${x.by === null ? '' : `<em class="${x.by > 0 ? 'up' : x.by < 0 ? 'down' : 'same'}">${x.by ? signed(x.by) : 'Same'}</em>`}</button></li>`).join('')}</ol>${l.length > 8 ? `<button class="quiet" data-do="alllifts" id="alllifts">${ui.allLifts ? 'Show fewer' : `Show all ${l.length}`}</button>` : ''}` : '<p class="soft">After your first session, every exercise gets its own line here.</p>'}</section>`;
}
function muscles() {
  const mon = L.monday(today()), last = ui.muscles === 'four', v = last ? L.volume(S, L.add(today(), -27), today()) : L.volume(S, mon, today()), p = L.planVolume(S), n = m => (last ? L.round(v[m] / 4, 1) : v[m]), max = Math.max(1, ...MUSCLES.map(m => Math.max(p[m], n(m))));
  return `<section class="block"><h2>Sets per muscle</h2>${chips('muscles', [['week', 'This week'], ['four', 'Average of four weeks']], ui.muscles)}<ul class="bars">${MUSCLES.filter(m => p[m] || n(m)).map(m => `<li><span>${cap(m)}</span><div><i style="width:${n(m) / max * 100}%"></i>${p[m] ? `<u style="left:${p[m] / max * 100}%"></u>` : ''}</div><b>${n(m)}<small>/${p[m]}</small></b></li>`).join('')}</ul><p class="soft">The mark is what your plan holds in a week. A set counts one for its main muscle and a half for the others.</p></section>`;
}
function weight() {
  const w = L.weights(S), t = L.trend(S, today()), g = set().goal, tape = k => Object.keys(S.days).filter(d => S.days[d][k] > 0).sort().slice(-2).reverse().map(d => `${S.days[d][k]} cm on ${L.show(d)}`).join(', before that ');
  return `<section class="block"><h2>Body weight</h2>${w.length > 1 ? `<div class="chartbox" data-chart="weight"></div>` : `<p class="soft">${w.length ? `${w[0].avg} kg so far. The line starts with a second week.` : 'Step on the scale a few mornings a week and type it in on the Train page. The weekly average hides the daily noise.'}</p>`}${t ? `<p>${Math.abs(t.rate) < .05 ? 'Holding steady.' : `${signed(t.rate)} kg a week.`} ${t.eta === 'there' ? 'You’re inside your goal.' : t.eta ? `At this pace you reach ${t.eta.kg} kg around ${L.show(t.eta.date)}.` : g ? 'At this pace it isn’t moving towards your goal.' : ''}</p>` : ''}${tape('waist') ? `<p>Waist: ${tape('waist')}</p>` : ''}${tape('arm') ? `<p>Flexed arm: ${tape('arm')}</p>` : ''}${g ? '' : '<button class="quiet" data-do="sheet" data-sheet="settings" id="setgoal">Set a goal weight</button>'}</section>`;
}
function log() {
  const all = L.sessions(S), l = ui.allDays ? all.slice(0, 120) : all.slice(0, 6), cls = Object.keys(S.days).filter(d => S.days[d].class).sort().reverse();
  return `${all.length ? `<section class="block"><h2>Sessions</h2><ol class="list tight">${l.map(s => { const n = Object.values(s.ex).reduce((a, e) => a + L.setsOf(e).length, 0), rec = L.recordsOn(S, s.date).length, d = L.dayOf(S, s.day); return `<li class="ex"><button data-do="date" data-d="${s.date}" id="day-${s.date}"><i class="spot" data-c="${d?.colour ?? 'black'}"></i><b>${esc(d?.name ?? 'Session')}</b><span>${L.show(s.date, { weekday: 'short', day: 'numeric', month: 'short' })}, ${T.plural(n, 'set')}</span>${rec ? `<em class="up">${T.plural(rec, 'record')}</em>` : ''}</button></li>`; }).join('')}</ol>${all.length > 6 ? `<button class="quiet" data-do="alldays" id="alldays">${ui.allDays ? 'Show fewer' : `Show ${all.length > 120 ? 'the last 120' : `all ${all.length}`}`}</button>` : ''}</section>` : ''}
  ${cls.length ? `<section class="block"><h2>${esc(set().className)}</h2><p class="soft">${T.plural(cls.filter(d => L.gap(d, today()) < 28).length, 'class', 'classes')} in four weeks</p><ol class="list tight">${cls.slice(0, ui.allClass ? 200 : 5).map(d => { const c = S.days[d].class; return `<li class="ex"><button data-do="date" data-d="${d}" id="cl-${d}"><b>${esc(c.taught) || 'No notes'}</b><span>${L.show(d)}${c.stuck ? `. Struggled with: ${esc(c.stuck)}` : ''}</span></button></li>`; }).join('')}</ol>${cls.length > 5 ? `<button class="quiet" data-do="allclass" id="allclass">${ui.allClass ? 'Show fewer' : `Show all ${cls.length}`}</button>` : ''}</section>` : ''}`;
}
export function view() {
  const tips = L.insights(S, today()).slice(0, 2);
  return `${head('Progress')}${weekStage()}${tips.map(t => `<section class="block tip"><h2>${esc(t.head)}</h2><p>${esc(t.text)}</p>${t.action ? `<button data-do="deload" id="dodeload">${t.action}</button>` : ''}</section>`).join('')}${strength()}${muscles()}${weight()}${log()}<section class="block"><button data-do="copybrief" id="copybrief">Copy four weeks as text</button></section>`;
}
// Charts are drawn once their width is known
export function charts() {
  for (const box of document.querySelectorAll('[data-chart]')) {
    let pts, o; if (box.dataset.chart === 'weight') { pts = L.weights(S).slice(-26).map(w => ({ date: w.m, y: w.avg, say: `${w.avg} kg, week of ${L.show(w.m)}` })); o = { unit: ' kg', goal: set().goal, label: 'Weekly average body weight' }; }
    else { const id = box.dataset.id, c = L.curve(S, id, box.dataset.v); if (!c.points.length) continue; pts = c.points.slice(-40).map(p => ({ ...p, say: `${L.show(p.date)}: ${T.sets(p.sets, move(id))}` })); o = { unit: c.bare ? (L.timed(move(id)) ? ' s' : ' reps') : ' kg', label: `${move(id).name} over time` }; }
    const { html, spots } = draw.line(pts, { ...o, width: Math.max(260, box.clientWidth) }); box.innerHTML = `${html}<p class="tip2" hidden></p>`; const tip = box.querySelector('.tip2'), pick = box.querySelector('.pick');
    box.onpointerdown = box.onpointermove = e => { const x = e.clientX - box.getBoundingClientRect().left; let i = 0; spots.forEach((s, j) => { if (Math.abs(s[0] - x) < Math.abs(spots[i][0] - x)) i = j; }); pick.removeAttribute('hidden'); pick.setAttribute('cx', spots[i][0]); pick.setAttribute('cy', spots[i][1]); tip.hidden = false; tip.textContent = pts[i].say; };
  }
}

export const sheets = {
  exercise: () => {
    const id = ui.arg, m = move(id), all = L.history(S, id, { deload: true }), vs = [...new Set(all.map(h => h.v))], v = vs.includes(ui.exV) ? ui.exV : L.versionOf(S, m, null, '9999'), h = all.filter(x => x.v === v), sets = h.flatMap(x => x.sets.map(s => ({ ...s, date: x.date }))), top = sets.filter(s => s.kg > 0).sort((a, b) => b.kg - a.kg || b.r - a.r)[0], one = sets.slice().sort((a, b) => L.oneRep(b) - L.oneRep(a))[0], most = sets.slice().sort((a, b) => b.r - a.r)[0];
    const slotDay = S.plan.days.find(d => d.ex.some(x => x.id === id)), slot = slotDay && L.slotOf(S, slotDay.id, id), next = slot && L.suggest(S, slot, slotDay.id, L.add(today(), 1), { v });
    return { title: m.name, body: `<p class="soft">${[cap(m.main || 'no muscle set'), ...m.also].join(', ')}</p>${vs.length > 1 ? chips('exv', vs.map(x => [x, x || 'The usual one']), v) : ''}
      ${L.curve(S, id, v).points.length > 1 ? `<div class="chartbox" data-chart="ex" data-id="${id}" data-v="${esc(v)}"></div>` : ''}
      ${sets.length ? `<dl class="facts">${L.oneRep(one) ? `<div><dt>Could lift once, about</dt><dd>${L.round(L.oneRep(one), 1)} kg</dd></div>` : ''}${top ? `<div><dt>Heaviest</dt><dd>${top.kg} × ${top.r}<small>${L.show(top.date)}</small></dd></div>` : ''}<div><dt>${L.timed(m) ? 'Longest' : 'Most reps'}</dt><dd>${L.timed(m) ? `${most.r} s` : `${most.r}${most.kg ? ` at ${most.kg} kg` : ''}`}<small>${L.show(most.date)}</small></dd></div></dl>` : ''}
      ${next ? `<div class="callout"><b>Next: ${esc(T.target(next, m))}</b><p>${esc(next.why)}</p></div>` : ''}
      ${h.length ? `<h3>Every time</h3><ol class="list tight">${h.slice(0, 30).map((x, i) => { const then = h.slice(i + 1).find(q => q.day === x.day && q.mode !== 'deload'), c = x.mode === 'deload' ? 'Deload' : then && slot ? ['Lower', 'Same', 'Better'][L.compare(x.sets, then.sets, slot.lo) + 1] : ''; return `<li class="ex"><button data-do="date" data-d="${x.date}" id="h-${x.date}"><b>${esc(T.sets(x.sets, m))}</b><span>${L.show(x.date, { day: 'numeric', month: 'short', ...(x.date.slice(0, 4) === today().slice(0, 4) ? {} : { year: 'numeric' }) })}${x.note ? `. ${esc(x.note)}` : ''}</span>${c ? `<em class="${{ Better: 'up', Lower: 'down' }[c] ?? 'same'}">${c}</em>` : ''}</button></li>`; }).join('')}</ol>` : '<p class="soft">Not done yet.</p>'}` };
  },
};
export const actions = {
  muscles(b) { ui.muscles = b.dataset.v; hooks.draw(); }, exv(b) { ui.exV = b.dataset.v; hooks.sheet(); }, alllifts() { ui.allLifts = !ui.allLifts; hooks.draw(); }, alldays() { ui.allDays = !ui.allDays; hooks.draw(); }, allclass() { ui.allClass = !ui.allClass; hooks.draw(); },
  deload() { const from = today(); savePlan(p => { (p.deloads ??= []).push({ from, to: L.add(from, 6) }); }, 'Deload planned'); say('The next seven days are a deload', true); }, copybrief: () => copy(T.brief(S, today()), 'Four weeks copied'),
};
export const inputs = {};
