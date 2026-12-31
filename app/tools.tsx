import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Mic,
  Play,
  Square,
  CircleHelp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  Volume2,
  Plus,
  Trash2,
  Timer,
  X,
} from "lucide-react";
import { Head, Meter, Clock, notes } from "./art";
import { noteName, useChordInput, useTunerInput } from "./listening";
import { autoString, openStrings } from "./tuner";
import { useMetronome, useStrum } from "./playback";
import type { MicError } from "./microphone";

function Panel({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    ref.current?.focus({ preventScroll: true });
    return () => {
      if (previous instanceof HTMLElement)
        previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div
      className="shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className="panel"
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === "Escape") close();
          if (e.key !== "Tab") return;
          const controls = e.currentTarget.querySelectorAll<HTMLElement>(
            "button:enabled,input:enabled",
          );
          const first = controls[0],
            last = controls[controls.length - 1];
          if (e.shiftKey && (e.target === first || e.target === ref.current)) {
            e.preventDefault();
            last.focus();
          }
          if (!e.shiftKey && e.target === last) {
            e.preventDefault();
            first.focus();
          }
        }}
      >
        <div className="panel-title">
          <h3>{title}</h3>
          <button aria-label={`Close ${title}`} onClick={close}>
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      className="switch"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
    >
      {label}
      <span>
        <i />
      </span>
    </button>
  );
}

function useSaved<T>(
  key: string,
  initial: T,
  valid: (value: unknown) => value is T,
  previousSuffix?: string,
) {
  const [value, set] = useState(initial);
  const [available, setAvailable] = useState(true);
  useEffect(() => {
    try {
      let prior = localStorage.getItem(key);
      if (prior === null && previousSuffix) {
        // The two namespaced preferences predate the current app name.
        for (let index = 0; index < localStorage.length; index++) {
          const previousKey = localStorage.key(index);
          if (!previousKey?.endsWith(previousSuffix)) continue;
          prior = localStorage.getItem(previousKey);
          break;
        }
      }
      const stored: unknown = prior === null ? undefined : JSON.parse(prior);
      if (valid(stored)) set(stored);
    } catch (error) {
      if (!(error instanceof SyntaxError)) setAvailable(false);
    }
  }, [key, valid, previousSuffix]);
  return [
    value,
    (v: T) => {
      set(v);
      try {
        localStorage.setItem(key, JSON.stringify(v));
        setAvailable(true);
      } catch {
        setAvailable(false);
      }
    },
    available,
  ] as const;
}
export function Toggle({
  labels,
  value,
  onChange,
}: {
  labels: string[];
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="toggle">
      {labels.map((l, i) => (
        <button key={l} aria-pressed={value === i} onClick={() => onChange(i)}>
          {l}
        </button>
      ))}
    </div>
  );
}
function MicProblem({ error, close }: { error: MicError; close: () => void }) {
  return (
    <Panel
      title={error === "denied" ? "Microphone off" : "Microphone unavailable"}
      close={close}
    >
      <small>
        {error === "denied"
          ? "Allow microphone access in your browser’s site settings, then try again."
          : "Check that a microphone is connected and available. Open the app over HTTPS and try again."}
        {
          " You can still play reference chords and use the metronome and practice timer."
        }
      </small>
      <button className="primary" onClick={close}>
        Got it
      </button>
    </Panel>
  );
}

type TunerSettings = { layout: number; manual: number; string: number };
type Winding = { reverse: boolean };
const defaultWinding = { reverse: false };
const inRange = (value: unknown, min: number, max: number) =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max;
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const validTuner = (v: unknown): v is TunerSettings =>
  record(v) &&
  inRange(v.layout, 0, 2) &&
  inRange(v.manual, 0, 1) &&
  inRange(v.string, 0, 5);
const validWinding = (v: unknown): v is Winding[] =>
  Array.isArray(v) &&
  v.length === 3 &&
  v.every((item) => record(item) && typeof item.reverse === "boolean");
const shapes = ["3 + 3", "Six inline", "Reverse"];

