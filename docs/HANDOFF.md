# Surfside · MVP handoff

Use `REQUIREMENTS.md` for product behavior, privacy, platform support and release checks. Obtain it separately from the project owner. Use this build for the selected visual design and interactions. The two product decisions below supersede the earlier wording in that document.

1. **Chords:** Use **Finger guide** instead of **Show hand**. Remove the hand overlay and its illustration checks from scope. Validate the guide, numbered fingertips, open/muted markers, barre and left-handed mirror in their place.
2. **Tuner:** Keep the area below the headstock free of tuning instructions. Use the meter, moving key, curved arrow and per-string checkmark. Keep the pitch direction accessible to screen readers. If a text cue is needed when winding is unconfirmed, place it inside the meter. Keep the illustrated layout picker beside Auto/Manual.

## Review the prototype

Links assume `npm run dev` on port 3000. The paths also work on another origin. Preview parameters are design fixtures; remove them when live integrations replace them.

| Screen | Review path |
| --- | --- |
| [Tuner](http://localhost:3000/#tuner) | Start tuning. Auto runs through six sample readings; Manual or a peg tap targets one string. The active key rolls about its horizontal shaft. Each finished string stays checked until reselected or stopped. Open the headstock button to compare all three layouts and reverse the demo direction. |
| [Metronome](http://localhost:3000/#metronome) | Tap the signature plate to see the nine choices. Compare the grouping dots, beat lights and clicks in 4/4, 6/8 and 7/8. Try editing the tempo while running. |
| [Chords](http://localhost:3000/#chords) | Tap the chord name to choose a root and quality. The chevrons step through roots. Compare C major with F major, turn on Left-handed, open Finger guide and play a strum. Check chord returns a simulated match. |
| [Practice](http://localhost:3000/#practice) | Tap a handwritten line to edit or remove it. Use two short items, start, switch tabs, reload and wait. Verify that the next item starts only on confirmation and the final item shows completion. |
| [Permission denied](http://localhost:3000/?preview=denied#tuner) | Tap Start tuning or go to Chords and tap Check chord. No browser permission is changed. |
| [Chord mismatch](http://localhost:3000/?preview=mismatch#chords) | Tap Check chord to see the retry state. |
| [Offline-ready placement](http://localhost:3000/?preview=offline#practice) | Visual preview only. The production indicator must depend on a complete, usable cache. |

## Where to work

| File | Role |
| --- | --- |
| `app/page.tsx` | Tool bar and URL fragments. The active tool mounts on selection. Practice stays mounted across tabs to own the compact session controls. |
| `app/tools.tsx` | Dialogs, selection controls, simulated tuner, Web Audio examples, fretboard, routine editor and countdown. Extract each device integration behind its own hook as you replace the simulations. |
| `app/art.tsx` | Headstock coordinates, projected key and arrow, meter and metronome SVG. Keep the drawing inputs separate from audio analysis. |
| `app/style.css` | Surfside materials, safe areas, sizing and motion. `main` provides the container width for `cqw` sizing. |
| `app/layout.tsx`, `app/icon.svg`, `app/apple-icon.png`, `public/` | Local fonts, icon artwork, PNG exports at 180/192/512 px and three local material textures. The icons are ready for manifest integration. |
| `tests/surfside.spec.ts`, `docs/screens/` | Browser smoke tests and four 390 × 844 reference captures. Update the simulation-specific tests when connecting live input. |

### Design details

- **Materials:** Seafoam `#4d9e93` with `grain.webp`, dark teal trim `#30786f`, cream `#fff1cb`, coral control gradient `#fb7653` → `#c63826`. Use `red.webp` for the headstock and `ebony.webp` for the fretboard.
- **Type:** Lobster for titles and primary actions, DM Sans for controls, Caveat for ink on the ruled notebook. Use the installed Fontsource packages so the app has no remote font dependency.
- **States:** Keep checkmarks, labels and numbered beats alongside color changes. Reduced motion preserves a static turn cue and the beat indicators. Keep the miniature tool illustrations, pressed tab treatment and instrument-specific controls.
- **Saved data:** `tuner2`, `demoWinding2`, `demoDirection2`, `items2` and `session2` preserve the selected mock’s browser data. `surfside:left` stores handedness. A routine item is `{name, s}` in seconds; the session is `{index, end}` with an absolute end time in milliseconds, or `null`. The prototype seeds a sample routine. Do not migrate demo winding preferences into a confirmed live calibration.

## Production work and release gates

1. **Microphone lifecycle:** Replace timed samples and canned chord responses. Handle permission, unavailable input, silence, unstable readings and cleanup on stop, tab change and backgrounding. Keep all analysis on device. The prototype never opens an audio input.
2. **Direction and accuracy:** The demo assumes a winding so motion is easy to review. Require a confirmed match before showing live directional cues. Validate gearing, winding, direction, pitch tolerance and ambiguous input on actual guitars. A headstock outline alone cannot determine how the key turns.
3. **Audio and chord data:** Check click timing and accents during tempo changes on both phone platforms. The example scheduler restarts its beat sequence when tempo changes. Verify all 24 fingerings and strums with a guitarist. Test microphone recognition against alternate voicings, wrong chords and background noise.
4. **Practice and persistence:** Exercise expired sessions, foreground return, long item names and unavailable or corrupt storage. Decide whether to ship the sample routine. Keep the end timestamp authoritative and protect saved routines during upgrades.
5. **PWA and delivery:** Add the manifest, service worker, versioned cache and real readiness check. Include app assets, local fonts and any on-device model. Deploy over HTTPS and complete the separate document’s device checks in Safari/iPhone and Chrome/Android, both browser and installed, including airplane mode.

The automated tests cover browser interactions and responsive layouts. They cannot verify physical direction, microphone accuracy, device audio latency or installed offline operation.
