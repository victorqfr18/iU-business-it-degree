import { makePaper, mark, WRITTEN } from './bank.js';

const $ = id => document.getElementById(id);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* the paper still works, it just isn't kept */ } };
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
// `code` in a question becomes <code>, everything else stays text
const rich = text => text.split('`').map((t, i) => i % 2 ? h('code', { textContent: t }) : t);

const NOW = 'mock.current.v1', OLD = 'mock.papers.v1';
// Before there are any marks, start from what went wrong in the last real exam
const KNOWN_WEAK = ['w-equals', 'w-compareto', 'w-clone', 'w-five', 'w-date', 'w-declare', 'w-fix'];
const UNITS = { 1: 'Programming style', 2: 'Working with objects', 3: 'Packages and libraries', 4: 'Data structures', 5: 'Strings and calendar', 6: 'Files and streams' };
let cur = null, paper = null, ticker = null;   // cur: { seed, mode, weak, endsAt, startedAt, answers, onPaper, ticks, handedIn }

const papers = () => load(OLD, []);
const date = ms => new Date(ms).toLocaleDateString('en-IE', { day: 'numeric', month: 'short', year: 'numeric' });

/* ---------- points ---------- */
function markOne(q) {
  const a = cur.answers[q.id];
  if (q.kind === 'mc') { const ok = a === q.answer; return { got: ok ? q.pts : 0, ok, blank: a === undefined }; }
  const m = mark(q, cur.onPaper[q.id] ? '' : a), ticks = cur.ticks[q.id] ?? {};
  const parts = m.parts.map((p, i) => ({ ...p, on: ticks[i] ?? p.ok === true }));
  return { got: parts.reduce((s, p) => s + (p.on ? p.pts : 0), 0), parts, notes: m.notes, blank: !cur.onPaper[q.id] && !String(a ?? '').trim() };
}
const total = () => paper.questions.reduce((s, q) => s + q.pts, 0);
const got = () => paper.questions.reduce((s, q) => s + markOne(q).got, 0);

function record() {
  const list = papers().filter(p => p.startedAt !== cur.startedAt);
  list.push({ ...cur, got: got(), total: total(), by: paper.questions.map(q => ({ id: q.id, kind: q.kind, topic: q.topic, unit: q.unit, pts: q.pts, got: markOne(q).got })) });
  save(OLD, list.sort((a, b) => a.startedAt - b.startedAt).slice(-40));
}
// Average of the last three times a topic came up
function standing() {
  const seen = new Map();
  for (const p of papers()) for (const b of p.by) { if (!seen.has(b.id)) seen.set(b.id, { ...b, tries: [] }); seen.get(b.id).tries.push(b.got / b.pts); }
  return [...seen.values()].map(s => { const last = s.tries.slice(-3); return { ...s, avg: last.reduce((a, b) => a + b, 0) / last.length }; });
}
const weakIds = () => { const s = standing(), tried = new Set(s.map(x => x.id)); return [...s.filter(x => x.kind === 'written' && x.avg < .7).map(x => x.id), ...KNOWN_WEAK.filter(id => !tried.has(id))]; };

/* ---------- home ---------- */
function home() {
  clearInterval(ticker); document.title = 'Java mock exam';
  $('exam').hidden = true; $('home').hidden = false;
  const open = load(NOW, null);
  $('resume').hidden = !open;
  if (open) { const left = open.endsAt ? Math.ceil((open.endsAt - Date.now()) / 6e4) : null; $('resume-text').textContent = `Paper ${open.seed} isn’t finished. ${left === null ? 'It has no time limit.' : left > 0 ? `${left} ${left === 1 ? 'minute' : 'minutes'} left.` : 'Its time has run out.'}`; $('resume-go').textContent = left !== null && left <= 0 ? 'See the marks' : 'Carry on'; }
  const list = papers().reverse();
  $('hist').replaceChildren(...list.map(p => {
    const pct = Math.round(p.got / p.total * 100), i = h('i', { className: pct >= 50 ? 'pass' : '' }); i.style.width = pct + '%';
    const b = h('button', {}, h('span', {}, `${p.mode === 'full' ? 'Full exam' : 'Written only'}, paper ${p.seed} `, h('small', { textContent: date(p.startedAt) })), h('b', { textContent: `${p.got} / ${p.total}` }), h('span', { className: 'track' }, i));
    b.onclick = () => { cur = { seed: p.seed, mode: p.mode, weak: p.weak, endsAt: p.endsAt, startedAt: p.startedAt, answers: p.answers, onPaper: p.onPaper, ticks: p.ticks, handedIn: p.handedIn }; show(); };
    return h('li', {}, b);
  }));
  $('hist-cap').textContent = list.length ? 'The dashed line is the pass mark. Open a paper to read it again. Everything is saved in this browser only.' : 'Your marked papers will appear here, with the pass mark drawn in.';
  const weak = standing().filter(s => s.avg < .7).sort((a, b) => a.avg - b.avg).slice(0, 8);
  $('weak-box').hidden = !weak.length;
  $('weak').replaceChildren(...weak.map(w => h('li', {}, w.topic, h('b', { textContent: Math.round(w.avg * 100) + '%' }))));
  scrollTo(0, 0);
}

