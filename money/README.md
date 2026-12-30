# Money

A phone app for what you spend and what you're subscribed to. Tap Add, type the amount, tap a category: done. Subscriptions count by themselves on the day they renew. It works without a signal. Install it from Safari: Share, then Add to Home Screen, and start logging there. Safari and the Home Screen app don't share what you log.

There is no money data in this folder, and there never should be: it's public. Everything stays on the phone, and the page isn't even allowed to connect anywhere. The way to another phone is a backup file, from History.

After any change, run `node tests/run.mjs --stamp` and then `node tests/run.mjs`. Without the new stamp, phones keep the old version. `NODE_PATH=$(npm root -g) node tests/e2e.cjs` checks every screen, with Playwright.

## How it counts

- **Money** is whole cents, and dates are text like `2027-01-31`. The rules are in `logic.js`, with no clock and no page in it.
- **A payment is written down when it comes due**, with the price of that moment, under the name `subscription@date`. The next date then moves on. So opening the app often, or not for months, counts each one once, and a new price never changes a past month.
- **The day is kept apart from the next date.** Paid on the 31st gives 28 February, then 31 March again. 29 February gives 28 February until the next leap year.
- **A year** is 12 months or 52 weeks. A month is a twelfth of it.
- **A free trial** isn't in the totals until the day it ends. That day the first payment counts.
- **Restoring** replaces everything on the phone. A file with anything odd in it is refused.

## The calendar

Safari opens a calendar file, an app on the Home Screen doesn't. So Add to calendar opens `calendar.html` in Safari, with the event in the part of the link after `#`, which is never sent to the website. The reminder is at 9:00, 2 days before each payment.
