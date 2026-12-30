# Topset

A gym log for one person, built as a competitor to [Gym log](../gym/). No build step, no framework, no account: plain files that run in the browser and keep working without a signal.

It is at https://victorqfr18.github.io/iU-business-it-degree/topset/ and is published from `main`.

## What it does

- **Train.** One set at a time. Last time's result, today's target and the reps that would be a record are on screen before the set, and the bar, stack or dumbbell is drawn with the weight on it. Warm-up sets, rest and hold timers, swaps for a taken machine, a pain check, other gyms, short, easy and deload sessions.
- **Food.** Carbs, fat, protein and fibre, each against a target if you set one. Type a food, scan a barcode, or add something you had before with one tap.
- **Progress.** This week as a bar that fills with a plate for every session, class and weigh-in. Strength per exercise, records, sets per muscle, body weight with a goal.
- **Plan.** Start from a ready plan, paste one as text, or build it. Miss a day and the plan moves along.
- **Coach.** Claude reads the log and answers. Its targets, logs and plans can be saved with a tap; nothing changes before that.

Settings brings in a backup from Topset or Gym log, or a CSV export from Strong or Hevy, and saves the log as a backup or a spreadsheet. Weights are in kilos.

## How a target is chosen

Every exercise has a range of reps. When all sets reach the top of it, the weight goes up one step and the reps start again at the bottom. Otherwise the weight stays and the reps go up by one. A machine is compared only with itself, and each gym keeps its own machines. After a painful set or a long break the weight goes down. All of it is in `logic.js`, without any page around it.

## Where food numbers come from

- **Everyday foods** are a short list in `foods.js`, with values from USDA FoodData Central, SR Legacy (public domain). USDA counts fibre as part of the carbs. European labels don't, so it is taken off here. The weight of one piece is a typical one.
- **Products** come from [Open Food Facts](https://world.openfoodfacts.org), under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). Its users type them in, so the app warns about numbers that can't be right, and any of them can be corrected. A barcode or the words you search for go there, and nothing else from the log. Name search only runs when asked, because the site allows few searches a minute.
- **Your own version wins.** Whatever is logged keeps its own copy of the numbers. That copy is used the next time, also without a signal.

Barcodes are read on the phone by [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) 3.1.9 (MIT, `zxing/LICENSE.txt`), because Safari has no reader of its own.

## Claude

Three ways, picked automatically:

1. **Copy and paste.** Free with any Claude account. The question and the log are copied, and the answer is pasted back.
2. **Your own API key**, typed into Settings on the phone. It stays there and goes only to `api.anthropic.com`. It is paid by use: a question costs a few cents. The model it uses needs an account with 30-day data retention.
3. **As a page on claude.ai**, where Claude is built in.

**This repository is public.** Never put a key, a backup or a training log in it.

## Files

| File | What's in it |
| --- | --- |
| `logic.js` | Dates, targets, records, plates, volume, trends. Its first lines describe the saved data |
| `moves.js` | The exercise library and the ready plans |
| `text.js`, `import.js` | Reading and writing plans, sets, answers, backups and CSV |
| `store.js` | Saving on the phone, or in the page's database on claude.ai. Undo |
| `state.js` | What every screen shares |
| `foods.js` | The list of everyday foods, adding up, searching, the product database |
| `train.js`, `food.js`, `progress.js`, `plan.js`, `coach.js`, `settings.js` | One screen each, with its sheets and buttons |
| `draw.js` | The bar, the stack, the charts |
| `app.js`, `app.css`, `index.html` | The page, timers, sorting, sheets |
| `sw.js` | Offline |

The official Anthropic SDK is shared with Gym log: `../gym/anthropic.js`.

## After a change

```bash
node topset/tests/stamp.mjs --write
```

```bash
node --test topset/tests/unit.mjs
```

```bash
NODE_PATH=$(npm root -g) node topset/tests/e2e.cjs
```

The browser tests also run in parts, next to each other: add `1/3`, `2/3` or `3/3`. A word runs only the tests with that word in the name.

The stamp matters: phones keep the old version until the stamp in `sw.js` changes. The browser tests need Playwright.

`node topset/tests/page.mjs <folder>` writes the files for a page on claude.ai, without the parts such a page can't have.

Fonts: Barlow and Barlow Condensed, under the SIL Open Font License (`fonts/LICENSE.txt`).
