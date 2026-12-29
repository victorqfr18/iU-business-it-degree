// npm run demo: two gyms to show people, each with a member two weeks in. Nothing is kept when it stops.
// The second is a concept for TBB in Limerick, not made or approved by them. The yellow, the class names and the
// Coonagh timetable come from tbb.ie (December 2026).
// The machine list is a guess at what such a gym has: replace it with photos from the floor.
import http from 'node:http'; import fs from 'node:fs'; import crypto from 'node:crypto';
import { openDb } from './db.js'; import { createApp } from './app.js'; import { makeAI } from './claude.js';
import { readClasses } from '../public/logic.js';

const K = [
  ['Leg press', 'machine', 'front of the thighs, glutes', 'Leg press', 'Slide the seat so your knees are bent to about 90 degrees|Put your feet hip-width apart in the middle of the plate', 'Push through your whole foot until your legs are almost straight|Come back slowly', 'Locking your knees|Letting your lower back lift off the pad'],
  ['Seated leg curl', 'machine', 'back of the thighs', 'Seated leg curl', 'Line your knees up with the turning point|Set the thigh pad so it holds you down firmly', 'Pull your heels down and under you|Hold for a moment, then go back slowly', 'Lifting your hips off the seat'],
  ['Chest press', 'machine', 'chest, front of the shoulders, triceps', 'Chest press', 'Set the seat so the handles are level with the middle of your chest', 'Keep your shoulder blades back and push|Stop just before your elbows lock', 'Shrugging your shoulders'],
  ['Lat pulldown', 'cable', 'upper back, biceps', 'Lat pulldown, Close-grip pulldown', 'Set the thigh pad so you can’t be lifted off the seat', 'Pull the bar to the top of your chest|Lead with your elbows', 'Swinging backwards'],
  ['Seated cable row', 'cable', 'middle back, biceps', 'Seated row', 'Sit with your knees slightly bent and your back straight', 'Pull the handle to your belly|Squeeze your shoulder blades together', 'Rounding your back at the front'],
  ['Shoulder press', 'machine', 'shoulders, triceps', 'Shoulder press', 'Set the seat so the handles start level with your ears', 'Push up without locking your elbows', 'Arching your lower back'],
  ['Dumbbells 2–40 kg', 'free weights', 'whole body', 'Goblet squat, Dumbbell row, Dumbbell bench press, Romanian deadlift, Lateral raise, Biceps curl', 'Take a pair you can control for the whole set', 'Move at a steady speed, down slower than up', 'Dropping them on the floor'],
  ['Adjustable bench', 'bench or rack', 'chest, shoulders', 'Dumbbell bench press, Incline press', 'Lock the back pad with the pin before you lie down', 'Keep both feet on the floor', 'Leaving the pin half in'],
  ['Rowing machine', 'cardio', 'legs, back, heart', 'Rowing', 'Strap your feet in across the widest part|Set the damper between 3 and 5', 'Push with your legs first, then lean back, then pull', 'Pulling with your arms before your legs'],
  ['Treadmill', 'cardio', 'legs, heart', 'Walking, Running, Incline walking', 'Clip on the safety key', 'Start at a walk and build up', 'Holding the rails while you run'],
  ['Mat area', 'floor area', 'core', 'Plank, Dead bug, Press-up', 'Take a mat from the rack and wipe it afterwards', 'Keep breathing through every hold', 'Letting your hips sag'],
];
const COONAGH = `Mon 6:15am HYROX|7:15am Lift|9:30am Ladies Only Metcon|5:00pm Pilates|5:30pm Lift|6:30pm Strength & Conditioning
Tue 6:15am Lift|7:15am Metcon+|9:30am Ladies Lift|5:00pm Pilates|5:30pm Metcon+|6:30pm HYROX
Wed 6:15am HYROX|7:15am Lift|9:30am Ladies Only Metcon|5:30pm Lift|6:30pm HYROX
Thu 6:15am Lift|6:30am Yoga|7:15am Metcon+|9:30am Ladies Lift|5:30pm Metcon+|6:30pm HYROX
Fri 6:15am Metcon+|7:15am Lift|9:00am Pilates|5:30pm Lift|6:30pm Beginners HYROX
Sat 8:15am HYROX|9:30am HYROX
Sun 8:30am Yoga`.split('\n').flatMap(l => l.slice(4).split('|').map(c => `${l.slice(0, 3)} ${c}`)).join('\n');
const TBB = [
  ['Hammer Strength leg press', 'machine', 'front of the thighs, glutes', 'Leg press', 'Load both sides the same|Set the back pad so your hips stay down', 'Lower until your knees are near 90 degrees|Push through your whole foot', 'Locking your knees'],
  ['Hammer Strength chest press', 'machine', 'chest, front of the shoulders, triceps', 'Chest press', 'Set the seat so the handles meet the middle of your chest', 'Drive both arms together|Come back slowly', 'Bouncing off the stops'],
  ['Lat pulldown', 'cable', 'upper back, biceps', 'Lat pulldown', 'Lock your thighs under the pad', 'Pull the bar to your collarbone', 'Swinging backwards'],
  ['Squat rack', 'bench or rack', 'legs, back, whole body', 'Back squat, Front squat, Deadlift, Bench press, Overhead press', 'Set the hooks at chest height|Set the safety bars just below your lowest point|Put a collar on both ends', 'Brace before every rep', 'Lifting without the safety bars'],
  ['Cable station', 'cable', 'whole body', 'Cable fly, Face pull, Triceps pushdown', 'Move both pulleys to the same height', 'Keep tension on the cable the whole way', 'Letting the stack slam'],
  ['Dumbbells', 'free weights', 'whole body', 'Dumbbell bench press, Dumbbell row, Goblet squat, Walking lunge, Farmer’s carry', 'Take a pair you can control for every rep', 'Lower slower than you lift', 'Dropping them from height'],
  ['SkiErg', 'cardio', 'back, core, heart', 'SkiErg', 'Set the damper between 4 and 6', 'Reach tall, then drive the handles down with your whole body', 'Pulling with your arms only'],
  ['Rowing machine', 'cardio', 'legs, back, heart', 'Rowing', 'Strap in across the widest part of your feet', 'Legs, body, arms, and back in reverse', 'Pulling early with your arms'],
  ['Sled and turf', 'floor area', 'legs, heart', 'Sled push, Sled pull, Burpee broad jump', 'Load the sled evenly|Check your lane is clear', 'Stay low with straight arms and take short steps', 'Standing up tall as you push'],
  ['Wall balls', 'free weights', 'legs, shoulders, heart', 'Wall ball', 'Stand an arm’s length from the wall', 'Squat, then throw as you stand up', 'Catching with stiff knees'],
  ['Sandbags', 'free weights', 'legs, glutes, core', 'Sandbag lunge', 'Rest the bag across your upper back', 'Touch your back knee down softly on each step', 'Letting your chest drop'],
  ['Kettlebells', 'free weights', 'glutes, back of the thighs, heart', 'Kettlebell swing, Goblet squat', 'Stand with the bell a foot in front of you', 'Snap your hips and let the bell float', 'Lifting it with your arms'],
  ['Mat area', 'floor area', 'core', 'Plank, Dead bug, Hollow hold', 'Take a mat and wipe it afterwards', 'Keep breathing through every hold', 'Letting your hips sag'],
  ['Leg extension', 'machine', 'front of the thighs', 'Leg extension', 'Line your knees up with the bolt the arm turns on|Set the roller just above your feet', 'Straighten your legs, hold for a second|Take twice as long on the way down', 'Swinging the weight up|Lifting your hips off the seat'],
];
const from = n => (i, ...a) => E(i + n, ...a);         // machine numbers go on where the first gym stops
const E = (machine, name, sets, low, high, rest, cue, why, swap = null, more = {}) => ({ machine: 'm' + machine, name, sets, low, high, unit: 'reps', weight: true, rest, cue, why, swap: swap && { machine: 'm' + swap[0], name: swap[1] }, ...more });
const plan = { made: '2026-01-01', see_first: '', summary: 'This is a sample plan, written by hand for the demo. Two full-body days cover every big muscle, with machines first so you can learn the movements.', sessions: [
  { name: 'Full body A', warmup: 'Five easy minutes on the rowing machine, then one light set of the first two exercises.', exercises: [
    E(1, 'Leg press', 3, 8, 12, 120, 'Push the plate away with your whole foot.', 'The safest way to load your legs while you’re learning.', [7, 'Goblet squat']), E(3, 'Chest press', 3, 8, 12, 90, 'Shoulder blades back against the pad.', 'Builds your chest and arms without a spotter.', [8, 'Dumbbell bench press']),
    E(5, 'Seated row', 3, 8, 12, 90, 'Pull with your elbows, not your hands.', 'Balances the pressing and helps your posture.', [7, 'Dumbbell row']), E(11, 'Plank', 3, 20, 45, 60, 'Squeeze your glutes the whole time.', 'A strong middle carries over to everything else.', null, { unit: 'seconds', weight: false })] },
  { name: 'Full body B', warmup: 'Five minutes of incline walking, then one light set of the first two exercises.', exercises: [
    E(2, 'Seated leg curl', 3, 10, 15, 90, 'Slow on the way back.', 'The leg press misses the back of your thighs.', [7, 'Romanian deadlift']), E(4, 'Lat pulldown', 3, 8, 12, 90, 'Elbows to your pockets.', 'Works towards your first pull-up.'),
    E(6, 'Shoulder press', 3, 8, 12, 90, 'Ribs down, don’t lean back.', 'Strong shoulders for lifting things overhead.', [7, 'Lateral raise']), E(9, 'Rowing', 1, 10, 15, 0, 'Legs, then body, then arms.', 'Ends the session with your heart working.', [10, 'Incline walking'], { unit: 'minutes', weight: false })] }] };

