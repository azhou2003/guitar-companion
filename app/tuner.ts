import FFT from "fft.js";

export const openStrings = [40, 45, 50, 55, 59, 64];

export function autoString(pitch: number | null) {
  if (pitch === null) return -1;
  // Use the same whole cents as the meter. Even G and B (400 cents apart)
  // have a gap between their ±150 cent ranges where Auto won't guess.
  return openStrings.findIndex(
    (note) => Math.round(Math.abs(pitch - note) * 100) <= 150,
  );
}

// About ten cycles of low E, independent of the microphone's sample rate.
const windowSeconds = 0.128;
export const tunerSize = (sampleRate: number) =>
  2 ** Math.ceil(Math.log2(sampleRate * windowSeconds));

type Peak = { hz: number; amplitude: number };

function fundamental(peaks: Peak[], strongest: Peak, power: number) {
  // A phone may pick up the second or third harmonic much more loudly
  // than the string itself. Try each possible order of the strongest peak.
  let best = 0;
  let result: number | null = null;
  for (let order = 1; order <= 12; order++) {
    const candidate = strongest.hz / order;
    if (candidate < 62) break;

    let explained = 0;
    let score = 0;
    let weightedHz = 0;
    let weight = 0;
    for (const { hz, amplitude } of peaks) {
      const harmonic = Math.round(hz / candidate);
      if (harmonic < 1 || harmonic > 12) continue;
      if (Math.abs(hz - harmonic * candidate) > Math.max(2, hz * 0.012))
        continue;
      explained += amplitude ** 2;
      // Discount each octave by ~6%. A lone tone wins over its subharmonics,
      // but even a weak extra peak can disambiguate the octave.
      score += amplitude / harmonic ** 0.09;
      // Weight frequency estimates by power so a faint fundamental buried
      // in noise can't pull the needle around. Higher partials can run sharp.
      const w = amplitude ** 2 / harmonic;
      weightedHz += (hz / harmonic) * w;
      weight += w;
    }
    if (explained < power * 0.55 || score <= best) continue;
    best = score;
    result = weightedHz / weight;
  }
  // Include high tones in the competition above so e.g. a 660 Hz tone
  // with its own harmonics doesn't get misidentified as high E.
  return result !== null && result <= 420 ? result : null;
}

export function createTuner(sampleRate: number) {
  const samples = new Float32Array(tunerSize(sampleRate));
  const length = Math.round(sampleRate * windowSeconds);
  const start = samples.length - length;
  // Blackman window with zero padding for sub-bin pitch interpolation.
  const window = Float32Array.from({ length }, (_, i) => {
    const phase = (2 * Math.PI * i) / length;
    return 0.42 - 0.5 * Math.cos(phase) + 0.08 * Math.cos(2 * phase);
  });
  const fft = new FFT(samples.length * 2);
  const input = new Float32Array(fft.size);
  const output = new Float32Array(fft.size * 2);
  const binHz = sampleRate / fft.size;
  const first = Math.floor(62 / binHz);
  const last = Math.ceil(2400 / binHz);
  const spectrum = new Float32Array(last + 2);
  const sorted = new Float32Array(last - first + 1);
  // Blackman's equivalent noise bandwidth converts peak bin power to
  // integrated power, so we can check how much of the signal is harmonic.
  const bandwidth = (1.727 * fft.size) / length;

  function detect() {
    for (let i = 0; i < length; i++) input[i] = samples[start + i] * window[i];
    fft.realTransform(output, input);
    let power = 0;
    let highest = 0;
    for (let i = first - 1; i <= last + 1; i++) {
      const value = output[2 * i] ** 2 + output[2 * i + 1] ** 2;
      spectrum[i] = value;
      power += value;
      highest = Math.max(highest, value);
    }
    // Accept quiet tones down to about -78 dBFS, but reject noise spread
    // across the spectrum before looking for individual harmonics.
    // A bin-centered sinusoid has peak magnitude = amplitude * N * 0.42 / 2.
    if (
      highest < (length * 0.21 * 0.000125) ** 2 ||
      highest * bandwidth < power * 0.1
    )
      return null;
    // As the string fades, random noise peaks can look like evidence for
    // a lower octave. Require peaks at least 10 dB above the noise floor.
    sorted.set(spectrum.subarray(first, last + 1));
    sorted.sort();
    const threshold = Math.max(
      highest * 0.005,
      sorted[sorted.length >> 1] * 10,
    );
    const peaks: Peak[] = [];
    let strongest: Peak | undefined;
    for (let i = first; i <= last; i++) {
      const value = spectrum[i];
      if (
        value < threshold ||
        value <= spectrum[i - 1] ||
        value < spectrum[i + 1]
      )
        continue;
      const left = Math.log(spectrum[i - 1] / value);
      const right = Math.log(spectrum[i + 1] / value);
      const offset = (left - right) / (2 * (left + right));
      const peak = { hz: (i + offset) * binHz, amplitude: Math.sqrt(value) };
      peaks.push(peak);
      if (!strongest || peak.amplitude > strongest.amplitude) strongest = peak;
    }
    return strongest ? fundamental(peaks, strongest, power / bandwidth) : null;
  }

  const recent: number[] = [];
  let reading: number | null = null;
  let misses = 0;
  function read() {
    const hz = detect();
    if (hz) {
      const note = 69 + 12 * Math.log2(hz / 440);
      if (recent.length && Math.abs(note - recent[recent.length - 1]) > 0.3)
        recent.length = 0;
      recent.push(note);
      if (recent.length > 3) recent.shift();
    }
    // Confirm a new note twice. A rolling median rejects short pitch spikes
    // without requiring the string to stay perfectly still while tuning.
    if (hz && recent.length >= 2) {
      reading =
        recent.length === 2
          ? (recent[0] + recent[1]) / 2
          : [...recent].sort((a, b) => a - b)[1];
      misses = 0;
    } else if (++misses > 2) {
      // Bridge brief dropouts during a pluck, then release the meter.
      reading = null;
      if (!hz) recent.length = 0;
    }
    return reading;
  }
  return { samples, read };
}
