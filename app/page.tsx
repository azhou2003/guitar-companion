"use client";

import { useEffect, useState } from "react";
import { Chords, Metronome, Practice, Tuner } from "./tools";
import { Head, Clock } from "./art";
import { useOfflineReady } from "./offline";

const tools = ["Tuner", "Metronome", "Chords", "Practice"] as const;
type Tool = (typeof tools)[number];

function Mini({ tool }: { tool: Tool }) {
  return (
    <span className="mini" aria-hidden>
      {tool === "Tuner" ? (
        <Head layout={0} active={-1} />
      ) : tool === "Metronome" ? (
        <Clock angle={20} />
      ) : tool === "Chords" ? (
        <i className="fret" />
      ) : (
        <i className="book" />
      )}
    </span>
  );
}

export default function Page() {
  const [view, change] = useState<Tool>("Tuner");
  const offline = useOfflineReady();
  useEffect(() => {
    function sync() {
      change(
        tools.find((tool) => location.hash === "#" + tool.toLowerCase()) ??
          "Tuner",
      );
    }
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return (
    <main data-offline-ready={offline}>
      <article aria-label="Guitar Companion · Surfside">
        <h1 className="title">
          <i />
          {view}
          {view !== "Tuner" && <i />}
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
