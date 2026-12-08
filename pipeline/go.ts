/**
 * Drop-and-go. Takes the clip(s) sitting in inbox/ (or paths you pass), files them into the next
 * episode folder, and runs the pipeline up to the review stop.
 *
 *   npm run go                          use whatever is in inbox/
 *   npm run go -- ~/Downloads/IMG_1.MOV  use this file (copied, original left alone)
 *
 * Screen recordings / images dropped alongside go to broll/ if their name starts with "broll".
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { listMedia, writeJson } from "./lib/io";
import { EPISODES_DIR, ROOT } from "./lib/paths";

const INBOX = path.join(ROOT, "inbox");
const MEDIA = /\.(mov|mp4|m4v|png|jpe?g|webp)$/i;
const THEMES = ["numbers", "build-log", "ai-take", "stagesnap", "bts", "life", "wildcard"]; // Sun..Sat

const passed = process.argv.slice(2).map((a) => path.resolve(a.replace(/^~(?=\/)/, os.homedir())));
for (const f of passed) if (!fs.existsSync(f)) throw new Error(`Not found: ${f}`);
const fromInbox = passed.length === 0;
const files = fromInbox ? listMedia(INBOX, MEDIA) : passed;
if (files.length === 0) {
  console.error("Nothing to do: drop a clip in inbox/ (or pass a file path).");
  process.exit(1);
}
const isBroll = (f: string) => /^b-?roll/i.test(path.basename(f)) || /\.(png|jpe?g|webp)$/i.test(f);
if (!files.some((f) => !isBroll(f))) {
  console.error("Only b-roll found. Drop the talking-head clip too.");
  process.exit(1);
}

// Next episode: reuse the newest folder if it has no footage yet, else make the next day.
const days = fs.existsSync(EPISODES_DIR)
  ? fs.readdirSync(EPISODES_DIR).map((d) => /^day-(\d+)$/.exec(d)?.[1]).filter(Boolean).map(Number).filter((n) => n > 0).sort((a, b) => a - b)
  : [];
const idOf = (n: number) => `day-${String(n).padStart(3, "0")}`;
let day = days.length ? days[days.length - 1] : 0;
if (day === 0 || listMedia(path.join(EPISODES_DIR, idOf(day), "raw")).length > 0) day += 1;
const id = idOf(day);
const dir = path.join(EPISODES_DIR, id);
fs.mkdirSync(path.join(dir, "raw"), { recursive: true });
fs.mkdirSync(path.join(dir, "broll"), { recursive: true });
if (!fs.existsSync(path.join(dir, "episode.json"))) {
  writeJson(path.join(dir, "episode.json"), { day, title: "", theme: THEMES[new Date().getDay()], format: "", hook: "", hookDurationSec: 2.2, broll: [], notes: "" });
}

for (const f of files) {
  const dest = path.join(dir, isBroll(f) ? "broll" : "raw", path.basename(f));
  if (fromInbox) fs.renameSync(f, dest);
  else fs.copyFileSync(f, dest);
  console.log(`${path.basename(f)} -> ${path.relative(ROOT, dest)}`);
}

console.log(`\nEpisode ${id}\n`);
execFileSync("npx", ["tsx", "pipeline/episode.ts", id], { cwd: ROOT, stdio: "inherit" });
