import { $, esc, caller, toast, wire } from './ui.js';
const call = caller('/admin/api/'), main = $('main'); let S = null, key = null;
async function load() { try { S = await call('GET', 'gyms'); } catch (e) { if (e.status !== 401) throw e; S = null; } draw(); }
const usd = n => '$' + n.toFixed(2);
function draw() {
  if (!S) { main.innerHTML = `<section><h1>Sign in</h1><form data-do="login" class="form"><label>Admin key<input name="key" type="password" autocomplete="current-password" required></label><button class="main">Sign in</button></form></section>`; return; }
  main.innerHTML = `${S.claude ? '' : '<section><p class="care">Claude isn’t connected, so photos and plans don’t work yet. Set ANTHROPIC_API_KEY and restart the server.</p></section>'}
  ${key ? `<section><h2>Staff key for ${esc(key.slug)}</h2><p>Give this to the gym. It’s shown once.</p><p class="code">${esc(key.key)}</p><p class="link">${location.origin}/g/${esc(key.slug)}/staff</p></section>` : ''}
  <section><h1>${S.gyms.length} ${S.gyms.length === 1 ? 'gym' : 'gyms'}</h1>${S.gyms.map(g => `<details class="gym"><summary><span><b>${esc(g.name)}</b><small>${g.active ? '' : 'Paused. '}${g.members} ${g.members === 1 ? 'member' : 'members'}, ${g.machines} ${g.machines === 1 ? 'machine' : 'machines'}</small></span><span>${usd(g.spent)}<small>of ${usd(g.budget)}</small></span></summary>
    <p><a href="/g/${g.slug}/" target="_blank" rel="noopener">Members’ app</a> &nbsp; <a href="/g/${g.slug}/staff" target="_blank" rel="noopener">Staff page</a></p>
    <form data-do="cap" data-id="${g.id}" class="form"><label>Monthly Claude cap, in dollars<input name="budget" inputmode="decimal" value="${g.budget}"></label><button>Save the cap</button></form>
    <div class="stack"><button data-do="active" data-id="${g.id}" data-to="${g.active ? 0 : 1}">${g.active ? 'Pause this gym' : 'Switch it back on'}</button><button data-do="key" data-id="${g.id}">Make a new staff key</button></div></details>`).join('')}</section>
  <section><h2>Add a gym</h2><form data-do="add" class="form"><label>Name<input name="name" maxlength="60" required></label><label>Address<input name="slug" maxlength="40" autocapitalize="none" autocomplete="off" required><small>${location.origin}/g/<b id="slug">name</b>/</small></label><div class="two"><label>Colour<input name="accent" type="color" value="#1551a4"></label><label>Monthly Claude cap, $<input name="budget" inputmode="decimal" value="25"></label></div><button class="main">Add</button></form></section>`;
}
const show = k => { key = k; scrollTo(0, 0); };
wire({
  login: async f => { await call('POST', 'login', { key: f.key.value }); await load(); },
  add: async f => { show(await call('POST', 'gyms', { name: f.name.value, slug: f.slug.value, accent: f.accent.value, budget: f.budget.value })); await load(); },
  cap: async f => { await call('PATCH', 'gyms/' + f.dataset.id, { budget: f.budget.value }); await load(); toast('Saved.'); },
  active: async b => { if (b.dataset.to === '0' && !confirm('Members can’t open the app while the gym is paused. Pause it?')) return; await call('PATCH', 'gyms/' + b.dataset.id, { active: b.dataset.to === '1' }); await load(); },
  key: async b => { if (!confirm('The old staff key stops working and staff are signed out. Go on?')) return; show(await call('POST', `gyms/${b.dataset.id}/key`)); await load(); },
}, e => { if (e?.status !== 401 || !S) return false; S = null; draw(); return true; });
main.addEventListener('input', e => {
  const f = e.target.form; if (f?.dataset.do !== 'add') return;
  if (e.target.name === 'name' && !f.slug.dataset.own) f.slug.value = e.target.value.toLowerCase().replaceAll('ß', 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  if (e.target.name === 'slug') f.slug.dataset.own = '1'; $('#slug').textContent = f.slug.value || 'name';
});
load().catch(e => toast(e.say, true));
