// The Food page: four numbers, what you usually eat, and three ways to add something: type, scan, or copy a label.
import { L, S, ui, $, esc, icon, set, today, head, saveDay, saveSet, say, openSheet, closeSheet, hooks } from './state.js';
import * as F from './foods.js';
const page = !!window.claude?.use, SHORT = { c: 'C', f: 'F', p: 'P', x: 'Fi' }, r0 = v => Math.round(v), g1 = v => (v == null ? '?' : v > 0 && v < 9.95 ? L.round(v, 1) : r0(v)), r1 = v => L.round(v, 1);
const date = () => ui.fday || today(), unit = f => (f.ml ? 'ml' : 'g'), goals = () => set().food ?? {}, name = f => `${esc(f.n)}${f.b ? ` <small class="soft">${esc(f.b)}</small>` : ''}`;
const many = (w, n) => (n <= 1 || /^t(bsp|sp)$/.test(w) ? w : w + (/(s|ch|ato)$/.test(w) ? 'es' : 's')), amount = e => { const n = e.u && L.round(e.g / e.u[1], 2); return `${n && n * 4 % 1 === 0 && n <= 20 ? `${n} ${esc(many(e.u[0], n))}, ` : ''}${r1(e.g)} ${unit(e)}`; };
const four = e => `<span class="mac">${F.KEYS.map(k => `<i><u>${SHORT[k]}</u><span class="sr">${F.NAMES[k]}</span> ${e[k] == null ? '?' : g1(F.part(e, k))}</i>`).join('')}</span>`;
// A food you tap to choose an amount. With plus, one tap logs the amount you had last time
const row = (f, id, act, attr, plus) => { const e = { g: f.last ?? f.u?.[1] ?? 100, ...f }; return `<li class="ex${plus ? '' : ' full'}"><button data-do="${act}" ${attr} id="${id}"><b>${name(f)}</b><em class="given">${amount(e)}</em>${four(e)}</button>${plus ? `<button class="plus1" data-do="again" ${attr} id="${id}-p" aria-label="Add ${esc(f.n)}, ${amount(e)}">${icon('plus')}</button>` : ''}</li>`; };

/* ---------- the page ---------- */
export function view() {
  const d = date(), list = F.eaten(S, d), t = F.total(list), g = goals(), avg = F.average(S, d), use = (ui.usual = F.usual(S, d, new Date().getHours(), today())).slice(0, 5);
  const label = d === today() ? 'Today' : d === L.add(today(), -1) ? 'Yesterday' : L.show(d, { weekday: 'short', day: 'numeric', month: 'short' });
  return `${head('Food')}<section class="stage eat" data-c="black"><div class="pair"><button class="round" data-do="fday" data-n="-1" id="fday-l" aria-label="Day before">${icon('left')}</button><b id="fdate">${label}</b><button class="round" data-do="fday" data-n="1" id="fday-m" aria-label="Day after" ${d === today() ? 'disabled' : ''}>${icon('right')}</button></div>
  <button class="sums" data-do="sheet" data-sheet="foodgoal" id="sums" aria-label="${F.KEYS.map(k => `${F.NAMES[k]} ${r0(t[k])}${g[k] ? ` of ${g[k]}` : ''} grams`).join(', ')}. Change the daily targets">${F.KEYS.map(k => `<span><b id="sum-${k}">${r0(t[k])}</b>${F.NAMES[k]}<small>${g[k] ? `of ${g[k]} g` : 'g'}</small>${g[k] ? `<i style="--w:${Math.min(100, t[k] / g[k] * 100).toFixed(1)}%"></i>` : ''}</span>`).join('')}</button>
  <p class="kcal">${r0(t.k).toLocaleString('en-IE')} kcal${t.unknown ? `. Fibre isn’t known for ${t.unknown} ${t.unknown === 1 ? 'food' : 'foods'}` : ''}</p></section>
  <div class="row2 addfood"><button class="main" data-do="foodadd" id="foodadd">Add food</button>${page ? '' : `<button data-do="scan" id="scan">Scan</button>`}</div>
  ${use.length ? `<section class="block"><h2>Again</h2></section><ol class="list">${use.map((f, i) => row(f, `u-${i}`, 'usual', `data-i="${i}"`, true)).join('')}</ol>` : ''}
  ${list.length ? `<section class="block"><h2>${d === today() ? 'Eaten today' : 'Eaten'}</h2></section><ol class="list">${list.map((e, i) => row({ ...e, last: e.g }, `e-${i}`, 'eaten', `data-i="${i}"`)).join('')}</ol>` : `<section class="block"><p class="soft">${use.length ? 'Nothing logged yet.' : 'Type a food, or scan its barcode. What you log shows up here, ready to add again with one tap.'}</p></section>`}
  ${avg ? `<section class="block"><p class="soft">Average of the ${avg.n} days logged in the week before: ${F.KEYS.map(k => `${F.NAMES[k].toLowerCase()} ${r0(avg[k])} g`).join(', ')}.</p></section>` : ''}`;
}

