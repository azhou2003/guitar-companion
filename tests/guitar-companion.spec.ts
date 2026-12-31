import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

declare global {
  interface Window {
    playIntoMic: (notes: number[], cents?: number) => Promise<void>;
    pluckIntoMic: (wav: string, cents: number) => Promise<void>;
    micTracks: MediaStreamTrack[];
    clicks: { at: number; hz: number }[];
  }
}

// Feed the real Web Audio analyser a deterministic guitar-like signal. Only
// the input device is replaced; permission and signal results aren't fixtures
// in the application.
async function wireMicrophone(page: Page) {
  await page.addInitScript(() => {
    let context: AudioContext;
    let destination: MediaStreamAudioDestinationNode;
    let voices: AudioScheduledSourceNode[] = [];
    window.micTracks = [];
    MediaDevices.prototype.getUserMedia = async () => {
      context ??= new AudioContext();
      destination ??= context.createMediaStreamDestination();
      await context.resume();
      const stream = destination.stream.clone();
      window.micTracks.push(...stream.getTracks());
      return stream;
    };
    window.playIntoMic = async (notes, cents = 0) => {
      await context.resume();
      voices.forEach((voice) => voice.stop());
      voices = [];
      notes.forEach((note, string) => {
        const at = context.currentTime + string * 0.018;
        [1, 2, 3, 4, 5].forEach((partial) => {
          const voice = context.createOscillator();
          const level = context.createGain();
          voice.frequency.value =
            partial * 440 * 2 ** ((note + cents / 100 - 69) / 12);
          level.gain.setValueAtTime(0.16 / partial ** 1.45, at);
          level.gain.exponentialRampToValueAtTime(0.004 / partial, at + 2.5);
          voice.connect(level).connect(destination);
          voice.start(at);
          voices.push(voice);
        });
      });
    };
    window.pluckIntoMic = async (wav, cents) => {
      await context.resume();
      const source = context.createBufferSource();
      const bytes = Uint8Array.from(atob(wav), (c) => c.charCodeAt(0));
      source.buffer = await context.decodeAudioData(bytes.buffer);
      source.playbackRate.value = 2 ** (cents / 1200);
      // Simulate a quiet capture path with bass roll-off.
      const level = context.createGain();
      const peak = source.buffer
        .getChannelData(0)
        .reduce((max, value) => Math.max(max, Math.abs(value)), 0);
      level.gain.value = 0.005 / peak;
      const filter = context.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 180;
      source.connect(level).connect(filter).connect(destination);
      voices.forEach((voice) => voice.stop());
      voices = [source];
      source.start();
    };
  });
}

