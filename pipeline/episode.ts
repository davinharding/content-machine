/**
 * One command per episode.
 *
 *   npm run episode -- day-001            ingest -> transcribe -> cut -> plan -> caption, then stop for review
 *   npm run episode -- day-001 render     apply the (reviewed) EDL + plan and render out/day-001.mp4
 *   npm run episode -- day-001 --redo cut re-run a stage and everything after it (overwrites hand edits!)
 *   npm run episode -- day-001 --yes      run everything including render, no review stop
 *   npm run episode -- day-001 preview    stage props for Remotion Studio without a full render
 *
 * Stages skip when their output already exists, so hand edits to edl.json / edit.json are kept.
 */
import fs from "node:fs";
import path from "node:path";
import { draftCaption } from "./caption";
import { roughCut, summarizeEdl } from "./cut";
import type { Edl } from "./lib/edl";
import { probeDuration } from "./lib/exec";
import { exists, readJson, writeText } from "./lib/io";
import { episodePaths, ROOT } from "./lib/paths";
import { ingest } from "./ingest";
import { type EditPlan, loadMeta, planEdit, summarizePlan } from "./plan";
import { applyEdl, render, stageForRemotion } from "./render";
import { ensureWhisper } from "./setup-whisper";
import { type Transcript, transcribeEpisode } from "./transcribe";

const STAGES = ["ingest", "transcribe", "cut", "plan", "caption", "render"] as const;
type Stage = (typeof STAGES)[number];

const args = process.argv.slice(2);
const id = args.find((a) => /^day-\d+$/.test(a));
if (!id) {
  console.error("Usage: npm run episode -- day-001 [render|preview] [--redo <stage>] [--yes]");
  process.exit(1);
}
const flag = (name: string) => args.includes(`--${name}`);
const redoIdx = args.indexOf("--redo");
const redo = redoIdx >= 0 ? (args[redoIdx + 1] as Stage) : null;
if (redo && !STAGES.includes(redo)) {
  console.error(`--redo must be one of: ${STAGES.join(", ")}`);
  process.exit(1);
}
const wantRender = args.includes("render") || flag("yes");
const wantPreview = args.includes("preview");

const p = episodePaths(id);
if (!exists(p.dir)) {
  console.error(`No episode folder at ${path.relative(ROOT, p.dir)}. Run: npm run new-episode`);
  process.exit(1);
}

const backup = (file: string) => {
  if (exists(file)) fs.copyFileSync(file, `${file}.bak`);
};
const forced = (s: Stage) => redo !== null && STAGES.indexOf(s) >= STAGES.indexOf(redo);
const step = async <T>(s: Stage, output: string | null, fn: () => Promise<T> | T): Promise<boolean> => {
  if (output && exists(output) && !forced(s)) {
    console.log(`· ${s}: kept existing ${path.relative(p.dir, output)}`);
    return false;
  }
  if (output && forced(s) && (s === "cut" || s === "plan")) backup(output);
  const t0 = Date.now();
  console.log(`▶ ${s}`);
  await fn();
  console.log(`  done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  return true;
};

const main = async () => {
  const meta = loadMeta(p);

  await step("ingest", p.normalized, () => ingest(p));
  const duration = await probeDuration(p.normalized);

  await step("transcribe", p.transcript, async () => {
    await ensureWhisper();
    const t = await transcribeEpisode(p, duration);
    console.log(`  ${t.words.length} words`);
  });
  const transcript = readJson<Transcript>(p.transcript);

  const cutRan = await step("cut", p.edl, () => roughCut(p, transcript));
  const edl = readJson<Edl>(p.edl);
  if (!cutRan) writeText(p.edlSummary, summarizeEdl(edl, transcript)); // refresh summary after hand edits

  const planRan = await step("plan", p.edit, () => planEdit(p, transcript, edl, meta));
  const plan = readJson<EditPlan>(p.edit);
  if (!planRan) writeText(p.editSummary, summarizePlan(p, plan, edl, meta));

  await step("caption", p.captionMd, () => draftCaption(p, transcript, edl, meta));

  const edlMd = fs.readFileSync(p.edlSummary, "utf8").split("\n").slice(0, 3).join("\n");
  const editLines = fs.readFileSync(p.editSummary, "utf8").split("\n");
  const editMd = editLines.slice(2, editLines.findIndex((l) => l.startsWith("## "))).filter(Boolean).join("\n");
  console.log(`\n${edlMd}\n${editMd}\n`);

  if (wantPreview) {
    console.log("▶ preview: applying EDL for Studio");
    await applyEdl(p, edl);
    stageForRemotion(p, edl, plan, meta);
    console.log(`  ready. Run: npm run studio  (Episode composition, episodeId "${id}")`);
    return;
  }

  if (!wantRender) {
    console.log("Review before rendering:");
    console.log(`  cuts:  ${path.relative(ROOT, p.edlSummary)}  (toggle cuts in edl.json)`);
    console.log(`  plan:  ${path.relative(ROOT, p.editSummary)}  (edit captions/zooms/emoji in edit.json)`);
    console.log(`  copy:  ${path.relative(ROOT, p.captionMd)}`);
    console.log(`Then: npm run episode -- ${id} render`);
    return;
  }

  const t0 = Date.now();
  console.log("▶ render");
  await render(p, edl, plan, meta, transcript);
  console.log(`  done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  console.log(`\n✅ ${path.relative(ROOT, p.outVideo)}`);
};

main().catch((e) => {
  console.error(`\n✖ ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
