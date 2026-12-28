// The pictures: what to load, and the charts. All of it is SVG, drawn from numbers.
import { round, show, gap } from './logic.js';
// Competition colours, so a loaded bar looks like the one in front of you
const PLATE = { 25: ['#d5232f', '#fff'], 20: ['#1f55c4', '#fff'], 15: ['#f4bd19', '#141414'], 10: ['#15904f', '#fff'], 5: ['#f6f6f3', '#141414'], 2.5: ['#2a2b2f', '#fff'], 1.25: ['#b9bcc2', '#141414'], .5: ['#f6f6f3', '#141414'], .25: ['#d5232f', '#fff'] };
const size = p => (p >= 20 ? 118 : p >= 15 ? 104 : p >= 10 ? 90 : p >= 5 ? 68 : p >= 2.5 ? 54 : 42), wide = p => (p >= 25 ? 25 : p >= 20 ? 22 : p >= 15 ? 20 : p >= 10 ? 17 : p >= 5 ? 15 : 11);
const rect = (x, y, w, h, r, fill, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`;
const svg = (w, h, body, label, more = '') => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" ${more}>${body}</svg>`;
const LEFT = 'preserveAspectRatio="xMinYMid meet"';   // the bar comes in from the edge of the screen
const steel = '<linearGradient id="st" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f5f7"/><stop offset=".45" stop-color="#c3c6cc"/><stop offset="1" stop-color="#777b84"/></linearGradient>';

// One end of the bar, seen from the side: collar first, then the plates in the order you slide them on
export function bar(each, kg) {
  const H = 132, mid = H / 2; let x = 92, out = `<defs>${steel}</defs>${rect(-10, mid - 5, 92, 10, 0, 'url(#st)')}${rect(76, mid - 15, 14, 30, 3, 'url(#st)')}${rect(88, mid - 8, 262, 16, 3, 'url(#st)')}`;
  const room = 210, need = each.reduce((n, p) => n + wide(p) + 3, 0), k = Math.min(1, room / need);
  for (const p of each) {
    const [fill, ink] = PLATE[p] ?? ['#2a2b2f', '#fff'], h = size(p), w = wide(p) * k;
    out += `${rect(x, mid - h / 2, w, h, 4, fill, 'stroke="#0003" stroke-width="1"')}${rect(x + 2, mid - h / 2 + 3, Math.max(2, w * .16), h - 6, 2, '#fff', 'opacity=".35"')}${rect(x + w - 4, mid - h / 2 + 3, 3, h - 6, 1.5, '#000', 'opacity=".16"')}`;
    if (w > 9) out += `<text x="${x + w / 2}" y="${mid}" fill="${ink}" font-size="${p >= 5 ? 14 : 11}" text-anchor="middle" dominant-baseline="central" transform="rotate(-90 ${x + w / 2} ${mid})">${p}</text>`; x += w + 3;
  }
  if (each.length) out += rect(x + 2, mid - 12, 12, 24, 3, '#3a3c42') + rect(x + 5, mid - 19, 6, 10, 2, '#3a3c42');
  return svg(350, H, out, `Bar with ${each.length ? each.join(', ') + ' on each side' : 'no plates'}, ${round(kg)} kilos`, LEFT);
}
export function dumbbell(kg) {
  const H = 132, mid = H / 2, n = Math.max(1, Math.min(4, Math.ceil((kg || 4) / 11))), each = Math.min(17, 9 + (kg || 0) / 5), top = Math.min(104, 52 + (kg || 0) * 1.2); let out = `<defs>${steel}</defs>${rect(118, mid - 8, 114, 16, 5, 'url(#st)')}`;
  for (let i = 0; i < 6; i++) out += rect(140 + i * 12, mid - 8, 2, 16, 0, '#0002');
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const h = top - i * 9, x = 175 + s * (54 + i * (each + 2)) - (s < 0 ? each : 0); out += rect(x, mid - h / 2, each, h, 5, '#26272b') + rect(x + 2, mid - h / 2 + 3, 3, h - 6, 1.5, '#fff', 'opacity=".22"'); }
  return svg(350, H, out, kg ? `Dumbbell, ${round(kg)} kilos` : 'Dumbbell');
}
// The stack: pins you've used are marked, and the pin sits at today's weight
export function stack(kg, step, used = []) {
  const H = 132, rows = 7, cur = kg > 0 ? kg : 0, at = Math.min(3, Math.max(0, Math.round(cur / step) - 1)), list = []; for (let i = 0; i < rows; i++) list.push(round(cur + (i - at) * step));
  let out = `<defs>${steel}</defs>${rect(142, 0, 5, H, 0, 'url(#st)')}${rect(203, 0, 5, H, 0, 'url(#st)')}`;
  list.forEach((w, i) => { const y = 4 + i * 18, on = cur > 0 && w === round(cur), known = used.includes(w); if (w <= 0) return; out += rect(112, y, 126, 16, 2, on ? '#f6f6f3' : '#26272b', `opacity="${w <= cur || !cur ? 1 : .62}"`) + `<text x="175" y="${y + 8.5}" font-size="12.5" fill="${on ? '#141414' : '#fff'}" text-anchor="middle" dominant-baseline="central">${w}</text>${known && !on ? `<circle cx="224" cy="${y + 8}" r="2.5" fill="#fff"/>` : ''}`; if (on) out += rect(232, y + 5, 34, 6, 3, 'url(#st)') + `<circle cx="272" cy="${y + 8}" r="8" fill="#d5232f" stroke="#fff" stroke-width="2"/>`; });
  return svg(350, H, out, cur ? `Weight stack with the pin at ${cur} kilos` : 'Weight stack');
}
export function body(kg) {
  const H = 132; return svg(350, H, `<defs>${steel}</defs>${rect(40, 20, 270, 10, 5, 'url(#st)')}${rect(62, 0, 8, 26, 2, 'url(#st)')}${rect(280, 0, 8, 26, 2, 'url(#st)')}<g fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"><path d="M138 26 150 62 162 82M212 26 200 62 188 82M160 84h30l-5 44M190 84h-30l5 44"/></g><path d="M156 78h38l-7 40h-24z" fill="currentColor"/><circle cx="175" cy="55" r="13" fill="currentColor"/>${kg > 0 ? `${rect(200, 104, 52, 22, 4, '#26272b')}<text x="226" y="115.500" font-size="13" fill="#fff" text-anchor="middle" dominant-baseline="central">+${round(kg)}</text>` : ''}`, kg > 0 ? `Bodyweight plus ${round(kg)} kilos` : 'Bodyweight');
}
// A hold: a ring that fills towards the target
export function ring(now, goal, text) {
  const R = 54, C = 2 * Math.PI * R, f = Math.max(0, Math.min(1, now / goal)); return svg(350, 132, `<circle cx="175" cy="66" r="${R}" fill="none" stroke="currentColor" stroke-width="10" opacity=".25"/><circle cx="175" cy="66" r="${R}" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" stroke-dasharray="${f * C} ${C}" transform="rotate(-90 175 66)"/><text x="175" y="68" font-size="34" fill="currentColor" text-anchor="middle" dominant-baseline="central">${text}</text>`, `Target ${goal} seconds`);
}