test("the browser landing page offers install instructions and opens the tools", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Guitar Companion." }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Install the app" }).click();
  await expect(page).toHaveURL(/#install$/);
  await expect(
    page.getByRole("heading", { name: "iPhone & iPad" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Android" })).toBeVisible();
  await page.getByRole("link", { name: "Try in browser" }).click();
  await expect(page.getByRole("heading", { name: "Tuner" })).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Guitar Companion." }),
  ).toBeVisible();
});

for (const [width, height] of [
  [320, 568],
  [393, 852],
  [430, 932],
]) {
  test(`phone layout at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/#tuner");
    await page.evaluate(() => document.fonts.ready);
    for (const view of ["Tuner", "Metronome", "Chords", "Practice"]) {
      await page.locator("footer").getByText(view).click();
      await expect(page.locator("h1")).toHaveText(view);
      await expect(page.locator("footer")).toBeInViewport({ ratio: 0.99 });
      await expect(page.locator(".screen .primary")).toBeInViewport({
        ratio: 0.99,
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    }
  });
}

for (const { width, height, top, bottom, side } of [
  { width: 320, height: 568, top: 20, bottom: 0, side: 0 },
  { width: 393, height: 852, top: 59, bottom: 34, side: 0 },
  { width: 440, height: 956, top: 62, bottom: 34, side: 0 },
  { width: 600, height: 900, top: 24, bottom: 24, side: 0 },
  { width: 375, height: 500, top: 59, bottom: 34, side: 0 },
  { width: 852, height: 393, top: 0, bottom: 21, side: 59 },
]) {
  test(`installed app fills the viewport at ${width} × ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "standalone", { value: true }),
    );
    await page.goto("/");
    await expect(
      page.locator('meta[name="apple-mobile-web-app-status-bar-style"]'),
    ).toHaveAttribute("content", "black-translucent");
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
      "content",
      /viewport-fit=cover/,
    );
    await expect(page.locator("html")).toHaveAttribute("data-standalone", "");
    expect(
      await page.evaluate(() => ({
        viewport: window.innerHeight,
        html: document.documentElement.getBoundingClientRect().height,
        body: document.body.getBoundingClientRect().height,
      })),
    ).toEqual({ viewport: height, html: height, body: height });
    // Desktop browser emulation does not supply hardware safe-area insets.
    await page.addStyleTag({
      content: `article { --top: ${top}px; --bottom: ${bottom}px;
        --left: ${side}px; --right: ${side}px; }`,
    });

    const title = page.locator("h1");
    const footer = page.locator("footer");
    await expect(title).toHaveCSS("padding-top", `${top}px`);
    await expect(footer.locator("button").first()).toHaveCSS(
      "padding-bottom",
      `${bottom}px`,
    );
    expect(await title.boundingBox()).toMatchObject({ x: 0, y: 0, width });
    const tabs = await footer.boundingBox();
    expect(tabs).toMatchObject({ x: 0, width });
    expect(tabs!.y + tabs!.height).toBe(height);
    const firstTab = await footer
      .getByRole("button", { name: "Tuner" })
      .boundingBox();
    const lastTab = await footer
      .getByRole("button", { name: "Practice" })
      .boundingBox();
    expect(firstTab!.x).toBeGreaterThanOrEqual(side);
    expect(lastTab!.x + lastTab!.width).toBeLessThanOrEqual(width - side);
    expect(lastTab!.y + lastTab!.height).toBe(height);
    for (const tab of await footer.getByRole("button").all()) {
      const labelBottom = await tab.evaluate((button) => {
        const range = document.createRange();
        range.selectNodeContents(button.lastChild!);
        return range.getBoundingClientRect().bottom;
      });
      expect(labelBottom).toBeLessThanOrEqual(height - bottom);
    }

    const screen = page.locator(".screen");
    const headerBottom = (await title.boundingBox())!.height;
    for (const view of ["Tuner", "Metronome", "Chords", "Practice"]) {
      await footer.getByRole("button", { name: view }).click();
      await expect(title).toHaveText(view);
      for (const control of await screen
        .locator("button, input")
        .filter({ visible: true })
        .all()) {
        await expect(control).toBeInViewport({ ratio: 0.99 });
        const bounds = (await control.boundingBox())!;
        expect(bounds.y).toBeGreaterThanOrEqual(headerBottom);
        expect(bounds.y + bounds.height).toBeLessThanOrEqual(tabs!.y);
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight),
      ).toBe(height);
    }
    for (const [view, button, dialog] of [
      ["Tuner", /Headstock:/, "Headstock"],
      ["Metronome", /Time signature:/, "Time signature"],
      ["Chords", "Finger guide", "Finger guide"],
      ["Practice", "Add item", "Add item"],
    ] as const) {
      await footer.getByRole("button", { name: view }).click();
      await expect(title).toHaveText(view);
      await page.getByRole("button", { name: button }).click();
      const panel = page.getByRole("dialog", { name: dialog });
      for (const control of await panel.locator("button, input").all()) {
        await expect(control).toBeInViewport({ ratio: 0.99 });
      }
      await panel.getByRole("button", { name: `Close ${dialog}` }).click();
    }
    await page.getByRole("button", { name: "Start practice" }).click();
    await expect(
      page.getByRole("button", { name: "End practice" }),
    ).toBeInViewport({ ratio: 0.99 });
  });
}

test("tabs stay flush after rotation and viewport resizing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/?app");
  const selected = page.locator('footer button[aria-pressed="true"]');
  await expect(selected).toBeVisible();
  for (const [width, height] of [
    [852, 393],
    [393, 805],
    [393, 852],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(async () => {
        const tab = (await selected.boundingBox())!;
        return tab.y + tab.height;
      })
      .toBe(height);
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBe(height);
  }
});

