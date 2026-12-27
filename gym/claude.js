// Claude in the app, with the person's own API key. The key stays on this phone and goes only to api.anthropic.com.
export const keyed = true;
const KEY = 'gymlog.key.v1', MODEL = 'claude-opus-5-6', PRICE = { in: 4, out: 20, read: .2, write: 5 };   // dollars per million tokens
let key = ''; try { key = localStorage.getItem(KEY) ?? ''; } catch { /* asked for again next time */ }
export const ready = async () => key ? 'key' : '';
export function setKey(k) { if (k && !/^sk-ant-[\w-]{20,}$/.test(k)) return false; key = k; try { k ? localStorage.setItem(KEY, k) : localStorage.removeItem(KEY); } catch { /* works until the app closes */ } return true; }
const price = u => ((u.input_tokens ?? 0) * PRICE.in + (u.output_tokens ?? 0) * PRICE.out + (u.cache_read_input_tokens ?? 0) * PRICE.read + (u.cache_creation_input_tokens ?? 0) * PRICE.write) / 1e6;

export async function ask(rules, turns, { signal, onText }) {
  let sdk; try { sdk = await import('./anthropic.js'); } catch { throw { say: 'No signal, so Claude can’t be reached. Your question is still here.' }; }
  try {
    const client = new sdk.default({ apiKey: key, dangerouslyAllowBrowser: true });   // the person's own key, on their own phone
    const stream = client.beta.messages.stream({ model: MODEL, max_tokens: 16000, output_config: { effort: 'medium' }, cache_control: { type: 'ephemeral' }, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', system: rules, messages: turns }, { signal });
    let text = ''; stream.on('text', d => { text += d; onText(text); });
    const m = await stream.finalMessage();
    if (m.stop_reason === 'refusal') throw { say: 'Claude won’t answer that one. Try asking it another way.', lost: true };
    if (!text.trim()) throw { say: 'Claude sent no answer. Try again.', lost: true };
    return { text, cut: m.stop_reason === 'max_tokens', cost: m.model.startsWith(MODEL) ? price(m.usage) : 0 };
  } catch (e) {
    if (e?.say != null) throw e;
    const say = e instanceof sdk.APIUserAbortError ? '' : e instanceof sdk.AuthenticationError ? 'Claude doesn’t accept this API key. Remove it below and add a new one.'
      : e instanceof sdk.APIConnectionError ? 'No signal, so Claude can’t be reached. Your question is still here.'
      : e instanceof sdk.RateLimitError ? 'Too many questions at once, or your spend limit is reached. Wait a minute and ask again.'
      : e?.type === 'billing_error' || /credit balance/i.test(e?.message ?? '') ? 'Your Claude Console account has no credit left. Add some there, then ask again.'
      : e?.type === 'overloaded_error' || e?.status >= 500 ? 'Claude is busy right now. Your question is still here.' : `Claude sent an error: ${e?.error?.error?.message ?? e?.message ?? 'unknown'}`;
    throw { say };
  }
}
