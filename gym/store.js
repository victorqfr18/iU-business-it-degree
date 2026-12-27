// The log on this phone. Nothing is sent anywhere.
import { merge } from './logic.js';
const KEY = 'gymlog.v1', BEFORE = 'gymlog.before.v1';
export const LINK = '';
const read = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); return { plan: d?.plan ?? {}, days: d?.days ?? {} }; } catch { return { plan: {}, days: {} }; } };

export function open(onChange) {
  let data = read(), kept = true;
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); kept = true; } catch { kept = false; } };
  const tell = all => onChange({ ...data, sure: { plan: true, days: true }, status: kept ? 'ok' : 'risk' }, all);
  addEventListener('storage', e => { if (e.key === KEY) { data = read(); tell(true); } });
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  return {
    local: true, start: () => tell(true),
    save(path, patch) { const [c, id] = path.split('/'); data = { ...data, [c]: { ...data[c], [id]: merge(data[c][id] ?? (c === 'days' ? { date: id } : {}), patch) } }; keep(); tell(false); },
    // Days already here win: a backup fills gaps, it never overwrites what you logged since
    restore(b) { try { localStorage.setItem(BEFORE, JSON.stringify(data)); } catch { /* no room for a second copy */ } data = { plan: b.plan, days: { ...b.days, ...data.days } }; keep(); tell(true); },
  };
}
