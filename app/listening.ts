import { useRef, useState } from "react";
import { useMicrophone } from "./microphone";
import { createTuner, tunerSize } from "./tuner";

export const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const midiNote = (hz: number) => 69 + 12 * Math.log2(hz / 440);
const pitchClasses = [
  "C",
  "C♯",
  "D",
  "E♭",
  "E",
  "F",
  "F♯",
  "G",
  "A♭",
  "A",
  "B♭",
  "B",
];
export const noteName = (midi: number) =>
  pitchClasses[midi % 12] + "₁₂₃₄₅₆"[Math.floor(midi / 12) - 2];

export function useTunerInput() {
  const analysis = useRef<ReturnType<typeof createTuner> | null>(null);
  const context = useRef<BaseAudioContext | null>(null);
  const ignoreUntil = useRef(0);
  const [reading, setReading] = useState<number | null>(null);
  const mic = useMicrophone(tunerSize, (analyser) => {
    context.current = analyser.context;
    if (analyser.context.currentTime < ignoreUntil.current) return true;
    const data = (analysis.current ??= createTuner(
      analyser.context.sampleRate,
    ));
    analyser.getFloatTimeDomainData(data.samples);
    setReading(data.read());
    return true;
  });
  return {
    ...mic,
    confirm: (complete: boolean) => {
      const audio = context.current;
      if (!audio || audio.state !== "running") return;
      const now = audio.currentTime;
      const tones = complete ? [76, 80, 83] : [76];
      tones.forEach((note, i) => {
        const start = now + i * 0.115;
        const end = start + (complete ? 0.38 : 0.2);
        const tone = audio.createOscillator();
        const volume = audio.createGain();
        tone.frequency.value = frequency(note);
        volume.gain.setValueAtTime(0, start);
        volume.gain.linearRampToValueAtTime(0.065, start + 0.009);
        volume.gain.exponentialRampToValueAtTime(0.0001, end);
        tone.connect(volume).connect(audio.destination);
        tone.start(start);
        tone.stop(end);
        // Let the microphone analysis window clear the speaker sound.
        ignoreUntil.current = end + 0.13;
      });
    },
    reading: mic.state === "listening" ? reading : null,
    start: () => {
      ignoreUntil.current = 0;
      analysis.current = null;
      setReading(null);
      return mic.start();
    },
  };
}

type Peak = { hz: number; db: number };

function detectTriad(spectrum: Float32Array, binHz: number) {
  const peaks: Peak[] = [];
  for (let i = Math.ceil(65 / binHz); i < 1400 / binHz; i++) {
    const db = spectrum[i];
    if (db < -74 || db <= spectrum[i - 1] || db <= spectrum[i + 1]) continue;
    const left = spectrum[i - 1],
      right = spectrum[i + 1];
    const offset = (left - right) / (2 * (left - 2 * db + right));
    peaks.push({ hz: (i + offset) * binHz, db });
  }
  const loudest = Math.max(...peaks.map(({ db }) => db));
  if (loudest < -57) return null;

  // Fold credible fundamentals into pitch classes. Partials explained by a
  // lower peak contribute less evidence, especially the fifth and third of
  // an isolated guitar string.
  const chroma = Array<number>(12).fill(0);
  for (const [index, peak] of peaks.entries()) {
    if (peak.db < loudest - 25) continue;
    const note = midiNote(peak.hz);
    const nearest = Math.round(note);
    if (Math.abs(note - nearest) > 0.38) continue;
    let weight = 10 ** ((peak.db - loudest) / 20);
    for (let i = 0; i < index; i++) {
      const lower = peaks[i];
      const harmonic = Math.round(peak.hz / lower.hz);
      if (harmonic < 2 || harmonic > 8) continue;
      if (
        Math.abs(peak.hz / harmonic - lower.hz) >
        Math.max(binHz * 0.3, lower.hz * 0.009)
      )
        continue;
      const expected =
        10 ** ((lower.db - loudest) / 20) *
        (harmonic === 2 ? 0.35 : 1 / harmonic);
      weight = Math.max(0, weight - expected);
    }
    const pitchClass = nearest % 12;
    chroma[pitchClass] = Math.max(chroma[pitchClass], weight);
  }

  const total = chroma.reduce((sum, energy) => sum + energy, 0);
  if (!total) return null;
  let winner = null,
    best = 0,
    runnerUp = 0;
  for (let root = 0; root < 12; root++) {
    for (const minor of [false, true]) {
      const tones = [
        chroma[root],
        chroma[(root + (minor ? 3 : 4)) % 12],
        chroma[(root + 7) % 12],
      ];
      if (Math.min(...tones) < 0.105) continue;
      const score = tones.reduce((sum, energy) => sum + energy, 0) / total;
      if (score > best) {
        runnerUp = best;
        best = score;
        winner = { root, minor };
      } else {
        runnerUp = Math.max(runnerUp, score);
      }
    }
  }
  return best >= 0.77 && best - runnerUp >= 0.1 ? winner : null;
}

export function useChordInput(root: number, minor: boolean) {
  const size = 16384;
  const spectrum = useRef<Float32Array<ArrayBuffer> | null>(null);
  const evidence = useRef({ key: "", frames: 0 });
  const [result, setResult] = useState<"match" | "retry" | "unclear" | null>(
    null,
  );
  const mic = useMicrophone(size, (analyser, elapsed) => {
    if (elapsed < 360) return true;
    spectrum.current ??= new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(spectrum.current);
    const chord = detectTriad(
      spectrum.current,
      analyser.context.sampleRate / size,
    );
    const key = chord ? `${chord.root}:${chord.minor}` : "";
    const frames =
      key && key === evidence.current.key ? evidence.current.frames + 1 : 1;
    evidence.current = { key, frames };
    if (chord && frames >= 4) {
      setResult(
        chord.root === root && chord.minor === minor ? "match" : "retry",
      );
      return false;
    }
    if (elapsed < 5500) return true;
    setResult("unclear");
    return false;
  });
  return {
    ...mic,
    result,
    reset: () => {
      mic.stop();
      setResult(null);
    },
    start: () => {
      evidence.current = { key: "", frames: 0 };
      setResult(null);
      return mic.start();
    },
  };
}
