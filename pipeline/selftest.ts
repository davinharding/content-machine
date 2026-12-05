/**
 * Regression test for the whole pipeline using a synthetic clip (macOS `say` voice over a
 * placeholder video). It contains a filler, a restart, a "scratch that" and long pauses,
 * and checks that the rough cut leaves exactly the clean script.
 *
 *   npm run selftest            transcribe + cut + plan + assert
 *   npm run selftest -- render  also render episodes/day-000/out/day-000.mp4
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { brand } from "../brand/brand.config";
import { norm } from "./cut";
import { keepSegments, makeTimeMap, type Edl } from "./lib/edl";
import { ffmpeg, probeDuration } from "./lib/exec";
import { readJson, writeJson } from "./lib/io";
import { episodePaths, ROOT } from "./lib/paths";
import type { Transcript } from "./transcribe";

const SCRIPT =
  "[[slnc 700]] Day one of a hundred. [[slnc 1100]] I built an app that, um, [[slnc 600]] I built an app that stages empty houses in seconds. " +
  "[[slnc 900]] And almost nobody knows it exists. Uh, [[slnc 500]] that changes today. [[slnc 1300]] " +
  "My name is Davin and I make products at Harding Labs. Scratch that. [[slnc 500]] I'm Davin, and I build apps at Harding Labs. " +
  "[[slnc 800]] Should I keep posting here, or start a separate page? Comment here, or new. [[slnc 700]] " +
  "Follow along and see if I make it to a hundred. [[slnc 1500]]";
const EXPECTED =
  "Day one of a hundred. I built an app that stages empty houses in seconds. And almost nobody knows it exists. " +
  "that changes today. I'm Davin, and I build apps at Harding Labs. Should I keep posting here, or start a separate page, comment here, or new? " +
  "Follow along and see if I make it to a hundred.";

const p = episodePaths("day-000");
fs.rmSync(p.dir, { recursive: true, force: true });
fs.mkdirSync(p.raw, { recursive: true });
writeJson(p.episodeJson, { day: 0, title: "selftest", theme: "build-log", hook: "I built an app *nobody knows* exists", broll: [] });

const aiff = path.join(p.raw, "vo.aiff");
execFileSync("say", ["-v", "Samantha", "-r", "185", "-o", aiff, SCRIPT]);
const dur = await probeDuration(aiff);
const { width, height, fps } = brand.format;
await ffmpeg([
  "-f", "lavfi", "-i", `gradients=s=${width}x${height}:c0=0x334155:c1=0x0f172a:speed=0.01:r=${fps}`,
  "-i", aiff,
  "-filter_complex", `[0:v]drawbox=x=${width / 2 - 170}:y=${height * 0.36 - 210}:w=340:h=420:color=0xcbd5e1@0.4:t=fill,format=yuv420p[v]`,
  "-map", "[v]", "-map", "1:a", "-t", String(dur), "-c:v", "libx264", "-crf", "22", "-c:a", "aac",
  path.join(p.raw, "IMG_0000.MOV"),
]);
fs.rmSync(aiff);

execFileSync("npx", ["tsx", "pipeline/episode.ts", "day-000", ...(process.argv.includes("render") ? ["--yes"] : [])], {
  cwd: ROOT,
  stdio: "inherit",
});

const t = readJson<Transcript>(p.transcript);
const tm = makeTimeMap(keepSegments(readJson<Edl>(p.edl)));
const kept = t.words.filter((w) => tm.isKept((w.start + w.end) / 2)).map((w) => norm(w.text)).join(" ");
const want = EXPECTED.split(/\s+/).map(norm).join(" ");
if (kept !== want) {
  console.error(`\n✖ selftest: rough cut mismatch\n  got:  ${kept}\n  want: ${want}`);
  process.exit(1);
}
console.log(`\n✅ selftest passed: rough cut kept exactly the clean script (${tm.total.toFixed(2)}s from ${dur.toFixed(2)}s)`);
