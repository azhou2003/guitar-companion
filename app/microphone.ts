import { useEffect, useRef, useState } from "react";

export type MicError = "denied" | "unavailable";
type MicState = "idle" | "requesting" | "listening";
type Read = (analyser: AnalyserNode, elapsed: number) => boolean;

export function useMicrophone(
  size: number | ((rate: number) => number),
  read: Read,
) {
  const [state, setState] = useState<MicState>("idle");
  const [error, setError] = useState<MicError | null>(null);
  const current = useRef<(() => void) | null>(null);
  const callback = useRef(read);
  useEffect(() => {
    callback.current = read;
  }, [read]);

  useEffect(() => {
    function hide() {
      if (document.hidden) stop();
    }
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      current.current?.();
    };
  }, []);

  function stop() {
    current.current?.();
    setState("idle");
  }

  async function start() {
    if (current.current || document.hidden) return;
    setError(null);
    setState("requesting");
    let context: AudioContext | undefined;
    let stream: MediaStream | undefined;
    let source: MediaStreamAudioSourceNode | undefined;
    let timer: number | undefined;
    function release() {
      current.current = null;
      window.clearInterval(timer);
      source?.disconnect();
      stream?.getTracks().forEach((track) => track.stop());
      if (context && context.state !== "closed")
        void context.close().catch(() => {});
    }
    function fail(reason: MicError) {
      if (current.current !== release) return;
      stop();
      setError(reason);
    }
    current.current = release;
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        fail("unavailable");
        return;
      }
      context = new AudioContext();
      // Unlock audio in the click handler, before the permission prompt resolves.
      void context.resume().catch(() => fail("unavailable"));
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      });
      if (current.current !== release) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const analyser = context.createAnalyser();
      analyser.fftSize =
        typeof size === "number" ? size : size(context.sampleRate);
      analyser.smoothingTimeConstant = 0;
      source = context.createMediaStreamSource(stream);
      // The analyser is deliberately not connected to audio output.
      source.connect(analyser);
      stream.getAudioTracks().forEach((track) => {
        if (track.readyState === "ended") fail("unavailable");
        track.addEventListener("ended", () => fail("unavailable"), {
          once: true,
        });
      });
      if (current.current !== release) return;
      setState("listening");
      const opened = performance.now();
      const clock = context;
      let lastTime = clock.currentTime;
      let advanced = opened;
      timer = window.setInterval(() => {
        if (clock.currentTime !== lastTime) {
          lastTime = clock.currentTime;
          advanced = performance.now();
        } else if (performance.now() - advanced > 2000) {
          fail("unavailable");
          return;
        }
        if (!callback.current(analyser, performance.now() - opened)) stop();
      }, 65);
    } catch (cause) {
      fail(
        cause instanceof DOMException && cause.name === "NotAllowedError"
          ? "denied"
          : "unavailable",
      );
    }
  }

  return { state, error, start, stop, dismiss: () => setError(null) };
}
