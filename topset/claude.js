// Claude, three ways: built into the page on claude.ai, with your own API key on a phone, or by copy and paste.
// A key stays on this phone and goes only to api.anthropic.com. It is never part of a backup.
const KEY = 'topset.key.v1', MODEL = 'claude-opus-5-6', PRICE = { in: 4, out: 20, read: .2, write: 5 };   // dollars per million tokens
let key = '', sample = null; try { key = localStorage.getItem(KEY) ?? ''; } catch { /* asked for again */ }
export const own = () => !window.claude?.use;
// 'page', 'key' or '' for copy and paste
export async function ready() { if (window.claude?.use) sample ??= await window.claude.use('sample').catch(() => null); return sample ? 'page' : key ? 'key' : ''; }
export function setKey(k) { if (k && !/^sk-ant-[\w-]{20,}$/.test(k)) return false; key = k; try { if (k) localStorage.setItem(KEY, k); else localStorage.removeItem(KEY); } catch { /* works until the app closes */ } return true; }
const price = u => ((u.input_tokens ?? 0) * PRICE.in + (u.output_tokens ?? 0) * PRICE.out + (u.cache_read_input_tokens ?? 0) * PRICE.read + (u.cache_creation_input_tokens ?? 0) * PRICE.write) / 1e6;
const fail = (say, more) => Object.assign(new Error(say), { say, ...more });

async function inPage(rules, turns, { signal, onText }) {
  try {
    const list = turns.map((t, i) => (i ? t : { ...t, content: `${rules}\n\n---\n\n${t.content}` })), r = await sample(list, { signal, cache: false, onText: ({ text }) => onText(text) });
    return { text: r.text, cut: !!r.truncated };
  } catch (e) {
    if (signal.aborted) throw fail(''); if (e?.code === 'not_granted') throw fail('This page may not ask Claude until you allow it. Ask again to see the question.');
    throw fail(e?.code === 'rate_limited' ? 'You’ve reached your Claude limit for now. Your question is still here.' : 'Claude can’t be reached right now. Your question is still here.');
  }
}
async function withKey(rules, turns, { signal, onText }) {
  // The official SDK as one browser file. It lives with Gym log next door, so there is one copy to keep up to date
  let sdk; try { sdk = await import('../gym/anthropic.js'); } catch { throw fail('No signal, so Claude can’t be reached. Your question is still here.'); }
  try {
    const client = new sdk.default({ apiKey: key, dangerouslyAllowBrowser: true });   // the person's own key on their own phone
    const stream = client.beta.messages.stream({ model: MODEL, max_tokens: 16000, output_config: { effort: 'medium' }, cache_control: { type: 'ephemeral' }, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', system: rules, messages: turns }, { signal });
    let text = ''; stream.on('text', d => { text += d; onText(text); }); const m = await stream.finalMessage();
    if (m.stop_reason === 'refusal') throw fail('Claude won’t answer that one. Try asking it another way.', { lost: true });
    if (!text.trim()) throw fail('Claude sent no answer. Try again.', { lost: true });
    return { text, cut: m.stop_reason === 'max_tokens', cost: m.model.startsWith(MODEL) ? price(m.usage) : 0 };
  } catch (e) {
    if (e?.say != null) throw e;
    if (e instanceof sdk.APIUserAbortError) throw fail('');
    if (e instanceof sdk.AuthenticationError) throw fail('Claude doesn’t accept this API key. Remove it in Settings and add a new one.');
    if (e instanceof sdk.RateLimitError) throw fail('Too many questions at once, or your spend limit is reached. Wait a minute and ask again.');
    if (e instanceof sdk.APIConnectionError) throw fail('No signal, so Claude can’t be reached. Your question is still here.');
    if (e?.type === 'billing_error') throw fail('Your Claude Console account has no credit left. Add some there, then ask again.');
    throw fail(e?.status >= 500 ? 'Claude is busy right now. Your question is still here.' : `Claude sent an error: ${e?.error?.error?.message ?? e?.message ?? 'unknown'}`);
  }
}
export const ask = (rules, turns, o) => (sample ? inPage : withKey)(rules, turns, o);
