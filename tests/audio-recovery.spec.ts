import { expect, test } from "@playwright/test";

test("a frozen microphone releases the track and allows retry", async ({
  page,
}) => {
  await page.addInitScript(() => {
    let first = true;
    const resume = AudioContext.prototype.resume;
    AudioContext.prototype.resume = function () {
      if (first) {
        first = false;
        Object.defineProperty(this, "currentTime", { value: 0 });
      }
      return resume.call(this);
    };
    MediaDevices.prototype.getUserMedia = async () => {
      const stream = new AudioContext().createMediaStreamDestination().stream;
      window.micTracks = stream.getTracks();
      return stream;
    };
  });
  await page.goto("/#tuner");
  await page.getByText("Start tuning").click();
  await expect(page.getByText("Microphone unavailable")).toBeVisible();
  expect(await page.evaluate(() => window.micTracks[0].readyState)).toBe(
    "ended",
  );
  await page.getByText("Got it").click();
  await page.getByText("Start tuning").click();
  await expect(page.getByText("Stop tuning")).toBeVisible();
});

for (const tool of ["metronome", "chords"]) {
  const label = tool === "metronome" ? "Start" : "Play C";
  test(`${tool} replaces a frozen context and plays only once`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      let first = true;
      const resume = AudioContext.prototype.resume;
      AudioContext.prototype.resume = function () {
        if (first) {
          first = false;
          Object.defineProperty(this, "currentTime", { value: 0 });
        }
        return resume.call(this);
      };
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (at) {
        document.body.dataset.voices = String(
          Number(document.body.dataset.voices || 0) + 1,
        );
        start.call(this, at);
      };
    });
    await page.goto(`/#${tool}`);
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(page.getByText("Starting audio…")).toBeVisible();
    await expect(page.locator("body")).toHaveAttribute(
      "data-voices",
      tool === "metronome" ? "1" : "10",
    );
    await expect(page.getByText("Starting audio…")).toBeHidden();
  });

  test(`${tool} bounds stalled starts and allows a fresh tap`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const resume = AudioContext.prototype.resume;
      let calls = 0;
      AudioContext.prototype.resume = function () {
        return ++calls <= 2 ? new Promise<void>(() => {}) : resume.call(this);
      };
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (at) {
        document.body.dataset.played = "yes";
        start.call(this, at);
      };
    });
    await page.goto(`/#${tool}`);
    const button = page.getByRole("button", { name: label, exact: true });
    await button.click();
    await expect(page.getByText(/Audio unavailable/)).toBeVisible();
    await expect(page.locator("body")).not.toHaveAttribute("data-played");
    await button.click();
    await expect(page.locator("body")).toHaveAttribute("data-played", "yes");
    await expect(page.getByText(/Audio unavailable/)).toBeHidden();
  });
}

test("cancel, navigation and backgrounding prevent late playback", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const resume = AudioContext.prototype.resume;
    AudioContext.prototype.resume = async function () {
      await resume.call(this);
      await new Promise<void>((resolve) =>
        window.addEventListener("ready", () => resolve(), { once: true }),
      );
    };
    OscillatorNode.prototype.start = () => {
      document.body.dataset.played = "yes";
    };
  });
  await page.goto("/#metronome");
  const start = page.getByRole("button", { name: "Start", exact: true });
  const cancel = page.getByRole("button", { name: "Cancel" });
  await start.click();
  await cancel.click();
  await start.click();
  await expect(cancel).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await start.click();
  await expect(cancel).toBeVisible();
  await page.locator("footer").getByText("Chords").click();
  await page.evaluate(() => window.dispatchEvent(new Event("ready")));
  await page.waitForTimeout(1200);
  await expect(page.locator("body")).not.toHaveAttribute("data-played");
  await expect(page.getByText(/Audio unavailable/)).toBeHidden();
});
