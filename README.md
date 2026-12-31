# Guitar Companion · Surfside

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

## Deployment

- Vercel serves the static export in `out/` over HTTPS.
- To preview the production build locally, run `npm run build` followed by `npm start`.
- Offline caching is enabled in production. Open the installed app online once and confirm `data-offline-ready="true"` on `<main>` before testing offline.
