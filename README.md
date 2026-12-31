# Guitar Companion · Surfside

A mobile guitar tuner, metronome, chord reference, and practice notebook. The [developer handoff](docs/HANDOFF.md) and screenshots record the approved prototype design. `REQUIREMENTS.md` is supplied separately and intentionally excluded from Git.

| Tuner | Metronome | Chords | Practice |
| --- | --- | --- | --- |
| [![Tuner](docs/screens/tuner.jpg)](docs/screens/tuner.jpg) | [![Metronome](docs/screens/metronome.jpg)](docs/screens/metronome.jpg) | [![Chords](docs/screens/chords.jpg)](docs/screens/chords.jpg) | [![Practice](docs/screens/practice.jpg)](docs/screens/practice.jpg) |

## Run locally

Use Node.js 20.9+ and npm. From the project root:

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) or the URL printed by Next.js. The bottom bar switches tools. On desktop the app sits inside a phone-sized frame. On phones it fills the viewport.

Tuning and chord checks request the microphone when started. The app analyses audio on the device without recording, storing or uploading it. Practice includes the sample routine on a fresh start; existing routines and sessions keep their original storage keys.

## Install and deploy

The Vercel configuration builds and serves the static `out/` directory over HTTPS. To test the same production output locally, run `npm run build` and then `npm start`. Offline caching is enabled in the production build. On the phone, use Safari’s **Add to Home Screen** or Chrome’s **Install app** / **Add to Home screen**. Open the installed app online once so it can download its offline files. For release checks, inspect `<main data-offline-ready="true">` before going offline.

## Verify

```sh
npm run check
npm run build
npx playwright install chromium
npm test
```

The tests serve the production build on port 3097. With Google Chrome installed, use `CHROME_CHANNEL=chrome npm test`. For the WebKit run, use `npx playwright install webkit` and `WEBKIT=1 npm test`. Rebuild after source changes.

The browser suite covers phone layouts, microphone state and analysis with controlled input, tempo and accents, chord fingerings, practice restoration, and a production-cache offline relaunch. Before releasing, run the device checks in `REQUIREMENTS.md` on the Vercel deployment: iPhone/Safari and Android/Chrome, in the browser and installed. Use real guitars to confirm both turn directions for each supported layout and winding, the ±5-cent threshold, playable fingerings, and recognition with alternate voicings and room noise. Verify audible timing and the pendulum on both phones, then repeat all four tools from the Home Screen in airplane mode. Use the handoff’s **Finger guide** and meter-cue checks in place of the original hand overlay and tuner instruction checks.
