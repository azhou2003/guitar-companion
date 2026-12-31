import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Guitar Companion",
    short_name: "Guitar Companion",
    description:
      "Guitar tuner, metronome, chord reference and practice notebook.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#4d9e93",
    theme_color: "#30786f",
    icons: [
      { src: "/guitar-companion-192.png", sizes: "192x192", type: "image/png" },
      { src: "/guitar-companion-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