test("only the routine list scrolls when it contains many exercises", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => {
    const items = Array.from({ length: 20 }, (_, index) => ({
      name: `Exercise ${index + 1}`,
      s: 60,
    }));
    localStorage.setItem("items2", JSON.stringify(items));
  });
  await page.goto("/#practice");
  const lastExercise = page.getByRole("button", { name: /Exercise 20/ });
  await expect(lastExercise).not.toBeInViewport();
  await lastExercise.scrollIntoViewIfNeeded();
  await expect(lastExercise).toBeInViewport({ ratio: 0.99 });
  await expect(
    page.getByRole("button", { name: "Start practice" }),
  ).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator("footer")).toBeInViewport({ ratio: 0.99 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("live pitch tracks all six strings, shows peg direction and releases the microphone", async ({
  page,
}) => {
  await wireMicrophone(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#tuner");
  await page.evaluate(() => localStorage.setItem("demoWinding2", "true"));
  await expect(
    page.getByRole("button", { name: "Headstock settings" }),
  ).toHaveCount(0);
  await page.locator(".pick-shape").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Six inline", exact: true }).click();
  await expect(page.locator(".object .head > g").first()).not.toHaveAttribute(
    "transform",
    "translate(320) scale(-1 1)",
  );
  await dialog.getByRole("button", { name: "Reverse", exact: true }).click();
  await dialog.getByText("Done").click();
  await page.reload();
  await expect(page.locator(".pick-shape")).toContainText("Reverse");
  await page.getByText("Start tuning").click();
  const meter = page.locator(".meter");
  await expect.poll(() => page.evaluate(() => window.micTracks.length)).toBe(1);
  await expect(meter).toHaveAttribute("aria-label", "—");
  await expect(page.getByText("Pluck a string")).toHaveCount(0);
  await page.evaluate(() => window.playIntoMic([40], -20));
  await expect(page.locator(".meter")).toHaveAttribute(
    "aria-label",
    /E₂, −20 cents, Raise pitch/,
  );
  await expect(page.locator(".object [stroke-dashoffset]")).toHaveAttribute(
    "stroke-dashoffset",
    "0",
  );
  await expect(page.locator(".meter")).toHaveAttribute(
    "aria-label",
    /top edge away/,
  );
  await page.evaluate(() => window.playIntoMic([]));
  await expect(meter).toHaveAttribute(
    "aria-label",
    "E₂, −20 cents, last reading",
  );
  await expect(page.locator(".object [stroke-dashoffset]")).toHaveCount(0);
  await page.evaluate(() => window.playIntoMic([40], 20));
  await expect(page.locator(".meter")).toHaveAttribute(
    "aria-label",
    /Lower pitch, top edge toward/,
  );
  await page.locator(".pick-shape").click();
  await dialog.getByRole("switch", { name: "Reverse direction" }).click();
  await dialog.getByText("Done").click();
  await expect(meter).toHaveAttribute(
    "aria-label",
    /Lower pitch, top edge away/,
  );
  await page.evaluate(() => window.playIntoMic([40], -6));
  await expect(page.locator(".meter")).toHaveAttribute(
    "aria-label",
    /−6 cents, Raise pitch/,
  );
  await page.evaluate(() => window.playIntoMic([40], 4));
  await expect(page.locator(".meter")).toHaveAttribute(
    "aria-label",
    /\+4 cents, In tune/,
  );
  await expect(page.locator(".object [stroke-dashoffset]")).toHaveCount(0);
  await page.evaluate(() => window.playIntoMic([40], -100));
  await expect(meter).toHaveAttribute("aria-label", /−100 cents, Raise pitch/);
  await expect(page.getByRole("button", { name: /^E₂,/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.evaluate(() => window.playIntoMic([42]));
  await expect(meter).toHaveAttribute("aria-label", "F♯₂");
  await expect(page.locator(".object [aria-pressed=true]")).toHaveCount(0);
  await expect(page.getByText("Try Manual")).toHaveCount(0);
  await page.evaluate(() => window.playIntoMic([80]));
  await expect(meter).toHaveAttribute("aria-label", "—");
  await expect(page.getByText("Hold one note")).toHaveCount(0);
  for (const [midi, note] of [
    [40, "E₂"],
    [45, "A₂"],
    [50, "D₃"],
    [55, "G₃"],
    [59, "B₃"],
    [64, "E₄"],
  ] as const) {
    await page.evaluate((midi) => window.playIntoMic([midi]), midi);
    await expect(
      page.getByRole("button", { name: `${note}, in tune` }),
    ).toHaveAttribute("aria-pressed", "true");
  }
  const finish = page.getByText("All six strings in tune!");
  await expect(finish).toBeVisible();
  await expect(meter).toHaveAttribute("aria-label", /E₄, .*In tune/);
  await page.evaluate(() => window.playIntoMic([]));
  await expect(meter).toHaveAttribute("aria-label", "—");
  await expect(finish).toBeHidden();
  await expect(page.locator(".tuned-check")).toHaveCount(6);
  await page.locator(".object").getByText("A₂", { exact: true }).click();
  await page.evaluate(() => window.playIntoMic([46]));
  await expect(page.locator(".meter")).toHaveAttribute(
    "aria-label",
    /B♭₂, target A₂, \+100 cents, Lower pitch/,
  );
  await expect(
    page.getByRole("button", { name: /A₂, top edge/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => window.playIntoMic([]));
  await expect(meter).toHaveAttribute(
    "aria-label",
    "B♭₂, target A₂, +100 cents, last reading",
  );
  await expect(page.locator(".object [stroke-dashoffset]")).toHaveCount(0);
  await page.locator(".object").getByText("D₃", { exact: true }).click();
  await expect(meter).toHaveAttribute("aria-label", "D₃, target D₃");
  await page.getByText("Stop tuning").click();
  await expect
    .poll(() => page.evaluate(() => window.micTracks[0].readyState))
    .toBe("ended");
  await page.getByText("Start tuning").click();
  await expect.poll(() => page.evaluate(() => window.micTracks.length)).toBe(2);
  await page.locator("footer").getByText("Chords").click();
  await expect
    .poll(() => page.evaluate(() => window.micTracks[1].readyState))
    .toBe("ended");
  await page.locator("footer").getByText("Tuner").click();
  await page.getByText("Start tuning").click();
  await expect.poll(() => page.evaluate(() => window.micTracks.length)).toBe(3);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect
    .poll(() => page.evaluate(() => window.micTracks[2].readyState))
    .toBe("ended");
});

test("Auto selects one peg at both edges of each range and clears it between strings", async ({
  page,
}) => {
  await wireMicrophone(page);
  await page.goto("/#tuner");
  await page.getByText("Start tuning").click();
  await expect.poll(() => page.evaluate(() => window.micTracks.length)).toBe(1);
  const active = page.locator(".object [aria-pressed=true]");
  const meter = page.locator(".meter");
  for (const [midi, note] of [
    [40, "E₂"],
    [45, "A₂"],
    [50, "D₃"],
    [55, "G₃"],
    [59, "B₃"],
    [64, "E₄"],
  ] as const) {
    for (const cents of [-149, 149, 160]) {
      await page.evaluate(
        ({ midi, cents }) => window.playIntoMic([midi], cents),
        {
          midi,
          cents,
        },
      );
      if (cents === 160) {
        // A real detected note, but no cents, direction or selected peg.
        await expect(meter).toHaveAttribute("aria-label", /^[A-G][♯♭]?[₂₃₄]$/);
        await expect(active).toHaveCount(0);
      } else {
        await expect(meter).toHaveAttribute(
          "aria-label",
          cents < 0 ? /−149 cents, Raise pitch/ : /\+149 cents, Lower pitch/,
        );
        await expect(active).toHaveCount(1);
        await expect(active).toHaveAttribute(
          "aria-label",
          new RegExp(`^${note}`),
        );
      }
    }
  }
});

test("quiet recorded guitar plucks select the correct peg and tuning direction", async ({
  page,
}) => {
  await wireMicrophone(page);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "standalone", { value: true }),
  );
  await page.goto("/");
  await page.getByText("Start tuning").click();
  await expect.poll(() => page.evaluate(() => window.micTracks.length)).toBe(1);
  for (const [index, file] of ["E2", "A2", "D3", "G3", "B3", "E4"].entries()) {
    const note = ["E₂", "A₂", "D₃", "G₃", "B₃", "E₄"][index];
    const wav = await readFile(`tests/fixtures/${file}.wav`, "base64");
    const cents = index % 2 ? 25 : -25;
    await page.evaluate(({ wav, cents }) => window.pluckIntoMic(wav, cents), {
      wav,
      cents,
    });
    await expect(page.locator(".meter")).toHaveAttribute(
      "aria-label",
      new RegExp(
        `^${note}, ${cents < 0 ? "−\\d+ cents, Raise" : "\\+\\d+ cents, Lower"} pitch`,
      ),
      { timeout: 1100 },
    );
    await expect(page.locator(".object [aria-pressed=true]")).toHaveAttribute(
      "aria-label",
      new RegExp(`^${note}`),
    );
  }
  await expect(page.locator(".meter")).toHaveAttribute(
    "aria-label",
    /^E₄, \+\d+ cents, last reading$/,
  );
});

test("tempo controls, meter groups and leaving playback", async ({ page }) => {
  await page.addInitScript(() => {
    window.clicks = [];
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (at = 0) {
      window.clicks.push({ at, hz: this.frequency.value });
      return start.call(this, at);
    };
  });
  await page.goto("/#metronome");
  await page.getByLabel("Increase tempo").click();
  await expect(page.getByLabel("BPM slider")).toHaveValue("81");
  await page.getByLabel("Tempo", { exact: true }).fill("120");
  await expect(page.getByLabel("BPM slider")).toHaveValue("120");
  const start = page.getByRole("button", { name: "Start", exact: true });
  await start.click();
  await expect(page.locator(".beats .lit")).toHaveCount(1);
  await expect
    .poll(() => page.evaluate(() => window.clicks.length))
    .toBeGreaterThanOrEqual(3);
  const quarter = await page.evaluate(() => window.clicks.slice(0, 3));
  expect(quarter.map((click) => click.hz)).toEqual([1500, 870, 870]);
  expect(quarter[1].at - quarter[0].at).toBeCloseTo(0.5, 3);

  await page.getByLabel("BPM slider").fill("180");
  await expect(page.getByLabel("Tempo", { exact: true })).toHaveValue("180");
  // At 180 BPM the first click of the new bar must still follow beat 4.
  await expect
    .poll(() => page.evaluate(() => window.clicks.length))
    .toBeGreaterThanOrEqual(6);
  const faster = await page.evaluate(() => window.clicks.slice(3, 6));
  expect(faster.map((click) => click.hz)).toEqual([870, 1500, 870]);
  expect(faster[2].at - faster[1].at).toBeCloseTo(1 / 3, 3);

  await page.locator(".signature").click();
  await expect(page.getByText(/Large dots mark/)).toHaveCount(0);
  await page.getByText("6/8").click();
  await expect(page.locator(".beats b")).toHaveCount(2);
  const compoundStart = await page.evaluate(() => window.clicks.length);
  await expect
    .poll(() =>
      page.evaluate(
        (from) =>
          window.clicks.slice(from).filter((click) => click.hz === 620).length,
        compoundStart,
      ),
    )
    .toBeGreaterThanOrEqual(2);
  const subdivisions = await page.evaluate(
    (from) => window.clicks.slice(from).filter((click) => click.hz === 620),
    compoundStart,
  );
  expect(subdivisions[1].at - subdivisions[0].at).toBeCloseTo(1 / 9, 3);

  await page.locator(".signature").click();
  await page.getByText("7/8").click();
  await expect(page.locator(".beats b")).toHaveCount(7);
  const groupStart = await page.evaluate(() => window.clicks.length);
  await expect
    .poll(() =>
      page.evaluate(
        (from) =>
          window.clicks.slice(from).filter((click) => click.hz === 1150).length,
        groupStart,
      ),
    )
    .toBeGreaterThanOrEqual(2);
  const groups = await page.evaluate(
    (from) => window.clicks.slice(from).filter((click) => click.hz === 1150),
    groupStart,
  );
  expect(groups[1].at - groups[0].at).toBeCloseTo(2 / 3, 3);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  const stopped = await page.evaluate(() => window.clicks.length);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.clicks.length)).toBe(stopped);
  await start.click();
  await page.locator("footer").getByText("Tuner").click();
  await page.locator("footer").getByText("Metronome").click();
  await expect(start).toBeVisible();
});

test("open and barre chords, mirror and finger legend", async ({ page }) => {
  await page.goto("/#chords");
  await expect(
    page.getByRole("img", { name: /C right-handed fingering/ }),
  ).toHaveAttribute(
    "aria-label",
    /E₂ muted; A₂ fret 3, finger 3; D₃ fret 2, finger 2; G₃ open; B₃ fret 1, finger 1; E₄ open/,
  );
  await page.getByLabel("Choose chord: C").click();
  await page.getByRole("dialog").getByText("F", { exact: true }).click();
  await page.getByText("Show F").click();
  await expect(
    page.locator('.neck path[stroke-linecap="round"]'),
  ).toHaveAttribute("stroke-width", "31");
  const bass = page.locator(".neck path").first();
  const before = await bass.getAttribute("d");
  await page.getByRole("switch").click();
  await expect(bass).not.toHaveAttribute("d", before!);
  await page.getByText("Finger guide").click();
  await expect(page.getByText("Pinky")).toBeVisible();
});

test("all 24 guitar fingerings sound the three requested chord tones", async ({
  page,
}) => {
  const names = "C C♯ D E♭ E F F♯ G A♭ A B♭ B".split(" ");
  const strings = [40, 45, 50, 55, 59, 64];
  await page.goto("/#chords");
  for (const minor of [false, true]) {
    if (minor) {
      await page.getByRole("button", { name: "Choose chord: C" }).click();
      await page.getByRole("button", { name: "Minor", exact: true }).click();
      await page.getByRole("button", { name: "Show Cm", exact: true }).click();
    }
    for (const [root, name] of names.entries()) {
      const chord = name + (minor ? "m" : "");
      const shape = page.getByRole("img", {
        name: new RegExp(`^${chord} right-handed fingering`),
      });
      const data = (await shape.getAttribute("aria-label"))!
        .split(". ")[1]
        .split("; ");
      expect(data).toHaveLength(6);
      const notes = data.flatMap((string, i) => {
        if (string.includes("muted")) return [];
        if (string.includes("open")) return [strings[i] % 12];
        const fret = string.match(/fret (\d+), finger [1-4]/);
        expect(fret, `${chord}: ${string}`).not.toBeNull();
        return [(strings[i] + Number(fret![1])) % 12];
      });
      expect(new Set(notes), chord).toEqual(
        new Set([root, (root + (minor ? 3 : 4)) % 12, (root + 7) % 12]),
      );
      await page.getByRole("button", { name: "Next root" }).click();
    }
  }
});

test("permission denial and unavailable input offer actionable messages", async ({
  page,
}) => {
  await page.addInitScript(() => {
    MediaDevices.prototype.getUserMedia = async () => {
      throw new DOMException(
        "",
        location.hash === "#chords" ? "NotFoundError" : "NotAllowedError",
      );
    };
  });
  await page.goto("/#tuner");
  await page.getByText("Start tuning").click();
  await expect(
    page.getByRole("dialog", { name: "Microphone off" }),
  ).toContainText("site settings");
  await page.getByText("Got it").click();
  await page.locator("footer").getByText("Chords").click();
  await page.getByText("Check chord").click();
  await expect(
    page.getByRole("dialog", { name: "Microphone unavailable" }),
  ).toContainText("microphone is connected");
});

test("chord verification recognizes an alternate inversion and rejects the wrong quality", async ({
  page,
}) => {
  await wireMicrophone(page);
  await page.goto("/#chords");
  await page.getByText("Check chord").click();
  await expect(page.getByText("Listening · Strum C")).toBeVisible();
  await page.evaluate(() => window.playIntoMic([43, 52, 55, 60, 64]));
  await expect(page.getByText("C matched ✓")).toBeVisible();
  expect(await page.evaluate(() => window.micTracks[0].readyState)).toBe(
    "ended",
  );
  await page.getByText("Check chord").click();
  await expect(page.getByText("Listening · Strum C")).toBeVisible();
  await page.evaluate(() => window.playIntoMic([48, 55, 60, 63, 67]));
  await expect(page.getByText(/sounded like a different chord/)).toBeVisible();
  await page.evaluate(() => window.playIntoMic([]));
  await page.getByText("Check chord").click();
  await expect(page.getByText(/Couldn’t hear a clear chord/)).toBeVisible({
    timeout: 7000,
  });
});

test("a complete production cache relaunches the four tools offline", async ({
  context,
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute(
    "data-offline-ready",
    "true",
    {
      timeout: 15_000,
    },
  );
  await expect(page.getByText("Ready for offline use")).toHaveCount(0);
  const manifest = await (
    await page.request.get("/manifest.webmanifest")
  ).json();
  expect(manifest).toMatchObject({ display: "standalone", start_url: "/" });
  expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual([
    "192x192",
    "512x512",
  ]);
  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  await wireMicrophone(offline);
  // Emulate an iOS home-screen launch at the manifest's entry URL.
  await offline.addInitScript(() =>
    Object.defineProperty(navigator, "standalone", { value: true }),
  );
  await offline.goto(manifest.start_url);
  await expect(offline.locator("main")).toHaveAttribute(
    "data-offline-ready",
    "true",
  );
  await expect(offline.getByRole("heading", { name: "Tuner" })).toBeVisible();
  await offline.locator("footer").getByText("Practice").click();
  await expect(offline.getByText("Warm-up")).toBeVisible();
  await offline.locator("footer").getByText("Chords").click();
  await expect(offline.locator(".neck")).toBeVisible();
  await offline.getByText("Play C").click();
  await offline.getByText("Check chord").click();
  await expect(offline.getByText("Listening · Strum C")).toBeVisible();
  await offline.evaluate(() => window.playIntoMic([48, 52, 55, 60, 64]));
  await expect(offline.getByText("C matched ✓")).toBeVisible();
  await offline.locator("footer").getByText("Metronome").click();
  await offline.getByRole("button", { name: "Start", exact: true }).click();
  await expect(offline.locator(".beats .lit")).toHaveCount(1);
  await offline.locator("footer").getByText("Tuner").click();
  await offline.getByText("Start tuning").click();
  await expect
    .poll(() => offline.evaluate(() => window.micTracks.at(-1)?.readyState))
    .toBe("live");
  await offline.evaluate(() => window.playIntoMic([45]));
  await expect(
    offline.getByRole("button", { name: "A₂, in tune" }),
  ).toBeVisible();
  await offline.evaluate(async () => {
    for (const name of await caches.keys()) {
      await (await caches.open(name)).delete("/ebony.webp");
    }
    window.dispatchEvent(new Event("offline"));
  });
  await expect(offline.locator("main")).toHaveAttribute(
    "data-offline-ready",
    "false",
  );
  await context.setOffline(false);
  await offline.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(offline.locator("main")).toHaveAttribute(
    "data-offline-ready",
    "true",
  );
});

test("practice waits across reload and completes after explicit advance", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem(
      "items2",
      JSON.stringify([
        { name: "Warm-up", s: 4 },
        { name: "Scales", s: 1 },
      ]),
    ),
  );
  await page.goto("/?test=practice#practice");
  await expect(page.getByText("Scales")).toBeVisible();
  await page.getByText("Start practice").click();
  await page.locator("footer").getByText("Tuner").click();
  await expect(page.locator(".compact")).toContainText("Warm-up");
  await page.reload();
  await expect(page.locator(".compact")).toContainText(/00:0[1-4]/);
  await expect(page.getByText("Next item")).toBeVisible();
  await page.reload();
  await page.getByText("Next item").click();
  await expect(page.getByText("Practice complete")).toBeVisible();
  await page.getByText("Done").click();
  await expect(page.locator(".compact")).toHaveCount(0);
});

test("practice edits persist, and corrupt or unavailable storage keeps the editor usable", async ({
  page,
}) => {
  await page.goto("/#practice");
  await page.evaluate(() => {
    localStorage.setItem("items2", "{");
    localStorage.setItem("session2", JSON.stringify({ index: -1, end: "bad" }));
  });
  await page.reload();
  await expect(page.getByText("Warm-up")).toBeVisible();
  const name = "A long alternating-picked exercise name ".repeat(7).trim();
  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByLabel("Exercise").fill(name);
  await page.getByLabel("Minutes").fill("0");
  await expect(page.getByRole("button", { name: "Save item" })).toBeDisabled();
  await page.getByLabel("Seconds").fill("7");
  await page.getByRole("button", { name: "Save item" }).click();
  await page.reload();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    page.viewportSize()?.width,
  );
  await page.getByText(name, { exact: true }).click();
  await page.getByRole("button", { name: "Remove item" }).click();
  await expect(page.getByText(name, { exact: true })).toHaveCount(0);
  await page.getByText("Start practice").click();
  await page.getByText("End practice").click();
  await expect(page.getByText("Warm-up")).toBeVisible();
  await page.addInitScript(() => {
    Storage.prototype.getItem = Storage.prototype.setItem = () => {
      throw new DOMException("", "SecurityError");
    };
  });
  await page.reload();
  await expect(page.getByText(/Storage unavailable/)).toBeVisible();
  await page.getByText("Start practice").click();
  await expect(page.getByText("End practice")).toBeVisible();
});
