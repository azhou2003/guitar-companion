import { expect, test } from "@playwright/test";
import assert from "node:assert/strict";
import { autoString, createTuner } from "../app/tuner";

const strings = [
  [40, 82.40689],
  [45, 110],
  [50, 146.83238],
  [55, 195.99772],
  [59, 246.94165],
  [64, 329.62756],
];

// Advance at the microphone's 65 ms cadence, including partially filled
// analysis windows at the start of a pluck.
function input(rate: number) {
  const tuner = createTuner(rate);
  const hop = Math.round(rate * 0.065);
  const data = tuner.samples;
  let index = 0;
  return (signal: (seconds: number) => number) => {
    data.copyWithin(0, hop);
    for (let i = data.length - hop; i < data.length; i++) {
      data[i] = signal(index++ / rate);
    }
    return tuner.read();
  };
}

test("Auto selects exactly one intended string or none across every cent from D2 to F♯4", () => {
  const frame = input(48000);
  expect(autoString(null)).toBe(-1);
  for (let cents = 3800; cents <= 6600; cents++) {
    const matches = strings.flatMap(([midi], index) =>
      Math.abs(cents - midi * 100) <= 150 ? [index] : [],
    );
    assert.ok(matches.length <= 1, `Overlapping targets at ${cents} cents`);
    const expected = matches[0] ?? -1;
    assert.equal(autoString(cents / 100), expected, `${cents} cents`);
    // Also pass the tone through the detector. Allow the 128 ms window
    // and rolling median to settle after each one-cent step.
    const omega = 2 * Math.PI * 440 * 2 ** ((cents - 6900) / 1200);
    const signal = (t: number) => 0.01 * Math.sin(omega * t);
    for (let i = 0; i < 3; i++) frame(signal);
    const reading = frame(signal);
    assert.notEqual(reading, null, `${cents} cents`);
    assert.equal(
      autoString(reading),
      expected,
      `${cents} cents, detected ${reading}`,
    );
  }
});

function noise() {
  let seed = 42;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 31 - 1;
  };
}

const profiles = {
  pure: [1],
  plucked: [1, 0.7, 0.4, 0.3, 0.2, 0.1],
  "loud third harmonic": [0.08, 0.15, 1, 0.18, 0.07],
  "missing fundamental": [0, 1, 0.32, 0.45, 0.08],
};

for (const rate of [16000, 32000, 44100, 48000, 96000]) {
  test(`all strings at ${rate} Hz: pure tones and quiet noisy plucks`, () => {
    for (const [name, levels] of Object.entries(profiles)) {
      for (const [midi, hz] of strings) {
        for (const cents of [-55, -25, -6, 0, 6, 25, 55]) {
          const frame = input(rate);
          const random = noise();
          const omega = 2 * Math.PI * hz * 2 ** (cents / 1200);
          const signal = (t: number) => {
            if (name === "pure") return 0.0004 * Math.sin(t * omega);
            let sum = 0;
            for (let i = 0; i < levels.length; i++) {
              const order = i + 1;
              // Slightly stretched partials decay at different rates.
              const stretch = Math.sqrt(1 + 0.0001 * (order ** 2 - 1));
              sum +=
                levels[i] *
                Math.sin(omega * order * stretch * t + i) *
                Math.exp(-(1.5 + i * 0.4) * t);
            }
            return 0.0015 * sum + (t < 0.015 ? 0.008 : 0.0005) * random();
          };
          const readings = Array.from({ length: 7 }, () => frame(signal));
          const label = `${name}, ${hz} Hz, ${cents} cents: ${readings}`;
          // Lock within 260 ms and keep tracking through the decay.
          for (const reading of readings.slice(3)) {
            expect(reading, label).not.toBeNull();
            expect(
              Math.abs(100 * (reading! - midi) - cents),
              label,
            ).toBeLessThan(name === "pure" ? 0.5 : 3);
          }
        }
      }
    }
  });
}

test("the meter follows a moving low E, changes strings and releases after silence", () => {
  const frame = input(48000);
  // A continuous slide of roughly 9 cents per update.
  const slide = (t: number) =>
    0.01 * Math.sin(2 * Math.PI * (80 * t + 3.3 * t * t));
  const readings = Array.from({ length: 12 }, () => frame(slide));
  for (let i = 3; i < readings.length; i++) {
    expect(readings[i]).toBeGreaterThan(readings[i - 1]!);
  }
  expect(frame(() => 0)).not.toBeNull();
  const a = (t: number) => 0.01 * Math.sin(2 * Math.PI * 110 * t);
  for (let i = 0; i < 3; i++) frame(a);
  expect(frame(a)).toBeCloseTo(45, 2);
  for (let i = 0; i < 3; i++) frame(() => 0);
  expect(frame(() => 0)).toBeNull();
});

test("fading strings release into background noise without jumping octaves", () => {
  for (const [midi, hz] of strings) {
    const frame = input(48000);
    const random = noise();
    const signal = (t: number) =>
      0.004 * Math.exp(-3 * t) * Math.sin(2 * Math.PI * t * hz) +
      0.0005 * random();
    const readings = Array.from({ length: 35 }, () => frame(signal));
    expect(readings[4]).toBeCloseTo(midi, 1);
    for (const note of readings) {
      if (note !== null) expect(Math.abs(note - midi)).toBeLessThan(0.25);
    }
    expect(readings.at(-1)).toBeNull();
  }
});

test("silence, noise, mains hum and high harmonics do not light up a peg", () => {
  const random = noise();
  for (const signal of [
    () => 0,
    () => 0.1 * random(),
    (t: number) => 0.1 * Math.sin(2 * Math.PI * 50 * t),
    (t: number) => 0.1 * Math.sin(2 * Math.PI * 60 * t),
    (t: number) =>
      0.1 * Math.sin(2 * Math.PI * 660 * t) +
      0.04 * Math.sin(2 * Math.PI * 1320 * t),
  ]) {
    const frame = input(48000);
    for (let i = 0; i < 30; i++) expect(frame(signal)).toBeNull();
  }
});