/* ---------- finding a food ---------- */
const WHY = { off: 'I can’t reach the product database. Check your signal, then try again.', busy: 'The product database is busy. Try again in a minute.' };
function found() {
  const q = (ui.fq ?? '').trim(), net = ui.net?.q === q ? ui.net : null, own = q ? F.search(S, q) : F.usual(S, date(), new Date().getHours(), today()).slice(0, 20), ids = new Set(own.map(f => f.id)), more = (net?.list ?? []).filter(f => !ids.has(f.id)); ui.hits = [...own, ...more];
  const rows = (l, from) => (l.length ? `<ol class="list tight">${l.map((f, i) => row(f, `f-${i + from}`, 'food', `data-i="${i + from}"`)).join('')}</ol>` : '');
  return `${rows(own, 0)}${more.length ? `<h3>Products</h3>${rows(more, own.length)}` : ''}
  ${q.length > 1 && !page ? (net?.busy ? '<p class="soft" role="status">Searching products…</p>' : net?.bad ? `<p class="warn" role="alert">${WHY[net.bad]}</p><button data-do="net" id="net">Try again</button>` : net ? (more.length ? '' : '<p class="soft">No products with that name.</p>') : `<button data-do="net" id="net">Search products for “${esc(q)}”</button>`) : ''}
  ${q ? '<button class="quiet" data-do="label" id="label">Type it in from the label</button>' : ''}${more.length ? '<p class="soft"><small>Products: Open Food Facts, typed in by its users.</small></p>' : ''}`;
}
const refresh = () => { const b = $('#foodlist'); if (b) { $('dialog').last = ''; b.innerHTML = found(); } };
async function look() { const q = (ui.fq ?? '').trim(); if (q.length < 2 || page || (ui.net?.q === q && ui.net.busy)) return; const mine = (ui.net = { q, busy: true }); refresh(); try { mine.list = await F.online(q); } catch (e) { mine.bad = e.message; } mine.busy = false; if (ui.net === mine) refresh(); }

/* ---------- how much ---------- */
// ui.amt: { f: the food, g: grams as typed, i: which entry is being changed }
function weigh(f, i = null, push = true) { ui.amt = { f, i, g: String(r1(f.last ?? f.u?.[1] ?? 100)) }; openSheet('amount', null, push); }
const grams = () => { const v = L.num(ui.amt.g); return v > 0 && v <= 5000 ? v : 0; };
const now = () => { const e = { ...ui.amt.f, g: grams() }; return `${F.KEYS.map(k => `<div><dt>${F.NAMES[k]}</dt><dd>${e[k] == null ? '?' : g1(F.part(e, k))}</dd></div>`).join('')}`; };
const pieces = () => { const v = grams() / ui.amt.f.u[1]; return v ? L.round(v, 2) : ''; };
function patch(from) { if (from !== 'fg') $('#fg').value = ui.amt.g; if (from !== 'fu' && $('#fu')) $('#fu').value = pieces(); $('#fnow').innerHTML = now(); $('#fkcal').textContent = `${r0(ui.amt.f.k * grams() / 100)} kcal`; $('#fsave').disabled = !grams(); $('dialog').last = ''; }
const field = (id, value, text) => `<div><input id="${id}" data-in="${id}" inputmode="decimal" autocomplete="off" value="${value}" aria-label="${esc(text)}"><small>${esc(text)}</small><button data-do="famt" data-k="${id}" data-n="-1" id="${id}-l" aria-label="Less">−</button><button data-do="famt" data-k="${id}" data-n="1" id="${id}-m" aria-label="More">+</button></div>`;
function log(f, g, i = null) {
  const { last, aka, short, ...e } = f; e.g = r1(g);
  saveDay(d => { const l = (d.food ??= []); if (i === null) l.push({ ...e, ...(date() === today() ? { t: Date.now() } : {}) }); else l[i] = { ...e, ...(l[i]?.t ? { t: l[i].t } : {}) }; }, i === null ? `${f.n} added` : `${f.n} changed`, null, date());
}

