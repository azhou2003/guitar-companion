import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/lobster/latin-400.css";
import "@fontsource/caveat/latin-600.css";
import "@fontsource/caveat/latin-700.css";
import "./style.css";
import "./landing.css";
export const metadata = {
  title: "Guitar Companion",
  description:
    "A guitar tuner, metronome, chord reference and practice notebook that work offline.",
  appleWebApp: {
    title: "Guitar Companion",
    statusBarStyle: "black-translucent",
  },
};
export const viewport = { viewportFit: "cover", themeColor: "#30786f" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
