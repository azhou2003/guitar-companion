# Guitar Companion

A mobile web app with a guitar tuner, metronome, chord reference, and practice notebook. Microphone audio is analyzed on-device and is never recorded, stored, or uploaded.

## Run locally

Requires Node.js 20.9+ and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) or the URL printed by Next.js.

## Checks and tests

```sh
npm run check
npm run build
npx playwright install chromium
npm test
```

Playwright serves the production build on port `3097`. Rebuild after source changes.

- Google Chrome: `CHROME_CHANNEL=chrome npm test` (requires Chrome).
- WebKit: `npx playwright install webkit`, then `WEBKIT=1 npm test`.

### Tuner checks

`npm test -- tests/tuner.spec.ts` exercises the detector directly with quiet tones, noisy plucks, missing fundamentals, changing pitch and silence. It also sweeps D2 to F♯4 in one-cent steps. Auto selects a single standard-tuning string within ±150 cents and leaves the peg unselected in the gaps. Manual keeps the selected target for larger adjustments.

`WEBKIT=1 npm test -- --grep 'live pitch|quiet recorded|Auto selects'` checks the meter and peg selection with an iPhone browser profile. The tests feed Web Audio generated tones and [recorded guitar plucks](tests/fixtures/README.md). A physical phone is still needed to check microphone processing and room acoustics.

## Deployment

- Vercel serves the static export in `out/` over HTTPS.
- To preview the production build locally, run `npm run build` followed by `npm start`.
- Offline caching is enabled in production. Open the installed app online once and confirm `data-offline-ready="true"` on `<main>` before testing offline.
