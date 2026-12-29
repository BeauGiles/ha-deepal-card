// Joins src/*.js, in name order, into the single file HACS serves. No dependencies.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const build = () =>
  readdirSync(join(root, "src"))
    .filter((name) => name.endsWith(".js"))
    .sort()
    .map((name) => readFileSync(join(root, "src", name), "utf8"))
    .join("");

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = build();
  mkdirSync(join(root, "dist"), { recursive: true });
  writeFileSync(join(root, "deepal-vehicle-card.js"), out);
  writeFileSync(join(root, "dist", "deepal-vehicle-card.js"), out);
}
