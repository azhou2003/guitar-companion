"use client";

import { useEffect, useState } from "react";
import { Chords, Metronome, Practice, Tuner } from "./tools";
import { Head, Clock } from "./art";
import { Landing } from "./landing";
import { useOfflineReady } from "./offline";

const tools = ["Tuner", "Metronome", "Chords", "Practice"] as const;
type Tool = (typeof tools)[number];

function Mini({ tool }: { tool: Tool }) {
  return (
    <span className="mini" aria-hidden>
      {tool === "Tuner" ? (
        <Head layout={0} active={-1} />
      ) : tool === "Metronome" ? (
        <Clock />
      ) : tool === "Chords" ? (
        <i className="fret" />
      ) : (
        <i className="book" />
      )}
    </span>
  );
}

export default function Page() {
  const [view, change] = useState<Tool | null>(null);
  const offline = useOfflineReady();
  useEffect(() => {
    const display = window.matchMedia("(display-mode: standalone)");
    function sync() {
      const standalone = Boolean(
        display.matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone,
      );
      document.documentElement.toggleAttribute("data-standalone", standalone);
      change(
        tools.find((tool) => location.hash === "#" + tool.toLowerCase()) ??
          (standalone || new URLSearchParams(location.search).has("app")
            ? "Tuner"
            : null),
      );
    }
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("pageshow", sync);
    display.addEventListener("change", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("pageshow", sync);
      display.removeEventListener("change", sync);
      document.documentElement.removeAttribute("data-standalone");
    };
  }, []);
  if (!view) return <Landing offline={offline} />;

  return (
    <main className="tool-app" data-offline-ready={offline}>
      <article aria-label="Guitar Companion">
        <h1 className="title">
          <i />
          {view}
          <i />
        </h1>
        <div className="screen">
          {view === "Tuner" && <Tuner />}
          {view === "Metronome" && <Metronome />}
          {view === "Chords" && <Chords />}
          <Practice visible={view === "Practice"} />
        </div>
        <footer aria-label="Tools">
          {tools.map((tool) => (
            <button
              key={tool}
              aria-pressed={view === tool}
              onClick={() => {
                location.hash = tool.toLowerCase();
              }}
            >
              <Mini tool={tool} />
              {tool}
            </button>
          ))}
        </footer>
      </article>
    </main>
  );
}
