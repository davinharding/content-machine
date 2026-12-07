/** Scaffold the next day's folder: episodes/day-XXX/{raw,broll}, episode.json with the day number. */
import fs from "node:fs";
import path from "node:path";
import { writeJson } from "./lib/io";
import { EPISODES_DIR, ROOT } from "./lib/paths";

const THEMES = ["numbers", "build-log", "ai-take", "stagesnap", "bts", "life", "wildcard"]; // Sun..Sat

const existing = fs.existsSync(EPISODES_DIR)
  ? fs.readdirSync(EPISODES_DIR).map((d) => /^day-(\d+)$/.exec(d)?.[1]).filter(Boolean).map(Number)
  : [];
const arg = process.argv[2];
const day = arg ? Number(arg) : existing.length ? Math.max(...existing) + 1 : 1;
if (!Number.isInteger(day) || day < 1) throw new Error(`Bad day: ${arg}`);
const id = `day-${String(day).padStart(3, "0")}`;
const dir = path.join(EPISODES_DIR, id);
if (fs.existsSync(dir)) {
  console.error(`${id} already exists`);
  process.exit(1);
}
fs.mkdirSync(path.join(dir, "raw"), { recursive: true });
fs.mkdirSync(path.join(dir, "broll"), { recursive: true });
writeJson(path.join(dir, "episode.json"), {
  day,
  title: "",
  theme: THEMES[new Date().getDay()],
  format: "",
  hook: "",
  hookDurationSec: 2.2,
  broll: [],
  notes: "",
});
console.log(`Created ${path.relative(ROOT, dir)}
  1. Drop your recording in ${path.relative(ROOT, dir)}/raw/
  2. In episode.json set format (from content/formats.md) and the hook (wrap words in *asterisks* to highlight)
  3. npm run episode -- ${id}`);
