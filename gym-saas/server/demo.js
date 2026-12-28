// npm run demo: a made-up gym with a member two weeks in, to show people. Nothing is kept when it stops.
import http from 'node:http'; import crypto from 'node:crypto';
import { openDb } from './db.js'; import { createApp } from './app.js'; import { makeAI } from './claude.js';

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
const E = (machine, name, sets, low, high, rest, cue, why, swap = null, more = {}) => ({ machine: 'm' + machine, name, sets, low, high, unit: 'reps', weight: true, rest, cue, why, swap: swap && { machine: 'm' + swap[0], name: swap[1] }, ...more });
const plan = { made: '2026-01-01', see_first: '', summary: 'This is a sample plan, written by hand for the demo. Two full-body days cover every big muscle, with machines first so you can learn the movements.', sessions: [
  { name: 'Full body A', warmup: 'Five easy minutes on the rowing machine, then one light set of the first two exercises.', exercises: [
    E(1, 'Leg press', 3, 8, 12, 120, 'Push the plate away with your whole foot.', 'The safest way to load your legs while you’re learning.', [7, 'Goblet squat']), E(3, 'Chest press', 3, 8, 12, 90, 'Shoulder blades back against the pad.', 'Builds your chest and arms without a spotter.', [8, 'Dumbbell bench press']),
    E(5, 'Seated row', 3, 8, 12, 90, 'Pull with your elbows, not your hands.', 'Balances the pressing and helps your posture.', [7, 'Dumbbell row']), E(11, 'Plank', 3, 20, 45, 60, 'Squeeze your glutes the whole time.', 'A strong middle carries over to everything else.', null, { unit: 'seconds', weight: false })] },
  { name: 'Full body B', warmup: 'Five minutes of incline walking, then one light set of the first two exercises.', exercises: [
    E(2, 'Seated leg curl', 3, 10, 15, 90, 'Slow on the way back.', 'The leg press misses the back of your thighs.', [7, 'Romanian deadlift']), E(4, 'Lat pulldown', 3, 8, 12, 90, 'Elbows to your pockets.', 'Works towards your first pull-up.'),
    E(6, 'Shoulder press', 3, 8, 12, 90, 'Ribs down, don’t lean back.', 'Strong shoulders for lifting things overhead.', [7, 'Lateral raise']), E(9, 'Rowing', 1, 10, 15, 0, 'Legs, then body, then arms.', 'Ends the session with your heart working.', [10, 'Incline walking'], { unit: 'minutes', weight: false })] }] };

const sha = s => crypto.createHash('sha256').update(s).digest('hex'), now = new Date().toISOString(), split = (s, by) => s.split(by).map(x => x.trim());
export function fill(db) {
  db.run("INSERT INTO gyms (id, slug, name, accent, staff_hash, join_code, budget, created) VALUES (1, 'demo', 'Harbour Gym', '#e4572e', ?, 'HARBUR', 25, ?)", sha('DEMASTAFF'), now);
  for (const [name, kind, muscles, moves, setup, how, avoid] of K) db.run("INSERT INTO machines (gym_id, status, data, created) VALUES (1, 'live', ?, ?)", JSON.stringify({ name, kind, muscles: split(muscles, ','), moves: split(moves, ','), setup: split(setup, '|'), how: split(how, '|'), avoid: split(avoid, '|'), check: '', people: false }), now);
  db.run("INSERT INTO members (id, gym_id, name, code_hash, consent_at, profile, plan, plan_status, created) VALUES (1, 1, 'Sam', ?, ?, ?, ?, 'ready', ?)", sha('DEMASAMSPLAN'), now, JSON.stringify({ goal: 'fitness', level: 'new', days: 2, minutes: 45, age: 34, notes: '' }), JSON.stringify(plan), now);
  const ago = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const log = (n, s, i, ...sets) => { const e = plan.sessions[s].exercises[i]; db.run('INSERT INTO logs VALUES (1, ?, ?, ?)', ago(n), `${e.machine}:${e.name}`, JSON.stringify({ name: e.name, session: plan.sessions[s].name, unit: e.unit, sets: sets.map(([kg, r]) => ({ kg, r, done: true })) })); };
  log(11, 0, 0, [60, 10], [60, 10], [60, 9]); log(11, 0, 1, [25, 9], [25, 8], [25, 8]); log(11, 0, 2, [30, 10], [30, 10], [30, 9]);
  log(8, 1, 0, [25, 12], [25, 12], [25, 11]); log(8, 1, 1, [35, 10], [35, 9], [35, 8]);
  log(4, 0, 0, [60, 12], [60, 12], [60, 12]); log(4, 0, 1, [25, 10], [25, 10], [25, 9]); log(4, 0, 2, [30, 12], [30, 11], [30, 10]); log(4, 0, 3, [null, 40], [null, 35], [null, 30]);
  log(2, 1, 0, [25, 14], [25, 13], [25, 12]); log(2, 1, 1, [35, 11], [35, 10], [35, 10]); log(2, 1, 3, [null, 12]);
}
if (process.argv[1] === import.meta.filename) {
  const db = openDb(':memory:'), port = +(process.env.PORT ?? 3000); fill(db);
  const app = createApp({ db, ai: process.env.ANTHROPIC_API_KEY ? makeAI({ model: process.env.CLAUDE_MODEL || undefined }) : null, adminKey: 'demo-admin-key', contact: process.env.CONTACT_EMAIL ?? '' });
  // This machine only: the demo's keys are printed in the code
  http.createServer(app.handler).listen(port, '127.0.0.1', () => console.log(`Pitch    http://localhost:${port}/
Member   http://localhost:${port}/g/demo/       personal code DEMA-SAMS-PLAN, or join with HARBUR
Staff    http://localhost:${port}/g/demo/staff  key DEMASTAFF
Operator http://localhost:${port}/admin         key demo-admin-key${process.env.ANTHROPIC_API_KEY ? '' : '\n\nANTHROPIC_API_KEY isn’t set, so photos and new plans are switched off.'}`));
}