/* ---------- the paper ---------- */
function begin(seed, mode, mins, weak) {
  cur = { seed, mode, weak, startedAt: Date.now(), endsAt: mins ? Date.now() + mins * 6e4 : 0, answers: {}, onPaper: {}, ticks: {}, handedIn: 0 };
  save(NOW, cur); show();
}
const keep = () => { if (!cur.handedIn) save(NOW, cur); };
const answered = q => q.kind === 'mc' ? cur.answers[q.id] !== undefined : cur.onPaper[q.id] || !!String(cur.answers[q.id] ?? '').trim();

function show(stay) {
  paper = makePaper(cur.seed, cur.mode, cur.weak);
  $('home').hidden = true; $('exam').hidden = false;
  const done = !!cur.handedIn;
  document.title = done ? `Paper ${cur.seed}, marked` : `Paper ${cur.seed}`;
  $('paper').className = 'sheet' + (done ? ' marked' : '');
  $('result').hidden = !done;
  $('nums').replaceChildren(...paper.questions.map((q, i) => h('a', { href: '#q' + (i + 1), id: 'n' + (i + 1), textContent: i + 1 })));
  $('paper').replaceChildren(...paper.questions.map(done ? drawMarked : drawOpen));
  clearInterval(ticker);
  if (done) {
    $('time').textContent = ''; $('top-btn').textContent = 'All papers'; $('top-btn').onclick = home;
    const again = h('button', { className: 'btn', textContent: 'Same paper again', onclick: () => begin(cur.seed, cur.mode, +$('mins').value, cur.weak) });
    const fresh = h('button', { className: 'btn main', textContent: 'New paper', onclick: () => begin(newSeed(), cur.mode, +$('mins').value, weakIds()) });
    $('end').replaceChildren(h('div', { className: 'row' }, fresh, again, h('button', { className: 'btn', textContent: 'All papers', onclick: home })));
    scores();
  } else {
    $('top-btn').textContent = 'Hand in'; $('top-btn').onclick = () => { ask(); $('end').scrollIntoView({ block: 'center' }); $('end').querySelector('button').focus({ preventScroll: true }); };
    ask(true); progress(); tick(); ticker = setInterval(tick, 1000);
  }
  if (!stay) scrollTo({ top: 0, behavior: 'instant' });
}
function ask(quiet) {
  if (quiet) { $('end').replaceChildren(h('button', { className: 'btn main', textContent: 'Hand in the paper', onclick: () => ask() })); return; }
  const open = paper.questions.filter(q => !answered(q)).length;
  $('end').replaceChildren(h('p', { textContent: open ? `${open} ${open === 1 ? 'question is' : 'questions are'} still blank. Hand in anyway?` : 'Every question has an answer. Hand it in?' }),
    h('div', { className: 'row' }, h('button', { className: 'btn main', textContent: 'Yes, hand in', onclick: handIn }), h('button', { className: 'btn', textContent: 'Keep working', onclick: () => ask(true) })));
}
function handIn() { if (cur.handedIn) return; cur.handedIn = Date.now(); try { localStorage.removeItem(NOW); } catch { /* nothing kept */ } record(); show(); }
function tick() {
  if (!cur.endsAt) { $('time').textContent = 'No limit'; return; }
  const left = Math.max(0, Math.round((cur.endsAt - Date.now()) / 1000));
  $('time').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  $('time').className = 'time' + (left < 600 ? ' low' : '');
  if (!left) handIn();
}
function progress() {
  paper.questions.forEach((q, i) => { const a = $('n' + (i + 1)); a.className = answered(q) ? 'has' : ''; a.setAttribute('aria-label', `Question ${i + 1}${answered(q) ? ', answered' : ''}`); });
  $('done').textContent = `${paper.questions.filter(answered).length} of ${paper.questions.length} answered`;
}
function head(q, i, right) {
  return h('div', { className: 'qh' }, h('b', { textContent: i + 1 }), h('span', { textContent: cur.handedIn ? `Unit ${q.unit}, ${q.topic}` : '' }), right);
}
const question = q => [h('p', { className: 'ask' }, ...rich(q.q)), ...[q.decl, q.code].filter(Boolean).map(c => h('pre', { tabIndex: 0 }, c))];
const looksLikeCode = q => q.java === 'prints' || q.lines || q.choices.some(c => /[;()<>_@]|^\/|^java\.|^-?\d+$/.test(c));

