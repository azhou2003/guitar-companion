"use client";

import {
  Apple,
  ArrowDown,
  ArrowUpRight,
  Download,
  Guitar,
  Smartphone,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Head, Meter } from "./art";

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
}

export function Landing({ offline }: { offline: boolean }) {
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(
    null,
  );
  useEffect(() => {
    function savePrompt(event: Event) {
      event.preventDefault();
      setInstallPrompt(event as InstallPrompt);
    }
    function clearPrompt() {
      setInstallPrompt(null);
    }
    window.addEventListener("beforeinstallprompt", savePrompt);
    window.addEventListener("appinstalled", clearPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", savePrompt);
      window.removeEventListener("appinstalled", clearPrompt);
    };
  }, []);

  return (
    <main className="landing" data-offline-ready={offline}>
      <header className="landing-header">
        <span className="landing-brand">
          <span className="landing-mark">
            <Guitar size={20} aria-hidden="true" />
          </span>
          Guitar Companion
        </span>
        <a className="landing-header-link" href="#install">
          Install guide <ArrowDown size={15} aria-hidden="true" />
        </a>
      </header>

      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-copy">
          <p className="landing-label">The pocket guitar toolkit</p>
          <h1 id="landing-title">
            Guitar
            <br />
            Companion<span>.</span>
          </h1>
          <p className="landing-lede">
            Tune up, keep time, look up chords, and build a practice routine.
            All in one app that works offline without any ads.
          </p>
          <div className="landing-actions">
            <a className="landing-cta" href="#install">
              <Download size={18} aria-hidden="true" /> Install the app
            </a>
            <a className="landing-try" href="/?app">
              Try in browser <ArrowUpRight size={17} aria-hidden="true" />
            </a>
          </div>
          <p className="landing-byline">An App by Anjie Zhou</p>
        </div>

        <div className="landing-art" aria-hidden="true" inert>
          <div className="landing-art-caption">
            <span /> Tuner preview
          </div>
          <Meter
            note="E₂"
            cents={0}
            inTune
            status="In tune"
            listening={false}
            turn={0}
          />
          <Head layout={0} active={-1} />
        </div>
      </section>

      <section
        className="landing-install"
        id="install"
        aria-labelledby="install-title"
      >
        <p className="landing-label">Install guide</p>
        <h2 id="install-title">Put it on your home screen.</h2>
        <p>Install right from your browser. No app store needed.</p>
        <div className="landing-platforms">
          <section className="landing-platform" aria-labelledby="install-ios">
            <h3 id="install-ios">
              <Apple size={21} aria-hidden="true" /> iPhone &amp; iPad
            </h3>
            <ol>
              <li>
                Open this page in <b>Safari</b>.
              </li>
              <li>
                Tap <b>Share</b>, then <b>Add to Home Screen</b>.
              </li>
              <li>
                Turn on <b>Open as Web App</b> if shown, then tap <b>Add</b>.
              </li>
            </ol>
          </section>
          <section
            className="landing-platform"
            aria-labelledby="install-android"
          >
            <h3 id="install-android">
              <Smartphone size={21} aria-hidden="true" /> Android
            </h3>
            <ol>
              <li>
                Open this page in <b>Chrome</b>.
              </li>
              <li>
                Open the <b>⋮ menu</b> and choose <b>Add to home screen</b> or{" "}
                <b>Install app</b>.
              </li>
              <li>
                Tap <b>Install</b> to confirm.
              </li>
            </ol>
            {installPrompt && (
              <button
                className="landing-cta"
                onClick={async () => {
                  setInstallPrompt(null);
                  try {
                    await installPrompt.prompt();
                  } catch {
                    // The browser menu instructions are always available.
                  }
                }}
              >
                <Download size={16} aria-hidden="true" /> Install Guitar
                Companion
              </button>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}