/* ---------- scanning ---------- */
let cam = null, Z = null;
const reader = () => (Z ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'zxing/zxing.js'; s.onload = () => { ZXingWASM.prepareZXingModule({ overrides: { locateFile: () => new URL('zxing/zxing_reader.wasm', document.baseURI).href } }); ok(ZXingWASM); }; s.onerror = () => { Z = null; no(new Error('reader')); }; document.head.append(s); }));
const codeIn = async (img, z) => (await z.readBarcodes(img, { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 })).find(x => x.isValid !== false && F.isCode(x.text))?.text;
export function stopScan() { if (!cam) return; clearTimeout(cam.timer); cam.stream?.getTracks().forEach(t => t.stop()); cam = null; }
async function startScan() {
  stopScan(); const me = (cam = {}), tell = t => { const s = $('#scansay'); if (cam === me && s) s.textContent = t; };
  try {
    me.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }); if (cam !== me) { me.stream.getTracks().forEach(t => t.stop()); return; }
    me.stream.getVideoTracks()[0].applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {}); const v = $('#cam'); v.srcObject = me.stream; await v.play(); tell('Hold the barcode inside the frame.');
  } catch (e) { if (cam !== me) return; stopScan(); const s = $('#scansay'); if (s) s.textContent = e?.name === 'NotAllowedError' ? 'The camera isn’t allowed. Take a photo of the barcode instead, or type the number.' : 'I can’t start the camera. Take a photo of the barcode instead, or type the number.'; $('.viewer')?.setAttribute('hidden', ''); return; }
  let z; try { z = await reader(); } catch { tell('The barcode reader didn’t load. Type the number instead.'); return; }
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  const step = async () => {
    if (cam !== me) return; const v = $('#cam');
    if (v?.videoWidth) { try { const w = v.videoWidth, h = v.videoHeight, cw = r0(w * .9), ch = r0(h * .6); c.width = cw; c.height = ch; x.drawImage(v, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, cw, ch); const code = await codeIn(x.getImageData(0, 0, cw, ch), z); if (cam !== me) return; if (code) { navigator.vibrate?.(60); stopScan(); lookUp(code); return; } } catch { /* the next picture may work */ } }
    me.timer = setTimeout(step, 120);
  }; step();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) stopScan(); else if (ui.sheet === 'scan' && !ui.code) startScan(); });
// Your own version of a product comes first: it works without a signal and keeps what you corrected
async function lookUp(code) {
  stopScan(); const same = c => c.replace(/^0+/, ''), mine = [...F.known(S).values()].find(f => f.id.startsWith('o:') && same(f.id.slice(2)) === same(code)); if (mine) { weigh(mine, null, false); return; }
  const me = (ui.code = { code }); hooks.sheet(true); let f = null; try { f = await F.byCode(code); } catch (e) { if (ui.code === me) { me.bad = e.message; hooks.sheet(true); } return; }
  if (ui.code !== me || ui.sheet !== 'scan') return; ui.code = null; if (f && !f.short) weigh(f, null, false); else { ui.lab = { id: `o:${code}`, new: true, ...(f ?? {}) }; openSheet('label'); }
}

