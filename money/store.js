// What's kept on this phone. Nothing is sent anywhere.
import { blank, readBackup, settle, backup } from './logic.js';
const KEY = 'money.v1', HURT = 'money.hurt.v1';
export function open(today, onChange) {
  let ok = true, data;
  const read = () => {
    let raw = null; try { raw = localStorage.getItem(KEY); } catch { ok = false; }
    if (!raw) return blank();
    const b = readBackup(raw); if (b.data) return b.data;
    // Never write over something that can't be read: it is put aside first
    try { localStorage.setItem(HURT, raw); } catch { /* no room for a copy */ } ok = false; return blank();
  };
  const keep = d => { if (d === data) return; data = d; try { localStorage.setItem(KEY, backup(d, today())); ok = true; } catch { ok = false; } };
  data = read(); keep(settle(data, today()));
  addEventListener('storage', e => { if (e.key === KEY) { data = read(); onChange(); } });
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  return { get data() { return data; }, get ok() { return ok; }, set: keep, settle() { const d = settle(data, today()); if (d === data) return false; keep(d); return true; } };
}
