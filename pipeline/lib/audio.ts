/** Energy analysis of build/audio.wav (16kHz mono s16le), used to find silences and snap cuts. */
import { execFileSync } from "node:child_process";
import fs from "node:fs";

export const FRAME_SEC = 0.01;

export type Energy = {
  /** dBFS per 10ms frame. */
  db: Float32Array;
  thresholdDb: number;
  speechDb: number;
  durationSec: number;
};

const readWavPcm16 = (file: string) => {
  const buf = fs.readFileSync(file);
  // Find the "data" chunk (ffmpeg may write LIST chunks before it).
  let off = 12;
  let sampleRate = 16000;
  while (off < buf.length - 8) {
    const id = buf.toString("ascii", off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    if (id === "fmt ") sampleRate = buf.readUInt32LE(off + 12);
    if (id === "data") {
      const samples = new Int16Array(buf.buffer.slice(buf.byteOffset + off + 8, buf.byteOffset + off + 8 + size));
      return { samples, sampleRate };
    }
    off += 8 + size + (size % 2);
  }
  throw new Error(`No data chunk in ${file}`);
};

/**
 * Phone audio in a normal room has speech only ~10dB over the room tone, which makes quiet words look
 * like silence. Analyze a band-limited, denoised copy instead (cached next to the source).
 */
const analysisCopy = (file: string) => {
  const out = file.replace(/\.wav$/, ".analysis.wav");
  if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(file).mtimeMs) {
    execFileSync("ffmpeg", [
      "-hide_banner", "-loglevel", "error", "-y", "-i", file,
      "-af", "highpass=f=100,lowpass=f=6000,afftdn=nr=24:nf=-38:tn=1",
      "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", out,
    ]);
  }
  return out;
};

export const analyzeEnergy = (file: string, dbBelowSpeech: number): Energy => {
  const { samples, sampleRate } = readWavPcm16(analysisCopy(file));
  const hop = Math.round(sampleRate * FRAME_SEC);
  const n = Math.floor(samples.length / hop);
  const db = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = i * hop; j < (i + 1) * hop; j++) {
      const s = samples[j] / 32768;
      sum += s * s;
    }
    db[i] = 10 * Math.log10(sum / hop + 1e-10);
  }
  // 30ms smoothing so speech hovering near the threshold doesn't flicker into "silence".
  const raw = Float32Array.from(db);
  for (let i = 1; i < n - 1; i++) db[i] = Math.max(raw[i - 1], raw[i], raw[i + 1]);
  const sorted = Array.from(db).sort((a, b) => a - b);
  const speechDb = sorted[Math.floor(sorted.length * 0.95)];
  const floorDb = sorted[Math.floor(sorted.length * 0.1)];
  // Threshold sits below speech level but never under the room-noise floor.
  const thresholdDb = Math.max(speechDb - dbBelowSpeech, floorDb + 6);
  return { db, thresholdDb, speechDb, durationSec: n * FRAME_SEC };
};

/** Runs of silence at least `minSec` long, as [start, end] seconds. Short blips of sound inside silence are ignored. */
export const findSilences = (e: Energy, minSec: number, bridgeSec = 0.06) => {
  const silent = Array.from(e.db, (d) => d < e.thresholdDb);
  // Bridge tiny non-silent blips (clicks, breaths) so they don't split a pause.
  const bridge = Math.round(bridgeSec / FRAME_SEC);
  for (let i = 0; i < silent.length; i++) {
    if (!silent[i]) {
      let j = i;
      while (j < silent.length && !silent[j]) j++;
      if (j - i <= bridge && i > 0 && j < silent.length) for (let k = i; k < j; k++) silent[k] = true;
      i = j;
    }
  }
  const out: Array<[number, number]> = [];
  for (let i = 0; i < silent.length; i++) {
    if (silent[i]) {
      let j = i;
      while (j < silent.length && silent[j]) j++;
      if ((j - i) * FRAME_SEC >= minSec) out.push([i * FRAME_SEC, j * FRAME_SEC]);
      i = j;
    }
  }
  return out;
};

/** The quietest point within ±windowSec of t: the cleanest place to splice. */
export const quietestNear = (e: Energy, t: number, windowSec = 0.04) => {
  const c = Math.round(t / FRAME_SEC);
  const w = Math.round(windowSec / FRAME_SEC);
  let best = c;
  for (let i = Math.max(0, c - w); i <= Math.min(e.db.length - 1, c + w); i++) if (e.db[i] < e.db[best]) best = i;
  return best * FRAME_SEC;
};
