import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map((entry) => {
        const path = join(directory, entry.name);
        return entry.isDirectory() ? files(path) : path;
      }),
    )
  ).flat();
}

// Inventory the production export, including Next's hashed JS, CSS and fonts.
const worker = await readFile("scripts/service-worker.js", "utf8");
const output = (await files("out"))
  .filter((path) => path !== "out/sw.js")
  .sort();
const hash = createHash("sha256").update(worker);
for (const path of output) hash.update(path).update(await readFile(path));
const version = hash.digest("hex").slice(0, 20);
const paths = output.map((path) =>
  path === "out/index.html" ? "/" : "/" + path.slice(4),
);
await writeFile(
  "out/sw.js",
  `const VERSION = ${JSON.stringify(version)};\nconst PATHS = ${JSON.stringify(paths)};\n${worker}`,
);