const T = from(K.length), swap = (i, name) => [i + K.length, name], secs = { unit: 'seconds' }, mins = { unit: 'minutes', weight: false };
const tbbPlan = { made: '2026-01-01', see_first: '', summary: 'This is a sample plan, written by hand for the demo. One heavy day, one day on HYROX stations and one short, hard circuit, so you get stronger without losing your engine.', sessions: [
  { name: 'Lift', warmup: 'Five minutes on the rower, then two lighter sets of squats.', exercises: [
    T(4, 'Back squat', 4, 5, 8, 180, 'Brace first, then sit between your hips.', 'Your base for every sled and lunge.', swap(1, 'Leg press')), T(2, 'Chest press', 3, 8, 12, 120, 'Drive the handles, don’t shrug.', 'Pressing strength you can load safely alone.', swap(6, 'Dumbbell bench press')),
    T(3, 'Lat pulldown', 3, 8, 12, 90, 'Elbows to your pockets.', 'A strong back pays off on the SkiErg and the rower.', swap(6, 'Dumbbell row')), T(5, 'Face pull', 3, 12, 15, 60, 'Pull towards your eyes.', 'Keeps your shoulders happy after all that pressing.')] },
  { name: 'HYROX engine', warmup: 'Five easy minutes on the SkiErg, then one empty sled push.', exercises: [
    T(7, 'SkiErg', 1, 5, 8, 120, 'Long pull, quick return.', 'The first station in a HYROX race.', swap(8, 'Rowing'), mins), T(9, 'Sled push', 4, 20, 40, 120, 'Low hips, short steps.', 'The station that stops most first-timers.', swap(1, 'Leg press'), secs),
    T(6, 'Farmer’s carry', 3, 30, 60, 90, 'Tall chest, quick feet.', 'Grip and core for the second half of the race.', swap(12, 'Kettlebell carry'), secs), T(11, 'Sandbag lunge', 3, 16, 24, 90, 'Back knee down softly.', 'Gets your legs used to working tired.', swap(6, 'Walking lunge')), T(10, 'Wall ball', 3, 15, 25, 90, 'Throw with your legs.', 'The last station, so it has to feel familiar.')] },
  { name: 'Metcon', warmup: 'Three easy minutes on the rower, then ten slow swings.', exercises: [
    T(12, 'Kettlebell swing', 4, 15, 20, 45, 'Hips, not arms.', 'Power and heart rate in one move.'), T(8, 'Rowing', 3, 2, 4, 60, 'Push hard with your legs.', 'Short, hard rows build your engine.', swap(7, 'SkiErg'), mins),
    T(9, 'Burpee broad jump', 3, 8, 12, 60, 'Land soft, go again.', 'A HYROX station you can practise anywhere.', null, { weight: false }), T(13, 'Hollow hold', 3, 20, 40, 45, 'Lower back flat on the mat.', 'A tight middle for everything overhead.', null, { ...secs, weight: false })] }] };

