// What Claude has to send back, and the checks on everything that arrives, from Claude or from a browser.
export const KINDS = ['machine', 'cable', 'free weights', 'bench or rack', 'cardio', 'floor area'];
export const GOALS = { muscle: 'Build muscle', strength: 'Get stronger', fatloss: 'Lose fat', fitness: 'General fitness', start: 'Start a habit' };
export const LEVELS = { new: 'New to the gym', some: 'Trained for a few months', years: 'Trained for years' };
export const MINUTES = [30, 45, 60, 75, 90], MIN_AGE = 16;

const obj = properties => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const list = items => ({ type: 'array', items }), str = { type: 'string' }, bool = { type: 'boolean' }, int = { type: 'integer' };

export const machineSchema = obj({
  equipment: { ...bool, description: 'false if the photo shows no gym equipment' },
  name: { ...str, description: 'The name members would use, such as "Seated leg curl"' },
  kind: { type: 'string', enum: KINDS },
  muscles: list(str), moves: list(str), setup: list(str), how: list(str), avoid: list(str),
  check: { ...str, description: 'What staff should check because the photo does not settle it, or an empty string' },
  people: { ...bool, description: 'true if a recognisable person is in the photo' },
});

// The ids are listed in the schema, so a plan can only name equipment this gym has
export const planSchema = ids => {
  const machine = { type: 'string', enum: ids };
  return obj({
    summary: str, see_first: { ...str, description: 'Who to see before starting and why, or an empty string' },
    sessions: list(obj({
      name: str, warmup: str,
      exercises: list(obj({
        machine, name: str, sets: int, low: int, high: int, unit: { type: 'string', enum: ['reps', 'seconds', 'minutes'] },
        weight: { ...bool, description: 'true if the member picks a weight for it' }, rest: { ...int, description: 'Seconds between sets' },
        cue: str, why: str, swap: { anyOf: [obj({ machine, name: str }), { type: 'null' }] },
      })),
    })),
  });
};

const text = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const lines = (v, n = 6, max = 200) => (Array.isArray(v) ? v : []).map(x => text(x, max)).filter(Boolean).slice(0, n);

export function cleanMachine(d) {
  const name = text(d?.name, 60); if (!name) return null;
  return {
    name, kind: KINDS.includes(d.kind) ? d.kind : 'machine', muscles: lines(d.muscles, 6, 40), moves: lines(d.moves, 12, 60),
    setup: lines(d.setup), how: lines(d.how), avoid: lines(d.avoid), check: text(d.check, 300), people: d.people === true,
  };
}

export function cleanProfile(p) {
  if (!Object.hasOwn(GOALS, p?.goal)) return { bad: 'Choose a goal.' };
  if (!Object.hasOwn(LEVELS, p.level)) return { bad: 'Choose how long you have trained.' };
  if (!Number.isInteger(p.days) || p.days < 1 || p.days > 6) return { bad: 'Choose 1 to 6 days a week.' };
  if (!MINUTES.includes(p.minutes)) return { bad: 'Choose how long a session is.' };
  if (!Number.isInteger(p.age) || p.age < 1 || p.age > 110) return { bad: 'Enter your age.' };
  if (p.age < MIN_AGE) return { bad: `Plans are for people aged ${MIN_AGE} and over. Ask the staff to help you start.` };
  return { goal: p.goal, level: p.level, days: p.days, minutes: p.minutes, age: p.age, notes: text(p.notes, 800) };
}

const within = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
// The schema fixes the shape. This checks the numbers it can't. Returns what's wrong, or '' if the plan can be used
export function planProblem(p, ids, days) {
  const has = new Set(ids);
  if (!text(p?.summary, 1)) return 'the summary is missing';
  if (p.sessions?.length !== days) return `there must be exactly ${days} sessions`;
  // The log finds its way back by these names
  if (new Set(p.sessions.map(s => s.name)).size !== days) return 'two sessions have the same name';
  for (const s of p.sessions) {
    if (!text(s.name, 1)) return 'a session has no name';
    if (!within(s.exercises?.length, 1, 12)) return `"${s.name}" must have 1 to 12 exercises`;
    if (new Set(s.exercises.map(e => e.machine + e.name)).size !== s.exercises.length) return `"${s.name}" has the same exercise twice`;
    for (const e of s.exercises) {
      const most = { reps: 50, seconds: 300, minutes: 90 }[e.unit];
      if (!text(e.name, 1)) return `an exercise in "${s.name}" has no name`;
      if (!has.has(e.machine)) return `"${e.name}" uses equipment the gym doesn't have`;
      if (e.swap && !has.has(e.swap.machine)) return `the swap for "${e.name}" uses equipment the gym doesn't have`;
      if (!most || !within(e.sets, 1, 6) || !within(e.low, 1, most) || !within(e.high, e.low, most) || !within(e.rest, 0, 420)) return `the sets, reps or rest for "${e.name}" are out of range`;
    }
  }
  return '';
}

export function cleanLog(d) {
  if (!d || !Array.isArray(d.sets) || !['reps', 'seconds', 'minutes'].includes(d.unit)) return null;
  const n = (v, max) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : null;
  return { name: text(d.name, 80), session: text(d.session, 80), unit: d.unit, sets: d.sets.slice(0, 12).map(s => ({ kg: n(s?.kg, 1000), r: n(s?.r, 1000) ?? 0, done: s?.done === true })) };
}
