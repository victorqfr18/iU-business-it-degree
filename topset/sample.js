// Twelve made-up weeks, to look around in. Kept in memory only: nothing of it is saved.
import * as L from './logic.js';
import { STARTERS } from './moves.js';
import { BASICS } from './foods.js';
const MENU = [['Oats, dry', 80, 8], ['Whole milk', 250, 8], ['Banana', 118, 8], ['Chicken breast, cooked', 180, 13], ['White rice, cooked', 250, 13], ['Broccoli, cooked', 150, 13], ['Greek yoghurt 0%', 170, 17], ['Almonds', 30, 17], ['Salmon, cooked', 140, 20], ['Potatoes, boiled', 300, 20], ['Olive oil', 14, 20]];
export function sample(today) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, base = STARTERS.find(s => s.key === 'ul'), plan = { name: base.name, days: base.days, week: ['a', 'b', 'class', 'c', 'd', 'class', '-'] }, S = { plan, set: { goal: [76, 78], className: 'BJJ', weighIns: 3 }, targets: {}, moves: {}, days: {} };
  const kg = { bench: 72.5, 'cable-row': 55, 'db-shoulder': 20, pulldown: 55, lateral: 7.5, pushdown: 25, squat: 95, rdl: 80, 'leg-ext': 45, 'leg-curl': 40, 'calf-stand': 60, 'incline-db': 25, 'pull-up': null, 'chest-press': 50, 'machine-row': 50, 'face-pull': 20, 'db-curl': 12.5, deadlift: 115, 'leg-press': 140, 'split-squat': 15, 'lying-curl': 35, 'calf-seat': 40, crunch: 35 };
  const covered = ['Closed guard sweeps', 'Knee cut pass', 'Back takes from turtle', 'Half guard, underhook', 'Triangle from guard', 'Side control escapes'], stuck = ['Getting flattened out', 'Losing the underhook', 'Finishing the angle', 'Framing too late']; let n = 0;
  for (let d = L.add(L.monday(today), -84); d < today; d = L.add(d, 1)) {
    const w = plan.week[L.dow(d)], x = (S.days[d] = {}); if (rnd() < .55) x.kg = L.round(82.4 - L.gap(L.add(L.monday(today), -84), d) * .045 + (rnd() - .5) * .9, 1);
    if (w === 'class' && rnd() < .85) { x.class = { taught: covered[n % covered.length], stuck: n % 2 ? '' : stuck[n % stuck.length] }; n++; }
    if (L.dayOf(S, w) && rnd() < .93) {
      const from = +L.day(d) + 6 * 36e5; let t = from; const ex = {};
      for (const slot of L.dayOf(S, w).ex) { const m = L.moveOf(S, slot.id), g = L.suggest(S, slot, w, d, { v: '' }), sets = []; for (let i = 0; i < slot.sets; i++) { const load = g.sets[i].kg ?? kg[slot.id], week = L.gap(L.add(L.monday(today), -84), d) / 7, start = kg[slot.id] * (1 + (slot.lo + 1.5) / 30), able = start * (1 + week * (m.gear === 'bar' ? .011 : .009)), r = Math.max(slot.lo - 2, Math.min(slot.hi, Math.round((load ? 30 * (able / load - 1) : slot.lo + week * .3) - i * .5 + (rnd() - .5) * 1.4))); t += 18e4; sets.push({ kg: load, r, t }); } ex[m.id] = { sets }; }
      x.s = { day: w, mode: 'full', ex, start: from, end: t, feel: ['easy', 'right', 'right', 'hard'][Math.floor(rnd() * 4)] };
    }
    if (!Object.keys(x).length) delete S.days[d];
  }
  for (let i = 0; i < 12; i++) { const d = L.add(today, -i), at = +L.day(d) - 12 * 36e5, x = (S.days[d] ??= {}); x.food = MENU.slice(0, i ? 11 : 3).filter(() => !i || rnd() < .85).map(([n, g, h]) => { const { aka, ...f } = BASICS.find(b => b.n === n); return { ...f, g: Math.round(g * (.8 + rnd() * .4) / 5) * 5, t: at + h * 36e5 }; }); }
  S.set = { ...S.set, food: { c: 260, f: 75, p: 160, x: 30 } };
  return S;
}