/* ---------- sheets ---------- */
const box = (k, t, v, more = '') => `<label>${t}<input id="l-${k}" inputmode="decimal" autocomplete="off" value="${v ?? ''}" ${more}></label>`;
export const sheets = {
  addfood: () => ({ title: 'Add food', body: `<input id="fq" data-in="fq" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Eggs, rice, a brand…" aria-label="Food" value="${esc(ui.fq)}"><div id="foodlist">${found()}</div>` }),
  amount: () => {
    const a = ui.amt; if (!a) return null; const f = a.f;
    return { title: f.n, body: `${f.b ? `<p class="soft">${esc(f.b)}</p>` : ''}<div class="nums${f.u ? '' : ' one'}">${f.u ? field('fu', pieces(), `${f.u[0]}, ${f.u[1]} ${unit(f)} each`) : ''}${field('fg', esc(a.g), f.ml ? 'ml' : 'grams')}</div><dl class="figs macs" id="fnow">${now()}</dl><p class="soft mid" id="fkcal">${r0(f.k * grams() / 100)} kcal</p>
    ${F.odd(f) ? '<p class="warn" role="alert">These numbers don’t add up. Compare them with the label.</p>' : f.x == null ? '<p class="soft mid">Fibre isn’t known for this one.</p>' : ''}
    <button class="main" data-do="fsave" id="fsave" ${grams() ? '' : 'disabled'}>${a.i === null ? 'Add' : 'Save'}</button>${a.i === null ? '' : '<button class="danger" data-do="fdel" id="fdel">Remove</button>'}<button class="quiet" data-do="fix" id="fix">Correct the numbers</button>` };
  },
  scan: () => {
    const c = ui.code; if (c) return { title: 'Scan', body: c.bad ? `<p class="warn" role="alert">${WHY[c.bad]}</p><button class="main" data-do="recode" id="recode">Try again</button><button data-do="codelabel" id="codelabel">Type it in from the label</button>` : `<p role="status">Looking up ${esc(c.code)}…</p>` };
    return { title: 'Scan', body: `<div class="viewer"><video id="cam" playsinline muted></video></div><p id="scansay" role="status">Starting the camera…</p><label class="filebtn">Take a photo instead<input type="file" id="shot" data-in="shot" accept="image/*" capture="environment"></label><div class="add"><input id="code" inputmode="numeric" autocomplete="off" placeholder="Number under the barcode" aria-label="Number under the barcode"><button data-do="code" id="codego">Look up</button></div>` };
  },
  label: () => {
    const l = ui.lab; if (!l) return null; const u = l.ml ? 'ml' : 'g';
    return { title: l.new ? 'From the label' : 'Correct the numbers', body: `${l.id?.startsWith('o:') && l.new ? '<p>This product isn’t complete in the database. Type the label once, and Topset remembers it.</p>' : ''}<label>Name<input id="l-n" autocomplete="off" maxlength="80" value="${esc(l.n)}"></label><h3>In 100 ${u}</h3>
    <div class="row2 in">${box('c', 'Carbs, g', l.c)}${box('f', 'Fat, g', l.f)}${box('p', 'Protein, g', l.p)}${box('x', 'Fibre, g', l.x, 'placeholder="If it’s there"')}</div>
    <div class="row2 in">${box('k', 'Calories, kcal', l.k, 'placeholder="Worked out"')}${box('u', `One ${esc(l.u?.[0] ?? 'piece')}, ${u}`, l.u?.[1], 'placeholder="If it helps"')}</div><p class="warn" id="labsay" role="alert"></p><button class="main" data-do="labsave" id="labsave">Next</button>` };
  },
  foodgoal: () => { const g = goals(), w = L.lastWeight(S, '9999')?.kg; return { title: 'Daily targets', body: `<p class="soft">Leave one empty to only count it.</p><div class="row2 in">${F.KEYS.map(k => `<label>${F.NAMES[k]}, g<input id="goal-${k}" data-in="foodgoal" inputmode="numeric" autocomplete="off" value="${g[k] ?? ''}"></label>`).join('')}</div><p class="soft">For building muscle, 1.6 to 2.2 g of protein per kilo of body weight is usual${w ? `: ${r0(w * 1.6)} to ${r0(w * 2.2)} g for you` : ''}. For fibre, 25 to 30 g.</p><button class="main" data-do="close" id="goaldone">Done</button>` }; },
};