const sha = s => crypto.createHash('sha256').update(s).digest('hex'), now = new Date().toISOString(), split = (s, by) => s.split(by).map(x => x.trim());
const GYMS = [
  { slug: 'demo', name: 'Harbour Gym', accent: '#e4572e', style: 'clean', staff: 'DEMASTAFF', join: 'HARBUR', kit: K, plan, member: 'Sam', code: 'DEMA-SAMS-PLAN', profile: { goal: 'fitness', level: 'new', days: 2, minutes: 45, age: 34, notes: '' },
    did: [[11, 0, 0, [60, 10], [60, 10], [60, 9]], [11, 0, 1, [25, 9], [25, 8], [25, 8]], [11, 0, 2, [30, 10], [30, 10], [30, 9]], [8, 1, 0, [25, 12], [25, 12], [25, 11]], [8, 1, 1, [35, 10], [35, 9], [35, 8]], [4, 0, 0, [60, 12], [60, 12], [60, 12]], [4, 0, 1, [25, 10], [25, 10], [25, 9]], [4, 0, 2, [30, 12], [30, 11], [30, 10]], [4, 0, 3, [null, 40], [null, 35], [null, 30]], [2, 1, 0, [25, 14], [25, 13], [25, 12]], [2, 1, 1, [35, 11], [35, 10], [35, 10]], [2, 1, 3, [null, 12]]] },
  { slug: 'tbb', name: 'TBB concept', accent: '#facc15', style: 'bold', staff: 'TBBASTAFF', join: 'CNAGHX', classes: COONAGH, kit: TBB, clips: { 'Lat pulldown': 'lat-pulldown-tbb', 'Leg extension': 'leg-extension-tbb' }, plan: tbbPlan, member: 'Aoife', code: 'TBBA-DEMA-PLAN', profile: { goal: 'fitness', level: 'some', days: 3, minutes: 60, age: 28, notes: 'First HYROX in the spring' },
    did: [[13, 0, 0, [60, 8], [60, 7], [60, 6], [60, 6]], [11, 1, 0, [null, 5]], [11, 1, 1, [100, 30], [100, 25], [100, 22], [100, 20]], [11, 1, 4, [6, 18], [6, 15], [6, 15]], [9, 2, 0, [16, 18], [16, 16], [16, 15], [16, 15]], [6, 0, 0, [60, 8], [60, 8], [60, 8], [60, 8]], [6, 0, 1, [40, 11], [40, 10], [40, 9]], [4, 1, 0, [null, 6]], [4, 1, 1, [100, 40], [100, 40], [100, 40], [100, 40]], [4, 1, 2, [48, 45], [48, 40], [48, 35]], [4, 1, 3, [20, 20], [20, 18], [20, 16]], [4, 1, 4, [6, 22], [6, 20], [6, 18]], [2, 0, 0, [62.5, 7], [62.5, 6], [62.5, 6], [62.5, 5]], [2, 0, 1, [40, 12], [40, 12], [40, 12]]] },
];
export function fill(db) {
  const ago = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  GYMS.forEach((g, n) => {
    const id = n + 1;
    db.run('INSERT INTO gyms (id, slug, name, accent, style, classes, staff_hash, join_code, budget, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 25, ?)', id, g.slug, g.name, g.accent, g.style, JSON.stringify(readClasses(g.classes).classes), sha(g.staff), g.join, now);
    for (const [name, kind, muscles, moves, setup, how, avoid] of g.kit) db.run("INSERT INTO machines (gym_id, status, data, created) VALUES (?, 'live', ?, ?)", id, JSON.stringify({ name, kind, muscles: split(muscles, ','), moves: split(moves, ','), setup: split(setup, '|'), how: split(how, '|'), avoid: split(avoid, '|'), check: '', people: false }), now);
    // Rendered by the scripts in models/, in this gym's colour
    if (g.clips) for (const [name, f] of Object.entries(g.clips)) { const read = x => fs.readFileSync(new URL(`../media/${f}.${x}`, import.meta.url)), mp4 = read('mp4'); db.run('UPDATE machines SET photo = ?, clip = ?, clip_v = ? WHERE gym_id = ? AND json_extract(data, ?) = ?', read('jpg'), mp4, sha(mp4).slice(0, 12), id, '$.name', name); }
    db.run("INSERT INTO members (id, gym_id, name, code_hash, consent_at, profile, plan, plan_status, created) VALUES (?, ?, ?, ?, ?, ?, ?, 'ready', ?)", id, id, g.member, sha(g.code.replaceAll('-', '')), now, JSON.stringify(g.profile), JSON.stringify(g.plan), now);
    for (const [days, s, i, ...sets] of g.did) { const e = g.plan.sessions[s].exercises[i]; db.run('INSERT INTO logs VALUES (?, ?, ?, ?)', id, ago(days), `${e.machine}:${e.name}`, JSON.stringify({ name: e.name, session: g.plan.sessions[s].name, unit: e.unit, sets: sets.map(([kg, r]) => ({ kg, r, done: true })) })); }
  });
}
if (process.argv[1] === import.meta.filename) {
  const db = openDb(':memory:'), port = +(process.env.PORT ?? 3000); fill(db);
  const app = createApp({ db, ai: process.env.ANTHROPIC_API_KEY ? makeAI({ model: process.env.CLAUDE_MODEL || undefined }) : null, adminKey: 'demo-admin-key', contact: process.env.CONTACT_EMAIL ?? '' });
  // This machine only: the demo's keys are printed in the code
  http.createServer(app.handler).listen(port, '127.0.0.1', () => console.log([`Pitch     http://localhost:${port}/`, `Operator  http://localhost:${port}/admin  key demo-admin-key`,
    ...GYMS.map(g => `\n${g.name}\n  Member  http://localhost:${port}/g/${g.slug}/  personal code ${g.code}, or join with ${g.join}\n  Staff   http://localhost:${port}/g/${g.slug}/staff  key ${g.staff}`), process.env.ANTHROPIC_API_KEY ? '' : '\nANTHROPIC_API_KEY isn’t set, so photos and new plans are switched off.'].join('\n')));
}