export function Tuner() {
  const [settings, save] = useSaved(
    "tuner2",
    { layout: 0, manual: 0, string: 0 },
    validTuner,
  );
  const { layout, manual, string } = settings;
  const [windings, saveWinding] = useSaved(
    "guitar-companion:winding-v1",
    shapes.map(() => defaultWinding),
    validWinding,
    ":winding-v1",
  );
  const { reverse } = windings[layout];
  const [open, show] = useState(false),
    [example, setExample] = useState(0),
    [tuned, setTuned] = useState<number[]>([]);
  const input = useTunerInput();
  const running = input.state !== "idle";
  const pitch = input.reading;
  const active = manual ? string : running ? autoString(pitch) : 0;
  const cents =
    pitch !== null && active !== -1
      ? (pitch - openStrings[active]) * 100
      : null;
  const inTune = cents !== null && Math.abs(cents) <= 5;
  const [lastOffset, setLastOffset] = useState<{
    note: string;
    cents: number;
  } | null>(null);
  const detectedNote = pitch === null ? null : noteName(Math.round(pitch));
  useEffect(() => {
    if (!running) {
      setLastOffset(null);
    } else if (detectedNote !== null) {
      setLastOffset(
        cents !== null && !inTune ? { note: detectedNote, cents } : null,
      );
    }
  }, [running, detectedNote, cents, inTune]);
  const heldOffset = running && pitch === null ? lastOffset : null;
  const complete = running && tuned.length === notes.length;
  const [showFinish, setShowFinish] = useState(false);
  useEffect(() => {
    setShowFinish(complete);
    if (!complete) return;
    const timer = window.setTimeout(() => setShowFinish(false), 2200);
    return () => window.clearTimeout(timer);
  }, [complete]);
  const drifted =
    cents !== null && Math.abs(cents) > 10 && Math.abs(cents) <= 150;
  const chime = useEffectEvent(input.confirm);
  const eligibleTurn = cents !== null && !inTune && Math.abs(cents) <= 200;
  const turn =
    eligibleTurn && !open ? Math.sign(cents) * (reverse ? -1 : 1) : 0;
  const status =
    cents === null
      ? ""
      : inTune
        ? "In tune"
        : cents < 0
          ? "Raise pitch"
          : "Lower pitch";
  useEffect(() => {
    if (!running) {
      if (tuned.length) setTuned([]);
      return;
    }
    if (active === -1) return;
    const done = tuned.includes(active);
    // Require a steady pitch and allow a little drift before clearing a check.
    if (done ? !drifted : !inTune) return;
    const timer = window.setTimeout(
      () => {
        if (done) {
          setTuned(tuned.filter((i) => i !== active));
        } else {
          setTuned([...tuned, active]);
          chime(tuned.length + 1 === notes.length);
        }
      },
      done ? 450 : 240,
    );
    return () => window.clearTimeout(timer);
  }, [active, inTune, running, tuned, drifted]);
  function selectTarget(manual: number, string: number) {
    if (settings.manual !== manual || settings.string !== string) {
      setLastOffset(null);
    }
    save({ ...settings, manual, string });
    if (manual && (settings.manual !== manual || settings.string !== string)) {
      setTuned((values) => values.filter((i) => i !== string));
    }
  }
  function calibrate(next: Winding) {
    saveWinding(
      windings.map((value, index) => (index === layout ? next : value)),
    );
  }
  return (
    <>
      {input.error && <MicProblem error={input.error} close={input.dismiss} />}
      <Meter
        cents={cents}
        heldCents={heldOffset?.cents}
        inTune={inTune}
        note={
          detectedNote ??
          heldOffset?.note ??
          (manual || !running ? notes[active] : "—")
        }
        status={status}
        confirmed={inTune && tuned.includes(active)}
        listening={running}
        target={manual ? notes[string] : undefined}
        turn={turn}
      />
      <div className="object">
        <Head
          layout={layout}
          active={active}
          choose={(string) => selectTarget(1, string)}
          turn={turn}
          tuned={tuned}
        />
        {complete && showFinish && (
          <div className="tuning-finish" role="status">
            All six strings in tune!
          </div>
        )}
      </div>
      <div className="tune-controls">
        <Toggle
          labels={["Auto", "Manual"]}
          value={manual}
          onChange={(mode) => {
            if (mode !== manual) selectTarget(mode, string);
          }}
        />
        <button
          className="pick-shape"
          aria-label={`Headstock: ${shapes[layout]}`}
          onClick={() => show(true)}
        >
          <Head active={-1} layout={layout} />
          {shapes[layout]}
          <ChevronDown size={15} />
        </button>
      </div>
      <button
        className="primary"
        onClick={() => (running ? input.stop() : void input.start())}
      >
        {running ? <Square /> : <Mic />}
        {running ? "Stop tuning" : "Start tuning"}
      </button>
      {open && (
        <Panel title="Headstock" close={() => show(false)}>
          <div className="choices shapes">
            {shapes.map((name, i) => (
              <button
                key={name}
                aria-pressed={i === layout}
                onClick={() => save({ ...settings, layout: i })}
              >
                <Head active={-1} layout={i} />
                {name}
              </button>
            ))}
          </div>
          <div className="winding">
            <Head
              layout={layout}
              active={example}
              choose={setExample}
              turn={reverse ? 1 : -1}
            />
          </div>
          <Switch
            label="Reverse direction"
            checked={reverse}
            onChange={() => calibrate({ reverse: !reverse })}
          />
          <small>
            Raise {notes[example]}: roll the top edge{" "}
            {reverse ? "toward" : "away from"} you. Tap a peg to preview its
            turn. If your guitar’s pegs tighten in the opposite direction, use
            Reverse direction.
          </small>
          <button className="primary" onClick={() => show(false)}>
            Done
          </button>
        </Panel>
      )}
    </>
  );
}
const meters = ["2/4", "3/4", "4/4", "5/4", "6/8", "7/8", "9/8", "12/8", "2/2"];
export function Metronome() {
  const [tempo, setTempo] = useState(80),
    [bpm, change] = useState("80"),
    [choosing, show] = useState(false),
    [meter, pick] = useState("4/4");
  const compound = ["6/8", "9/8", "12/8"].includes(meter),
    div = compound ? 3 : 1,
    count = parseInt(meter) / div;
  const { running, beat, toggle, error, pending } = useMetronome(
    tempo,
    meter,
    div,
    count,
  );
  function changeTempo(value: number) {
    const bounded = Math.max(40, Math.min(240, Math.round(value)));
    setTempo(bounded);
    change(String(bounded));
  }
  return (
    <>
      <div className="tempo">
        <button
          aria-label="Decrease tempo"
          onClick={() => changeTempo(tempo - 1)}
        >
          −
        </button>
        <label>
          <input
            aria-label="Tempo"
            type="number"
            inputMode="numeric"
            min="40"
            max="240"
            value={bpm}
            onChange={(e) => {
              change(e.target.value);
              if (inRange(e.target.valueAsNumber, 40, 240))
                setTempo(e.target.valueAsNumber);
            }}
            onBlur={(e) =>
              changeTempo(
                Number.isFinite(e.target.valueAsNumber)
                  ? e.target.valueAsNumber
                  : tempo,
              )
            }
          />{" "}
          BPM
        </label>
        <button
          aria-label="Increase tempo"
          onClick={() => changeTempo(tempo + 1)}
        >
          +
        </button>
        <input
          aria-label="BPM slider"
          type="range"
          min={40}
          max={240}
          value={tempo}
          onChange={(e) => changeTempo(e.target.valueAsNumber)}
        />
      </div>
      <div className="object" style={{ transitionDuration: `${60 / tempo}s` }}>
        <Clock bpm={tempo} angle={running ? beat?.swing : undefined} />
      </div>
      <div className="beats">
        {Array.from({ length: count }, (_, i) => (
          <b
            key={i}
            className={
              running && beat?.meter === meter && beat.index === i ? "lit" : ""
            }
          >
            {i + 1}
          </b>
        ))}
      </div>
      <div className="metronome-actions">
        <button
          className="plate signature"
          aria-label={`Time signature: ${meter}`}
          onClick={() => show(true)}
        >
          <b>{meter}</b>
          <ChevronDown size={19} />
        </button>
        <button className="primary" onClick={toggle}>
          {running || pending ? <Square /> : <Play />}
          {pending ? "Cancel" : running ? "Stop" : "Start"}
        </button>
      </div>
      {choosing && (
        <Panel title="Time signature" close={() => show(false)}>
          <div className="choices">
            {meters.map((m) => (
              <button
                key={m}
                aria-pressed={m === meter}
                onClick={() => {
                  pick(m);
                  show(false);
                }}
              >
                {m}
                <span className="pips" aria-hidden>
                  {Array.from({ length: parseInt(m) }, (_, i) => (
                    <i
                      key={i}
                      className={
                        i === 0 ||
                        (m === "5/4" && i === 3) ||
                        (m === "7/8" && (i === 2 || i === 4)) ||
                        (m.endsWith("/8") && m !== "7/8" && i % 3 === 0)
                          ? "accent"
                          : ""
                      }
                    />
                  ))}
                </span>
              </button>
            ))}
          </div>
        </Panel>
      )}
      {(error || pending) && (
        <div role="status" className="notice">
          {pending
            ? "Starting audio…"
            : "Audio unavailable. Tap Start to retry."}
        </div>
      )}
    </>
  );
}

