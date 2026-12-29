// What to do next, worked out from the plan and the log. No screen, no storage.
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };
export const keyOf = e => `${e.machine}:${e.name.slice(0, 80)}`;
const UNIT = { reps: '', seconds: ' s', minutes: ' min' };
export const range = e => (e.low === e.high ? `${e.low}` : `${e.low}–${e.high}`) + UNIT[e.unit];
export const done = l => (l?.sets ?? []).filter(s => s.done);

// "50 kg × 10, 9, then 45 kg × 9"
export function write(l) {
  const runs = [];
  for (const s of done(l)) { const last = runs.at(-1); if (last && last.kg === s.kg) last.r.push(s.r); else runs.push({ kg: s.kg, r: [s.r] }); }
  return runs.map(g => (g.kg ? `${g.kg} kg × ` : '') + g.r.join(', ')).join(', then ') + (runs.length ? UNIT[l.unit] : '');
}

export const last = (logs, ex, before) => logs.filter(l => l.ex === ex && l.day < before && done(l).length).sort((a, b) => a.day < b.day ? 1 : -1)[0] ?? null;

// Today's sets for an exercise: add reps until every set reaches the top of the range, then go up a step.
// The next weight is never guessed: steps differ from machine to machine, so the member picks the next one
export function target(e, before) {
  const sets = Array.from({ length: e.sets }), prev = done(before), u = UNIT[e.unit];
  if (!prev.length) return { say: e.weight ? `First time: find a weight that makes ${range(e)} hard, with one or two left in you.` : `First time: aim for ${range(e)}.`, sets: sets.map(() => ({ kg: null, r: e.low, done: false })) };
  const at = i => prev[Math.min(i, prev.length - 1)], top = prev.length >= e.sets && prev.every(s => s.r >= e.high), short = prev.some(s => s.r < e.low);
  const say = top ? (e.weight ? `You reached ${e.high}${u} on every set. Go up one step.` : `You reached ${e.high}${u} on every set. Make it a little harder.`)
    : short ? `${e.weight ? 'Keep the weight' : 'Stay here'} until every set reaches ${e.low}${u}.` : `${e.weight ? 'Same weight. ' : ''}Try to beat last time.`;
  return { say, up: top && e.weight, sets: sets.map((_, i) => ({ kg: e.weight ? at(i).kg : null, r: top ? (e.weight ? e.low : e.high) : Math.min(e.high, Math.max(e.low, at(i).r + 1)), done: false })) };
}

// Sessions go round in order, whatever the day of the week. One started today stays on screen
export function nextSession(plan, logs, today) {
  const names = plan.sessions.map(s => s.name), l = logs.filter(l => names.includes(l.session) && done(l).length).sort((a, b) => a.day < b.day ? 1 : -1)[0];
  if (!l) return 0;
  const i = names.indexOf(l.session); return l.day === today ? i : (i + 1) % names.length;
}

// The timetable, as staff type it: "Mon 06:15 HYROX", one class a line. Returns { classes } or { bad: the line it can't read }
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export function readClasses(text) {
  const classes = [];
  for (const line of String(text ?? '').split('\n').map(l => l.trim()).filter(Boolean)) {
    const m = line.match(/^([a-z]{3})[a-z]*\.?,?\s+(\d{1,2})[:.](\d\d)\s*(am|pm)?\s+(\S.*)$/i), d = m ? DAYS.findIndex(x => x.toLowerCase() === m[1].toLowerCase()) : -1; if (d < 0) return { bad: line };
    let h = +m[2]; if (m[4]) { if (h < 1 || h > 12) return { bad: line }; h = h % 12 + (m[4].toLowerCase() === 'pm' ? 12 : 0); }
    if (h > 23 || +m[3] > 59) return { bad: line };
    classes.push({ d, t: `${String(h).padStart(2, '0')}:${m[3]}`, name: m[5].slice(0, 60) });
  }
  return classes.length > 200 ? { bad: 'more than 200 classes' } : { classes: classes.sort((a, b) => a.d - b.d || a.t.localeCompare(b.t)) };
}
export const writeClasses = c => c.map(x => `${DAYS[x.d]} ${x.t} ${x.name}`).join('\n');
