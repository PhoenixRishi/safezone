import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packageJson = require.resolve("maplibre-gl/package.json", { paths: [root] });
const dist = join(dirname(packageJson), "dist");
const dest = join(root, "public", "maplibre");
const files = ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"];

// The worker imports its sibling shared module by relative path.
// Keep both files together and fail early if the package layout changes.
mkdirSync(dest, { recursive: true });
for (const filename of files) {
  const source = join(dist, filename);
  if (!existsSync(source)) {
    throw new Error(`Missing MapLibre worker asset: ${source}`);
  }
  copyFileSync(source, join(dest, filename));
}
console.log("Copied MapLibre worker assets to public/maplibre/");
