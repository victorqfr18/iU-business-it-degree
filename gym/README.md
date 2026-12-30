# Gym log

A phone app for logging lifts and BJJ classes. It opens on the next session with last time's result and today's target filled in, and works without a signal. Install it from Safari: Share, then Add to Home Screen.

There is no training data in this folder. The log stays on the phone; you bring a plan in by pasting a backup.

After any change, run `node tests/run.mjs --stamp` and then `node tests/run.mjs`. Without the new stamp, phones keep the old version.

## Claude

The Claude page answers questions about the log. Without a key it copies the question with the log and opens Claude; with an API key, typed in on the phone, the answers appear in the app. The key is kept on that phone only: never put one in this folder.

`anthropic.js` is the official SDK as one browser file. To update it, with npm:

```
npm i @anthropic-ai/sdk esbuild
echo "export { default, APIError, APIUserAbortError, APIConnectionError, AuthenticationError, PermissionDeniedError, RateLimitError, BadRequestError } from '@anthropic-ai/sdk';" > in.js
npx esbuild in.js --bundle --minify --format=esm --platform=browser --target=safari16 --outfile=anthropic.js
```

## BJJ photos

The step-by-step photos in `bjj/` are cut from the US Army's combatives manual, [TC 3-25.150 (March 2017)](https://armypubs.army.mil/), which is approved for public release with unlimited distribution. The captions are written for this app. The Army has nothing to do with it.

## Food data

- **Everyday foods** are a short list in `foods.js`, with values from USDA FoodData Central, SR Legacy (public domain). USDA counts fibre as part of the carbs. European labels don't, so it is taken off here. The weight of one piece is a typical one.
- **Products** are in `products.txt`: about 62,000 from [Open Food Facts](https://world.openfoodfacts.org), taken from its data export of 28 December 2026. It holds what is sold in Ireland and the UK, and Lidl products from any country. Products with numbers that can't be right, and doubles, are left out. The database and this list are under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). The first lines of `foods.js` and the part "the product list" say what each column is.
- **Everything is on the phone.** Only a barcode that isn't in the list, or a name you choose to search online, goes to Open Food Facts, and nothing else from the log.
- **Your own version wins.** Its users type the products in, so any of them can be corrected. Whatever is logged keeps its own copy of the numbers, and that copy is used the next time.

Barcodes are read on the phone by [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) 3.1.9 (MIT, `zxing/LICENSE.txt`), because Safari has no reader of its own.
