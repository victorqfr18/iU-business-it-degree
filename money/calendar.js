// Opened in Safari from the app, because only Safari hands an event to the iPhone's calendar. The event is in the link after #
import * as L from './logic.js';
const main = document.querySelector('main'), esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), s = L.unpack(location.hash.slice(1)), now = L.iso(new Date());
if (!s) main.innerHTML = '<h1>Nothing to add</h1><p>Open a subscription in the Money app and tap Add to calendar.</p>';
else {
  const file = new Blob([L.ics(s, new Date().toISOString().replace(/[-:]|\.\d+/g, ''))], { type: 'text/calendar;charset=utf-8' }), remind = L.plus(s.next, -2);
  main.innerHTML = `<h1>${esc(L.eventName(s))}</h1><p>${s.trial ? 'On' : 'Next on'} ${L.show(s.next, now)}${s.trial ? '' : `, then ${{ week: 'every week', month: 'every month', year: 'every year' }[s.every]}`}.<br>${remind >= now ? `Your iPhone reminds you on ${L.show(remind, now)} at 9:00.` : s.trial ? 'That’s less than 2 days away, so there’s no time left for a reminder.' : 'This one is too close for a reminder. It starts with the next one.'}</p>
    <a class="main" id="get" href="${URL.createObjectURL(file)}" download="reminder.ics">Add to calendar</a>
    <p class="note">Tap Allow if Safari asks, then Add. After that, go back to the Money app.${s.trial ? '' : ' If you cancel this subscription, delete the event from your calendar too.'}</p>`;
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
