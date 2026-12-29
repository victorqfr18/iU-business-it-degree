# Gym apps, as a service

One server runs a separate app for every gym you sell to, each with the gym's name, colour and logo.

1. **You** add a gym at `/admin` and hand over its staff key.
2. **Staff** photograph their machines at `/g/<gym>/staff`. Claude names each one and writes how to set it up and use it. Nothing shows until staff publish it.
3. **Members** scan the poster, say what they want, and Claude writes a plan that uses only that gym's machines. The app logs their sets, says when to add weight, and works offline.

Your own Gym log in `../gym` is separate and hasn't changed.

## Try it

Needs Node 22.13 or newer.

```
npm install
npm run demo
```

This opens two gyms, each with a member two weeks in, and prints the addresses and codes. Harbour Gym is made up and uses the clean style. The TBB concept shows the bold style: it isn't made or approved by TBB, and its machine list is a guess. The colour and class timetable come from tbb.ie. So don't put it online under their name without asking them. Nothing is kept. Photos and new plans need `ANTHROPIC_API_KEY` to be set.

`npm test` runs the checks. They never call Claude, so they cost nothing.

## Run it for real

Any host that runs Node and has a disk that survives restarts, with HTTPS in front. Run one copy only: the data is one SQLite file. `npm start` with:

| Setting | |
|---|---|
| `ADMIN_KEY` | Your secret for `/admin`, 16 characters or more. Required |
| `ANTHROPIC_API_KEY` | From the Claude Console. Without it, photos and plans are off |
| `PUBLIC_URL` | Such as `https://yourname.app`. Used for the posters and to secure sign-ins |
| `TRUST_PROXY` | `1` if the host puts a proxy in front, as most do. Without it, all visitors share one limit on wrong codes |
| `DATA_DIR` | Where the data goes. Default `data`. Back this folder up |
| `CONTACT_EMAIL` | Shows the "Ask for a demo" button on the front page |
| `CLAUDE_MODEL` | Default `claude-opus-5-6`. `claude-sonnet-5-6` costs half as much |

Never put a key in this folder: the repository is not the place for secrets.

## Machine animations

A machine can have a short MP4 loop, up to 4 MB, added on its staff page. Members see it move on the machine's page, and the ones in their plan also play offline.

`models/lat_pulldown.py` is the first one: a 3D model rendered with Blender, with the working muscles in the gym's colour. To make it for another gym, change the colour (add `--light` for a pale background), then make the video:

```
python3.13 -m venv blender && blender/bin/pip install bpy==5.3.1 numpy scikit-image
blender/bin/python models/lat_pulldown.py frames --size 800 --samples 32 --frames 48 --accent '#1551a4'
sh models/loop.sh frames media/lat-pulldown-name
```

Rendering takes about half an hour on four processor cores. The model is our own and copies no manufacturer's machine or logo.

## What Claude costs

You pay for Claude, so set your price above it. `/admin` shows each gym's real spending, and Claude stops for a gym that reaches its monthly cap ($25 unless you change it). Each member gets four plans a month.

At current prices a photo should cost roughly $0.03 and a plan $0.10 to $0.15. Those are estimates from token counts, not measurements: check them on `/admin` after the first gym.

## Before the first paying gym

- **Privacy.** Members can enter injuries, which is health data under GDPR. The app asks for consent, leaves names out of what it sends to Claude, and lets members delete everything. You still need a privacy policy, a data processing agreement with each gym, and Anthropic's terms for your account. The default model keeps requests for 30 days. Get this checked.
- **Liability.** Plans are written by an AI. The app says so and tells people to stop if something hurts. Ask an insurer what else you need.
- **Billing** isn't built. Invoice the first gyms by hand, and pause one at `/admin` if it doesn't pay.
