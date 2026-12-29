import { writeClasses } from './logic.js';
import { drawing } from './art.js';
import { $, esc, film, filmButton, roll, caller, dress, paint, onColour, toast, wire } from './ui.js';

const slug = location.pathname.split('/')[2], call = caller(`/g/${slug}/api/staff/`), main = $('main');
const KINDS = ['machine', 'cable', 'free weights', 'bench or rack', 'cardio', 'floor area'];
let S = null, ui = { open: null, queue: [], sending: false };

async function load() { try { S = await call('GET', 'state'); dress(S.gym); } catch (e) { if (e.status !== 401) throw e; S = null; } }
let timer; function watch() { clearTimeout(timer); if (S?.machines.some(m => m.status === 'reading')) timer = setTimeout(async () => { try { await load(); if (!ui.open && !document.activeElement?.closest('form')) draw(); } catch { /* tried again below */ } watch(); }, 2500); }

const pic = m => m.photo ? `<img src="photo/${m.id}" alt="" loading="lazy">` : `<span class="nophoto">${drawing(m)}</span>`;
const SAYS = { reading: 'Claude is looking at it…', draft: 'Check it, then publish', out: 'Out of order', live: '' };
const item = m => `<li><button data-do="open" data-id="${m.id}"${m.status === 'reading' ? ' disabled' : ''}>${pic(m)}<span><b>${esc(m.name ?? (m.status === 'failed' ? 'Not recognised' : 'New photo'))}</b><small${m.status === 'failed' ? ' class="bad"' : ''}>${esc(m.status === 'failed' ? m.error : SAYS[m.status] || m.muscles.join(', '))}</small></span></button></li>`;