/* ---------- charts ---------- */
// One line over time. goal: [lo, hi] draws a band. The newest value is written at its end
export function line(points, { width = 340, height = 190, unit = '', goal = null, label = '' } = {}) {
  const L = 38, R = 14, T = 24, B = 26, ys = points.map(p => p.y), pad = Math.max(.5, (Math.max(...ys) - Math.min(...ys)) * .15), near = goal ? goal.map(g => (Math.abs(g - ys.at(-1)) < Math.max(8, ys.at(-1) * .12) ? g : null)).filter(g => g !== null) : [];
  let lo = Math.min(...ys, ...near) - pad, hi = Math.max(...ys, ...near) + pad; const raw = (hi - lo) / 4, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw); lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; if (lo < 0) lo = 0;
  const days = Math.max(1, gap(points[0].date, points.at(-1).date)), x = p => (points.length === 1 ? L + (width - L - R) / 2 : L + gap(points[0].date, p.date) / days * (width - L - R)), y = v => T + (hi - v) / (hi - lo) * (height - T - B);
  let out = ''; for (let v = lo; v <= hi + step / 1e3; v += step) out += `<line class="grid" x1="${L}" x2="${width - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${round(v)}</text>`;
  if (goal) { const a = Math.min(hi, goal[1]), b = Math.max(lo, goal[0]); if (a > b) out += `<rect class="goal" x="${L}" width="${width - L - R}" y="${y(a)}" height="${y(b) - y(a)}"/><text class="tick strong" x="${L + 8}" y="${y(a) + 16}">Goal</text>`; }
  const end = points.at(-1), first = points[0], sameEnd = gap(first.date, end.date) === 0, ex = Math.min(x(end), width - R);
  out += `<path class="line" d="${points.map((p, i) => `${i ? 'L' : 'M'}${round(x(p), 1)} ${round(y(p.y), 1)}`).join('')}"/>${points.length < 40 ? points.map(p => `<circle class="dot" cx="${round(x(p), 1)}" cy="${round(y(p.y), 1)}" r="3.500"/>`).join('') : ''}<circle class="end" cx="${ex}" cy="${y(end.y)}" r="6"/>`;
  out += `<text class="value" x="${ex}" y="${Math.max(14, y(end.y) - 13)}" text-anchor="${points.length === 1 ? 'middle' : 'end'}">${round(end.y, 1)}${unit}</text><text class="tick" x="${L}" y="${height - 6}">${show(first.date)}</text>${sameEnd ? '' : `<text class="tick" x="${width - R}" y="${height - 6}" text-anchor="end">${show(end.date)}</text>`}`;
  const spots = points.map(p => [round(x(p), 1), round(y(p.y), 1)]);
  return { html: svg(width, height, `${out}<circle class="pick" r="6" hidden />`, label, 'class="chart"'), spots };
}
// This week as a bar: what is done is solid, what is still to come is an outline waiting to be filled
const HUE = { red: '#d5232f', blue: '#1f55c4', yellow: '#f4bd19', green: '#15904f', black: '#4a4c54' };
export function weekBar(items, label) {
  const H = 132, mid = H / 2, S = { session: [112, 24], class: [84, 19], weigh: [48, 11] }, need = items.reduce((n, x) => n + S[x.kind][1] + 4, 0), k = Math.min(1, 236 / need); let x = 82, out = `<defs>${steel}</defs>${rect(-10, mid - 5, 82, 10, 0, 'url(#st)')}${rect(66, mid - 15, 14, 30, 3, 'url(#st)')}${rect(78, mid - 8, 272, 16, 3, 'url(#st)')}`;
  for (const it of items) { const [h, w0] = S[it.kind], w = w0 * k; out += it.on ? rect(x, mid - h / 2, w, h, 4, it.kind === 'session' ? HUE[it.colour] : it.kind === 'class' ? '#f6f6f3' : '#b9bcc2', 'stroke="#0003"') + rect(x + 2, mid - h / 2 + 3, Math.max(2, w * .16), h - 6, 2, '#fff', 'opacity=".35"') : rect(x + 1, mid - h / 2, w - 2, h, 4, 'none', 'stroke="currentColor" stroke-width="2" stroke-dasharray="5 5" opacity=".6"'); x += w + 4; }
  return svg(350, H, out, label, LEFT);
}
