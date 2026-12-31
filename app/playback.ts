import { useEffect, useRef, useState } from "react";
import { frequency } from "./listening";
import { openStrings } from "./tuner";

// A resumed context can report "running" even while its clock is frozen.
async function wake(context: AudioContext) {
  const before = context.currentTime;
  let timer: number | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(reject, 1000);
  });
  try {
    await Promise.race([context.resume(), timeout]);
    while (context.currentTime === before) {
      await Promise.race([
        new Promise<void>((resolve) => window.setTimeout(resolve, 16)),
        timeout,
      ]);
    }
    if (context.state !== "running") throw new Error("Audio interrupted");
  } finally {
    clearTimeout(timer);
  }
}

function voice(
  context: AudioContext,
  destination: AudioNode,
  hz: number,
  at: number,
  duration: number,
  volume: number,
  type: OscillatorType,
) {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = hz;
  envelope.gain.setValueAtTime(0.0001, at);
  envelope.gain.exponentialRampToValueAtTime(volume, at + 0.003);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  oscillator.connect(envelope).connect(destination);
  oscillator.start(at);
  oscillator.stop(at + duration);
  oscillator.onended = () => {
    oscillator.disconnect();
    envelope.disconnect();
  };
}

function usePlayback() {
  const audio = useRef<AudioContext | null>(null);
  const generation = useRef(0);
  const playing = useRef<(() => void) | null>(null);
  const [pending, setPending] = useState(false);
  const delay = useRef<number | undefined>(undefined);
  const [error, setError] = useState(false);
  function discard() {
    const context = audio.current;
    audio.current = null;
    if (context && context.state !== "closed")
      void context.close().catch(() => {});
  }
  function stop() {
    generation.current++;
    clearTimeout(delay.current);
    setPending(false);
    setError(false);
    playing.current?.();
    playing.current = null;
  }
  async function start(
    play: (context: AudioContext, bus: GainNode) => (() => void) | void,
  ) {
    stop();
    const request = generation.current;
    const tool = location.hash;
    delay.current = window.setTimeout(() => setPending(true), 200);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const context = (audio.current ??= new AudioContext());
        await wake(context);
        if (request !== generation.current) return;
        clearTimeout(delay.current);
        setPending(false);
        // Navigation updates the hash before React unmounts this tool.
        if (document.hidden || location.hash !== tool) return;
        const bus = context.createGain();
        bus.connect(context.destination);
        playing.current = () => bus.disconnect();
        const finish = play(context, bus);
        playing.current = () => {
          bus.disconnect();
          if (finish) finish();
        };
        return;
      } catch {
        if (request !== generation.current) return;
        discard();
        if (playing.current) break;
      }
    }
    stop();
    setError(true);
  }
  useEffect(() => {
    function release() {
      stop();
      discard();
    }
    const hide = () => {
      if (document.hidden) release();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", release);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", release);
      release();
    };
  }, []);
  return { start, stop, error, pending };
}

export function useStrum() {
  const playback = usePlayback();
  return {
    ...playback,
    strum: (positions: string, base: number) =>
      playback.start((context, bus) => {
        const start = context.currentTime + 0.015;
        let offset = 0;
        [...positions].forEach((fret, string) => {
          if (fret === "x") return;
          const hz = frequency(
            openStrings[string] + (fret === "0" ? 0 : +fret + base - 1),
          );
          voice(context, bus, hz, start + offset, 1.65, 0.14, "triangle");
          voice(context, bus, hz * 2, start + offset, 0.28, 0.045, "sine");
          offset += 0.036;
        });
      }),
  };
}

export function useMetronome(
  tempo: number,
  meter: string,
  divisions: number,
  count: number,
) {
  const playback = usePlayback();
  const [running, setRunning] = useState(false);
  const [beat, setBeat] = useState<{
    index: number;
    swing: number;
    meter: string;
  } | null>(null);
  const settings = useRef({ tempo, meter, divisions, count });
  useEffect(() => {
    settings.current = { tempo, meter, divisions, count };
  }, [tempo, meter, divisions, count]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) setRunning(false);
    };
    const leave = () => setRunning(false);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", leave);
    };
  }, []);

  function toggle() {
    if (running || playback.pending) {
      playback.stop();
      setRunning(false);
      return;
    }
    setBeat(null);
    void playback.start((context, bus) => {
      setRunning(true);
      let barStep = 0;
      let beatNumber = 0;
      let previousMeter = settings.current.meter;
      let last =
        context.currentTime -
        60 / settings.current.tempo / settings.current.divisions +
        0.025;
      const visual: {
        at: number;
        index: number;
        swing: number;
        meter: string;
      }[] = [];
      let frame: number;
      function draw() {
        while (visual[0]?.at <= context.currentTime) setBeat(visual.shift()!);
        frame = requestAnimationFrame(draw);
      }
      function schedule() {
        const { tempo, meter, divisions, count } = settings.current;
        const interval = 60 / tempo / divisions;
        let next = last + interval;
        if (next < context.currentTime) next = context.currentTime + 0.005;
        if (next > context.currentTime + 0.09) return;
        if (meter !== previousMeter) {
          previousMeter = meter;
          barStep = 0;
        }
        const index = Math.floor(barStep / divisions);
        const subdivision = barStep % divisions !== 0;
        const group =
          (meter === "5/4" && index === 3) ||
          (meter === "7/8" && (index === 2 || index === 4));
        const accent = index === 0 ? 2 : group ? 1 : 0;
        voice(
          context,
          bus,
          subdivision ? 620 : [870, 1150, 1500][accent],
          next,
          0.055,
          subdivision ? 0.09 : [0.22, 0.35, 0.5][accent],
          "sine",
        );
        if (!subdivision)
          visual.push({
            at: next,
            index,
            swing: beatNumber++ % 2 ? 23 : -23,
            meter,
          });
        barStep = (barStep + 1) % (count * divisions);
        last = next;
      }
      schedule();
      const timer = window.setInterval(schedule, 20);
      frame = requestAnimationFrame(draw);
      return () => {
        clearInterval(timer);
        cancelAnimationFrame(frame);
      };
    });
  }
  return {
    running,
    beat,
    toggle,
    error: playback.error,
    pending: playback.pending,
  };
}