function draw() {
  if (!S) { main.innerHTML = `<section><h1>Staff sign-in</h1><form data-do="login" class="form"><label>Staff key<input name="key" type="password" autocomplete="current-password" required></label><button class="main">Sign in</button></form></section>`; return; }
  const m = ui.open && S.machines.find(m => m.id === ui.open); if (m) { main.innerHTML = editor(m); roll(); return; }
  ui.open = null; const wait = S.machines.filter(m => !['live', 'out'].includes(m.status)), live = S.machines.filter(m => ['live', 'out'].includes(m.status)).sort((a, b) => a.name.localeCompare(b.name));
  main.innerHTML = `<section><h1>Machines</h1><p class="note">Take one photo of each machine, from the front, with nobody in it. Claude writes the page, you check it, members see it.</p>
    <label class="pick main">Add photos<input id="photos" type="file" accept="image/*" multiple></label><p class="note" id="queue">${queue()}</p>
    ${wait.length ? `<h2>To check</h2><ul class="kit">${wait.map(item).join('')}</ul>` : ''}<h2>On the floor (${live.length})</h2>${live.length ? `<ul class="kit">${live.map(item).join('')}</ul>` : '<p class="note">Nothing published yet. Members can make a plan once there are three machines.</p>'}</section>
    <section><h2>Invite members</h2><p>${S.members} ${S.members === 1 ? 'member has' : 'members have'} joined. Print this for the front desk: scanning it opens the app with the gym code filled in.</p><div class="poster"><p>${esc(S.gym.name)}</p><img alt="QR code that opens the app" src="data:image/svg+xml,${encodeURIComponent(S.qr)}"><p>Gym code <b>${esc(S.code)}</b></p></div><p class="link">${esc(S.link)}</p><div class="stack"><button data-do="print">Print the poster</button><button data-do="code">Change the gym code</button></div></section>
    <section><h2>Class timetable</h2><p class="note">Members see it as a Classes page. Leave it empty if you have no classes.</p><form data-do="classes" class="form"><label>One class per line<textarea name="text" rows="8" placeholder="Mon 06:15 Yoga">${esc(writeClasses(S.classes))}</textarea></label><button>Save the timetable</button></form></section>
    <section><h2>Your look</h2><form data-do="look" class="form"><label>Name<input name="name" maxlength="60" value="${esc(S.gym.name)}" required></label><label>Colour<input name="accent" type="color" value="${esc(S.gym.accent)}"></label><label>Style<select name="style"><option value="clean">Clean: light or dark, like the phone</option><option value="bold"${S.gym.style === 'bold' ? ' selected' : ''}>Bold: always dark, big capitals</option></select></label><label>Logo<input name="logo" type="file" accept="image/*"><small>Optional. It becomes the icon on members’ phones.</small></label><button class="main">Save</button></form></section>
    <section><h2>Claude this month</h2><p>$${S.spent.toFixed(2)} of $${S.budget.toFixed(2)} used.</p></section>`;
}
const queue = () => ui.queue.length ? `Sending ${ui.queue.length} ${ui.queue.length === 1 ? 'photo' : 'photos'}. Keep this page open.` : '';
const lines = a => esc((a ?? []).join('\n'));
const editor = m => `<section class="about"><button class="quiet back" data-do="close">‹ All machines</button>${m.clip ? film(m) : m.photo ? `<img class="big" src="photo/${m.id}" alt="">` : ''}
  ${m.error ? `<p class="bad">${esc(m.error)}</p>` : ''}${m.check ? `<p class="care"><b>Check this:</b> ${esc(m.check)}</p>` : ''}${m.people ? '<p class="care">Someone can be recognised in this photo. Take a new one before members see it.</p>' : ''}
  <form data-do="save" class="form"><label>Name<input name="name" maxlength="60" value="${esc(m.name)}" required></label><label>Kind<select name="kind">${KINDS.map(k => `<option${k === m.kind ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
  <label>Muscles<input name="muscles" value="${esc((m.muscles ?? []).join(', '))}"><small>Separate with commas</small></label><label>Exercises<input name="moves" value="${esc((m.moves ?? []).join(', '))}"><small>Claude builds plans from these. Separate with commas</small></label>
  <label>Set it up<textarea name="setup" rows="4">${lines(m.setup)}</textarea><small>One step per line</small></label><label>Do it<textarea name="how" rows="4">${lines(m.how)}</textarea></label><label>Avoid<textarea name="avoid" rows="3">${lines(m.avoid)}</textarea></label>
  <button class="main" name="status" value="live">${['live', 'out'].includes(m.status) ? 'Save' : 'Publish'}</button></form>
  <div class="stack">${m.status === 'live' ? '<button data-do="status" data-to="out">Mark as out of order</button>' : m.status === 'out' ? '<button data-do="status" data-to="live">It works again</button>' : ''}<label class="pick">${m.clip ? 'Replace the animation' : 'Add an animation'}<input id="clip" type="file" accept="video/mp4"></label>${m.clip ? '<button data-do="unclip">Remove the animation</button>' : '<small>A short MP4 loop, up to 4 MB, without sound</small>'}${m.photo ? '<button data-do="retry">Let Claude read the photo again</button>' : ''}<button class="danger" data-do="remove">Delete</button></div></section>`;

/* ---------- pictures: made smaller here, which also strips the place and time a phone hides in them ---------- */
async function shrink(file, most) {
  let b; try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw { say: `${file.name} isn’t a photo this browser can read.` }; }
  const k = Math.min(1, most / Math.max(b.width, b.height)), c = Object.assign(document.createElement('canvas'), { width: Math.round(b.width * k), height: Math.round(b.height * k) });
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); return c;
}
const blob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no({ say: 'That picture can’t be used.' }), type, q));
async function icon(name, accent, logo) {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), x = c.getContext('2d'); x.fillStyle = logo ? '#ffffff' : accent; x.fillRect(0, 0, 512, 512);
  if (logo) { const l = await shrink(logo, 1024), k = 340 / Math.max(l.width, l.height); x.drawImage(l, 256 - l.width * k / 2, 256 - l.height * k / 2, l.width * k, l.height * k); }
  else { await document.fonts.load('800 230px Archivo'); x.fillStyle = onColour(accent); x.font = '800 230px Archivo, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase(), 256, 270); }
  await call('PUT', logo ? 'logo' : 'icon', await blob(c, 'image/png'));
}
async function sendAll() {
  if (ui.sending) return; ui.sending = true;
  while (ui.queue.length) {
    try { await call('POST', 'machines', await blob(await shrink(ui.queue[0], 1600), 'image/jpeg', .85)); }
    catch (e) {
      if (e.status === 429) { await new Promise(r => setTimeout(r, 4000)); continue; }        // Claude has enough on for now
      toast(e.say ?? 'A photo couldn’t be sent.', true); if (e.status != null) { ui.queue = []; break; }      // the next ones would fail too
    }
    ui.queue.shift(); try { await load(); } catch { /* shown on the next look */ } if (!ui.open) draw(); watch();
  }
  ui.sending = false; const q = $('#queue'); if (q) q.textContent = queue();
}

const split = (v, by) => v.split(by).map(s => s.trim()).filter(Boolean), machine = () => S.machines.find(m => m.id === ui.open);
const again = async say => { ui.open = null; await load(); draw(); watch(); if (say) toast(say); };
wire({
  login: async f => { await call('POST', 'login', { key: f.key.value }); await load(); draw(); watch(); first(); },
  open: b => { ui.at = scrollY; ui.open = +b.dataset.id; draw(); scrollTo(0, 0); }, close: () => { ui.open = null; draw(); scrollTo(0, ui.at ?? 0); },
  save: async f => {
    const v = Object.fromEntries(new FormData(f)), m = machine();
    await call('PUT', 'machines/' + m.id, { name: v.name, kind: v.kind, muscles: split(v.muscles, ','), moves: split(v.moves, ','), setup: split(v.setup, '\n'), how: split(v.how, '\n'), avoid: split(v.avoid, '\n'), people: m.people, status: m.status === 'out' ? 'out' : 'live' });
    await again(['live', 'out'].includes(m.status) ? 'Saved.' : 'Published. Members can see it.'); scrollTo(0, ui.at ?? 0);
  },
  status: async b => { const m = machine(); await call('PUT', 'machines/' + m.id, { ...m, status: b.dataset.to }); await again(b.dataset.to === 'out' ? 'Members now see that it’s out of order.' : 'Back in use.'); },
  retry: async () => { if (machine().name && !confirm('Claude writes the page again and your changes are lost. Members won’t see this machine until you publish it. Go on?')) return; await call('POST', `machines/${ui.open}/retry`); await again(); },
  remove: async () => { if (!confirm('Delete this machine? Plans that use it will say it’s gone.')) return; await call('DELETE', 'machines/' + ui.open); await again('Deleted.'); },
  classes: async f => { await call('PUT', 'classes', { text: f.elements.text.value }); await again('Saved. Members can see it.'); },
  film: filmButton,
  unclip: async () => { await call('DELETE', `machines/${ui.open}/clip`); await load(); draw(); toast('Removed.'); },
  print: () => print(),
  code: async () => { if (!confirm('Posters with the old code stop working. Members who joined stay in. Change it?')) return; await call('POST', 'code'); await again('Changed. Print a new poster.'); },
  look: async f => { const name = f.name.value.trim(), accent = f.accent.value, style = f.elements.style.value, logo = f.logo.files[0]; await call('POST', 'look', { name, accent, style }); await icon(name, accent, logo); $('header span').textContent = name; await again('Saved.'); },
}, e => { if (e?.status !== 401 || !S) return false; S = null; draw(); return true; });
main.addEventListener('change', async e => {
  if (e.target.id !== 'clip') return; const f = e.target.files[0]; if (!f) return; e.target.value = '';
  try { if (f.size > 4e6) throw { say: 'That video is over 4 MB. Make it shorter or smaller.' }; if (f.type !== 'video/mp4') throw { say: 'Choose an MP4 video.' }; toast('Sending…'); await call('PUT', `machines/${ui.open}/clip`, f); await load(); draw(); toast('Members can see it.'); } catch (x) { toast(x?.say ?? 'That video couldn’t be sent.', true); }
});
main.addEventListener('change', e => { if (e.target.id !== 'photos') return; ui.queue.push(...e.target.files); e.target.value = ''; $('#queue').textContent = queue(); sendAll(); });
const first = () => { if (S && !S.icon) icon(S.gym.name, S.gym.accent).catch(() => {}); };      // phones want a drawn icon, so the first visit makes one

paint(document.querySelector('meta[name=theme-color]').content);
try { await load(); draw(); watch(); first(); } catch (e) { toast(e.say, true); }
