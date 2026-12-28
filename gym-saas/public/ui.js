// Shared by the three apps
export const $ = s => document.querySelector(s);
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const list = a => a?.length ? `<ul>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';

// Throws { status, say }. status 0 means there was no connection
export function caller(base) {
  return async (method, path, data) => {
    let r; const raw = data instanceof Blob;
    try { r = await fetch(base + path, { method, body: data === undefined ? undefined : raw ? data : JSON.stringify(data), headers: data === undefined ? {} : { 'Content-Type': raw ? data.type : 'application/json' } }); }
    catch { throw { status: 0, say: 'No connection. Try again when you have a signal.' }; }
    let out = null; try { out = await r.json(); } catch { /* not from the app */ }
    if (!r.ok || !out) throw { status: r.status, say: out?.say ?? 'Something went wrong. Try again.' };
    return out;
  };
}

export function onColour(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4), l = .2126 * r + .7152 * g + .0722 * b;
  return 1.05 / (l + .05) >= (l + .05) / .05 ? '#ffffff' : '#000000';
}
export function dress(gym) { document.documentElement.dataset.style = gym.style ?? 'clean'; paint(gym.accent); }
export function paint(accent) { const s = document.documentElement.style; s.setProperty('--act', accent); s.setProperty('--on', onColour(accent)); }

export function toast(say, bad) { const t = $('#say'); t.textContent = say; t.className = bad ? 'bad' : ''; t.hidden = !say; clearTimeout(toast.t); if (say) toast.t = setTimeout(() => { t.hidden = true; }, 6000); }

// One listener for every button: data-do names the function
export function wire(acts, after) {
  const go = async (e, name, el) => {
    if (!acts[name]) return; const b = el.matches('form') ? el.querySelector('button:not([type=button])') : el;
    if (b.disabled) return; if (b.tagName === 'BUTTON') b.disabled = true;
    try { await acts[name](el, e); } catch (x) { if (x?.say == null) console.error(x); if (!after?.(x)) toast(x?.say ?? 'Something went wrong. Try again.', true); } finally { b.disabled = false; }
  };
  addEventListener('click', e => { const el = e.target.closest('[data-do]'); if (el && !el.matches('form')) go(e, el.dataset.do, el); });
  addEventListener('submit', e => { e.preventDefault(); go(e, e.target.dataset.do, e.target); });
}