/* ---------- buttons and fields ---------- */
const put = (f, plus) => { log(f, plus); say(`${f.n}, ${amount({ ...f, g: plus })}, added`, true); };
export const actions = {
  fday(b) { const d = L.add(date(), +b.dataset.n); ui.fday = d >= today() ? '' : d; hooks.draw(); },
  foodadd() { ui.fq = ''; ui.net = null; openSheet('addfood'); $('#fq')?.focus(); }, net: look,
  usual: b => weigh(ui.usual[b.dataset.i], null, false), again(b) { const f = ui.usual[b.dataset.i]; if (f) put(f, f.last); },
  food: b => weigh(ui.hits[b.dataset.i]), eaten(b) { const i = +b.dataset.i, e = F.eaten(S, date())[i]; if (e) { const { g, t, ...f } = e; weigh({ ...f, last: g }, i, false); } },
  famt(b) { const n = +b.dataset.n, g = grams(), u = ui.amt.f.u?.[1]; if (b.dataset.k === 'fu') { const p = g / u, s = p < 1 || (p === 1 && n < 0) ? .25 : p < 4 ? .5 : 1; ui.amt.g = String(r1(Math.max(s, L.round(p + n * s)) * u)); } else { const s = g < 20 || (g === 20 && n < 0) ? 1 : g < 50 || (g === 50 && n < 0) ? 5 : 10; ui.amt.g = String(r1(Math.max(1, g + n * s))); } patch(); },
  fsave() { const a = ui.amt, g = grams(); if (!g) return; if (a.i === null) put(a.f, g); else { log(a.f, g, a.i); say('Saved', true); } closeSheet(); },
  fdel() { const { i, f } = ui.amt; saveDay(d => { d.food.splice(i, 1); if (!d.food.length) delete d.food; }, `${f.n} removed`, null, date()); closeSheet(); say(`${f.n} removed`, true); },
  fix() { ui.lab = { ...ui.amt.f, at: ui.amt.i, g: grams() }; openSheet('label', null, true); }, label() { const q = ui.fq.trim(); ui.lab = { new: true, n: q ? q[0].toUpperCase() + q.slice(1) : '' }; openSheet('label', null, true); },
  labsave() {
    const l = ui.lab, v = k => $(`#l-${k}`).value.trim(), bad = (k, t) => { $('#labsay').textContent = t; $(`#l-${k}`).focus(); }, n = v('n'), o = {}; if (!n) return bad('n', 'Give it a name.');
    for (const k of [...F.KEYS, 'k', 'u']) { const t = v(k), x = t ? L.num(t) : null; if (t && (x === null || x < 0 || x > (k === 'k' ? 905 : k === 'u' ? 5000 : 100))) return bad(k, k === 'k' ? 'Calories have to be between 0 and 905 in 100 g.' : k === 'u' ? 'That weight can’t be right.' : 'In 100 g there can be 0 to 100 g of it.'); o[k] = x; }
    if ([o.c, o.f, o.p].every(x => x === null)) return bad('c', 'Type at least one of carbs, fat and protein.'); if ((o.c ?? 0) + (o.f ?? 0) + (o.p ?? 0) + (o.x ?? 0) > 106) return bad('c', 'Together that is more than 100 g. Use the column for 100 g on the label.');
    const f = { id: l.id ?? `m:${Date.now().toString(36)}`, n, ...(l.b ? { b: l.b } : {}), c: o.c ?? 0, f: o.f ?? 0, p: o.p ?? 0, x: o.x, ...(l.ml ? { ml: true } : {}), ...(o.u ? { u: [l.u?.[0] ?? 'piece', o.u] } : {}), ...(l.g || l.last ? { last: l.g || l.last } : {}) }; f.k = o.k ?? r0(F.energy(f));
    weigh(f, l.at ?? null, false);
  },
  scan() { ui.code = null; openSheet('scan'); startScan(); }, recode() { const c = ui.code.code; lookUp(c); }, codelabel() { ui.lab = { id: `o:${ui.code.code}`, new: true }; ui.code = null; openSheet('label'); },
  code() { const c = $('#code').value.replace(/\D/g, ''); if (!F.isCode(c)) { $('#scansay').textContent = 'A barcode has 8, 12 or 13 digits.'; return; } lookUp(c); },
};
export const inputs = {
  fq(e) { ui.fq = e.target.value; refresh(); }, fg(e) { ui.amt.g = e.target.value; patch('fg'); }, fu(e) { const v = L.num(e.target.value); ui.amt.g = v > 0 ? String(r1(v * ui.amt.f.u[1])) : ''; patch('fu'); },
  foodgoal() { const g = {}; for (const k of F.KEYS) { const v = L.num($(`#goal-${k}`).value); if (v > 0 && v < 2000) g[k] = r0(v); } hooks.quietly(() => saveSet({ food: Object.keys(g).length ? g : null })); },
  async shot(e) { const f = e.target.files[0]; e.target.value = ''; if (!f) return; stopScan(); $('.viewer')?.setAttribute('hidden', ''); $('#scansay').textContent = 'Reading the photo…'; let code; try { code = await codeIn(f, await reader()); } catch { /* same answer as no barcode */ } if (ui.sheet !== 'scan') return; if (code) lookUp(code); else $('#scansay').textContent = 'I can’t find a barcode in that photo. Get closer, or type the number.'; },
};
export const enter = id => ({ fq: look, fg: actions.fsave, fu: actions.fsave })[id];
