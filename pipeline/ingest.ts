/**
 * Stage 1: raw phone clip(s) -> build/normalized.mp4 (1080x1920, constant 30fps, H.264, AAC)
 * and build/audio.wav (16kHz mono for whisper and silence analysis).
 * Multiple files in raw/ are joined in filename order.
 */
import fs from "node:fs";
import path from "node:path";
import { brand } from "../brand/brand.config";
import { ffmpeg, probe, probeDuration, run } from "./lib/exec";
import { listMedia } from "./lib/io";
import type { EpisodePaths } from "./lib/paths";

const FFMPEG_FULL = "/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg";

const isHdr = (stream: Record<string, unknown>) =>
  ["arib-std-b67", "smpte2084"].includes(String(stream.color_transfer ?? ""));

const normalizeOne = async (input: string, output: string) => {
  const info = await probe(input);
  const v = info.streams.find((s) => s.codec_type === "video");
  if (!v) throw new Error(`${path.basename(input)} has no video stream`);
  if (!info.streams.some((s) => s.codec_type === "audio")) throw new Error(`${path.basename(input)} has no audio`);
  const { width, height, fps } = brand.format;
  const hdr = isHdr(v);
  const filters = [
    // iPhone HDR (HLG / Dolby Vision) -> SDR so colors don't wash out.
    hdr
      ? "zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=mobius:desat=0,zscale=t=bt709:m=bt709:r=tv"
      : null,
    `scale=${width}:${height}:force_original_aspect_ratio=increase:flags=lanczos`,
    `crop=${width}:${height}`,
    `fps=${fps}`,
    "setsar=1",
    "format=yuv420p",
  ].filter(Boolean);
  if (hdr && !fs.existsSync(FFMPEG_FULL)) {
    throw new Error("HDR footage needs zscale: brew install ffmpeg-full (or turn off HDR Video in iPhone camera settings)");
  }
  const args = [
    "-hide_banner", "-loglevel", "error", "-y",
    "-i", input,
    "-vf", filters.join(","),
    "-c:v", "libx264", "-crf", "16", "-preset", "fast", "-g", String(fps),
    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
    "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-ac", "2",
    "-movflags", "+faststart",
    output,
  ];
  await run(hdr ? FFMPEG_FULL : "ffmpeg", args, { quiet: true });
  return { hdr, srcWidth: v.width, srcHeight: v.height, srcFps: v.avg_frame_rate };
};

export const ingest = async (p: EpisodePaths) => {
  const raws = listMedia(p.raw);
  if (raws.length === 0) throw new Error(`No raw clips in ${p.raw} (expected .mov/.mp4)`);
  fs.mkdirSync(p.build, { recursive: true });

  if (raws.length === 1) {
    const info = await normalizeOne(raws[0], p.normalized);
    console.log(`  ${path.basename(raws[0])}: ${info.srcWidth}x${info.srcHeight} @ ${info.srcFps}${info.hdr ? " (HDR -> SDR)" : ""}`);
  } else {
    const parts: string[] = [];
    for (const [i, raw] of raws.entries()) {
      const part = path.join(p.build, `part-${String(i).padStart(2, "0")}.mp4`);
      const info = await normalizeOne(raw, part);
      console.log(`  ${path.basename(raw)}: ${info.srcWidth}x${info.srcHeight}${info.hdr ? " (HDR -> SDR)" : ""}`);
      parts.push(part);
    }
    const list = path.join(p.build, "parts.txt");
    fs.writeFileSync(list, parts.map((f) => `file '${f}'`).join("\n"));
    await ffmpeg(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", p.normalized]);
    for (const f of parts) fs.rmSync(f);
    fs.rmSync(list);
  }

  await ffmpeg(["-i", p.normalized, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", p.audio]);
  const duration = await probeDuration(p.normalized);
  console.log(`  normalized: ${duration.toFixed(2)}s`);
  return duration;
};