const roots = "C C♯ D E♭ E F F♯ G A♭ A B♭ B".split(" ");
const open: Record<string, string> = {
  C: "x32010 x32010",
  D: "xx0232 xx0132",
  Dm: "xx0231 xx0231",
  E: "022100 023100",
  Em: "022000 023000",
  G: "320003 210004",
  A: "x02220 x01230",
  Am: "x02210 x02310",
};
const boolean = (value: unknown): value is boolean =>
  typeof value === "boolean";

export function Chords() {
  const [root, pick] = useState(0),
    [minor, quality] = useState(0),
    [left, mirror] = useSaved("guitar-companion:left", false, boolean, ":left"),
    [panel, show] = useState<"chord" | "guide" | null>(null);
  const input = useChordInput(root, !!minor);
  const playback = useStrum();
  const checking = input.state !== "idle";
  const name = roots[root] + (minor ? "m" : ""),
    shape = open[name],
    a = root < 4 || root >= 10,
    base = shape ? 1 : (root + (a ? 3 : 8)) % 12;
  const [positions, fingers] = (
    shape ||
    (a
      ? minor
        ? "x13321 x13421"
        : "x13331 x12341"
      : minor
        ? "133111 134111"
        : "133211 134211")
  ).split(" ");
  const x = (i: number) => 65 + 38 * (left ? 5 - i : i),
    y = (f: number) => 31 + f * 53;
  const fingering = [...positions].map(
    (position, i) =>
      `${notes[i]} ${
        position === "x"
          ? "muted"
          : position === "0"
            ? "open"
            : `fret ${Number(position) + base - 1}, finger ${fingers[i]}`
      }`,
  );
  function chooseRoot(i: number) {
    pick((i + 12) % 12);
    input.reset();
    playback.stop();
  }
  return (
    <>
      <div className="plate chord-select">
        <button aria-label="Previous root" onClick={() => chooseRoot(root - 1)}>
          <ChevronLeft />
        </button>
        <button
          aria-label={`Choose chord: ${name}`}
          onClick={() => {
            input.reset();
            show("chord");
          }}
        >
          <b>
            {roots[root]} {minor ? "minor" : "major"}
          </b>
          <ChevronDown size={18} />
        </button>
        <button aria-label="Next root" onClick={() => chooseRoot(root + 1)}>
          <ChevronRight />
        </button>
      </div>
      {input.error && <MicProblem error={input.error} close={input.dismiss} />}
      {panel === "chord" && (
        <Panel title="Choose chord" close={() => show(null)}>
          <div className="choices roots">
            {roots.map((r, i) => (
              <button
                key={r}
                aria-pressed={i === root}
                onClick={() => chooseRoot(i)}
              >
                {r}
              </button>
            ))}
          </div>
          <Toggle
            labels={["Major", "Minor"]}
            value={minor}
            onChange={(m) => {
              quality(m);
              input.reset();
              playback.stop();
            }}
          />
          <button className="primary" onClick={() => show(null)}>
            Show {name}
          </button>
        </Panel>
      )}
      {panel === "guide" && (
        <Panel title="Finger guide" close={() => show(null)}>
          <div className="legend">
            {["Index", "Middle", "Ring", "Pinky"].map((text, i) => (
              <div key={i}>
                <b>{i + 1}</b>
                {text}
              </div>
            ))}
            <div>
              <b>○</b>Open
            </div>
            <div>
              <b>×</b>Muted
            </div>
          </div>
          <small>
            A connected bar means one finger presses several strings at the same
            fret.
          </small>
        </Panel>
      )}
      <div className="object">
        <svg
          className="neck"
          viewBox="0 0 320 316"
          role="img"
          aria-label={`${name} ${left ? "left-handed" : "right-handed"} fingering. ${fingering.join("; ")}.${shape ? "" : " Barre with the index finger."}`}
        >
          <image
            href="/ebony.webp"
            x="50"
            y="50"
            width="220"
            height="266"
            preserveAspectRatio="none"
          />
          {[1, 2, 3, 4, 5].map(
            (fret) =>
              [3, 5, 7, 9].includes(fret + base - 1) && (
                <circle key={fret} cx="160" cy={y(fret)} r="7" fill="#ffe3af" />
              ),
          )}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <g key={i}>
              <rect
                x="49"
                y={54 + i * 53}
                width="222"
                height={i === 0 && base === 1 ? 10 : 4}
                fill={i || base !== 1 ? "#bab3a5" : "ivory"}
              />
              {i < 5 && (
                <text x="25" y={y(i + 1) + 6} fill="white">
                  {base + i}
                </text>
              )}
            </g>
          ))}
          {[...positions].map((f, i) => (
            <g key={i}>
              <path
                d={`M${x(i)} 54 V316`}
                stroke="#ead7ad"
                strokeWidth={3 - i * 0.42}
              />
              <text
                x={x(i)}
                y="35"
                textAnchor="middle"
                fill="white"
                fontWeight="bold"
                fontSize="20"
              >
                {f === "x" ? "×" : f === "0" ? "○" : notes[i][0]}
              </text>
            </g>
          ))}
          {!shape && (
            <path
              d={`M${x(a ? 1 : 0)} 84 H${x(5)}`}
              stroke="var(--light)"
              strokeWidth="31"
              strokeLinecap="round"
            />
          )}
          {[...positions].map(
            (f, i) =>
              +f > 0 && (
                <g key={i} transform={`translate(${x(i)} ${y(+f)})`}>
                  <circle r="16" fill="var(--light)" />
                  <text y="6" textAnchor="middle" fontWeight="bold">
                    {fingers[i]}
                  </text>
                </g>
              ),
          )}
        </svg>
      </div>
      <div className="chord-options">
        <button onClick={() => show("guide")}>
          <CircleHelp size={16} />
          Finger guide
        </button>
        <Switch
          label="Left-handed"
          checked={left}
          onChange={() => mirror(!left)}
        />
      </div>
      {(checking || input.result || playback.error || playback.pending) && (
        <div className="notice" role="status">
          {input.state === "requesting"
            ? "Opening microphone…"
            : checking
              ? `Listening · Strum ${name}`
              : input.result === "match"
                ? `${name} matched ✓`
                : input.result === "retry"
                  ? `That sounded like a different chord. Try ${name} again.`
                  : input.result === "unclear"
                    ? "Couldn’t hear a clear chord. Try a steady strum in a quiet room."
                    : playback.pending
                      ? "Starting audio…"
                      : `Audio unavailable. Tap Play ${name} to retry.`}
        </div>
      )}
      <div className="chord-actions">
        <button
          className="plate"
          disabled={checking}
          onClick={() => {
            if (playback.pending) return playback.stop();
            input.reset();
            void playback.strum(positions, base);
          }}
        >
          {playback.pending ? <Square /> : <Volume2 />}
          {playback.pending ? "Cancel" : `Play ${name}`}
        </button>
        <button
          className="primary"
          onClick={() => {
            if (checking) {
              input.stop();
            } else {
              playback.stop();
              void input.start();
            }
          }}
        >
          {checking ? <Square /> : <Mic />}
          {checking ? "Stop check" : "Check chord"}
        </button>
      </div>
    </>
  );
}

