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
