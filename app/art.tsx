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
    <svg className="head" viewBox="0 0 320 326">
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
              dx = x + side * 50,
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
                      width="78"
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
                  transform={`translate(${dx + side * 32} ${y}) scale(${l === 2 ? -1 : 1} 1)`}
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
  note,
  cents: c,
  status,
  listening,
  target,
  turn,
}: {
  note: string;
  cents: number | null;
  status: string;
  listening: boolean;
  target?: string;
  turn: number;
}) {
  const rounded = c === null ? null : Math.round(Math.abs(c));
  const signed =
    rounded === null
      ? null
      : rounded === 0
        ? "0"
        : `${c! < 0 ? "−" : "+"}${rounded}`;
  const direction =
    turn < 0
      ? ", top edge away from you"
      : turn > 0
        ? ", top edge toward you"
        : "";
  return (
    <div
      className="meter"
      role="status"
      aria-label={[
        note,
        target && `target ${target}`,
        signed !== null && `${signed} cents`,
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
            fill="#c1422c"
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
            fill="currentColor"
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

export function Clock({
  angle = 0,
  bpm = 80,
}: {
  angle?: number;
  bpm?: number;
}) {
  const id = useId();
  return (
    <svg className="clock" viewBox="0 0 300 300">
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#6b431c" />
          <stop offset=".35" stopColor="#fff5cd" />
          <stop offset=".69" stopColor="#da9f46" />
          <stop offset="1" stopColor="#885629" />
        </linearGradient>
      </defs>
      <path
        d="M40 290 L94 12 H206 L260 290Z"
        fill="var(--case)"
        stroke="#271804"
        strokeWidth="5"
      />
      <path
        d="M60 267 L104 24 H196 L240 267Z"
        fill="#281f19"
        stroke={`url(#${id})`}
        strokeWidth="6"
      />
      <path d="M109 241 L133 34 H167 L191 241Z" fill="#ecdbad" />
      {range(21).map((i) => (
        <g key={i} transform={`translate(150 ${45 + 9 * i})`}>
          <path d="M-15 0 H15" stroke="#6f5834" />
          {i % 2 === 0 && (
            <text x={27 + i * 0.9} y="4" fontSize="10" fill="#fff5d4">
              {40 + 10 * i}
            </text>
          )}
        </g>
      ))}
      <g
        className="arm"
        style={{
          transformOrigin: "150px 248px",
          transform: `rotate(${angle}deg)`,
        }}
        fill={`url(#${id})`}
        stroke="#392513"
      >
        <rect x="146" y="6" width="8" height="246" />
        <path
          d="M126 116 H174 L169 154 H131Z"
          transform={`translate(0 ${(bpm - 140) * 0.9})`}
        />
        <circle cx="150" cy="248" r="14" />
      </g>
      <rect
        x="32"
        width="236"
        height="22"
        y="270"
        rx="4"
        fill="var(--case)"
        stroke={`url(#${id})`}
        strokeWidth="4"
      />
    </svg>
  );
}
