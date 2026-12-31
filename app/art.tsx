import { useEffect, useId, useState } from "react";
export const notes = ["E₂", "A₂", "D₃", "G₃", "B₃", "E₄"];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// View the horizontal shaft slightly from the side. Project the broad face
// and narrow rim separately so the key has thickness even when edge-on.
function TurningKey({
  direction,
  finish,
  inline,
}: {
  direction: number;
  finish: string;
  inline: boolean;
}) {
  const [angle, setAngle] = useState(0);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame: number;
    function update() {
      cancelAnimationFrame(frame);
      if (reduced.matches) {
        setAngle(0);
        return;
      }
      const start = performance.now();
      function draw(now: number) {
        setAngle(((now - start) * Math.PI) / 1500);
        frame = requestAnimationFrame(draw);
      }
      frame = requestAnimationFrame(draw);
    }
    update();
    reduced.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(frame);
      reduced.removeEventListener("change", update);
    };
  }, []);

  const c = Math.cos(angle),
    s = Math.sin(angle);
  const face = c < 0 ? -1 : 1,
    rim = s < 0 ? -1 : 1;
  // Local y points down, z points towards the viewer. Flip the entire
  // projection to reverse motion, including the arrow on the near side.
  const project = (y: number, z: number) => {
    const depth = z * c - y * s;
    return `${52 + 0.21 * depth} ${y * c + z * s}`;
  };
  return (
    <g transform={`scale(1 ${direction})`}>
      <g className="lit" fill={finish} stroke="var(--light)" strokeWidth="1.8">
        <g transform={`matrix(1 0 ${0.21 * c} ${s} ${project(-16 * rim, 0)})`}>
          <rect x="-14" y="-5" width="28" height="10" rx="3" />
          <rect
            x="-14"
            y="-5"
            width="28"
            height="10"
            rx="3"
            fill="#33180255"
            stroke="none"
          />
        </g>
        <g transform={`matrix(1 0 ${-0.21 * s} ${c} ${project(0, 5 * face)})`}>
          <path d="M-13 -14 Q0 -19 13 -14 Q17 0 13 14 Q0 19 -13 14 Q-16 0 -13 -14" />
          <path
            d="M-5 -11 H8"
            stroke="#402311"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path d="M-5 -9 H8" stroke="white" strokeWidth="1" opacity=".9" />
        </g>
      </g>
      <g
        transform={`translate(33 0) scale(1 ${inline ? 0.85 : 1})`}
        strokeLinejoin="round"
      >
        <path
          d="M-2 -24 C5 -28 12 -15 13 -2 h7 L9 18 -2 -2 h7 Q5 -18 -2 -20Z"
          stroke="#1e140b"
          strokeWidth="2.5"
          fill="var(--light)"
        />
        <path
          d="M-1 -22 Q9 -22 9 12"
          fill="none"
          stroke="white"
          strokeWidth="3.5"
          pathLength="1"
          strokeDasharray=".25 .75"
          strokeDashoffset={-angle / Math.PI}
        />
      </g>
    </g>
  );
}
export function Head({
  layout: l,
  active,
  turn = 0,
  tuned = [],
  choose,
}: {
  layout: number;
  active: number;
  turn?: number;
  tuned?: number[];
  choose?: (i: number) => void;
}) {
  const id = useId(),
    fill = (s: string) => `url(#${id}${s})`;
  const outline = l
    ? "M123 343 L123 294 Q121 267 99 250 L142 51 C151 -14 237 3 226 59 C219 102 167 67 198 154 C225 219 190 246 197 294 L197 343 Z"
    : "M119 345 V297 Q117 259 91 245 L78 64 Q81 46 109 44 L160 12 L211 44 Q239 46 242 64 L229 245 Q203 259 201 297 V345 Z";
  return (
    <svg className="head" viewBox="-14 0 348 326">
      <defs>
        {[
          ["metal", "#393839", "#bbb", "#fff", "#727477", "#fdfbfa", "#444"],
          ["pearl", "#958572", "#fff", "#d0c5ae", "#fffdef", "#877962"],
          ["shine", "#fff4", "#fff0", "#0002", "#fff1", "#0006"],
        ].map(([key, ...colors]) => (
          <linearGradient key={key} id={id + key} x2=".92" y2=".3">
            {colors.map((c, i) => (
              <stop key={i} offset={i / (colors.length - 1)} stopColor={c} />
            ))}
          </linearGradient>
        ))}
        <pattern
          id={id + "wood"}
          width="320"
          height="360"
          patternUnits="userSpaceOnUse"
        >
          <image
            href="/red.webp"
            width="320"
            height="360"
            preserveAspectRatio="none"
          />
        </pattern>
      </defs>
      <g transform={l === 2 ? "translate(320) scale(-1 1)" : ""}>
        <path
          d={outline}
          transform="translate(0 4)"
          stroke="#24130b"
          strokeWidth="7"
        />
        <path
          d={outline}
          stroke="#f7d6a0"
          strokeWidth="5"
          fill={fill("wood")}
        />
        <path
          d={outline}
          stroke="#4c240e"
          strokeWidth="1.5"
          fill={fill("shine")}
        />
        {!l && (
          <g fill={fill("pearl")} transform="translate(160 52)">
            <path d="M0 -21 L7 0 0 20 -7 0 M-10 -6 L-9 7 -31 -1 M10 -6 L9 7 31 -1" />
            <path d="M0 39 Q5 62 17 65 Q5 70 0 91 Q-5 70 -17 65 Q-5 60 0 39" />
          </g>
        )}
        {l !== 0 && (
          <path
            fill="#502c18"
            d="M184 24 L191 43 209 49 191 54 184 73 178 54 162 49 178 43Z"
          />
        )}
        <path d="M120 287 H200 V336 H120Z" fill="#351f17" />
        <rect
          x="117"
          y="282"
          width="86"
          height="12"
          rx="3"
          fill={fill("pearl")}
        />
        {range(6)
          .sort((a, b) => Number(a === active) - Number(b === active))
          .map((i) => {
            const k = l === 2 ? 5 - i : i,
              side = l || i < 3 ? -1 : 1,
              y = l ? 248 - k * 38 : 222 - Math.min(i, 5 - i) * 65,
              x = l ? 120 + k * 8 : 160 + side * (50 + (222 - y) * 0.064),
              labelX = x + side * 94,
              selected = i === active,
              done = tuned.includes(i),
              moving = selected && turn !== 0;
            return (
              <g
                key={i}
                onClick={() => choose?.(i)}
                role={choose ? "button" : undefined}
                aria-label={
                  notes[i] +
                  (moving
                    ? turn < 0
                      ? ", top edge away from you"
                      : ", top edge toward you"
                    : done
                      ? ", in tune"
                      : "")
                }
                aria-pressed={choose ? selected : undefined}
                tabIndex={choose ? 0 : undefined}
                onKeyDown={(e) => {
                  if (choose && ["Enter", " "].includes(e.key)) {
                    e.preventDefault();
                    choose(i);
                  }
                }}
                style={{ cursor: choose ? "pointer" : "default" }}
              >
                <path
                  d={`M${127 + k * 13.2} 338 V286 L${x - side * 5} ${y}`}
                  stroke="#140e08"
                  strokeWidth={4 - i * 0.4}
                  fill="none"
                />
                <path
                  d={`M${127 + k * 13.2} 338 V286 L${x - side * 5} ${y}`}
                  stroke={done ? "#64ffae" : i < 3 ? "#e9c78e" : "#fff"}
                  strokeWidth={done ? 3.5 : 2.9 - i * 0.38}
                  fill="none"
                />
                <g
                  transform={`translate(${x} ${y}) scale(${side} 1)`}
                  fill={fill("metal")}
                  stroke="#211308"
                  strokeWidth=".9"
                >
                  {choose && (
                    <rect
                      x="20"
                      y="-18"
                      width="90"
                      height="36"
                      fill="transparent"
                      stroke="none"
                    />
                  )}
                  {moving && (
                    <g
                      transform={`translate(33 0) scale(1 ${turn * (l ? 0.85 : 1)})`}
                      fill="none"
                      strokeLinecap="round"
                    >
                      <path
                        d="M-8 3 Q-9 -21 0 -22"
                        stroke="#211910"
                        strokeWidth="7"
                      />
                      <path
                        d="M-8 3 Q-9 -21 0 -22"
                        stroke="var(--light)"
                        strokeWidth="4"
                      />
                    </g>
                  )}
                  <rect x="21" y="-6" width="24" height="12" rx="3" />
                  <rect x="23" y="-10" width="7" height="20" rx="2" />
                  <circle r="16" fill="#170e09" opacity=".6" cy="2" />
                  <circle r="15" />
                  <circle r="10" fill="#483c32" />
                  <circle r="8" />
                  <circle r="4" />
                  {moving ? (
                    <TurningKey
                      direction={turn}
                      inline={!!l}
                      finish={fill("pearl")}
                    />
                  ) : (
                    <g transform="translate(52 0)">
                      <path
                        d="M-13 -13 Q-1 -22 13 -14 Q18 0 13 14 Q-1 22 -13 13 Q-16 0 -13 -13"
                        fill={fill("pearl")}
                        stroke={selected ? "var(--light)" : "#372014"}
                        strokeWidth={selected ? 3 : 1}
                        className={selected ? "lit" : ""}
                      />
                    </g>
                  )}
                </g>
                <g
                  transform={`translate(${labelX} ${y}) scale(${l === 2 ? -1 : 1} 1)`}
                >
                  <circle
                    r="16"
                    fill={selected ? "var(--light)" : "#0006"}
                    stroke={selected ? "white" : "#fff5"}
                  />
                  <text
                    y="6"
                    textAnchor="middle"
                    fill={selected ? "#24160c" : "white"}
                    fontSize="17"
                    fontWeight="bold"
                  >
                    {notes[i]}
                  </text>
                </g>
                {done && (
                  <g
                    transform={`translate(${x} ${y}) scale(${l === 2 ? -1 : 1} 1)`}
                  >
                    <circle
                      className="tuned-check"
                      r="16"
                      fill="#137047"
                      stroke="#b8ffd6"
                      strokeWidth="2.5"
                    />
                    <path
                      d="M-8 0 L-2 6 L9 -7"
                      stroke="white"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="4.5"
                      fill="none"
                    />
                  </g>
                )}
              </g>
            );
          })}
      </g>
    </svg>
  );
}