type Session = { index: number; end: number } | null;
type Exercise = { name: string; s: number };
const validItems = (v: unknown): v is Exercise[] =>
  Array.isArray(v) &&
  v.every(
    (item) =>
      record(item) &&
      typeof item.name === "string" &&
      !!item.name.trim() &&
      inRange(item.s, 1, 5999),
  );
const validSession = (v: unknown): v is Session =>
  v === null ||
  (record(v) &&
    inRange(v.index, 0, Number.MAX_SAFE_INTEGER) &&
    inRange(v.end, 1, Number.MAX_SAFE_INTEGER));
function Editor({
  item,
  close,
  submit,
  remove,
}: {
  item?: Exercise;
  close: () => void;
  submit: (item: Exercise) => void;
  remove: () => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [minutes, setMinutes] = useState(
    String(Math.floor((item?.s ?? 60) / 60)),
  );
  const [seconds, setSeconds] = useState(String((item?.s ?? 60) % 60));
  const duration = Number(minutes) * 60 + Number(seconds);
  return (
    <Panel title={item ? "Edit item" : "Add item"} close={close}>
      <form
        className="editor"
        onSubmit={(e) => {
          e.preventDefault();
          submit({ name: name.trim(), s: duration });
        }}
      >
        <label>
          Exercise
          <input
            value={name}
            placeholder="Exercise name"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div>
          <label>
            Minutes
            <input
              type="number"
              inputMode="numeric"
              min="0"
              max="99"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
          </label>
          <label>
            Seconds
            <input
              type="number"
              inputMode="numeric"
              min="0"
              max="59"
              value={seconds}
              onChange={(e) => setSeconds(e.target.value)}
            />
          </label>
        </div>
        <button className="primary" disabled={!name.trim() || !duration}>
          <Check size={18} />
          Save item
        </button>
        {item && (
          <button type="button" onClick={remove}>
            <Trash2 size={16} />
            Remove item
          </button>
        )}
      </form>
    </Panel>
  );
}
const display = (s: number) =>
  [Math.floor(s / 60), s % 60].map((v) => String(v).padStart(2, "0")).join(":");
export function Practice({ visible }: { visible: boolean }) {
  const [items, set, itemsSaved] = useSaved(
    "items2",
    [
      { name: "Warm-up", s: 300 },
      { name: "Chord changes", s: 600 },
      { name: "Strumming", s: 300 },
    ],
    validItems,
  );
  const [session, save, sessionSaved] = useSaved<Session>(
    "session2",
    null,
    validSession,
  );
  const [editing, edit] = useState<number | null>(null);
  const [now, time] = useState(0);
  useEffect(() => {
    if (session) {
      const update = () => time(Date.now());
      update();
      const id = setInterval(update, 200);
      document.addEventListener("visibilitychange", update);
      window.addEventListener("pageshow", update);
      return () => {
        clearInterval(id);
        document.removeEventListener("visibilitychange", update);
        window.removeEventListener("pageshow", update);
      };
    }
  }, [session]);
  function start(index: number) {
    const start = Date.now();
    time(start);
    save({ index, end: start + items[index].s * 1000 });
  }
  const saved = itemsSaved && sessionSaved;
  if (session && now && items[session.index]) {
    const { index, end } = session,
      remaining = Math.max(0, Math.ceil((end - now) / 1000)),
      last = index === items.length - 1;
    return (
      <div className={visible ? "session" : "compact"}>
        <Timer aria-hidden />
        {visible && (
          <span>
            Item {index + 1} of {items.length}
          </span>
        )}
        <strong aria-live="polite">
          {remaining
            ? items[index].name
            : last
              ? "Practice complete"
              : items[index].name + " done"}
        </strong>
        {remaining ? (
          <b>{display(remaining)}</b>
        ) : (
          !last && (
            <button
              className={visible ? "primary" : undefined}
              onClick={() => start(index + 1)}
            >
              Next item
            </button>
          )
        )}
        <button onClick={() => save(null)}>
          {remaining || !last ? "End practice" : "Done"}
        </button>
        {!saved && <small role="status">Changes may be lost on reload.</small>}
      </div>
    );
  }
  if (!visible) return null;
  return (
    <>
      <div className="notebook">
        <div className="binding" aria-hidden>
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className="paper">
          <h3>
            My routine
            <svg
              aria-hidden
              viewBox="0 0 70 50"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 37 Q18 22 16 13 L44 5 L46 29 M17 18 L44 10" />
              <path
                d="M19 35 C14 30 2 38 8 42 Q15 46 19 35 M46 28 C41 23 29 31 35 35 Q42 38 46 28"
                fill="currentColor"
              />
              <path d="M55 16 l3 -7 M60 20 l7 -3 M53 36 l5 3" />
            </svg>
          </h3>
          {items.map(({ name, s }, i) => (
            <button className="item" key={i} onClick={() => edit(i)}>
              <span>{i + 1}.</span>
              <span>{name || "Untitled"}</span>
              <time>{display(s)}</time>
            </button>
          ))}
          <button className="add" onClick={() => edit(items.length)}>
            <Plus />
            Add item
          </button>
          <div className="sum">
            Total <time>{display(items.reduce((n, i) => n + i.s, 0))}</time>
          </div>
        </div>
      </div>
      {editing !== null && (
        <Editor
          item={items[editing]}
          close={() => edit(null)}
          submit={(item) => {
            const next = items.slice();
            next[editing] = item;
            set(next);
            edit(null);
          }}
          remove={() => {
            set(items.filter((_, i) => i !== editing));
            edit(null);
          }}
        />
      )}
      {!saved && (
        <div className="notice" role="status">
          Storage unavailable. Changes may be lost on reload.
        </div>
      )}
      <button
        className="primary"
        disabled={!items.length || items.some((i) => !i.name.trim() || !i.s)}
        onClick={() => start(0)}
      >
        <Play />
        Start practice
      </button>
    </>
  );
}
