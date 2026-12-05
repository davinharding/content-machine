/**
 * Stage 5: render.
 *  1. Apply the EDL to build/normalized.mp4 -> build/cut.mp4 (frame-accurate, short audio fades at
 *     every splice so there are no clicks, light voice cleanup).
 *  2. Resolve edit.json to output time -> build/props.json, and link media into public/.
 *  3. Remotion renders the overlays over cut.mp4 -> build/overlay.mp4.
 *  4. Master: loudness-normalize to the brand target -> out/day-XXX.mp4.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { brand } from "../brand/brand.config";
import { type Edl, keepSegments } from "./lib/edl";
import { ffmpeg, run } from "./lib/exec";
import { linkOrCopy, writeJson } from "./lib/io";
import { type EpisodePaths, PUBLIC_DIR } from "./lib/paths";
import { syncBrandToPublic } from "./lib/public";
import { renderComposition } from "./lib/remotion";
import { resolveProps } from "./lib/resolve";
import type { EditPlan, EpisodeMeta } from "./plan";

const fps = brand.format.fps;

/** Cut each kept segment to its own lossless-audio file, then join. Parallel, no giant filter graph. */
export const applyEdl = async (p: EpisodePaths, edl: Edl) => {
  const segs = keepSegments(edl);
  const dir = path.join(p.build, "segments");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const fade = brand.roughCut.spliceFadeMs / 1000;
  const files = segs.map((_, i) => path.join(dir, `${String(i).padStart(4, "0")}.mkv`));

  const jobs = segs.map((s, i) => async () => {
    const len = s.out - s.in;
    const frames = Math.round(len * fps);
    await ffmpeg([
      "-ss", s.in.toFixed(4), "-i", p.normalized, "-t", (frames / fps).toFixed(4),
      "-af", `afade=t=in:d=${fade},afade=t=out:st=${Math.max(0, frames / fps - fade).toFixed(4)}:d=${fade}`,
      "-frames:v", String(frames),
      "-c:v", "libx264", "-crf", "14", "-preset", "veryfast", "-g", String(fps),
      "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2",
      files[i],
    ]);
  });
  const concurrency = Math.max(2, Math.min(8, os.cpus().length - 2));
  let next = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (next < jobs.length) await jobs[next++]();
    }),
  );

  const list = path.join(dir, "list.txt");
  fs.writeFileSync(list, files.map((f) => `file '${f}'`).join("\n"));
  const a = brand.audio;
  const voice = [`highpass=f=${a.highpassHz}`, a.denoise ? "afftdn=nr=10:nf=-40:tn=1" : null].filter(Boolean).join(",");
  await ffmpeg([
    "-f", "concat", "-safe", "0", "-i", list,
    "-af", voice,
    "-c:v", "libx264", "-crf", "14", "-preset", "fast", "-g", String(fps), "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "256k",
    "-movflags", "+faststart",
    p.cutVideo,
  ]);
  fs.rmSync(dir, { recursive: true, force: true });
  return segs;
};

/** Two-pass EBU R128 loudness normalization; video stream copied untouched. */
export const master = async (input: string, output: string) => {
  const a = brand.audio;
  const target = `I=${a.loudnessLUFS}:TP=${a.truePeak}:LRA=11`;
  const { stderr } = await run(
    "ffmpeg",
    ["-hide_banner", "-i", input, "-af", `loudnorm=${target}:print_format=json`, "-f", "null", "-"],
    { quiet: true },
  );
  const m = JSON.parse(stderr.slice(stderr.lastIndexOf("{"), stderr.lastIndexOf("}") + 1)) as Record<string, string>;
  const second =
    `loudnorm=${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}` +
    `:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  fs.mkdirSync(path.dirname(output), { recursive: true });
  await ffmpeg([
    "-i", input, "-af", second, "-ar", "48000",
    "-c:v", "copy", "-c:a", "aac", "-b:a", brand.encode.audioBitrate,
    "-movflags", "+faststart", output,
  ]);
  return { inputLUFS: Number(m.input_i) };
};

/** Write props.json and link cut video + b-roll into public/ (used by both render and Studio). */
export const stageForRemotion = (p: EpisodePaths, edl: Edl, plan: EditPlan, meta: EpisodeMeta) => {
  const props = resolveProps(p, edl, plan, meta);
  writeJson(p.props, props);
  syncBrandToPublic();
  const pub = path.join(PUBLIC_DIR, p.publicRel.dir);
  linkOrCopy(p.cutVideo, path.join(pub, "cut.mp4"));
  writeJson(path.join(pub, "props.json"), props);
  for (const b of plan.broll) {
    const src = path.join(p.broll, b.file);
    if (!fs.existsSync(src)) throw new Error(`B-roll file missing: ${src}`);
    linkOrCopy(src, path.join(pub, "broll", b.file));
  }
  return props;
};

export const render = async (p: EpisodePaths, edl: Edl, plan: EditPlan, meta: EpisodeMeta) => {
  console.log("  applying EDL...");
  const segs = await applyEdl(p, edl);
  console.log(`  ${segs.length} segments joined`);
  const props = stageForRemotion(p, edl, plan, meta);
  await renderComposition({ compositionId: "Episode", inputProps: { episodeId: p.id, resolved: props }, output: p.overlay });
  console.log("  mastering audio...");
  const { inputLUFS } = await master(p.overlay, p.outVideo);
  console.log(`  loudness ${inputLUFS.toFixed(1)} -> ${brand.audio.loudnessLUFS} LUFS`);
  return props;
};