export function Meter({
  confirmed,
  note,
  cents: c,
  heldCents,
  inTune,
  status,
  listening,
  target,
  turn,
}: {
  confirmed?: boolean;
  note: string;
  cents: number | null;
  heldCents?: number;
  inTune: boolean;
  status: string;
  listening: boolean;
  target?: string;
  turn: number;
}) {
  const offset = c ?? heldCents;
  const magnitude = Math.abs(offset ?? 0);
  const rounded = Math.round(magnitude);
  const signed =
    offset === undefined
      ? null
      : rounded === 0
        ? "0"
        : `${offset < 0 ? "−" : "+"}${rounded}`;
  // Match the meter's ±50 cent scale, with a dark gold that reads on cream.
  const severity = Math.max(0, Math.min(1, (magnitude - 5) / 45));
  const offsetColor = inTune
    ? "currentColor"
    : `hsl(${45 * (1 - severity)} 94% ${28 + 12 * severity}%)`;
  const direction =
    turn < 0
      ? ", top edge away from you"
      : turn > 0
        ? ", top edge toward you"
        : "";
  return (
    <div
      className={confirmed ? "meter confirmed" : "meter"}
      role="status"
      aria-label={[
        note,
        target && `target ${target}`,
        signed !== null && `${signed} cents`,
        heldCents !== undefined && "last reading",
        status + direction,
      ]
        .filter(Boolean)
        .join(", ")}
    >
      <svg viewBox="0 0 300 106" aria-hidden="true">
        {range(41).map((i) => {
          const a = i - 20,
            x = 150 + a * 6.4;
          return (
            <g key={i} transform={`translate(${x} 22)`}>
              <path
                d={`M0 0 v${i % 4 ? 7 : 14}`}
                stroke={i === 20 ? "#21aa76" : "currentColor"}
                strokeWidth={i === 20 ? 3 : 1.4}
              />
              {i % 10 === 0 && (
                <text
                  textAnchor="middle"
                  y="26"
                  fill="currentColor"
                  fontSize="10"
                >
                  {a * 2.5}
                </text>
              )}
            </g>
          );
        })}
        {(c !== null || !listening) && (
          <path
            fill={confirmed ? "#137047" : "#c1422c"}
            transform={`translate(${150 + Math.max(-50, Math.min(50, c ?? 0)) * 2.56})`}
            d="M-6 9 H6 L0 20Z M-2 20 H2 V37 H-2Z"
          />
        )}
        <text x="26" y="91" fontSize="19" fill="currentColor">
          ♭
        </text>
        <text x="262" y="91" fontSize="19" fill="currentColor">
          ♯
        </text>
        {status && (
          <text
            x="76"
            y="85"
            fontSize="10"
            fontWeight="bold"
            textAnchor="middle"
            fill="currentColor"
          >
            {turn ? ((c ?? 0) < 0 ? "Flat" : "Sharp") : status}
          </text>
        )}
        {signed !== null && (
          <text
            x="220"
            y="87"
            fontSize="18"
            fontWeight="bold"
            textAnchor="middle"
            fill={offsetColor}
          >
            {signed}¢
          </text>
        )}
        <text
          x="150"
          y="94"
          fontSize="46"
          fontWeight="bold"
          fill="currentColor"
          textAnchor="middle"
        >
          {note}
        </text>
      </svg>
    </div>
  );
}