function drawOpen(q, i) {
  const box = h('article', { className: 'q', id: 'q' + (i + 1) }, head(q, i, h('span', { textContent: `${q.pts} points`, style: 'flex:none' })), ...question(q));
  if (q.kind === 'mc') {
    const code = looksLikeCode(q);
    box.append(h('div', { className: 'ch', role: 'radiogroup' }, ...q.choices.map((c, n) => {
      const r = h('input', { type: 'radio', name: q.id, id: `a-${i}-${n}`, checked: cur.answers[q.id] === n });
      r.onchange = () => { cur.answers[q.id] = n; keep(); progress(); };
      return h('label', { htmlFor: r.id }, r, h('span', { className: code ? 'c' : '', textContent: c }));
    })));
    return box;
  }
  const t = h('textarea', { id: 'a-' + i, value: cur.answers[q.id] ?? '', spellcheck: false, autocomplete: 'off', hidden: !!cur.onPaper[q.id] });
  t.setAttribute('autocapitalize', 'off'); t.setAttribute('autocorrect', 'off'); t.setAttribute('aria-label', `Your answer to question ${i + 1}`);
  const fit = () => { t.style.height = 'auto'; t.style.height = Math.max(326, t.scrollHeight + 34) + 'px'; };
  t.oninput = () => { cur.answers[q.id] = t.value; keep(); progress(); if (t.scrollHeight > t.clientHeight) fit(); };
  t.onkeydown = e => {
    if (e.key === 'Escape') t.blur();
    if (e.key !== 'Tab' || e.shiftKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault(); t.setRangeText('    ', t.selectionStart, t.selectionEnd, 'end'); t.oninput();
  };
  const p = h('input', { type: 'checkbox', id: 'p-' + i, checked: !!cur.onPaper[q.id] });
  p.onchange = () => { cur.onPaper[q.id] = p.checked; t.hidden = p.checked; keep(); progress(); };
  box.append(t, h('div', { className: 'paper' }, h('label', { htmlFor: p.id }, p, 'I’m writing this one by hand, and will mark it myself')));
  if (t.value) requestAnimationFrame(fit);
  return box;
}

/* ---------- marking ---------- */
function drawMarked(q, i) {
  const m = markOne(q), pen = h('span', { className: 'pen', id: 's' + (i + 1), style: 'flex:none' });
  const box = h('article', { className: 'q', id: 'q' + (i + 1) }, head(q, i, pen), ...question(q));
  if (q.kind === 'mc') {
    const code = looksLikeCode(q), a = cur.answers[q.id];
    box.append(h('div', { className: 'ch' }, ...q.choices.map((c, n) => {
      const l = h('label', { className: n === q.answer ? 'right' : n === a ? 'wrong' : '' }, h('input', { type: 'radio', checked: n === a, disabled: true }), h('span', { className: code ? 'c' : '', textContent: c }));
      if (n === q.answer || n === a) l.append(h('small', { textContent: n === q.answer ? (n === a ? 'Your answer, and it’s right' : 'The right answer') : 'Your answer', style: 'grid-column:2' }));
      return l;
    })), h('p', { className: 'why' + (m.ok ? ' ok' : ''), textContent: (m.blank ? 'You left this blank. ' : '') + q.why }));
    return box;
  }
  for (const n of m.notes) box.append(h('p', { className: 'note', textContent: n }));
  box.append(h('ul', { className: 'parts' }, ...m.parts.map((p, n) => {
    const c = h('input', { type: 'checkbox', id: `t-${i}-${n}`, checked: p.on });
    c.onchange = () => { (cur.ticks[q.id] ??= {})[n] = c.checked; record(); scores(); };
    return h('li', {}, h('label', { htmlFor: c.id }, c, h('span', {}, p.label, p.ok === null || cur.onPaper[q.id] ? h('span', { className: 'you', textContent: 'You decide: tick it if your answer has this.' }) : ''), h('b', { textContent: p.pts })));
  })));
  box.append(h('div', { className: 'two' },
    h('div', {}, h('h3', { textContent: 'Your answer' }), h('pre', { textContent: cur.onPaper[q.id] ? 'Written by hand' : String(cur.answers[q.id] ?? '').trim() || 'Left blank' })),
    h('div', {}, h('h3', { textContent: 'Model answer' }), h('pre', { textContent: q.model }))));
  return box;
}
function scores() {
  const g = got(), t = total(), pass = g * 2 >= t, wait = paper.questions.filter(q => q.kind === 'written').flatMap(q => markOne(q).blank ? [] : markOne(q).parts.filter((p, i) => (p.ok === null || cur.onPaper[q.id]) && cur.ticks[q.id]?.[i] === undefined)).length;
  paper.questions.forEach((q, i) => {
    const m = markOne(q), a = $('n' + (i + 1)); $('s' + (i + 1)).textContent = `${m.got} / ${q.pts}`;
    a.className = m.got === q.pts ? 'good' : m.got ? 'half' : 'bad'; a.setAttribute('aria-label', `Question ${i + 1}, ${m.got} of ${q.pts} points`);
  });
  $('done').textContent = `${g} of ${t} points`;
  const need = Math.ceil(t / 2) - g, part = k => { const l = paper.questions.filter(q => q.kind === k); return [l.reduce((s, q) => s + markOne(q).got, 0), l.reduce((s, q) => s + q.pts, 0)]; };
  const units = Object.keys(UNITS).map(u => { const l = paper.questions.filter(q => q.unit === +u); return [UNITS[u], l.reduce((s, q) => s + markOne(q).got, 0), l.reduce((s, q) => s + q.pts, 0)]; }).filter(u => u[2]);
  const copy = h('button', { className: 'btn', textContent: 'Copy report for Claude' });
  copy.onclick = async () => { try { await navigator.clipboard.writeText(report()); copy.textContent = 'Copied'; } catch { copy.textContent = 'Copying is blocked here'; } setTimeout(() => { copy.textContent = 'Copy report for Claude'; }, 2000); };
  $('result').replaceChildren(
    h('div', { className: 'result' }, h('div', { className: 'score' }, h('span', {}, String(g), h('small', { textContent: ` / ${t}` }))),
      h('div', {}, h('h1', { textContent: pass ? 'That’s a pass' : `${need} ${need === 1 ? 'point' : 'points'} short of a pass` }),
        h('p', { textContent: (cur.mode === 'full' ? `Multiple choice ${part('mc').join(' of ')}, written ${part('written').join(' of ')}. ` : '') + (wait ? `${wait} ${wait === 1 ? 'part of a written answer is' : 'parts of your written answers are'} waiting for you to judge, so this can still go up.` : `Pass mark: ${Math.ceil(t / 2)}.`) }),
        h('p', { className: 'cap', textContent: 'Written answers are marked by looking for the key lines. If your code does the same thing another way, tick the point yourself.' }))),
    h('ul', { className: 'units' }, ...units.map(([n, a, b]) => { const i = h('i', { className: a * 2 >= b ? 'pass' : '' }); i.style.width = a / b * 100 + '%'; return h('li', {}, h('span', { textContent: n }), h('span', { className: 'track' }, i), h('b', { textContent: `${a} / ${b}` })); })),
    h('div', { className: 'row', style: 'margin-top:20px' }, copy));
}
function report() {
  const lost = paper.questions.map(q => [q, markOne(q)]).filter(([q, m]) => m.got < q.pts);
  const lines = lost.map(([q, m], i) => {
    const ask = `${i + 1}. [Unit ${q.unit}, ${q.topic}] ${q.q.replace(/\s*\n\s*/g, ' ')}${q.decl || q.code ? '\n' + [q.decl, q.code].filter(Boolean).join('\n') : ''}`;
    if (q.kind === 'mc') return `${ask}\n   Correct: ${q.right}\n   I answered: ${m.blank ? '(blank)' : q.choices[cur.answers[q.id]]}`;
    return `${ask}\n   Points: ${m.got} of ${q.pts}. Missing: ${m.parts.filter(p => !p.on).map(p => p.label).join('; ')}\n   I wrote:\n${cur.onPaper[q.id] ? '(by hand)' : String(cur.answers[q.id] ?? '').trim() || '(blank)'}`;
  });
  return `WEAK-SPOT REPORT\nMock exam, paper ${cur.seed}: ${got()} of ${total()} points.\n\n${lines.join('\n\n') || 'Nothing was wrong.'}\n\nFor each one, work out what I misunderstood, not just what the right answer is. Teach it again with a short code puzzle first, then make me write the code from a blank page. Finish with a new flashcard deck in our JSON format on the same weak spots.`;
}

/* ---------- start ---------- */
const newSeed = () => 1000 + Math.floor(Math.random() * 9000);
$('mins').value = load('mock.mins.v1', '90');
$('mins').onchange = () => save('mock.mins.v1', $('mins').value);
$('start').onclick = () => { const mode = document.querySelector('[name=mode]:checked').value; begin(newSeed(), mode, +$('mins').value, weakIds()); };
$('resume-go').onclick = () => { cur = load(NOW, null); if (cur) show(); };
$('nums').onclick = e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); const q = document.querySelector(a.getAttribute('href')); q.scrollIntoView({ block: 'start' }); q.querySelector('input,textarea')?.focus({ preventScroll: true }); };
home();
