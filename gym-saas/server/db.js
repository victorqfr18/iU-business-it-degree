// One SQLite file holds every gym. Every query for a gym's things carries its gym_id.
// Machine ids are never used twice: plans and logs keep pointing at a machine after it's deleted.
import { DatabaseSync } from 'node:sqlite';

export function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS gyms (
      id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, accent TEXT NOT NULL, style TEXT NOT NULL DEFAULT 'clean', classes TEXT NOT NULL DEFAULT '[]', icon BLOB, logo INTEGER NOT NULL DEFAULT 0,
      staff_hash TEXT NOT NULL, join_code TEXT NOT NULL, budget REAL NOT NULL, active INTEGER NOT NULL DEFAULT 1, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS machines (
      id INTEGER PRIMARY KEY AUTOINCREMENT, gym_id INTEGER NOT NULL REFERENCES gyms(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK (status IN ('reading','failed','draft','live','out')), photo BLOB, clip BLOB, clip_v TEXT, data TEXT, error TEXT, created TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS machines_gym ON machines(gym_id);
    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY, gym_id INTEGER NOT NULL REFERENCES gyms(id) ON DELETE CASCADE,
      name TEXT NOT NULL, code_hash TEXT NOT NULL UNIQUE, consent_at TEXT NOT NULL, profile TEXT, plan TEXT,
      plan_status TEXT NOT NULL DEFAULT 'none' CHECK (plan_status IN ('none','making','ready','failed')), plan_error TEXT, created TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS members_gym ON members(gym_id);
    CREATE TABLE IF NOT EXISTS logs (
      member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE, day TEXT NOT NULL, ex TEXT NOT NULL, data TEXT NOT NULL,
      PRIMARY KEY (member_id, day, ex));
    CREATE TABLE IF NOT EXISTS usage (
      id INTEGER PRIMARY KEY, gym_id INTEGER NOT NULL REFERENCES gyms(id) ON DELETE CASCADE, member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
      kind TEXT NOT NULL, ok INTEGER NOT NULL, model TEXT, cost REAL NOT NULL, at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS usage_gym ON usage(gym_id, at);
    CREATE TABLE IF NOT EXISTS sessions (
      hash TEXT PRIMARY KEY, kind TEXT NOT NULL, gym_id INTEGER REFERENCES gyms(id) ON DELETE CASCADE,
      member_id INTEGER REFERENCES members(id) ON DELETE CASCADE, created TEXT NOT NULL);
  `);
  // Files from before gyms had a style or a timetable, or machines a clip
  if (!db.prepare('PRAGMA table_info(gyms)').all().some(c => c.name === 'style')) db.exec("ALTER TABLE gyms ADD COLUMN style TEXT NOT NULL DEFAULT 'clean'");
  if (!db.prepare('PRAGMA table_info(gyms)').all().some(c => c.name === 'classes')) db.exec("ALTER TABLE gyms ADD COLUMN classes TEXT NOT NULL DEFAULT '[]'");
  if (!db.prepare('PRAGMA table_info(machines)').all().some(c => c.name === 'clip')) db.exec('ALTER TABLE machines ADD COLUMN clip BLOB; ALTER TABLE machines ADD COLUMN clip_v TEXT;');
  // Work that was running when the server stopped will never finish: say so instead of waiting for ever
  const stopped = 'The server restarted while Claude was working. Try again.';
  db.prepare("UPDATE machines SET status = 'failed', error = ? WHERE status = 'reading'").run(stopped);
  db.prepare("UPDATE members SET plan_status = 'failed', plan_error = ? WHERE plan_status = 'making'").run(stopped);
  const cache = new Map(), q = sql => { let s = cache.get(sql); if (!s) cache.set(sql, s = db.prepare(sql)); return s; };
  return {
    get: (sql, ...a) => q(sql).get(...a), all: (sql, ...a) => q(sql).all(...a), run: (sql, ...a) => q(sql).run(...a), close: () => db.close(),
  };
}