export function Clock({ angle = 20, bpm }: { angle?: number; bpm?: number }) {
  const id = useId();
  const finish = (name: string) => `url(#${id}-${name})`;
  const scaleY = (tempo: number) => 39 + (tempo - 40) * 0.76;
  const cabinet = "M51 275 103 12H197L249 275Z";
  return (
    <svg className="clock" viewBox="0 0 300 300" aria-hidden>
      <defs>
        <linearGradient id={`${id}-brass`}>
          <stop stopColor="#573015" />
          <stop offset=".09" stopColor="#c18a42" />
          <stop offset=".23" stopColor="#fff4be" />
          <stop offset=".38" stopColor="#dbac5e" />
          <stop offset=".62" stopColor="#916029" />
          <stop offset=".84" stopColor="#efc477" />
          <stop offset="1" stopColor="#573216" />
        </linearGradient>
        <linearGradient id={`${id}-wood`}>
          <stop stopColor="#34150d" />
          <stop offset=".06" stopColor="#9d4226" />
          <stop offset=".24" stopColor="#692313" />
          <stop offset=".43" stopColor="#b7522c" />
          <stop offset=".76" stopColor="#712512" />
          <stop offset=".96" stopColor="#48150e" />
          <stop offset="1" stopColor="#230e08" />
        </linearGradient>
        <pattern
          id={`${id}-grain`}
          width="23"
          height="180"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M2 0C9 78 -3 95 2 180M9 0Q13 60 9 100T9 180M17 0C22 50 10 150 17 180M19 20Q14 120 20 165"
            fill="none"
            stroke="#180501"
            opacity=".3"
          />
          <path
            d="M5 0C12 78 0 95 5 180M14 12Q9 95 14 146"
            fill="none"
            stroke="#ffbc76"
            opacity=".2"
          />
        </pattern>
        <linearGradient id={`${id}-paper`}>
          <stop stopColor="#876337" />
          <stop offset=".15" stopColor="#ead4a2" />
          <stop offset=".46" stopColor="#fff2c9" />
          <stop offset=".87" stopColor="#d6b67e" />
          <stop offset="1" stopColor="#78552d" />
        </linearGradient>
        <radialGradient id={`${id}-dial`} cy=".35">
          <stop stopColor="#51382a" />
          <stop offset="1" stopColor="#150d09" />
        </radialGradient>
        <g id={`${id}-screw`}>
          <circle r="3" fill={finish("brass")} stroke="#351909" />
          <path d="M-2 1 2 -1" stroke="#3b230f" />
        </g>
      </defs>
      {/* Winding key and rubber feet */}
      <g fill={finish("brass")} stroke="#24150c">
        <rect x="230" y="244" width="32" height="7" rx="2" />
        <path
          fillRule="evenodd"
          d="M257 247C245 220 276 221 265 247C276 274 245 275 257 247ZM261 243C266 226 255 226 261 243ZM261 251C266 268 255 268 261 251Z"
        />
      </g>
      <path d="M58 286h29l-3 11H61ZM213 286h29l-3 11h-23Z" fill="#160f0c" />
      <path
        d={cabinet}
        fill={finish("wood")}
        stroke="#210e07"
        strokeWidth="3"
      />
      <path d={cabinet} fill={finish("grain")} />
      <path
        d="M54 271 105 14H195"
        stroke="#ffba7b"
        strokeWidth="2"
        opacity=".65"
        fill="none"
      />
      <path d="M245 271 195 14" stroke="#331207" strokeWidth="4" />
      <rect
        x="100"
        y="7"
        width="100"
        height="10"
        rx="3"
        fill={finish("wood")}
        stroke="#35160a"
      />
      <path
        d="M102 9H198M102 16H198"
        stroke={finish("brass")}
        strokeWidth="2"
      />
      <path
        d="M76 224 112 23H188L224 224Z"
        fill={finish("dial")}
        stroke={finish("brass")}
        strokeWidth="4"
      />
      <path
        d="M81 221 115 26H185L219 221Z"
        stroke="#090502"
        fill="none"
        strokeWidth="3"
      />
      <rect
        x="121"
        y="29"
        width="58"
        height="176"
        rx="2"
        fill={finish("paper")}
        stroke="#291709"
      />
      <g
        fill="#382413"
        fontSize="9"
        fontFamily="Georgia, serif"
        fontWeight="bold"
      >
        {range(41).map((i) => {
          const value = 40 + i * 5;
          const width = i % 2 ? 6 : 10;
          return (
            <g key={i} transform={`translate(150 ${scaleY(value)})`}>
              <path
                d={`M-${width} 0H${width}`}
                stroke="#583e21"
                strokeWidth=".8"
              />
              {i % 4 === 0 && (
                <text x="-12" y="3" textAnchor="end">
                  {value}
                </text>
              )}
              {i % 4 === 2 && (
                <text x="12" y="3">
                  {value}
                </text>
              )}
            </g>
          );
        })}
      </g>
      <path
        d="M95 218H205"
        stroke="#050301"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path d="M65 231H235M59 266H241" stroke="#331408" strokeWidth="3" />
      <path d="M65 232H235M59 267H241" stroke="#ec955a" opacity=".65" />
      <rect
        x="102"
        y="238"
        width="96"
        height="23"
        rx="3"
        fill={finish("brass")}
        stroke="#351909"
      />
      <rect x="104" y="240" width="92" height="19" rx="2" fill="#321c11" />
      {bpm !== undefined && (
        <text
          x="150"
          y="255"
          textAnchor="middle"
          fontFamily="Lobster, cursive"
          fontSize="15"
          fill="#f4d08c"
        >
          Metronome
        </text>
      )}
      <use href={`#${id}-screw`} x="111" y="249" />
      <use href={`#${id}-screw`} x="189" y="249" />
      <g
        className="arm"
        style={{
          transformOrigin: "150px 218px",
          transform: `rotate(${angle}deg)`,
        }}
        fill={finish("brass")}
        stroke="#392513"
      >
        <rect x="149" y="7" width="8" height="215" fill="#0006" stroke="none" />
        <rect x="147" y="3" width="6" height="216" rx="2" />
        <path d="M149 6V215" stroke="#fff2ca" opacity=".7" />
        <g transform={`translate(150 ${scaleY(bpm ?? 80)})`}>
          <path d="M-19 -10H23L18 17H-13Z" fill="#0006" stroke="none" />
          <path d="M-21 -13H21L15 13H-15Z" />
          <rect x="-22" y="-14" width="44" height="5" rx="1" />
          <rect x="-16" y="10" width="32" height="4" rx="1" />
          <path d="M-18 0H18" strokeWidth="2" />
          <path d="M-18 1H18" stroke="#fff1bb" />
          <rect x="-4" y="-14" width="8" height="28" rx="1" fill="#573b22" />
          <rect x="-2" y="-13" width="4" height="26" />
        </g>
        <circle cx="150" cy="218" r="12" />
        <circle cx="150" cy="218" r="8" fill="#372215" />
        <circle cx="150" cy="218" r="6" />
        <use href={`#${id}-screw`} x="150" y="218" />
      </g>
      <rect
        x="46"
        y="271"
        width="208"
        height="10"
        rx="3"
        fill={finish("wood")}
        stroke="#341308"
      />
      <rect
        x="41"
        y="280"
        width="218"
        height="10"
        rx="3"
        fill={finish("wood")}
        stroke="#210e08"
        strokeWidth="2"
      />
      <path
        d="M48 273H252M43 282H257"
        stroke={finish("brass")}
        strokeWidth="2"
      />
    </svg>
  );
}
