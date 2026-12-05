/**
 * Stage 5: render.
 *  1. Denoise the voice over the whole recording, then apply the EDL -> build/cut.mp4
 *     (frame-accurate, short audio fades at every splice so there are no clicks).
 *  2. Resolve edit.json to output time -> build/props.json, and link media into public/.
 *  3. Remotion renders the overlays over cut.mp4 -> build/overlay.mp4.
 *  4. Master: loudness-normalize to the brand target -> out/day-XXX.mp4.
 *  5. Verify: transcribe the result and flag any kept word that can no longer be heard.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { brand } from "../brand/brand.config";
import { type Edl, keepSegments, makeTimeMap } from "./lib/edl";
import { ffmpeg, run } from "./lib/exec";
import { linkOrCopy, writeJson } from "./lib/io";
import { type EpisodePaths, PUBLIC_DIR, ROOT } from "./lib/paths";
import { syncBrandToPublic } from "./lib/public";
import { renderComposition } from "./lib/remotion";
import { resolveProps } from "./lib/resolve";
import type { EditPlan, EpisodeMeta } from "./plan";
import { type Transcript, whisperWords } from "./transcribe";

const fps = brand.format.fps;

/**
 * Clean the voice track once, over the whole un-cut recording. The neural denoiser needs continuous
 * audio: run on spliced audio it can emit NaNs. Falls back to the FFT denoiser if it fails.
 */
const cleanVoice = async (p: EpisodePaths) => {
  const a = brand.audio;
  const out = path.join(p.build, "voice.wav");
  const encode = (denoise: string | null) =>
    ffmpeg([
      "-i", p.normalized, "-vn",
      "-af", [`highpass=f=${a.highpassHz}`, denoise].filter(Boolean).join(","),
      "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2", out,
    ]);
  if (a.denoise.mix <= 0) await encode(null);
  else {
    try {
      await encode(`arnndn=m=${path.join(ROOT, a.denoise.model)}:mix=${a.denoise.mix}`);
    } catch {
      console.warn("  ! neural denoise failed, using FFT denoise");
      await encode("afftdn=nr=12:nf=-40:tn=1");
    }
  }
  return out;
};

/** Cut each kept segment to its own lossless-audio file, then join. Parallel, no giant filter graph. */
export const applyEdl = async (p: EpisodePaths, edl: Edl) => {
  const segs = keepSegments(edl);
  const dir = path.join(p.build, "segments");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const voice = await cleanVoice(p);
  const fade = brand.roughCut.spliceFadeMs / 1000;
  const files = segs.map((_, i) => path.join(dir, `${String(i).padStart(4, "0")}.mkv`));

  const jobs = segs.map((s, i) => async () => {
    const frames = Math.round((s.out - s.in) * fps);
    const len = (frames / fps).toFixed(4);
    await ffmpeg([
      "-ss", s.in.toFixed(4), "-i", p.normalized,
      "-ss", s.in.toFixed(4), "-i", voice,
      "-map", "0:v:0", "-map", "1:a:0", "-t", len,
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
  await ffmpeg([
    "-f", "concat", "-safe", "0", "-i", list,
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

/**
 * Listen to the finished video: transcribe it and compare with the words the EDL meant to keep.
 * A word that was meant to stay but isn't heard usually means a splice clipped it.
 */
export const verifyOutput = async (p: EpisodePaths, edl: Edl, transcript: Transcript) => {
  const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9']/g, "");
  const tm = makeTimeMap(keepSegments(edl));
  const want = transcript.words.filter((w) => tm.keepsWord(w)).map((w) => ({ text: w.text, n: norm(w.text), at: tm.toOutput(w.start) ?? 0 })).filter((w) => w.n);
  const wav = path.join(p.build, "verify.wav");
  await ffmpeg(["-i", p.outVideo, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", wav]);
  const heard = (await whisperWords(wav, path.join(p.build, "verify"))).words.map((w) => norm(w.text)).filter(Boolean);
  // LCS alignment: which wanted words were heard, in order.
  const dp = Array.from({ length: want.length + 1 }, () => new Uint16Array(heard.length + 1));
  for (let i = want.length - 1; i >= 0; i--)
    for (let j = heard.length - 1; j >= 0; j--)
      dp[i][j] = want[i].n === heard[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const missing: typeof want = [];
  for (let i = 0, j = 0; i < want.length; ) {
    if (j < heard.length && want[i].n === heard[j]) (i++, j++);
    else if (j < heard.length && dp[i][j + 1] >= dp[i + 1][j]) j++;
    else missing.push(want[i++]);
  }
  return { total: want.length, missing };
};

export const render = async (p: EpisodePaths, edl: Edl, plan: EditPlan, meta: EpisodeMeta, transcript: Transcript) => {
  console.log("  applying EDL...");
  const segs = await applyEdl(p, edl);
  console.log(`  ${segs.length} segments joined`);
  const props = stageForRemotion(p, edl, plan, meta);
  await renderComposition({ compositionId: "Episode", inputProps: { episodeId: p.id, resolved: props }, output: p.overlay });
  console.log("  mastering audio...");
  const { inputLUFS } = await master(p.overlay, p.outVideo);
  console.log(`  loudness ${inputLUFS.toFixed(1)} -> ${brand.audio.loudnessLUFS} LUFS`);
  const v = await verifyOutput(p, edl, transcript);
  if (v.missing.length === 0) console.log(`  verify: all ${v.total} words heard in the final video`);
  else {
    console.log(`  verify: ${v.total - v.missing.length}/${v.total} words heard. Check these splices (may be clipped, or just mumbled):`);
    for (const m of v.missing) console.log(`    ~${m.at.toFixed(1)}s "${m.text}"`);
  }
  return props;
};
